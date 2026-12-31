import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { createRng } from '@/core/rng'
import { busyPlay, EXHIBITS, perform, type Exhibit } from '@/dev/sound'
import { ACTS, MOODS, RING, Sound, WORDS, type Scene, type SoundName, type Volumes } from '@/engine/audio'
import { STUFFS } from '@/engine/audio/contacts'
import { Filter, type Take } from '@/engine/audio/dsp'
import { Foundry } from '@/engine/audio/Foundry'
import { KIT, type Piece } from '@/engine/audio/kit'
import { bake, order, type Order } from '@/engine/audio/recipes'
import { compose } from '@/engine/audio/score'
import { DEFAULT_SETTINGS, settings } from '@/game/settings'
import { SOUND_NAMES, SoundBoard } from '@/game/SoundBoard'
import { DOMAIN_IDS } from '@/science/taxonomy'

/*
 * There is no audio system here, so the desk is worked out on paper: every node of Web Audio the
 * workshop uses, written down in a few lines each. Two things differ from a browser: the limiter
 * lifts but never holds back, and nothing comes back from the walls. On the busiest seconds of the
 * Cistern both agree within half a decibel. tools/sound-check.mjs renders the same in a browser.
 */

const RATE = 48000
/** Samples worked out at once. */
const BLOCK = 480
/** What the limiter of a browser adds to whatever is quiet: 3.8 dB. */
const LIFT = 1.556
/** No channel is silence, one is the same on both sides. */
type Channels = readonly Float32Array[]
const SILENT: Channels = []

const at = (list: ArrayLike<number>, i: number): number => list[i] ?? 0
const decibels = (x: number): number => 20 * Math.log10(Math.max(1e-9, x))

/** A value that is moved by the clock. */
class Dial {
  private moves: Array<{ from: number; to: number | Float32Array; lasts: number }> = []

  constructor(public value: number) {}

  setTargetAtTime(to: number, from: number, lasts: number): void {
    this.plan({ from, to, lasts })
  }

  setValueCurveAtTime(to: Float32Array, from: number, lasts: number): void {
    this.plan({ from, to, lasts })
  }

  cancelScheduledValues(from: number): void {
    this.moves = this.moves.filter((m) => m.from < from)
  }

  private plan(move: Dial['moves'][number]): void {
    this.moves = [...this.moves, move].sort((a, b) => a.from - b.from)
  }

  /** The value at a moment; the clock never goes back. */
  at(time: number): number {
    const reached = (t: number): number => {
      const [move] = this.moves
      if (!move || t < move.from) return this.value
      const { from, to, lasts } = move
      return typeof to === 'number' ? to + (this.value - to) * Math.exp((from - t) / lasts) : at(to, Math.round(Math.min(1, (t - from) / lasts) * (to.length - 1)))
    }
    for (let next = this.moves[1]; next && next.from <= time; next = this.moves[1]) {
      this.value = reached(next.from)
      this.moves.shift()
    }
    return reached(time)
  }
}

/** A box on the desk: adds up what is plugged into it and passes it on, one block at a time. */
class Box {
  private readonly into = new Set<Box>()
  private readonly from = new Set<Box>()
  private done = { block: -1, out: SILENT }

  constructor(private readonly work: (input: Channels, block: number) => Channels = (x) => x) {}

  connect(next: Box): Box {
    this.into.add(next)
    next.from.add(this)
    return next
  }

  disconnect(next?: Box): void {
    for (const box of next ? [next] : [...this.into]) {
      this.into.delete(box)
      box.from.delete(this)
    }
  }

  give(block: number): Channels {
    if (this.done.block === block) return this.done.out
    let sum: Float32Array[] = []
    for (const box of this.from) {
      const more = box.give(block)
      if (more.length > sum.length) sum = Array.from({ length: more.length }, (_, c) => sum[c] ?? sum[0]?.slice() ?? new Float32Array(BLOCK))
      sum.forEach((x, c) => {
        const y = more[c] ?? more[0]
        if (y) for (let i = 0; i < BLOCK; i++) x[i] = at(x, i) + at(y, i)
      })
    }
    this.done = { block, out: this.work(sum, block) }
    return this.done.out
  }
}

/** Samples as a browser keeps them. */
class PaperBuffer {
  private readonly samples: Float32Array[]

  constructor(
    readonly numberOfChannels: number,
    readonly length: number,
    readonly sampleRate: number,
  ) {
    this.samples = Array.from({ length: numberOfChannels }, () => new Float32Array(length))
  }

