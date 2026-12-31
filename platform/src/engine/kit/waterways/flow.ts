import * as THREE from 'three'
import type { Water } from '@/engine/audio'
import type { LocalSolid, Prop } from '@/engine/kit/prop'
import { clamp, smoothstep } from '@/world/noise'
import { Finder } from './finder'
import { FEET, SINK, waterMaterial, type Ground, type WaterUniforms } from './material'
import type { Skin } from './skin'
import { NEVER, Spread } from './spread'
import { Spray, type Break } from './spray'

/** A place in a flow, in the coordinates in which its points were given. */
export interface Spot {
  x: number
  z: number
  /** Only needed where one way crosses above another. */
  y?: number
  /** How far round the point, metres; without it from bank to bank. */
  radius?: number
}

/** Where water falls. */
export interface Fall {
  /** Corner at its foot, in the middle. */
  corner: number
  /** Level direction in which it comes down. */
  way: readonly [number, number]
  width: number
  height: number
}

/** An edge of water that is running on, in the world. The same few objects are used again and again: read them, do not keep them. */
export interface Edge {
  readonly at: THREE.Vector3
  /** Level direction in which it runs. */
  readonly way: THREE.Vector3
  /** From bank to bank, metres. */
  width: number
}

/** What a flow is made of. */
export interface FlowParts {
  skin: Skin
  ground: Ground
  falls: readonly Fall[]
  /** Middle lines of its ways. */
  courses: ReadonlyArray<ReadonlyArray<readonly [number, number]>>
  /** Corners that stay full when no more water comes. */
  keeps?: (corner: number) => boolean
  /** Banks and whatever else stands around it. */
  banks?: THREE.Object3D | null
  solids?: LocalSolid[]
  speed: number
  hover?: number
}

/** How much slower water drains away than it comes. */
const TAIL = 1.5
/** The share of its own length for which water runs on that no longer gets any more, and the limits of that in metres. */
const RUN_OUT = 0.4
const RUN_OUT_LEAST = 2
const RUN_OUT_MOST = 24
/** Share of its reach at which water that runs out has come to a stand. */
const SPENT = 0.97
/** How fast the water gets going and how gently it comes to rest, metres per second squared and one over seconds. */
const HASTE = 7
const EASE = 2.4
/** Seconds after which the nearest water is looked for again. */
const LISTEN = 0.25
/** Room that somebody's legs take up in the water, metres. */
const FOOT = 0.3

/** One front with everything that follows it: when it comes to every corner, and when it has gone again. */
class Wave {
  readonly comes: Float32Array
  readonly goes: Float32Array
  /** Whether it has a front or an end that still moves. */
  alive = false

  constructor(count: number) {
    this.comes = new Float32Array(count).fill(NEVER)
    this.goes = new Float32Array(count).fill(NEVER)
  }

  clear(): void {
    this.comes.fill(NEVER)
    this.goes.fill(NEVER)
    this.alive = false
  }
}


/**
 * Water that runs along over a bed. Its picture depends on a single number, the metres it has run since it was
 * first let in; everything else is worked out when something changes: a gate, a gush, an end.
 */
export class Flow implements Prop {
  readonly object = new THREE.Group()
  readonly solids: LocalSolid[]
  /** Metres per second over a level bed. */
  speed: number
  /** How much water comes, 0..1: a thread in the middle of the bed, a stream, the bed full to its banks. It changes gently. */
  fullness = 1
  /**
   * World positions of those who may stand in the water; it parts around their feet. The first one is whoever looks
   * and listens. Put the living vectors in once, they are read in every frame.
   */
  readonly company: THREE.Vector3[] = []
  /** Middle lines of its ways, for whatever shall grow along them. */
  readonly courses: ReadonlyArray<ReadonlyArray<readonly [number, number]>>
  /** The nearest edge, the nearest running water and the nearest fall, to be given to `ctx.sound.waters`. */
  readonly sounds: readonly Water[]

