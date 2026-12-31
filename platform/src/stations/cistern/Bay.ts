import * as THREE from 'three'
import { emblemGeometry } from '@/engine/kit/furnishing'
import { PAINT } from '@/engine/kit/paint'
import { toWorld, type Placed } from '@/engine/kit/prop'
import { pipe, turned } from '@/engine/kit/shapes'
import { channel, column, lever, type Channel, type Column, type Lever } from '@/engine/kit/works'
import { ink } from '@/engine/render/InkMaterial'
import type { StageContext, TagHandle } from '@/game/stage'
import { same, type Text } from '@/i18n/text'
import { BAND, FULL, NOTCHES, truePlan, type Engine } from './rules'
import { BASINS, LEVERS } from './story'

const LEVER_GAP = 1.36
const BASIN_GAP = 1.8
/** Depth of the columns, the levers and the person, local to the bay; the hall's middle is towards +z. */
export const DEPTH = { columns: -2.1, levers: 0.35, person: 1.12 } as const

interface Ease {
  from: number[]
  to: number[]
  t: number
  length: number
}

/** One engine in the hall: columns of water at the back, levers in front, secrets under the sand between them. */
export class Bay {
  readonly levers: Array<Placed<Lever>> = []
  readonly columns: Array<Placed<Column>> = []
  private readonly tags: TagHandle[] = []
  private readonly run: Placed<Channel>
  private readonly lines = new THREE.Group()
  private readonly sand: THREE.Mesh
  private readonly set: number[]
  private readonly want: number[]
  private water: Ease
  private uncover = 0
  private uncovering = false
  private flowing = 0
  private flowWanted = 0

  constructor(
    private readonly ctx: Pick<StageContext<unknown, unknown, unknown>, 'put' | 'add' | 'at' | 'turn' | 'tag' | 'onFrame' | 'world'>,
    readonly engine: Engine,
    readonly x: number,
    readonly z: number,
    readonly yaw: number,
    readonly color: string,
  ) {
    const { levers, basins } = engine
    this.set = Array.from({ length: levers }, () => 0)
    this.want = this.set.slice()
    this.water = { from: engine.start.slice(), to: engine.start.slice(), t: 1, length: 1 }

    for (let o = 0; o < basins; o++) {
      const [x1, z1] = this.spot(this.basinX(o), DEPTH.columns)
      const c = ctx.put(column({ height: 2.1, radius: 0.3, color }), x1, z1, yaw)
      c.prop.setLevel((engine.start[o] as number) / FULL)
      this.columns.push(c)
      this.plate(BASINS[o]!.emblem, c.object, 0.46, [0, 3.06, 0.66], PAINT.turquoise, true)
    }
    for (let j = 0; j < levers; j++) {
      const [x1, z1] = this.spot(this.leverX(j), DEPTH.levers)
      const l = ctx.put(lever({ color, length: 1.02 }), x1, z1, yaw)
      l.prop.setPosition(0.5)
      this.levers.push(l)
      this.plate(LEVERS[j]!.emblem, l.object, 0.34, [0, 0.62, 0.1], PAINT.gold, false)
    }
    this.inlay()
    const [cx, cz] = this.spot(2.9, 1.2)
    this.run = ctx.put(channel({ length: 6.4, width: 0.7, seed: 7 }), cx, cz, yaw - 0.24)

    const dune = turned([[0.001, 0.11], [0.9, 0.095], [1.7, 0.05], [2.25, 0], [2.4, -0.2]], 40, 0.9)
    this.sand = new THREE.Mesh(dune, ink({ color: PAINT.sand, line: 0.35 }))
    this.sand.scale.set(1.28, 1, 0.6)
    this.sand.receiveShadow = true
    this.sand.rotation.y = yaw
    const [sx, sz] = this.spot(0, -0.72)
    ctx.add(this.sand, sx, sz)
    ctx.onFrame((dt) => this.frame(dt))
  }

  /** Local stage coordinates of a point given in the bay's own frame. */
  spot(x: number, z: number): [number, number] {
    return toWorld(this.x, this.z, this.yaw, x, z)
  }

