import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { hull, turned } from '@/engine/kit/shapes'
import { clamp, smoothstep } from '@/world/noise'
import {
  against, anchor, arcBand, Assembly, cutout, joint, loft, outline, PLASTER, plinth, rod, smoothOutline, TAU, type Grips,
  type Knot, type Vec3,
} from './parts'
import { jointed } from './stream'

/** Machines a person works by hand: valve, lever, slider, crank, windlass. */

/** What a player turns to let more or less through. */
export interface Valve extends Prop {
  /** Positive opens: anticlockwise for the person at the wheel. At 0 the painted spoke is on top. */
  setAngle(rad: number): void
  readonly grips: Grips
}

/** A sun-shaped handwheel in front of a bronze seahorse, whose snout points at the painted spoke when the valve is at zero. */
export function valve({
  radius = 0.48, spokes = 6, color = PAINT.turquoise, height = 1.14,
}: { radius?: number; spokes?: number; color?: string; height?: number } = {}): Valve {
  const object = new THREE.Group()
  const tilt = 0.3
  const mark = against(color)
  const hub: Vec3 = [0, height, 0.1]
  const reach = radius + 0.2
  const top = height + reach * Math.cos(tilt)
  const back = 0.1 - reach * Math.sin(tilt)
  const horse = loft(
    [
      { at: [0, 0.2, -0.3], r: 0.1 },
      { at: [0, 0.42, -0.36], r: 0.13 },
      { at: [0, height * 0.66, -0.27], r: 0.155, wide: 0.9 },
      { at: [0, height, -0.24], r: 0.15, wide: 0.85 },
      { at: [0, height + (top - height) * 0.55, -0.38], r: 0.1, wide: 0.85 },
      { at: [0, top + 0.06, back - 0.27], r: 0.085 },
      { at: [0, top + 0.27, back - 0.2], r: 0.105 },
      { at: [0, top + 0.27, back - 0.08], r: 0.09 },
      { at: [0, top + 0.17, back - 0.01], r: 0.042 },
      { at: [0, top + 0.05, back + 0.03], r: 0.03 },
    ],
    { sides: 10, steps: 30 },
  )
  const tail = loft(
    [
      { at: [0, 0.36, -0.34], r: 0.11 },
      { at: [0.19, 0.31, -0.4], r: 0.085 },
      { at: [0.32, 0.25, -0.2], r: 0.07 },
      { at: [0.23, 0.24, 0.05], r: 0.058 },
      { at: [0.02, 0.26, 0.12], r: 0.048 },
      { at: [-0.12, 0.35, 0.11], r: 0.04 },
      { at: [-0.06, 0.46, 0.11], r: 0.032 },
      { at: [0.03, 0.4, 0.11], r: 0.02 },
    ],
    { sides: 8, steps: 26, side: [0, 1, 0.3] },
  )
  const fin = cutout(smoothOutline([[-0.02, -0.2], [0.15, -0.14], [0.2, 0.02], [0.13, 0.17], [-0.02, 0.2]], 4), 0.035)
  const still = new Assembly()
    .add(plinth(0.34, 0.26), PAINT.cream, [0, 0, -0.2], [0, 0, 0], PLASTER)
    .add(horse, (_x, _y, _z, face) => (face < 20 * 20 && Math.floor(face / 20) % 5 === 4 ? PAINT.bark : PAINT.ochre))
    .add(fin, PAINT.gold, [0, height * 0.86, -0.36], [0, Math.PI / 2, 0])
    .add(
      cutout(outline([[-0.13, -0.05], [-0.2, 0.09], [-0.06, 0.05], [-0.05, 0.2], [0.04, 0.05], [0.1, 0.13], [0.11, -0.03]]), 0.05),
      PAINT.gold, [0, top + 0.36, back - 0.2], [0, Math.PI / 2, 0],
    )
    .add(tail, (_x, _y, _z, face) => (Math.floor(face / 16) % 7 === 6 ? PAINT.bark : PAINT.ochre))
    .add(new THREE.CylinderGeometry(0.036, 0.036, 0.2, 12).rotateZ(Math.PI / 2), PAINT.bone, [0, top + 0.28, back - 0.13])
    .add(new THREE.CylinderGeometry(0.018, 0.018, 0.212, 10).rotateZ(Math.PI / 2), PAINT.night, [0, top + 0.28, back - 0.13])
    .add(turned([[0.07, -0.34], [0.07, -0.13], [0.12, -0.1], [0.12, -0.06], [0.05, -0.04], [0.05, 0]], 14).rotateX(Math.PI / 2), PAINT.bark, hub, [-tilt, 0, 0])
  still.bake(object)

  const wheel = joint(joint(object, hub, [-tilt, 0, 0]))
  const moving = new Assembly().add(new THREE.TorusGeometry(radius, 0.05, 9, 40), color)
  const spindle = turned(
    [
      [0.027, 0], [0.027, radius * 0.45], [0.036, radius * 0.6], [0.027, radius * 0.8], [0.027, radius + 0.04],
      [0.044, radius + 0.07], [0.048, radius + 0.13], [0.034, radius + 0.18], [0.002, radius + 0.19],
    ],
    8,
  )
  const loud = turned(
    [
      [0.034, 0], [0.034, radius * 0.5], [0.048, radius * 0.66], [0.034, radius * 0.85], [0.034, radius + 0.04],
      [0.054, radius + 0.07], [0.062, radius + 0.13], [0.042, radius + 0.19], [0.002, radius + 0.2],
    ],
    10,
  )
  for (let i = 0; i < spokes; i++) moving.add(i === 0 ? loud : spindle, i === 0 ? mark : PAINT.bone, [0, 0, 0], [0, 0, (i / spokes) * TAU])
  moving.add(new THREE.TorusGeometry(radius, 0.068, 9, 7, 0.42).rotateZ(Math.PI / 2 - 0.21), mark)
  const rays = Array.from({ length: 24 }, (_, i): readonly [number, number] => {
    const r = i % 2 === 0 ? radius * 0.36 : radius * 0.24
    return [Math.sin((i / 24) * TAU) * r, Math.cos((i / 24) * TAU) * r]
  })
  moving.add(cutout(outline(rays), 0.06), PAINT.gold, [0, 0, 0.02])
  moving.add(turned([[radius * 0.17, 0], [radius * 0.17, 0.05], [radius * 0.12, 0.085], [0.001, 0.1]], 14).rotateX(Math.PI / 2), PAINT.bone, [0, 0, 0.03])
  moving.bake(wheel)

  return {
    object,
    solids: [{ x: 0, z: -0.2, half: [radius + 0.05, 0.22], top: height + radius }],
    grips: { right: anchor(wheel, [radius, 0, 0.03]), left: anchor(wheel, [-radius, 0, 0.03]) },
    setAngle(rad) {
      wheel.rotation.z = rad
    },
  }
}

