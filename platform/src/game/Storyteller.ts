import * as THREE from 'three'
import type { CameraRig } from '@/engine/CameraRig'
import type { Player } from '@/engine/player/Player'
import { lang, type Text } from '@/i18n/text'
import type { Actor } from './Actor'
import { pending, type Clockwork } from './Clockwork'
import { caption, hud, setHud, type BalloonView, type ChoiceOption, type SheetView } from './hud'
import type { Recorder } from './Journal'
import type { LookFrom, SheetHandle, Story } from './stage'

/** The scribe who travels with the player: speaks whenever nobody else is named. */
export interface Scribe {
  readonly name: Text
  readonly at: () => THREE.Vector3
  talk(seconds: number): void
}

export interface StoryHost {
  clock: Clockwork
  rig: CameraRig
  player: Player
  recorder: Recorder
  scribe: Scribe
  /** Speaks a wordless murmur. */
  murmur(id: string, syllables: number, tone: string): void
  walk(x: number, z: number, signal: AbortSignal | undefined): Promise<void>
}

const A = new THREE.Vector3()
const B = new THREE.Vector3()
let nextBalloon = 1

export function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length
}

/** Tells one scene. A scene owns a signal; when it is aborted, everything it shows disappears. */
export class Storyteller implements Story {
  /** Conversations hold the player still; the game reads this every frame. */
  private holds = 0
  private lastHeld = -10
  private readonly toLocal: (p: readonly [number, number, number]) => THREE.Vector3

  constructor(
    private readonly host: StoryHost,
    readonly signal: AbortSignal | undefined,
    place: (x: number, z: number, y: number) => THREE.Vector3,
  ) {
    this.toLocal = (p) => place(p[0], p[2], p[1])
    signal?.addEventListener('abort', () => this.clear(), { once: true })
  }

  /** True while the player is listening, answering, or between two lines of the same talk. */
  get holding(): boolean {
    return this.holds > 0 || this.host.clock.time - this.lastHeld < 0.15
  }

  async say(who: Actor | null, text: Text, options: { gesture?: Parameters<Actor['gesture']>[0]; tone?: 'speech' | 'shout' | 'thought' } = {}): Promise<void> {
    const { host } = this
    const words = countWords(text[lang()])
    const id = `b${nextBalloon++}`
    const start = host.clock.time
    if (options.gesture) who?.gesture(options.gesture)
    if (who) who.figure.talking = true
    else host.scribe.talk(words * 0.2)
    host.murmur(who?.id ?? 'scribe', Math.min(24, Math.round(words * 1.4)), options.tone ?? 'speech')
    this.hold()
    try {
      await pending<void>(this.signal, (resolve) => {
        const balloon: BalloonView = { id, at: who ? who.crown : host.scribe.at, speaker: who?.name ?? host.scribe.name, text, tone: options.tone ?? 'speech', next: () => resolve() }
        hud.setState((s) => ({ balloons: [...s.balloons.filter((b) => !b.next), balloon] }))
        return () => hud.setState((s) => ({ balloons: s.balloons.filter((b) => b.id !== id) }))
      })
    } finally {
      if (who) who.figure.talking = false
      this.release()
    }
    host.recorder.event('read', { who: who?.id ?? 'scribe', words, seconds: round(host.clock.time - start) })
  }

  bark(who: Actor | null, text: Text, seconds?: number): void {
    const { host } = this
    const words = countWords(text[lang()])
    const id = `b${nextBalloon++}`
    const balloon: BalloonView = { id, at: who ? who.crown : host.scribe.at, speaker: null, text, tone: 'bark', next: null }
    hud.setState((s) => ({ balloons: [...s.balloons.filter((b) => b.next !== null || b.at !== balloon.at), balloon] }))
    if (who) who.figure.talking = true
    else host.scribe.talk(words * 0.2)
    host.murmur(who?.id ?? 'scribe', Math.min(16, words), 'speech')
    const done = (): void => {
      if (who) who.figure.talking = false
      hud.setState((s) => ({ balloons: s.balloons.filter((b) => b.id !== id) }))
    }
    host.clock.wait(seconds ?? 1.6 + words * 0.32, this.signal).then(done, done)
  }

