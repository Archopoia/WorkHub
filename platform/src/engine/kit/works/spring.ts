import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { creased } from '@/engine/kit/rocks'
import { turned } from '@/engine/kit/shapes'
import { ink } from '@/engine/render/InkMaterial'
import { clamp, lerp, smoothstep } from '@/world/noise'
import { Assembly, coated, cutout, loft, outline, PLASTER, TAU, type Surface, type Vec3 } from './parts'
import { Drops, falling, FOAM, Petals, RingTubes, running, WATER } from './stream'

export interface Spring extends Prop {
  /**
   * 0 is a wilted flower around a dry, cracked bowl with the pearl lying in the dust; a little makes the
   * throat bubble and the petals stir; 1 lifts the pearl onto a column of water inside a leaping crown,
   * and the first fish are back.
   */
  setFlow(value: number): void
  /** Where a channel 1.2 m wide has to begin, and its yaw, for every one of the `mouths`. */
  readonly outlets: ReadonlyArray<{ x: number; z: number; yaw: number }>
}

export interface SpringOptions {
  /** Radius of the bowl; the kerb around the flower lies at 1.75 times that. */
  radius?: number
  color?: string
  /** Directions in which the kerb opens to let the water out, in radians from +z towards +x. */
  mouths?: readonly number[]
}

const MASONRY: Surface = { pattern: 'stone', scale: 0.34, local: false }
const GRAVITY = 9.8

