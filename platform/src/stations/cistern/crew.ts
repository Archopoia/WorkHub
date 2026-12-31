import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { strangerLook } from '@/engine/figure/look'
import { awning, bench, stool, toolRack } from '@/engine/kit/furnishing'
import { lump } from '@/engine/kit/architecture/forms'
import { finishMaterial } from '@/engine/kit/architecture/Mason'
import { PAINT } from '@/engine/kit/paint'
import type { HandsOn } from '@/engine/player/stance'
import type { Actor } from '@/game/Actor'
import type { Haul } from '@/game/hands/Haul'
import type { Item, Socket } from '@/game/hands/Item'
import { lerp } from '@/world/noise'
import { around, BEAM, HOMES, ID, JAR, RIM_Z, SHADE, TREE, upstairs, WALL_Z, type Lay, type Spot } from './layout'
import { diggingSpade, SPADE } from './masonry'
import type { Ctx, Digging, TerraceWorks } from './TerraceWorks'

type Way = 'planted' | 'shoulder' | 'back' | 'dig'
/** Where the point of the blade is, the way from there to the handle, and how deep the body bends; right, up and back from the body. */
type Held = readonly [x: number, y: number, z: number, dx: number, dy: number, dz: number, stoop: number]

const HELD: Record<Exclude<Way, 'dig'>, Held> = {
  planted: [0.42, -0.14, -0.28, 0.02, 1, 0.05, 0],
  shoulder: [0.2, 2.06, 0.72, 0.04, -0.56, -0.83, 0],
  back: [0.16, 0.42, 0.26, -0.24, 0.96, 0.02, 0],
}
/** One spadeful: raise it, drive it in, lift the sand, throw it aside. */
const SCOOP: ReadonlyArray<readonly [at: number, held: Held]> = [
  [0, [0.1, 0.34, -0.72, 0.06, 0.93, 0.36, 0.2]],
  [0.2, [0.05, -0.2, -0.8, 0.05, 0.94, 0.34, 0.62]],
  [0.34, [0.05, -0.24, -0.82, 0.08, 0.86, 0.5, 0.66]],
  [0.55, [0.02, 0.3, -1.02, 0.12, 0.5, 0.86, 0.42]],
  [0.74, [0.92, 0.66, -0.72, -0.66, 0.44, 0.61, 0.12]],
  [1, [0.1, 0.34, -0.72, 0.06, 0.93, 0.36, 0.2]],
]
/** Seconds one spadeful takes. */
const BEAT = 1.1

const UP = new THREE.Vector3(0, 1, 0)

/** A spade that belongs to somebody: on the shoulder on the way, in both hands at work, in the ground when they rest. */
class Spade implements HandsOn {
  way: Way = 'planted'
  /** Told when the blade goes in, and when the sand lands. */
  bite: ((at: THREE.Vector3, thrown: boolean) => void) | null = null
  private readonly tool: THREE.Object3D
  private readonly load: THREE.Mesh
  private readonly now: number[] = [...HELD.planted]
  private t = 0
  private readonly right = new THREE.Vector3()
  private readonly left = new THREE.Vector3()
  private readonly along = new THREE.Vector3()

