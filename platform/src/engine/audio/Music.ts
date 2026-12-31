import { createRng } from '@/core/rng'
import type { DomainId } from '@/science/taxonomy'
import { Knob, type Desk } from './Desk'
import type { Foundry } from './Foundry'
import { order, type Order } from './recipes'
import { bloom, compose, groundOf, type Act, type Bloom, type Note, type Phrase } from './score'

/** Loudness of the whole orchestra. */
const ORCHESTRA = 0.4
/** … and of a flowering, which has the stage for itself. */
const FLOWERING = 0.55
/** … and of the one chord behind work: felt when it stops, not while it is there. */
const STILLNESS = 0.055
/** Phrases are written this long before they sound, so every note is baked in time. */
const FORESIGHT = 5
/** Notes further away than this are not baked yet, so that the shelf never overflows. */
const HORIZON = 8
/** Notes are handed to the audio clock this long before they sound; so long may the page be held up without a hole in the music. */
const AHEAD = 1.2
/** Silence after a change of act, before the new music begins. */
const BREATH: Record<Act, number> = { calm: 2.5, travel: 1.2, work: 0, hush: 0, tension: 0.8, wonder: 0.3, rest: 2 }
/** Peace after a spring has come back. */
const PEACE = 24

/** The notes of one phrase leave together when the scene changes. */
interface Group {
  dry: GainNode
  wet: GainNode
  loudness: number
}

interface Waiting {
  note: Note
  start: number
  what: Order
  group: Group
}

/** Plays the score: writes ahead, bakes ahead, and hands notes to the audio clock just in time. */
export class Music {
  region: DomainId = 'reasoning'
  act: Act = 'calm'
  life = 0
  private sounding: Act | null = null
  /** Where the phrase in hand belongs, and when it begins. */
  private written: { region: DomainId; start: number } = { region: 'reasoning', start: 0 }
  private index = 0
  private nextAt: number
  private readonly waiting: Waiting[] = []
  private group: Group | null = null
  /** Until when a flowering has the stage for itself, and how long nobody dares to play after it. */
  private reserved = 0
  private peace = 0
  private drone: { source: AudioBufferSourceNode; out: GainNode; region: DomainId } | null = null

  constructor(
    private readonly desk: Desk,
    private readonly foundry: Foundry,
    private readonly seed: string,
  ) {
    this.nextAt = desk.now + 3
  }

  tick(now: number): void {
    if (this.act !== this.sounding && now >= this.reserved) {
      const first = this.sounding === null
      this.leave(now, this.act === 'work' ? 2.4 : 3.2)
      this.sounding = this.act
      this.index = 0
      this.nextAt = now + (first ? 2 : BREATH[this.act])
      if (this.act !== 'tension') this.nextAt = Math.max(this.nextAt, this.peace)
    }
    if (this.sounding === 'work') this.hold(now)
    else if (this.drone) this.release(now)
    // Somebody walked on before the phrase had begun: write another one for the new place.
    if (this.written.region !== this.region && this.waiting.length > 0 && now < this.written.start - AHEAD && now >= this.reserved) {
      this.forget()
      this.nextAt = this.written.start
    }
    if (this.sounding !== 'work' && now >= this.nextAt - FORESIGHT && this.waiting.length === 0) {
      const scene = { region: this.region, act: this.sounding ?? 'calm', life: this.life }
      const phrase = compose(scene, this.index, createRng(`${this.seed} ${scene.region} ${scene.act} ${this.index}`))
      this.index++
      this.nextAt = Math.max(this.nextAt, now + 0.25)
      this.perform(phrase, this.nextAt, ORCHESTRA)
      this.written = { region: scene.region, start: this.nextAt }
      this.nextAt += phrase.seconds
    }
    this.serve(now)
  }

  /** A spring comes back: everything else is put aside for it, and for a while after it. */
  flower(seconds: number): Bloom {
    const now = this.desk.now
    this.leave(now, 2)
    const phrase = bloom(this.region, seconds, createRng(`${this.seed} bloom ${this.region}`))
    this.perform(phrase, now + 0.4, FLOWERING)
    this.reserved = now + seconds + 1
    this.peace = now + seconds + PEACE
    this.nextAt = this.peace
    this.sounding = 'wonder'
    this.index = 0
    return phrase
  }

  private perform(phrase: Phrase, from: number, loudness: number): void {
    const c = this.desk.context
    const group: Group = { dry: c.createGain(), wet: c.createGain(), loudness }
    group.dry.connect(this.desk.bus.music)
    group.wet.connect(this.desk.echo.music)
    this.group = group
    phrase.notes.forEach((note, i) => {
      const { instrument, pitch, length, force } = note
      // Close enough is the same note: repeated figures need not be baked again and again.
      const what = order('note', { instrument, pitch, length: Math.max(0.25, Math.round(length * 4) / 4), force: Math.max(1, Math.round(force * 6)) / 6 }, i % 3)
      const start = from + note.at
      this.waiting.push({ note, start, what, group })
    })
    this.waiting.sort((a, b) => a.start - b.start)
  }

  private serve(now: number): void {
    let kept = 0
    for (const w of this.waiting) {
      const buffer = w.start < now + AHEAD ? this.foundry.ready(w.what, this.desk.context) : null
      const { length, gain, pan: side, room } = w.note
      // Something slow may slip in late; something struck may not. On a machine that cannot keep up the next one is baked instead.
      if (now - w.start >= (length > 1.5 ? 1.2 : 0.09)) this.foundry.forget(w.what)
      // What stands in the middle needs no panner.
      else if (buffer) this.desk.play(buffer, { bus: 'music', gain: gain * w.group.loudness, at: w.start, pan: side || undefined, room, through: w.group })
      else {
        if (w.start < now + HORIZON) this.foundry.want(w.what, w.start)
        this.waiting[kept++] = w
      }
    }
    this.waiting.length = kept
  }

  /** Whatever was still to be played is not needed any more. */
  private forget(): void {
    for (const { what } of this.waiting) this.foundry.forget(what)
    this.waiting.length = 0
  }

  /** Lets go of the phrase that is sounding. */
  private leave(now: number, seconds: number): void {
    this.forget()
    const group = this.group
    if (!group) return
    this.group = null
    group.dry.gain.setTargetAtTime(0, now, seconds / 4)
    group.wet.gain.setTargetAtTime(0, now, seconds / 4)
  }

  /** The one held chord of concentrated work. */
  private hold(now: number): void {
    if (this.drone && this.drone.region !== this.region) this.release(now)
    if (this.drone) return
    const what = order('stillness', { pitch: groundOf(this.region) })
    const buffer = this.foundry.ready(what, this.desk.context)
    if (!buffer) {
      this.foundry.want(what, now)
      return
    }
    const c = this.desk.context
    const source = c.createBufferSource()
    source.buffer = buffer
    source.loop = true
    const out = c.createGain()
    out.gain.value = 0
    new Knob(out.gain, 1.6).turn(STILLNESS, now + 0.3)
    source.connect(out).connect(this.desk.bus.music)
    source.start(now + 0.3)
    this.drone = { source, out, region: this.region }
  }

  private release(now: number): void {
    if (!this.drone) return
    const { source, out } = this.drone
    out.gain.cancelScheduledValues(now)
    out.gain.setTargetAtTime(0, now, 1.1)
    source.stop(now + 8)
    source.onended = () => out.disconnect()
    this.drone = null
  }
}