  basinX(o: number): number {
    return (o - (this.engine.basins - 1) / 2) * BASIN_GAP
  }

  leverX(j: number): number {
    return (j - (this.engine.levers - 1) / 2) * LEVER_GAP
  }

  /** Where the dial of a lever hangs, a little below its handle. */
  readonly leverPoint = (j: number) => (): THREE.Vector3 => {
    const [x, z] = this.spot(this.leverX(j), DEPTH.levers + 0.3)
    return this.ctx.at(x, z, 0.3)
  }

  /** Moves a lever to a notch, -2 to 2. */
  setLever(j: number, notch: number): void {
    this.want[j] = notch
  }

  setLevel(levels: readonly number[], seconds: number): void {
    this.water = { from: this.shown(), to: levels.slice(), t: 0, length: Math.max(seconds, 0.001) }
  }

  /** Ribbons on the columns: where the water should stand. */
  ribbons(on: boolean): void {
    this.columns.forEach((c, o) => {
      const target = this.engine.target[o] as number
      c.prop.setTarget(on ? { low: Math.max(0, target - BAND) / FULL, high: Math.min(FULL, target + BAND) / FULL } : null)
    })
  }

  /** Little labels over the columns that say how much each one moved. */
  showChange(before: readonly number[], after: readonly number[]): void {
    this.hideChange()
    after.forEach((v, o) => {
      const d = Math.round((v - (before[o] as number)) * 2) / 2
      const text: Text = same(d === 0 ? '=' : d > 0 ? `+${d}` : `−${-d}`)
      const [x, z] = this.spot(this.basinX(o) + 0.72, DEPTH.columns + 0.3)
      this.tags.push(this.ctx.tag(() => this.ctx.at(x, z, 1.62), text, d === 0 ? 'plain' : d > 0 ? 'up' : 'down'))
    })
  }

  hideChange(): void {
    for (const t of this.tags.splice(0)) t.remove()
  }

  /** Blows the sand off the builders' plan. */
  reveal(): void {
    this.uncovering = true
    this.lines.visible = true
  }

  /** Lets this engine's water run to the pool. */
  release(flow: number): void {
    this.flowWanted = flow
  }

  get isFlowing(): number {
    return this.flowing
  }

  private shown(): number[] {
    const { from, to, t } = this.water
    const k = t >= 1 ? 1 : 1 - (1 - t) ** 3
    return to.map((v, o) => (from[o] as number) + (v - (from[o] as number)) * k)
  }

  private frame(dt: number): void {
    this.want.forEach((w, j) => {
      const s = (this.set[j] as number) + (w - (this.set[j] as number)) * (1 - Math.exp(-11 * dt))
      this.set[j] = s
      this.levers[j]?.prop.setPosition(0.5 + (s / NOTCHES) * 0.5)
    })
    if (this.water.t < 1) {
      this.water.t = Math.min(1, this.water.t + dt / this.water.length)
      this.shown().forEach((v, o) => this.columns[o]?.prop.setLevel(v / FULL))
    }
    if (this.uncovering && this.uncover < 1) {
      this.uncover = Math.min(1, this.uncover + dt / 1.6)
      this.sand.scale.set(1.28 + this.uncover * 0.5, 1 - this.uncover * 0.8, 0.6 + this.uncover * 0.3)
      this.sand.position.y -= dt * 0.11
      if (this.uncover === 1) this.sand.visible = false
    }
    if (this.flowing !== this.flowWanted) {
      const step = dt / 2.4
      this.flowing = Math.abs(this.flowWanted - this.flowing) <= step ? this.flowWanted : this.flowing + Math.sign(this.flowWanted - this.flowing) * step
      this.run.prop.setFlow(this.flowing)
    }
  }