  private clock = 0
  /** Reading of the clock after which nothing moves any more. */
  private end = 0
  private pace = 0
  /** The older one and the newer one; a third takes the place of the first two. */
  private readonly waves: [Wave, Wave]
  private readonly inlets = new Set<readonly number[]>()
  private readonly gates = new Set<readonly number[]>()
  private readonly shut: Uint8Array
  private readonly mask: Uint8Array
  private readonly fed: Uint8Array
  private readonly plan: Float32Array
  private readonly draft: Float32Array
  private readonly keep: Uint8Array
  private readonly watches = new Set<{ readonly a: number; readonly b: number; readonly c: number; readonly wa: number; readonly wb: number; readonly wc: number; readonly then: () => void }>()
  private leader: THREE.Vector3 | null = null
  private distanceKept = 0
  /** As far as the leader lets it run. */
  private leash = 0

  private readonly spread: Spread
  private readonly finder: Finder
  private readonly skin: Skin
  private readonly falls: ReadonlyArray<Break & { readonly corner: number; readonly height: number }>
  private readonly wetFalls: Break[] = []
  private readonly breaks: Break[] = []
  private readonly pool: Break[] = []
  private readonly worldEdges: Edge[] = []
  private readonly worldPool: Edge[] = []
  private stale = true

  private readonly mesh: THREE.Mesh
  private readonly uniforms: WaterUniforms
  private readonly tide: THREE.BufferAttribute
  private readonly damp: THREE.BufferAttribute
  private readonly way: THREE.BufferAttribute
  /** The way over the bed as the lines drawn on the water count it. */
  private readonly drawing: Spread
  private readonly spray = new Spray()
  private readonly inverse = new THREE.Matrix4()
  private readonly eye = new THREE.Vector3(0, 0, 1e4)
  private readonly look = new THREE.Vector3()
  private readonly spot = new THREE.Vector3()
  private readonly last = new Float32Array(FEET * 2)
  private readonly splash = new Float32Array(FEET)
  private readonly deep: Float32Array
  private readonly most: Float32Array
  private readonly swell: Float32Array
  /** Metres of edge for which a corner of a lane speaks. */
  private readonly across: Float32Array
  private readonly nearest = { at: new THREE.Vector3() }
  private readonly voices: { readonly edge: Voice; readonly stream: Voice; readonly fall: Voice }
  private listened = LISTEN

  constructor({ skin, ground, falls, courses, keeps, banks, solids = [], speed, hover = 0 }: FlowParts) {
    const n = skin.count
    this.speed = speed
    this.solids = solids
    this.courses = courses
    this.skin = skin
    const bed = skin.bed()
    this.spread = new Spread(bed)
    this.finder = new Finder(bed)
    this.waves = [new Wave(n), new Wave(n)]
    this.shut = new Uint8Array(n)
    this.mask = new Uint8Array(n)
    this.fed = new Uint8Array(n)
    this.plan = new Float32Array(n)
    this.draft = new Float32Array(n)
    this.keep = Uint8Array.from({ length: n }, (_, i) => (keeps?.(i) ? 1 : 0))
    this.deep = Float32Array.from({ length: n }, (_, i) => skin.at(i).deep)
    this.most = Float32Array.from({ length: n }, (_, i) => skin.at(i).most)
    this.swell = Float32Array.from({ length: n }, (_, i) => skin.at(i).swell)
    this.across = new Float32Array(n)
    for (const { corners, width } of skin.lanes) for (const v of corners) this.across[v] = Math.max(width, this.across[v] as number)
    this.falls = falls.map(({ corner, way, width, height }) => {
      const { x, y, z } = skin.at(corner)
      return { corner, width, height, at: new THREE.Vector3(x, y + Math.max(0, this.deep[corner] as number), z), way: new THREE.Vector3(way[0], 0, way[1]) }
    })

    this.drawing = new Spread(skin.bed(true))
    const geometry = skin.geometry(this.measure())
    this.way = geometry.getAttribute('way') as THREE.BufferAttribute
    this.tide = new THREE.BufferAttribute(new Float32Array(n * 4).fill(NEVER), 4).setUsage(THREE.DynamicDrawUsage)
    this.damp = new THREE.BufferAttribute(new Uint8Array(n), 1, true).setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute('tide', this.tide)
    geometry.setAttribute('damp', this.damp)
    ;(geometry.boundingSphere as THREE.Sphere).radius += 1.5
    const { material, uniforms } = waterMaterial(ground, hover)
    this.uniforms = uniforms
    this.mesh = new THREE.Mesh(geometry, material)
    this.mesh.name = 'waterway'
    this.mesh.receiveShadow = true
    this.mesh.userData['noShadow'] = true
    this.mesh.onBeforeRender = (_renderer, _scene, camera) => {
      if (this.company.length === 0) this.look.setFromMatrixPosition(camera.matrixWorld)
    }
    this.object.add(this.mesh, this.spray.mesh)
    if (banks) this.object.add(banks)
    this.voices = { edge: new Voice('stream'), stream: new Voice('stream'), fall: new Voice('fall') }
    this.sounds = falls.length > 0 ? [this.voices.edge, this.voices.stream, this.voices.fall] : [this.voices.edge, this.voices.stream]
    this.object.name = 'flow'
  }

