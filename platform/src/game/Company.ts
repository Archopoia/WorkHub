import * as THREE from 'three'
import type { Player } from '@/engine/player/Player'
import type { Gesture } from '@/engine/figure/Figure'
import type { Worker } from '@/engine/player/stance'
import type { Actor } from './Actor'
import type { Destination, Feel, Held, Load, Reachable } from './hands/reach'
import { Item } from './hands/Item'
import type { Text } from '@/i18n/text'

const TALK: Text = { en: 'Talk', fr: 'Parler' }
const COME: Text = { en: 'Come with me', fr: 'Venez avec moi' }
const STAY: Text = { en: 'Stay here', fr: 'Restez ici' }

/** A place where people can be left: a lookout, a post, a seat by the fire. */
export interface StationedSpec {
  id: string
  at: THREE.Vector3
  /** Where each one stands, world space, with the way they face. */
  spots: ReadonlyArray<{ x: number; z: number; yaw: number }>
  /** How close the player has to be to send somebody there. */
  reach?: number
  takes?(who: Actor): boolean
  /** Told as soon as somebody is sent there or called away. */
  changed?(people: readonly Actor[]): void
}

export class Watch {
  readonly people: Actor[] = []

  constructor(readonly spec: StationedSpec) {}

  takes(who: Actor): boolean {
    return this.people.length < this.spec.spots.length && (this.spec.takes?.(who) ?? true)
  }
}

export interface CompanionSpec {
  /** Whether they would come along right now. */
  willing?(): boolean
  /** They come along, or have been left; `where` is null in the open. */
  changed?(where: Watch | 'along' | null): void
  reach?: number
}

export interface AskSpec {
  /** Whether they would listen right now. */
  willing?(): boolean
  /** Also somebody who is hauling at something; otherwise nobody disturbs a person at work. */
  busy?: boolean
  /** They have been beckoned; returns how they answer. Null when something else answers for them, the thing they hold for instance. */
  /** What the key says beside them. */
  says?: Text
  asked(): Extract<Gesture, 'nod' | 'refuse' | 'shrug'> | null
  reach?: number
}

/** Somebody who does what they do for a living as soon as the player beckons them. */
export function askable(who: Actor, spec: AskSpec, feel: Feel): Reachable {
  return {
    id: who.id,
    touch: 'lead',
    get says() {
      return spec.says ?? TALK
    },
    reach: spec.reach ?? 2.2,
    priority: -0.1,
    at: (out) => out.copy(who.position).setY(who.position.y + 1.25),
    open: () => (spec.busy || who.hold === null) && (spec.willing?.() ?? true),
    begin: (by): Held | null => {
      by.figure.gesture('beckon')
      const answer = spec.asked()
      if (!answer) return null
      who.gesture(answer)
      feel.hear(answer === 'nod' ? 'murmur-yes' : 'murmur-no', who.position, 0.5)
      return null
    },
  }
}

/** People who walk with the player: a touch on the arm takes them along, another leaves them where they are needed. */
export class Company {
  private readonly along: Actor[] = []
  private readonly watches = new Set<Watch>()

  constructor(
    private readonly player: Player,
    private readonly feel: Feel,
  ) {}

  /** Opens a place for people. */
  add(spec: StationedSpec): { watch: Watch; remove: () => void } {
    const watch = new Watch(spec)
    this.watches.add(watch)
    return { watch, remove: () => this.watches.delete(watch) }
  }

  /** Makes somebody take part; returns what the player's hand can reach. */
  companion(who: Actor, spec: CompanionSpec): Reachable {
    const along = (a: Actor): boolean => this.along.includes(a)
    return {
      id: who.id,
      touch: 'lead',
      get says() {
        return along(who) ? STAY : COME
      },
      reach: spec.reach ?? 1.9,
      priority: -0.1,
      at: (out) => out.copy(who.position).setY(who.position.y + 1.25),
      open: () => who.hold === null && (this.along.includes(who) || (spec.willing?.() ?? true)),
      begin: (by): Held | null => {
        if (this.along.includes(who)) this.leave(who, spec, by)
        else this.take(who, spec, by)
        return null
      },
    }
  }

  get size(): number {
    return this.along.length
  }

  /** Everybody goes their own way. */
  part(): void {
    for (const a of this.along.splice(0)) a.stop()
  }

  private take(who: Actor, spec: CompanionSpec, by: Worker): void {
    by.figure.gesture('beckon')
    this.dismiss(who)
    this.along.push(who)
    who.gesture('nod')
    who.follow(this.player, this.along.length % 2 ? 1 : -1, 1.5 + Math.floor((this.along.length - 1) / 2) * 1.1)
    this.feel.hear('murmur-yes', who.position, 0.5)
    spec.changed?.('along')
  }

  private leave(who: Actor, spec: CompanionSpec, by: Worker): void {
    by.figure.gesture('here')
    this.along.splice(this.along.indexOf(who), 1)
    const watch = this.near(who)
    who.stop()
    if (watch) {
      this.station(who, watch)
    } else who.gesture('nod')
    this.feel.hear('murmur-yes', who.position, 0.5)
    spec.changed?.(watch)
  }

  /** Sends somebody to a place, or away from where they are, also without the player. */
  station(who: Actor, watch: Watch | null): void {
    this.dismiss(who)
    const i = this.along.indexOf(who)
    if (i >= 0) {
      this.along.splice(i, 1)
      who.stop()
    }
    if (!watch) return
    watch.people.push(who)
    const spot = watch.spec.spots[watch.people.length - 1] as { x: number; z: number; yaw: number }
    void who.walkTo({ x: spot.x, z: spot.z }, 2.4, 0.15).then(() => who.turnTo(spot.yaw))
    watch.spec.changed?.(watch.people)
  }

  private dismiss(who: Actor): void {
    for (const w of this.watches) {
      const i = w.people.indexOf(who)
      if (i < 0) continue
      w.people.splice(i, 1)
      w.spec.changed?.(w.people)
    }
  }

  private near(who: Actor): Watch | null {
    const { position } = this.player
    let best: Watch | null = null
    let least = Number.POSITIVE_INFINITY
    for (const w of this.watches) {
      const d = Math.hypot(w.spec.at.x - position.x, w.spec.at.z - position.z)
      if (d < (w.spec.reach ?? 6) && d < least && Math.abs(w.spec.at.y - position.y) < 2.5 && w.takes(who)) {
        best = w
        least = d
      }
    }
    return best
  }
}

/** Open hands: somebody the player can give something to. */
export function receiver(who: Actor, accepts: (item: Item) => boolean, given: (item: Item) => void): Destination {
  return {
    id: `${who.id}.hands`,
    reach: 1.9,
    touch: 'give',
    at: (out) => out.copy(who.position).setY(who.position.y + 1.1),
    takes: (load: Load) => load instanceof Item && who.busy === null && accepts(load),
    receive: (load: Load, by: Worker) => {
      if (!(load instanceof Item)) return
      by.figure.gesture('give')
      load.pass(who)
      given(load)
    },
  }
}