  constructor(
    private readonly who: Actor,
    color: string,
  ) {
    this.tool = diggingSpade(color)
    this.load = new THREE.Mesh(lump([0.15, 0.09, 0.15], 4, { sides: 9, rows: 5 }), finishMaterial({ hatch: 0.6 }))
    const count = this.load.geometry.getAttribute('position').count
    const c = new THREE.Color(PAINT.sand)
    this.load.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: count }, () => [c.r, c.g, c.b]).flat()), 3))
    this.load.position.set(0, 0.2, 0.07)
    this.load.visible = false
    this.tool.add(this.load)
    who.figure.object.add(this.tool)
    who.busy = this
  }

  pose(): void {
    if (this.way === 'planted') return
    const { reach, motion } = this.who.figure
    motion.stoop = this.now[6] as number
    this.along.set(this.now[3] as number, this.now[4] as number, this.now[5] as number)
    const grip = (out: THREE.Vector3, up: number): THREE.Vector3 =>
      this.who.figure.object.localToWorld(out.set(this.now[0] as number, this.now[1] as number, this.now[2] as number).addScaledVector(this.along, up))
    reach.right = grip(this.right, this.way === 'shoulder' ? SPADE - 0.1 : SPADE - 0.02)
    if (this.way === 'dig') reach.left = grip(this.left, SPADE * 0.62)
  }

  /** Once per drawn frame, whatever the hands do. */
  frame(dt: number): void {
    // Hands that hold something else have the spade on their back, and take it again when they are free.
    this.who.busy ??= this
    const way = this.who.busy === this ? this.way : 'back'
    if (way === 'dig') {
      const before = this.t % 1
      this.t += dt / BEAT
      const u = this.t % 1
      const i = Math.max(1, SCOOP.findIndex(([at]) => at >= u))
      const [[a, from], [b, to]] = [SCOOP[i - 1] as (typeof SCOOP)[number], SCOOP[i] as (typeof SCOOP)[number]]
      const e = (u - a) / (b - a)
      const s = e * e * (3 - 2 * e)
      for (let k = 0; k < 7; k++) this.now[k] = lerp(this.now[k] as number, lerp(from[k] as number, to[k] as number, s), 1 - Math.exp(-26 * dt))
      this.load.visible = u > 0.36 && u < 0.76
      if (before < 0.2 && u >= 0.2) this.bite?.(this.who.figure.object.localToWorld(new THREE.Vector3(0.05, 0.05, -0.85)), false)
      if (before < 0.76 && u >= 0.76) this.bite?.(this.who.figure.object.localToWorld(new THREE.Vector3(1.5, 0.05, -0.7)), true)
    } else {
      this.t = 0
      this.load.visible = false
      const goal = HELD[way]
      for (let k = 0; k < 7; k++) this.now[k] = lerp(this.now[k] as number, goal[k] as number, 1 - Math.exp(-9 * dt))
    }
    const { tool, now } = this
    tool.position.set(now[0] as number, now[1] as number, now[2] as number)
    tool.quaternion.setFromUnitVectors(UP, this.along.set(now[3] as number, now[4] as number, now[5] as number).normalize())
  }
}

/** Seconds a trench takes before its end is reached, and metres per second at which the sand falls in along the pipe. */
const FIRST_BITES = 0.75
const FALLS_IN = 7.5

/** The foreman and three diggers of the garden. They sit in the shade until somebody beckons. */
export class Crew {
  readonly foreman: Actor
  private readonly diggers: readonly Actor[]
  private readonly spades: readonly Spade[]
  /** Where everybody is, counted on the terrace they are on. */
  private readonly spots = new Map<Actor, Spot>()
  private lay: Lay

