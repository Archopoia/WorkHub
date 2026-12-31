import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { turned } from '@/engine/kit/shapes'
import { ink } from '@/engine/render/InkMaterial'
import { clamp, lerp, smoothstep } from '@/world/noise'
import { anchor, Assembly, coated, cutout, joint, loft, outline, petal, PLASTER, rod, scallop, scallopRib, shaded, tusk, twistOf, type Vec3 } from './parts'
import { jointed, Ropes } from './stream'

/** Machines that lift: a crane, and a mast that is raised by four ropes. */

/** Carries loads from one place to another. */
export interface Crane extends Prop {
  /** Turns the whole beast on its stone; at 0 it looks towards +z. */
  setYaw(rad: number): void
  /** 0 holds its neck high and close, 1 stretches it far out. */
  setReach(value: number): void
  /** 0 lowers the hook to the ground, 1 pulls it up under the chin. */
  setLift(value: number): void
  /** Hang a load here. */
  readonly hook: THREE.Object3D
}

/** A long-necked sea beast on a turntable: its neck is the boom, a tied stone on its tail the counterweight. */
export function crane({ height = 7, color = PAINT.jade }: { height?: number; color?: string } = {}): Crane {
  const object = new THREE.Group()
  const k = height / 7
  const deck = 1.5 * k
  const base = new Assembly()
    .add(
      turned(
        [
          [1.75 * k, -1.5], [1.7 * k, 0.1], [1.5 * k, 0.3], [1.28 * k, deck * 0.5], [1.22 * k, deck - 0.24],
          [1.42 * k, deck - 0.16], [1.42 * k, deck], [0.001, deck],
        ],
        30,
      ),
      PAINT.cream, [0, 0, 0], [0, 0, 0], { pattern: 'stone', scale: 0.42, local: false },
    )
    .add(turned([[1.2 * k, deck - 0.02], [1.24 * k, deck + 0.08], [1.1 * k, deck + 0.14], [0.001, deck + 0.14]], 30), PAINT.ochre)

  const beast = joint(object, [0, deck + 0.1, 0])
  const hipY = 0.86 * k
  const neckRoot: Vec3 = [0, hipY + 0.2 * k, 0.74 * k]
  const sides = 14
  const body = new Assembly()
    .add(
      loft(
        [
          { at: [0, hipY + 0.55 * k, -2.35 * k], r: 0.05 * k },
          { at: [0, hipY + 0.28 * k, -1.95 * k], r: 0.13 * k },
          { at: [0, hipY - 0.06 * k, -1.35 * k], r: 0.3 * k, wide: 1.1 },
          { at: [0, hipY, -0.4 * k], r: 0.62 * k, wide: 1.2 },
          { at: [0, hipY + 0.1 * k, 0.4 * k], r: 0.56 * k, wide: 1.15 },
          { at: neckRoot, r: 0.34 * k },
        ],
        { sides, steps: 24 },
      ),
      color,
    )
    .add(turned([[0.3 * k, -0.26 * k], [0.4 * k, 0], [0.3 * k, 0.26 * k], [0.001, 0.3 * k]], 9), PAINT.iron, [0, hipY - 0.55 * k, -1.72 * k], [0.2, 0.4, 0])
    .add(new THREE.TorusGeometry(0.36 * k, 0.03 * k, 7, 20), PAINT.bark, [0, hipY - 0.55 * k, -1.72 * k], [0, 0, 0])
    .add(rod([0, hipY + 0.1 * k, -1.6 * k], [0, hipY - 0.4 * k, -1.72 * k], 0.05 * k), PAINT.bark)
    .add(new THREE.CylinderGeometry(0.16 * k, 0.16 * k, 1.3 * k, 14).rotateZ(Math.PI / 2), PAINT.gold, [0, hipY + 0.52 * k, 0.42 * k])
  body.add(
    turned([[0.82 * k, 0], [0.8 * k, 0.12 * k], [0.52 * k, 0.17 * k], [0.4 * k, 0.28 * k], [0.46 * k, 0.5 * k]], 22), PAINT.gold,
  )
  for (const s of [-1, 1]) {
    for (const f of [-1, 1]) {
      const fin = petal({ length: 1.35 * k, width: 0.62 * k, curl: -0.75, cup: 0.12, thick: 0.09 * k, blunt: 1.6 })
      body.add(fin, PAINT.bone, [0.42 * s * k, hipY - 0.1 * k, (f * 0.52 - 0.02) * k], [0, s * (Math.PI / 2 - f * 0.55), 0])
    }
    for (let i = 0; i < 4; i++) body.add(
      new THREE.SphereGeometry((0.1 - i * 0.014) * k, 10, 7), PAINT.bone,
      [s * (0.6 - i * 0.04) * k, hipY + (0.3 - i * 0.03) * k, (0.2 - i * 0.34) * k],
    )
  }

  const long = height - deck - hipY + 0.6 * k
  const boom = joint(beast, neckRoot)
  const curve: Vec3[] = [
    [0, -0.1 * k, -0.06 * k], [0, long * 0.22, 0.02 * long], [0, long * 0.5, 0], [0, long * 0.78, 0.03 * long],
    [0, long * 0.94, 0.09 * long], [0, long * 0.99, 0.16 * long], [0, long * 0.95, 0.245 * long],
  ]
  const thick = [0.33, 0.24, 0.18, 0.15, 0.2, 0.17, 0.1]
  const steps = 36
  const chin: Vec3 = [0, long * 0.925, 0.2 * long]
  const neck = new Assembly().add(loft(
    curve.map((at, i) => ({ at, r: (thick[i] as number) * k, wide: i > 3 ? 1.15 : 1 })), { sides: 12, steps },
  ), (_x, _y, _z, face) => {
    const ring = Math.floor(face / 24)
    return ring > steps * 0.86 ? PAINT.gold : ring % 6 === 4 ? PAINT.bone : color
  })
  for (const s of [-1, 1]) {
    neck.add(new THREE.SphereGeometry(0.075 * k, 12, 9), PAINT.lemon, [s * 0.17 * k, long * 1.015, 0.13 * long])
    neck.add(new THREE.SphereGeometry(0.04 * k, 10, 7), PAINT.night, [s * 0.225 * k, long * 1.02, 0.138 * long])
  }
  neck.add(
    cutout(
      outline([
        [0.05, 0.9], [-0.13, 1.09], [-0.05, 0.86], [-0.14, 0.95], [-0.045, 0.78],
      ].map(([z, y]) => [(z as number) * long, (y as number) * long] as const)),
      0.06 * k,
    ).rotateY(-Math.PI / 2),
    PAINT.crimson,
  )
  neck.add(new THREE.CylinderGeometry(0.1 * k, 0.1 * k, 0.16 * k, 14).rotateZ(Math.PI / 2), PAINT.bark, chin)

  const tie = anchor(boom, [0, long * 0.86, -0.02 * long])
  const drop = joint(beast)
  const line = joint(drop)
  const cable = new Assembly().add(new THREE.CylinderGeometry(0.03 * k, 0.03 * k, 1, 7).translate(0, -0.5, 0), PAINT.bark)
  const claw = joint(drop)
  const prong = loft(
    [
      { at: [0, 0.02, 0], r: 0.05 }, { at: [0, -0.16, 0], r: 0.055 }, { at: [0.12, -0.3, 0], r: 0.05 },
      { at: [0.25, -0.24, 0], r: 0.035 }, { at: [0.28, -0.08, 0], r: 0.008 },
    ],
    { sides: 8, steps: 14, side: [0, 0, 1] },
  )
  const grab = new Assembly()
    .add(
      turned([[0.001, 0.02], [0.13, 0.04], [0.16, 0.16], [0.13, 0.28], [0.04, 0.32]].map(([r, y]) => [r as number, y as number] as const), 14),
      PAINT.crimson,
    )
    .add(prong, PAINT.gold)
    .add(prong, PAINT.gold, [0, 0, 0], [0, Math.PI, 0])
  claw.scale.setScalar(k)
  const hook = anchor(claw, [0, -0.3, 0])
  const stays = new Ropes(2, 0.022 * k, height * 1.6)
  beast.add(stays.mesh)
  const follow = jointed(object, height * 1.6, [[object, base], [beast, body], [boom, neck], [line, cable], [claw, grab]])

  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const c = new THREE.Vector3()
  let reach = 0
  let lift = 0
  const pose = (): void => {
    boom.rotation.x = lerp(0.12, 1.06, reach)
    boom.updateMatrix()
    a.set(...chin).applyMatrix4(boom.matrix)
    drop.position.copy(a)
    const floor = -(deck + 0.1)
    const top = a.y - 0.75 * k
    const y = Math.min(top, lerp(floor + 0.34 * k, height * 0.52 - deck, lift))
    claw.position.y = y - a.y
    line.scale.y = Math.max(0.05, a.y - y - 0.3 * k)
    b.copy(tie.position).applyMatrix4(boom.matrix)
    for (const [i, s] of [-1, 1].entries()) stays.span(i, c.set(s * 0.5 * k, hipY + 0.52 * k, 0.3 * k), b, 0.05 * k)
    follow()
  }
  pose()
  return {
    object,
    solids: [{ x: 0, z: 0, radius: 1.6 * k, top: deck, walkable: true }, { x: 0, z: 0, radius: 0.95 * k, top: deck + hipY + 0.6 * k }],
    hook,
    setYaw(rad) {
      beast.rotation.y = rad
      follow()
    },
    setReach(value) {
      reach = clamp(value, 0, 1)
      pose()
    },
    setLift(value) {
      lift = clamp(value, 0, 1)
      pose()
    },
  }
}