/** What a player throws from one end to the other, or leaves somewhere between. */
export interface Lever extends Prop {
  /** 0 leans left, 1 leans right for the person in front of it. */
  setPosition(value: number): void
  readonly grips: Grips
}

/** A long lever sweeping over a scallop shell whose ribs are the scale; `throw` is the whole swing in radians. */
export function lever({ length = 1.12, color = PAINT.coral, throw: swing = 1.5 }: { length?: number; color?: string; throw?: number } = {}): Lever {
  const object = new THREE.Group()
  const pivotY = 0.42
  const fan = length * 0.62
  const ribs = 9
  const mark = against(color)
  const still = new Assembly()
  still.add(plinth(0.5, 0.28, 6).rotateY(Math.PI / 6), PAINT.cream, [0, 0, -0.12], [0, 0, 0], PLASTER)
  const step = swing / (ribs - 1)
  for (let i = 0; i < ribs; i++) {
    const a = swing / 2 - i * step
    const w = step * 0.5
    const s = new THREE.Shape()
    const side = fan * 0.93
    s.moveTo(-Math.sin(w * 0.8) * 0.1, 0.1)
    s.lineTo(-Math.sin(w) * side, Math.cos(w) * side)
    s.quadraticCurveTo(-Math.sin(w) * side * 0.9, fan * 1.05, 0, fan * 1.05)
    s.quadraticCurveTo(Math.sin(w) * side * 0.9, fan * 1.05, Math.sin(w) * side, Math.cos(w) * side)
    s.lineTo(Math.sin(w * 0.8) * 0.1, 0.1)
    const end = i === 0 || i === ribs - 1
    still.add(cutout(s, i % 2 === 0 ? 0.1 : 0.07, 5), end ? color : i % 2 === 0 ? PAINT.bone : PAINT.rose, [0, pivotY, -0.15], [0, 0, a])
  }
  still.add(cutout(outline([[-0.24, -0.14], [-0.3, 0.13], [-0.1, 0.1], [0.1, 0.1], [0.3, 0.13], [0.24, -0.14]]), 0.13), PAINT.ochre, [0, pivotY, -0.14])
  const rim = fan * 1.05 + 0.055
  const at = (a: number): Vec3 => [-Math.sin(a) * rim, pivotY + Math.cos(a) * rim, -0.15]
  still.add(new THREE.TorusGeometry(0.045, 0.016, 7, 16), PAINT.bark, at(swing / 2))
  still.add(new THREE.SphereGeometry(0.062, 14, 10), PAINT.bark, at(-swing / 2))
  still.add(new THREE.CylinderGeometry(0.075, 0.09, 0.2, 16).rotateX(Math.PI / 2), PAINT.bark, [0, pivotY, -0.02])
  still.bake(object)

  const arm = joint(object, [0, pivotY, 0.09])
  const moving = new Assembly()
    .add(turned([[0.05, -0.2], [0.05, -0.02], [0.044, 0.1], [0.03, length * 0.55], [0.024, length]], 10), PAINT.ochre)
    .add(new THREE.CylinderGeometry(0.085, 0.085, 0.09, 16).rotateX(Math.PI / 2), PAINT.gold)
    .add(new THREE.SphereGeometry(0.1, 16, 12), mark, [0, -0.24, 0])
    .add(cutout(outline([[-0.075, 0], [0, 0.13], [0.075, 0]]), 0.05), mark, [0, fan * 0.86, 0])
    .add(
      turned(
        [
          [0.001, -0.25], [0.034, -0.24], [0.04, -0.2], [0.026, -0.13], [0.03, -0.04], [0.045, 0], [0.03, 0.04], [0.026, 0.13],
          [0.04, 0.2], [0.034, 0.24], [0.001, 0.25],
        ],
        10,
      ).rotateZ(Math.PI / 2),
      PAINT.bone, [0, length, 0],
    )
    .add(new THREE.CylinderGeometry(0.036, 0.036, 0.1, 12), color, [0, length - 0.12, 0])
  moving.bake(arm)

  return {
    object,
    solids: [{ x: 0, z: -0.14, half: [0.58, 0.18], top: pivotY + fan }],
    grips: { right: anchor(arm, [0.13, length, 0]), left: anchor(arm, [-0.13, length, 0]) },
    setPosition(value) {
      arm.rotation.z = swing * (0.5 - value)
    },
  }
}

