import * as THREE from 'three'
import { createRng, type Rng } from '@/core/rng'
import { toWorld, type LocalSolid } from '@/engine/kit/prop'
import type { Solid } from '@/engine/player/Mover'
import { ink } from '@/engine/render/InkMaterial'
import { paint } from '@/engine/render/palette'
import type { World } from '@/engine/World'
import { walls, type Footing, type Place } from './footing'
import { formations, type Formation, type FormationName } from './formations'
import { instanced, tintedInk } from './instancing'
import { landmarkShape, regionLandmark } from './landmarks'
import { REGION_NATURE } from './regions'

export interface RocksOptions {
  seed: number
  /** Places that must stay free of rock: buildings, squares, pools. */
  keepClear(x: number, z: number): boolean
}

/** One standing rock. */
interface Block {
  kind: FormationName
  x: number
  y: number
  z: number
  yaw: number
  /** Scale across and upwards. */
  wide: number
  tall: number
  /** Ball around all of it: radius, and height of its centre above the foot. */
  bound: number
  middle: number
  tint: THREE.Color
  /** 0 out of sight, 1 seen, 2 near enough to throw a shadow into the picture. */
  state: 0 | 1 | 2
}

/** All rocks of one shape: `near` of them throw shadows, `seen` are drawn. */
interface Batch {
  mesh: THREE.InstancedMesh
  blocks: Block[]
  near: number
  seen: number
}

/** A place taken by a group, so that groups keep their distance. */
interface Spot {
  x: number
  z: number
  radius: number
}

/** Leading rocks of each region: those for the belt around the hub, then those for the open desert. */
const LEADS: ReadonlyArray<readonly [near: readonly FormationName[], far: readonly FormationName[]]> = [
  [['spike', 'balanced'], ['needle', 'fin', 'spike', 'mesa', 'needle']],
  [['balanced', 'toadstool'], ['butte', 'balanced', 'needle', 'mesa', 'balanced']],
  [['butte', 'balanced'], ['arch', 'mesa', 'butte', 'fin', 'mesa']],
  [['ribs', 'toadstool'], ['mushroom', 'arch', 'ribs', 'butte', 'mushroom']],
  [['grove', 'toadstool'], ['grove', 'mushroom', 'mesa', 'grove', 'mushroom']],
  [['arch', 'spike'], ['fin', 'arch', 'butte', 'fin', 'mesa']],
  [['butte', 'spike'], ['mesa', 'butte', 'needle', 'mesa', 'arch']],
  [['spike', 'balanced'], ['needle', 'spike', 'fin', 'needle', 'butte']],
]

/** Smaller rocks that may stand beside a leading one; shapes that need the open sky around them stand alone. */
const COMPANIONS: Partial<Record<FormationName, readonly FormationName[]>> = {
  mesa: ['butte', 'spike'],
  butte: ['spike', 'butte'],
  needle: ['spike', 'spike', 'butte'],
  spike: ['spike'],
  mushroom: ['toadstool'],
  toadstool: ['toadstool'],
  fin: ['fin', 'spike'],
  grove: ['toadstool'],
  balanced: ['toadstool', 'balanced'],
}

/** Belts of groups around the hub: from, to, groups per region, size, pieces of rubble at their feet. */
const BELTS = [
  [120, 230, 2, 0.62, 4],
  [250, 440, 4, 0.9, 4],
  [470, 830, 5, 1.35, 2],
] as const

/** Big shapes read by their outline: the lines and the hatching inside them stay light. */
const STONE = { line: 0.66, hatch: 0.75, glow: 0.14 }
/** Metres beyond which nobody can walk, so rocks there need not block the way. */
const WALKED = 960
/** Metres up to which shadows are drawn; see World.sun. */
const SHADED = 260

/**
 * The skyline: groups of rock in the colours of their region, table mountains behind them and
 * one landmark in each of the eight directions. Create it before the vegetation, which grows
 * around whatever blocks the way.
 */
export class Rocks {
  readonly object = new THREE.Group()
  private readonly shapes: Record<FormationName, Formation>
  private readonly blocks: Block[] = []
  private readonly spots: Spot[] = []
  private readonly batches: Batch[] = []
  private readonly undo: Array<() => void> = []
  private readonly frustum = new THREE.Frustum()
  private readonly view = new THREE.Matrix4()
  private readonly ball = new THREE.Sphere()

