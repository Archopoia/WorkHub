import * as THREE from 'three'
import { Koi } from '@/engine/creatures/Koi'
import { Nesters } from '@/engine/creatures/Nesters'
import { Turtles } from '@/engine/creatures/Turtles'
import { PAINT } from '@/engine/kit/paint'
import { POOL, step, sunk, waterline, type SteppedPool } from '@/engine/kit/terraces/pool'
import type { GardenTerrace } from '@/engine/kit/terraces/terrace'
import { handTower, type HandTower } from '@/engine/kit/terraces/tower'
import { pipeTrench, roots, type Trench } from '@/engine/kit/terraces/trench'
import { pump, sluice, type Pump, type Sluice } from '@/engine/kit/works'
import { falling, RingTubes, Ropes, WATER } from '@/engine/kit/works/stream'
import { Beats } from '@/game/Beats'
import type { Haul } from '@/game/hands/Haul'
import type { Item, Socket } from '@/game/hands/Item'
import { coiled, type Coil, type Post } from '@/game/hands/Rope'
import type { StageContext } from '@/game/stage'
import { clamp, lerp, smoothstep } from '@/world/noise'
import { BACK, BAR, BEAM, COIL, FROG_Z, FRONT, HERON, HOMES, ID, JAR, NECKS, PULLEY, RIM_Z, RISE, RUNNER, SIPHON, TOWER, TREE, TRENCH, WALL_Z, YOKE, type Lay, type Spot } from './layout'
import { fishJar, fittings, gateBeam, gateColor, handle, JAR_WATER, neck, NECK_MOUTH, sapling, scaled, stakes, type Handle } from './masonry'
import { NOTCHES, pour, STEER_STROKES, STEPS, TRY_STROKES, type Action, type Form, type State, type Terrace, type TerraceLog } from './rules'

export type Ctx = StageContext<Form, State, Action>

/** What keeps the rules of one terrace: the recorded visit, or the practice, of which nobody keeps a record. */
export interface Brain {
  readonly t: Terrace
  state(): State
  act(action: Action): void
}

/** A stretch of sand that is dug up: along a rope of the player, or where a pipe was missed. */
export interface Digging {
  /** The gate it leads to; null for a pipe between two pools. */
  readonly gate: number | null
  /** The pool it ends at. */
  readonly pool: number
  readonly from: Spot
  readonly to: Spot
  /** Whether a pipe lies there, and whether a rope said so. */
  readonly pipe: boolean
  readonly marked: boolean
  readonly trench: Trench
}

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)
const ACROSS = V(1, 0, 0)

/** Knots sit in the ring of a stake; bars bend a rope over the wheel of their post. */
const KNOT = 0.78
const WHEEL = PULLEY.high + 0.28
/** What runs over the wall of a terrace that has its water, until the great sluice is open. */
export const TRICKLE = 0.6
/** Where the rope of a gate goes into the brow of its frog. */
const BROW = V(0, 2.15, FROG_Z + 0.42)

/** Everything that moves on one terrace, and the hands' way into its rules. Positions are counted from the line of its pools and its floor. */
export class TerraceWorks {
  readonly lay: Lay
  readonly bars: readonly Haul[]
  /** The beams that bar the gates. */
  readonly beams: readonly Haul[]
  readonly yokes: readonly Haul[]
  readonly coils: readonly Coil[]
  readonly runners: readonly Coil[]
  readonly posts: readonly Post[]
  /** The young tree and the jar with the fish, where pools lose water or fill by themselves. */
  readonly tree: Item | null = null
  readonly jar: Item | null = null
  readonly homes: { readonly tree: Socket | null; readonly jar: Socket | null }
  readonly spots: { readonly tree: readonly Socket[]; readonly jar: readonly Socket[] }
  /** Lifts every bar out of its cradle while somebody holds it, and lays it down again. */
  private readonly carried: Array<(dt: number) => void> = []
  /** The player may work here. */
  open = false
  /** Told once everything a stroke set going has come to rest. */
  settled: (() => void) | null = null
  private readonly yard = new THREE.Group()
  private readonly beats = new Beats()
  /** What a stroke sets going; the next one waits for the end of it. */
  private readonly flow = new Beats()
  private readonly frogs: readonly Sluice[]
  private readonly heron: Pump
  private readonly tower: HandTower
  private readonly turtles: Turtles
  private readonly nests: Nesters
  private readonly koi: Koi | null = null
  private readonly necks: Array<{ gate: number | null; pool: number; mouth: THREE.Object3D; x: number }> = []
  private readonly cascades: RingTubes
  /** How far each yoke is pulled. */
  private readonly pulled: number[]
  private readonly pumpRopes: Ropes
  private readonly yokeBars: readonly Handle[]
  private nod = 0
  private hands = TRY_STROKES
  private stroking = false
  /** 1 while water shoots out of the pipes. */
  private readonly gush: number[]
  /** Turtles on their way down from the coping, 0 to 1. */
  private down = 0
  private readonly at = V(0, 0, 0)