/** What a player weighs one side against the other with. */
export interface Slider extends Prop {
  /** -1 is far left, 1 far right for the person in front of it. */
  setPosition(value: number): void
  readonly grips: Grips
}

/** A brass fish threaded on a graduated balance beam; the beam dips to the side the fish swims to. */
export function slider({ length = 2.4, color = PAINT.coral }: { length?: number; color?: string } = {}): Slider {
  const object = new THREE.Group()
  const beamY = 1.02
  const mark = against(color, [PAINT.crimson, PAINT.navy])
  const still = new Assembly()
    .add(plinth(0.36, 0.26), PAINT.cream, [0, 0, -0.06], [0, 0, 0], PLASTER)
    .add(
      cutout(outline([[-0.15, 0.2], [-0.1, 0.62], [-0.028, beamY - 0.02], [0.028, beamY - 0.02], [0.1, 0.62], [0.15, 0.2]]), 0.1),
      PAINT.ochre, [0, 0, -0.06],
    )
    .add(new THREE.CylinderGeometry(0.05, 0.05, 0.26, 14).rotateX(Math.PI / 2), PAINT.bark, [0, beamY - 0.02, -0.02])
    .add(arcBand(0.3, 0.36, -Math.PI / 2 - 0.34, -Math.PI / 2 + 0.34, 0.04, 8), PAINT.bone, [0, beamY - 0.02, 0.08])

  const beam = joint(object, [0, beamY, -0.02])
  const half = length / 2
  const run = half - 0.4
  const scale = new Assembly()
    .add(new THREE.BoxGeometry(length, 0.1, 0.075), PAINT.bone)
    .add(new THREE.SphereGeometry(0.095, 16, 12), color, [-half - 0.04, 0, 0])
    .add(new THREE.SphereGeometry(0.095, 16, 12), color, [half + 0.04, 0, 0])
    .add(rod([0, -0.02, 0.1], [0, -0.38, 0.1], 0.022, 0.006, 8), mark)
  for (let i = -5; i <= 5; i++) {
    const big = i === 0 || Math.abs(i) === 5
    scale.add(new THREE.BoxGeometry(big ? 0.05 : 0.026, big ? 0.17 : 0.112, 0.092), i === 0 ? PAINT.gold : PAINT.navy, [(i / 5) * run, 0, 0])
  }

  const fish = joint(beam)
  const body = hull(
    [
      { z: -0.33, w: 0.07, top: 0.08, bottom: -0.08 },
      { z: -0.25, w: 0.12, top: 0.14, bottom: -0.13 },
      { z: -0.08, w: 0.155, top: 0.2, bottom: -0.17 },
      { z: 0.1, w: 0.125, top: 0.165, bottom: -0.14 },
      { z: 0.24, w: 0.07, top: 0.09, bottom: -0.08 },
    ],
    16,
  ).rotateY(Math.PI / 2)
  const tail = (s: number): THREE.Shape => outline([[-0.24, 0.05 * s], [-0.3, 0.12 * s], [-0.46, 0.24 * s], [-0.41, 0.09 * s], [-0.34, 0.055 * s]])
  const swimmer = new Assembly()
    .add(body.rotateY(Math.PI), color)
    .add(new THREE.TorusGeometry(0.1, 0.022, 8, 22), PAINT.gold, [0.315, 0, 0], [0, Math.PI / 2, 0])
    .add(cutout(tail(1), 0.06), PAINT.gold)
    .add(cutout(tail(-1), 0.06), PAINT.gold)
    .add(new THREE.CylinderGeometry(0.034, 0.034, 0.27, 14).rotateX(Math.PI / 2), PAINT.bone, [0.2, 0.055, 0])
    .add(new THREE.CylinderGeometry(0.016, 0.016, 0.285, 10).rotateX(Math.PI / 2), PAINT.night, [0.2, 0.055, 0])
    .add(cutout(outline([[-0.07, 0.15], [0.07, 0.15], [0.012, 0.45], [-0.012, 0.45]]), 0.05), mark, [0, 0, 0.02])
    .add(rod([0.12, 0.15, 0], [0.12, 0.27, 0.02], 0.02, 0.02), PAINT.bark)
    .add(rod([-0.12, 0.15, 0], [-0.12, 0.27, 0.02], 0.02, 0.02), PAINT.bark)
    .add(rod([-0.2, 0.27, 0.02], [0.2, 0.27, 0.02], 0.026, 0.026, 10), PAINT.bone)
  const follow = jointed(object, half + 1.2, [[object, still], [beam, scale], [fish, swimmer]])

  return {
    object,
    solids: [{ x: 0, z: -0.06, half: [half, 0.1], top: beamY + 0.1 }],
    grips: { right: anchor(fish, [0.14, 0.28, 0.02]), left: anchor(fish, [-0.14, 0.28, 0.02]) },
    setPosition(value) {
      fish.position.x = value * run
      beam.rotation.z = -value * 0.1
      follow()
    },
  }
}

