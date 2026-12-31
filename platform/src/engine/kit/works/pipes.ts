import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import type { LocalSolid, Prop } from '@/engine/kit/prop'
import { turned } from '@/engine/kit/shapes'
import { clamp, lerp, smoothstep } from '@/world/noise'
import { anchor, Assembly, cutout, joint, loft, outline, PLASTER, plinth, rod, shaded, smoothOutline, TAU, type Grips, type Vec3 } from './parts'
import { Drops, falling, Foam, jointed, RingTubes, running, WATER } from './stream'

/** Machines that pass water and motion along: pipes, waterwheel, gears, pump, bellows. */

/** Shows where water goes and whether it moves. */
export interface PipeRun extends Prop {
  /**
   * 0 is dry: you look straight through the cages. At half they are half full, at 1 a swelling rope of
   * water fills them. It always runs from the first point to the last.
   */
  setFlow(value: number): void
}

/**
 * A bronze pipe through `points`, rounded at the bends, carried on stone cradles wherever it hangs free.
 * Every few steps the pipe opens into a cage of ribs, so that everybody sees what runs inside.
 */
export function pipeRun({ points, radius = 0.16, color = PAINT.terracotta }: { points: readonly Vec3[]; radius?: number; color?: string }): PipeRun {
  const object = new THREE.Group()
  const { straights, bends } = rounded(points, radius * 2.6)
  const still = new Assembly()
  const solids: LocalSolid[] = []
  const collar = turned([[radius, -0.09], [radius * 1.34, -0.075], [radius * 1.34, 0.075], [radius, 0.09]], 14)
  const ring = (at: THREE.Vector3, way: THREE.Vector3): void => void still.add(collar, PAINT.ochre, at.toArray(), along(way))
  const first = straights[0] as Straight
  const last = straights[straights.length - 1] as Straight
  ring(first.a, first.way)
  ring(last.b, last.way)
  for (const curve of bends) {
    still.add(new THREE.TubeGeometry(curve, 9, radius, 12, false), color)
    for (const t of [0, 1]) ring(curve.getPoint(t), curve.getTangent(t))
    const [from, to] = [curve.v0, curve.v2]
    const under = Math.min(from.y, to.y) - radius
    const bow = curve.getPoint(0.5)
    solids.push({
      x: (from.x + to.x) / 4 + bow.x / 2, z: (from.z + to.z) / 4 + bow.z / 2,
      half: [radius * 1.6, Math.hypot(to.x - from.x, to.z - from.z) / 2 + radius * 0.4], yaw: Math.atan2(to.x - from.x, to.z - from.z),
      bottom: under < 1.75 ? -4 : under, top: Math.max(from.y, to.y) + radius, walkable: true,
    })
  }

  const cages: Cage[] = []
  for (const { a, b, way } of straights) {
    const long = a.distanceTo(b)
    const level = Math.abs(way.y) < 0.3
    const hangs = level && Math.min(a.y, b.y) > radius * 1.4
    const n = Math.max(1, Math.round(long / Math.max(2.6, radius * 14)))
    const short = long < radius * 8
    const half = short ? long / 2 : radius * 2.5
    const here: number[] = []
    if (short && long > radius * 3.6) here.push(long / 2)
    else if (!short && hangs && n === 1) here.push(long - half)
    else if (!short) for (let i = hangs ? 1 : 0.5; i < n; i++) here.push((i / n) * long)
    if (hangs && !(short && here.length > 0)) {
      for (let i = 0; i < n; i++) cradle(still, a.clone().addScaledVector(way, n === 1 && !short ? long / 2 - half : ((i + 0.5) / n) * long), radius)
    }

    let from = 0
    const pipe = (to: number): void => {
      if (to - from < 0.01) return
      still.add(
        new THREE.TubeGeometry(new THREE.LineCurve3(a.clone().addScaledVector(way, from), a.clone().addScaledVector(way, to)), 1, radius, 12, false),
        color,
      )
    }
    for (const middle of here) {
      const at = a.clone().addScaledVector(way, middle)
      for (const s of [-1, 1]) {
        const mouth = a.clone().addScaledVector(way, middle + s * half)
        if (Math.min(middle + s * half, long - middle - s * half) > 0.01) ring(mouth, way)
        still.add(new THREE.CircleGeometry(radius, 14).rotateX((s * Math.PI) / 2), PAINT.slate, mouth.toArray(), along(way))
      }
      pipe(middle - half)
      from = middle + half
      ribs(still, at, way, radius, half)
      cages.push({ at, way, half, level })
      if (level) {
        solids.push({
          x: at.x, z: at.z, half: [radius * 1.7, half], yaw: Math.atan2(way.x, way.z),
          bottom: at.y - radius * 1.7, top: at.y + radius * 1.7, walkable: true,
        })
      }
    }
    pipe(long)

    const mid = a.clone().add(b).multiplyScalar(0.5)
    if (level && long > 0.5) {
      const under = Math.min(a.y, b.y) - radius
      solids.push({
        x: mid.x, z: mid.z, half: [radius * 1.2, long / 2], yaw: Math.atan2(way.x, way.z),
        bottom: under < 1.75 ? -4 : under, top: Math.max(a.y, b.y) + radius, walkable: true,
      })
    } else if (!level) {
      solids.push({ x: mid.x, z: mid.z, radius: radius * 1.2 + Math.hypot(b.x - a.x, b.z - a.z) / 2, top: Math.max(a.y, b.y) })
    }
  }
  still.bake(object)

  const reach = Math.max(...points.map((p) => Math.hypot(...p))) + radius * 6
  const stream = new RingTubes({
    tubes: Math.max(1, cages.length), rings: 12, sides: 10, radius, spacing: radius * 0.45, material: falling(WATER, radius * 1.1), reach,
  })
  object.add(stream.mesh)
  let flow = 0
  let beat = 0
  /** Radius that water finds on its way through a cage; less water rests on its floor. */
  const room = (t: number): number => radius * (0.84 + 0.6 * Math.sin(t * Math.PI))
  const pose = (): void => {
    stream.mesh.visible = flow > 0.01 && cages.length > 0
    if (!stream.mesh.visible) return
    const fill = lerp(0.2, 1, flow ** 1.3)
    cages.forEach(({ at, way, half, level }, i) => {
      const side = perch(way)
      stream.along(
        i,
        (t, out) => {
          out.copy(at).addScaledVector(way, (t * 2 - 1) * (half + 0.02))
          if (level) out.y -= (1 - fill) * room(t)
        },
        side,
        (t) => fill * room(t) * (1 + 0.12 * Math.sin(t * 9 - beat + i * 2)),
      )
    })
  }
  pose()
  return {
    object,
    solids,
    setFlow(value) {
      flow = clamp(value, 0, 1)
      pose()
    },
    update(dt) {
      if (flow < 0.01) return
      beat += dt * lerp(5, 13, flow)
      pose()
    },
  }
}

