import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import type { LocalSolid, Prop } from '@/engine/kit/prop'
import { creased } from '@/engine/kit/rocks'
import { turned } from '@/engine/kit/shapes'
import { ink } from '@/engine/render/InkMaterial'
import { clamp, lerp, smoothstep } from '@/world/noise'
import {
  anchor, Assembly, cutout, joint, loft, outline, petal, PLASTER, plinth, rod, scallop, scallopRib, shaded, smoothOutline, TAU,
  tusk, twistOf, type Grips, type Knot, type Vec3,
} from './parts'
import { jointed } from './stream'

/** Machines that talk over a distance: heliograph, lamp, semaphore, horn, gong. */

/** Sends flashes to a far place that the operator has to aim at. */
export interface Heliograph extends Prop {
  /** Turns the mirror (0 looks along +z, positive towards +x) and tilts it (positive looks up). */
  aim(yaw: number, pitch: number): void
  /** 0 the shell is shut, 1 its lid stands wide open. */
  setShutter(value: number): void
  /** Sunlight on the mirror; only seen while the shell is open. */
  setFlash(on: boolean): void
  readonly grips: Grips
  /** The spot behind the mirror where the operator stands, turning with it and facing the same way. */
  readonly stand: THREE.Object3D
}

/** A mirror pearl in a scallop, on top of a tower that is a conch: its spiral is a stair people can climb. `height` is the platform. */
export function heliograph({ height = 3.6, color = PAINT.coral }: { height?: number; color?: string } = {}): Heliograph {
  const object = new THREE.Group()
  const steps = Math.max(4, Math.round(height / 0.18))
  const rise = height / steps
  const inner = 1.55
  const outer = 2.5
  const from = 0.7
  const sweep = Math.min(5.6, steps * 0.3)
  const solids: LocalSolid[] = [{ x: 0, z: 0, radius: inner, top: height, walkable: true }, { x: 0, z: 0, radius: 0.42, bottom: height, top: height + 2.2 }]
  const still = new Assembly()
    .add(
      turned([[inner + 0.18, -1.5], [inner + 0.1, 0.1], [inner, height - 0.3], [inner + 0.02, height - 0.24]], 36), PAINT.cream,
      [0, 0, 0], [0, 0, 0], { pattern: 'stone', scale: 0.4, local: false },
    )
    .add(
      spiralStair({ inner: inner - 0.05, outer, from, sweep, steps, rise }), PAINT.cream, [0, 0, 0], [0, 0, 0],
      { pattern: 'stone', scale: 0.4, local: false },
    )
    .add(
      turned([[inner - 0.05, height - 0.3], [inner + 0.13, height - 0.24], [inner + 0.13, height - 0.03], [inner + 0.02, height], [0.001, height]], 36),
      (_x, _y, z, face) => (face >= 0 && Math.hypot(_x, z) < inner - 0.4 ? PAINT.sand : color),
    )
  for (let i = 0; i < steps; i++) {
    const a = from + ((i + 0.5) / steps) * sweep
    const top = (i + 1) * rise
    const mid = (inner + outer) / 2
    solids.push({ x: Math.sin(a) * mid, z: Math.cos(a) * mid, half: [((sweep / steps) * mid) / 2 + 0.06, (outer - inner) / 2], yaw: a, top, walkable: true })
    if (i % 3 !== 1) continue
    const big = lerp(0.2, 0.36, i / steps)
    still.add(
      new THREE.ConeGeometry(big * 0.42, big * 2, 10).translate(0, big * 0.7, 0).rotateX(Math.PI / 2 - 0.35), color,
      [Math.sin(a) * (outer - 0.04), top - 0.16, Math.cos(a) * (outer - 0.04)], [0, a, 0],
    )
  }
  for (const [a, y] of [[-0.5, 1.5], [0.35, 2.2], [1.5, 2.9]] as const) {
    if (y > height - 0.6) continue
    const r = inner + 0.05
    still.add(new THREE.TorusGeometry(0.24, 0.05, 8, 22), PAINT.gold, [Math.sin(a) * r, y, Math.cos(a) * r], [0, a, 0])
    still.add(new THREE.CylinderGeometry(0.23, 0.23, 0.05, 20).rotateX(Math.PI / 2), PAINT.night, [Math.sin(a) * r, y, Math.cos(a) * r], [0, a, 0])
  }

  const table = joint(object, [0, height, 0])
  const eye = 1.52
  const size = 0.74
  const fork = new Assembly()
    .add(turned([[0.46, 0], [0.44, 0.08], [0.2, 0.16], [0.13, 0.4], [0.16, 0.52]], 18), PAINT.ochre)
    .add(
      loft(
        [
          { at: [-size - 0.12, eye, 0], r: 0.055 }, { at: [-size - 0.1, eye - 0.5, 0], r: 0.065 }, { at: [0, 0.52, 0], r: 0.1 },
          { at: [size + 0.1, eye - 0.5, 0], r: 0.065 }, { at: [size + 0.12, eye, 0], r: 0.055 },
        ],
        { sides: 10, steps: 26, side: [0, 0, 1] },
      ),
      PAINT.gold,
    )
    .add(new THREE.SphereGeometry(0.1, 12, 9), PAINT.bark, [-size - 0.12, eye, 0])
    .add(new THREE.SphereGeometry(0.1, 12, 9), PAINT.bark, [size + 0.12, eye, 0])
  const head = joint(table, [0, eye, 0])
  const shell = scallop(size)
  const ear = cutout(
    outline([[-0.34, 0.92], [0.34, 0.92], [0.22, 0.58], [-0.22, 0.58]].map(([x, y]) => [(x as number) * size, (y as number) * size] as const)),
    0.04,
  )
  const dish = new Assembly()
    .add(shell, (_x, _y, _z, face) => (scallopRib(face) % 2 === 0 ? color : PAINT.bone), [0, 0, 0], [0, 0, 0], { side: THREE.DoubleSide })
    .add(turned([[0.56, 0.0], [0.6, 0.05], [0.56, 0.09], [0.5, 0.07]], 32).rotateX(Math.PI / 2), PAINT.gold, [0, 0, 0.02])
    .add(ear, PAINT.ochre, [0, 0, -0.03])
    .add(new THREE.CylinderGeometry(0.09, 0.09, size * 0.7, 12).rotateZ(Math.PI / 2), PAINT.bark, [0, size * 0.92, 0])
    .add(rod([-0.34, -0.2, -0.16], [-0.34, -0.22, -0.46], 0.026), PAINT.bark)
    .add(rod([0.34, -0.2, -0.16], [0.34, -0.22, -0.46], 0.026), PAINT.bark)
    .add(rod([-0.44, -0.22, -0.46], [0.44, -0.22, -0.46], 0.034, 0.034, 10), PAINT.bone)
  const glass = new THREE.CylinderGeometry(0.54, 0.54, 0.03, 32).rotateX(Math.PI / 2)
  const calm = ink({ color: PAINT.sky, local: true, hatch: 0.3, glow: 0.4 })
  const blaze = ink({ color: PAINT.bone, local: true, glow: 1 })
  const mirror = shaded(new THREE.Mesh(glass, calm))
  mirror.position.z = 0.09
  head.add(mirror)
  const glint = joint(head, [0, 0, 0.11])
  new Assembly()
    .add(cutout(outline([[-0.34, 0.02], [0.02, 0.38], [0.14, 0.38], [-0.34, -0.1]]), 0.008), PAINT.bone, [0, 0, 0], [0, 0, 0], { glow: 1 })
    .add(cutout(outline([[-0.3, -0.24], [0.28, 0.34], [0.32, 0.3], [-0.26, -0.28]]), 0.008), PAINT.bone, [0, 0, 0], [0, 0, 0], { glow: 1 })
    .bake(glint)
  const lid = joint(head, [0, size * 0.92, 0.02])
  const cover = new Assembly()
    .add(
      scallop(size).rotateY(Math.PI).translate(0, -size * 0.92, 0.1),
      (_x, _y, _z, face) => (scallopRib(face) % 2 === 0 ? color : PAINT.bone), [0, 0, 0], [0, 0, 0], { side: THREE.DoubleSide },
    )
    .add(ear, PAINT.ochre, [0, -size * 0.92, 0.13])
  const follow = jointed(object, height + 4, [[object, still], [table, fork], [head, dish], [lid, cover]])
  const burst = joint(head, [0, 0, 0.13])
  burst.add(rays(PAINT.lemon, 0.66, 2.5, 0.17))

  let shutter = 0
  let flash = false
  const show = (): void => {
    lid.rotation.x = -shutter * 1.9
    follow()
    const open = smoothstep(0.15, 0.6, shutter)
    const on = flash && open > 0
    mirror.material = on ? blaze : calm
    glint.visible = !on
    burst.visible = on
    burst.scale.setScalar(Math.max(0.05, open))
  }
  show()
  return {
    object,
    solids,
    grips: { right: anchor(head, [-0.3, -0.22, -0.48]), left: anchor(head, [0.3, -0.22, -0.48]) },
    stand: anchor(table, [0, 0, -0.92]),
    aim(yaw, pitch) {
      table.rotation.y = yaw
      head.rotation.x = -pitch
      follow()
    },
    setShutter(value) {
      shutter = clamp(value, 0, 1)
      show()
    },
    setFlash(on) {
      flash = on
      show()
    },
  }
}