/** What a player winds round and round. */
export interface Crank extends Prop {
  /** Positive winds anticlockwise for the person in front of it. */
  setAngle(rad: number): void
  readonly grips: Grips
}

/** An ammonite whose last whorl unrolls into the arm of a crank; both hands share the knob, which stands on top at zero. */
export function crank({ radius = 0.42, color = PAINT.terracotta }: { radius?: number; color?: string } = {}): Crank {
  const object = new THREE.Group()
  const height = 1.26
  const mark = against(color, [PAINT.lemon, PAINT.navy])
  const size = radius * 0.74
  const still = new Assembly()
    .add(
      turned([[0.36, -1.2], [0.36, 0.06], [0.3, 0.1], [0.28, 0.24], [0.18, 0.32], [0.12, 0.6], [0.15, height - size * 0.6]], 18),
      PAINT.cream, [0, 0, -0.16], [0, 0, 0], PLASTER,
    )
    .add(
      turned([[size * 0.96, -0.16], [size * 1.14, -0.13], [size * 1.14, -0.02], [size * 1.02, 0], [0.05, 0.002]], 32).rotateX(Math.PI / 2),
      (_x, _y, z) => (z > -0.005 ? PAINT.bone : PAINT.ochre), [0, height, -0.1],
    )
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU
    still.add(
      new THREE.SphereGeometry(i === 0 ? 0.065 : 0.042, 12, 8), i === 0 ? mark : PAINT.bark,
      [Math.sin(a) * size * 1.16, height + Math.cos(a) * size * 1.16, -0.17],
    )
  }
  still.bake(object)

  const shell = joint(object, [0, height, 0])
  const far = radius * 0.94
  const bend = size * 0.72
  const leave = Math.PI / 2 - Math.acos(bend / far)
  const front = 0.03
  const whorl: Knot[] = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40
    const a = leave - (1 - t) * 2.2 * TAU
    const r = bend * Math.pow(0.15, 1 - t)
    return { at: [Math.cos(a) * r, Math.sin(a) * r, front + 0.05 * (1 - t)], r: r * 0.4 + 0.004, wide: 0.8 }
  })
  const end = (whorl[40] as Knot).at
  for (const [t, r] of [[0.4, 0.068], [0.75, 0.052], [1, 0.054]] as const) {
    whorl.push({ at: [end[0] * (1 - t), end[1] + (far - end[1]) * t, front + 0.02 * t], r, wide: 0.8 })
  }
  const sides = 10
  const steps = 72
  new Assembly()
    .add(loft(whorl, { sides, steps, side: [0, 0, 1] }), (_x, _y, _z, face) => (Math.floor(face / (sides * 2)) >= steps * 0.955 ? PAINT.gold : color))
    .add(
      turned([[0.034, 0], [0.038, 0.05], [0.056, 0.08], [0.048, 0.14], [0.064, 0.2], [0.054, 0.24], [0.001, 0.25]], 14).rotateX(Math.PI / 2),
      mark, [0, far, front + 0.02],
    )
    .add(new THREE.SphereGeometry(size * 0.12, 12, 8), PAINT.gold, [0, 0, front + 0.05])
    .bake(shell)

  return {
    object,
    solids: [{ x: 0, z: -0.12, half: [size * 1.1, 0.24], top: height + size * 1.1 }],
    grips: { right: anchor(shell, [0, far, front + 0.2]), left: anchor(shell, [0, far, front + 0.12]) },
    setAngle(rad) {
      shell.rotation.z = rad
    },
  }
}

