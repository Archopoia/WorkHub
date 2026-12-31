import * as THREE from 'three'
import type { Game } from './Game'
import { Haul } from './hands/Haul'
import type { Destination, Reachable } from './hands/reach'

const V = new THREE.Vector3()

/**
 * Plays with the same keys and the same body as a person: it walks up to things, turns
 * towards them, takes hold, hauls, carries. For rehearsals and tests only: it proves that
 * the place, the body and the rules agree. Positions are world positions.
 */
export class PilotHands {
  /** Told what it does, for logs. */
  onNote: (text: string) => void = () => {}

  constructor(
    readonly game: Game,
    /** Lets a little world time pass. */
    private readonly breathe: () => Promise<void>,
  ) {}

  /** Waits until something is true; gives up after a while and says where it was stuck. */
  async until(what: string, test: () => boolean, seconds = 60): Promise<void> {
    const start = this.game.clock.time
    while (!test()) {
      if (this.game.clock.time - start > seconds) throw new Error(`stuck waiting for: ${what} (${this.where()})`)
      await this.breathe()
    }
  }

  async wait(seconds: number): Promise<void> {
    const end = this.game.clock.time + seconds
    await this.until(`${seconds} s`, () => this.game.clock.time >= end, seconds + 5)
  }

  async walk(x: number, z: number, arrive = 0.6): Promise<void> {
    this.onNote(`walks to ${x.toFixed(1)}, ${z.toFixed(1)}`)
    const { game } = this
    void game.walkTo(x, z, undefined, arrive).catch(() => {})
    await this.until(`arrival at ${Math.round(x)}, ${Math.round(z)}`, () => this.gap(x, z) < arrive + 0.35)
  }

  /** Walks through several points in turn, for ways around walls and up stairs. */
  async walkAlong(points: ReadonlyArray<{ x: number; z: number }>): Promise<void> {
    for (const p of points) await this.walk(p.x, p.z)
  }

  /** Turns to a thing within reach until the hands would take exactly that one. */
  async faceUp(id: string): Promise<Reachable | Destination> {
    const { game } = this
    await this.until(`${id} to be there`, () => game.hands.find(id) !== null)
    const thing = game.hands.find(id) as Reachable | Destination
    thing.at(V)
    if (this.gap(V.x, V.z) > thing.reach * 0.75) {
      const dx = game.player.shown.x - V.x
      const dz = game.player.shown.z - V.z
      const d = Math.hypot(dx, dz) || 1
      const stop = thing instanceof Haul ? thing.spec.stance(thing.value) : { x: V.x + (dx / d) * thing.reach * 0.55, z: V.z + (dz / d) * thing.reach * 0.55 }
      await this.walk(stop.x, stop.z, 0.35)
    }
    const start = game.clock.time
    while (game.hands.focus !== thing) {
      if (game.clock.time - start > 12) throw new Error(`cannot reach ${id} (${this.where()})`)
      thing.at(V)
      this.lean(V.x - game.player.shown.x, V.z - game.player.shown.z, 0.35)
      await this.breathe()
      this.rest()
      await this.breathe()
    }
    return thing
  }

  /** Takes hold of something heavy, hauls it to a value and lets go. */
  async haul(id: string, value: number): Promise<void> {
    const { game } = this
    const grip = (await this.faceUp(id)) as Haul
    this.onNote(`hauls ${id} to ${value}`)
    game.input.press('use')
    await this.until(`hands on ${id}`, () => grip.holder === game.player && grip.closed, 6)
    const start = game.clock.time
    while (Math.abs(grip.value - value) > (grip.spec.notches ? 0.02 : 1e-3)) {
      if (game.clock.time - start > 30) throw new Error(`${id} does not get to ${value}, it stays at ${grip.value} (${this.where()})`)
      const [x, z] = grip.way()
      const s = Math.sign(value - grip.value)
      this.lean(x * s, z * s, 1)
      await this.breathe()
    }
    this.rest()
    await this.breathe()
    game.input.press('use', false)
    await this.until(`${id} to settle`, () => grip.still, 6)
  }

  /** Uses something at once: picks up, puts down, ties, asks along. */
  async touch(id: string): Promise<void> {
    await this.faceUp(id)
    this.onNote(`uses ${id}`)
    this.tap('use')
    await this.wait(0.7)
  }

  /** Picks something up, carries it to a place and lays it there. */
  async bring(item: string, place: string): Promise<void> {
    await this.touch(item)
    await this.touch(place)
  }

  /** Puts down whatever is carried, right here. */
  async drop(): Promise<void> {
    if (!this.game.hands.load) return
    this.tap('use')
    await this.wait(0.6)
  }

  /** Leaves so many animals at the place where one stands. */
  async leave(count: number): Promise<void> {
    for (let i = 0; i < count; i++) {
      this.tap('call')
      await this.wait(0.35)
    }
  }

  /** Whistles for the whole herd. */
  async whistle(): Promise<void> {
    this.game.input.press('call')
    await this.wait(0.6)
    this.game.input.press('call', false)
    await this.wait(0.3)
  }

  /** Looks at a point through the spyglass for a while. */
  async look(at: THREE.Vector3, seconds: number): Promise<void> {
    const { game } = this
    const { camera } = game.rig
    game.input.press('lens')
    const end = game.clock.time + seconds
    while (game.clock.time < end) {
      const dx = at.x - camera.position.x
      const dy = at.y - camera.position.y
      const dz = at.z - camera.position.z
      game.rig.yaw = Math.atan2(dx, -dz)
      game.rig.pitch = Math.atan2(dy, Math.hypot(dx, dz))
      await this.breathe()
    }
    game.input.press('lens', false)
    await this.breathe()
  }

  /** Counts how often it was called with this name, this call included. */
  count(name: string): number {
    const n = (this.counts.get(name) ?? 0) + 1
    this.counts.set(name, n)
    return n
  }
  private readonly counts = new Map<string, number>()

  private tap(verb: 'use' | 'call'): void {
    this.game.input.press(verb)
    this.game.input.press(verb, false)
  }

  /** Pushes the stick so that the body goes in a direction of the world, whatever the camera looks at. */
  private lean(x: number, z: number, amount: number): void {
    const l = Math.hypot(x, z) || 1
    const { yaw } = this.game.rig
    const s = Math.sin(yaw)
    const c = Math.cos(yaw)
    this.game.input.lean(((x * c + z * s) / l) * amount, ((x * s - z * c) / l) * amount)
  }

  private rest(): void {
    this.game.input.lean(0, 0)
  }

  private gap(x: number, z: number): number {
    const p = this.game.player.shown
    return Math.hypot(p.x - x, p.z - z)
  }

  private where(): string {
    const { player, hands, clock } = this.game
    const p = player.shown
    return JSON.stringify({ t: Math.round(clock.time), at: [p.x, p.y, p.z].map((v) => Math.round(v * 10) / 10), focus: hands.focus?.id ?? null, load: hands.load?.id ?? null, hauling: hands.hauling })
  }
}

/** How a station's recorded actions are carried out by hand. */
export interface Pilot<Form, Action> {
  /** Whatever comes before the first recorded action: arriving, watching, trying the thing out. */
  before?(hands: PilotHands, form: Form, place: PilotPlace): Promise<void>
  act(action: Action, hands: PilotHands, form: Form, place: PilotPlace): Promise<void>
  /** Whatever is left to do after the last one. */
  after?(hands: PilotHands, form: Form, place: PilotPlace): Promise<void>
}

/** Turns local coordinates of the place into world coordinates. */
export interface PilotPlace {
  at(x: number, z: number): { x: number; z: number }
}
