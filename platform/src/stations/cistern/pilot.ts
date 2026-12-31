import type { Pilot, PilotHands, PilotPlace } from '@/game/pilot'
import { around, BAR, BEAM, COIL, CROWN, FRONT, HOMES, ID, layOf, RIM_Z, upstairs, WALL_Z, YOKE, type Lay, type Spot } from './layout'
import { lessonPools } from './scene'
import type { Action, Form } from './rules'

/** Somebody in the garden: where they stand, how they get around the pools, what they do with their hands. */
class Body {
  private readonly lays: readonly Lay[]

  constructor(
    private readonly hands: PilotHands,
    form: Form,
    private readonly place: PilotPlace,
  ) {
    this.lays = [form.lesson, ...form.terraces].map((t, k) => layOf(k, t.pools, t.gates))
  }

  /** Where the feet are, in coordinates of the place. */
  private get feet(): Spot {
    const { x, z } = this.hands.game.player.shown
    return this.local(x, z)
  }

  private local(x: number, z: number): Spot {
    const [o, ex, ez] = [this.place.at(0, 0), this.place.at(1, 0), this.place.at(0, 1)]
    const [dx, dz] = [x - o.x, z - o.z]
    return [dx * (ex.x - o.x) + dz * (ex.z - o.z), dx * (ez.x - o.x) + dz * (ez.z - o.z)]
  }

  /** The terrace under the feet. */
  get lay(): Lay {
    const [, z] = this.feet
    return this.lays.find((l) => z > l.z + WALL_Z) ?? (this.lays[this.lays.length - 1] as Lay)
  }

  private open(id: string): boolean {
    const thing = this.hands.game.hands.find(id)
    return thing !== null && 'open' in thing && thing.open()
  }

  /** Straight to a point of the place. */
  async to(x: number, z: number): Promise<void> {
    const p = this.place.at(x, z)
    await this.hands.walk(p.x, p.z)
  }

  /** To a point of the terrace one is on, around its pools. */
  async go(x: number, z: number): Promise<void> {
    const { lay } = this
    const [fx, fz] = this.feet
    for (const [a, b] of around(lay, [fx, fz - lay.z], [x, z])) await this.to(a, b + lay.z)
  }

  /** Until things can be worked again, because the water has come to rest or the diggers are done. */
  async ready(what: string, seconds = 60): Promise<void> {
    const { k } = this.lay
    await this.hands.until(what, () => this.open(ID.gate(k, 0)), seconds)
  }

  async stroke(gates: readonly number[]): Promise<void> {
    const { hands, lay } = this
    await this.ready('the water to come to rest', 20)
    for (const [j, u] of gates.entries()) {
      if (u === 0) continue
      await this.go(lay.gates[j] as number, BAR.z + BAR.stand + 0.2)
      await hands.haul(ID.gate(lay.k, j), u)
    }
    const [x] = this.feet
    const i = lay.pumps.reduce((best, p, n) => (Math.abs(p - x) < Math.abs((lay.pumps[best] as number) - x) ? n : best), 0)
    await this.go(lay.pumps[i] as number, YOKE.z + YOKE.stand + 0.2)
    await hands.haul(ID.pump(lay.k, i), 1)
  }

  /** Leads a rope from its coil to the post of a pool. */
  async tie(coil: string, from: Spot, pool: number): Promise<void> {
    const { hands, lay } = this
    await this.ready('the water to come to rest', 20)
    await this.go(...from)
    await hands.touch(coil)
    await this.go(lay.pools[pool] as number, RIM_Z - 1.2)
    await hands.touch(ID.post(lay.k, pool))
  }

  async pipe(gate: number, pool: number): Promise<void> {
    const { lay } = this
    await this.tie(ID.coil(lay.k, gate), [(lay.gates[gate] as number) + COIL.beside, COIL.z + 1.2], pool)
  }

  /** Pulls the beam across a gate, or lifts it again. */
  async latch(gate: number, on: boolean): Promise<void> {
    const { hands, lay } = this
    await this.ready('the water to come to rest', 20)
    await this.go((lay.gates[gate] as number) + 0.35, BEAM.z + 1)
    await hands.haul(ID.beam(lay.k, gate), on ? 1 : 0)
  }