/**
 * A star of rays around a light, from `near` to `far` metres out and `wide` at the root to either side. Like
 * the rays in a drawing it always lies in the picture plane, just in front of the light, from wherever one looks.
 */
function rays(color: string, near: number, far: number, wide: number): THREE.Mesh {
  const star = new Assembly()
  for (let i = 0; i < 12; i++) {
    const small = i % 3 === 0 ? 1 : 0.68
    star.add(
      cutout(outline([[-wide * small, near], [wide * small, near], [0, lerp(near, far, i % 3 === 0 ? 1 : 0.5)]]), 0.01), color,
      [0, 0, 0], [0, 0, (i / 12) * TAU], { glow: 1, line: 0.5 },
    )
  }
  const mesh = star.bake().children[0] as THREE.Mesh
  mesh.castShadow = mesh.receiveShadow = false
  const at = new THREE.Vector3()
  const eye = new THREE.Vector3()
  const turn = new THREE.Quaternion()
  const size = new THREE.Vector3()
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    // The turn below overwrites the world matrix, so every picture starts again from the true place.
    mesh.updateMatrixWorld(true)
    const world = mesh.matrixWorld
    size.setScalar(world.getMaxScaleOnAxis())
    at.setFromMatrixPosition(world)
    at.addScaledVector(eye.setFromMatrixPosition(camera.matrixWorld).sub(at).normalize(), near * 0.8 * size.x)
    world.compose(at, turn.setFromRotationMatrix(camera.matrixWorld), size)
  }
  return mesh
}