/** An opening in the pipe, `half` long to either side of its middle. */
interface Cage {
  at: THREE.Vector3
  way: THREE.Vector3
  half: number
  level: boolean
}

interface Straight {
  a: THREE.Vector3
  b: THREE.Vector3
  way: THREE.Vector3
}

/** The straight pieces between `points` and the curves that round off its corners. */
function rounded(points: readonly Vec3[], bend: number): { straights: Straight[]; bends: THREE.QuadraticBezierCurve3[] } {
  const p = points.map((q) => new THREE.Vector3(...q))
  const straights: Straight[] = []
  const bends: THREE.QuadraticBezierCurve3[] = []
  let a = (p[0] as THREE.Vector3).clone()
  for (let i = 1; i < p.length; i++) {
    const here = p[i] as THREE.Vector3
    const next = p[i + 1]
    const way = here.clone().sub(a).normalize()
    if (!next) {
      straights.push({ a, b: here, way })
      break
    }
    const cut = Math.min(bend, here.distanceTo(a) * 0.48, here.distanceTo(next) * 0.48)
    const b = here.clone().addScaledVector(way, -cut)
    const end = here.clone().addScaledVector(next.clone().sub(here).normalize(), cut)
    straights.push({ a, b, way })
    bends.push(new THREE.QuadraticBezierCurve3(b, here, end))
    a = end
  }
  return { straights, bends }
}

/** The turn that brings +y onto `way` and +x onto the side of a pipe that faces the reader. */
function along(way: THREE.Vector3): Vec3 {
  const x = perch(way)
  const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, way, x.clone().cross(way)))
  return [e.x, e.y, e.z]
}

/** The side of a pipe that people see best: its top, or the front of a standing pipe. */
function perch(way: THREE.Vector3): THREE.Vector3 {
  const out = Math.abs(way.y) < 0.7 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1)
  return out.addScaledVector(way, -out.dot(way)).normalize()
}

/** Three ribs bowed around an opening; the side that people see best stays free. */
function ribs(still: Assembly, middle: THREE.Vector3, way: THREE.Vector3, radius: number, half: number): void {
  for (let k = 0; k < 3; k++) {
    const a = ((k + 0.5) / 3) * TAU
    const at = (r: number, y: number): Vec3 => [Math.cos(a) * r * radius, y * half, Math.sin(a) * r * radius]
    const r = radius * 0.24
    const rib = loft(
      [{ at: at(1.18, -1.02), r }, { at: at(1.72, -0.5), r }, { at: at(1.9, 0.1), r }, { at: at(1.66, 0.62), r }, { at: at(1.18, 1.02), r }],
      { sides: 7, steps: 10, side: [Math.sin(a), 0, -Math.cos(a)] },
    )
    still.add(rib, PAINT.bone, middle.toArray(), along(way))
  }
}

