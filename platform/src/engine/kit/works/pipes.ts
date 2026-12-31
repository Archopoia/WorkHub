import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import type { LocalSolid, Prop } from '@/engine/kit/prop'
import { turned } from '@/engine/kit/shapes'
import { ink } from '@/engine/render/InkMaterial'
import { clamp, lerp, smoothstep } from '@/world/noise'
import { anchor, Assembly, cutout, joint, loft, outline, PLASTER, petal, plinth, rod, smoothOutline, TAU, type Grips, type Vec3 } from './parts'
import { falling, RingTubes } from './stream'

/** Machines that pass water and motion along: pipes, waterwheel, gears, pump, bellows. */

export interface PipeRun extends Prop {
  /** 0 is still; with water inside, the dragonfly wings on the pipe lift and whirl. */
  setFlow(value: number): void
}

/** A bronze pipe through `points`, rounded at the bends, carried on stone cradles wherever it hangs free. */
export function pipeRun({ points, radius = 0.16, color = PAINT.jade }: { points: readonly Vec3[]; radius?: number; color?: string }): PipeRun {
  const object = new THREE.Group()
  const bend = radius * 2.6
  const path = new THREE.CurvePath<THREE.Vector3>()
  const p = points.map((q) => new THREE.Vector3(...q))
  let from = (p[0] as THREE.Vector3).clone()
  const straights: Array<{ a: THREE.Vector3; b: THREE.Vector3 }> = []
  for (let i = 1; i < p.length; i++) {
    const here = p[i] as THREE.Vector3
    const next = p[i + 1]
    const way = here.clone().sub(from).normalize()
    if (!next) {
      straights.push({ a: from, b: here })
      path.add(new THREE.LineCurve3(from, here))
      break
    }
    const cut = Math.min(bend, here.distanceTo(from) * 0.48, here.distanceTo(next) * 0.48)
    const start = here.clone().addScaledVector(way, -cut)
    const end = here.clone().addScaledVector(next.clone().sub(here).normalize(), cut)
    straights.push({ a: from, b: start })
    path.add(new THREE.LineCurve3(from, start))
    path.add(new THREE.QuadraticBezierCurve3(start, here, end))
    from = end
  }
  const still = new Assembly()
  const collar = turned([[radius, -0.09], [radius * 1.34, -0.075], [radius * 1.34, 0.075], [radius, 0.09]], 14)
  const up = new THREE.Vector3(0, 1, 0)
  const turnOf = (way: THREE.Vector3): Vec3 => {
    const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, way))
    return [e.x, e.y, e.z]
  }
  for (const curve of path.curves) {
    const bent = curve instanceof THREE.QuadraticBezierCurve3
    still.add(new THREE.TubeGeometry(curve, bent ? 9 : 1, radius, 12, false), color)
    if (bent) for (const t of [0, 1]) still.add(collar, PAINT.ochre, curve.getPoint(t).toArray(), turnOf(curve.getTangent(t)))
  }
  for (const end of [0, 1]) {
    const at = end === 0 ? (p[0] as THREE.Vector3) : (p[p.length - 1] as THREE.Vector3)
    still.add(collar, PAINT.ochre, at.toArray(), turnOf(end === 0 ? path.curves[0]?.getTangent(0) ?? up : path.curves[path.curves.length - 1]?.getTangent(1) ?? up))
  }
  const spots: Array<{ at: THREE.Vector3; way: THREE.Vector3 }> = []
  const solids: LocalSolid[] = []
  for (const { a, b } of straights) {
    const long = a.distanceTo(b)
    const way = b.clone().sub(a).normalize()
    const level = Math.abs(way.y) < 0.3
    if (level && Math.min(a.y, b.y) > radius * 1.4) {
      const n = Math.max(1, Math.round(long / 2.6))
      for (let i = 0; i < n; i++) {
        const at = a.clone().lerp(b, (i + 0.5) / n)
        const w = radius * 1.5
        const cup = at.y - radius * 0.7
        const foot = turned([[w * 1.45, -1.2], [w * 1.4, 0.04], [w * 0.8, cup * 0.45], [w * 0.85, cup * 0.75], [w * 1.25, cup], [w * 1.25, cup + radius * 0.6], [0.001, cup + radius * 0.6]], 14)
        still.add(foot, PAINT.cream, [at.x, 0, at.z], [0, 0, 0], PLASTER)
      }
    }
    if (level && long > 0.5) {
      const mid = a.clone().add(b).multiplyScalar(0.5)
      const top = Math.max(a.y, b.y) + radius
      solids.push({ x: mid.x, z: mid.z, half: [radius * 1.2, long / 2], yaw: Math.atan2(way.x, way.z), bottom: Math.min(a.y, b.y) - radius < 1.75 ? -4 : Math.min(a.y, b.y) - radius, top, walkable: true })
    } else if (!level) {
      const mid = a.clone().add(b).multiplyScalar(0.5)
      solids.push({ x: mid.x, z: mid.z, radius: radius * 1.2 + (Math.hypot(b.x - a.x, b.z - a.z) / 2), top: Math.max(a.y, b.y) })
    }
    const n = Math.max(long > radius * 6 ? 1 : 0, Math.round(long / 2.1))
    for (let i = 0; i < n; i++) spots.push({ at: a.clone().lerp(b, (i + (n === 1 ? 0.5 : 0.72)) / (n === 1 ? 1 : n + 0.44)), way })
  }
  const lift = radius * 1.75
  for (const s of spots) {
    const out = perch(s.way)
    const foot = s.at.clone().addScaledVector(out, radius * 0.8)
    const tip = s.at.clone().addScaledVector(out, lift)
    still.add(rod(foot.toArray(), tip.toArray(), radius * 0.36, radius * 0.18, 10), PAINT.ochre)
  }
  still.bake(object)

  const blades = Math.max(1, spots.length)
  const wings = new THREE.InstancedMesh(dragonfly(radius), ink({ local: true, vertexColors: true, side: THREE.DoubleSide }), blades)
  const box = new THREE.Box3().setFromPoints(p)
  wings.boundingSphere = box.getBoundingSphere(new THREE.Sphere())
  wings.boundingSphere.radius += radius * 6
  wings.visible = spots.length > 0
  object.add(wings)
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const spin = new THREE.Quaternion()
  const size = new THREE.Vector3(1, 1, 1)
  const at = new THREE.Vector3()
  const rest = spots.map((s) => new THREE.Quaternion().setFromUnitVectors(up, perch(s.way)))
  let flow = 0
  const turn = spots.map((_, i) => i * 2.1)
  const pose = (): void => {
    spots.forEach((s, i) => {
      const out = perch(s.way)
      at.copy(s.at).addScaledVector(out, lift + radius * 0.5 * smoothstep(0, 0.5, flow))
      q.copy(rest[i] as THREE.Quaternion).multiply(spin.setFromAxisAngle(up, turn[i] as number))
      wings.setMatrixAt(i, m.compose(at, q, size))
    })
    wings.instanceMatrix.needsUpdate = true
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
      for (let i = 0; i < turn.length; i++) turn[i] = (turn[i] as number) + dt * flow * 9
      pose()
    },
  }
}