  constructor(
    private readonly ctx: Ctx,
    readonly brain: Brain,
    private readonly stone: GardenTerrace,
    readonly pools: readonly SteppedPool[],
    lay: Lay,
    /** The terrace behind, whose wall holds the frogs and carries the channel. */
    private readonly above: GardenTerrace,
    options: { siphons: boolean; pours: readonly number[]; seed: number },
  ) {
    const { t } = brain
    const { siphons, pours, seed } = options
    this.lay = lay
    ctx.add(this.yard, 0, lay.z, lay.top)
    ctx.set(fittings(lay, { pours, marks: !siphons }), 0, lay.z, 0, lay.top)

    // Behind the sand: frogs in the wall; on it the heron that pumps and the tower it drinks from.
    this.frogs = lay.gates.map((x, j) => ctx.put(sluice({ color: gateColor(lay, j) }), x, lay.z + FROG_Z, 0, lay.top).prop)
    const side = lay.up > 0 ? 1 : -1
    this.heron = ctx.put(scaled(pump({ color: PAINT.azure }), HERON.size, side), -HERON.x * side, lay.z + WALL_Z - FRONT + HERON.z, 0, lay.top + RISE).prop
    this.tower = ctx.put(scaled(handTower({ hands: TRY_STROKES }), TOWER.size), -TOWER.x * side, lay.z + WALL_Z - FRONT + TOWER.z, 0, lay.top + RISE).prop

    this.pulled = lay.pumps.map(() => 0)
    this.pumpRopes = new Ropes(lay.pumps.length * 2, 0.026, 40, PAINT.turquoise)
    this.yard.add(this.pumpRopes.mesh)
    this.yokeBars = lay.pumps.map(() => handle(PAINT.turquoise, 0.92))
    this.bars = lay.gates.map((x, j) => this.bar(x, j))
    this.beams = lay.gates.map((x, j) => this.beam(x, j))
    this.yokes = lay.pumps.map((x, i) => this.yoke(x, i))

    // Ropes to lead along what one believes in.
    const wood: Array<{ x: number; z: number; color?: string }> = [
      ...lay.pools.map((x) => ({ x, z: RIM_Z, color: PAINT.bone })),
      ...lay.gates.map((x, j) => ({ x: x + COIL.beside, z: COIL.z, color: gateColor(lay, j) })),
      ...(siphons ? lay.pools.map((x) => ({ x: x + RUNNER, z: RIM_Z, color: PAINT.plum })) : []),
    ]
    ctx.set(stakes(wood), 0, lay.z, 0, lay.top)
    this.posts = lay.pools.map((x, o) => ctx.post({ id: ID.post(lay.k, o), x, z: lay.z + RIM_Z, y: lay.top + KNOT }))
    this.coils = lay.gates.map((x, j) =>
      this.coil(ID.coil(lay.k, j), gateColor(lay, j), x + COIL.beside, COIL.z, t.pools, () => true, (tied) => {
        t.pipe.forEach((_, pool) => brain.act({ do: 'pipe', pool, gate: j, on: tied.has(pool) }))
      }),
    )
    const runners: Coil[] = []
    if (siphons) {
      lay.pools.forEach((x, from) =>
        runners.push(
          this.coil(ID.runner(lay.k, from), PAINT.plum, x + RUNNER, RIM_Z, t.pools - 1, (to) => to !== from && !this.runners[to]?.tied.includes(ID.post(lay.k, from)), (tied) => {
            lay.pools.forEach((_, to) => to !== from && !this.runners[to]?.tied.includes(ID.post(lay.k, from)) && brain.act({ do: 'join', from, to, on: tied.has(to) }))
          }),
        ),
      )
    }
    this.runners = runners

    // Two living things that go where the water moves by itself.
    this.homes = { tree: null, jar: null }
    this.spots = { tree: [], jar: [] }
    if (!siphons) {
      const tree = this.living('tree', sapling(), TREE, 0.1, 0.27)
      const jar = this.living('jar', fishJar(), JAR, 0.08, 0.33)
      this.homes = { tree: tree.home, jar: jar.home }
      this.spots = { tree: tree.spots, jar: jar.spots }
      this.tree = tree.item
      this.jar = jar.item
      this.koi = new Koi()
      this.koi.splash = (at) => ctx.contact(this.yard.localToWorld(this.at.copy(at)), { weight: 0.25, stuff: 'water', lands: true })
      this.yard.add(this.koi.object)
    }

    // Who lives here, and how high they want the water.
    const pairs = lay.pools.flatMap((x, o) => [-1, 1].map((s) => ({ x, o, s })))
    this.turtles = new Turtles(pairs.map(({ x, s }) => ({ at: V(x + 1.05 * s, 0.05, RIM_Z), heading: s * 0.4 })), seed)
    this.nests = new Nesters(pairs.map(({ x, o, s }) => {
      const { out, down } = step(t.wish[o] as number)
      return { at: V(x + 0.8 * s, 0.01 - down, -out), heading: -0.3 * s }
    }), seed)
    this.nests.settle(0)
    this.yard.add(this.turtles.object, this.nests.object)

    // Mouths of the pipes, hidden until somebody digs.
    lay.pools.forEach((x, pool) =>
      lay.gates.forEach((_, gate) => {
        if (!t.pipe[pool]?.[gate]) return
        this.addNeck(gate, pool, x + ((NECKS[t.gates] as readonly number[])[gate] as number), gateColor(lay, gate))
      }),
    )
    if (t.siphon) {
      this.addNeck(null, t.siphon.to, (lay.pools[t.siphon.to] as number) + SIPHON, PAINT.bone)
      this.addNeck(null, t.siphon.from, (lay.pools[t.siphon.from] as number) + SIPHON, PAINT.bone, true)
    }
    this.gush = this.necks.map(() => 0)
    this.cascades = new RingTubes({ tubes: this.necks.length, rings: 14, sides: 8, radius: 0.15, flat: 0.55, spacing: 0.2, material: falling(WATER, 0.16, 0.7), reach: 30 })
    this.cascades.mesh.visible = false
    this.yard.add(this.cascades.mesh)

    pools.forEach((pool, o) => {
      pool.stepped = (level, up) => ctx.hear(up ? 'pool-up' : 'pool-down', this.world(lay.pools[o] as number, -0.8, 0), 0.35 + (0.65 * level) / STEPS)
    })
    this.show(t.rest)
    this.setHands(TRY_STROKES)
    this.bow()
    ctx.onTick((dt) => this.tick(dt))
    ctx.onFrame((dt, time) => this.frame(dt, time))
  }