  constructor(
    private readonly ctx: Ctx,
    seed: number,
    lays: readonly Lay[],
    start: Lay,
  ) {
    const rng = createRng(seed).fork('crew')
    this.lay = start
    for (const lay of lays) {
      const at = (x: number): number => -x * lay.up
      ctx.set(awning({ width: 4, depth: 2.6, color: PAINT.cream, trim: PAINT.coral }), at(SHADE.x), lay.z + SHADE.z, 0, lay.top)
      ctx.set(bench({ width: 2.7 }), at(SHADE.x), lay.z + SHADE.z + 0.75, 0, lay.top)
      ctx.set(stool(), at(FOREMAN[0]), lay.z + FOREMAN[1], 0, lay.top)
    }
    const first = lays[0] as Lay
    ctx.set(toolRack(), -first.up * (SHADE.x - 3.6), first.z + SHADE.z + 0.35, 0, first.top)
    const person = (id: string, index: number): Actor => {
      const [x, z] = this.seat(start, index)
      const look = strangerLook(rng)
      return ctx.cast({
        id,
        name: index < 0 ? { en: 'The foreman of the diggers', fr: 'Le chef des terrassiers' } : { en: 'A digger', fr: 'Un terrassier' },
        look: index < 0
          ? { ...look, size: 1.08, build: 1.18, headwear: 'crest', headColor: PAINT.gold, headTrim: PAINT.crimson, garment: 'poncho', garmentColor: PAINT.crimson, garmentTrim: PAINT.gold, cape: null, pack: 'none' }
          : { ...look, headwear: (['cap', 'turban', 'brim'] as const)[index] as 'cap', garment: 'tunic', garmentColor: ([PAINT.jade, PAINT.lavender, PAINT.ochre] as const)[index] as string, garmentTrim: PAINT.bone, cape: null, scarf: null, pack: 'none' },
        x,
        z: start.z + z,
        lift: start.top + 0.2,
        face: [x, start.z + 20],
        sitting: index < 0 ? 0.47 : 0.45,
      })
    }
    this.foreman = person(ID.foreman, -1)
    this.diggers = [0, 1, 2].map((i) => person(`cistern.digger${i}`, i))
    this.spades = this.diggers.map((d, i) => new Spade(d, ([PAINT.azure, PAINT.gold, PAINT.coral] as const)[i] as string))
    for (const s of this.spades) s.bite = (at, thrown) => ctx.contact(at, { weight: thrown ? 0.18 : 0.3, stuff: 'sand', lands: true })
    ;[this.foreman, ...this.diggers].forEach((who, i) => this.spots.set(who, this.seat(start, i - 1)))
    ctx.onFrame((dt) => {
      for (const s of this.spades) s.frame(dt)
    })
  }

  /** The foreman gets up and looks at the player; or sits down again. */
  ready(up: boolean): void {
    const { foreman } = this
    if (up) {
      foreman.stand()
      foreman.face(() => this.ctx.player.position)
    } else {
      foreman.face(null)
      foreman.turnTo(this.south)
      foreman.sit(0.47)
    }
  }

  /** Everybody opens the ground: along the ropes first, then where pipes were missed; and the tree and the fish go where they belong. Whoever climbs out last lifts the beams. */
  async dig(works: TerraceWorks): Promise<void> {
    const { foreman, diggers, spades, ctx } = this
    const { t } = works.brain
    works.resettle()
    foreman.stand()
    foreman.face(null)
    foreman.gesture('sweep')
    ctx.hear('murmur-yes', foreman.position, 0.7)
    for (const [i, d] of diggers.entries()) {
      d.stand()
      ;(spades[i] as Spade).way = 'shoulder'
    }
    await ctx.story.wait(0.7)
    const jobs = works.plough()
    const rounds = diggers.map((_, i) => jobs.filter((__, n) => n % diggers.length === i))
    const errand = async (who: Actor, item: Item | null, spots: readonly Socket[], home: Socket | null, own: -1 | 1): Promise<void> => {
      if (!item || !home) return
      const o = t.own.indexOf(own)
      const goal = o < 0 ? home : (spots[o] as Socket)
      if (item.socket !== goal) await this.move(who, item, goal, o < 0 ? this.homeSpot(own) : [(works.lay.pools[o] as number) + (own < 0 ? TREE : JAR), RIM_Z])
      if (o >= 0) works.reveal(own < 0 ? 'seeps' : 'wells')
    }
    await Promise.all([
      errand(foreman, works.tree, works.spots.tree, works.homes.tree, -1),
      ...diggers.map(async (who, i) => {
        // The one with the least to dig sees to the fish.
        if (i === diggers.length - 1) await errand(who, works.jar, works.spots.jar, works.homes.jar, 1)
        for (const job of rounds[i] as Digging[]) await this.open(who, spades[i] as Spade, works, job)
      }),
    ])
    works.wake()
    void this.settle(foreman, -1)
    for (const [i, who] of diggers.entries()) void this.leave(who, i, works, i)
  }