  /** Lets water in at a point. Returns what stops it again; what has run in by then runs out. */
  open(at: Spot): () => void {
    const seeds = this.corners(at)
    this.inlets.add(seeds)
    this.begin(seeds)
    return () => {
      if (this.inlets.delete(seeds)) this.drain(seeds)
    }
  }

  /** Lets in only as much as gets about so many metres far: it runs ever slower, stops and sinks away. */
  gush(at: Spot, metres: number): void {
    const seeds = this.corners(at)
    this.turn()
    const { clock } = this
    const { comes, goes } = this.waves[1]
    this.spread.solve(comes, clock, seeds, this.shut)
    this.point(seeds)
    const stay = SINK + metres * 0.35
    for (let v = 0; v < comes.length; v++) {
      const share = ((comes[v] as number) - clock) / metres
      comes[v] = share < SPENT ? clock - metres * Math.log(1 - share) : NEVER
      goes[v] = share < SPENT ? (comes[v] as number) + stay : NEVER
    }
    this.changed()
  }

  /** Holds the water up at a point, from bank to bank. What stands beyond runs out. Returns what lets it on again. */
  stop(at: Spot): () => void {
    const gate = this.corners(at)
    this.gates.add(gate)
    this.bar()
    this.drain(gate)
    return () => {
      if (!this.gates.delete(gate)) return
      this.bar()
      this.begin(gate.filter((v) => this.wets(v)))
    }
  }

  /**
   * From now on the edge stays so many metres of its way behind somebody, however fast they walk, and never turns back;
   * 0 and less lets it come up to their feet. With null it runs free again. May be asked anew in every frame.
   */
  follow(who: THREE.Vector3 | null, metres = 6): void {
    if (!this.leader) this.leash = this.clock
    this.leader = who
    this.distanceKept = metres
  }

  /** Everything that is on its way has arrived: how it all looks when nobody has to wait. */
  settle(): void {
    this.clock = Math.max(this.clock, this.end)
    this.pace = 0
    this.uniforms.uStir.value = 0
    this.uniforms.uFull.value = this.fullness
    this.uniforms.uClock.value = this.clock
    this.stale = true
  }

  /** No water anywhere, no inlet open, as on the first day. Gates stay as they are. */
  dry(): void {
    this.inlets.clear()
    for (const wave of this.waves) wave.clear()
    ;(this.damp.array as Uint8Array).fill(0)
    this.damp.needsUpdate = true
    this.clock = 0
    this.changed()
    this.settle()
  }