  /** The notes about this terrace. */
  get log(): TerraceLog | undefined {
    const s = this.brain.state()
    return s.logs[this.lay.k === 0 ? 0 : this.lay.k - 1]
  }

  /** Nothing a stroke set going is still moving. */
  get calm(): boolean {
    return !this.stroking && this.pools.every((p) => p.still)
  }

  /** World point of one on this terrace. */
  world(x: number, z: number, y = 0): THREE.Vector3 {
    return this.ctx.at(x, this.lay.z + z, this.lay.top + y)
  }

  /** Where the player stands, counted like everything here, when they are on this terrace. */
  here(): Spot | null {
    const [x, z] = this.ctx.me()
    const own = z - this.lay.z
    const high = this.ctx.player.position.y - this.ctx.at(0, this.lay.z, this.lay.top).y
    return own < FRONT && own > -BACK && high > -2.2 && high < 1.2 ? [x, own] : null
  }

  // Digging ---------------------------------------------------------------------------------

  /** What there is to dig: first along the ropes, then what the ropes have missed. */
  plough(): Digging[] {
    const { lay, brain } = this
    const { t } = brain
    const plan = (this.log as TerraceLog).plan
    const out: Digging[] = []
    // They are opened from the pool towards the gate.
    const trench = (from: Spot, to: Spot, color: string | null, seed: number): Trench => {
      const made = pipeTrench({ from: to, to: from, color, seed })
      this.yard.add(made.object)
      return made
    }
    lay.pools.forEach((x, pool) =>
      lay.gates.forEach((gx, gate) => {
        const pipe = t.pipe[pool]?.[gate] ?? false
        const marked = plan.pipe[pool]?.[gate] ?? false
        if (!pipe && !marked) return
        const from: Spot = [gx + (pool - (t.pools - 1) / 2) * 0.42, TRENCH.from]
        const to: Spot = [x + ((NECKS[t.gates] as readonly number[])[gate] as number), TRENCH.to]
        out.push({ gate, pool, from, to, pipe, marked, trench: trench(from, to, pipe ? gateColor(lay, gate) : null, pool * 7 + gate) })
      }),
    )
    const between = (a: number, b: number, pipe: boolean, marked: boolean): void => {
      const from: Spot = [(lay.pools[a] as number) + SIPHON, TRENCH.between]
      const to: Spot = [(lay.pools[b] as number) + SIPHON, TRENCH.between]
      out.push({ gate: null, pool: b, from, to, pipe, marked, trench: trench(from, to, pipe ? PAINT.bone : null, 40 + a * 3 + b) })
    }
    const { siphon } = t
    const same = (j: { from: number; to: number }): boolean => siphon !== null && Math.min(j.from, j.to) === Math.min(siphon.from, siphon.to) && Math.max(j.from, j.to) === Math.max(siphon.from, siphon.to)
    if (siphon) between(siphon.from, siphon.to, true, plan.joins.some(same))
    for (const j of plan.joins) if (!same(j)) between(j.from, j.to, false, true)
    return out.sort((a, b) => Number(b.marked) - Number(a.marked))
  }