  /** The practice: somebody brings the tree or the fish to a pool, so that one sees what it stands for. */
  async plant(works: TerraceWorks, what: 'tree' | 'jar', pool: number): Promise<void> {
    const item = works[what]
    const goal = works.spots[what][pool]
    const who = what === 'tree' ? this.foreman : (this.diggers[2] as Actor)
    if (!item || !goal) return
    who.stand()
    await this.move(who, item, goal, [(works.lay.pools[pool] as number) + (what === 'tree' ? TREE : JAR), RIM_Z])
    void this.settle(who, what === 'tree' ? -1 : 2)
  }

  /** Up the stairs to the next terrace, and into the shade there. */
  climb(next: Lay): void {
    const { lay } = this
    this.lay = next
    for (const [i, who] of [this.foreman, ...this.diggers].entries()) {
      who.stand()
      const spade = this.spades[i - 1]
      if (spade) spade.way = 'shoulder'
      const from = this.spots.get(who) as Spot
      const up = upstairs(lay)
      const below = [...around(lay, from, up[0] as Spot), ...up.slice(1)].map(([x, z]) => this.point(lay, [x, z]))
      const seat = this.seat(next, i - 1)
      const above = around(next, [lay.up * 16, 8.5], [seat[0], -6.4]).map((s) => this.point(next, s))
      this.spots.set(who, seat)
      void this.ctx.story.wait(0.35 * i).then(() => who.walkTo([...below, ...above, this.point(next, seat)], 3.1)).then(() => this.settle(who, i - 1)).catch(() => {})
    }
  }

  /** The whole crew sits in the shade of a terrace, at once. */
  seatAt(lay: Lay): void {
    this.lay = lay
    for (const [i, who] of [this.foreman, ...this.diggers].entries()) {
      const spot = this.seat(lay, i - 1)
      const p = this.point(lay, spot)
      who.teleport(p.x, p.z, this.south, lay.top + 0.2)
      who.sit(i === 0 ? 0.47 : 0.45)
      this.spots.set(who, spot)
      const spade = this.spades[i - 1]
      if (spade) spade.way = 'planted'
    }
  }

  /** One digger opens one trench: a few spadefuls beside the pool, then the sand falls in along the pipe. */
  private async open(who: Actor, spade: Spade, works: TerraceWorks, job: Digging): Promise<void> {
    const { story } = this.ctx
    const [x0, z0] = job.to
    const long = Math.hypot(job.from[0] - x0, job.from[1] - z0)
    const [dx, dz] = [(job.from[0] - x0) / long, (job.from[1] - z0) / long]
    // On the far side of the trench, turned towards it and towards whoever watches from the front.
    const [bx, bz] = [x0 + dx * 0.9, z0 + dz * 0.9]
    const s = dx > 0 ? 1 : -1
    const stand: Spot = [bx + dz * 0.95 * s, bz - dx * 0.95 * s]
    spade.way = 'shoulder'
    await this.walk(who, stand)
    who.turnTo(Math.atan2(bx - stand[0], -(bz - stand[1])) - this.ctx.turn(0))
    await story.wait(0.2)
    spade.way = 'dig'
    const start = this.ctx.clock()
    const takes = FIRST_BITES + long / FALLS_IN
    let puff = 0
    await story.until(() => {
      const t = this.ctx.clock() - start
      // The first bites open an arm's length, then the sand gives way.
      const u = t < FIRST_BITES ? (0.9 / long) * (t / FIRST_BITES) : lerp(0.9 / long, 1, (t - FIRST_BITES) / (takes - FIRST_BITES))
      job.trench.dig(Math.min(1, u))
      if (t > puff) {
        puff = t + 0.3
        const [x, z] = job.trench.at(Math.min(1, u))
        this.ctx.contact(works.world(x, z, 0.05), { weight: 0.22, stuff: 'sand', lands: true })
      }
      return t >= takes
    })
    works.uncover(job)
    spade.way = 'shoulder'
  }