/** A stone foot whose cup holds a pipe that runs at `at`. */
function cradle(still: Assembly, at: THREE.Vector3, radius: number): void {
  const w = radius * 1.5
  const cup = at.y - radius * 0.7
  const foot = turned(
    [
      [w * 1.45, -1.2], [w * 1.4, 0.04], [w * 0.8, cup * 0.45], [w * 0.85, cup * 0.75], [w * 1.25, cup],
      [w * 1.25, cup + radius * 0.6], [0.001, cup + radius * 0.6],
    ],
    14,
  )
  still.add(foot, PAINT.cream, [at.x, 0, at.z], [0, 0, 0], PLASTER)
}

/** Shows how hard the water in a channel pushes. */
export interface Waterwheel extends Prop {
  /**
   * Radians per second; positive goes with water that runs towards +z underneath. A standing wheel is dry;
   * the faster it turns, the higher its scoops carry the water before it falls back.
   */
  setSpeed(value: number): void
}

/** A starfish riding a wheel of shell scoops, held between two great ribs; stands astride a channel along z that is 0.12 m wider than itself. */
export function waterwheel({ radius = 1.5, width = 0.9, color = PAINT.coral }: { radius?: number; width?: number; color?: string } = {}): Waterwheel {
  const object = new THREE.Group()
  const axle = radius * 0.94 + 0.12
  const out = width / 2 + 0.36
  const still = new Assembly()
  for (const s of [-1, 1]) {
    for (const f of [-1, 1]) {
      still.add(
        loft(
          [
            { at: [s * out, -0.9, f * radius * 0.62], r: 0.17 },
            { at: [s * out, 0.1, f * radius * 0.74], r: 0.16 },
            { at: [s * out, axle * 0.62, f * radius * 0.52], r: 0.12 },
            { at: [s * out, axle + 0.02, f * 0.03], r: 0.1 },
            { at: [s * out, axle + radius * 0.42, -f * radius * 0.2], r: 0.06 },
            { at: [s * out, axle + radius * 0.62, -f * radius * 0.34], r: 0.015 },
          ],
          { sides: 9, steps: 20, side: [1, 0, 0] },
        ),
        PAINT.bone,
        [0, 0, 0],
        [0, 0, 0],
        { pattern: 'bone', scale: 0.12 },
      )
      still.add(plinth(0.3, 0.2, 10), PAINT.cream, [s * out, 0, f * radius * 0.73], [0, 0, 0], PLASTER)
    }
    still.add(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 16).rotateZ(Math.PI / 2), PAINT.ochre, [s * out, axle, 0])
    still.add(turned([[0.12, 0], [0.12, 0.05], [0.001, 0.1]], 12).rotateZ(-s * Math.PI / 2), PAINT.gold, [s * (out + 0.13), axle, 0])
  }

  const wheel = joint(object, [0, axle, 0])
  const half = width / 2
  const scoops = 10
  const board = scallopedRing(radius * 0.76, radius, scoops * 2)
  const star = starfish(radius * 0.86)
  const scoop = cutout(
    outline([
      [0.02, 0.74], [0.1, 0.86], [0.18, 0.94], [0.31, 1.02], [0.29, 0.97], [0.16, 0.86], [0.08, 0.74],
    ].map(([x, y]) => [(x as number) * radius, (y as number) * radius] as const)),
    width - 0.08,
  ).rotateY(-Math.PI / 2)
  const moving = new Assembly().add(new THREE.CylinderGeometry(0.075, 0.075, out * 2, 12).rotateZ(Math.PI / 2), PAINT.bark)
  for (const s of [-1, 1]) {
    moving.add(cutout(board, 0.07, 4).rotateY(-Math.PI / 2), PAINT.ochre, [s * (half - 0.035), 0, 0])
    moving.add(cutout(star, 0.12, 4).rotateY(-Math.PI / 2), color, [s * (half - 0.05), 0, 0])
    moving.add(
      turned([[radius * 0.2, 0], [radius * 0.2, 0.05], [radius * 0.12, 0.09], [0.001, 0.1]], 16).rotateZ(-s * Math.PI / 2),
      PAINT.gold, [s * (half + 0.01), 0, 0],
    )
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU
      for (const d of [0.34, 0.5, 0.64]) {
        const lean = a + bow(d / 0.86)
        moving.add(
          new THREE.SphereGeometry(radius * (0.056 - d * 0.036), 8, 6), PAINT.bone,
          [s * (half + 0.012), Math.cos(lean) * d * radius, Math.sin(lean) * d * radius],
        )
      }
    }
  }
  for (let i = 0; i < scoops; i++) moving.add(scoop, i === 0 ? PAINT.lemon : PAINT.bone, [0, 0, 0], [(i / scoops) * TAU, 0, 0])

  const spills = 4
  const reach = axle + radius * 1.6
  const follow = jointed(object, reach, [[object, still], [wheel, moving]])
  const spill = new RingTubes({
    tubes: spills, rings: 8, sides: 12, radius: width * 0.4, flat: 0.42, spacing: 0.16, material: falling(WATER, 0.34, 0.8),
    reach,
  })
  const foam = new Foam(9, reach)
  const drops = new Drops(10, reach)
  object.add(spill.mesh, foam.mesh, drops.mesh)
  const at = new THREE.Vector3()
  const fly = new THREE.Vector3()
  const across = new THREE.Vector3(1, 0, 0)
  const pitch = TAU / scoops
  let speed = 0
  let time = 0
  const wet = (): void => {
    const vigour = smoothstep(0.1, 1.8, Math.abs(speed))
    spill.mesh.visible = foam.mesh.visible = drops.mesh.visible = vigour > 0
    if (vigour === 0) return
    const way = Math.sign(speed)
    const passed = (((-way * wheel.rotation.x) / pitch) % 1 + 1) % 1
    const carried = lerp(0.3, 1.05, vigour)
    for (let i = 0; i < spills; i++) {
      const risen = (i + passed) / spills
      const a = Math.PI - way * ((i + passed) * pitch - 0.29)
      const [y, z] = [axle + Math.cos(a) * radius * 1.06, Math.sin(a) * radius * 1.06]
      const much = lerp(0.6, 1, vigour) * smoothstep(0, 0.1, risen) * smoothstep(carried, carried - 0.16, risen)
      if (much < 0.25) spill.hide(i)
      else spill.along(
        i, (t, out) => out.set(0, lerp(y, Math.min(0.06, y - 0.04), t), z + way * radius * (0.03 + 0.2 * t - 0.12 * t * t)), across,
        (t) => width * 0.44 * much * (1 - 0.42 * t) * (1 + 0.09 * Math.sin(t * 11 - time * 13 + i * 2)),
      )
    }
    for (let i = 0; i < foam.count; i++) {
      const column = (i % 3) - 1
      const row = Math.floor(i / 3)
      at.set(column * width * 0.32, 0.1, way * radius * (0.52 + row * 0.27 + 0.06 * column))
      foam.put(
        i, at,
        i > vigour * foam.count + 2 ? 0 : radius * lerp(0.7, 1, vigour) * (0.11 + 0.025 * Math.sin(i * 2.7) + 0.018 * Math.sin(time * 6 + i * 1.9)),
      )
    }
    for (let i = 0; i < drops.count; i++) {
      const t = (time * 0.9 + i * 0.618) % 1
      const a = Math.PI * 0.5 - way * Math.PI * (0.5 - 0.3 - 0.12 * (i % 3))
      const [far, up] = [way * (0.35 + 0.12 * (i % 4)) * radius, 2.2 + 0.3 * (i % 3)]
      at.set(((i % 5) / 4 - 0.5) * width * 0.8, axle + Math.sin(a) * radius * 1.04 + up * t - 4.9 * t * t, Math.cos(a) * radius * 1.04 + far * t)
      if (at.y < 0.1 || t < 0.06 || vigour < 0.6) drops.hide(i)
      else drops.put(i, at, fly.set(0, up - 9.8 * t, far), radius * (0.042 + 0.012 * (i % 3)))
    }
  }
  wet()
  return {
    object,
    solids: [
      { x: 0, z: 0, half: [half, radius * 0.97], bottom: 0.1, top: axle + radius },
      { x: -out, z: 0, half: [0.3, radius * 0.95], top: axle + radius * 0.5 },
      { x: out, z: 0, half: [0.3, radius * 0.95], top: axle + radius * 0.5 },
    ],
    setSpeed(value) {
      speed = value
      wet()
    },
    update(dt, now) {
      if (speed === 0) return
      wheel.rotation.x -= speed * dt
      follow()
      time = now
      wet()
    },
  }
}