  /** Calls `then` once, as soon as the water is at a point; at once in the next frame if it is there already. Returns what calls it off. */
  when(at: Spot, then: () => void): () => void {
    if (!this.finder.find(at.x, at.z, at.y)) {
      const corner = this.finder.corner(at.x, at.z, at.radius ?? 3, at.y)
      if (corner === null) throw new Error(`No water comes near ${at.x}, ${at.z}`)
      Object.assign(this.finder, { a: corner, b: corner, c: corner, wa: 1, wb: 0, wc: 0 })
    }
    const { a, b, c, wa, wb, wc } = this.finder
    const watch = { a, b, c, wa, wb, wc, then }
    this.watches.add(watch)
    return () => this.watches.delete(watch)
  }

  /** Whether there is water at a point. */
  wet(x: number, z: number, y?: number): boolean {
    return this.depth(x, z, y) > 0.004
  }

  /** Metres of water at a point; 0 where it is dry and beside the bed. */
  depth(x: number, z: number, y?: number): number {
    if (!this.finder.find(x, z, y)) return 0
    const { a, b, c, wa, wb, wc } = this.finder
    let level = 0
    for (const { comes, goes } of this.waves) {
      const behind = (this.clock - mean(comes, a, b, c, wa, wb, wc)) / mean(this.swell, a, b, c, wa, wb, wc)
      const left = mean(goes, a, b, c, wa, wb, wc) - this.clock
      if (behind > 0 && left > 0) level = Math.max(level, Math.min(1, behind) * (2 - Math.min(1, behind)) * smoothstep(0, SINK, left))
    }
    if (level === 0) return 0
    return Math.max(0, mean(this.deep, a, b, c, wa, wb, wc) - (1 - level * this.uniforms.uFull.value) * mean(this.most, a, b, c, wa, wb, wc))
  }

  /** Height of the water at a point, or of the dry bed; null beside it. For whatever floats, y as in the points of the flow. */
  surface(x: number, z: number, y?: number): number | null {
    if (!this.finder.find(x, z, y)) return null
    const { a, b, c, wa, wb, wc } = this.finder
    const { at } = this.spread.bed
    return wa * (at[a * 3 + 1] as number) + wb * (at[b * 3 + 1] as number) + wc * (at[c * 3 + 1] as number) + this.depth(x, z, y)
  }

  /** Metres the water still has to run to a point: 0 when it is there, `Infinity` when it does not come. */
  distance(x: number, z: number, y?: number): number {
    if (!this.finder.find(x, z, y)) return Infinity
    const { a, b, c, wa, wb, wc } = this.finder
    const comes = this.arrival(a, b, c, wa, wb, wc)
    return comes >= NEVER / 2 ? Infinity : Math.max(0, comes - this.clock)
  }

  /** How much of all it is ever going to reach it has reached, 0..1. */
  get reached(): number {
    let all = 0
    let wet = 0
    const [older, newer] = this.waves
    for (let v = 0; v < newer.comes.length; v++) {
      const comes = Math.min(newer.comes[v] as number, older.comes[v] as number)
      if (comes >= NEVER) continue
      all++
      if (comes <= this.clock) wet++
    }
    return all > 0 ? wet / all : 0
  }

  /** True while no edge moves. */
  get calm(): boolean {
    return this.clock >= this.end
  }

  /** The edges that are running right now, in the world, for dust and for whatever follows them. */
  get edges(): readonly Edge[] {
    if (!this.stale) return this.worldEdges
    this.stale = false
    this.scan()
    this.object.updateWorldMatrix(true, false)
    this.worldEdges.length = 0
    for (const { at, way, width } of this.breaks) {
      const edge = (this.worldPool[this.worldEdges.length] ??= { at: new THREE.Vector3(), way: new THREE.Vector3(), width })
      edge.at.copy(at).applyMatrix4(this.object.matrixWorld)
      edge.way.copy(way).transformDirection(this.object.matrixWorld)
      edge.width = width
      this.worldEdges.push(edge)
    }
    return this.worldEdges
  }