  private plate(emblem: Parameters<typeof emblemGeometry>[0], parent: THREE.Object3D, size: number, at: [number, number, number], color: string, disc: boolean): void {
    const back = disc ? new THREE.CylinderGeometry(size * 0.72, size * 0.72, 0.05, 28).rotateX(Math.PI / 2) : new THREE.BoxGeometry(size * 1.36, size * 1.36, 0.05)
    const face = new THREE.Mesh(back, ink({ color: PAINT.bone, local: true, glow: 0.85 }))
    const sign = new THREE.Mesh(emblemGeometry(emblem, size), ink({ color: color === PAINT.turquoise ? PAINT.navy : PAINT.crimson, local: true, glow: 0.85 }))
    sign.position.z = 0.035
    const g = new THREE.Group()
    g.add(face, sign)
    g.position.set(...at)
    g.rotation.x = -0.32
    parent.add(g)
  }

  /** The true pipes, laid as coloured lines in the floor: blue ones carry water in, red dashes carry it out. */
  private inlay(): void {
    const { engine } = this
    const plan = truePlan(engine)
    const blue = ink({ color: PAINT.azure, local: true, glow: 0.35 })
    const red = ink({ color: PAINT.crimson, local: true, glow: 0.35 })
    const yellow = ink({ color: PAINT.lemon, local: true, glow: 0.35 })
    const y = 0.045
    plan.pipe.forEach((row, o) =>
      row.forEach((sign, j) => {
        if (sign === 0) return
        const x1 = this.leverX(j)
        const x2 = this.basinX(o) + (j - (engine.levers - 1) / 2) * 0.2
        const z1 = DEPTH.levers - 0.42
        const z2 = DEPTH.columns + 0.62
        const path = new THREE.CatmullRomCurve3([new THREE.Vector3(x1, y, z1), new THREE.Vector3(x1, y, z1 - 0.35 - j * 0.12), new THREE.Vector3(x2, y, z2 + 0.4 + j * 0.12), new THREE.Vector3(x2, y, z2)], false, 'catmullrom', 0.2)
        const pieces = sign > 0 ? [[0, 1]] : Array.from({ length: 6 }, (_, k) => [k / 6 + 0.02, k / 6 + 0.12])
        for (const [a, b] of pieces as Array<[number, number]>) {
          const points = Array.from({ length: 12 }, (_, k) => path.getPoint(a + ((b - a) * k) / 11)).map((p) => [p.x, p.y, p.z] as const)
          this.lines.add(new THREE.Mesh(pipe(points, 0.052, 7), sign > 0 ? blue : red))
        }
        const t = sign > 0 ? 0.93 : 0.1
        const tip = path.getPoint(t)
        const along = path.getTangent(t).multiplyScalar(sign)
        const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.3, 4).rotateX(Math.PI / 2), sign > 0 ? blue : red)
        arrow.position.copy(tip)
        arrow.lookAt(tip.clone().add(along))
        this.lines.add(arrow)
      }),
    )
    for (const j of plan.joins) {
      const a = this.basinX(j.from)
      const b = this.basinX(j.to)
      const s = Math.sign(b - a)
      const z = DEPTH.columns + 0.55
      this.lines.add(new THREE.Mesh(pipe([[a + s * 0.45, y, z], [(a + b) / 2, y, z + 0.32], [b - s * 0.62, y, z]], 0.07, 8), yellow))
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.34, 4).rotateZ((-s * Math.PI) / 2), yellow)
      arrow.position.set(b - s * 0.5, y, z)
      this.lines.add(arrow)
    }
    plan.own.forEach((own, o) => {
      if (own === 'still') return
      const mark = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.05, 6, 36, Math.PI * 1.5).rotateX(-Math.PI / 2), own === 'leaks' ? red : blue)
      mark.position.set(this.basinX(o), y, DEPTH.columns)
      this.lines.add(mark)
      for (const k of [0, 1, 2]) {
        const a = (k / 3) * Math.PI * 1.3 + 0.3
        const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.26, 4).rotateX(own === 'leaks' ? Math.PI / 2 : -Math.PI / 2), own === 'leaks' ? red : blue)
        arrow.position.set(this.basinX(o) + Math.cos(a) * 0.78, y, DEPTH.columns + Math.sin(a) * 0.78)
        arrow.rotation.y = Math.PI / 2 - a
        this.lines.add(arrow)
      }
    })
    this.lines.visible = false
    this.lines.rotation.y = this.yaw
    this.ctx.add(this.lines, this.x, this.z)
  }
}