  /** Out of the trench: on the way a digger lifts the beam from a gate if it is barred, then sits down in the shade. */
  private async leave(who: Actor, index: number, works: TerraceWorks, gate: number): Promise<void> {
    const beam = works.beams[gate]
    try {
      if (beam && beam.value > 0) await this.lift(who, beam, works.lay.gates[gate] as number)
    } catch {
      return
    }
    await this.settle(who, index)
  }

  private async lift(who: Actor, beam: Haul, x: number): Promise<void> {
    await this.walk(who, [x + 0.5, BEAM.z + 1.3])
    await who.haul(beam, 0, 2.6)
    this.spots.set(who, [x + 0.42, BEAM.z + BEAM.stand])
  }

  /** Somebody carries a thing to its place. */
  private async move(who: Actor, item: Item, goal: Socket, at: Spot): Promise<void> {
    const p = item.at(new THREE.Vector3())
    const [x, z] = this.local(p)
    await this.walk(who, [x, z + (z < -6 ? 0.9 : -0.9)])
    await who.take(item, 2.4)
    if (item.carrier !== who) return
    this.spots.set(who, [x, z - 0.9])
    await this.walk(who, [at[0], at[1] - 1])
    await who.lay(item, goal, 2.2)
  }

  private async settle(who: Actor, index: number): Promise<void> {
    const seat = this.seat(this.lay, index)
    try {
      await this.walk(who, seat, 2)
      if (this.spots.get(who) !== seat) return
      who.turnTo(this.south)
      await this.ctx.story.wait(0.4)
      const spade = this.spades[index]
      if (spade) spade.way = 'planted'
      who.sit(index < 0 ? 0.47 : 0.45)
    } catch {
      // The scene has been left.
    }
  }

  /** On foot around the pools; nobody is waited for longer than the way can take. */
  private async walk(who: Actor, to: Spot, pace = 2.8): Promise<void> {
    const { lay } = this
    const from = this.spots.get(who) as Spot
    this.spots.set(who, to)
    const way = around(lay, from, to)
    let long = 0
    let [x, z] = from
    for (const [a, b] of way) {
      long += Math.hypot(a - x, b - z)
      ;[x, z] = [a, b]
    }
    let there = false
    void who.walkTo(way.map((s) => this.point(lay, s)), pace).then(() => (there = true))
    const late = this.ctx.clock() + long / Math.min(pace, 2.2) + 3
    await this.ctx.story.until(() => there || this.ctx.clock() > late)
    if (!there) {
      const p = this.point(lay, to)
      who.teleport(p.x, p.z, who.yaw, lay.top + 0.2)
    }
  }

  private seat(lay: Lay, index: number): Spot {
    if (index < 0) return [-FOREMAN[0] * lay.up, FOREMAN[1]]
    return [-SHADE.x * lay.up + (index - 1) * 0.82, SHADE.z + 1.02]
  }

  private homeSpot(own: -1 | 1): Spot {
    return [-(own < 0 ? HOMES.tree : HOMES.jar) * this.lay.up, HOMES.z]
  }

  /** Heading of a body that looks towards the road. */
  private get south(): number {
    return Math.PI - this.ctx.turn(0)
  }

  private point(lay: Lay, [x, z]: Spot): { x: number; z: number } {
    const p = this.ctx.at(x, lay.z + z)
    return { x: p.x, z: p.z }
  }

  private local(p: THREE.Vector3): Spot {
    const o = this.ctx.at(0, this.lay.z)
    const a = this.ctx.turn(0)
    const [dx, dz] = [p.x - o.x, p.z - o.z]
    return [dx * Math.cos(a) - dz * Math.sin(a), dx * Math.sin(a) + dz * Math.cos(a)]
  }
}

/** Where the foreman sits, in front of the awning. */
const FOREMAN: Spot = [14.1, WALL_Z + 3.4]