  /** Brings the young tree or the jar to a pool, or back to where it waits. */
  async mark(what: 'tree' | 'jar', pool: number | null): Promise<void> {
    const { hands, lay } = this
    await this.ready('the water to come to rest', 20)
    const item = hands.game.hands.find(ID.item(lay.k, what))
    if (!item) return
    const p = hands.game.player.shown.clone()
    item.at(p)
    const [x, z] = this.local(p.x, p.z)
    await this.go(x, z - lay.z + (z - lay.z < -6.5 ? 1.2 : -1.2))
    await hands.touch(item.id)
    if (pool === null) {
      await this.go(-HOMES[what] * lay.up, HOMES.z + 1.2)
      await hands.touch(ID.home(lay.k, what))
    } else {
      await this.go((lay.pools[pool] as number) + (what === 'tree' ? 2.75 : -2.75), RIM_Z - 1.2)
      await hands.touch(ID.spot(lay.k, what, pool))
    }
  }

  /** Beckons the diggers and waits until the pipes lie bare. */
  async dig(): Promise<void> {
    const { hands, lay } = this
    await this.ready('the water to come to rest', 20)
    await this.go(-12.4 * lay.up, -6.4)
    await hands.touch(ID.foreman)
    await hands.until('the diggers to begin', () => !this.open(ID.gate(lay.k, 0)), 10)
    await this.go(0, 9.4)
    await this.ready('the pipes to lie bare', 60)
  }

  /** Up the stairs as soon as the keeper has opened the wicket. */
  async climb(): Promise<void> {
    const { hands, lay } = this
    const [foot, ...steps] = upstairs(lay) as [Spot, ...Spot[]]
    await this.go(foot[0] - lay.up * 2.6, -6)
    await hands.until('the wicket to open', () => {
      const next = hands.game.ahead?.()
      return next ? this.local(next.x, next.z)[1] < lay.z + WALL_Z - 1 : false
    })
    await this.go(...foot)
    for (const [x, z] of steps) await this.to(x, lay.z + z)
  }
}

/** Works the garden with the same hands and feet as a visitor. */
export const pilot: Pilot<Form, Action> = {
  before: async (hands, form, place) => {
    const body = new Body(hands, form, place)
    const { a } = lessonPools(form.lesson)
    const door = layOf(0, form.lesson.pools, form.lesson.gates).z + FRONT
    await body.to(0, door + 7)
    await body.to(0, door + 4.6)
    await body.to(0, door - 1.8)
    await body.go(-4.6, 9.2)
    await body.ready('the keeper to step aside', 150)
    await body.stroke([0, 2])
    await body.pipe(1, a)
    await body.latch(1, true)
    await body.dig()
    for (const gates of form.lesson.proof) await body.stroke(gates)
    await body.climb()
  },
  act: async (action, hands, form, place) => {
    const body = new Body(hands, form, place)
    switch (action.do) {
      case 'stroke':
        return body.stroke(action.gates)
      case 'pipe':
        if (!action.on) throw new Error('the pilot never takes a rope back')
        return body.pipe(action.gate, action.pool)
      case 'join': {
        const { lay } = body
        if (!action.on) throw new Error('the pilot never takes a rope back')
        return body.tie(ID.runner(lay.k, action.from), [(lay.pools[action.from] as number) + 2.75, RIM_Z - 1.2], action.to)
      }
      case 'latch':
        return body.latch(action.gate, action.on)
      case 'mark':
        return body.mark(action.what === 'seeps' ? 'tree' : 'jar', action.pool)
      case 'dig':
        return body.dig()
      case 'climb':
        return body.climb()
    }
  },
  after: async (hands, form, place) => {
    const body = new Body(hands, form, place)
    await body.climb()
    await body.to(CROWN.rope + 0.8, CROWN.z + 3.4)
    await hands.haul(ID.great, 1)
  },
}