/** How far a starfish arm has bent sideways, in radians, at 0..1 of its length. */
function bow(t: number): number {
  return 0.34 * t * t
}

/** Five fat arms, all bent the same way, in the xy plane with the first pointing up. */
function starfish(far: number): THREE.Shape {
  const points: Array<readonly [number, number]> = []
  const pitch = TAU / 5
  const edge: ReadonlyArray<readonly [number, number]> = [[1, 0], [0.96, 0.1], [0.78, 0.19], [0.6, 0.3], [0.46, 0.47]]
  for (let k = 0; k < 5; k++) {
    const at = ([d, off]: readonly [number, number], s: number): readonly [number, number] => {
      const a = k * pitch + bow(d) + off * s
      return [Math.sin(a) * d * far, Math.cos(a) * d * far]
    }
    points.push(...[...edge].reverse().map((e) => at(e, -1)), ...edge.slice(1).map((e) => at(e, 1)), at([0.41, pitch / 2], 1))
  }
  return smoothOutline(points, 2)
}

/** A flat ring with a shell-like outer edge. */
function scallopedRing(inner: number, far: number, lobes: number): THREE.Shape {
  const steps = lobes * 4
  const s = new THREE.Shape(
    Array.from({ length: steps }, (_, i) => {
      const a = (i / steps) * TAU
      const r = far * (0.955 + 0.045 * Math.abs(Math.sin((a * lobes) / 2)))
      return new THREE.Vector2(Math.sin(a) * r, Math.cos(a) * r)
    }),
  )
  s.holes.push(new THREE.Path().absarc(0, 0, inner, 0, TAU, true))
  return s
}