  /** A stretch lies open: the mouth of its pipe is lifted out, and the rope that led there runs home. */
  uncover(d: Digging): void {
    d.trench.dig(1)
    for (const n of this.necks) {
      if (!d.pipe || n.gate !== d.gate || (d.gate !== null && n.pool !== d.pool)) continue
      n.mouth.visible = true
      this.beats.over(0.45, (u) => {
        n.mouth.position.y = -0.9 * (1 - u) * (1 - u) + 0.12 * Math.sin(u * Math.PI)
        if (u === 1) this.ctx.contact(this.world(n.x, -4.6, 0.3), { weight: 0.3, stuff: 'clay' })
      })
    }
    const ends = new Set([ID.post(this.lay.k, d.pool)])
    const from = d.gate === null ? this.runners : [this.coils[d.gate] as Coil]
    for (const coil of from) for (const rope of [...coil.ropes]) if (d.gate === null || (rope.post && ends.has(rope.post.id))) rope.drop()
  }

  /** While the crew digs, the eels bring every pool back to its old waterline and the tower is filled for four strokes. */
  resettle(): void {
    const { rest } = this.brain.t
    this.pools.forEach((pool, o) => {
      pool.drink(pool.level > (rest[o] as number))
      pool.go(rest[o] as number, 0.45)
    })
    this.beats.after(4, () => {
      for (const p of this.pools) p.drink(false)
    })
    const from = this.hands
    this.beats.over(2.4, (u) => this.setHands(lerp(from, STEER_STROKES, u)))
  }

  /** The turtles wake and climb down to where they want the water, and the wagtails come back to their nests. */
  wake(): void {
    this.turtles.awake.fill(true)
    this.beats.over(5, (u) => {
      this.down = u
      this.settleTurtles()
    }, 0.8)
    this.beats.over(3.6, (u) => this.nests.settle(u), 2.2)
  }

  /** Shows by living things what the water does by itself: roots where it seeps, bubbles where it wells up. */
  reveal(what: 'seeps' | 'wells'): void {
    const { t } = this.brain
    const o = t.own.indexOf(what === 'seeps' ? -1 : 1)
    if (o < 0) return
    if (what === 'wells') {
      ;(this.pools[o] as SteppedPool).bubble(true)
      return
    }
    const x = this.lay.pools[o] as number
    const spread = roots({ from: [0, 0], towards: 0, seed: this.lay.k + 3, reach: 3.1 })
    // They creep down over the edges of the steps.
    const slope = new THREE.Group()
    slope.position.set(x + TREE - 0.25, 0.06, -4.2)
    slope.rotation.x = Math.atan(POOL.rise / POOL.tread)
    slope.add(spread.object)
    this.yard.add(slope)
    this.beats.over(2.6, (u) => spread.grow(u))
  }

  // Afterwards ------------------------------------------------------------------------------