  get duration(): number {
    return this.length / this.sampleRate
  }

  getChannelData(i: number): Float32Array {
    return this.samples[i] as Float32Array
  }
}

const start = (block: number): number => (block * BLOCK) / RATE
const each = (input: Channels, act: (x: number, i: number, c: number) => number): Channels => input.map((x, c) => x.map((v, i) => act(v, i, c)))

/** Coefficients as the standard gives them; for low- and high-passes `q` is in decibels. */
function tuned(type: string, hz: number, q: number, gain: number): readonly [b0: number, b1: number, b2: number, a1: number, a2: number] {
  const w = (2 * Math.PI * Math.min(hz, RATE * 0.499)) / RATE
  const [c, a] = [Math.cos(w), 10 ** (gain / 40)]
  const pass = type === 'lowpass' || type === 'highpass'
  const alpha = Math.sin(w) / (2 * (pass ? 10 ** (q / 20) : q))
  const s = type === 'lowpass' ? 1 - c : 1 + c
  const [b, a0, a2] = pass ? [[s / 2, type === 'lowpass' ? s : -s, s / 2], 1 + alpha, 1 - alpha] : type === 'bandpass' ? [[alpha, 0, -alpha], 1 + alpha, 1 - alpha] : [[1 + alpha * a, -2 * c, 1 - alpha * a], 1 + alpha / a, 1 - alpha / a]
  return [at(b, 0) / a0, at(b, 1) / a0, at(b, 2) / a0, (-2 * c) / a0, a2 / a0]
}

/** Whatever is played: a take, from a moment on, until it ends or is stopped. */
interface Playable {
  playbackRate: Dial
  buffer: PaperBuffer | null
  loop: boolean
  onended: (() => void) | null
  until: number
  start(when?: number, skip?: number): void
  stop(when?: number): void
}

/** An audio system that lives on paper: it counts what is made and what is started, and `run` works out what would be heard. */
class Paper {
  currentTime = 0
  readonly sampleRate = RATE
  readonly destination = new Box()
  state = 'running'
  boxes = 0
  started = 0
  /** The highest sample that ever reached the ceiling, 1 being full scale. */
  highest = 0
  private block = 0
  private playing: Playable[] = []

  private box<T extends object>(parts: T, work?: ConstructorParameters<typeof Box>[0]): Box & T {
    this.boxes++
    return Object.assign(new Box(work), parts)
  }

  createBuffer(channels: number, length: number, rate: number): PaperBuffer {
    return new PaperBuffer(channels, length, rate)
  }

  createGain(): Box {
    const gain = new Dial(1)
    return this.box({ gain }, (x, block) => {
      const [a, b] = [gain.at(start(block)), gain.at(start(block + 1))]
      return a === 0 && b === 0 ? SILENT : each(x, (v, i) => v * (a + ((b - a) * i) / BLOCK))
    })
  }

  createStereoPanner(): Box {
    const pan = new Dial(0)
    return this.box({ pan }, (x, block) => {
      const p = pan.at(start(block))
      const [l, r] = [x[0], x[1]]
      if (!l) return SILENT
      const turn = ((r ? (p <= 0 ? p + 1 : p) : (p + 1) / 2) * Math.PI) / 2
      const [c, s] = [Math.cos(turn), Math.sin(turn)]
      if (!r) return [l.map((v) => v * c), l.map((v) => v * s)]
      return p <= 0 ? [l.map((v, i) => v + at(r, i) * c), r.map((v) => v * s)] : [l.map((v) => v * c), r.map((v, i) => v + at(l, i) * s)]
    })
  }

  createBiquadFilter(): Box {
    const memory = [new Float64Array(2), new Float64Array(2)] as const
    const filter: Box & { type: string; frequency: Dial; Q: Dial; gain: Dial } = this.box({ type: 'lowpass', frequency: new Dial(350), Q: new Dial(1), gain: new Dial(0) }, (x, block) => {
      const t = start(block)
      const [b0, b1, b2, a1, a2] = tuned(filter.type, filter.frequency.at(t), filter.Q.at(t), filter.gain.at(t))
      return each(x, (v, _, c) => {
        const z = memory[c as 0 | 1]
        const y = b0 * v + at(z, 0)
        z[0] = b1 * v - a1 * y + at(z, 1)
        z[1] = b2 * v - a2 * y
        return y
      })
    })
    return filter
  }