  update(dt: number, time: number): void {
    const { uniforms, company, object } = this
    object.updateWorldMatrix(true, false)
    this.inverse.copy(object.matrixWorld).invert()
    this.run(dt)
    const full = uniforms.uFull
    full.value += clamp(this.fullness - full.value, -0.5 * dt, 0.5 * dt)
    this.stale = true
    for (const watch of this.watches) {
      if (this.arrival(watch.a, watch.b, watch.c, watch.wa, watch.wb, watch.wc) > this.clock) continue
      this.watches.delete(watch)
      watch.then()
    }
    this.eye.copy(company[0] ?? this.look).applyMatrix4(this.inverse)
    this.feet(dt)
    this.scan()
    this.wetFalls.length = 0
    if (full.value > 0.2) for (const fall of this.falls) if (this.wets(fall.corner)) this.wetFalls.push(fall)
    this.spray.update(dt, time, this.clock, uniforms.uStir.value * smoothstep(0.1, 0.5, full.value), this.pace, this.breaks, this.wetFalls, this.eye)
    this.listen(dt)
  }

  private run(dt: number): void {
    const { uniforms } = this
    let until = this.end
    if (this.leader) {
      const { x, y, z } = this.spot.copy(this.leader).applyMatrix4(this.inverse)
      if (this.finder.find(x, z, y)) {
        const { a, b, c, wa, wb, wc } = this.finder
        const comes = this.arrival(a, b, c, wa, wb, wc)
        if (comes < NEVER) this.leash = comes - this.distanceKept
      }
      until = Math.min(until, this.leash)
    }
    const left = Math.max(0, until - this.clock)
    this.pace = Math.min(this.pace + HASTE * dt, this.speed, left * EASE + (left > 0 ? 0.05 : 0))
    this.clock = Math.min(this.clock + this.pace * dt, Math.max(this.clock, until))
    uniforms.uClock.value = this.clock
    const stir = this.waves[0].alive || this.waves[1].alive ? 0.25 + 0.75 * Math.min(1, (this.pace / Math.max(0.1, this.speed)) * 1.5) : 0
    uniforms.uStir.value += (stir - uniforms.uStir.value) * Math.min(1, dt * 2.5)
    if (this.calm) for (const wave of this.waves) wave.alive = false
  }

  /** Tells the picture where people stand, and how much they splash. */
  private feet(dt: number): void {
    const { uniforms, company, last, splash } = this
    let count = 0
    for (let i = 0; i < Math.min(FEET, company.length); i++) {
      const who = company[i] as THREE.Vector3
      const pace = Math.hypot(who.x - (last[i * 2] as number), who.z - (last[i * 2 + 1] as number)) / Math.max(dt, 1e-3)
      last[i * 2] = who.x
      last[i * 2 + 1] = who.z
      splash[i] = (splash[i] as number) + (clamp(pace / 4, 0, 1) - (splash[i] as number)) * Math.min(1, dt * 6)
      const { x, y, z } = this.spot.copy(who).applyMatrix4(this.inverse)
      const top = this.surface(x, z, y)
      if (top === null || y > top + 0.25 || !this.wet(x, z, y)) continue
      ;(uniforms.uFeet.value[count++] as THREE.Vector4).set(who.x, who.z, FOOT, splash[i] as number)
    }
    uniforms.uFeetCount.value = count
  }

  /** Looks for the edges along the lanes. */
  private scan(): void {
    const { breaks, clock } = this
    breaks.length = 0
    const { at } = this.spread.bed
    for (const { alive, comes, goes } of this.waves) {
      if (!alive) continue
      for (const { corners } of this.skin.lanes) {
        for (let i = 1; i < corners.length; i++) {
          const p = corners[i - 1] as number
          const q = corners[i] as number
          const wet = (comes[p] as number) <= clock
          if (wet === (comes[q] as number) <= clock) continue
          const from = wet ? p : q
          const to = wet ? q : p
          if ((goes[from] as number) <= clock || (comes[to] as number) >= NEVER) continue
          const t = (clock - (comes[from] as number)) / ((comes[to] as number) - (comes[from] as number))
          const one = (this.pool[breaks.length] ??= { at: new THREE.Vector3(), way: new THREE.Vector3(), width: 0 })
          const x = (at[to * 3] as number) - (at[from * 3] as number)
          const y = (at[to * 3 + 1] as number) - (at[from * 3 + 1] as number)
          const z = (at[to * 3 + 2] as number) - (at[from * 3 + 2] as number)
          one.at.set((at[from * 3] as number) + x * t, (at[from * 3 + 1] as number) + y * t + (this.most[from] as number) * 0.4, (at[from * 3 + 2] as number) + z * t)
          const flat = Math.hypot(x, z)
          if (flat > 0.02) one.way.set(x / flat, 0, z / flat)
          one.width = this.across[from] as number
          breaks.push(one)
        }
      }
    }
  }

