import * as THREE from 'three'

/** Something worth a close look through the spyglass. */
export interface Lookable {
  id: string
  at: THREE.Vector3 | (() => THREE.Vector3)
  /** Size of the thing, metres: how precisely one has to look at it. */
  radius: number
  /** Farthest distance from which it can be examined. */
  range?: number
  /** Called when a look ends, with the seconds it lasted. */
  seen?(seconds: number): void
}

/** Shorter than this, the eye only passed over it, seconds. */
const GLIMPSE = 0.12

const V = new THREE.Vector3()
const F = new THREE.Vector3()

/** Knows what the spyglass rests on, and for how long. */
export class Looks {
  private readonly things = new Set<Lookable>()
  private now: { thing: Lookable; since: number; distance: number } | null = null

  constructor(private readonly note: (id: string, seconds: number, distance: number) => void) {}

  add(thing: Lookable): () => void {
    this.things.add(thing)
    return () => {
      this.things.delete(thing)
      if (this.now?.thing === thing) this.now = null
    }
  }

  /** What the glass rests on right now. */
  get resting(): Lookable | null {
    return this.now?.thing ?? null
  }

  update(camera: THREE.PerspectiveCamera, on: boolean, time: number): void {
    let found: Lookable | null = null
    let distance = 0
    if (on) {
      camera.getWorldDirection(F)
      let least = 1
      for (const thing of this.things) {
        V.copy(typeof thing.at === 'function' ? thing.at() : thing.at).sub(camera.position)
        const d = V.length()
        if (d > (thing.range ?? 60) || d < 0.05) continue
        const cos = V.dot(F) / d
        if (cos <= 0) continue
        const off = Math.acos(Math.min(1, cos)) / Math.max(0.02, Math.atan(thing.radius / d))
        if (off < least) {
          least = off
          found = thing
          distance = d
        }
      }
    }
    const { now } = this
    if (now && now.thing !== found) {
      const seconds = time - now.since
      if (seconds > GLIMPSE) {
        now.thing.seen?.(seconds)
        this.note(now.thing.id, seconds, now.distance)
      }
      this.now = null
    }
    if (found && !this.now) this.now = { thing: found, since: time, distance }
  }
}
