import * as THREE from 'three'
import type { World } from '@/engine/World'
import type { Solid } from '@/engine/player/Mover'
import { BLOOM, DAMP, GRASS } from '@/world/LifeField'
import { cell2, clamp, smoothstep } from '@/world/noise'
import { turf } from './turf'

/** A mesh that a scatter fills with copies. */
export interface Stock {
  mesh: THREE.InstancedMesh
  /** Copies nearer than this throw shadows; 0 = none do. */
  shade: number
}

/**
 * One site and what stands on it. The rule of a scatter fills it in when the site comes
 * near; the same object is used for every site, so nothing is allocated on the way.
 */
export interface Stand {
  x: number
  z: number
  /** Number of the site inside its cell. */
  index: number
  /** Which of the four companies of its cell it belongs to, and its place there: 0 is the eldest. */
  group: number
  kin: number
  /** Raggedness of the soil, see turf(). */
  soil: number
  /** Steepness of the ground, metres per metre. */
  slope: number
  /** Stock used near the viewer; -1 leaves the site empty. */
  near: number
  /** Stock used beyond `split` metres; the same as `near` when there is no simpler version. */
  far: number
  split: number
  /** Scale across and upwards. */
  wide: number
  tall: number
  /** Metres the top leans, and metres the foot is sunk. */
  lean: number
  sink: number
  tint: THREE.Color
  /** Grass level (with soil) between which it lives. */
  low: number
  high: number
  /** Least damp and bloom it needs. */
  damp: number
  bloom: number
  /** Distance at which it has gone down into the ground. */
  reach: number
  /** Share of its height that is in the ground already some way before: seen from afar, thin stems are only ink. */
  bow: number
  /** Radius that must be free of buildings and tracks. */
  room: number
  /** Radius of what blocks the way, 0 = can be walked through, and the height up to which it does. */
  trunk: number
  top: number
  /** Metres from the camera within which it ducks, so that it never hides whoever the camera follows, nor stops them; 0 = never. */
  duck: number
  /** Seconds it takes to grow. */
  pace: number
}

interface ScatterOptions {
  seed: number
  /** Metres per cell. */
  cell: number
  /** Sites per cell. */
  sites: number
  /** Metres up to which anything stands. */
  reach: number
  /** Steepest ground anything stands on. */
  steep: number
  /** Track coverage above which nothing stands. */
  track: number
  /** How closely the sites of a company stand together: 0 = evenly spread, 1 = all in one spot. */
  gather: number
  /** Low, broad things follow the slope with their foot; tall ones stand upright on it. */
  hug: boolean
  stocks: readonly Stock[]
  /** Decides what stands at a site; `roll(n)` are random numbers 0..1 that belong to it. */
  rule: (stand: Stand, roll: (n: number) => number) => void
  avoid: (x: number, z: number) => boolean
}

const EMPTY = -0x7fffffff
/** Milliseconds one picture may spend on settling new ground while somebody travels; the rest waits for the next one. */
export const BITE = 1
/** Ground this near to the viewer never waits, metres: what blocks the way has to be there in time on every machine. */
const NIGH = 36
/** Seconds until every cell has been asked again how alive it is. */
const ROUND = 1 / 3
/** Metres the viewer moves before distances are measured again; a longer stride shows as a jerk in whatever ducks close by. */
const STRIDE = 0.05
/** Metres from the viewer within which trunks block the way; further than low plants reach, so that these settle around them. */
const FIRM = 72
/** Metres between the camera and the one it follows for which `duck` is meant, and the share of it that is left in first person. */
const BOOM = 6.2
const EYES = 0.2

/** Rises past 1 and settles: how a plant shoots up. */
function spring(t: number): number {
  const u = t - 1
  return 1 + u * u * (2.7 * u + 1.7)
}

/** How much of a thing shows at a share of its reach: it bows a little on the way and goes down into the ground at the end. */
function fade(share: number, bow: number): number {
  return share < 0.88 ? 1 - bow * smoothstep(0.55, 0.88, share) : share < 1 ? (1 - bow) * Math.sqrt((1 - share) / 0.12) : 0
}