  constructor(
    private readonly world: World,
    private readonly options: RocksOptions,
  ) {
    this.object.name = 'rocks'
    this.shapes = formations(options.seed)
    this.raiseLandmarks()
    for (let k = 0; k < 8; k++) this.raiseRegion(k)
    this.fillMeshes()
    world.scene.add(this.object)
  }

  /** Leaves out what the camera cannot see; call once per drawn frame, after the camera moved. */
  update(camera: THREE.Camera): void {
    const { x, z } = camera.position
    camera.updateMatrixWorld()
    this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.view)
    for (const batch of this.batches) {
      let changed = false
      for (const b of batch.blocks) {
        const reach = SHADED + b.bound
        const near = (b.x - x) ** 2 + (b.z - z) ** 2 < reach * reach
        this.ball.center.set(b.x, b.y + b.middle, b.z)
        this.ball.radius = b.bound
        const state = near ? 2 : this.frustum.intersectsSphere(this.ball) ? 1 : 0
        if (state === b.state) continue
        b.state = state
        changed = true
      }
      if (changed) this.write(batch)
    }
  }

  dispose(): void {
    this.world.scene.remove(this.object)
    for (const u of this.undo) u()
    this.object.traverse((o) => {
      if (o instanceof THREE.Mesh) (o.geometry as THREE.BufferGeometry).dispose()
      if (o instanceof THREE.InstancedMesh) o.dispose()
    })
  }

  private raiseLandmarks(): void {
    const { world } = this
    for (let k = 0; k < 8; k++) {
      const { x, z, reach } = regionLandmark(k)
      const { geometry, strata, solids, footing } = landmarkShape(k)
      const yaw = Math.atan2(-x, -z)
      // It stands on the lowest ground any of its feet touches; the dunes swallow the others.
      let y = Number.POSITIVE_INFINITY
      for (const s of solids) {
        if (s.bottom !== undefined) continue
        const [wx, wz] = toWorld(x, z, yaw, s.x, s.z)
        y = Math.min(y, world.heightAt(wx, wz))
      }
      const mesh = new THREE.Mesh(geometry, ink({ vertexColors: true, pattern: 'strata', scale: strata, ...STONE }))
      mesh.name = `landmark ${k}`
      mesh.position.set(x, y, z)
      mesh.rotation.y = yaw
      mesh.castShadow = mesh.receiveShadow = true
      this.object.add(mesh)
      this.block(solids, x, y, z, yaw, 1, 1)
      if (footing) this.enclose(footing, { x, y, z, yaw, wide: 1, tall: 1 })
      this.spots.push({ x, z, radius: reach })
    }
  }

  private raiseRegion(k: number): void {
    const rng = createRng(`rocks ${this.options.seed} ${k}`)
    const colors = (REGION_NATURE[k] as (typeof REGION_NATURE)[number]).rock.map((c) => paint(c)) as [THREE.Color, THREE.Color]
    const middle = (k * Math.PI) / 4
    const at = (angle: number, distance: number): [number, number] => [Math.sin(angle) * distance, -Math.cos(angle) * distance]

    // Table mountains on the far horizon, never two of one size side by side, and a lone needle
    // that breaks the level line. All of them leave the sky behind the landmarks open.
    const horizon = [['table', -0.3, 1290], ['citadel', -0.12, 1080], ['table', 0.1, 1480], ['needle', 0.2, 1160], ['table', 0.32, 1190]] as const
    for (const [kind, aside, distance] of horizon) {
      const lone = kind === 'needle'
      const wide = lone ? rng.range(1.8, 2.8) : rng.range(0.8, 1.45)
      for (let tries = 0; tries < 8; tries++) {
        const angle = middle + aside + rng.range(-0.05, 0.05) * (1 + tries)
        const [x, z] = at(angle, distance * rng.range(0.94, 1.08))
        if (this.hidden(x, z, this.shapes[kind].reach * wide)) continue
        this.raise(kind, x, z, wide, lone ? wide * rng.range(0.8, 1.1) : rng.range(0.55, 1.15), colors, rng)
        break
      }
    }

    const [close, open] = LEADS[k] as (typeof LEADS)[number]
    for (const [from, to, count, size, rubble] of BELTS) {
      const leads = from < 200 ? close : open
      let raised = 0
      for (let tries = 0; raised < count && tries < 60; tries++) {
        const angle = middle + rng.range(-0.39, 0.39)
        const distance = Math.sqrt(rng.range(from * from, to * to))
        const [x, z] = at(angle, distance)
        const scale = size * rng.range(0.8, 1.25)
        if (this.group(leads[raised % leads.length] as FormationName, x, z, angle, scale, rubble, colors, rng)) raised++
      }
    }
  }

  /** One composition: a leading rock, a smaller companion, a third, and rubble at their feet. */
  private group(lead: FormationName, x: number, z: number, angle: number, scale: number, rubble: number, colors: readonly [THREE.Color, THREE.Color], rng: Rng): boolean {
    const reach = this.shapes[lead].reach * scale
    const radius = reach * 2.1
    if (this.spots.some((s) => Math.hypot(s.x - x, s.z - z) < s.radius + radius * 0.8)) return false
    if (this.hidden(x, z, radius)) return false
    if (!this.free(x, z, reach)) return false
    this.spots.push({ x, z, radius })
    this.raise(lead, x, z, scale, scale * rng.range(0.9, 1.25), colors, rng)
    // Companions stand beside it as seen from the hub, so the outline steps down.
    const side = rng.chance(0.5) ? 1 : -1
    const across = [Math.cos(angle) * side, Math.sin(angle) * side] as const
    const place = (kind: FormationName, share: number, along: number, depth: number): void => {
      const s = scale * share * (this.shapes[lead].reach / this.shapes[kind].reach) ** 0.5
      const r = this.shapes[kind].reach * s
      const px = x + across[0] * along * (reach + r * 0.55) + Math.sin(angle) * depth * reach
      const pz = z + across[1] * along * (reach + r * 0.55) - Math.cos(angle) * depth * reach
      if (this.free(px, pz, r)) this.raise(kind, px, pz, s, s * rng.range(0.9, 1.3), colors, rng)
    }
    const others = COMPANIONS[lead]
    if (others) {
      place(rng.pick(others), 0.62, 0.92, rng.range(-0.5, 0.35))
      if (rng.chance(0.6)) place(rng.pick(others), 0.4, -1, rng.range(-0.6, 0.2))
    }
    for (let i = 0; i < rubble; i++) {
      const a = rng.range(0, Math.PI * 2)
      const d = reach * rng.range(1.05, 1.75)
      const px = x + Math.cos(a) * d
      const pz = z + Math.sin(a) * d
      const kind = rng.pick(['boulder', 'pebble', 'pebble', 'slab'] as const)
      const s = Math.max(0.35, scale * rng.range(0.55, 1.2))
      if (this.free(px, pz, this.shapes[kind].reach * s)) this.raise(kind, px, pz, s, s * rng.range(0.8, 1.15), colors, rng)
    }
    return true
  }

  /** Whether something would stand in line with a landmark, seen from the hub. */
  private hidden(x: number, z: number, radius: number): boolean {
    const distance = Math.hypot(x, z)
    for (let k = 0; k < 8; k++) {
      const mark = regionLandmark(k)
      const apart = Math.abs(Math.atan2(x * mark.z - z * mark.x, x * mark.x + z * mark.z))
      if (apart < Math.atan2(radius * 0.7, distance) + Math.atan2(mark.reach, Math.hypot(mark.x, mark.z))) return true
    }
    return false
  }

  /** No track, building, square or sliding sand under a circle. */
  private free(x: number, z: number, radius: number): boolean {
    const { world } = this
    const { land, track } = world.baked
    const step = Math.max(2, radius * 0.6)
    const slope = Math.hypot(world.heightAt(x + step, z) - world.heightAt(x - step, z), world.heightAt(x, z + step) - world.heightAt(x, z - step)) / (step * 2)
    if (slope > 0.34) return false
    const open = (px: number, pz: number): boolean => {
      const i = Math.round((px - land.origin) / land.cell)
      const j = Math.round((pz - land.origin) / land.cell)
      if (i >= 0 && j >= 0 && i < land.size && j < land.size && (track[j * land.size + i] as number) > 0.12) return false
      return !this.options.keepClear(px, pz)
    }
    if (!open(x, z)) return false
    for (const ring of [0.5, 1.15]) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2
        if (!open(x + Math.cos(a) * radius * ring, z + Math.sin(a) * radius * ring)) return false
      }
    }
    return true
  }

  private raise(kind: FormationName, x: number, z: number, wide: number, tall: number, colors: readonly [THREE.Color, THREE.Color], rng: Rng): void {
    const { world } = this
    const shape = this.shapes[kind]
    const reach = shape.reach * wide
    let y = world.heightAt(x, z)
    for (const ring of [0.4, 0.75]) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        y = Math.min(y, world.heightAt(x + Math.cos(a) * reach * ring, z + Math.sin(a) * reach * ring))
      }
    }
    // The land is drawn coarser far away, so the feet go a little deeper there.
    y -= 0.2 + Math.min(4, Math.hypot(x, z) * 0.002)
    const yaw = rng.range(0, Math.PI * 2)
    const tint = colors[rng.chance(0.68) ? 0 : 1].clone().multiplyScalar(rng.range(0.95, 1.06))
    if (!shape.geometry.boundingBox) shape.geometry.computeBoundingBox()
    const top = (shape.geometry.boundingBox as THREE.Box3).max.y * tall
    const block: Block = { kind, x, y, z, yaw, wide, tall, bound: Math.hypot(reach, top / 2), middle: top / 2, tint, state: 1 }
    this.blocks.push(block)
    if (Math.hypot(x, z) >= WALKED) return
    this.block(shape.solids, x, y, z, yaw, wide, tall)
    if (shape.footing) this.enclose(shape.footing, block)
  }

  /** Blocks the way along the line where a rock comes out of the ground. */
  private enclose(footing: Footing, place: Place): void {
    for (const wall of walls(footing, place, this.world)) this.undo.push(this.world.block(wall))
  }

  private block(solids: readonly LocalSolid[], x: number, y: number, z: number, yaw: number, wide: number, tall: number): void {
    for (const s of solids) {
      const [wx, wz] = toWorld(x, z, yaw, s.x * wide, s.z * wide)
      const solid: Solid = { x: wx, z: wz, bottom: s.bottom === undefined ? y - 6 : y + s.bottom * tall, top: y + s.top * tall }
      if (s.radius !== undefined) solid.radius = s.radius * wide
      if (s.half) {
        solid.half = [s.half[0] * wide, s.half[1] * wide]
        solid.yaw = yaw + (s.yaw ?? 0)
      }
      if (s.walkable) solid.walkable = true
      this.undo.push(this.world.block(solid))
    }
  }

  private fillMeshes(): void {
    for (const kind of Object.keys(this.shapes) as FormationName[]) {
      const blocks = this.blocks.filter((b) => b.kind === kind)
      if (blocks.length === 0) continue
      const { geometry, strata } = this.shapes[kind]
      const mesh = instanced(geometry, tintedInk({ vertexColors: true, pattern: 'strata', scale: strata, ...STONE }), blocks.length, kind)
      mesh.castShadow = true
      const batch: Batch = { mesh, blocks, near: 0, seen: 0 }
      mesh.onBeforeShadow = () => {
        mesh.count = batch.near
      }
      mesh.onAfterShadow = () => {
        mesh.count = batch.seen
      }
      this.batches.push(batch)
      this.object.add(mesh)
      this.write(batch)
    }
  }

  /** Packs the rocks that are drawn: those near enough for shadows first. */
  private write(batch: Batch): void {
    const { mesh, blocks } = batch
    const matrix = mesh.instanceMatrix.array as Float32Array
    const color = (mesh.instanceColor as THREE.InstancedBufferAttribute).array as Float32Array
    let n = 0
    for (let state = 2; state > 0; state--) {
      for (const b of blocks) {
        if (b.state !== state) continue
        const c = Math.cos(b.yaw) * b.wide
        const s = Math.sin(b.yaw) * b.wide
        const o = n * 16
        matrix.fill(0, o, o + 16)
        matrix[o] = c
        matrix[o + 2] = -s
        matrix[o + 5] = b.tall
        matrix[o + 8] = s
        matrix[o + 10] = c
        matrix[o + 12] = b.x
        matrix[o + 13] = b.y
        matrix[o + 14] = b.z
        matrix[o + 15] = 1
        color[n * 3] = b.tint.r
        color[n * 3 + 1] = b.tint.g
        color[n * 3 + 2] = b.tint.b
        n++
      }
      if (state === 2) batch.near = n
    }
    batch.seen = n
    mesh.count = n
    mesh.visible = n > 0
    mesh.instanceMatrix.needsUpdate = true
    ;(mesh.instanceColor as THREE.InstancedBufferAttribute).needsUpdate = true
  }
}
