import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { Drops, Foam } from '@/engine/kit/works/stream'
import type { World } from '@/engine/World'
import type { Player } from '@/engine/player/Player'
import type { Resident } from '@/game/Game'
import type { Sounding, Water } from '@/game/sound'
import { BLOOM, DAMP, GRASS } from '@/world/LifeField'
import { BED } from '@/world/heightfield'
import { pace } from './pace'
import { DEEP, HALF, riverMaterial } from './water'
import { STRETCHES, type Passage, type Watercourse } from './watercourse'

/** Beyond the end of a stretch: no head of the water is in it any more. */
const PAST = 100
/** Sections over which the bed is averaged, so that water lies calmly on uneven ground. */
const CALM = 5
/** The foam of the head settles this far behind it, metres. */
const STILL = 14
/** How fast water fills the bed behind the traveller, metres per second. */
const BACK = 14
/** How fast it closes the last ring from both sides, metres per second. */
const RUSH = 15
/** How far standing water reaches into a dry stretch where it meets a wet one, metres from the middle of the wet one, and how fast it gets there. */
const LAP = 12.5
const LAPPING = 4
/** Metres of bank that turn green at a time. */
const STRIDE = 8
/** Side of the squares in which the bed is looked up, metres. */
const CELL = 8

/** Water on its way along a road. */
export interface Flow {
  readonly road: Watercourse
  /** How far it has come, metres along the road. */
  readonly head: number
  readonly goal: number
  /** Resolves when it has got there. */
  readonly arrived: Promise<void>
}

/** One end of an arm or a channel, where it meets a ring or other arms. */
interface Mouth {
  index: number
  /** It is the beginning of the stretch, not its end. */
  first: boolean
  /** Metres along the ring at which it lies; 0 at a fork. */
  along: number
}

/** All mouths by the spot at which they lie. */
const MOUTHS = new Map<string, Mouth[]>()
STRETCHES.forEach(({ ends }, index) => {
  ends.forEach((end, i) => {
    if (end) MOUTHS.set(end.spot, [...(MOUTHS.get(end.spot) ?? []), { index, first: i === 0, along: end.along }])
  })
})

interface Moving {
  road: Watercourse
  head: number
  goal: number
  /** From here on, round the island of the House, the water waits for nobody. */
  rush: number
  tail: number
  /** How far the banks have been told to turn green. */
  greened: number
  /** Where the traveller was along the road. */
  beside: number | undefined
  speed: number
  arrived: Promise<void>
  arrive(): void
}

const AT = new THREE.Vector3()
const WAY = new THREE.Vector3()

/** The river of the whole land: which stretches carry water, how it runs on, and what it does to its banks. */
export class River implements Resident {
  /** Four numbers for every stretch; what they mean is written in water.ts. */
  private readonly state = new Float32Array(STRETCHES.length * 4)
  private readonly texture: THREE.DataTexture
  private readonly geometry = new THREE.BufferGeometry()
  private readonly mesh: THREE.Mesh
  /** First section of every stretch. */
  private readonly first: number[] = []
  private readonly open = new Set<number>()
  /** Stretches in which water is on its way right now. */
  private readonly stirred = new Set<number>()
  private readonly flows = new Set<Moving>()
  /** Mouths of dry stretches into which water is lapping, and how far it has come. */
  private readonly laps = new Map<Mouth, number>()
  private readonly cells = new Map<number, Array<{ x: number; z: number; index: number; along: number }>>()
  /** The white head of the water nearest to whoever looks, for the ears. */
  private readonly front = { kind: 'fall' as const, size: 0, at: { x: 0, y: 0, z: 0 } }
  private readonly foam = new Foam(FOAMS, 6)
  private readonly drops = new Drops(DROPS, 6)
  private readonly splash = createRng(5)
  private readonly thrown = Array.from({ length: DROPS }, () => ({ at: new THREE.Vector3(), way: new THREE.Vector3(), left: 0 }))

  constructor(
    private readonly world: World,
    private readonly player: Player,
    ears: Sounding<Water>,
  ) {
    ears.add(this.front)
    STRETCHES.forEach(({ points }, i) => ears.add({ kind: 'stream', size: 0.7, at: points.map(([x, z]) => ({ x, y: world.heightAt(x, z), z })), wet: (along) => this.behind(i, along) / 7 }))
    STRETCHES.forEach(({ ring, length }, i) => this.state.set(ring ? [0, -PAST, length, 0] : [-PAST, length + PAST, 0, 1], i * 4))
    this.texture = new THREE.DataTexture(this.state, STRETCHES.length, 1, THREE.RGBAFormat, THREE.FloatType)
    this.texture.needsUpdate = true
    this.lay()
    const { uniforms } = world.terrain.mesh.material
    const [origin, inverse] = (uniforms['uLand'] as THREE.IUniform<THREE.Vector4>).value.toArray()
    const ground = { texture: (uniforms['tLandNormal'] as THREE.IUniform<THREE.Texture>).value, origin: origin as number, extent: 1 / (inverse as number) }
    this.mesh = new THREE.Mesh(this.geometry, riverMaterial(this.texture, ground))
    this.mesh.name = 'river'
    this.mesh.frustumCulled = false
    this.mesh.receiveShadow = true
    this.mesh.visible = false
    world.scene.add(this.mesh, this.foam.mesh, this.drops.mesh)
    this.foam.mesh.visible = this.drops.mesh.visible = false
  }