  /** The terrace has its water, however it went: the pools find their level by themselves, and it runs over the edge. */
  finish(): void {
    this.open = false
    const { wish } = this.brain.t
    this.pools.forEach((pool, o) => pool.go(wish[o] as number, 0.6))
    this.beats.over(2.5, (u) => {
      this.above.setChannel(u)
      this.stone.setPour(TRICKLE * smoothstep(0.35, 1, u))
    }, 0.4)
  }

  /** Everything at once as it is on later visits. */
  awaken(): void {
    const { wish } = this.brain.t
    this.show(wish)
    this.setHands(TRY_STROKES)
    this.above.setChannel(1)
    this.stone.setPour(1)
    this.turtles.awake.fill(true)
    this.down = 1
    this.settleTurtles()
    this.nests.settle(1)
    for (const n of this.necks) {
      n.mouth.visible = true
      n.mouth.position.y = 0
    }
    const { own } = this.brain.t
    const [seeps, wells] = [this.spots.tree[own.indexOf(-1)], this.spots.jar[own.indexOf(1)]]
    if (this.tree && seeps) this.tree.stand(seeps.at(V(0, 0, 0)), 0, seeps)
    if (this.jar && wells) this.jar.stand(wells.at(V(0, 0, 0)), 0, wells)
    this.koi?.settle()
    for (const b of this.beams) b.set(0)
  }

  // Building --------------------------------------------------------------------------------

  private bar(x: number, j: number): Haul {
    const { lay, ctx } = this
    const color = gateColor(lay, j)
    const h = handle(color, 1.74, 1.25)
    const ropes = new Ropes(2, 0.03, 40, color)
    this.yard.add(h.object, ropes.mesh)
    const wheel = V(x, WHEEL, PULLEY.z)
    const brow = V(x, BROW.y, BROW.z)
    let value = 0
    /** 0 lying across the kerbs, 1 in somebody's hands. */
    let raised = 0
    const place = (): void => {
      // By itself it hops from cradle to cradle; whoever takes hold of it lifts it out.
      const y = lerp(BAR.low + 0.12 * Math.sin(Math.PI * value) ** 2, BAR.high, smoothstep(0, 1, raised))
      h.object.position.set(x, y, BAR.z + BAR.notch * value)
      ropes.span(0, this.at.set(x, y + 0.08, BAR.z + BAR.notch * value), wheel, 0.03)
      ropes.span(1, wheel, brow, 0.34 - 0.1 * value)
    }
    this.carried.push((dt) => {
      const goal = this.bars[j]?.holder ? 1 : 0
      if (raised === goal) return
      raised = goal > raised ? Math.min(1, raised + dt * 6) : Math.max(0, raised - dt * 7)
      place()
    })
    return ctx.grip({
      id: ID.gate(lay.k, j),
      stance: (v) => ({ x, z: lay.z + BAR.z + BAR.notch * v + BAR.stand, yaw: 0 }),
      right: h.right,
      left: h.left,
      effort: 'pull',
      value: 0,
      min: 0,
      max: NOTCHES,
      notches: [0, 1, 2],
      speed: 0.95,
      stuff: 'wood',
      weight: 0.35,
      enabled: () => this.open && !this.stroking,
      // As long as the beam lies across the frog's mouth its gate cannot rise.
      stuck: () => (this.beams[j] as Haul).value > 0,
      moved: (v) => {
        value = v
        place()
        ;(this.frogs[j] as Sluice).setOpen(v / NOTCHES, 0)
      },
    })
  }

  /** The beam across the mouth of a frog. It takes its gate along when it comes down, so nothing is ever barred open. */
  private beam(x: number, j: number): Haul {
    const { lay, ctx, brain } = this
    const { object, hand, lay: across } = gateBeam(gateColor(lay, j))
    object.position.set(x + BEAM.side, BEAM.high, BEAM.z)
    this.yard.add(object)
    return ctx.grip({
      id: ID.beam(lay.k, j),
      stance: (v) => ({ x: x + lerp(0.42, 0.15, v), z: lay.z + BEAM.z + BEAM.stand, yaw: 0 }),
      right: hand,
      effort: 'turn',
      value: 0,
      min: 0,
      max: 1,
      notches: [0, 1],
      speed: 1.2,
      stuff: 'wood',
      weight: 0.5,
      enabled: () => this.open && !this.stroking && brain.state().phase === 'try',
      moved: (v) => {
        across(v)
        const bar = this.bars[j] as Haul
        if (bar.value > NOTCHES * (1 - v)) bar.set(NOTCHES * (1 - v))
      },
      arrived: (v) => brain.act({ do: 'latch', gate: j, on: v === 1 }),
    })
  }