/** The source itself: a stone sea-lily whose pearl dances on the water. */
export function spring({ radius = 1.5, color = PAINT.coral, mouths = [] }: SpringOptions = {}): Spring {
  const object = new THREE.Group()
  const R = radius
  const rimY = 0.86
  const floorY = 0.5
  const gutter = R * 1.52
  const count = 9

  const inside: ReadonlyArray<readonly [number, number]> = [[R * 0.97, rimY + 0.01], [R * 0.93, rimY - 0.08], [R * 0.8, floorY + 0.03], [R * 0.6, floorY], [0.17 * R, floorY]]
  const bed = (r: number): number => {
    for (let i = 1; i < inside.length; i++) {
      const [r1, y1] = inside[i - 1] as readonly [number, number]
      const [r0, y0] = inside[i] as readonly [number, number]
      if (r >= r0) return lerp(y0, y1, clamp((r - r0) / (r1 - r0), 0, 1))
    }
    return floorY
  }
  const still = new Assembly()
    .add(turned([[gutter + 0.34, -1.4], [gutter + 0.32, 0.05], [gutter + 0.2, 0.1], [gutter - 0.03, 0.11], [R * 0.7, 0.1]], 48), PAINT.cream, [0, 0, 0], [0, 0, 0], MASONRY)
    .add(turned([[R * 0.62, 0], [R * 0.55, 0.16], [R * 0.6, 0.3], [R * 0.92, 0.56], [R * 1.04, rimY - 0.08], [R * 1.05, rimY], ...inside, [0.13 * R, floorY + 0.05], [0.1 * R, floorY + 0.05], [0.09 * R, floorY - 0.14], [0.001, floorY - 0.16]], 48), (x, y, z) => (y < floorY && Math.hypot(x, z) < 0.12 * R ? PAINT.night : Math.hypot(x, z) < 0.18 * R ? PAINT.ochre : PAINT.sand), [0, 0, 0], [0, 0, 0], PLASTER)
    .add(crackle(bed, R), PAINT.bark, [0, 0, 0], [0, 0, 0], { hatch: 0, line: 0 })
  const gate = Math.asin(0.6 / gutter)
  const open = [...mouths].sort((a, b) => a - b)
  if (open.length === 0) still.add(kerb(gutter, 0, TAU), PAINT.cream, [0, 0, 0], [0, 0, 0], MASONRY)
  open.forEach((a, i) => {
    const next = open[i + 1] ?? (open[0] as number) + TAU
    still.add(kerb(gutter, a + gate, next - a - gate * 2), PAINT.cream, [0, 0, 0], [0, 0, 0], MASONRY)
    for (const s of [-1, 1]) {
      const side = a + s * (gate + 0.05)
      const foot: Vec3 = [Math.sin(side) * (gutter + 0.1), 0, Math.cos(side) * (gutter + 0.1)]
      still
        .add(turned([[0.19, -0.3], [0.17, 0.44], [0.22, 0.5], [0.2, 0.58], [0.001, 0.62]], 14), PAINT.cream, foot, [0, 0, 0], PLASTER)
        .add(new THREE.SphereGeometry(0.1, 12, 8), color, [foot[0], 0.66, foot[2]])
    }
  })
  still.bake(object)

  const outer = { length: R * 1.06, width: R * 0.78, cup: 0.4, thick: 0.045, outside: color, inside: PAINT.rose }
  const inner = { length: R * 0.66, width: R * 0.46, cup: 0.4, thick: 0.04, outside: PAINT.gold, inside: PAINT.bone }
  const flower = new Petals([...Array.from({ length: count }, () => outer), ...Array.from({ length: count }, () => inner)], R * 3)
  object.add(flower.mesh)

  const pool = new THREE.Mesh(new THREE.CircleGeometry(R * 0.95, 44).rotateX(-Math.PI / 2), running(0.1, 0.34))
  const moat = new THREE.Mesh(new THREE.RingGeometry(R * 0.56, gutter + 0.01, 48, 1).rotateX(-Math.PI / 2), running(0.3, 0.4))
  object.add(pool, moat)

  const reach = R * 3.4
  const jet = new RingTubes({ rings: 24, sides: 14, radius: 0.12 * R, spacing: 0.2, material: falling(WATER, 0.13 * R), reach })
  const tiers = [
    { n: 11, wake: 0.34, from: 0.06, far: 0.8, apex: 0.8, swirl: -0.32, thick: 0.036 },
    { n: 7, wake: 0.46, from: 0.05, far: 0.62, apex: 1.62, swirl: 0.5, thick: 0.042 },
    { n: 8, wake: 0.6, from: 0.03, far: 0.62, apex: 0, swirl: 0.24, thick: 0.034 },
  ] as const
  const tubes = tiers.reduce((sum, t) => sum + t.n, 0)
  const crown = new RingTubes({ tubes, rings: 15, sides: 6, radius: 0.05 * R, spacing: 0.17, material: falling(WATER, 0.09 * R, 0.4), reach })
  const spill = new THREE.InstancedMesh(spillSheet(R, rimY, 0.2), falling(WATER, 0.16), count)
  const drops = new Drops(40, reach)
  const lumps = 28
  const foam = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 9, 6), ink({ color: FOAM, local: true, hatch: 0.2 }), lumps)
  const shoal = 4
  const fish = new THREE.InstancedMesh(fishling(0.17 * R), ink({ local: true, vertexColors: true }), shoal)
  for (const m of [spill, foam, fish]) m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), gutter + 1)
  object.add(jet.mesh, crown.mesh, spill, drops.mesh, foam, fish)

  const pearlSize = 0.17 * R
  const lit = ink({ color: PAINT.lemon, glow: 1, local: true })
  const dull = ink({ color: PAINT.bone, local: true })
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(pearlSize, 24, 16), dull)
  object.add(pearl)

  const rng = createRng(7)
  const seeds = Array.from({ length: drops.count }, () => ({ a: rng.range(0, TAU), out: rng.range(0.35, 1), up: rng.range(0.1, 1), late: rng.next(), r: rng.range(0.03, 0.058), slow: rng.range(0.85, 1.2) }))
  const lump = Array.from({ length: lumps }, (_, i) => {
    const far = i % 3 === 0
    const spot = Math.floor(i / 3) % count
    return { far, a: far ? ((spot + 0.5) / count) * TAU + rng.range(-0.12, 0.12) : (i / lumps) * TAU * 3 + rng.range(-0.1, 0.1), r: rng.range(0.05, 0.1), phase: rng.range(0, TAU) }
  })

  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const at = new THREE.Vector3()
  const size = new THREE.Vector3(1, 1, 1)
  const way = new THREE.Vector3()
  const side = new THREE.Vector3()
  const UP = new THREE.Vector3(0, 1, 0)
  const RIGHT = new THREE.Vector3(1, 0, 0)
  const FORWARD = new THREE.Vector3(0, 0, 1)
  let flow = 0

  /** Petals lift from the root; the tips follow later. */
  const bloom = (time: number): void => {
    for (let k = 0; k < count * 2; k++) {
      const small = k >= count
      const i = small ? k - count : k
      const a = ((i + (small ? 0.5 : 0)) / count) * TAU
      way.set(Math.sin(a), 0, Math.cos(a))
      at.copy(way).multiplyScalar(R)
      at.y = rimY - (small ? 0.05 : 0.1)
      const own = 0.05 * Math.sin(i * 2.3)
      const late = small ? 0.16 : 0.05
      const limp = 0.05 * Math.sin(i * 4.1)
      flower.bend(
        k,
        at,
        way,
        (t) => {
          const open = smoothstep(late + own + 0.22 * t, late + own + 0.22 * t + 0.42, flow)
          const wilted = small ? limp - 1.35 * smoothstep(0.02, 0.3, t) : limp - lerp(0.12, 0.3, t) - 1.1 * smoothstep(0.52, 0.8, t)
          const upright = (small ? 0.86 : 0.42) + (small ? 0.45 : 0.72) * t + 0.03 * Math.sin(time * 1.7 + i + t * 2)
          return lerp(wilted, upright, open)
        },
        0.16,
      )
    }
  }

  const pose = (time: number): void => {
    const on = flow > 0.012
    bloom(time)

    const surface = lerp(floorY + 0.015, rimY - 0.035, smoothstep(0.01, 0.6, flow))
    pool.visible = on
    pool.position.y = surface
    pool.scale.setScalar(lerp(0.35, 1, smoothstep(0, 0.2, flow)))
    moat.visible = flow > 0.36
    moat.position.y = lerp(0.12, 0.37, smoothstep(0.36, 1, flow))

    const rise = R * lerp(0.1, 1.95, smoothstep(0.1, 1, flow)) * smoothstep(0, 0.1, flow)
    const bob = (0.02 + 0.03 * rise) * (Math.sin(time * 5.3) * 0.6 + Math.sin(time * 8.9 + 1) * 0.4)
    const top = surface + rise + bob
    const calm = smoothstep(0.02, 0.14, flow)
    pearl.position.set(lerp(R * 0.42, 0.05 * Math.sin(time * 3.1) * R * flow, calm), lerp(floorY + pearlSize * 0.82, top + pearlSize * 0.72, calm), lerp(R * 0.3, 0.05 * Math.cos(time * 2.3) * R * flow, calm))
    pearl.material = flow > 0.45 ? lit : dull

    jet.mesh.visible = drops.mesh.visible = foam.visible = on
    crown.mesh.visible = flow > 0.3
    spill.visible = flow > 0.6
    fish.visible = flow > 0.8
    if (!on) return

    const climb = 15
    const cap = lerp(0.11, 0.17, smoothstep(0.1, 0.9, flow)) * R
    const veil = Math.min(rise * 0.5, R * 0.34)
    const swell = lerp(1.9, 0.62, smoothstep(0.1, 0.55, flow))
    for (let i = 0; i < jet.rings; i++) {
      if (i < climb) {
        const t = i / (climb - 1)
        const pulse = 1 + 0.12 * Math.sin(t * 13 - time * 11) * (1 - t * 0.5)
        jet.pose(0, i, at.set(0, lerp(floorY + 0.02, top, t), 0), UP, RIGHT, R * 0.13 * lerp(swell * 1.35, swell, t) * pulse)
      } else {
        const t = (i - climb + 1) / (jet.rings - climb)
        const dome = pearlSize * 0.42 * Math.sin(Math.min(1, t * 2.6) * Math.PI * 0.5)
        jet.pose(0, i, at.set(0, top + dome - t * t * (veil + dome), 0), UP, RIGHT, cap * (0.62 + 1.0 * Math.sqrt(t)) * (1 + 0.05 * Math.sin(t * 9 - time * 10)))
      }
    }

    let k = 0
    tiers.forEach((tier, level) => {
      for (let i = 0; i < tier.n; i++, k++) {
        const wake = tier.wake + 0.035 * ((i * 4) % 3)
        const p = smoothstep(wake, wake + 0.38, flow)
        if (p < 0.01) {
          crown.hide(k)
          continue
        }
        const beat = 1 + 0.06 * Math.sin(time * 4.2 + k * 1.9) + 0.04 * Math.sin(time * 9.1 + k)
        const a0 = ((i + level * 0.5) / tier.n) * TAU
        const far = R * tier.far * lerp(0.4, 1, p)
        const thick = R * tier.thick * lerp(0.55, 1, p)
        side.set(-Math.sin(a0 + tier.swirl * 0.5), 0, Math.cos(a0 + tier.swirl * 0.5))
        const arc =
          level < 2
            ? (t: number): number => surface - 0.03 + 4 * R * tier.apex * lerp(0.2, 1, p) * beat * t * (1 - t)
            : (t: number): number => top + pearlSize * 0.2 + R * (0.62 * beat * t - lerp(0.9, 2.05, p) * t * t)
        const taper = level < 2 ? (t: number): number => 0.75 + 0.55 * t : (t: number): number => 0.9 * Math.sqrt(1 - t * t * 0.98)
        crown.along(
          k,
          (t, out) => {
            const a = a0 + tier.swirl * t
            const d = lerp(R * tier.from, far, t)
            return out.set(Math.cos(a) * d, arc(t), Math.sin(a) * d)
          },
          side,
          (t) => thick * taper(t) * (1 + 0.2 * Math.sin(t * 17 - time * 13 + k * 2)),
        )
      }
    })

    const vigour = smoothstep(0.08, 1, flow)
    seeds.forEach((s, i) => {
      const vy = lerp(0.8, 3.1, vigour) * s.up * Math.sqrt(R / 1.5)
      const from = lerp(surface, top, 0.55 + 0.45 * s.up)
      const life = (vy + Math.sqrt(vy * vy + 2 * GRAVITY * (from - surface))) / GRAVITY
      const t = ((time * s.slow) / life + s.late) % 1
      const out = R * lerp(0.3, 1.05, s.out) * lerp(0.4, 1, vigour)
      const sec = t * life
      at.set(Math.cos(s.a) * out * t, from + vy * sec - 0.5 * GRAVITY * sec * sec, Math.sin(s.a) * out * t)
      way.set((Math.cos(s.a) * out) / life, vy - GRAVITY * sec, (Math.sin(s.a) * out) / life)
      const show = i / seeds.length < lerp(0.3, 1, vigour) ? 1 : 0
      drops.put(i, at, way, s.r * (R / 1.5) * smoothstep(0.02, 0.2, t) * show + 1e-4)
    })

    lump.forEach((l, i) => {
      const beat = 0.7 + 0.4 * Math.sin(time * 6 + l.phase)
      const p = l.far ? smoothstep(0.66, 0.95, flow) : smoothstep(0.03, 0.5, flow)
      const d = l.far ? R * 1.2 : R * lerp(0.26, 0.78, smoothstep(0.3, 0.8, flow))
      const s = l.r * R * beat * p + 1e-4
      at.set(Math.sin(l.a) * d, (l.far ? moat.position.y : surface) + s * 0.1, Math.cos(l.a) * d)
      foam.setMatrixAt(i, m.compose(at, q.identity(), size.set(s * 1.25, s * 0.7, s * 1.1)))
    })
    foam.instanceMatrix.needsUpdate = true

    if (spill.visible) {
      for (let i = 0; i < count; i++) {
        const p = smoothstep(0.62, 0.95, flow + 0.05 * Math.sin(i * 3.3))
        q.setFromAxisAngle(UP, ((i + 0.5) / count) * TAU)
        spill.setMatrixAt(i, m.compose(at.set(0, 0, 0), q, size.set(p < 0.03 ? 1e-4 : lerp(0.3, 1, p), 1, 1)))
      }
      spill.instanceMatrix.needsUpdate = true
    }

    if (fish.visible) {
      for (let i = 0; i < shoal; i++) {
        const beat = time * 0.52 + i / shoal
        const t = (beat % 1) * 1.7
        const hop = Math.floor(beat)
        const a = ((i * 2 + hop * 5) / 9 + 0.055) * TAU
        const from = R * 0.62
        const far = R * 1.26 - from
        const high = R * 1.05
        const y0 = surface - 0.12
        way.set(Math.sin(a) * far, 4 * high * (1 - 2 * t), Math.cos(a) * far).normalize()
        at.set(Math.sin(a) * (from + far * t), y0 + 4 * high * t * (1 - t) - 0.3 * t, Math.cos(a) * (from + far * t))
        q.setFromUnitVectors(FORWARD, way)
        const s = t > 1 ? 1e-4 : smoothstep(0.8, 0.92, flow)
        fish.setMatrixAt(i, m.compose(at, q, size.setScalar(s + 1e-4)))
      }
      fish.instanceMatrix.needsUpdate = true
    }
  }

  pose(0)
  return {
    object,
    solids: [{ x: 0, z: 0, radius: gutter + 0.2, top: rimY + 0.2 }],
    outlets: mouths.map((yaw) => ({ x: Math.sin(yaw) * (gutter + 0.08), z: Math.cos(yaw) * (gutter + 0.08), yaw })),
    setFlow(value) {
      const next = clamp(value, 0, 1)
      if (next === flow) return
      flow = next
      pose(0)
    },
    update(_dt, time) {
      if (flow > 0.012) pose(time)
    },
  }
}

