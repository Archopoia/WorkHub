import * as THREE from 'three'
import type { Player } from '@/engine/player/Player'
import type { HandsOn } from '@/engine/player/stance'
import type { Text } from '@/i18n/text'
import type { Destination, Held, Load, Reachable, Touch } from './reach'

/** What the hands report, for the record of the visit. */
export type HandNote = (kind: string, data: Record<string, unknown>) => void

/** Seconds of holding on without a direction before the hands haul by themselves. */
const NUDGE = 0.65
/**
 * A press shorter than this is a tap, seconds. What is heavy is hauled to its next resting place by
 * it, whatever the device: nobody has to know that a key wants to be kept down.
 */
const TAP = 0.4
/** The hands of somebody who has tapped open again when it has been slower than this for so long, metres per second and seconds. */
const CREEP = 0.03
const REST = 0.5
/** They give up on what they do not get at within this time, seconds. */
const STEP_UP = 3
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
/** How far beside a thing a tap may land, metres; and how near one goes to it then, as a share of its reach. */
const AIM = 0.6
const NEAR = 0.6
/** Below this pace nothing new will come into reach, metres per second. */
const HALT = 0.5

/** How far below and above the feet a hand can work, metres. */
const LOWEST = -1.4
const HIGHEST = 2.6

/** One's own body for a tap: its radius, and from where to where it goes above the feet, metres. */
const SELF = { radius: 0.45, from: -0.1, to: 1.9 }

/**
 * Something in the hands. They open again when the key comes up, at the next press, when what is heavy has
 * come to rest, or, where the key has another use meanwhile, once it is over.
 */
interface Grasp {
  grip: Held
  thing: Reachable
  since: number
  until: 'lift' | 'press' | 'rest' | 'over'
}

const V = new THREE.Vector3()