/** Shows how one turn becomes other turns. */
export interface Gears extends Prop {
  /** Turns the first gear; the others follow by their size. */
  setAngle(rad: number): void
}

/** A train of meshing sand dollars on one board, left to right. Every gear has one painted tooth. */
export function gears({ radii = [0.42, 0.62, 0.34], color = PAINT.turquoise }: { radii?: readonly number[]; color?: string } = {}): Gears {
  const object = new THREE.Group()
  const tooth = 0.1
  const counts = radii.map((r) => Math.max(8, Math.round((TAU * r) / (tooth * 2.1))))
  const tones = [color, PAINT.gold, PAINT.coral, PAINT.bone, PAINT.lavender]
  const top = Math.max(...radii)
  const spots: Array<{ x: number; y: number }> = []
  radii.forEach((r, i) => {
    if (i === 0) {
      spots.push({ x: 0, y: 0 })
      return
    }
    const before = spots[i - 1] as { x: number; y: number }
    const reach = r + (radii[i - 1] as number)
    const climb = (i % 2 === 1 ? -0.42 : 0.42) * reach
    spots.push({ x: before.x + Math.sqrt(reach * reach - climb * climb), y: before.y + climb })
  })
  const left = Math.min(...spots.map((s, i) => s.x - (radii[i] as number)))
  const right = Math.max(...spots.map((s, i) => s.x + (radii[i] as number)))
  const low = Math.min(...spots.map((s, i) => s.y - (radii[i] as number)))
  const shift = -(left + right) / 2
  const rise = 0.56 - low
  const at = spots.map((s) => ({ x: s.x + shift, y: s.y + rise }))

  const still = new Assembly()
  const first = at[0] as { x: number; y: number }
  const last = at[at.length - 1] as { x: number; y: number }
  still.add(plinth(0.36, 0.26, 16), PAINT.cream, [first.x, 0, -0.16], [0, 0, 0], PLASTER)
  still.add(plinth(0.36, 0.26, 16), PAINT.cream, [last.x, 0, -0.16], [0, 0, 0], PLASTER)
  const arm = at.map((s) => ({ at: [s.x, s.y, -0.18] as Vec3, r: 0.085 }))
  still.add(
    loft(
      [{ at: [first.x - 0.04, 0.1, -0.18], r: 0.13 }, ...arm, { at: [last.x + 0.04, 0.1, -0.18], r: 0.13 }],
      { sides: 10, steps: 14 * at.length, side: [0, 0, 1] },
    ),
    (_x, _y, _z, face) => (Math.floor(face / 20) % 6 === 0 ? PAINT.bark : PAINT.ochre),
  )
  at.forEach((s) => still.add(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 12).rotateX(Math.PI / 2), PAINT.bark, [s.x, s.y, -0.02]))

  const wheels = at.map((s, i) => {
    const r = radii[i] as number
    const n = counts[i] as number
    const wheel = joint(object, [s.x, s.y, 0.03])
    const rim = new THREE.Shape()
    const pitch = TAU / n
    for (let k = 0; k < n; k++) {
      const a = k * pitch
      const p = (rr: number, off: number): [number, number] => [Math.sin(a + off * pitch) * rr, Math.cos(a + off * pitch) * rr]
      const [x0, y0] = p(r - tooth * 0.5, -0.3)
      if (k === 0) rim.moveTo(x0, y0)
      else rim.lineTo(x0, y0)
      rim.lineTo(...p(r + tooth * 0.42, -0.15))
      rim.lineTo(...p(r + tooth * 0.42, 0.15))
      rim.lineTo(...p(r - tooth * 0.5, 0.3))
    }
    const tone = tones[i % tones.length] as string
    const face = new Assembly().add(cutout(rim, 0.12), tone).add(
      turned([[r * 0.74, 0], [r * 0.72, 0.03], [r * 0.4, 0.075], [0.001, 0.09]], 30).rotateX(Math.PI / 2),
      i === 1 ? PAINT.cream : PAINT.bone, [0, 0, 0.055],
    )
    for (let k = 0; k < 5; k++) {
      const leaf = smoothOutline([[0, r * 0.14], [r * 0.09, r * 0.34], [0, r * 0.6], [-r * 0.09, r * 0.34]], 4)
      face.add(cutout(leaf, 0.03), tone, [0, 0, 0.125], [0, 0, (k / 5) * TAU])
    }
    face.add(new THREE.SphereGeometry(r * 0.1, 12, 8), PAINT.gold, [0, 0, 0.14])
    const mark = outline([
      [-pitch * r * 0.22, r - tooth * 1.5], [-pitch * r * 0.18, r + tooth * 0.5], [pitch * r * 0.18, r + tooth * 0.5],
      [pitch * r * 0.22, r - tooth * 1.5],
    ])
    face.add(cutout(mark, 0.16), PAINT.crimson)
    return [wheel, face] as const
  })
  const follow = jointed(object, right - left + rise + top, [[object, still], ...wheels])

  const setAngle = (rad: number): void => {
    let angle = rad
    wheels.forEach(([wheel], i) => {
      if (i > 0) {
        const a = at[i - 1] as { x: number; y: number }
        const b = at[i] as { x: number; y: number }
        const na = counts[i - 1] as number
        const nb = counts[i] as number
        const way = Math.atan2(b.y - a.y, b.x - a.x) - Math.PI / 2
        angle = way + Math.PI - (na / nb) * (angle - way) - Math.PI / nb
      }
      wheel.rotation.z = angle
    })
    follow()
  }
  setAngle(0)
  return {
    object,
    solids: [{ x: 0, z: -0.05, half: [(right - left) / 2, 0.26], top: rise + top }],
    setAngle,
  }
}