  /** Cross-sections of the whole bed, two points each. */
  private lay(): void {
    const total = STRETCHES.reduce((n, s) => n + s.points.length, 0)
    const position = new Float32Array(total * 6)
    const run = new Float32Array(total * 4)
    const side = new Float32Array(total * 2)
    let k = 0
    STRETCHES.forEach(({ points, length, ring }, index) => {
      this.first.push(k)
      const n = points.length
      const at = (i: number): readonly [number, number] => points[ring ? ((i % (n - 1)) + n - 1) % (n - 1) : Math.min(n - 1, Math.max(0, i))] as readonly [number, number]
      const floors = points.map(([x, z]) => this.world.heightAt(x, z))
      const level = floors.reduce((a, b) => a + b, 0) / n
      // Stretches that meet lie a hair above each other instead of fighting for the same height.
      const lift = ring ? 0.03 : (index % 4) * 0.006
      points.forEach(([x, z], i) => {
        const [ax, az] = at(i - 1)
        const [bx, bz] = at(i + 1)
        const l = Math.hypot(bx - ax, bz - az) || 1
        const nx = (-(bz - az) / l) * HALF
        const nz = ((bx - ax) / l) * HALF
        let y = level
        if (!ring) {
          let sum = 0
          for (let c = -CALM; c <= CALM; c++) sum += floors[Math.min(n - 1, Math.max(0, i + c))] as number
          y = sum / (CALM * 2 + 1)
        }
        const along = (length * i) / (n - 1)
        position.set([x - nx, y + lift, z - nz, x + nx, y + lift, z + nz], k * 6)
        run.set([along, index, along, index], k * 4)
        side.set([-1, 1], k * 2)
        const key = cellOf(x, z)
        const list = this.cells.get(key)
        if (list) list.push({ x, z, index, along })
        else this.cells.set(key, [{ x, z, index, along }])
        k++
      })
    })
    this.geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
    this.geometry.setAttribute('run', new THREE.BufferAttribute(run, 2))
    this.geometry.setAttribute('side', new THREE.BufferAttribute(side, 1))
  }

  // Water -------------------------------------------------------------------------------------

  /** Water that has been there since an earlier visit: from the hub up to `to` metres along a road. */
  fill(road: Watercourse, to: number): void {
    this.reach(road, 0, to, false)
    for (const mouth of this.laps.keys()) this.lap(mouth, LAP)
    this.laps.clear()
    this.green(road.between(0, to))
  }

  /**
   * Lets the water of a road run on from one point to another. It keeps company with the player.
   * Where the bed behind is still dry, the water comes out of a place: `from` is then the ring of that
   * place, and behind the player it quietly fills the bed back to the hub.
   */
  run(road: Watercourse, from: number, to: number): Flow {
    let arrive = (): void => {}
    const arrived = new Promise<void>((resolve) => {
      arrive = resolve
    })
    const before = road.at(Math.max(0, from - 12))
    const round = road.passages.at(-1)
    const rush = round?.stretch.ring && to === road.length ? round.from : Number.POSITIVE_INFINITY
    const flow: Moving = { road, head: from, goal: to, rush, tail: this.depthAt(before.x, before.z) > 0 ? 0 : from, greened: from, beside: undefined, speed: 0, arrived, arrive }
    this.flows.add(flow)
    return flow
  }

  /** Marks what lies between two points of a road as wet. `back`: the water came in at the far end. */
  private reach(road: Watercourse, from: number, to: number, back: boolean): void {
    for (const p of road.passages) {
      // A stretch that only touches the piece in question stays as it is.
      if (p.from + p.length < from + 0.01 || p.from > to - 0.01) continue
      if (back) this.soak(p, p.from + p.length - from, true)
      else this.soak(p, to - p.from, false)
    }
    this.texture.needsUpdate = true
  }