/** Something large that only goes up if every rope does its share. */
export interface Mast extends Prop {
  /** 0 lies along +x, its tip on a trestle; 1 stands upright. */
  setRaise(value: number): void
  /** Where the four ropes hold the mast; they travel with it, in the order of `posts`. */
  readonly anchors: readonly THREE.Object3D[]
  /**
   * What blocks the way while the mast lies down; `solids` holds only its foot, its trestle and the posts.
   * Place both at the same spot and `.remove()` the barrier as soon as the mast begins to rise.
   */
  readonly barrier: Prop
}

/** Size and paint of a mast, and where its ropes are tied down. */
export interface MastOptions {
  height?: number
  color?: string
  /** Ground positions of the four bollards; the first two should lie towards -x, against the weight. */
  posts?: readonly [Vec3, Vec3, Vec3, Vec3]
}

/** The tusk of an enormous narwhal, hinged in a clam: four ropes bring it up. */
export function mast({ height = 9, color = PAINT.coral, posts }: MastOptions = {}): Mast {
  const object = new THREE.Group()
  const far = height * 0.5
  const spots: readonly Vec3[] = posts ?? [[-far, 0, far * 0.7], [-far, 0, -far * 0.7], [far * 0.75, 0, far * 0.8], [far * 0.75, 0, -far * 0.8]]
  const hinge = 0.62
  const r0 = height * 0.036
  const still = new Assembly()
  still.add(turned([[1.15, -1.4], [1.12, 0.08], [0.98, 0.14], [0.94, 0.3], [0.001, 0.32]], 26), PAINT.cream, [0, 0, 0], [0, 0, 0], PLASTER)
  const clam = 0.62
  for (const s of [-1, 1]) {
    const valve = scallop(clam)
    if (s > 0) valve.rotateX(Math.PI)
    else valve.rotateZ(Math.PI)
    still
      .add(
        valve, (_x, _y, _z, face) => (scallopRib(face) % 2 === 0 ? PAINT.gold : PAINT.ochre), [0, hinge + 0.12, s * (r0 + 0.05)],
        [0, 0, 0], { side: THREE.DoubleSide },
      )
      .add(new THREE.BoxGeometry(clam * 0.9, 0.34, 0.12), PAINT.bark, [0, 0.36, s * (r0 + 0.07)])
  }
  still.add(new THREE.CylinderGeometry(0.13, 0.13, r0 * 2 + 0.66, 16).rotateX(Math.PI / 2), PAINT.bark, [0, hinge, 0])
  const rest = height * 0.86
  still.add(turned([[0.42, -1.2], [0.4, 0.05], [0.2, 0.24], [0.24, 0.34], [0.001, 0.36]], 14), PAINT.cream, [rest, 0, 0], [0, 0, 0], PLASTER)
  for (const [x, , z] of spots) {
    const half: ReadonlyArray<readonly [number, number]> = [
      [0.16, -1], [0.14, 0.1], [0.09, 0.4], [0.075, 0.52], [0.18, 0.6], [0.32, 0.76], [0.16, 0.72], [0, 0.66],
    ]
    const yaw = Math.atan2(-x, -z)
    still.add(cutout(outline([...half, ...[...half].slice(0, -1).reverse().map(([u, v]) => [-u, v] as const)]), 0.12), color, [x, 0, z], [0, yaw, 0])
    still.add(new THREE.TorusGeometry(0.12, 0.03, 7, 16).rotateX(Math.PI / 2), PAINT.bone, [x, 0.42, z])
  }
  still.bake(object)

  const tower = joint(object, [0, hinge, 0])
  const collar = height * 0.72
  const long = height - hinge
  new Assembly()
    .add(tusk({ length: long, r0, r1: height * 0.006, sides: 12, steps: 34, turns: 3.2 }), (_x, _y, _z, face) => (twistOf(face) % 6 < 2 ? color : PAINT.bone))
    .add(turned([[r0 * 0.9, -r0 * 1.7], [r0 * 1.25, -r0 * 1.2], [r0 * 1.3, r0 * 0.6], [r0 * 1.12, r0 * 1.1], [r0 * 0.9, r0 * 1.2]], 18), PAINT.ochre)
    .add(turned([[0.14, -0.16], [0.26, -0.08], [0.28, 0.06], [0.16, 0.16]], 16), PAINT.gold, [0, collar, 0])
    .add(new THREE.SphereGeometry(0.16, 14, 10), PAINT.gold, [0, long + 0.05, 0])
    .bake(tower)
  const anchors = spots.map(([x, , z]) => {
    const l = Math.hypot(x, z) || 1
    return anchor(tower, [(x / l) * 0.26, collar, (z / l) * 0.26])
  })
  const streamer = joint(tower, [0, long - 0.35, 0])
  const cloth = new THREE.PlaneGeometry(2.4, 0.62, 12, 2).translate(1.24, 0, 0)
  const pos = cloth.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    pos.setXYZ(i, x, pos.getY(i) * (1 - 0.3 * (x / 2.4)) - 0.1 * x, Math.sin(x * 2.6) * 0.12 * x * 0.5)
  }
  cloth.computeVertexNormals()
  streamer.add(shaded(new THREE.Mesh(
    coated(cloth.toNonIndexed(), (x) => (Math.floor(x / 0.4) % 2 === 0 ? PAINT.crimson : PAINT.lemon)),
    ink({ local: true, vertexColors: true, pattern: 'cloth', scale: 0.3, side: THREE.DoubleSide }),
  )))

  const ropes = new Ropes(4, 0.035, height * 1.8, PAINT.bone)
  object.add(ropes.mesh)
  const p = new THREE.Vector3()
  const q = new THREE.Vector3()
  const bollard = 0.42
  const free = spots.map(([x, , z], i) => {
    const { x: ax, y: ay, z: az } = (anchors[i] as THREE.Object3D).position
    return Math.hypot(ax - x, hinge + ay - bollard, az - z) * 1.001
  })
  const setRaise = (value: number): void => {
    const t = clamp(value, 0, 1)
    tower.rotation.z = -(1 - t) * (Math.PI / 2 - Math.atan2(hinge - 0.36, rest) * -1)
    tower.updateMatrix()
    spots.forEach(([x, , z], i) => {
      p.copy((anchors[i] as THREE.Object3D).position).applyMatrix4(tower.matrix)
      q.set(x, bollard, z)
      const d = p.distanceTo(q)
      const slack = Math.max(0, (free[i] as number) - d)
      ropes.span(i, q, p, 0.04 + Math.sqrt(0.375 * d * slack), 0.03)
    })
    streamer.visible = t > 0.6
    streamer.scale.x = smoothstep(0.6, 1, t) + 0.001
  }
  setRaise(0)
  return {
    object,
    solids: [
      { x: 0, z: 0, radius: 1.05, top: 1.2 },
      { x: rest, z: 0, radius: 0.4, top: 0.4 },
      ...spots.map(([x, , z]) => ({ x, z, radius: 0.2, top: 0.8 })),
    ],
    anchors,
    barrier: { object: new THREE.Group(), solids: [{ x: height * 0.5, z: 0, half: [height * 0.41, r0 * 0.7], top: hinge + r0 }] },
    setRaise,
  }
}