  createBufferSource(): Box {
    const playbackRate = new Dial(1)
    let [from, offset] = [Infinity, 0]
    const source: Box & Playable = this.box<Playable>(
      {
        playbackRate,
        buffer: null,
        loop: false,
        onended: null,
        until: Infinity,
        start: (when = 0, skip = 0) => {
          this.started++
          ;[from, offset] = [Math.max(when, this.currentTime), skip]
          if (!source.loop && source.buffer) source.until = Math.min(source.until, from + (source.buffer.duration - skip) / playbackRate.value)
          this.playing.push(source)
        },
        stop: (when = 0) => {
          source.until = Math.min(source.until, Math.max(when, this.currentTime))
        },
      },
      (_, block) => {
        const { buffer, loop, until } = source
        if (!buffer || start(block + 1) <= from || start(block) >= until) return SILENT
        const speed = (playbackRate.value * buffer.sampleRate) / RATE
        return Array.from({ length: buffer.numberOfChannels }, (_, c) => {
          const samples = buffer.getChannelData(c)
          return Float32Array.from({ length: BLOCK }, (_, i) => {
            const t = start(block) + i / RATE
            if (t < from || t >= until) return 0
            const p = offset * buffer.sampleRate + (t - from) * RATE * speed
            const k = Math.floor(p)
            const [a, b] = loop ? [k % buffer.length, (k + 1) % buffer.length] : [k, k + 1]
            return at(samples, a) + (at(samples, b) - at(samples, a)) * (p - k)
          })
        })
      },
    )
    return source
  }

  /** It never holds back here, so whatever stays below the ceiling on paper stays below it anywhere. */
  createDynamicsCompressor(): Box {
    const parts = { threshold: new Dial(-24), knee: new Dial(30), ratio: new Dial(12), attack: new Dial(0.003), release: new Dial(0.25) }
    return this.box(parts, (x) => each(x, (v) => v * LIFT))
  }

  createWaveShaper(): Box {
    const shaper: Box & { curve: Float32Array | null } = this.box({ curve: null }, (x) => {
      const curve = shaper.curve ?? new Float32Array([-1, 0, 1])
      const middle = (curve.length - 1) / 2
      return each(x, (v) => {
        this.highest = Math.max(this.highest, Math.abs(v) * HEADROOM)
        return at(curve, Math.round(middle + middle * Math.max(-1, Math.min(1, v))))
      })
    })
    return shaper
  }

  createConvolver(): Box {
    return this.box({ buffer: null, normalize: true }, () => SILENT)
  }

  createPeriodicWave(): object {
    return {}
  }

  createOscillator(): Box {
    return this.box({ frequency: new Dial(440), setPeriodicWave: () => {}, start: () => {} }, () => SILENT)
  }

  /** Works out the next hundredth of a second. */
  run(): Channels {
    const out = this.destination.give(this.block++)
    this.currentTime = start(this.block)
    this.playing = this.playing.filter((source) => {
      if (source.until > this.currentTime) return true
      source.onended?.()
      return false
    })
    return out
  }
}
/** The ceiling of the desk catches what is up to twice full scale. */
const HEADROOM = 2

const foundry = new Foundry()

/** A SoundBoard over the desk on paper, and what it lets through. */
class Listener {
  readonly paper = new Paper()
  readonly ears: SoundBoard
  private readonly sound: Sound

  constructor(volumes: Partial<Volumes> = {}) {
    this.sound = new Sound({ context: this.paper as unknown as BaseAudioContext, foundry })
    this.ears = new SoundBoard(this.sound)
    this.sound.setVolumes(volumes)
  }

  /** Lets some time pass and returns what is heard meanwhile, left and right. */
  async hear(seconds: number, each: (t: number) => void = () => {}): Promise<readonly [left: Float32Array, right: Float32Array]> {
    const n = Math.round((seconds * RATE) / BLOCK)
    const out = [new Float32Array(n * BLOCK), new Float32Array(n * BLOCK)] as const
    for (let k = 0; k < n; k++) {
      each((k * BLOCK) / RATE)
      if (k % 5 === 0) this.sound.tick()
      await this.sound.settled()
      const heard = this.paper.run()
      out.forEach((channel, c) => channel.set(heard[c] ?? heard[0] ?? [], k * BLOCK))
    }
    return out
  }
}

const exhibit = (name: string): Exhibit => EXHIBITS.find((e) => e.name === name) as Exhibit
const top = (...channels: Float32Array[]): number => channels.reduce((most, x) => x.reduce((m, v) => Math.max(m, Math.abs(v)), most), 0)