  private yoke(x: number, i: number): Haul {
    const { lay, ctx } = this
    const h = this.yokeBars[i] as Handle
    this.yard.add(h.object)
    return ctx.grip({
      id: ID.pump(lay.k, i),
      stance: (v) => ({ x, z: lay.z + YOKE.z + YOKE.pull * v + YOKE.stand, yaw: 0 }),
      right: h.right,
      left: h.left,
      effort: 'pull',
      value: 0,
      min: 0,
      max: 1,
      speed: 0.75,
      spring: { to: 0, speed: 1.1 },
      stuff: 'rope',
      weight: 0.3,
      enabled: () => this.open,
      // The heron is still swallowing: its rope does not give.
      stuck: () => this.stroking,
      moved: (v) => {
        this.pulled[i] = v
        h.object.position.set(x, YOKE.high - 0.16 * v, YOKE.z + YOKE.pull * v)
        this.bow()
      },
      arrived: (v) => {
        if (v === 1) this.stroke()
      },
    })
  }

  /** The heron's neck follows whichever rope is pulled, unless a stroke is under way. */
  private bow(): void {
    if (!this.heron) return
    if (!this.stroking) this.nod = 0.5 * Math.max(...this.pulled)
    this.heron.setPhase(this.nod)
    const { lay } = this
    const side = lay.up
    const a = -0.2 + 0.24 * Math.cos(this.nod * Math.PI * 2)
    const [nx, ny] = [0.52, 0.5]
    const neckAt = V(
      -HERON.x * side + (-0.5 + nx * Math.cos(a) - ny * Math.sin(a)) * HERON.size * side,
      RISE + (1.62 + nx * Math.sin(a) + ny * Math.cos(a)) * HERON.size,
      WALL_Z - FRONT + HERON.z,
    )
    lay.pumps.forEach((x, i) => {
      const wheel = V(x, WHEEL, PULLEY.z)
      const bar = (this.yokeBars[i] as Handle).object.position
      this.pumpRopes.span(i * 2, this.at.copy(bar).setY(bar.y + 0.08), wheel, 0.02)
      this.pumpRopes.span(i * 2 + 1, wheel, neckAt, 0.55 - 0.35 * (this.pulled[i] as number))
    })
  }

  private coil(id: string, color: string, x: number, z: number, count: number, accepts: (pool: number) => boolean, changed: (tied: ReadonlySet<number>) => void): Coil {
    const { ctx, lay } = this
    const turns = coiled(color, count * 2 + 1)
    turns.object.position.set(x, 0, z)
    this.yard.add(turns.object)
    const pool = (post: string): number => lay.pools.findIndex((_, o) => ID.post(lay.k, o) === post)
    const coil = ctx.coil({
      id,
      color,
      x,
      z: lay.z + z,
      y: lay.top + KNOT,
      count,
      enabled: () => this.open && this.brain.state().phase === 'try',
      accepts: (post) => pool(post) >= 0 && accepts(pool(post)),
      changed: (tied) => changed(new Set(tied.map(pool))),
    })
    ctx.onFrame(() => turns.show((count - coil.ropes.length) * 2 + 1))
    return coil
  }

  private living(what: 'tree' | 'jar', object: THREE.Object3D, beside: number, lift: number, radius: number): { item: Item; home: Socket; spots: Socket[] } {
    const { ctx, lay, brain } = this
    const note = what === 'tree' ? 'seeps' : 'wells'
    const accepts = (i: Item): boolean => i.id === ID.item(lay.k, what)
    const home = ctx.socket({ id: ID.home(lay.k, what), x: -HOMES[what] * lay.up, z: lay.z + HOMES.z, y: lay.top, accepts })
    const spots = lay.pools.map((x, o) =>
      ctx.socket({
        id: ID.spot(lay.k, what, o),
        x: x + beside,
        z: lay.z + RIM_Z,
        y: lay.top + lift,
        accepts: (i) => accepts(i) && (this.brain.state().phase === 'try' || !this.open),
        placed: () => brain.act({ do: 'mark', what: note, pool: o }),
        taken: () => brain.act({ do: 'mark', what: note, pool: null }),
      }),
    )
    const item = ctx.item({
      id: ID.item(lay.k, what),
      kind: what,
      object,
      carry: 'front',
      radius,
      height: 0.5,
      stuff: 'clay',
      weight: 0.35,
      enabled: () => this.open && this.brain.state().phase === 'try',
      x: 0,
      z: 0,
      socket: home,
    })
    return { item, home, spots }
  }