/** Solid winding stair around the y axis; angles are measured from +z towards +x. */
function spiralStair({
  inner, outer, from, sweep, steps, rise,
}: { inner: number; outer: number; from: number; sweep: number; steps: number; rise: number }): THREE.BufferGeometry {
  const position: number[] = []
  const cuts = 3
  const quad = (a: Vec3, b: Vec3, c: Vec3, d: Vec3): void => void position.push(...a, ...b, ...c, ...a, ...c, ...d)
  const at = (a: number, r: number, y: number): Vec3 => [Math.sin(a) * r, y, Math.cos(a) * r]
  const low = -1.5
  for (let i = 0; i < steps; i++) {
    const top = (i + 1) * rise
    const a0 = from + (i / steps) * sweep
    const a1 = from + ((i + 1) / steps) * sweep
    quad(at(a0, inner, i === 0 ? low : top - rise), at(a0, outer, i === 0 ? low : top - rise), at(a0, outer, top), at(a0, inner, top))
    for (let c = 0; c < cuts; c++) {
      const p = lerp(a0, a1, c / cuts)
      const q = lerp(a0, a1, (c + 1) / cuts)
      quad(at(p, outer, low), at(q, outer, low), at(q, outer, top), at(p, outer, top))
      quad(at(p, outer, top), at(q, outer, top), at(q, inner, top), at(p, inner, top))
    }
    if (i === steps - 1) quad(at(a1, outer, low), at(a1, inner, low), at(a1, inner, top), at(a1, outer, top))
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  return creased(g, 0.4)
}

/** Says one thing in one of a few colours. */
export interface SignalLamp extends Prop {
  setOn(on: boolean): void
  /** One of the colours the lamp was built with. */
  setColor(color: string): void
}

/** An anglerfish standing on its tail, fishing for ships with a lantern. */
export function signalLamp({
  color = PAINT.lavender, colors = [PAINT.lemon, PAINT.coral, PAINT.leaf],
}: { color?: string; colors?: readonly string[] } = {}): SignalLamp {
  const object = new THREE.Group()
  const still = new Assembly()
    .add(plinth(0.42, 0.28), PAINT.cream, [0, 0, 0], [0, 0, 0], PLASTER)
    .add(
      cutout(smoothOutline([[0, 0.16], [0.42, 0.3], [0.5, 0.62], [0.2, 0.56], [0.12, 0.78], [-0.12, 0.78], [-0.2, 0.56], [-0.5, 0.62], [-0.42, 0.3]], 4), 0.08),
      PAINT.ochre,
    )
    .add(
      loft(
        [
          { at: [0, 0.5, 0], r: 0.09 },
          { at: [0, 0.82, -0.05], r: 0.18, wide: 1.1 },
          { at: [0, 1.2, -0.05], r: 0.4, wide: 1.15 },
          { at: [0, 1.62, 0.02], r: 0.42, wide: 1.15 },
          { at: [0, 1.92, 0.08], r: 0.24, wide: 1.3 },
          { at: [0, 2.02, 0.1], r: 0.06, wide: 1.6 },
        ],
        { sides: 16, steps: 24 },
      ),
      (_x, y) => (y < 0.98 ? PAINT.bone : color),
    )
    .add(
      cutout(smoothOutline([[-0.36, 0.02], [0, 0.17], [0.36, 0.02], [0.3, -0.13], [0, -0.2], [-0.3, -0.13]], 5), 0.12),
      PAINT.night, [0, 1.34, 0.36], [-0.08, 0, 0],
    )
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 0.1
    const lift = 0.13 - Math.abs(i - 3) * 0.032
    still.add(new THREE.ConeGeometry(0.036, 0.15, 6).rotateX(Math.PI), PAINT.bone, [x, 1.32 + lift, 0.425])
    if (i > 0 && i < 6) still.add(new THREE.ConeGeometry(0.034, 0.13, 6), PAINT.bone, [x + 0.04, 1.23 - lift * 0.6, 0.43])
  }
  for (const s of [-1, 1]) {
    still.add(new THREE.SphereGeometry(0.1, 14, 10), PAINT.lemon, [s * 0.24, 1.72, 0.32])
    still.add(new THREE.SphereGeometry(0.045, 10, 8), PAINT.night, [s * 0.255, 1.73, 0.405])
    still.add(petal({ length: 0.46, width: 0.34, curl: 0.3, cup: 0.2, thick: 0.04, blunt: 2.4 }), PAINT.ochre, [s * 0.42, 1.36, -0.02], [0, s * 1.75, 0.2 * s])
  }
  still.add(
    loft(
      [
        { at: [0, 1.95, 0.02], r: 0.05 }, { at: [0, 2.42, -0.06], r: 0.04 }, { at: [0, 2.8, 0.2], r: 0.036 },
        { at: [0, 2.82, 0.6], r: 0.032 }, { at: [0, 2.6, 0.8], r: 0.028 },
      ],
      { sides: 8, steps: 20 },
    ),
    PAINT.ochre,
  )
  const globe: Vec3 = [0, 2.2, 0.8]
  still.add(turned([[0.13, 0], [0.15, 0.04], [0.05, 0.12], [0.001, 0.14]], 14), PAINT.gold, [globe[0], globe[1] + 0.24, globe[2]])
  still.add(turned([[0.001, -0.06], [0.06, -0.04], [0.09, 0]], 12), PAINT.gold, [globe[0], globe[1] - 0.27, globe[2]])
  still.bake(object)

  const lantern = shaded(new THREE.Mesh(new THREE.SphereGeometry(0.285, 22, 15)))
  lantern.position.set(...globe)
  let tone = colors[0] ?? PAINT.lemon
  const shine = rays(tone, 0.38, 1, 0.085)
  shine.position.set(...globe)
  object.add(lantern, shine)
  let on = false
  const show = (): void => {
    lantern.material = on ? ink({ color: tone, glow: 1, local: true }) : ink({ color: PAINT.slate, local: true })
    shine.material = ink({ color: tone, glow: 1, local: true, line: 0.5 })
    shine.visible = on
  }
  show()
  return {
    object,
    solids: [{ x: 0, z: 0, radius: 0.6, top: 2 }],
    setOn(value) {
      on = value
      show()
    },
    setColor(value) {
      if (!colors.includes(value)) throw new Error(`signalLamp: built without the colour ${value}`)
      tone = value
      show()
    },
  }
}