/** Loudness of the strongest tenth of a second as ears weigh it (ITU-R BS.1770, mono on both sides), in LUFS. */
function loudness({ rate, channels }: Take, gain: number): number {
  const x = (channels[0] as Float32Array).slice()
  new Filter('highShelf', rate, 1682, Math.SQRT1_2, 4).over(x)
  new Filter('high', rate, 38, 0.5).over(x)
  const window = Math.round(rate / 10)
  let [sum, most] = [0, 0]
  x.forEach((v, i) => {
    sum += v * v - at(x, i - window) ** 2
    most = Math.max(most, sum)
  })
  return -0.691 + 10 * Math.log10((2 * gain * gain * most) / window)
}

/** Milliseconds until it can be heard: until 4 ms of it are within 20 dB of its strongest 4 ms. */
function delay({ rate, channels }: Take): number {
  const x = channels[0] as Float32Array
  const step = Math.round(rate / 1000)
  const force = Array.from({ length: Math.floor(x.length / step) }, (_, k) => Math.hypot(...x.subarray(k * step, (k + 4) * step)))
  const most = Math.max(...force)
  return force.findIndex((f) => f > most / 10)
}

const mean = (list: readonly number[]): number => list.reduce((a, b) => a + b, 0) / list.length

beforeAll(async () => {
  vi.stubGlobal('AudioBuffer', PaperBuffer)
  // Everything is baked once and shared by all listeners.
  await new Sound({ context: new Paper() as unknown as BaseAudioContext, foundry }).prepare()
}, 180_000)

afterAll(() => {
  foundry.close()
  vi.unstubAllGlobals()
})

afterEach(() => settings.setState({ volume: DEFAULT_SETTINGS.volume, music: DEFAULT_SETTINGS.music }))