/** What the key does with things that say nothing of their own. */
const DOES: Record<Touch, Text> = {
  haul: { en: 'Take hold', fr: 'Saisir' },
  take: { en: 'Pick up', fr: 'Prendre' },
  give: { en: 'Put here', fr: 'Poser ici' },
  tie: { en: 'Tie here', fr: 'Nouer ici' },
  lead: { en: 'Lead', fr: 'Conduire' },
  pat: { en: 'Stroke', fr: 'Caresser' },
  sit: { en: 'Sit down', fr: 'S’asseoir' },
}
const DOWN: Text = { en: 'Put down', fr: 'Poser' }
const STEER: Text = { en: 'Pull or push', fr: 'Tirer ou pousser' }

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
  /** Where the key is shown for what is in reach. */
  readonly hint = new THREE.Vector3()
  /** What the player has done with their hands so far, by kind. */
  private readonly done = new Map<Touch, number>()
  private readonly things = new Set<Reachable>()
  private readonly places = new Set<Destination>()
  private held: Grasp | null = null
  private down = false
  /** When the key went down. */
  private pressed = 0
  /** Where what is held was a moment ago, and for how long it has been there, seconds. */
  private readonly there = new THREE.Vector3()
  private resting = 0
  /** Seconds a press goes on waiting for something to come into reach, and an open hand for the finger to come back. */
  private early = 0
  private slip = 0
  private acted = Number.NEGATIVE_INFINITY
  private driven = false
  private idle = 0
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
    const { held } = this
    const bounced = this.time - this.acted < BOUNCE
    this.down = true
    // The finger that has only slipped off is back.
    if (held?.until === 'lift') return
    this.pressed = this.time
    if (held?.until === 'over') {
      if (!bounced) this.use(held)
    } else if (held?.until === 'rest') {
      // Whoever goes on tapping interrupts nothing, and whoever holds on now hauls for themselves.
      held.until = 'lift'
    } else if (held) {
      if (bounced) return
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
    if (this.held?.until === 'lift' && this.time - this.pressed < TAP) this.held.until = 'rest'
  }

  /**
   * A tap on the picture, for people who play with a mouse or a finger alone; `ray` goes from
   * the eye through the tapped point. True when it was meant for the hands: it met something in
   * reach, or oneself with something in the arms, or the hand holds what has a use for every key.
   * Anywhere else is a way to go, also right before one's feet.
   */
  tap(ray: THREE.Ray): boolean {
    const { held } = this
    if (held?.until === 'lift' || this.time - this.acted < 2 * BOUNCE) return true
    const { x, y, z } = this.player.position
    const met = this.met(ray, (at, { reach }) => at.y > y + LOWEST && at.y < y + HIGHEST && Math.hypot(at.x - x, at.z - z) < reach + LINGER)
    if (held && met === held.thing) {
      if (held.until !== 'rest') {
        this.letGo()
        this.acted = this.time
      }
      return true
    }
    if (held?.until === 'over') {
      this.use(held)
      return true
    }
    this.letGo()
    if (met) {
      this.focus = met
      this.act()
      return true
    }
    if (!this.load || !this.self(ray)) return false
    this.putDown()
    return true
  }

  /**
   * Where to go for what a tap out of reach is meant for, and how near, so that the next one takes
   * it; null when it is meant for the ground. `sight`: how far one sees along the ray, metres.
   */
  aim(ray: THREE.Ray, sight: number): { x: number; z: number; near: number } | null {
    const met = this.met(ray, (at) => at.distanceTo(ray.origin) < sight)
    if (!met) return null
    const { x, z } = met.at(V)
    return { x, z, near: met.reach * NEAR }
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
        // The key may have come up before anything was in reach.
        this.held = { grip, thing: focus, since: this.time, until: grip.press ? 'over' : this.latch ? 'press' : this.down ? 'lift' : 'rest' }
        this.driven = false
        this.idle = this.resting = 0
        if (grip.press) this.learnt(focus.touch)
      } else {
        this.learnt(focus.touch)
        this.note('hand', { do: focus.touch, id: focus.id })
      }
    }
    this.acted = this.time
    this.early = 0
    return true
  }

  /** The key does what it is good for as long as this is in the hand. */
  private use({ grip }: Grasp): void {
    this.acted = this.time
    grip.press?.()
  }

  private putDown(): void {
    const { load } = this
    if (!load) return
    this.acted = this.time
    this.note('hand', { do: 'drop', load: load.id })
    load.drop()
  }

  /** What can be used now and lies closest to the ray of a tap, among all whose spot `counts`. */
  private met(ray: THREE.Ray, counts: (at: THREE.Vector3, thing: Reachable | Destination) => boolean): Reachable | Destination | null {
    const { load, held } = this
    let best: Reachable | Destination | null = null
    let least = AIM
    for (const thing of load ? [...this.places].filter((p) => p.takes(load)) : [...this.things].filter((t) => t === held?.thing || t.open())) {
      const off = ray.distanceToPoint(thing.at(V))
      if (off >= least || !counts(V, thing)) continue
      least = off
      best = thing
    }
    return best
  }

  letGo(): void {
    const { held } = this
    if (!held) return
    this.held = null
    held.grip.letGo()
    this.note('hand', { do: held.thing.touch, id: held.thing.id, seconds: Math.round((this.time - held.since) * 100) / 100 })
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
    if (this.held?.grip.over) this.letGo()
    const { held } = this
    if (held?.until === 'over') {
      held.grip.drive(x, z)
    } else if (held) {
      const firm = this.down || held.until !== 'lift'
      // A hand that has slipped neither pulls nor lets go yet.
      held.grip.drive(firm ? x : 0, firm ? z : 0)
      if (Math.hypot(x, z) > 0.25) this.driven = true
      if (held.grip.closed) {
        this.idle += dt
        if (!this.driven && (held.until === 'rest' || this.idle > NUDGE)) {
          held.grip.nudge()
          this.driven = true
        }
        // Whoever has only touched it does not know yet how it goes.
        if (this.driven) this.learnt('haul')
      }
      if (firm ? held.until === 'rest' && this.rested(held, dt) : (this.slip -= dt) <= 0) this.letGo()
    }
    this.look(view, active && !held)
    if (this.early > 0) this.attend(dt)
    const what = this.held?.thing ?? this.focus
    if (what) what.at(this.hint)
    else if (this.load) this.hint.copy(this.player.position).setY(this.player.position.y + 1.2)
  }

  /** What the keys do right now with what is in reach or in the hands; null when there is nothing. */
  get prompt(): { key: 'use' | 'steer'; says: Text; hold: boolean } | null {
    const { held, focus, load } = this
    if (held) return held.until === 'over' ? null : { key: 'steer', says: STEER, hold: false }
    if (focus) return { key: 'use', says: focus.says ?? DOES[focus.touch], hold: focus.touch === 'haul' && !this.latch }
    return load ? { key: 'use', says: DOWN, hold: false } : null
  }

  /** Whether something heavy has not moved for a while: it has got where it goes, nothing moves it, or it cannot be got at. */
  private rested({ grip, thing, since }: Grasp, dt: number): boolean {
    if (!grip.closed) return this.time - since > STEP_UP
    V.copy(this.there)
    this.resting = thing.at(this.there).distanceTo(V) < CREEP * dt ? this.resting + dt : 0
    return this.resting > REST
  }

  /** The key was pressed on the way to something. */
  private attend(dt: number): void {
    if (this.act()) return
    this.early -= dt
    if (this.early <= 0) this.putDown()
  }

  private look(view: number, active: boolean): void {
    const { player, load } = this
    const { figure, position } = player
    if (!active) {
      this.focus = null
      // Hauling takes the eyes, being led leaves them free.
      if (this.held) figure.gaze = this.held.until === 'over' ? null : this.held.thing.at(this.eye)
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
    this.focus = best
    const seen = (best ?? near) as Reachable | Destination | null
    figure.gaze = seen ? seen.at(this.eye) : null
  }

  private learnt(touch: Touch): void {
    this.done.set(touch, (this.done.get(touch) ?? 0) + 1)
  }
}