  private listen(dt: number): void {
    const { edge, stream, fall } = this.voices
    const full = this.uniforms.uFull.value
    const one = this.closest(this.breaks)
    edge.hear(this.object.matrixWorld, one, one ? clamp(0.25 + one.width / 5, 0, 0.9) * this.uniforms.uStir.value * full : 0, dt)
    this.listened += dt
    if (this.listened < LISTEN) return
    const other = this.closest(this.wetFalls) as (Break & { height: number }) | null
    fall.hear(this.object.matrixWorld, other, other ? clamp(other.height / 4 + other.width / 6, 0.15, 1) * full : 0, this.listened)
    let best = Infinity
    let near = -1
    const { at } = this.spread.bed
    for (const { corners } of this.skin.lanes) {
      for (const v of corners) {
        if (!this.wets(v)) continue
        const d = ((at[v * 3] as number) - this.eye.x) ** 2 + ((at[v * 3 + 1] as number) - this.eye.y) ** 2 + ((at[v * 3 + 2] as number) - this.eye.z) ** 2
        if (d >= best) continue
        best = d
        near = v
      }
    }
    if (near >= 0) this.nearest.at.set(at[near * 3] as number, at[near * 3 + 1] as number, at[near * 3 + 2] as number)
    stream.hear(this.object.matrixWorld, near >= 0 ? this.nearest : null, near >= 0 ? clamp(0.12 + (this.across[near] as number) / 9, 0, 0.8) * full : 0, this.listened)
    this.listened = 0
  }

  /** The corners meant by a spot: everything round it, or the line from bank to bank through it. */
  private corners({ x, z, y, radius }: Spot): readonly number[] {
    const { at } = this.spread.bed
    const away = (v: number): number => Math.hypot((at[v * 3] as number) - x, (at[v * 3 + 2] as number) - z, y === undefined ? 0 : (at[v * 3 + 1] as number) - y)
    if (radius === undefined) {
      let best = 6
      let middle = -1
      for (const { corners } of this.skin.lanes) {
        for (const v of corners) {
          if (away(v) >= best) continue
          best = away(v)
          middle = v
        }
      }
      if (middle >= 0) return this.skin.rows.get(middle) ?? [middle]
    }
    const found: number[] = []
    for (let v = 0; v < this.shut.length; v++) if (away(v) <= (radius ?? 1)) found.push(v)
    if (found.length > 0) return found
    const near = this.finder.corner(x, z, 6, y)
    if (near === null) throw new Error(`No bed near ${x}, ${z}`)
    return [near]
  }

  /** Corners at which water comes in. */
  private sources(): number[] {
    return [...this.inlets].flat()
  }

  private bar(): void {
    this.shut.fill(0)
    for (const gate of this.gates) for (const v of gate) this.shut[v] = 1
  }

  /** Whether a corner is under water. */
  private wets(v: number): boolean {
    const { clock } = this
    for (const { comes, goes } of this.waves) if ((comes[v] as number) <= clock && (goes[v] as number) > clock) return true
    return false
  }

  /** When the water comes to a point inside a triangle; `NEVER` when it does not. */
  private arrival(a: number, b: number, c: number, wa: number, wb: number, wc: number): number {
    let first = NEVER
    const main = wa >= wb && wa >= wc ? a : wb >= wc ? b : c
    for (const { comes, goes } of this.waves) {
      if ((goes[main] as number) <= this.clock) continue
      const whole = (comes[a] as number) < NEVER && (comes[b] as number) < NEVER && (comes[c] as number) < NEVER
      first = Math.min(first, whole ? mean(comes, a, b, c, wa, wb, wc) : (comes[main] as number))
    }
    return first
  }