class Pile {
  count = 0
  /** Copies [0, shaded) throw shadows, the rest do not. */
  shaded = 0
  readonly owner: Int32Array
  readonly matrix: Float32Array
  readonly color: Float32Array
  /** Metres from the ground to the highest point of one copy. */
  readonly height: number
  private readonly matrixRange = { start: 0, count: 0 }
  private readonly colorRange = { start: 0, count: 0 }
  private low = Number.POSITIVE_INFINITY
  private high = -1
  private colorLow = Number.POSITIVE_INFINITY
  private colorHigh = -1

  constructor(
    readonly mesh: THREE.InstancedMesh,
    readonly shade: number,
  ) {
    this.owner = new Int32Array(mesh.instanceMatrix.count)
    this.matrix = mesh.instanceMatrix.array as Float32Array
    this.color = (mesh.instanceColor as THREE.InstancedBufferAttribute).array as Float32Array
    mesh.geometry.computeBoundingBox()
    this.height = (mesh.geometry.boundingBox as THREE.Box3).max.y
    mesh.castShadow = shade > 0
    mesh.visible = false
    if (shade > 0) {
      mesh.onBeforeShadow = () => {
        mesh.count = this.shaded
      }
      mesh.onAfterShadow = () => {
        mesh.count = this.count
      }
    }
  }

  get full(): boolean {
    return this.count >= this.owner.length
  }

  touch(slot: number): void {
    if (slot < this.low) this.low = slot
    if (slot > this.high) this.high = slot
  }

  touchColor(slot: number): void {
    if (slot < this.colorLow) this.colorLow = slot
    if (slot > this.colorHigh) this.colorHigh = slot
  }

  /** Hands the changed slots to the renderer. */
  flush(): void {
    const { mesh } = this
    if (mesh.count !== this.count) {
      mesh.count = this.count
      mesh.visible = this.count > 0
    }
    if (this.high >= this.low) {
      submit(mesh.instanceMatrix, this.matrixRange, this.low * 16, (this.high - this.low + 1) * 16)
      this.low = Number.POSITIVE_INFINITY
      this.high = -1
    }
    if (this.colorHigh >= this.colorLow) {
      submit(mesh.instanceColor as THREE.InstancedBufferAttribute, this.colorRange, this.colorLow * 3, (this.colorHigh - this.colorLow + 1) * 3)
      this.colorLow = Number.POSITIVE_INFINITY
      this.colorHigh = -1
    }
  }
}

/** Adds a span to what will be uploaded; a span still waiting from an undrawn frame is widened. */
function submit(attribute: THREE.InstancedBufferAttribute, range: { start: number; count: number }, start: number, count: number): void {
  if (attribute.updateRanges.length === 0) {
    range.start = start
    range.count = count
    attribute.updateRanges.push(range)
  } else {
    const end = Math.max(range.start + range.count, start + count)
    range.start = Math.min(range.start, start)
    range.count = end - range.start
  }
  attribute.needsUpdate = true
}

/**
 * Strews things over the land in square cells around the viewer. Every site always holds the
 * same thing; it grows, goes down and changes to a simpler version as life and distance ask.
 */
export class Scatter {
  private readonly side: number
  private readonly piles: Pile[]
  private readonly cellX: Int32Array
  private readonly cellZ: Int32Array
  /** Cells of the window ordered from the middle outwards. */
  private readonly order: Int16Array
  private readonly queue: Int32Array
  private queued = 0
  private taken = 0

  private readonly px: Float32Array
  private readonly py: Float32Array
  private readonly pz: Float32Array
  private readonly cos: Float32Array
  private readonly sin: Float32Array
  private readonly tall: Float32Array
  private readonly leanX: Float32Array
  private readonly leanZ: Float32Array
  private readonly slopeX: Float32Array
  private readonly slopeZ: Float32Array
  private readonly tint: Float32Array
  private readonly soil: Float32Array
  private readonly low: Float32Array
  private readonly high: Float32Array
  private readonly damp: Float32Array
  private readonly bloom: Float32Array
  private readonly reach: Float32Array
  private readonly bow: Float32Array
  private readonly rank: Float32Array
  private readonly pace: Float32Array
  private readonly split: Float32Array
  private readonly trunk: Float32Array
  private readonly top: Float32Array
  private readonly duck: Float32Array
  private readonly near: Int8Array
  private readonly far: Int8Array
  /** Whether it should stand, how far it has grown, and how much of it distance leaves. */
  private readonly goal: Uint8Array
  private readonly phase: Float32Array
  private readonly rim: Float32Array
  private readonly pile: Int8Array
  private readonly slot: Int32Array
  private readonly busy: Uint8Array
  private readonly moving: Int32Array
  private movingCount = 0
  private readonly solids: Array<(() => void) | undefined>

