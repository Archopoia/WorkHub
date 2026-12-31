import * as THREE from 'three'
import type { CameraRig } from '@/engine/CameraRig'
import { lang, type Text } from '@/i18n/text'
import type { Actor } from './Actor'
import { isSceneLeft, SceneLeft, type Clockwork } from './Clockwork'
import { hud, setHud, type WordsView } from './hud'
import { settings } from './settings'
import type { Aside, Picture, SayOptions, Step, Story, Tone } from './stage'

export interface StoryHost {
  clock: Clockwork
  rig: CameraRig
  /** Where the player's head is, for people who look at them. */
  face(): THREE.Vector3
  /** Speaks a wordless murmur. */
  murmur(id: string, syllables: number, tone: Tone, at: THREE.Vector3): void
}

/** Lines kept for the pause page. */
const KEPT = 40
let nextWords = 1

export function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length
}

/** Tells one scene. A scene owns a signal; when it is aborted, everything it shows disappears. */
export class Storyteller implements Story {
  constructor(
    private readonly host: StoryHost,
    readonly signal: AbortSignal | undefined,
    private readonly place: (x: number, z: number, y: number) => THREE.Vector3,
  ) {
    signal?.addEventListener('abort', () => this.clear(), { once: true })
  }

  async say(who: Actor, text: Text, { gesture, tone = 'speech', to }: SayOptions = {}): Promise<void> {
    const { host } = this
    const words = countWords(text[lang()])
    const syllables = Math.min(18, Math.max(2, Math.round(words * 1.3)))
    const read = settings.getState().words
    const target = to ?? host.face
    who.face(target)
    who.watch(target())
    if (gesture) who.gesture(gesture)
    who.figure.talking = true
    host.murmur(who.id, syllables, tone, who.crown())
    const line: WordsView = { id: nextWords++, at: who.crown, speaker: who.name, text }
    hud.setState((s) => ({ said: [...s.said.slice(-KEPT), { speaker: who.name, text }], ...(read ? { words: [...s.words.filter((w) => w.at !== who.crown), line] } : {}) }))
    try {
      await host.clock.wait(Math.max(1.1, syllables * 0.13), this.signal)
    } finally {
      who.figure.talking = false
      if (to) who.watch(null)
    }
    if (read) {
      const gone = (): void => hud.setState((s) => ({ words: s.words.filter((w) => w.id !== line.id) }))
      host.clock.wait(1.4 + words * 0.36 - syllables * 0.13, this.signal).then(gone, gone)
    }
  }

  wait(seconds: number): Promise<void> {
    return this.host.clock.wait(seconds, this.signal)
  }

  until(condition: () => boolean): Promise<void> {
    return this.host.clock.until(condition, this.signal)
  }

  glance(x: number, z: number, y: number, seconds?: number): void {
    this.host.rig.glance(this.place(x, z, y), seconds)
  }

  picture(shot: Picture | null): void {
    const { rig } = this.host
    if (!shot) {
      rig.release()
      return
    }
    const { from, to, fov, ease } = shot
    rig.shot({ position: this.place(from[0], from[2], from[1]), lookAt: this.place(to[0], to[2], to[1]), ...(fov ? { fov } : {}), ...(ease !== undefined ? { ease } : {}) })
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

  aside(play: (step: Step) => Promise<void>): Aside {
    let cut: () => void = () => {}
    let running = true
    const broken = new Promise<never>((_, reject) => {
      cut = () => reject(new SceneLeft())
    })
    broken.catch(() => {})
    const step: Step = (work) => {
      work.catch(() => {})
      return Promise.race([work, broken])
    }
    const done = play(step).then(
      () => true,
      (e: unknown) => {
        if (!isSceneLeft(e)) throw e
        return false
      },
    )
    void done.finally(() => {
      running = false
    })
    return {
      done,
      get running() {
        return running
      },
      cut: () => cut(),
    }
  }

  private clear(): void {
    this.host.rig.release()
    setHud({ curtain: 0, words: [] })
  }
}