  async choose(prompt: Text | null, options: ChoiceOption[], look: { as?: 'lines' | 'cards'; who?: Actor | null } = {}): Promise<string> {
    const { host } = this
    const start = host.clock.time
    this.hold()
    const balloonId = `b${nextBalloon++}`
    if (prompt && look.who !== undefined) {
      const at = look.who ? look.who.crown : host.scribe.at
      hud.setState((s) => ({ balloons: [...s.balloons, { id: balloonId, at, speaker: look.who?.name ?? host.scribe.name, text: prompt, tone: 'speech', next: null }] }))
      host.murmur(look.who?.id ?? 'scribe', Math.min(20, countWords(prompt[lang()])), 'speech')
    }
    try {
      const id = await pending<string>(this.signal, (resolve) => {
        setHud({ choice: { prompt: look.who !== undefined ? null : prompt, options, look: look.as ?? 'lines', index: 0, pick: resolve } })
        return () => setHud({ choice: null })
      })
      host.recorder.event('choice', { ids: options.map((o) => o.id), picked: id, seconds: round(host.clock.time - start) })
      return id
    } finally {
      hud.setState((s) => ({ balloons: s.balloons.filter((b) => b.id !== balloonId) }))
      this.release()
    }
  }

  async seal(question: Text): Promise<number> {
    const { host } = this
    const start = host.clock.time
    this.hold()
    try {
      const seals = await pending<number>(this.signal, (resolve) => {
        setHud({ seal: { question, index: 3, answer: resolve } })
        return () => setHud({ seal: null })
      })
      host.recorder.event('seal', { seals, seconds: round(host.clock.time - start) })
      return seals
    } finally {
      this.release()
    }
  }

  tell(text: Text, seconds?: number): void {
    caption(text, seconds ?? 2.4 + countWords(text[lang()]) * 0.36)
  }

  wait(seconds: number): Promise<void> {
    return this.host.clock.wait(seconds, this.signal)
  }

  until(condition: () => boolean): Promise<void> {
    return this.host.clock.until(condition, this.signal)
  }

  look(shot: LookFrom | null): void {
    if (!shot) {
      this.host.rig.release()
      return
    }
    this.host.rig.shot({ position: this.toLocal(shot.from), lookAt: this.toLocal(shot.to), ...(shot.fov ? { fov: shot.fov } : {}), ...(shot.ease !== undefined ? { ease: shot.ease } : {}) })
  }

  /** Over the shoulder of the listener, slightly to the side, never through a wall. */
  frame(a: Actor, b: Actor | 'player' = 'player'): void {
    const { rig, player } = this.host
    A.copy(a.position)
    B.copy(b === 'player' ? player.shown : b.position)
    const dx = A.x - B.x
    const dz = A.z - B.z
    const d = Math.max(0.8, Math.hypot(dx, dz))
    const ux = dx / d
    const uz = dz / d
    const side = Math.sign(Math.sin(rig.yaw - Math.atan2(ux, -uz))) || 1
    const position = new THREE.Vector3(B.x - ux * 1.9 - uz * side * 1.25, Math.max(A.y, B.y) + 1.95, B.z - uz * 1.9 + ux * side * 1.25)
    const lookAt = new THREE.Vector3(A.x * 0.72 + B.x * 0.28, A.y * 0.72 + B.y * 0.28 + 1.42, A.z * 0.72 + B.z * 0.28)
    rig.shot({ position, lookAt, fov: 42, ease: 0.8 })
  }

  async curtain(closed: boolean, seconds = 0.6): Promise<void> {
    const { clock } = this.host
    const from = hud.getState().curtain
    const to = closed ? 1 : 0
    const start = clock.time
    while (clock.time - start < seconds) {
      setHud({ curtain: from + (to - from) * Math.min(1, (clock.time - start) / seconds) })
      await clock.wait(1 / 30, this.signal)
    }
    setHud({ curtain: to })
  }

  walk(x: number, z: number): Promise<void> {
    const p = this.toLocal([x, 0, z])
    return this.host.walk(p.x, p.z, this.signal)
  }

  sheet(sheet: Omit<SheetView, 'close' | 'dock'> & { dock?: SheetView['dock']; closable?: boolean }): SheetHandle {
    let close: () => void = () => {}
    this.hold()
    const closed = pending<void>(this.signal, (resolve) => {
      close = () => resolve()
      const { closable = true, dock = 'center', ...view } = sheet
      setHud({ sheet: { ...view, dock, close: closable ? close : null } })
      return () => {
        if (hud.getState().sheet?.id === sheet.id) setHud({ sheet: null })
      }
    }).finally(() => this.release())
    closed.catch(() => {})
    return {
      closed,
      close: () => close(),
      update: (props) => {
        const now = hud.getState().sheet
        if (now?.id === sheet.id) setHud({ sheet: { ...now, props: { ...now.props, ...props } } })
      },
    }
  }

  private hold(): void {
    this.holds++
  }

  private release(): void {
    this.holds--
    this.lastHeld = this.host.clock.time
  }

  private clear(): void {
    this.host.rig.release()
    setHud({ curtain: 0 })
  }
}

function round(t: number): number {
  return Math.round(t * 1000) / 1000
}