/** The side of a pipe on which its wings sit: on top, or on the front of a standing pipe. */
function perch(way: THREE.Vector3): THREE.Vector3 {
  const out = Math.abs(way.y) < 0.7 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(0, 0, 1)
  return out.addScaledVector(way, -out.dot(way)).normalize()
}

/** Four wings around a knob, turning about y. */
function dragonfly(radius: number): THREE.BufferGeometry {
  const root = new Assembly()
  const wing = petal({ length: radius * 2.5, width: radius * 1.15, curl: -0.12, cup: 0.35, thick: radius * 0.1, blunt: 2.2 })
  for (let k = 0; k < 4; k++) root.add(wing, k === 0 ? PAINT.crimson : PAINT.lemon, [0, 0, 0], [0, (k * Math.PI) / 2, 0.28])
  root.add(turned([[radius * 0.3, -radius * 0.25], [radius * 0.36, 0], [radius * 0.2, radius * 0.3], [0.001, radius * 0.4]], 10), PAINT.gold)
  return (root.bake().children[0] as THREE.Mesh).geometry
}

export interface Waterwheel extends Prop {
  /** Radians per second; positive goes with water that runs towards +z underneath. */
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
  still.bake(object)

  const wheel = joint(object, [0, axle, 0])
  const half = width / 2
  const scoops = 10
  const board = scallopedRing(radius * 0.76, radius, scoops * 2)
  const star = starfish(radius * 0.86)
  const scoop = cutout(outline([[0.02, 0.74], [0.1, 0.86], [0.18, 0.94], [0.31, 1.02], [0.29, 0.97], [0.16, 0.86], [0.08, 0.74]].map(([x, y]) => [(x as number) * radius, (y as number) * radius] as const)), width - 0.08).rotateY(-Math.PI / 2)
  const moving = new Assembly().add(new THREE.CylinderGeometry(0.075, 0.075, out * 2, 12).rotateZ(Math.PI / 2), PAINT.bark)
  for (const s of [-1, 1]) {
    moving.add(cutout(board, 0.07, 4).rotateY(-Math.PI / 2), PAINT.ochre, [s * (half - 0.035), 0, 0])
    moving.add(cutout(star, 0.12, 4).rotateY(-Math.PI / 2), color, [s * (half - 0.05), 0, 0])
    moving.add(turned([[radius * 0.2, 0], [radius * 0.2, 0.05], [radius * 0.12, 0.09], [0.001, 0.1]], 16).rotateZ(-s * Math.PI / 2), PAINT.gold, [s * (half + 0.01), 0, 0])
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU
      for (const d of [0.34, 0.5, 0.64]) {
        const lean = a + bow(d / 0.86)
        moving.add(new THREE.SphereGeometry(radius * (0.056 - d * 0.036), 8, 6), PAINT.bone, [s * (half + 0.012), Math.cos(lean) * d * radius, Math.sin(lean) * d * radius])
      }
    }
  }
  for (let i = 0; i < scoops; i++) moving.add(scoop, i === 0 ? PAINT.lemon : PAINT.bone, [0, 0, 0], [(i / scoops) * TAU, 0, 0])
  moving.bake(wheel)
  let speed = 0
  return {
    object,
    solids: [
      { x: 0, z: 0, half: [half, radius * 0.8], bottom: 0.1, top: axle + radius },
      { x: -out, z: 0, half: [0.3, radius * 0.95], top: axle + radius * 0.5 },
      { x: out, z: 0, half: [0.3, radius * 0.95], top: axle + radius * 0.5 },
    ],
    setSpeed(value) {
      speed = value
    },
    update(dt) {
      wheel.rotation.x -= speed * dt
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
  still.add(loft([{ at: [first.x - 0.04, 0.1, -0.18], r: 0.13 }, ...arm, { at: [last.x + 0.04, 0.1, -0.18], r: 0.13 }], { sides: 10, steps: 14 * at.length, side: [0, 0, 1] }), (_x, _y, _z, face) => (Math.floor(face / 20) % 6 === 0 ? PAINT.bark : PAINT.ochre))
  at.forEach((s) => still.add(new THREE.CylinderGeometry(0.06, 0.06, 0.34, 12).rotateX(Math.PI / 2), PAINT.bark, [s.x, s.y, -0.02]))
  still.bake(object)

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
    const face = new Assembly().add(cutout(rim, 0.12), tone).add(turned([[r * 0.74, 0], [r * 0.72, 0.03], [r * 0.4, 0.075], [0.001, 0.09]], 30).rotateX(Math.PI / 2), i === 1 ? PAINT.cream : PAINT.bone, [0, 0, 0.055])
    for (let k = 0; k < 5; k++) {
      const leaf = smoothOutline([[0, r * 0.14], [r * 0.09, r * 0.34], [0, r * 0.6], [-r * 0.09, r * 0.34]], 4)
      face.add(cutout(leaf, 0.03), tone, [0, 0, 0.125], [0, 0, (k / 5) * TAU])
    }
    face.add(new THREE.SphereGeometry(r * 0.1, 12, 8), PAINT.gold, [0, 0, 0.14])
    const mark = outline([[-pitch * r * 0.22, r - tooth * 1.5], [-pitch * r * 0.18, r + tooth * 0.5], [pitch * r * 0.18, r + tooth * 0.5], [pitch * r * 0.22, r - tooth * 1.5]])
    face.add(cutout(mark, 0.16), PAINT.crimson)
    face.bake(wheel)
    return wheel
  })

  const setAngle = (rad: number): void => {
    let angle = rad
    wheels.forEach((wheel, i) => {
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
  }
  setAngle(0)
  return {
    object,
    solids: [{ x: 0, z: -0.05, half: [(right - left) / 2, 0.26], top: rise + top }],
    setAngle,
  }
}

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
    .add(turned([[0.44, -1.2], [0.44, 0.34], [0.5, 0.38], [0.5, 0.48], [0.3, 0.48], [0.28, 0.2], [0.001, 0.2]], 22), PAINT.cream, [wellX, 0, 0], [0, 0, 0], PLASTER)
    .add(new THREE.CylinderGeometry(0.29, 0.29, 0.03, 20), PAINT.night, [wellX, 0.3, 0])
    .add(new THREE.CylinderGeometry(0.08, 0.08, 0.36, 12), PAINT.ochre, [wellX, 0.4, 0])
    .add(cutout(outline([[-0.34, 0], [-0.5, 0.42], [-0.42, 0.42], [-0.29, 0.08], [0.29, 0.08], [0.42, 0.42], [0.5, 0.42], [0.34, 0]]), 1.1), PAINT.ochre, [-0.5, 0.02, 0.92], [0, Math.PI / 2, 0])
  for (const s of [-1, 1]) {
    still.add(rod([-0.5 + 0.1 * s, 0.1, 0.12 * s], [-0.5 + 0.02 * s, 1.0, 0.1 * s], 0.045, 0.036, 8), PAINT.ochre)
    still.add(new THREE.SphereGeometry(0.062, 10, 8), PAINT.bark, [-0.5 + 0.02 * s, 1.0, 0.1 * s])
    still.add(rod([-0.5 + 0.02 * s, 1.0, 0.1 * s], [hip[0], hip[1], 0.1 * s], 0.036, 0.05, 8), PAINT.ochre)
  }
  for (const x of [-0.95, -0.05]) still.add(cutout(outline([[-0.4, -0.7], [-0.5, 0.4], [0.5, 0.4], [0.4, -0.7]]), 0.05).rotateY(Math.PI / 2), PAINT.ochre, [x, 0.04, 0.92])
  still.add(new THREE.CylinderGeometry(0.07, 0.07, 0.42, 12).rotateX(Math.PI / 2), PAINT.gold, [...hip])
  still.bake(object)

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
  new Assembly()
    .add(loft([{ at: [-0.86, -0.1, 0], r: 0.03 }, { at: [-0.5, 0.0, 0], r: 0.19 }, { at: [0, 0.05, 0], r: 0.27 }, { at: [0.36, 0.08, 0], r: 0.14 }], { sides: 14, steps: 16, side: [0, 0, 1] }), color)
    .add(neck, (_x, _y, _z, face) => (Math.floor(face / sides) > 26 ? PAINT.gold : Math.floor(face / sides) % 6 === 5 ? PAINT.bone : color))
    .add(cutout(plume(1), 0.05), PAINT.bone, [-0.02, 0.02, 0.27], [0.12, 0, 0])
    .add(cutout(plume(1), 0.05), PAINT.bone, [-0.02, 0.02, -0.27], [-0.12, 0, 0])
    .add(cutout(outline([[0.7, 1.1], [0.3, 1.36], [0.42, 1.2], [0.12, 1.2], [0.62, 1.02]]), 0.04), PAINT.crimson)
    .add(new THREE.CylinderGeometry(0.036, 0.036, 0.205, 12).rotateX(Math.PI / 2), PAINT.lemon, [0.9, 1.09, 0])
    .add(new THREE.CylinderGeometry(0.018, 0.018, 0.216, 10).rotateX(Math.PI / 2), PAINT.night, [0.905, 1.09, 0])
    .add(new THREE.SphereGeometry(0.13, 14, 10), PAINT.iron, [-0.92, -0.12, 0])
    .bake(bird)

  const plunger = joint(object, [wellX, 0, 0])
  new Assembly()
    .add(new THREE.CylinderGeometry(0.028, 0.028, 1.3, 9).translate(0, 0.65, 0), PAINT.bone)
    .add(new THREE.TorusGeometry(0.07, 0.022, 7, 16), PAINT.gold, [0, 1.36, 0])
    .bake(plunger)
  const spout: Vec3 = [-0.5, 0.92, 0.36]
  new Assembly()
    .add(loft([{ at: [-0.5, 1.3, 0.1], r: 0.07 }, { at: [-0.5, 1.22, 0.3], r: 0.065 }, { at: [-0.5, 1.0, 0.36], r: 0.075 }, { at: [...spout], r: 0.09 }], { sides: 10, steps: 12 }), PAINT.gold)
    .bake(object)
  const gush = new RingTubes({ rings: 8, sides: 9, radius: 0.06, spacing: 0.12, material: falling(undefined, 0.07), reach: 2 })
  object.add(gush.mesh)
  const side = new THREE.Vector3(1, 0, 0)
  const setPhase = (value: number): void => {
    const a = value * TAU
    const nod = -0.2 + 0.24 * Math.cos(a)
    bird.rotation.z = nod
    const beak = hip[1] + Math.sin(nod) * 1.22 + Math.cos(nod) * 0.42
    plunger.position.y = beak - 1.42
    plunger.position.x = hip[0] + Math.cos(nod) * 1.22 - Math.sin(nod) * 0.42
    const pour = smoothstep(0.1, 0.8, Math.sin(a + Math.PI))
    gush.mesh.visible = pour > 0.01
    if (gush.mesh.visible) gush.along(0, (t, out) => out.set(spout[0], spout[1] + 0.03 - t * 0.8, spout[2] + 0.1 * t), side, (t) => 0.065 * pour * (1 - 0.25 * t))
  }
  setPhase(0)
  return {
    object,
    solids: [
      { x: -0.5, z: 0.45, half: [0.5, 1.0], top: 0.5 },
      { x: -0.5, z: 0, radius: 0.4, top: 2 },
      { x: wellX, z: 0, radius: 0.5, top: 0.48 },
    ],
    setPhase,
  }
}