/** Lifts water stroke by stroke. */
export interface Pump extends Prop {
  /** One full turn (0..1) is one nod: the beak goes down, lifts, and water spills into the trough. */
  setPhase(value: number): void
}

/** A bronze heron that drinks from the well and spits into its trough. */
export function pump({ color = PAINT.azure }: { color?: string } = {}): Pump {
  const object = new THREE.Group()
  const hip: Vec3 = [-0.5, 1.62, 0]
  const wellX = 0.72
  const still = new Assembly()
    .add(plinth(0.42, 0.24), PAINT.cream, [-0.5, 0, 0], [0, 0, 0], PLASTER)
    .add(
      turned([[0.44, -1.2], [0.44, 0.34], [0.5, 0.38], [0.5, 0.48], [0.3, 0.48], [0.28, 0.2], [0.001, 0.2]], 22), PAINT.cream,
      [wellX, 0, 0], [0, 0, 0], PLASTER,
    )
    .add(new THREE.CylinderGeometry(0.29, 0.29, 0.03, 20), PAINT.night, [wellX, 0.3, 0])
    .add(new THREE.CylinderGeometry(0.08, 0.08, 0.36, 12), PAINT.ochre, [wellX, 0.4, 0])
    .add(
      cutout(outline([[-0.34, 0], [-0.5, 0.42], [-0.42, 0.42], [-0.29, 0.08], [0.29, 0.08], [0.42, 0.42], [0.5, 0.42], [0.34, 0]]), 1.1),
      PAINT.ochre, [-0.5, 0.02, 0.92], [0, Math.PI / 2, 0],
    )
  for (const s of [-1, 1]) {
    still.add(rod([-0.5 + 0.1 * s, 0.1, 0.12 * s], [-0.5 + 0.02 * s, 1.0, 0.1 * s], 0.045, 0.036, 8), PAINT.ochre)
    still.add(new THREE.SphereGeometry(0.062, 10, 8), PAINT.bark, [-0.5 + 0.02 * s, 1.0, 0.1 * s])
    still.add(rod([-0.5 + 0.02 * s, 1.0, 0.1 * s], [hip[0], hip[1], 0.1 * s], 0.036, 0.05, 8), PAINT.ochre)
  }
  for (const x of [-0.95, -0.05]) still.add(
    cutout(outline([[-0.4, -0.7], [-0.5, 0.4], [0.5, 0.4], [0.4, -0.7]]), 0.05).rotateY(Math.PI / 2), PAINT.ochre,
    [x, 0.04, 0.92],
  )
  still.add(new THREE.CylinderGeometry(0.07, 0.07, 0.42, 12).rotateX(Math.PI / 2), PAINT.gold, [...hip])

  const bird = joint(object, hip)
  const plume = (s: number): THREE.Shape => smoothOutline([[0.3, 0.12 * s], [0.1, 0.24 * s], [-0.5, 0.16 * s], [-0.98, -0.1], [-0.5, -0.06], [0, -0.1]], 4)
  const neck = loft(
    [
      { at: [0.28, 0.04, 0], r: 0.15 },
      { at: [0.56, 0.3, 0], r: 0.1 },
      { at: [0.5, 0.66, 0], r: 0.072 },
      { at: [0.62, 0.98, 0], r: 0.066 },
      { at: [0.88, 1.06, 0], r: 0.095 },
      { at: [1.06, 0.98, 0], r: 0.075 },
      { at: [1.18, 0.78, 0], r: 0.034 },
      { at: [1.22, 0.42, 0], r: 0.012 },
    ],
    { sides: 11, steps: 34, side: [0, 0, 1] },
  )
  const sides = 22
  const feathers = new Assembly()
    .add(
      loft(
        [{ at: [-0.86, -0.1, 0], r: 0.03 }, { at: [-0.5, 0.0, 0], r: 0.19 }, { at: [0, 0.05, 0], r: 0.27 }, { at: [0.36, 0.08, 0], r: 0.14 }],
        { sides: 14, steps: 16, side: [0, 0, 1] },
      ),
      color,
    )
    .add(neck, (_x, _y, _z, face) => (Math.floor(face / sides) > 26 ? PAINT.gold : Math.floor(face / sides) % 6 === 5 ? PAINT.bone : color))
    .add(cutout(plume(1), 0.05), PAINT.bone, [-0.02, 0.02, 0.27], [0.12, 0, 0])
    .add(cutout(plume(1), 0.05), PAINT.bone, [-0.02, 0.02, -0.27], [-0.12, 0, 0])
    .add(cutout(outline([[0.7, 1.1], [0.3, 1.36], [0.42, 1.2], [0.12, 1.2], [0.62, 1.02]]), 0.04), PAINT.crimson)
    .add(new THREE.CylinderGeometry(0.036, 0.036, 0.205, 12).rotateX(Math.PI / 2), PAINT.lemon, [0.9, 1.09, 0])
    .add(new THREE.CylinderGeometry(0.018, 0.018, 0.216, 10).rotateX(Math.PI / 2), PAINT.night, [0.905, 1.09, 0])
    .add(new THREE.SphereGeometry(0.13, 14, 10), PAINT.iron, [-0.92, -0.12, 0])

  const plunger = joint(object, [wellX, 0, 0])
  const shaft = new Assembly()
    .add(new THREE.CylinderGeometry(0.028, 0.028, 1.3, 9).translate(0, 0.65, 0), PAINT.bone)
    .add(new THREE.TorusGeometry(0.07, 0.022, 7, 16), PAINT.gold, [0, 1.36, 0])
  const spout: Vec3 = [-0.5, 0.92, 0.36]
  still.add(
    loft(
      [{ at: [-0.5, 1.3, 0.1], r: 0.07 }, { at: [-0.5, 1.22, 0.3], r: 0.065 }, { at: [-0.5, 1.0, 0.36], r: 0.075 }, { at: [...spout], r: 0.09 }],
      { sides: 10, steps: 12 },
    ),
    PAINT.gold,
  )
  const follow = jointed(object, 3.6, [[object, still], [bird, feathers], [plunger, shaft]])
  const gush = new RingTubes({ rings: 9, sides: 10, radius: 0.1, spacing: 0.1, material: falling(WATER, 0.14, 0.8), reach: 2 })
  const pool = shaded(new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.96).rotateX(-Math.PI / 2), running(0.12, 0.24)), false)
  pool.position.set(-0.5, 0.3, 0.92)
  const foam = new Foam(5, 2)
  object.add(gush.mesh, pool, foam.mesh)
  const side = new THREE.Vector3(1, 0, 0)
  const at = new THREE.Vector3()
  const setPhase = (value: number): void => {
    const a = value * TAU
    const nod = -0.2 + 0.24 * Math.cos(a)
    bird.rotation.z = nod
    const beak = hip[1] + Math.sin(nod) * 1.22 + Math.cos(nod) * 0.42
    plunger.position.y = beak - 1.42
    plunger.position.x = hip[0] + Math.cos(nod) * 1.22 - Math.sin(nod) * 0.42
    follow()
    const pour = smoothstep(0.1, 0.8, Math.sin(a + Math.PI))
    gush.mesh.visible = pour > 0.01
    gush.along(
      0, (t, out) => out.set(spout[0], spout[1] + 0.03 - 0.12 * t - 0.54 * t * t, spout[2] + 0.5 * t), side,
      (t) => pour * (0.085 + 0.035 * t),
    )
    for (let i = 0; i < foam.count; i++) {
      const b = (i / foam.count) * TAU + 0.4
      at.set(spout[0] + Math.sin(b) * 0.13, 0.31, spout[2] + 0.52 + Math.cos(b) * 0.13)
      foam.put(i, at, pour * (0.085 + 0.02 * Math.sin(i * 2.6)))
    }
  }
  setPhase(0)
  return {
    object,
    solids: [
      { x: -0.5, z: 0.92, half: [0.5, 0.56], top: 0.5 },
      { x: -0.5, z: 0, radius: 0.4, top: 2 },
      { x: wellX, z: 0, radius: 0.5, top: 0.48 },
    ],
    setPhase,
  }
}