/** The kerb that holds the overflow, over an arc that starts at `from` and is `length` radians long. */
function kerb(gutter: number, from: number, length: number): THREE.BufferGeometry {
  const profile = [[gutter + 0.21, 0.08], [gutter + 0.18, 0.34], [gutter + 0.22, 0.38], [gutter + 0.22, 0.46], [gutter, 0.46], [gutter - 0.02, 0.1]] as const
  const g = new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), Math.max(4, Math.round((length / TAU) * 48)), from, length)
  g.deleteAttribute('uv')
  g.deleteAttribute('normal')
  return creased(g, 0.6)
}

/** Dry cracks drawn on the inside of the bowl; `bed` is its height at a distance from the middle. */
function crackle(bed: (r: number) => number, R: number): THREE.BufferGeometry {
  const rng = createRng(3)
  const position: number[] = []
  const ribbon = (line: ReadonlyArray<{ r: number; a: number; w: number }>): void => {
    for (let i = 0; i < line.length - 1; i++) {
      const p = line[i] as { r: number; a: number; w: number }
      const n = line[i + 1] as { r: number; a: number; w: number }
      const edge = (o: { r: number; a: number; w: number }, s: number): number[] => {
        const a = o.a + (s * o.w) / Math.max(0.2, o.r)
        const r = o.r - 0.012
        return [Math.cos(a) * r, bed(o.r) + 0.012, Math.sin(a) * r]
      }
      position.push(...edge(p, -1), ...edge(p, 1), ...edge(n, 1), ...edge(p, -1), ...edge(n, 1), ...edge(n, -1))
    }
  }
  for (let i = 0; i < 8; i++) {
    let a = (i / 8) * TAU + rng.range(-0.2, 0.2)
    const end = R * rng.range(0.78, 0.95)
    const steps = 7
    const line = Array.from({ length: steps + 1 }, (_, j) => {
      const t = j / steps
      a += rng.range(-0.16, 0.16) * (1 - t * 0.4)
      return { r: lerp(R * 0.2, end, t), a, w: 0.017 * (1 - t) + 0.004 }
    })
    ribbon(line)
    const knee = line[3 + (i % 2)] as { r: number; a: number; w: number }
    const turn = i % 2 === 0 ? 1 : -1
    ribbon([{ ...knee, w: 0.009 }, { r: knee.r + 0.07 * R, a: knee.a + 0.17 * turn, w: 0.008 }, { r: knee.r + 0.09 * R, a: knee.a + 0.36 * turn, w: 0.003 }])
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  return g
}

/** Water running over the rim between two petals into the moat, for the petal gap at +z. */
function spillSheet(R: number, fromY: number, toY: number): THREE.BufferGeometry {
  const rows = 9
  const across = [-1, -0.6, 0, 0.6, 1]
  const position: number[] = []
  const index: number[] = []
  for (let j = 0; j <= rows; j++) {
    const t = j / rows
    const z = R * 0.94 + R * 0.24 * Math.sqrt(t)
    const y = lerp(fromY + 0.035, toY, Math.pow(Math.max(0, t - 0.12) / 0.88, 1.7))
    const w = R * 0.36 * (1 - 0.34 * smoothstep(0, 0.7, t) + 0.12 * t)
    for (const u of across) position.push((u * w) / 2, y - 0.03 * u * u, z + (1 - u * u) * 0.07)
    if (j === rows) continue
    for (let i = 0; i < across.length - 1; i++) {
      const a = j * across.length + i
      const b = a + across.length
      index.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** One small fish swimming towards +z. */
function fishling(s: number): THREE.BufferGeometry {
  const body = loft([{ at: [0, 0, -0.9 * s], r: 0.1 * s }, { at: [0, 0, -0.4 * s], r: 0.3 * s, wide: 0.6 }, { at: [0, 0, 0.3 * s], r: 0.42 * s, wide: 0.6 }, { at: [0, 0, 0.95 * s], r: 0.06 * s }], { sides: 8, steps: 8 })
  const tail = cutout(outline([[-0.8 * s, 0], [-1.6 * s, 0.6 * s], [-1.35 * s, 0], [-1.6 * s, -0.6 * s]]), 0.08 * s).rotateY(-Math.PI / 2)
  const fin = cutout(outline([[0.3 * s, 0.3 * s], [-0.4 * s, 0.85 * s], [-0.4 * s, 0.25 * s]]), 0.06 * s).rotateY(-Math.PI / 2)
  const parts = [coated(body, PAINT.crimson), coated(tail, PAINT.gold), coated(fin, PAINT.gold)].map((g) => (g.index ? g.toNonIndexed() : g))
  const g = new THREE.BufferGeometry()
  for (const name of ['position', 'normal', 'color'] as const) {
    g.setAttribute(name, new THREE.Float32BufferAttribute(parts.flatMap((p) => Array.from(p.getAttribute(name).array)), 3))
  }
  return g
}
