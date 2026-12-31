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

/**
 * What the hands forgive, the same for everybody and every device: a press this long before
 * something comes into reach still takes it, a finger that slipped off may come back this
 * soon, and one that bounces does not undo what it has just done. Seconds.
 */
const EARLY = 0.15
const SLIP = 0.12
const BOUNCE = 0.2
/** What is meant already stays in reach for this much longer a way, metres. */
const LINGER = 0.3
/** How far beside a thing a tap may land, metres. */
const AIM = 0.6
/** Below this pace nothing new will come into reach, metres per second. */
const HALT = 0.5

/** How far below and above the feet a hand can work, metres. */
const LOWEST = -1.4
const HIGHEST = 2.6

/** One's own body for a tap: its radius, and from where to where it goes above the feet, metres. */
const SELF = { radius: 0.45, from: -0.1, to: 1.9 }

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
  /** `kept`: it stays closed until the next press, with no key held down. */
  private held: { grip: Held; thing: Reachable; since: number; kept: boolean } | null = null
  /** It is still held from before a page covered the world; the next press takes it over. */
  private staying = false
  private down = false
  /** Seconds a press goes on waiting for something to come into reach, and an open hand for the finger to come back. */
  private early = 0
  private slip = 0
  private acted = Number.NEGATIVE_INFINITY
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

  /** A page covers the world: nobody can keep a key down meanwhile, and nothing slips out of the hands for that. */
  stay(): void {
    this.staying = this.held !== null && !this.held.kept
  }

  /** The key went down. */
  press(): void {
    this.down = true
    if (this.staying) {
      this.staying = false
      return
    }
    const bounced = this.time - this.acted < BOUNCE
    if (this.held) {
      if (!this.held.kept || bounced) return
      this.letGo()
      this.acted = this.time
    } else if (!bounced && !this.act()) {
      if (this.player.mover.speed > HALT) this.early = EARLY
      else this.putDown()
    }
  }

  /** The key came up. */
  lift(): void {
    this.down = false
    this.slip = SLIP
  }

  /**
   * A tap on the picture, for people who play with a mouse or a finger alone; `ray` goes from
   * the eye through the tapped point. True when it was meant for the hands: it met something in
   * reach, or oneself with something in the arms. Anywhere else is a way to go, also right before
   * one's feet.
   */
  tap(ray: THREE.Ray): boolean {
    if ((this.held && !this.held.kept && !this.staying) || this.time - this.acted < 2 * BOUNCE) return true
    const grasped = this.held?.thing ?? null
    this.letGo()
    const met = this.nearest(ray, grasped)
    if (met) {
      if (met === grasped) {
        this.acted = this.time
        return true
      }
      this.focus = met
      this.act()
      // Nobody can keep a tap down: heavy things stay in the hands until the next one.
      if (this.held) this.held.kept = true
      return true
    }
    if (!this.load || !this.self(ray)) return false
    this.putDown()
    return true
  }

  /** Whether a ray meets one's own body. */
  private self({ origin, direction }: THREE.Ray): boolean {
    const { x, y, z } = this.player.position
    const level = direction.x ** 2 + direction.z ** 2
    if (level < 1e-6) return Math.hypot(origin.x - x, origin.z - z) < SELF.radius
    // Where it passes the upright line through the body most closely.
    const way = ((x - origin.x) * direction.x + (z - origin.z) * direction.z) / level
    V.copy(direction).multiplyScalar(way).add(origin)
    return way > 0 && Math.hypot(V.x - x, V.z - z) < SELF.radius && V.y > y + SELF.from && V.y < y + SELF.to
  }

  /** Does whatever the hands can do right here. False when there is nothing to do. */
  private act(): boolean {
    const { focus, load, player } = this
    if (!focus) return false
    if (load) {
      if (!('receive' in focus) || !focus.takes(load)) return false
      this.learnt(focus.touch)
      this.note('hand', { do: focus.touch, load: load.id, to: focus.id })
      focus.receive(load, player)
    } else {
      if (!('begin' in focus)) return false
      const grip = focus.begin(player)
      if (grip) {
        this.held = { grip, thing: focus, since: this.time, kept: this.latch }
        this.driven = false
        this.idle = 0
      } else {
        this.learnt(focus.touch)
        this.note('hand', { do: focus.touch, id: focus.id })
      }
    }
    this.acted = this.time
    this.early = 0
    return true
  }

  private putDown(): void {
    const { load } = this
    if (!load) return
    this.acted = this.time
    this.note('hand', { do: 'drop', load: load.id })
    load.drop()
  }

  /** The thing in reach that a tap has met, if any. */
  private nearest(ray: THREE.Ray, grasped: Reachable | null): Reachable | Destination | null {
    const { load, player } = this
    const near = load ? [...this.places].filter((p) => p.takes(load)) : [...this.things].filter((t) => t === grasped || t.open())
    let best: Reachable | Destination | null = null
    let least = AIM
    for (const thing of near) {
      thing.at(V)
      const up = V.y - player.position.y
      if (up < LOWEST || up > HIGHEST || Math.hypot(V.x - player.position.x, V.z - player.position.z) > thing.reach + LINGER) continue
      const off = ray.distanceToPoint(V)
      if (off >= least) continue
      least = off
      best = thing
    }
    return best
  }

  letGo(): void {
    const { held } = this
    if (!held) return
    this.held = null
    this.staying = false
    held.grip.letGo()
    this.note('hand', { do: 'haul', id: held.thing.id, seconds: Math.round((this.time - held.since) * 100) / 100 })
  }

  /** Puts down whatever is held, for scenes that end. */
  empty(): void {
    this.early = 0
    this.letGo()
    this.load?.drop()
  }

  /** `x`, `z`: where the stick points in the world. `view`: heading of the camera. */
  tick(dt: number, x: number, z: number, view: number, active: boolean): void {
    this.time += dt
    const { held } = this
    if (held) {
      const firm = this.down || held.kept || this.staying
      // A hand that has slipped neither pulls nor lets go yet.
      held.grip.drive(firm ? x : 0, firm ? z : 0)
      if (Math.hypot(x, z) > 0.25) this.driven = true
      if (held.grip.closed) {
        this.learnt('haul')
        if (!this.staying) this.idle += dt
        if (!this.driven && this.idle > NUDGE) {
          held.grip.nudge()
          this.driven = true
        }
      }
      if (!firm && (this.slip -= dt) <= 0) this.letGo()
    }
    this.look(view, active && !held)
    if (this.early > 0) this.attend(dt)
    this.remind(dt)
  }

  /** The key was pressed on the way to something. */
  private attend(dt: number): void {
    // Heavy things need a hand that is still closed.
    if ((this.focus?.touch !== 'haul' || this.down || this.latch) && this.act()) return
    this.early -= dt
    if (this.early <= 0) this.putDown()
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
      if (up < LOWEST || up > HIGHEST || d > NOTICE) return
      const bearing = Math.atan2(dx, -dz)
      const body = d < 0.35 ? 1 : Math.cos(bearing - player.yaw)
      const eyes = d < 0.35 ? 1 : Math.cos(bearing - view)
      if (d < nearest && body > 0.2) {
        nearest = d
        near = thing
      }
      if (d > thing.reach + (thing === this.focus ? LINGER : 0) || (body < -0.15 && eyes < 0.1)) return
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