  /** Water sets out from these corners; what is on its way already goes on. */
  private begin(seeds: readonly number[]): void {
    this.forget()
    const { clock, fed, mask, shut } = this
    if (seeds.length === 0 || !this.ebbs()) {
      this.gather()
      this.lead(seeds)
    } else {
      // A new front runs over what is left of the old water, but not over water that is still being fed.
      this.turn()
      const [older, { comes }] = this.waves
      this.spread.feed(fed, older.comes, clock, this.sources(), shut)
      mask.set(shut)
      for (let v = 0; v < mask.length; v++) if (fed[v] && (older.goes[v] as number) >= NEVER) mask[v] = 1
      for (const v of seeds) mask[v] = shut[v] as number
      this.spread.solve(comes, clock, seeds, mask)
      for (const v of seeds) mask[v] = 0
      for (let v = 0; v < mask.length; v++) if (mask[v] && !shut[v]) comes[v] = NEVER
    }
    this.point(seeds)
    this.changed()
  }

  /** Nothing comes from these corners any more: what they fed runs on a little, thins out and is gone. */
  private drain(from: readonly number[]): void {
    this.forget()
    this.gather()
    this.lead(this.sources())
    const { clock, fed, mask, shut, plan, draft, keep } = this
    const { comes, goes } = this.waves[1]
    for (let v = 0; v < mask.length; v++) mask[v] = fed[v] || shut[v] ? 1 : 0
    for (const v of from) mask[v] = 0
    draft.fill(NEVER)
    this.spread.solve(draft, clock, from, mask)
    let long = -1
    for (let v = 0; v < mask.length; v++) {
      const loose = !fed[v] && (comes[v] as number) <= clock
      mask[v] = loose ? 1 : 0
      if (loose && (draft[v] as number) < NEVER) long = Math.max(long, (draft[v] as number) - clock)
    }
    if (long >= 0) {
      const reach = clamp(long * RUN_OUT, RUN_OUT_LEAST, RUN_OUT_MOST)
      plan.set(comes)
      this.spread.solve(plan, clock, [], shut, mask)
      for (let v = 0; v < mask.length; v++) {
        const dries = clock + SINK + ((draft[v] as number) < NEVER ? ((draft[v] as number) - clock) * TAIL : SINK)
        if (mask[v]) {
          if (!keep[v] && (goes[v] as number) >= NEVER) goes[v] = dries
          continue
        }
        const share = ((plan[v] as number) - clock) / reach
        if ((comes[v] as number) <= clock || share >= SPENT) continue
        const at = clock - reach * Math.log(1 - share)
        if (at >= (comes[v] as number)) continue
        if ((comes[v] as number) >= NEVER) goes[v] = Math.max(at + SINK, dries)
        comes[v] = at
      }
    }
    this.changed()
  }

  /** Finds the way ahead for all water that is still being fed, and for what comes in at `seeds`. */
  private lead(seeds: readonly number[]): void {
    const { clock, fed, plan, shut } = this
    const { comes, goes } = this.waves[1]
    this.spread.feed(fed, comes, clock, this.sources(), shut)
    plan.set(comes)
    this.spread.solve(comes, clock, seeds, shut, fed)
    for (let v = 0; v < comes.length; v++) {
      if ((plan[v] as number) <= clock) continue
      if ((comes[v] as number) < NEVER) goes[v] = NEVER
      // What has got loose before runs out as it would have.
      else if ((goes[v] as number) < NEVER) comes[v] = plan[v] as number
    }
  }

  /** Corners that have fallen dry are as good as new, only darker. */
  private forget(): void {
    const { clock } = this
    const damp = this.damp.array as Uint8Array
    for (const { comes, goes } of this.waves) {
      for (let v = 0; v < comes.length; v++) {
        if ((goes[v] as number) > clock) continue
        comes[v] = goes[v] = NEVER
        damp[v] = 255
      }
    }
    this.damp.needsUpdate = true
  }