  private addNeck(gate: number | null, pool: number, x: number, color: string, drinks = false): void {
    const mouth = neck(color, drinks)
    mouth.position.set(x, -0.9, 0)
    mouth.visible = false
    this.yard.add(mouth)
    this.necks.push({ gate, pool, mouth, x: drinks ? Number.NaN : x })
  }

  // Moving ----------------------------------------------------------------------------------

  /** One stroke: the heron pours, the channel fills, open frogs spit, pools rise or sink, and every gate falls shut again. */
  private stroke(): void {
    if (this.stroking) return
    const { brain, flow, ctx, lay } = this
    const gates = this.bars.map((b) => Math.round(b.value))
    const before = brain.state()
    const { level, phase } = before
    brain.act({ do: 'stroke', gates })
    const after = brain.state()
    this.stroking = true
    const beak = this.world(-HERON.x * lay.up, WALL_Z - FRONT + HERON.z, RISE + 1.4)
    if (after === before) {
      // The tower is empty: the heron comes up with a dry beak.
      ctx.hear('heron-dry', beak, 0.6)
      flow.over(0.7, (u) => this.swing(0.5 - 0.5 * u))
      return
    }
    ctx.hear('heron', beak, 0.9)
    flow.over(0.9, (u) => this.swing(0.5 + 0.5 * u))
    const left = Math.max(0, Math.round(this.hands) - 1)
    const full = this.hands
    flow.over(0.7, (u) => this.setHands(lerp(full, left, u)))
    flow.after(0.2, () => ctx.hear('channel', this.world(0, WALL_Z, RISE), 0.7))
    flow.over(0.5, (u) => this.above.setChannel(u), 0.25)
    const spouting = gates.map((v) => v / NOTCHES)
    flow.after(0.55, () => {
      gates.forEach((v, j) => v > 0 && ctx.contact(this.world(lay.gates[j] as number, COIL.z, 0.2), { weight: 0.2 + 0.2 * v, stuff: 'water', lands: true }))
    })
    flow.over(0.25, (u) => this.spit(spouting, u), 0.5)
    flow.over(0.4, (u) => this.spit(spouting, 1 - u), 1.5)
    if (phase === 'steer') this.pourOut(gates, (level[brain.t.siphon?.from ?? 0] ?? 0) > 0)
    const raw = pour(brain.t, level, gates)
    flow.after(1.05, () => raw.forEach((v, o) => this.move(o, v, after.level[o] as number, phase)))
    flow.over(0.8, (u) => this.above.setChannel(1 - u), 1.6)
    const values = this.bars.map((b) => b.value)
    flow.over(0.42, (u) => {
      this.bars.forEach((b, j) => {
        const v = values[j] as number
        if (v === 0) return
        b.set(v * (1 - u * u))
        if (u === 1) ctx.contact(this.world(lay.gates[j] as number, BAR.z, BAR.high), { weight: 0.3, stuff: 'wood' })
      })
    }, 1.75)
  }

  private rest(): void {
    this.stroking = false
    this.nod = 0
    this.bow()
    this.settled?.()
  }

  private swing(phase: number): void {
    this.nod = phase >= 1 ? 0 : phase
    this.bow()
  }

  private spit(open: readonly number[], water: number): void {
    this.frogs.forEach((f, j) => f.setOpen((this.bars[j] as Haul).value / NOTCHES, (open[j] as number) > 0 ? water : 0))
  }

  /** Once the pipes lie bare one sees the water come out of them. */
  private pourOut(gates: readonly number[], siphons: boolean): void {
    this.necks.forEach((n, i) => {
      const strength = n.gate === null ? (siphons ? 0.55 : 0) : (gates[n.gate] as number) / NOTCHES
      if (strength === 0 || Number.isNaN(n.x)) return
      this.flow.after(0.8, () => this.ctx.hear('pour', this.world(n.x, NECK_MOUTH, 0.2), strength))
      this.flow.over(0.3, (u) => (this.gush[i] = u * strength), 0.75)
      this.flow.over(0.6, (u) => (this.gush[i] = (1 - u) * strength), 1.7 + 0.35 * strength)
    })
  }