  /** `metres` of a passage are wet, counted from where the water came in. */
  private soak({ index, stretch: { length, ring }, enter, forward, length: runs }: Passage, metres: number, back: boolean): void {
    const { state } = this
    const o = index * 4
    if (!this.open.has(index)) {
      this.open.add(index)
      this.draw()
    }
    const source = back ? enter + (forward ? runs : -runs) : enter
    if (ring) {
      if ((state[o + 1] as number) <= 0) state[o] = ((source % length) + length) % length
      const same = Math.abs((state[o] as number) - (((source % length) + length) % length)) < 0.5
      state[o + 1] = same ? Math.max(state[o + 1] as number, metres) : length
      this.touch(index)
      return
    }
    // It fills from whichever end the water comes in by.
    if (forward !== back) state[o] = Math.max(state[o] as number, metres >= length ? length + PAST : metres)
    else state[o + 1] = Math.min(state[o + 1] as number, metres >= length ? -PAST : length - metres)
    if ((state[o] as number) >= (state[o + 1] as number)) state[o] = length + PAST
    state[o + 3] = (forward ? 1 : -1) * (this.stirred.has(index) ? 2 : 1)
    this.touch(index)
  }

  /** White water is only where it runs in for the first time. */
  private stir(index: number, on: boolean): void {
    if (this.stirred.has(index) === on) return
    if (on) this.stirred.add(index)
    else this.stirred.delete(index)
    const o = index * 4 + 3
    this.state[o] = (Math.sign(this.state[o] as number) || 1) * (on ? 2 : 1)
    this.texture.needsUpdate = true
  }

  /** Lets the water of a stretch into whatever dry stretch it has come to. */
  private touch(index: number): void {
    const { state } = this
    const { ends, spot, ring } = STRETCHES[index] as (typeof STRETCHES)[number]
    const [a, b, length] = [state[index * 4] as number, state[index * 4 + 1] as number, state[index * 4 + 2] as number]
    const met = ring
      ? (MOUTHS.get(spot as string) ?? []).filter((m) => Math.abs(((((m.along - a + length / 2) % length) + length) % length) - length / 2) < b)
      : ends.flatMap((end, i) => (end && end.fork && (i === 0 ? a > 0 || b <= 0 : b < (STRETCHES[index]?.length ?? 0) || a >= (STRETCHES[index]?.length ?? 0)) ? (MOUTHS.get(end.spot) ?? []) : []))
    for (const m of met) if (m.index !== index && !this.laps.has(m) && !this.lapped(m)) this.laps.set(m, 0)
  }

  private lapped({ index, first }: Mouth): boolean {
    const length = STRETCHES[index]?.length ?? 0
    return first ? (this.state[index * 4] as number) >= Math.min(LAP, length) : (this.state[index * 4 + 1] as number) <= Math.max(0, length - LAP)
  }

  /** Water stands this far into the mouth of a stretch. */
  private lap({ index, first }: Mouth, metres: number): void {
    const { state } = this
    const o = index * 4
    if (!this.open.has(index)) {
      this.open.add(index)
      this.draw()
    }
    if (first) state[o] = Math.max(state[o] as number, metres)
    else state[o + 1] = Math.min(state[o + 1] as number, (STRETCHES[index]?.length ?? 0) - metres)
    this.texture.needsUpdate = true
  }