  private viewX = Number.NaN
  private viewZ = Number.NaN
  private seenX = Number.NaN
  private seenZ = Number.NaN
  private middleX = EMPTY
  private middleZ = EMPTY
  private cursor = 0
  /** Cells that are due to be asked. */
  private due = 0
  private density = 1
  /** Something in here blocks the way. */
  private firm = false
  /** How far plants duck, as a share of what they were given. */
  private clearance = 1
  private blocked = false
  private probeX = 0
  private probeZ = 0
  private probeRoom = 0
  private rollX = 0
  private rollZ = 0
  private readonly stand: Stand = {
    x: 0, z: 0, index: 0, group: 0, kin: 0, soil: 0, slope: 0, near: -1, far: -1, split: 0, wide: 1, tall: 1, lean: 0, sink: 0,
    tint: new THREE.Color(1, 1, 1), low: 0, high: 0, damp: 0, bloom: 0, reach: 0, bow: 0, room: 0, trunk: 0, top: 0, duck: 0, pace: 1,
  }

  constructor(
    private readonly world: World,
    private readonly options: ScatterOptions,
  ) {
    const { cell, sites, reach, stocks } = options
    this.side = Math.ceil((reach * 2) / cell) + 1
    this.piles = stocks.map((s) => new Pile(s.mesh, s.shade))
    const cells = this.side * this.side
    const total = cells * sites
    this.cellX = new Int32Array(cells).fill(EMPTY)
    this.cellZ = new Int32Array(cells).fill(EMPTY)
    this.queue = new Int32Array(cells * 2)
    const half = (this.side - 1) / 2
    const ring = Array.from({ length: cells }, (_, i) => [(i % this.side) - Math.floor(half), Math.floor(i / this.side) - Math.floor(half)] as const)
    ring.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]))
    this.order = Int16Array.from(ring.flat())
    const floats = (): Float32Array => new Float32Array(total)
    this.px = floats()
    this.py = floats()
    this.pz = floats()
    this.cos = floats()
    this.sin = floats()
    this.tall = floats()
    this.leanX = floats()
    this.leanZ = floats()
    this.slopeX = floats()
    this.slopeZ = floats()
    this.tint = new Float32Array(total * 3)
    this.soil = floats()
    this.low = floats()
    this.high = floats()
    this.damp = floats()
    this.bloom = floats()
    this.reach = floats()
    this.bow = floats()
    this.rank = floats()
    this.pace = floats()
    this.split = floats()
    this.trunk = floats()
    this.top = floats()
    this.duck = floats()
    this.near = new Int8Array(total).fill(-1)
    this.far = new Int8Array(total).fill(-1)
    this.goal = new Uint8Array(total)
    this.phase = floats()
    this.rim = floats()
    this.pile = new Int8Array(total).fill(-1)
    this.slot = new Int32Array(total).fill(-1)
    this.busy = new Uint8Array(total)
    this.moving = new Int32Array(total)
    this.solids = Array.from({ length: total }, () => undefined)
  }

  /** Share of the sites that may be used, 0..1. Whatever blocks the way stands all the same. */
  setDensity(share: number): void {
    this.density = share
    for (let c = 0; c < this.cellX.length; c++) this.ask(c)
  }

  /** Looks again at the ground after something was built or removed there. */
  refresh(x: number, z: number, radius: number): void {
    for (let c = 0; c < this.cellX.length; c++) {
      const cx = this.cellX[c] as number
      const cz = this.cellZ[c] as number
      if (cx !== EMPTY && this.gap(cx, cz, x, z) <= radius) this.fill(c, cx, cz)
    }
    for (const p of this.piles) p.flush()
  }

  /**
   * `boom` is the distance over ground from the viewer to whoever must stay in sight; 0 looks through their own eyes.
   * `until` is the moment, on the clock of the page, after which new ground has to wait.
   */
  update(x: number, z: number, dt: number, boom = BOOM, until = performance.now() + BITE): void {
    const { cell } = this.options
    const jump = Math.hypot(x - this.viewX, z - this.viewZ)
    const clearance = Math.max(EYES, boom / BOOM)
    const zoomed = Math.abs(clearance - this.clearance) > 0.04
    if (zoomed) this.clearance = clearance
    this.viewX = x
    this.viewZ = z
    const mx = Math.floor(x / cell)
    const mz = Math.floor(z / cell)
    if (mx !== this.middleX || mz !== this.middleZ) this.recentre(mx, mz)
    // After a jump the whole picture is new, so all of it is settled at once.
    const jumped = !(jump < cell)
    while (this.taken < this.queued) {
      const cx = this.queue[this.taken * 2] as number
      const cz = this.queue[this.taken * 2 + 1] as number
      if (!jumped && performance.now() > until && !(this.firm && this.gap(cx, cz, x, z) < NIGH)) break
      this.taken++
      this.fill(this.home(cx, cz), cx, cz)
    }
    const cells = this.cellX.length
    for (this.due = Math.min(cells, this.due + (cells * dt) / ROUND); this.due >= 1; this.due--) {
      this.ask(this.cursor)
      this.cursor = (this.cursor + 1) % cells
    }
    if (this.movingCount > 0) this.grow(dt)
    if (zoomed || !(Math.hypot(x - this.seenX, z - this.seenZ) < STRIDE)) {
      this.seenX = x
      this.seenZ = z
      for (let s = 0; s < this.goal.length; s++) if ((this.phase[s] as number) > 0) this.view(s, false)
    }
    for (const p of this.piles) p.flush()
  }

  dispose(): void {
    for (const undo of this.solids) undo?.()
    for (const p of this.piles) {
      p.mesh.geometry.dispose()
      p.mesh.dispose()
    }
  }

  /** Metres between a point and the nearest ground of a cell. */
  private gap(cx: number, cz: number, x: number, z: number): number {
    const { cell } = this.options
    const dx = Math.max(0, Math.abs((cx + 0.5) * cell - x) - cell / 2)
    const dz = Math.max(0, Math.abs((cz + 0.5) * cell - z) - cell / 2)
    return Math.hypot(dx, dz)
  }

  private home(cx: number, cz: number): number {
    const n = this.side
    return (((cz % n) + n) % n) * n + (((cx % n) + n) % n)
  }

  /** Lists the cells that came into the window, nearest first. */
  private recentre(mx: number, mz: number): void {
    this.middleX = mx
    this.middleZ = mz
    this.queued = 0
    this.taken = 0
    const { order, queue } = this
    for (let i = 0; i < order.length; i += 2) {
      const cx = mx + (order[i] as number)
      const cz = mz + (order[i + 1] as number)
      const c = this.home(cx, cz)
      if (this.cellX[c] === cx && this.cellZ[c] === cz) continue
      queue[this.queued * 2] = cx
      queue[this.queued * 2 + 1] = cz
      this.queued++
    }
  }

  private readonly roll = (n: number): number => cell2(this.rollX, this.rollZ, this.options.seed + n * 7919)

  private readonly probe = (s: Solid): void => {
    const dx = this.probeX - s.x
    const dz = this.probeZ - s.z
    if (s.radius !== undefined) {
      const r = s.radius + this.probeRoom
      if (dx * dx + dz * dz < r * r) this.blocked = true
    } else if (s.half) {
      const c = Math.cos(s.yaw ?? 0)
      const t = Math.sin(s.yaw ?? 0)
      if (Math.abs(dx * c - dz * t) < s.half[0] + this.probeRoom && Math.abs(dx * t + dz * c) < s.half[1] + this.probeRoom) this.blocked = true
    }
  }

  private trackAt(x: number, z: number): number {
    const { land, track } = this.world.baked
    const i = Math.round((x - land.origin) / land.cell)
    const j = Math.round((z - land.origin) / land.cell)
    if (i < 0 || j < 0 || i >= land.size || j >= land.size) return 0
    return track[j * land.size + i] as number
  }

  private isFree(x: number, z: number, room: number): boolean {
    const { avoid, track } = this.options
    if (this.trackAt(x, z) > track || avoid(x, z)) return false
    this.blocked = false
    this.probeX = x
    this.probeZ = z
    this.probeRoom = room
    this.world.solids.near(x, z, this.probe)
    if (room < 0.8) return !this.blocked
    // Solids are indexed by squares of ground: something close by may be listed only in the next one.
    for (let k = 0; k < 4 && !this.blocked; k++) {
      const ex = x + (k === 0 ? room : k === 1 ? -room : 0)
      const ez = z + (k === 2 ? room : k === 3 ? -room : 0)
      if (this.trackAt(ex, ez) > track * 2 || avoid(ex, ez)) return false
      this.world.solids.near(ex, ez, this.probe)
    }
    return !this.blocked
  }

  /** Settles a cell: decides once and for all what each of its sites holds. */
  private fill(c: number, cx: number, cz: number): void {
    const { cell, sites, steep, gather, hug, rule } = this.options
    const { stand, world } = this
    this.cellX[c] = cx
    this.cellZ[c] = cz
    const columns = Math.ceil(Math.sqrt(sites))
    const rows = Math.ceil(sites / columns)
    const wide = Math.ceil(columns / 2)
    const deep = Math.ceil(rows / 2)
    for (let i = 0; i < sites; i++) {
      const s = c * sites + i
      this.clear(s)
      const column = i % columns
      const row = Math.floor(i / columns)
      const right = column < wide ? 0 : 1
      const below = row < deep ? 0 : 1
      stand.index = i
      stand.group = right + below * 2
      stand.kin = (row - below * deep) * wide + column - right * wide
      // Plants stand in company, as a draughtsman groups them: the four quarters of a cell each
      // have a middle to which their sites are drawn. One in six strays.
      this.rollX = cx * 64 + 60 + stand.group
      this.rollZ = cz
      const middleX = (right + 0.3 + 0.4 * this.roll(1)) / 2
      const middleZ = (below + 0.3 + 0.4 * this.roll(2)) / 2
      this.rollX = cx * 64 + i
      const pull = this.roll(20) < 0.16 ? 0 : gather
      // Jittered grid: never two in one spot, never in rows.
      const u = (column + 0.08 + 0.84 * this.roll(1)) / columns
      const v = (row + 0.08 + 0.84 * this.roll(2)) / rows
      const x = (cx + u + (middleX - u) * pull) * cell
      const z = (cz + v + (middleZ - v) * pull) * cell
      const slopeX = (world.heightAt(x + 1.5, z) - world.heightAt(x - 1.5, z)) / 3
      const slopeZ = (world.heightAt(x, z + 1.5) - world.heightAt(x, z - 1.5)) / 3
      const slope = Math.hypot(slopeX, slopeZ)
      if (slope > steep) continue
      stand.x = x
      stand.z = z
      stand.slope = slope
      stand.soil = turf(x, z)
      stand.near = -1
      stand.far = -1
      stand.lean = 0
      stand.sink = 0
      stand.damp = 0
      stand.bloom = 0
      stand.bow = 0
      stand.trunk = 0
      stand.top = 12
      stand.duck = 0
      stand.split = Number.POSITIVE_INFINITY
      rule(stand, this.roll)
      if (stand.near < 0 || !this.isFree(x, z, stand.room)) continue
      const yaw = this.roll(3) * Math.PI * 2
      const way = this.roll(4) * Math.PI * 2
      this.px[s] = x
      this.py[s] = world.heightAt(x, z) - stand.sink
      this.pz[s] = z
      this.cos[s] = Math.cos(yaw) * stand.wide
      this.sin[s] = Math.sin(yaw) * stand.wide
      this.tall[s] = stand.tall
      this.leanX[s] = Math.sin(way) * stand.lean
      this.leanZ[s] = Math.cos(way) * stand.lean
      this.slopeX[s] = hug ? slopeX : 0
      this.slopeZ[s] = hug ? slopeZ : 0
      this.tint[s * 3] = stand.tint.r
      this.tint[s * 3 + 1] = stand.tint.g
      this.tint[s * 3 + 2] = stand.tint.b
      this.soil[s] = stand.soil
      this.low[s] = stand.low
      this.high[s] = stand.high
      this.damp[s] = stand.damp
      this.bloom[s] = stand.bloom
      this.reach[s] = stand.reach
      this.bow[s] = stand.bow
      this.rank[s] = this.roll(5)
      this.pace[s] = 1 / stand.pace
      this.split[s] = stand.split
      this.trunk[s] = stand.trunk
      if (stand.trunk > 0) this.firm = true
      this.top[s] = stand.top
      this.duck[s] = stand.duck
      this.near[s] = stand.near
      this.far[s] = stand.far < 0 ? stand.near : stand.far
      const lives = this.lives(s)
      this.goal[s] = lives ? 1 : 0
      this.phase[s] = lives ? 1 : 0
      if (lives) this.view(s, true)
    }
  }

  private clear(s: number): void {
    this.release(s)
    this.near[s] = -1
    this.goal[s] = 0
    this.phase[s] = 0
    this.solids[s]?.()
    this.solids[s] = undefined
  }

  private lives(s: number): boolean {
    const { life, plenty } = this.world
    if ((this.trunk[s] as number) === 0 && (this.rank[s] as number) >= this.density * plenty) return false
    const x = this.px[s] as number
    const z = this.pz[s] as number
    const grass = life.at(x, z, GRASS)
    const level = grass > 0.004 ? grass + (this.soil[s] as number) : 0
    if (level < (this.low[s] as number) || level >= (this.high[s] as number)) return false
    const damp = this.damp[s] as number
    if (damp > 0 && life.at(x, z, DAMP) < damp) return false
    const bloom = this.bloom[s] as number
    return bloom === 0 || life.at(x, z, BLOOM) >= bloom
  }

  /** Asks one cell how alive it is now and sets off whatever has to grow or give way. */
  private ask(c: number): void {
    if (this.cellX[c] === EMPTY) return
    const { sites } = this.options
    for (let s = c * sites, end = s + sites; s < end; s++) {
      if ((this.near[s] as number) < 0) continue
      const goal = this.lives(s) ? 1 : 0
      if (goal === this.goal[s]) continue
      this.goal[s] = goal
      if (this.busy[s]) continue
      this.busy[s] = 1
      this.moving[this.movingCount++] = s
    }
  }

  private grow(dt: number): void {
    const { moving } = this
    let kept = 0
    for (let k = 0; k < this.movingCount; k++) {
      const s = moving[k] as number
      const goal = this.goal[s] as number
      const step = dt * (this.pace[s] as number)
      const phase = clamp((this.phase[s] as number) + (goal ? step : -step * 1.6), 0, 1)
      this.phase[s] = phase
      if (phase > 0) this.view(s, true)
      else this.release(s)
      if (phase === goal) this.busy[s] = 0
      else moving[kept++] = s
    }
    this.movingCount = kept
  }

  /** Chooses the version a site shows at its distance and draws it anew when it changed. */
  private view(s: number, changed: boolean): void {
    const dx = (this.px[s] as number) - this.viewX
    const dz = (this.pz[s] as number) - this.viewZ
    const d = Math.sqrt(dx * dx + dz * dz)
    const reach = this.reach[s] as number
    const duck = (this.duck[s] as number) * this.clearance
    if ((this.trunk[s] as number) > 0) this.guard(s, d < FIRM && d >= duck * 0.7)
    const ducks = d < duck
    const rim = ducks ? smoothstep(duck * 0.5, duck, d) : fade(d / reach, this.bow[s] as number)
    if (rim <= 0.01) {
      this.release(s)
      return
    }
    const split = this.split[s] as number
    const now = this.pile[s] as number
    const far = this.far[s] as number
    const wanted = d > (now === far ? split * 0.94 : split) ? far : (this.near[s] as number)
    if (wanted !== now) {
      this.release(s)
      if (!this.take(s, wanted)) return
      changed = true
    }
    if (Math.abs(rim - (this.rim[s] as number)) > 0.004 || (rim === 1 && this.rim[s] !== 1)) changed = true
    this.rim[s] = rim
    const pile = this.piles[wanted] as Pile
    if (pile.shade > 0) {
      const slot = this.slot[s] as number
      const inShade = slot < pile.shaded
      if (d < pile.shade * (inShade ? 1.05 : 1)) {
        if (!inShade) this.swap(pile, slot, pile.shaded++)
      } else if (inShade) this.swap(pile, slot, --pile.shaded)
    }
    if (changed) this.write(s, pile, ducks)
  }

  /** Trunks near the viewer block the way as soon as they are full-grown; what has ducked does not. */
  private guard(s: number, close: boolean): void {
    const standing = close && this.phase[s] === 1
    if (standing === (this.solids[s] !== undefined)) return
    if (standing) {
      const y = this.py[s] as number
      this.solids[s] = this.world.block({ x: this.px[s] as number, z: this.pz[s] as number, radius: this.trunk[s] as number, bottom: y - 3, top: y + (this.top[s] as number) })
    } else {
      this.solids[s]?.()
      this.solids[s] = undefined
    }
  }

  private write(s: number, pile: Pile, ducks: boolean): void {
    const slot = this.slot[s] as number
    const m = pile.matrix
    const o = slot * 16
    const phase = this.phase[s] as number
    const rim = this.rim[s] as number
    // Close by a plant ducks by shrinking. Far off it goes down into the ground: shrunk to a speck it would be all outline, a blot of ink.
    const size = ducks ? rim : 0.7 + 0.3 * rim
    const sunk = ducks ? 0 : (1 - rim) * 1.15 * pile.height
    // Height leads, breadth follows: a shoot that opens. It starts broad enough to show its colour.
    const up = size * (phase < 1 ? spring(phase) : 1)
    const tall = up * (this.tall[s] as number)
    const out = size * (phase < 1 ? Math.min(1, phase * 8) * (0.3 + 0.7 * spring(clamp(phase * 1.35 - 0.35, 0, 1))) : 1)
    const c = (this.cos[s] as number) * out
    const n = (this.sin[s] as number) * out
    const slopeX = this.slopeX[s] as number
    const slopeZ = this.slopeZ[s] as number
    m[o] = c
    m[o + 1] = slopeX * c - slopeZ * n
    m[o + 2] = -n
    m[o + 3] = 0
    m[o + 4] = (this.leanX[s] as number) * up
    m[o + 5] = tall
    m[o + 6] = (this.leanZ[s] as number) * up
    m[o + 7] = 0
    m[o + 8] = n
    m[o + 9] = slopeX * n + slopeZ * c
    m[o + 10] = c
    m[o + 11] = 0
    m[o + 12] = this.px[s] as number
    m[o + 13] = (this.py[s] as number) - sunk * tall
    m[o + 14] = this.pz[s] as number
    m[o + 15] = 1
    pile.touch(slot)
  }

  private take(s: number, index: number): boolean {
    const pile = this.piles[index] as Pile
    if (pile.full) return false
    const slot = pile.count++
    pile.owner[slot] = s
    this.pile[s] = index
    this.slot[s] = slot
    for (let k = 0; k < 3; k++) pile.color[slot * 3 + k] = this.tint[s * 3 + k] as number
    pile.touchColor(slot)
    return true
  }

  private release(s: number): void {
    const index = this.pile[s] as number
    if (index < 0) return
    const pile = this.piles[index] as Pile
    let slot = this.slot[s] as number
    if (slot < pile.shaded) {
      this.swap(pile, slot, --pile.shaded)
      slot = pile.shaded
    }
    this.swap(pile, slot, --pile.count)
    this.pile[s] = -1
    this.slot[s] = -1
  }

  /** Exchanges two copies inside a mesh. */
  private swap(pile: Pile, a: number, b: number): void {
    if (a === b) return
    const { matrix, color, owner } = pile
    for (let k = 0; k < 16; k++) {
      const v = matrix[a * 16 + k] as number
      matrix[a * 16 + k] = matrix[b * 16 + k] as number
      matrix[b * 16 + k] = v
    }
    for (let k = 0; k < 3; k++) {
      const v = color[a * 3 + k] as number
      color[a * 3 + k] = color[b * 3 + k] as number
      color[b * 3 + k] = v
    }
    const sa = owner[a] as number
    const sb = owner[b] as number
    owner[a] = sb
    owner[b] = sa
    this.slot[sa] = b
    this.slot[sb] = a
    pile.touch(a)
    pile.touch(b)
    pile.touchColor(a)
    pile.touchColor(b)
  }
}