const SRC = resolve(__dirname, '../src')
/** Every source file apart from the workshop itself and its bench. */
const code = (readdirSync(SRC, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !/^(engine\/audio\/|dev\/sound\.ts)/.test(f) && statSync(join(SRC, f)).isFile()).map((f) => ({ f, text: readFileSync(join(SRC, f), 'utf8') }))

describe('names', () => {
  /** What stands in the first argument of every call that asks for a sound. */
  const asked = code.flatMap(({ f, text }) =>
    [...text.matchAll(/\b(?:hear|sound\.play|sound\(\)\.play)\(([^,)]*)/g)].flatMap(([, first = '']) => [...first.matchAll(/(=== )?'([^']*)'/g)].filter(([, compared]) => !compared).map(([, , name = '']) => ({ f, name }))),
  )

  it('has every sound that the game, its places and its journey ask for', () => {
    expect(asked.length).toBeGreaterThan(15)
    expect(asked.filter(({ name }) => !SOUND_NAMES.has(name))).toEqual([])
  })

  it('answers every touch, whatever the thing is made of', () => {
    for (const stuff of [...STUFFS, 'water']) expect(SOUND_NAMES).toContain(`contact-${stuff}`)
  })

  it('explains every name once in the table of the SoundBoard', () => {
    const table = code.find(({ f }) => f === 'game/SoundBoard.ts')?.text ?? ''
    const explained = [...table.matchAll(/^ \* \| (`[^|]+) \|/gm)].flatMap(([, cell = '']) => [...cell.matchAll(/`([^`]+)`/g)].map(([, name = '']) => name))
    expect(explained.slice().sort()).toEqual([...SOUND_NAMES].sort())
  })

  it('fails loudly on a name it does not know', () => {
    const { ears } = new Listener()
    expect(() => ears.play('trumpet')).toThrow(/trumpet/)
    ears.dispose()
  })

  it('can play whatever lies on the bench', () => {
    const { ears } = new Listener()
    for (const e of [...EXHIBITS, busyPlay(20)]) expect(() => perform(ears, e)(e.seconds), e.name).not.toThrow()
    ears.dispose()
  })
})

/**
 * How loud things are at full strength (LUFS of their loudest tenth of a second, before the desk
 * adds 3.8 dB) and after how many milliseconds they are heard at the latest. The syllables of speech reach -20.
 */
const TABLE: ReadonlyArray<{ what: string; names: readonly SoundName[]; loud: readonly [least: number, most: number]; within: number }> = [
  { what: 'the pages', names: ['focus'], loud: [-38, -34], within: 8 },
  { what: 'a choice on a page', names: ['confirm', 'back'], loud: [-24, -20], within: 8 },
  { what: 'whatever a hand or a hoof does', names: ['grip', 'lift', 'notch', 'rope', 'knock', 'slap', 'tock', 'ring', 'crack', 'pop', 'hoof', 'drum', 'string', 'sounding-stone', 'bell', 'goat-bell', 'gong', 'tongue', 'sail', 'wicket', 'shutter'], loud: [-28, -21.5], within: 16 },
  { what: 'things that touch', names: ['contact-stone', 'contact-wood', 'contact-metal', 'contact-clay', 'contact-cloth', 'contact-rope', 'contact-sand'], loud: [-25.5, -19], within: 10 },
  { what: 'things that touch water', names: ['contact-water', 'drop'], loud: [-26, -17.5], within: 32 },
  { what: 'what begins softly', names: ['pool-up', 'pool-down', 'mirror', 'pigment', 'flash', 'flare', 'quill', 'chalk', 'ladle', 'squeak', 'whistle', 'wings', 'leaves', 'broom', 'gate', 'crumble', 'sigh', 'chew', 'throat', 'sip', 'bird'], loud: [-28, -20.5], within: 36 },
  { what: 'what flows, turns or calls', names: ['page', 'paper', 'pour', 'channel', 'spill', 'sandfall', 'water', 'eel', 'heron', 'heron-dry', 'clack', 'creak', 'bleat'], loud: [-29.5, -21], within: 85 },
  { what: 'what is large or far away', names: ['gate-shut', 'roll', 'geese', 'snore', 'sneeze', 'heave', 'gust', 'kettle'], loud: [-26, -20.5], within: 700 },
]

describe('the kit', () => {
  /** The finished takes as they lie on the shelf. */
  const takes = (piece: Piece): Take[] =>
    piece.takes.map((o) => {
      const buffer = foundry.ready(o, new Paper() as unknown as BaseAudioContext) as AudioBuffer
      return { rate: buffer.sampleRate, channels: Array.from({ length: buffer.numberOfChannels }, (_, i) => buffer.getChannelData(i)) }
    })
  const facts = (piece: Piece): { loud: number; delay: number } => {
    const finished = takes(piece)
    return { loud: mean(finished.map((t) => loudness(t, piece.gain))), delay: Math.max(...finished.map(delay)) }
  }

  it('gives every name its place in the table', () => {
    expect(TABLE.flatMap((row) => row.names).sort()).toEqual(Object.keys(WORDS).sort())
  })

  it.each(TABLE)('is as loud and as quick as it should be: $what', ({ names, loud: [least, most], within }) => {
    for (const name of names)
      WORDS[name].pieces.forEach((piece, i) => {
        const heard = facts(piece)
        expect(heard.loud, `${name} ${i}`).toBeGreaterThan(least)
        expect(heard.loud, `${name} ${i}`).toBeLessThan(most)
        expect(heard.delay, `${name} ${i}`).toBeLessThanOrEqual(within)
      })
  })

  it('walks on every ground quietly and without delay, and runs a little louder', () => {
    for (const surface of Object.keys(KIT.walk) as Array<keyof typeof KIT.walk>) {
      const [walk, run] = [facts(KIT.walk[surface]), facts(KIT.run[surface])]
      expect(walk.loud, surface).toBeGreaterThan(-32)
      expect(walk.loud, surface).toBeLessThan(-27.5)
      expect(run.loud - walk.loud, surface).toBeGreaterThan(1)
      expect(run.loud - walk.loud, surface).toBeLessThan(4.5)
      expect(Math.max(walk.delay, run.delay), surface).toBeLessThanOrEqual(18)
    }
  })

  it('is as loud at one height as at another, where the strength is a height', () => {
    for (const [name, { pieces, least }] of Object.entries(WORDS)) {
      if (least < 1) continue
      const loud = pieces.map((piece) => facts(piece).loud)
      expect(Math.max(...loud) - Math.min(...loud), name).toBeLessThan(2.5)
    }
  })

  it('tells good news no louder than bad news', () => {
    const loud = (name: SoundName, i = 0): number => facts(WORDS[name].pieces[i] as Piece).loud
    for (const [one, other] of [['ring', 'tock'], ['heron', 'heron-dry']] as const) expect(Math.abs(loud(one) - loud(other)), one).toBeLessThan(1)
    WORDS['pool-up'].pieces.forEach((_, i) => expect(Math.abs(loud('pool-up', i) - loud('pool-down', i)), `level ${i}`).toBeLessThan(1))
    const said = (yes: boolean): number => mean(['mara', 'odo', 'ines', 'bako', 'keeper'].flatMap((speaker) => [0, 1].map((i) => loudness(bake(order('answer', { speaker, yes }, i)), 1))))
    expect(Math.abs(said(true) - said(false))).toBeLessThan(1.5)
  })

  it('gives everybody the same loudness, whoever speaks and in whatever mood', () => {
    const loud = ['mara', 'odo', 'ines', 'bako', 'keeper'].flatMap((speaker) => MOODS.map((mood, seed) => loudness(bake(order('murmur', { speaker, syllables: 13, mood, seed })), 1)))
    expect(Math.max(...loud) - Math.min(...loud)).toBeLessThan(1.5)
  })

  it('has no take that starts or stops with a click, or that is broken', () => {
    const everything = [...Object.values(KIT.walk), ...Object.values(KIT.run), KIT.thud, KIT.cloth, KIT.leap, KIT.unfold, ...Object.values(KIT.lens), ...Object.values(WORDS).flatMap((w) => w.pieces)]
    for (const piece of everything)
      takes(piece).forEach(({ channels }, i) => {
        const { recipe } = piece.takes[i] as Order
        for (const x of channels) {
          const most = top(x)
          expect(most, recipe).toBeGreaterThan(0.05)
          expect(Number.isFinite(x.reduce((a, b) => a + b, 0)), recipe).toBe(true)
          expect(Math.abs(at(x, 0)), recipe).toBeLessThan(most * 0.01)
          expect(Math.abs(at(x, x.length - 1)), recipe).toBeLessThan(most * 0.01)
        }
      })
  })
})

describe('the score', () => {
  const written = (scene: Scene, phrases = 6): number[] => Array.from({ length: phrases }, (_, i) => compose(scene, i, createRng(`${scene.region} ${scene.act} ${i}`))).flatMap((p) => p.notes.filter((n) => n.instrument !== 'drum').map((n) => n.pitch))

  it('lays the regions around the world in the order of the taxonomy, clockwise from north', () => {
    expect(RING).toEqual(DOMAIN_IDS)
  })

  it('stays in one scale per region, and every one of them has the four notes the things sound in', () => {
    // Danger alone borrows notes from outside.
    const settled = ACTS.filter((act) => act !== 'tension')
    for (const region of RING) {
      const classes = new Set(settled.flatMap((act) => [0, 0.5, 1].flatMap((life) => written({ region, act, life }))).map((pitch) => pitch % 12))
      expect(classes.size, region).toBeLessThanOrEqual(7)
      // A, B, D and E.
      for (const shared of [9, 11, 2, 4]) expect(new Set([...classes, shared]).size, region).toBeLessThanOrEqual(7)
    }
  })

  it('leaves whoever works in peace', () => {
    for (const region of RING) for (const act of ['work', 'hush'] as const) expect(written({ region, act, life: 1 })).toEqual([])
  })
})

/** Writes down what the board tells the machine, and does nothing. */
function witness(): { board: SoundBoard; told: Array<[method: string, ...args: unknown[]]> } {
  const told: Array<[string, ...unknown[]]> = []
  const sound = new Proxy({}, { get: (_, method) => (method === 'running' ? true : (...args: unknown[]) => void told.push([String(method), ...structuredClone(args)])) })
  return { board: new SoundBoard(sound as Sound), told }
}

describe('the board', () => {
  const around = { life: 0.5, height: 0, speed: 0, night: 0, storm: 0 }
  const scene = ({ board, told }: ReturnType<typeof witness>, x: number, z: number, seconds = 0.02): Scene => {
    for (let t = 0; t < seconds; t += 0.02) board.frame(0.02, { x, y: 1.6, z, yaw: 0 }, around)
    return told.filter(([method]) => method === 'setScene').at(-1)?.[1] as Scene
  }

  it('plays the music of the region one is in, and does not waver on its border', () => {
    const w = witness()
    RING.forEach((region, i) => {
      const bearing = (i * Math.PI) / 4
      expect(scene(w, 400 * Math.sin(bearing), -400 * Math.cos(bearing)).region).toBe(region)
    })
    const border = (off: number): Scene => scene(w, 400 * Math.sin(Math.PI / 8 + off), -400 * Math.cos(Math.PI / 8 + off))
    border(-0.3)
    for (const off of [0.02, -0.02, 0.03]) expect(border(off).region).toBe('reasoning')
    expect(border(0.12).region).toBe('planning')
    // At the hub it goes on playing whatever it was playing.
    expect(scene(w, 5, 30).region).toBe('planning')
  })

  it('keeps what a place asked for while one is there, and forgets it far away', () => {
    const w = witness()
    expect(scene(w, 0, -400).act).toBe('calm')
    w.board.mood('work')
    expect(scene(w, 0, -400).act).toBe('work')
    expect(scene(w, 60, -460).act).toBe('work')
    expect(scene(w, 0, -700).act).toBe('calm')
    // Asked for in the moment of an arrival, when the ears are still elsewhere.
    w.board.mood('tension')
    expect(scene(w, 0, 900).act).toBe('tension')
    w.board.mood('calm')
    expect(scene(w, 0, 900).act).toBe('calm')
    w.board.ride(12, 'sand')
    expect(scene(w, 0, 900, 5).act).toBe('travel')
  })

  it('makes nothing of a small hop and the most of a fall that hurts', () => {
    const { board, told } = witness()
    for (const speed of [1, 2, 8, 14, 30]) board.land(speed, 'sand')
    expect(told.filter(([method]) => method === 'land').map(([, force]) => force)).toEqual([0, 0, 0.5, 1, 1])
  })

  it('lets whoever nods answer in the voice they spoke with', () => {
    const { board, told } = witness()
    board.murmur('odile', 9, 'speech', { x: 10, y: 1.7, z: 4 })
    board.play('murmur-yes', { x: 11, z: 4.5 })
    board.play('murmur-no', { x: -20, z: 4 })
    const [near, far] = told.filter(([method]) => method === 'answer')
    expect(near?.slice(1, 3)).toEqual(['odile', true])
    expect(far?.[1]).not.toBe('odile')
    expect(far?.[2]).toBe(false)
  })
})

describe('silence', () => {
  it('is all there is before somebody has touched something', async () => {
    const { paper, ears } = new Listener()
    const go = perform(ears, busyPlay(3))
    for (let t = 0; t < 3; t += 0.05) go(t)
    expect(paper.boxes).toBe(0)
    ears.dispose()
  })

  it('opens the audio system with the first gesture and not before, and closes it in the end', async () => {
    vi.useFakeTimers()
    const opened: Array<Paper & { resume: () => Promise<void>; suspend: () => Promise<void>; close: () => Promise<void> }> = []
    vi.stubGlobal(
      'AudioContext',
      class extends Paper {
        constructor() {
          super()
          opened.push(this as never)
        }
        resume = (): Promise<void> => Promise.resolve(void (this.state = 'running'))
        suspend = (): Promise<void> => Promise.resolve(void (this.state = 'suspended'))
        close = (): Promise<void> => Promise.resolve(void (this.state = 'closed'))
      },
    )
    const ears = new SoundBoard()
    void ears.prepare()
    const go = perform(ears, busyPlay(2))
    for (let t = 0; t < 2; t += 0.1) go(t)
    expect(opened).toHaveLength(0)
    ears.unlock()
    ears.unlock()
    expect(opened).toHaveLength(1)
    ears.pause(true)
    vi.advanceTimersByTime(400)
    expect(opened[0]?.state).toBe('suspended')
    // Somebody turns the pages of the pause.
    ears.unlock()
    expect(opened[0]?.state).toBe('suspended')
    ears.pause(false)
    expect(opened[0]?.state).toBe('running')
    ears.dispose()
    vi.advanceTimersByTime(400)
    expect(opened[0]?.state).toBe('closed')
    vi.useRealTimers()
    vi.stubGlobal('AudioContext', undefined)
  })

  it('opens with the first picture of the world where the page has been touched on the way there', () => {
    const { ears, paper } = new Listener()
    vi.stubGlobal('navigator', { userActivation: { hasBeenActive: true } })
    void ears.prepare()
    expect(paper.boxes).toBe(0)
    perform(ears, busyPlay(1))(0)
    expect(paper.boxes).toBeGreaterThan(0)
    ears.dispose()
    vi.stubGlobal('navigator', undefined)
  })

  it('returns on a pause, with the slider at nothing, and for good after the end', async () => {
    const listener = new Listener()
    const { ears, paper } = listener
    ears.unlock()
    const go = perform(ears, busyPlay(9))
    let t = 0
    const next = async (seconds: number): Promise<number> => {
      const from = t
      const heard = await listener.hear(seconds, (s) => go((t = from + s)))
      return top(...heard)
    }
    expect(await next(1.5)).toBeGreaterThan(0.05)
    ears.pause(true)
    await next(0.5)
    expect(await next(0.3)).toBeLessThan(1e-3)
    ears.pause(false)
    expect(await next(1)).toBeGreaterThan(0.05)
    settings.setState({ volume: 0 })
    await next(0.6)
    expect(await next(0.3)).toBeLessThan(1e-3)
    settings.setState({ volume: DEFAULT_SETTINGS.volume })
    expect(await next(1)).toBeGreaterThan(0.05)
    ears.dispose()
    const before = paper.started
    await next(0.3)
    expect(await next(0.5)).toBeLessThan(1e-4)
    expect(paper.started).toBe(before)
  })
})

describe('the mix', () => {
  it('lets everybody speak from where they stand', async () => {
    for (const side of [-1, 1]) {
      const listener = new Listener({ music: 0, ambience: 0 })
      listener.ears.unlock()
      const heard = await listener.hear(1.6, (t) => {
        listener.ears.frame(0.01, { x: 0, y: 1.6, z: 0, yaw: 0 }, { life: 0, height: 0, speed: 0, night: 0, storm: 0 })
        if (t === 0) listener.ears.murmur('mara', 9, 'speech', { x: 5 * side, y: 1.6, z: -2 })
      })
      const [left, right] = heard.map((x) => decibels(Math.hypot(...x.subarray(0, 48000)))) as [number, number]
      expect((right - left) * side).toBeGreaterThan(6)
      listener.ears.dispose()
    }
  })

  it('hears a river where its water is, not where its bed is', async () => {
    let head = 0
    const [river, desert] = [new Listener({ music: 0 }), new Listener({ music: 0 })]
    river.ears.waters.add({ kind: 'stream', size: 0.7, at: [{ x: 4, z: 150 }, { x: 4, z: 0 }, { x: 4, z: -150 }], wet: (along) => (head - along) / 7 })
    /** What the river adds to a second in the desert, beside metre 150 of its bed. */
    const adds = async (): Promise<number> => {
      const [wet, dry] = (await Promise.all(
        [river, desert].map(async (listener) => {
          const stand = (): void => listener.ears.frame(0.01, { x: 0, y: 1.6, z: 0, yaw: 0 }, { life: 0, height: 0, speed: 0, night: 0, storm: 0 })
          await listener.hear(1.5, stand)
          return (await listener.hear(1, stand))[0]
        }),
      )) as [Float32Array, Float32Array]
      return Math.hypot(...wet.map((v, i) => v - at(dry, i)))
    }
    for (const { ears } of [river, desert]) ears.unlock()
    expect(await adds()).toBe(0)
    head = 135
    const near = await adds()
    expect(near).toBeGreaterThan(0)
    head = 170
    expect(decibels((await adds()) / near)).toBeGreaterThan(3)
    for (const { ears } of [river, desert]) ears.dispose()
  })

  it('rides on water about as loudly as on sand', async () => {
    const [sand, water] = await Promise.all(
      ['ride over sand', 'ride over water'].map(async (name) => {
        const listener = new Listener({ music: 0, ambience: 0 })
        listener.ears.unlock()
        const ride = exhibit(name)
        const channels = await listener.hear(ride.seconds, perform(listener.ears, ride))
        listener.ears.dispose()
        return loudness({ rate: RATE, channels: [...channels] }, 1)
      }),
    )
    expect(sand).toBeGreaterThan(-26)
    expect(Math.abs((water as number) - (sand as number))).toBeLessThan(3)
  })

  it('never bends a sample in the busiest seconds of the Cistern', async () => {
    const listener = new Listener()
    listener.ears.unlock()
    const cistern = exhibit('The busy seconds of the Cistern')
    const heard = await listener.hear(cistern.seconds, perform(listener.ears, cistern))
    // The ceiling is straight up to 0.6 of full scale; what stays below that leaves the desk as it came.
    expect(listener.paper.highest).toBeGreaterThan(0.1)
    expect(listener.paper.highest).toBeLessThan(0.6)
    expect(top(...heard)).toBeLessThan(0.6)
    listener.ears.dispose()
  })

  it('stays below the ceiling even if everything happens at once', async () => {
    const listener = new Listener()
    listener.ears.unlock()
    const all = busyPlay(12)
    const heard = await listener.hear(all.seconds, perform(listener.ears, all))
    expect(top(...heard)).toBeLessThan(0.87)
    listener.ears.dispose()
  })
})