export interface Bellows extends Prop {
  /** 0 is a full round fish, 1 is pressed flat. */
  setPress(value: number): void
  readonly grips: Grips
}

/** A leather pufferfish that breathes out through its mouth when its back is pressed down. */
export function bellows({ color = PAINT.gold }: { color?: string } = {}): Bellows {
  const object = new THREE.Group()
  const base = 0.3
  const ribs = 5
  const full = 0.66
  const long = 0.62
  const still = new Assembly()
    .add(turned([[0.62, -1.2], [0.6, 0.1], [0.5, 0.16], [0.48, base - 0.06], [0.56, base]], 20), PAINT.cream, [0, 0, 0], [0, 0, 0], PLASTER)
    .add(turned([[0.001, 0], [0.6, 0], [0.64, 0.03], [0.6, 0.07], [0.001, 0.07]], 28), PAINT.bark, [0, base, 0])
    .add(loft([{ at: [0.5, base + 0.1, 0], r: 0.13 }, { at: [0.78, base + 0.12, 0], r: 0.085 }, { at: [1.02, base + 0.04, 0], r: 0.06 }, { at: [1.16, base + 0.02, 0], r: 0.085 }], { sides: 11, steps: 12, side: [0, 0, 1] }), PAINT.ochre)
    .add(cutout(outline([[-0.52, 0.02], [-0.98, 0.34], [-0.86, 0.06], [-0.98, -0.2]]), 0.06), PAINT.ochre, [0, base + 0.1, 0])
  still.bake(object)
  const fold = (i: number): number => Math.sin(((i + 0.6) / (ribs + 0.4)) * Math.PI * 0.62 + 0.62) * long
  const skin = joint(object, [0, base + 0.06, 0])
  const folds = new Assembly()
  for (let i = 0; i < ribs; i++) {
    const r0 = fold(i - 0.5)
    const r1 = fold(i + 0.5)
    const wide = Math.max(r0, r1) * 1.02
    folds.add(turned([[r0 * 0.86, i / ribs], [wide, (i + 0.5) / ribs], [r1 * 0.86, (i + 1) / ribs]], 26, 0.3), i % 2 === 0 ? color : PAINT.lemon)
    for (let k = 0; k < 8; k++) {
      const a = ((k + (i % 2) * 0.5) / 8) * TAU
      folds.add(new THREE.ConeGeometry(0.035, 0.13, 5).rotateX(Math.PI / 2).translate(0, 0, wide + 0.045), PAINT.bark, [0, (i + 0.5) / ribs, 0], [0, a, 0])
    }
  }
  folds.bake(skin)
  const lid = joint(object)
  const capR = fold(ribs - 0.5)
  const back = new Assembly()
    .add(turned([[capR * 0.86, -0.02], [capR * 0.95, 0.02], [capR * 0.8, 0.09], [capR * 0.4, 0.14], [0.001, 0.15]], 26), PAINT.coral)
    .add(rod([-0.24, 0.1, 0], [-0.24, 0.3, 0], 0.028), PAINT.bark)
    .add(rod([0.24, 0.1, 0], [0.24, 0.3, 0], 0.028), PAINT.bark)
    .add(turned([[0.001, -0.3], [0.036, -0.29], [0.04, -0.24], [0.028, -0.18], [0.034, 0], [0.028, 0.18], [0.04, 0.24], [0.036, 0.29], [0.001, 0.3]], 10).rotateZ(Math.PI / 2), PAINT.bone, [0, 0.31, 0])
  for (const s of [-1, 1]) {
    back.add(new THREE.SphereGeometry(0.095, 14, 10), PAINT.bone, [capR * 0.52, 0.09, 0.2 * s])
    back.add(new THREE.SphereGeometry(0.05, 12, 8), PAINT.night, [capR * 0.52 + 0.055, 0.1, 0.225 * s])
  }
  back.bake(lid)
  const setPress = (value: number): void => {
    const h = full * lerp(1, 0.22, clamp(value, 0, 1))
    skin.scale.set(lerp(1, 1.1, value), h, lerp(1, 1.1, value))
    lid.position.y = base + 0.06 + h
  }
  setPress(0)
  return {
    object,
    solids: [{ x: 0, z: 0, radius: 0.64, top: base + 0.4 }],
    grips: { right: anchor(lid, [0.16, 0.31, 0]), left: anchor(lid, [-0.16, 0.31, 0]) },
    setPress,
  }
}