/** What a player hauls a load up with, hand over hand. */
export interface Windlass extends Prop {
  /** Positive winds the rope in, coil by coil; the bucket stands in the rim of the well after the first turn and hangs free after two. */
  setAngle(rad: number): void
  /** The hands climb from spoke to spoke while it turns. */
  readonly grips: Grips
}

/** A rope drum carried by two diving whales, with a bucket in the well below. */
export function windlass({ color = PAINT.azure }: { color?: string } = {}): Windlass {
  const object = new THREE.Group()
  const axle = 1.08
  const post = 0.72
  const wellZ = -0.3
  const drumR = 0.14
  const still = new Assembly()
  const half: ReadonlyArray<readonly [number, number]> = [
    [0.2, -1.2], [0.19, 0.1], [0.13, 0.6], [0.085, 1.0], [0.07, 1.22], [0.16, 1.34], [0.34, 1.42], [0.5, 1.6], [0.36, 1.6],
    [0.16, 1.54], [0, 1.44],
  ]
  const fluke = outline([...half, ...[...half].slice(0, -1).reverse().map(([x, y]) => [-x, y] as const)])
  for (const s of [-1, 1]) {
    still.add(cutout(fluke, 0.13), color, [s * post, 0, -0.02])
    still.add(new THREE.CylinderGeometry(0.075, 0.075, 0.2, 14).rotateX(Math.PI / 2), PAINT.gold, [s * post, axle, -0.02])
    still.add(plinth(0.32, 0.16, 14), PAINT.cream, [s * post, 0, -0.02], [0, 0, 0], PLASTER)
  }
  still
    .add(
      turned([[0.46, -1.4], [0.46, 0.24], [0.5, 0.28], [0.5, 0.36], [0.36, 0.36], [0.35, 0.1], [0.35, -0.5]], 24), PAINT.cream,
      [0, 0, wellZ], [0, 0, 0], PLASTER,
    )
    .add(new THREE.CylinderGeometry(0.35, 0.35, 0.02, 22), PAINT.night, [0, 0.02, wellZ])

  const drum = joint(object, [0, axle, 0])
  const count = 5
  const pitch = TAU / count
  const arm = 0.33
  const wheelX = 0.4
  const mark = against(color)
  const roll = new Assembly().add(new THREE.CylinderGeometry(0.045, 0.045, post * 2 + 0.24, 12).rotateZ(Math.PI / 2), PAINT.bark)
  roll.add(
    turned([[0.18, -0.29], [0.18, -0.25], [drumR - 0.02, -0.24], [drumR - 0.02, 0.24], [0.18, 0.25], [0.18, 0.29]], 18).rotateZ(Math.PI / 2),
    PAINT.ochre,
  )
  for (const [n, s] of [1, -1].entries()) {
    roll.add(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 16).rotateZ(Math.PI / 2), PAINT.gold, [s * wheelX, 0, 0])
    for (let k = 0; k < count; k++) {
      const spoke = turned([[0.034, 0.08], [0.03, arm - 0.12], [0.045, arm - 0.08], [0.05, arm + 0.04], [0.032, arm + 0.08], [0.001, arm + 0.085]], 9)
      roll.add(spoke, n === 0 && k === 0 ? mark : PAINT.bone, [s * wheelX, 0, 0], [(k + n * 0.5) * pitch, 0, 0])
    }
  }
  const coils = Array.from({ length: 6 }, (_, i) => joint(drum, [-0.2 + i * 0.08, 0, 0]))
  const coil = new THREE.TorusGeometry(drumR, 0.042, 8, 22).rotateY(Math.PI / 2)

  const bucket = joint(object, [0, 0, wellZ + 0.12])
  const pail = new Assembly()
    .add(turned([[0.001, -0.3], [0.13, -0.3], [0.185, 0], [0.165, 0], [0.12, -0.26], [0.001, -0.26]], 16), PAINT.wood)
    .add(new THREE.CylinderGeometry(0.16, 0.16, 0.02, 16), PAINT.turquoise, [0, -0.05, 0])
    .add(new THREE.TorusGeometry(0.172, 0.022, 7, 20).rotateX(Math.PI / 2), PAINT.iron, [0, -0.1, 0])
    .add(new THREE.TorusGeometry(0.17, 0.02, 7, 16, Math.PI), PAINT.iron)
  const rope = joint(object, [0, axle, wellZ + 0.12])
  const strand = new Assembly().add(new THREE.CylinderGeometry(0.03, 0.03, 1, 8).translate(0, -0.5, 0), PAINT.bone)
  const settle = jointed(object, 2.4, [
    [object, still], [drum, roll], [bucket, pail], [rope, strand], ...coils.map((at) => [at, new Assembly().add(coil, PAINT.bone)] as const),
  ])

  const right = anchor(object, [wheelX, axle, 0])
  const left = anchor(object, [-wheelX, axle, 0])
  /** A hand rides a spoke down over the front, then reaches up for the next one. */
  const follow = (hand: THREE.Object3D, turned: number): void => {
    const p = turned / pitch - Math.floor(turned / pitch)
    const ride = 0.72
    const back = smoothstep(ride, 1, p)
    const a = (p < ride ? p : ride * (1 - back)) * pitch + 0.42
    const lift = Math.sin(back * Math.PI) * 0.07
    hand.position.y = axle + Math.cos(a) * (arm + lift)
    hand.position.z = Math.sin(a) * (arm + lift)
  }
  const setAngle = (rad: number): void => {
    drum.rotation.x = rad
    follow(right, rad - 0.42)
    follow(left, rad - 0.42 + pitch * 0.5)
    const y = clamp(-0.4 + (rad / TAU) * 0.6, -0.4, 0.72)
    bucket.position.y = y
    rope.scale.y = axle - y - 0.17
    const wound = 1 + ((y + 0.4) / 1.12) * (coils.length - 1)
    coils.forEach((at, i) => at.scale.set(1, 0.55 + 0.45 * clamp(wound - i, 0, 1), 0.55 + 0.45 * clamp(wound - i, 0, 1)))
    settle()
  }
  setAngle(0)
  return {
    object,
    solids: [
      { x: 0, z: -0.04, half: [post + 0.2, 0.18], top: 1.4 },
      { x: 0, z: wellZ, radius: 0.5, top: 0.4 },
    ],
    grips: { right, left },
    setAngle,
  }
}