  /** Whether any water is still draining away. */
  private ebbs(): boolean {
    return this.waves.some(({ goes }) => goes.some((at) => at < NEVER))
  }

  /** Makes one of both waves, the newer one. */
  private gather(): void {
    const [older, newer] = this.waves
    for (let v = 0; v < newer.comes.length; v++) {
      if ((older.comes[v] as number) >= NEVER) continue
      const alone = (newer.comes[v] as number) >= NEVER
      newer.comes[v] = Math.min(newer.comes[v] as number, older.comes[v] as number)
      newer.goes[v] = alone ? (older.goes[v] as number) : Math.max(newer.goes[v] as number, older.goes[v] as number)
    }
    older.clear()
  }

  /** Makes room for a new wave. */
  private turn(): void {
    this.forget()
    this.gather()
    this.waves.reverse()
  }

  /** Metres along the bed for what is drawn on it, whichever way the water runs. */
  private measure(): Float32Array {
    const along = this.draft.fill(NEVER)
    const seeds: number[] = []
    for (let v = 0; v < along.length; v++) {
      if ((along[v] as number) < NEVER) continue
      seeds.push(v)
      this.drawing.solve(along, -1, seeds, this.shut)
    }
    return along.map((at) => at + 1)
  }

  /** While the bed is still dry the lines on the water are turned the way it is going to run. */
  private point(seeds: readonly number[]): void {
    const { draft, clock } = this
    for (const { comes } of this.waves) for (let v = 0; v < comes.length; v++) if ((comes[v] as number) < clock) return
    this.drawing.solve(draft.fill(NEVER), 0, [...this.sources(), ...seeds], this.shut)
    for (let v = 0; v < draft.length; v++) this.way.setX(v, Math.min(draft[v] as number, 1e4))
    this.way.needsUpdate = true
  }

  /** Something is different: tells the picture, and finds out until when anything moves. */
  private changed(): void {
    const tide = this.tide.array as Float32Array
    this.end = this.clock
    this.waves.forEach((wave, i) => {
      let last = this.clock
      for (let v = 0; v < wave.comes.length; v++) {
        const comes = wave.comes[v] as number
        const goes = wave.goes[v] as number
        tide[v * 4 + i * 2] = comes
        tide[v * 4 + i * 2 + 1] = goes
        if (goes < NEVER) last = Math.max(last, goes)
        else if (comes < NEVER) last = Math.max(last, comes + (this.swell[v] as number) + 1)
      }
      wave.alive = last > this.clock
      this.end = Math.max(this.end, last)
    })
    this.tide.needsUpdate = true
  }

  private closest(from: readonly Break[]): Break | null {
    let best = Infinity
    let found: Break | null = null
    for (const one of from) {
      const d = one.at.distanceToSquared(this.eye)
      if (d >= best) continue
      best = d
      found = one
    }
    return found
  }
}

function mean(of: Float32Array, a: number, b: number, c: number, wa: number, wb: number, wc: number): number {
  return (of[a] as number) * wa + (of[b] as number) * wb + (of[c] as number) * wc
}

/** Something to be heard whose place and strength follow the water softly. */
class Voice implements Water {
  size = 0
  readonly at = new THREE.Vector3(0, -1e3, 0)
  private readonly next = new THREE.Vector3()

  constructor(readonly kind: Water['kind']) {}

  hear(world: THREE.Matrix4, one: { readonly at: THREE.Vector3 } | null, size: number, dt: number): void {
    if (one) {
      this.next.copy(one.at).applyMatrix4(world)
      // What was silent begins where the water is; what is heard already gets there at a run, not at a jump.
      if (this.size < 0.01) this.at.copy(this.next)
      else this.at.lerp(this.next, Math.min(1, dt * 4))
    }
    this.size += (size - this.size) * Math.min(1, dt * 4)
  }
}