/** Says one of many things by the position of two arms. */
export interface SignalArms extends Prop {
  /** Steps of 45 degrees, counted from hanging straight down outwards and up; left is -x. */
  setArms(left: number, right: number): void
}

/** A fiddler crab on a pole, waving two painted claws in front of eight-notched dials. */
export function signalArms({ color = PAINT.azure }: { color?: string } = {}): SignalArms {
  const object = new THREE.Group()
  const y = 2.75
  const shoulder = 0.62
  const dial = 0.4
  const still = new Assembly()
    .add(plinth(0.46, 0.3), PAINT.cream, [0, 0, 0], [0, 0, 0], PLASTER)
    .add(tusk({ length: y - 0.3, r0: 0.11, r1: 0.085, turns: 1.4, steps: 18 }), (_x, _y, _z, face) => (twistOf(face) % 6 < 3 ? color : PAINT.bone), [0, 0.2, 0])
    .add(new THREE.SphereGeometry(0.5, 24, 14).scale(1, 0.66, 0.5), color, [0, y, -0.04])
    .add(new THREE.SphereGeometry(0.3, 18, 10).scale(1, 0.5, 0.6), PAINT.bone, [0, y - 0.16, 0.05])
  for (const s of [-1, 1]) {
    still.add(rod([s * 0.13, y + 0.25, 0.05], [s * 0.2, y + 0.6, 0.08], 0.03, 0.024), PAINT.ochre)
    still.add(new THREE.SphereGeometry(0.075, 12, 9), PAINT.bone, [s * 0.2, y + 0.64, 0.08])
    still.add(new THREE.SphereGeometry(0.035, 9, 7), PAINT.night, [s * 0.2, y + 0.65, 0.145])
    still.add(
      turned([[0.001, 0], [dial * 0.98, 0], [dial, 0.03], [dial * 0.94, 0.06], [0.001, 0.06]], 32).rotateX(Math.PI / 2),
      PAINT.bone, [s * shoulder, y, 0.12],
    )
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU
      still.add(
        new THREE.BoxGeometry(0.035, dial * 0.24, 0.02), PAINT.navy,
        [s * shoulder + Math.sin(a) * dial * 0.8, y + Math.cos(a) * dial * 0.8, 0.185], [0, 0, -a],
      )
    }
    for (let k = 0; k < 3; k++) {
      still.add(
        loft(
          [
            { at: [s * 0.3, y - 0.16, -0.1], r: 0.045 }, { at: [s * (0.52 - k * 0.1), y - 0.34 - k * 0.12, -0.14], r: 0.04 },
            { at: [s * (0.26 - k * 0.05), y - 0.62 - k * 0.16, -0.06], r: 0.03 },
            { at: [s * 0.07, y - 0.74 - k * 0.17, 0.06], r: 0.018 },
          ],
          { sides: 7, steps: 10, side: [0, 0, 1] },
        ),
        PAINT.ochre,
      )
    }
  }
  const arms = [-1, 1].map((s) => {
    const arm = joint(object, [s * shoulder, y, s < 0 ? 0.24 : 0.31])
    const claw = smoothOutline(
      [
        [-0.07, -0.5], [-0.24, -0.72], [-0.27, -1.0], [-0.16, -1.3], [0.0, -1.42], [0.05, -1.36], [-0.03, -1.12], [0.05, -1.02],
        [0.14, -1.2], [0.22, -1.12], [0.24, -0.84], [0.07, -0.5],
      ].map(([x, v]) => [(x as number) * -s, v as number] as const),
      3,
    )
    const tone = s < 0 ? PAINT.coral : PAINT.lemon
    const paint = new Assembly()
      .add(cutout(outline([[-0.055, 0.1], [-0.07, -0.6], [0.07, -0.6], [0.055, 0.1]]), 0.05), PAINT.navy)
      .add(cutout(claw, 0.06), tone)
      .add(cutout(outline([[-0.17, -0.66], [-0.24, -0.8], [0.21, -0.8], [0.16, -0.66]]), 0.075), PAINT.navy)
      .add(turned([[0.11, -0.03], [0.11, 0.04], [0.05, 0.08], [0.001, 0.085]], 16).rotateX(Math.PI / 2), PAINT.gold)
    return [arm, paint] as const
  })
  const follow = jointed(object, y + 2, [[object, still], ...arms])
  const setArms = (left: number, right: number): void => {
    arms.forEach(([arm], i) => (arm.rotation.z = ((i === 0 ? -left : right) * Math.PI) / 4))
    follow()
  }
  return { object, solids: [{ x: 0, z: 0, radius: 0.44, top: y + 0.3 }], setArms }
}