/** Lifts air stroke by stroke; a person can press it. */
export interface Bellows extends Prop {
  /** 0 is a full round fish, 1 is pressed flat. */
  setPress(value: number): void
  readonly grips: Grips
}

/** A leather pufferfish that breathes out through its snout when its back is pressed down. */
export function bellows({ color = PAINT.gold }: { color?: string } = {}): Bellows {
  const object = new THREE.Group()
  const base = 0.36
  const full = 0.92
  const girth = 0.54
  const stand = new Assembly()
    .add(turned([[0.64, -1.2], [0.62, 0.1], [0.48, 0.16], [0.46, 0.24], [0.56, 0.29]], 22), PAINT.cream, [0, 0, 0], [0, 0, 0], PLASTER)
    .add(turned([[0.001, 0.28], [0.58, 0.28], [0.62, 0.31], [0.58, base], [0.001, base]], 28), PAINT.bark)
    .add(
      loft(
        [
          { at: [0.4, base + 0.16, 0], r: 0.17 }, { at: [0.68, base + 0.15, 0], r: 0.13 }, { at: [0.96, base + 0.06, 0], r: 0.075 },
          { at: [1.1, base + 0.05, 0], r: 0.09 }, { at: [1.18, base + 0.05, 0], r: 0.12 },
        ],
        { sides: 12, steps: 14, side: [0, 0, 1] },
      ),
      PAINT.ochre,
    )
    .add(new THREE.CircleGeometry(0.085, 14).rotateY(Math.PI / 2), PAINT.night, [1.185, base + 0.05, 0])

  // The skin is drawn one metre high and scaled to the breath that is left in it.
  const round = (y: number): number => girth * Math.sqrt(Math.max(0, 1 - (2 * y - 1) ** 2))
  const rows = [0.06, 0.13, 0.22, 0.32, 0.42, 0.54, 0.66, 0.77, 0.87, 0.95]
  const folds = new Assembly().add(turned(rows.map((y) => [round(y), y] as const), 30, 0.9), (_x, y) => (y < 0.42 ? PAINT.bone : color))
  for (const [y, n] of [[0.5, 9], [0.78, 7]] as const) {
    for (let k = 0; k < n; k++) {
      const spike = new THREE.ConeGeometry(0.055, 0.19, 6).translate(0, 0.06, 0).rotateX(Math.PI / 2 - Math.asin(2 * y - 1)).scale(1, 1 / full, 1)
      folds.add(spike.translate(0, y, round(y)), color, [0, 0, 0], [0, ((k + (y > 0.6 ? 0.5 : 0)) / n) * TAU + 0.3, 0])
    }
  }
  const skin = joint(object, [0, base, 0])
  folds.bake(skin)

  const face = joint(object)
  const looks = new Assembly().add(
    cutout(smoothOutline([[0.06, 0.05], [-0.3, 0.3], [-0.52, 0.34], [-0.42, 0.02], [-0.5, -0.24], [-0.28, -0.2], [0.06, -0.05]], 4), 0.07),
    PAINT.coral, [-0.5, 0, 0],
  )
  for (const s of [-1, 1]) {
    looks.add(new THREE.SphereGeometry(0.12, 16, 12), PAINT.bone, [0.28, 0.1, 0.34 * s])
    looks.add(new THREE.SphereGeometry(0.066, 12, 8), PAINT.night, [0.315, 0.115, 0.405 * s])
    looks.add(
      cutout(smoothOutline([[0.06, 0], [-0.08, 0.1], [-0.25, 0.13], [-0.19, 0.01], [-0.23, -0.09], [-0.08, -0.08]], 4), 0.045), PAINT.coral,
      [-0.04, -0.02, 0.54 * s], [0, s * 0.5, 0],
    )
  }

  const lid = joint(object)
  const bar: Vec3 = [0, 0.33, 0.69]
  const yoke = new Assembly().add(turned([[0.26, -0.05], [0.28, 0], [0.2, 0.05], [0.001, 0.07]], 22), PAINT.coral)
  for (const s of [-1, 1]) {
    yoke.add(
      loft(
        [{ at: [0.15 * s, 0, 0.04], r: 0.045 }, { at: [0.2 * s, 0.25, 0.24], r: 0.04 }, { at: [0.24 * s, bar[1], bar[2]], r: 0.034 }],
        { sides: 8, steps: 8 },
      ),
      PAINT.wood,
    )
  }
  yoke.add(
    turned(
      [[0.001, -0.34], [0.05, -0.32], [0.055, -0.27], [0.036, -0.22], [0.036, 0.22], [0.055, 0.27], [0.05, 0.32], [0.001, 0.34]], 12,
    ).rotateZ(Math.PI / 2),
    PAINT.bone, bar,
  )
  const follow = jointed(object, 2, [[object, stand], [face, looks], [lid, yoke]])
  const setPress = (value: number): void => {
    const pressed = clamp(value, 0, 1)
    const h = full * lerp(1, 0.3, pressed)
    const wide = lerp(1, 1.3, pressed)
    skin.scale.set(wide, h, wide)
    face.scale.set(wide, 1, wide)
    face.position.y = base + h * 0.56
    lid.position.y = base + h * 0.95
    follow()
  }
  setPress(0)
  return {
    object,
    solids: [
      { x: 0, z: 0, radius: 0.64, top: base + full },
      { x: -0.94, z: 0, half: [0.32, 0.1], top: base + full * 0.85 },
      { x: 0.92, z: 0, half: [0.28, 0.13], top: base + 0.24 },
    ],
    grips: { right: anchor(lid, [0.16, bar[1], bar[2]]), left: anchor(lid, [-0.16, bar[1], bar[2]]) },
    setPress,
  }
}