  /** Draws the stretches that carry water, and no others. */
  private draw(): void {
    const index: number[] = []
    for (const s of this.open) {
      const first = this.first[s] as number
      const n = STRETCHES[s]?.points.length ?? 0
      for (let i = 0; i < n - 1; i++) {
        const a = (first + i) * 2
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
    }
    this.geometry.setIndex(index)
    this.mesh.visible = index.length > 0
  }

  /** Depth of the water at a point, metres; 0 on dry ground. */
  depthAt(x: number, z: number): number {
    if (this.open.size === 0) return 0
    let best = HALF * HALF
    let found: { index: number; along: number } | null = null
    const cx = Math.floor(x / CELL)
    const cz = Math.floor(z / CELL)
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        for (const p of this.cells.get((cx + i + 4096) * 8192 + cz + j + 4096) ?? []) {
          const d = (p.x - x) ** 2 + (p.z - z) ** 2
          if (d >= best || !this.open.has(p.index)) continue
          best = d
          found = p
        }
      }
    }
    if (!found) return 0
    const { index, along } = found
    const behind = this.behind(index, along)
    if (behind <= 0) return 0
    const beside = Math.max(0, Math.sqrt(best) - (HALF - BED.slope)) / BED.slope
    return Math.max(0, DEEP * Math.min(1, behind / 7) - beside * BED.deep)
  }

  /** Metres to the nearest head of the water in a stretch, positive where its bed is wet. */
  private behind(index: number, along: number): number {
    const o = index * 4
    const [a, b, length] = [this.state[o] as number, this.state[o + 1] as number, this.state[o + 2] as number]
    return length > 0 ? b - Math.abs(((((along - a + length / 2) % length) + length) % length) - length / 2) : Math.max(a - along, along - b)
  }

  /** Banks beside running water. */
  private green(points: ReadonlyArray<readonly [number, number]>): void {
    this.world.life.bloomAlong(points, 9, 15, { [GRASS]: 0.95, [DAMP]: 1, [BLOOM]: 0.6 })
  }

  // Time --------------------------------------------------------------------------------------

  tick(dt: number): void {
    const { position, velocity, mode } = this.player.mover
    for (const [mouth, metres] of this.laps) {
      const now = Math.min(LAP, metres + LAPPING * dt)
      this.lap(mouth, now)
      if (now === LAP) this.laps.delete(mouth)
      else this.laps.set(mouth, now)
    }
    for (const f of this.flows) {
      const { road } = f
      if (f.head < f.goal) {
        const { along } = road.beside(position.x, position.z, f.beside)
        f.beside = along
        const { dx, dz } = road.at(along)
        f.speed += (Math.max(0, velocity.x * dx + velocity.z * dz) - f.speed) * (1 - Math.exp(-1.5 * dt))
        const run = f.head > f.rush ? RUSH : pace({ ahead: f.head - along, along: f.speed, riding: mode === 'skiff', left: f.goal - f.head })
        f.head = Math.min(f.goal, f.head + run * dt)
        for (const p of road.passages) this.stir(p.index, f.head < f.goal && f.head >= p.from && f.head < p.from + p.length + STILL)
        this.reach(road, f.tail, f.head, false)
        if (f.head - f.greened > STRIDE || f.head === f.goal) {
          this.green(road.between(f.greened, f.head))
          f.greened = f.head
        }
        if (f.head === f.goal) f.arrive()
      }
      if (f.tail > 0) {
        const before = f.tail
        f.tail = Math.max(0, f.tail - BACK * dt)
        this.reach(road, f.tail, before, true)
        if (Math.floor(before / STRIDE) !== Math.floor(f.tail / STRIDE) || f.tail === 0) this.green(road.between(f.tail, Math.min(before + STRIDE, road.length)))
      } else if (f.head === f.goal) this.flows.delete(f)
    }
  }

  frame(dt: number, time: number, _player: THREE.Vector3, viewer: THREE.Vector3): void {
    let nearest: Moving | null = null
    let least = 220
    for (const f of this.flows) {
      if (f.head >= f.goal) continue
      const { x, z } = f.road.at(f.head)
      const d = Math.hypot(x - viewer.x, z - viewer.z)
      if (d < least) {
        least = d
        nearest = f
      }
    }
    this.foam.mesh.visible = this.drops.mesh.visible = nearest !== null
    this.front.size = nearest ? 0.5 : 0
    if (nearest) this.surge(nearest, dt, time)
  }

  /** The head of the water: white heaps it pushes along, and drops it throws ahead. */
  private surge({ road, head }: Moving, dt: number, time: number): void {
    const { x, z, dx, dz } = road.at(head)
    const y = this.world.heightAt(x, z)
    Object.assign(this.front.at, { x, y, z })
    const origin = AT.set(x, y, z)
    for (const { mesh } of [this.foam, this.drops]) mesh.position.copy(origin)
    for (let i = 0; i < FOAMS; i++) {
      const u = ((i + 0.5) / FOAMS - 0.5) * 5
      const roll = Math.sin(time * 7 + i * 2.1)
      const back = 1.1 + u * u * 0.22 - roll * 0.3
      this.foam.put(i, WAY.set(-dz * u - dx * back, 0.12 + roll * 0.05, dx * u - dz * back), 0.3 + 0.14 * Math.sin(time * 5 + i * 1.7))
    }
    this.thrown.forEach((d, i) => {
      d.left -= dt
      if (d.left <= 0) {
        const u = this.splash.range(-2.2, 2.2)
        const up = this.splash.range(1.6, 3.4)
        d.left = (up * 2) / 9.8
        d.at.set(-dz * u, 0.2, dx * u)
        d.way.set(dx * this.splash.range(0.6, 2.6) - dz * u * 0.3, up, dz * this.splash.range(0.6, 2.6) + dx * u * 0.3)
      }
      d.at.addScaledVector(d.way, dt)
      d.way.y -= 9.8 * dt
      this.drops.put(i, d.at, d.way, 0.05 + 0.03 * (i % 3))
    })
  }

  dispose(): void {
    this.mesh.removeFromParent()
    this.foam.mesh.removeFromParent()
    this.drops.mesh.removeFromParent()
    this.geometry.dispose()
    this.texture.dispose()
  }
}

const FOAMS = 7
const DROPS = 18

function cellOf(x: number, z: number): number {
  return (Math.floor(x / CELL) + 4096) * 8192 + Math.floor(z / CELL) + 4096
}