/** How much later each ring sets out than the one before it, as a share of a ring's life. */
const GAP = 0.22

/** Rings that run away from a sounding thing along its +z axis. */
class Echo {
  readonly mesh: THREE.InstancedMesh
  private readonly m = new THREE.Matrix4()
  private readonly q = new THREE.Quaternion()
  private readonly at = new THREE.Vector3()
  private readonly size = new THREE.Vector3()

  constructor(
    private readonly count: number,
    private readonly shape: (t: number) => { z: number; r: number },
  ) {
    this.mesh = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.06, 8, 44), ink({ color: PAINT.lemon, glow: 1, local: true, line: 0.6 }), count)
    this.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 1), 4)
    this.mesh.visible = false
  }

  /** `t` runs from 0 when the sound starts to 1 when the last ring has gone. */
  show(t: number): void {
    this.mesh.visible = t > 0 && t < 1
    if (!this.mesh.visible) return
    for (let i = 0; i < this.count; i++) {
      const own = t * (1 + GAP * (this.count - 1)) - i * GAP
      const { z, r } = this.shape(clamp(own, 0, 1))
      const fade = own <= 0 || own >= 1 ? 1e-4 : 1
      this.mesh.setMatrixAt(i, this.m.compose(this.at.set(0, 0, z), this.q, this.size.set(r * fade, r * fade, fade * (1 - own * 0.6))))
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

/** Calls everybody. */
export interface AlarmHorn extends Prop {
  /** Sounds it once; `update` shows the blast for a second and a half. */
  blow(): void
}

/** A conch as tall as a child, mounted on a pole to shout across the desert. */
export function alarmHorn({ color = PAINT.rose }: { color?: string } = {}): AlarmHorn {
  const object = new THREE.Group()
  const y = 1.86
  const still = new Assembly()
    .add(plinth(0.42, 0.28), PAINT.cream, [0, 0, 0], [0, 0, 0], PLASTER)
    .add(turned([[0.13, 0.2], [0.1, 0.8], [0.09, y - 0.5], [0.16, y - 0.42], [0.18, y - 0.34], [0.1, y - 0.3]], 16), PAINT.ochre)
    .add(
      loft(
        [
          { at: [-0.3, y - 0.02, -0.12], r: 0.05 }, { at: [-0.26, y - 0.28, -0.1], r: 0.055 },
          { at: [0, y - 0.42, -0.1], r: 0.07 }, { at: [0.26, y - 0.28, -0.1], r: 0.055 },
          { at: [0.3, y - 0.02, -0.12], r: 0.05 },
        ],
        { sides: 9, steps: 18, side: [0, 0, 1] },
      ),
      PAINT.gold,
    )
  const horn = joint(object, [0, y, -0.12], [-0.12, 0, 0])
  const coil: Knot[] = []
  const last = 30
  for (let i = 0; i <= last; i++) {
    const t = i / last
    const a = Math.PI / 2 + t * 2.6 * TAU
    const r = 0.2 * Math.pow(1 - t, 1.1) + 0.004
    coil.push({ at: [Math.cos(a) * r, Math.sin(a) * r - 0.06, 0.16 - 0.92 * Math.pow(t, 0.9)], r: 0.255 * Math.pow(1 - t, 1.1) + 0.012 })
  }
  const sides = 12
  const steps = 60
  const body = new Assembly()
    .add(loft(coil, { sides, steps, side: [0, 0, 1] }), (_x, _y, _z, face) => (Math.floor(face / (sides * 2)) % 6 < 2 ? PAINT.ochre : color))
  for (let k = 0; k < 9; k++) {
    const t = k / 12
    const a = Math.PI / 2 + t * 2.6 * TAU
    const r = 0.2 * Math.pow(1 - t, 1.1)
    const thick = 0.255 * Math.pow(1 - t, 1.1)
    const out = r + thick * 0.8
    body.add(
      new THREE.ConeGeometry(0.06 * (1 - t * 0.6), 0.2 * (1 - t * 0.6), 7).translate(0, 0.05, 0), PAINT.bone,
      [Math.cos(a) * out, Math.sin(a) * out - 0.06, 0.16 - 0.92 * Math.pow(t, 0.9)], [0, 0, a - Math.PI / 2],
    )
  }
  const bell = joint(horn, [0, 0, 0.1])
  const rows = [[0.2, 0], [0.24, 0.2], [0.34, 0.42], [0.56, 0.66], [0.6, 0.7], [0.55, 0.69], [0.32, 0.44], [0.2, 0.24], [0.001, 0.16]] as const
  const mouth = new Assembly()
    .add(turned(rows, 28).rotateX(Math.PI / 2), (_x, _y, _z, face) => {
      const row = Math.floor(face / 2) % (rows.length - 1)
      return row < 3 ? color : row < 5 ? PAINT.bone : row < 7 ? PAINT.coral : PAINT.night
    })
  const follow = jointed(object, y + 1.4, [[object, still], [horn, body], [bell, mouth]])
  const echo = new Echo(3, (t) => ({ z: 0.75 + t * 2.3, r: 0.55 + t * 0.95 }))
  horn.add(echo.mesh)
  let since = Infinity
  return {
    object,
    solids: [{ x: 0, z: 0, radius: 0.42, top: y + 0.4 }],
    blow() {
      since = 0
    },
    update(dt) {
      if (since > 1.6) return
      since += dt
      const t = since / 1.5
      const loud = Math.max(0, 1 - t) * smoothstep(0, 0.06, t)
      const shake = 1 + 0.13 * loud * (0.6 + 0.4 * Math.sin(since * 46))
      bell.scale.set(shake, shake, 1 + 0.1 * loud)
      horn.rotation.x = -0.12 - 0.09 * loud
      follow()
      echo.show(t)
    },
  }
}

/** Marks a moment. */
export interface Gong extends Prop {
  /** Rings it once; `update` lets it swing out for three seconds. */
  strike(): void
}

/** A turtle's shell hung between two whale ribs. */
export function gong({ color = PAINT.gold }: { color?: string } = {}): Gong {
  const object = new THREE.Group()
  const top = 2.35
  const still = new Assembly()
  for (const s of [-1, 1]) {
    still.add(
      loft(
        [
          { at: [s * 0.86, -0.9, 0], r: 0.13 }, { at: [s * 1.0, 0.4, 0], r: 0.12 }, { at: [s * 0.98, 1.3, 0], r: 0.1 },
          { at: [s * 0.62, 2.1, 0], r: 0.085 }, { at: [s * 0.1, 2.46, 0], r: 0.06 },
          { at: [-s * 0.26, 2.62, s * 0.02], r: 0.02 },
        ],
        { sides: 10, steps: 22, side: [0, 0, 1] },
      ),
      PAINT.bone, [0, 0, 0], [0, 0, 0], { pattern: 'bone', scale: 0.1 },
    )
    still.add(plinth(0.28, 0.2, 14), PAINT.cream, [s * 0.95, 0, 0], [0, 0, 0], PLASTER)
  }
  still
    .add(new THREE.TorusGeometry(0.1, 0.035, 7, 16).rotateY(Math.PI / 2), PAINT.bark, [0, top + 0.1, 0])
    .add(rod([1.2, 0, 0.22], [1.06, 1.02, 0.1], 0.026), PAINT.bark)
    .add(turned([[0.001, -0.13], [0.08, -0.12], [0.1, 0], [0.08, 0.12], [0.001, 0.13]], 12).rotateZ(Math.PI / 2 + 0.1), PAINT.crimson, [1.05, 1.08, 0.09])
  const disc = joint(object, [0, top, 0])
  const r = 0.66
  const drop = -0.34 - r
  const face = new Assembly()
    .add(
      turned([[0.001, -0.05], [r * 0.94, -0.05], [r, 0], [r * 0.97, 0.05], [r * 0.8, 0.12], [r * 0.4, 0.2], [0.001, 0.22]], 34).rotateX(Math.PI / 2),
      PAINT.ochre, [0, drop, 0],
    )
  const plate = (x: number, y: number, z: number, size: number, sides: number, turn: number, tone: string, lean: Vec3): void => {
    const s = outline(Array.from({ length: sides }, (_, i) => [Math.cos((i / sides) * TAU + turn) * size, Math.sin((i / sides) * TAU + turn) * size] as const))
    face.add(cutout(s, 0.05), tone, [x, drop + y, z], lean)
  }
  plate(0, 0, 0.22, r * 0.3, 6, 0, color, [0, 0, 0])
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU + Math.PI / 6
    plate(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56, 0.165, r * 0.24, 6, a, k % 2 === 0 ? PAINT.jade : color, [-Math.sin(a) * 0.3, Math.cos(a) * 0.3, 0])
  }
  const belly = [0.3, 0.42, 0.42, 0.28]
  belly.forEach((half, row) => {
    const next = belly[row + 1] ?? 0.14
    const [y0, y1] = [r * (0.7 - row * 0.36), r * (0.7 - (row + 1) * 0.36 + 0.03)]
    for (const s of [-1, 1]) {
      const scute = outline([[s * r * 0.02, y0], [s * r * half, y0], [s * r * (half + next) * 0.5, y1], [s * r * 0.02, y1]])
      face.add(cutout(scute, 0.05), row % 2 === 0 ? PAINT.cream : PAINT.bone, [0, drop, -0.075])
    }
  })
  for (const s of [-1, 1]) face.add(rod([0, 0, 0], [s * r * 0.5, drop + r * 0.84, 0], 0.018), PAINT.bark)
  const follow = jointed(object, top + 0.8, [[object, still], [disc, face]])
  const echo = new Echo(3, (t) => ({ z: 0.3 + 0.3 * t, r: r * (0.9 + t * 1.6) }))
  echo.mesh.position.set(0, top + drop, 0)
  object.add(echo.mesh)
  let since = Infinity
  return {
    object,
    solids: [{ x: 0, z: 0, half: [1.1, 0.24], top: 2.5 }],
    strike() {
      since = 0
    },
    update(dt) {
      if (since > 3) return
      since += dt
      const left = Math.max(0, 1 - since / 3)
      disc.rotation.x = 0.3 * left * left * Math.sin(since * 5.2)
      follow()
      echo.show(since / 1.6)
    },
  }
}
