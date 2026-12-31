import * as THREE from 'three'
import type { Player } from '@/engine/player/Player'
import type { HandsOn } from '@/engine/player/stance'
import type { Destination, Held, Load, Reachable, Touch } from './reach'

/** What the hands report, for the record of the visit. */
export type HandNote = (kind: string, data: Record<string, unknown>) => void

/** Seconds of holding on without a direction before the hands haul by themselves. */
const NUDGE = 0.65
/** Seconds beside something usable, never having used its like, before a key is shown. */
const HINT = 2.4
/** How far around the eyes are caught by things that can be used, metres. */
const NOTICE = 5

const V = new THREE.Vector3()

function isLoad(hands: HandsOn | null): hands is Load {
  return hands !== null && typeof (hands as Partial<Load>).drop === 'function'
}

/**
 * The player's own hands: they find what is meant, take hold, haul with the stick and put
 * things where they belong. One key does all of it. What is in reach shows in the body
 * itself, which looks at it and half raises a hand.
 */
export class Hands {
  focus: Reachable | Destination | null = null
  /** Hold with one press and let go with the next, instead of keeping the key down. */
  latch = false
  /** Point at which a key should be shown to somebody who does not know it yet. */
  readonly hint = new THREE.Vector3()
  hinting = false
  /** What the player has done with their hands so far, by kind. */
  private readonly done = new Map<Touch, number>()
  private readonly things = new Set<Reachable>()
  private readonly places = new Set<Destination>()
  private held: { grip: Held; thing: Reachable; since: number } | null = null
  private down = false
  private driven = false
  private idle = 0
  private beside = 0
  private time = 0
  private readonly eye = new THREE.Vector3()
  private readonly cue: HandsOn = {
    pose: ({ figure, shown }) => {
      const { focus } = this
      if (!focus || this.player.mover.speed > 4.6) return
      focus.at(this.eye)
      if (Math.hypot(this.eye.x - shown.x, this.eye.z - shown.z) > 1.9) return
      figure.reach.right = this.eye
      figure.reach.firm = 0.34
    },
  }

  constructor(
    private readonly player: Player,
    private readonly note: HandNote,
  ) {
    player.cue = this.cue
  }

  /** Puts something within reach of the player; returns how to take it away again. */
  offer(thing: Reachable): () => void {
    this.things.add(thing)
    return () => {
      this.things.delete(thing)
      if (this.held?.thing === thing) this.letGo()
      if (this.focus === thing) this.focus = null
    }
  }

  /** Opens a place where loads can go. */
  open(place: Destination): () => void {
    this.places.add(place)
    return () => {
      this.places.delete(place)
      if (this.focus === place) this.focus = null
    }
  }

  get load(): Load | null {
    const { busy } = this.player
    return isLoad(busy) ? busy : null
  }

  get hauling(): boolean {
    return this.held !== null
  }

  /** Whether anything usable is in reach right now. */
  get ready(): boolean {
    return this.focus !== null || this.held !== null || this.load !== null
  }

  knows(touch: Touch): boolean {
    return (this.done.get(touch) ?? 0) > 0
  }

  find(id: string): Reachable | Destination | null {
    for (const t of this.things) if (t.id === id) return t
    for (const p of this.places) if (p.id === id) return p
    return null
  }

  /** The key went down. */
  press(): void {
    this.down = true
    if (this.held) {
      if (this.latch) this.letGo()
      return
    }
    const { focus, load, player } = this
    if (load) {
      if (focus && 'receive' in focus && focus.takes(load)) {
        this.learnt(focus.touch)
        this.note('hand', { do: focus.touch, load: load.id, to: focus.id })
        focus.receive(load, player)
      } else {
        this.note('hand', { do: 'drop', load: load.id })
        load.drop()
      }
      return
    }
    if (!focus || !('begin' in focus)) return
    const grip = focus.begin(player)
    if (grip) {
      this.held = { grip, thing: focus, since: this.time }
      this.driven = false
      this.idle = 0
    } else {
      this.learnt(focus.touch)
      this.note('hand', { do: focus.touch, id: focus.id })
    }
  }

  /** The key came up. */
  lift(): void {
    this.down = false
    if (this.held && !this.latch) this.letGo()
  }

  letGo(): void {
    const { held } = this
    if (!held) return
    this.held = null
    held.grip.letGo()
    this.note('hand', { do: 'haul', id: held.thing.id, seconds: Math.round((this.time - held.since) * 100) / 100 })
  }

  /** Puts down whatever is held, for scenes that end. */
  empty(): void {
    this.letGo()
    this.load?.drop()
  }

  /** `x`, `z`: where the stick points in the world. `view`: heading of the camera. */
  tick(dt: number, x: number, z: number, view: number, active: boolean): void {
    this.time += dt
    const { held } = this
    if (held) {
      held.grip.drive(x, z)
      if (Math.hypot(x, z) > 0.25) this.driven = true
      if (held.grip.closed) {
        this.learnt('haul')
        this.idle += dt
        if (!this.driven && this.idle > NUDGE) {
          held.grip.nudge()
          this.driven = true
        }
      }
      if (!this.down && !this.latch) this.letGo()
    }
    this.look(view, active && !held)
    this.remind(dt)
  }

  private look(view: number, active: boolean): void {
    const { player, load } = this
    const { figure, position } = player
    if (!active) {
      this.focus = null
      if (this.held) figure.gaze = this.held.thing.at(this.eye)
      return
    }
    let best: Reachable | Destination | null = null
    let bestScore = Number.POSITIVE_INFINITY
    let near: Reachable | Destination | null = null
    let nearest = NOTICE
    const weigh = (thing: Reachable | Destination): void => {
      thing.at(V)
      const up = V.y - position.y
      const dx = V.x - position.x
      const dz = V.z - position.z
      const d = Math.hypot(dx, dz)
      if (up < -1.4 || up > 2.6 || d > NOTICE) return
      const bearing = Math.atan2(dx, -dz)
      const body = d < 0.35 ? 1 : Math.cos(bearing - player.yaw)
      const eyes = d < 0.35 ? 1 : Math.cos(bearing - view)
      if (d < nearest && body > 0.2) {
        nearest = d
        near = thing
      }
      if (d > thing.reach || (body < -0.15 && eyes < 0.1)) return
      const score = (d / thing.reach) * 0.7 + (1 - body) * 0.45 + (1 - eyes) * 0.35 - ((thing as Reachable).priority ?? 0) - (thing === this.focus ? 0.12 : 0)
      if (score < bestScore) {
        bestScore = score
        best = thing
      }
    }
    if (load) {
      for (const p of this.places) if (p.takes(load)) weigh(p)
    } else {
      for (const t of this.things) if (t.open()) weigh(t)
    }
    if (best !== this.focus) this.beside = 0
    this.focus = best
    const seen = (best ?? near) as Reachable | Destination | null
    figure.gaze = seen ? seen.at(this.eye) : null
  }

  private remind(dt: number): void {
    const { focus } = this
    this.beside = focus && this.player.mover.speed < 0.6 ? this.beside + dt : 0
    this.hinting = focus !== null && this.beside > HINT && !this.knows(focus.touch)
    if (this.hinting && focus) focus.at(this.hint)
  }

  private learnt(touch: Touch): void {
    this.done.set(touch, (this.done.get(touch) ?? 0) + 1)
  }
}