  /** Lets one pool do what the rules say has happened to it. */
  private move(o: number, wanted: number, after: number, phase: State['phase']): void {
    const pool = this.pools[o] as SteppedPool
    if (wanted <= STEPS) {
      pool.go(after)
      return
    }
    pool.go(STEPS)
    const { flow, ctx } = this
    const x = this.lay.pools[o] as number
    const until = Math.max(0.2, (STEPS - pool.level) * 0.5)
    flow.after(until, () => {
      pool.spill(true)
      ctx.contact(this.world(x, 4.6), { weight: 0.5, stuff: 'water', lands: true })
      ctx.hear('spill', this.world(x, 0), 0.9)
    })
    flow.after(until + 1.3, () => {
      pool.spill(false)
      if (phase === 'steer') return
      // The eel drinks it down to where it always stood.
      pool.drink(true)
      ctx.hear('eel', this.world(x - 4, 1.4), 0.8)
      pool.go(after, 0.25)
    })
    if (phase === 'try') flow.after(until + 1.4 + (STEPS - after) * 0.25, () => pool.drink(false))
  }

  private show(level: readonly number[]): void {
    this.pools.forEach((pool, o) => pool.show(level[o] as number))
  }

  private setHands(hands: number): void {
    this.hands = hands
    this.tower.setLevel(hands)
  }

  /** Lays every turtle where it is on its way from the coping to its step. */
  private settleTurtles(): void {
    const { t } = this.brain
    this.lay.pools.forEach((x, o) => {
      const goal = step((t.wish[o] as number) - 1)
      for (const [k, s] of [-1, 1].entries()) {
        const i = o * 2 + k
        const u = smoothstep(0, 1, clamp(this.down * 1.25 - 0.05 * i, 0, 1))
        const z = lerp(RIM_Z, -goal.out, u)
        // From edge to edge, a little softer than the stone itself.
        let y = 0
        for (const d of [-0.16, -0.08, 0, 0.08, 0.16]) y -= sunk(0, z + d) / 5
        this.turtles.move(i, V(x + lerp(1.05, 0.52, u) * s, y + (u < 1 ? 0.05 : 0.01), z), lerp(s * 0.4, -s * 0.12, u))
      }
    })
  }

  private tick(dt: number): void {
    this.beats.tick(dt)
    this.flow.tick(dt)
    for (const carry of this.carried) carry(dt)
    if (this.stroking && this.flow.rest && this.pools.every((p) => p.still)) this.rest()
  }

  private frame(dt: number, time: number): void {
    this.pools.forEach((pool, o) => {
      const y = waterline(pool.level)
      for (const i of [o * 2, o * 2 + 1]) {
        this.turtles.water[i] = this.down === 1 ? y : -Infinity
        this.nests.water[i] = y
      }
    })
    this.turtles.update(dt, time)
    this.nests.update(dt, time)
    if (this.koi && this.jar) {
      this.jar.object.updateWorldMatrix(true, false)
      this.koi.jar.set(0, JAR_WATER, 0).applyMatrix4(this.jar.object.matrixWorld)
      this.yard.worldToLocal(this.koi.jar)
      const o = this.spots.jar.findIndex((s) => s === this.jar?.socket)
      const pool = this.pools[o]
      this.koi.pond = pool && pool.level > 0.9 ? { x: this.lay.pools[o] as number, z: 0, y: waterline(pool.level), half: POOL.half - (STEPS - Math.round(pool.level)) * POOL.tread } : null
      this.koi.update(dt, time)
    }
    this.cascade()
  }

  private cascade(): void {
    const seen = this.gush.some((g) => g > 0.01)
    this.cascades.mesh.visible = seen
    if (!seen) return
    this.necks.forEach((n, i) => {
      const g = this.gush[i] as number
      if (g <= 0.01) {
        this.cascades.hide(i)
        return
      }
      const pool = this.pools[n.pool] as SteppedPool
      const edge = POOL.half - (STEPS - pool.level) * POOL.tread - 0.5
      const surface = Math.max(waterline(pool.level), -POOL.steps * POOL.rise)
      this.cascades.along(
        i,
        (t, out) => {
          const z = lerp(NECK_MOUTH, -Math.max(0.6, edge), t)
          const slope = 0.1 - ((POOL.half + z) * POOL.rise) / POOL.tread
          out.set(n.x, Math.max(surface, lerp(0.2, slope, smoothstep(0, 0.2, t))), z)
        },
        ACROSS,
        (t) => 0.15 * (0.35 + 0.65 * g) * (1 + 0.5 * t),
      )
    })
  }
}
