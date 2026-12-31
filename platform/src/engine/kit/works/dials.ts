import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { turned } from '@/engine/kit/shapes'
import { ink } from '@/engine/render/InkMaterial'
import { clamp, lerp } from '@/world/noise'
import {
  arcBand, Assembly, cutout, joint, loft, outline, petal, PLASTER, plinth, rod, shaded, smoothOutline, TAU, tusk, twistOf,
  type Surface, type Vec3,
} from './parts'
import { falling, jointed, running } from './stream'

/** Machines that show a number or the hour: gauge, water column, water clock, sundial, orrery. */

/** Enamel catches light even in shade, so a dial can always be read. */
const ENAMEL: Surface = { glow: 0.5, hatch: 0.4 }

/** Colours of every goal in the waterworks: crimson with bone stripes, never used for anything else. */
const GOAL = [PAINT.crimson, PAINT.bone] as const

/** Shows one value against painted ranges and a goal. */
export interface Gauge extends Prop {
  /** 0 is lower left, 1 lower right, clockwise. */
  setValue(value: number): void
  /** Plants the striped flag at a value, or takes it away. */
  setTarget(value: number | null): void
}

/** Size and painted ranges of a gauge. */
export interface GaugeOptions {
  /** Diameter of the dial in metres. */
  size?: number
  color?: string
  /** Painted stretches of the scale. */
  bands?: ReadonlyArray<{ from: number; to: number; color: string }>
}

/** A dial worn by a sunfish that stands on its lower fin. */
export function gauge({ size = 1.2, color = PAINT.azure, bands = [] }: GaugeOptions = {}): Gauge {
  const object = new THREE.Group()
  const r = size / 2
  const height = 0.72 + r * 1.35
  const angleOf = (v: number): number => THREE.MathUtils.degToRad(225 - 270 * v)
  const P = (list: ReadonlyArray<readonly [number, number]>): ReadonlyArray<readonly [number, number]> => list.map(([x, y]) => [x * r, y * r] as const)
  const fish = smoothOutline(
    P([
      [-1.44, -0.1], [-1.36, 0.1], [-1.2, 0.36], [-0.86, 0.86], [-0.2, 1.17], [0.5, 1.08], [1.02, 0.72], [1.36, 0.8],
      [1.3, 0.42], [1.46, 0.14], [1.32, -0.12], [1.42, -0.44], [1.24, -0.76], [0.98, -0.74], [0.5, -1.08], [-0.2, -1.17],
      [-0.86, -0.86], [-1.2, -0.42], [-1.4, -0.26],
    ]),
    4,
  )
  const back = outline(P([[-0.25, 1.05], [0.2, 1.62], [0.72, 2.24], [0.86, 2.2], [0.72, 1.6], [0.72, 0.95]]))
  const foot = outline(P([[-0.42, -1.0], [-0.2, -1.5], [-0.12, -(height - 0.1) / r], [0.4, -(height - 0.1) / r], [0.52, -1.5], [0.7, -0.92]]))
  const still = new Assembly()
    .add(plinth(0.42, 0.28), PAINT.cream, [0.12 * r, 0, -0.06], [0, 0, 0], PLASTER)
    .add(cutout(fish, 0.18), color, [0, height, -0.1])
    .add(cutout(back, 0.09), PAINT.ochre, [0, height, -0.1])
    .add(cutout(foot, 0.11), PAINT.ochre, [0, height, -0.1])
    .add(new THREE.CylinderGeometry(r * 0.1, r * 0.1, 0.2, 14).rotateX(Math.PI / 2), PAINT.bone, [-1.12 * r, height + 0.2 * r, -0.09])
    .add(new THREE.CylinderGeometry(r * 0.045, r * 0.045, 0.214, 12).rotateX(Math.PI / 2), PAINT.night, [-1.12 * r, height + 0.2 * r, -0.09])
    .add(turned([[r * 1.04, -0.02], [r * 1.04, 0.08], [r * 0.98, 0.1], [r * 0.93, 0.08], [r * 0.93, 0]], 44).rotateX(Math.PI / 2), PAINT.gold, [0, height, 0])
  for (const [x0, x1, y1] of [[0.12, 0.5, 1.82], [0.34, 0.6, 1.72], [0.54, 0.67, 1.6]] as const) still.add(
    rod([x0 * r, 1.12 * r, 0], [x1 * r, y1 * r, 0], 0.012, 0.008, 6), PAINT.bark, [0, height, -0.05],
  )
  still.add(new THREE.CylinderGeometry(r * 0.95, r * 0.95, 0.03, 44).rotateX(Math.PI / 2), PAINT.bone, [0, height, 0.02], [0, 0, 0], ENAMEL)
  for (const band of bands) still.add(
    arcBand(r * 0.6, r * 0.76, angleOf(band.to), angleOf(band.from), 0.02, 24), band.color, [0, height, 0.032], [0, 0, 0],
    ENAMEL,
  )
  for (let i = 0; i <= 10; i++) {
    const a = angleOf(i / 10)
    const big = i % 5 === 0
    const l = big ? r * 0.2 : r * 0.12
    const at = r * 0.9 - l / 2
    still.add(new THREE.BoxGeometry(l, big ? r * 0.06 : r * 0.032, 0.025), PAINT.navy, [Math.cos(a) * at, height + Math.sin(a) * at, 0.035], [0, 0, a], ENAMEL)
  }

  const needle = joint(object, [0, height, 0.075])
  const hand = new Assembly()
    .add(cutout(outline(P([[-0.1, -0.055], [0.62, -0.03], [0.84, 0], [0.62, 0.03], [-0.1, 0.055]])), 0.022), PAINT.night)
    .add(arcBand(r * 0.13, r * 0.27, Math.PI - 1.05, Math.PI + 1.05, 0.022, 12), PAINT.night)
    .add(turned([[r * 0.13, -0.03], [r * 0.13, 0.012], [r * 0.07, 0.035], [0.001, 0.04]], 18).rotateX(Math.PI / 2), PAINT.gold)

  const flag = joint(object, [0, height, 0.06])
  const cloth = outline(P([[1.24, -0.02], [1.7, -0.02], [1.64, -0.3], [1.5, -0.24], [1.36, -0.4], [1.24, -0.36]]))
  const goal = new Assembly()
    .add(rod([r * 0.98, 0, 0], [r * 1.78, 0, 0], 0.017, 0.012), PAINT.bark)
    .add(cutout(outline(P([[0.86, 0], [1.1, 0.12], [1.1, -0.12]])), 0.05), GOAL[0])
    .add(cutout(cloth, 0.02), GOAL[0])
    .add(cutout(outline(P([[1.39, -0.01], [1.54, -0.01], [1.54, -0.26], [1.39, -0.37]])), 0.032), GOAL[1])
  flag.visible = false
  const follow = jointed(object, height + r * 2.4, [[object, still], [needle, hand], [flag, goal]])

  const setValue = (value: number): void => {
    needle.rotation.z = angleOf(value)
    follow()
  }
  setValue(0)
  return {
    object,
    solids: [{ x: 0, z: -0.08, half: [r * 1.25, 0.16], top: height + r * 1.1 }],
    setValue,
    setTarget(value) {
      flag.visible = value !== null
      if (value !== null) flag.rotation.z = angleOf(value)
      follow()
    },
  }
}

/** Shows an amount of water and the band it ought to stand in. */
export interface Column extends Prop {
  /** 0 empty, 1 full. */
  setLevel(value: number): void
  /** Straps the striped goal band around the cage between two levels, or takes it away. */
  setTarget(band: { low: number; high: number } | null): void
}

/** Water standing free between the measuring rods of a bronze jellyfish. */
export function column({ height = 2.4, radius = 0.28, color = PAINT.coral }: { height?: number; radius?: number; color?: string } = {}): Column {
  const object = new THREE.Group()
  const base = 0.46
  const reach = radius + 0.14
  const still = new Assembly()
    .add(plinth(reach + 0.16, 0.3), PAINT.cream, [0, 0, 0], [0, 0, 0], PLASTER)
    .add(
      turned(
        [[radius * 0.7, 0.28], [reach + 0.07, 0.36], [reach + 0.09, base], [reach + 0.02, base + 0.03], [radius * 0.98, base - 0.02], [0.001, base - 0.03]],
        26,
      ),
      PAINT.ochre,
    )
  const rodHeight = height + 0.12
  const blocks = 10
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2
    const at: Vec3 = [Math.sin(a) * reach, base, Math.cos(a) * reach]
    still
      .add(
        new THREE.BoxGeometry(0.085, height, 0.085, 1, blocks, 1).translate(0, height / 2, 0),
        (_x, y) => (Math.floor((y / height) * blocks) % 2 === 0 ? PAINT.ochre : PAINT.gold), at, [0, a, 0],
      )
      .add(new THREE.BoxGeometry(0.085, rodHeight - height, 0.085).translate(0, (rodHeight + height) / 2, 0), PAINT.ochre, at, [0, a, 0])
    for (const part of [0, 0.5, 1]) still.add(new THREE.BoxGeometry(0.125, 0.05, 0.125), PAINT.navy, [at[0], base + part * height, at[2]], [0, a, 0])
  }
  const bell = base + rodHeight
  const w = reach * 1.5
  still
    .add(
      turned(
        [
          [0.001, 0.06], [w * 0.8, 0.02], [w, 0], [w * 1.04, 0.05], [w * 0.98, 0.2], [w * 0.78, 0.38], [w * 0.42, 0.52],
          [w * 0.16, 0.57], [w * 0.13, 0.66], [0.001, 0.7],
        ],
        28,
      ),
      (_x, y) => (y > 0.5 ? PAINT.gold : color), [0, bell, 0],
    )
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * TAU
    still.add(
      new THREE.SphereGeometry(w * 0.2, 12, 8).scale(1, 0.8, 0.7), k % 2 === 0 ? PAINT.gold : PAINT.bone,
      [Math.sin(a) * w * 0.95, bell + 0.02, Math.cos(a) * w * 0.95], [0, a, 0],
    )
  }
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2 + 1.05
    const d = w * 0.92
    const long = height * (k % 2 === 0 ? 0.21 : 0.15)
    const q = (t: number, off: number): readonly [number, number, number] => [
      Math.sin(a) * (d + off) + Math.cos(a) * off, bell - t * long, Math.cos(a) * (d + off) - Math.sin(a) * off,
    ]
    still.add(
      loft(
        [
          { at: q(0, 0), r: 0.034 }, { at: q(0.3, 0.035), r: 0.028 }, { at: q(0.6, -0.035), r: 0.022 },
          { at: q(0.85, 0.03), r: 0.016 }, { at: q(1, -0.01), r: 0.008 },
        ],
        { sides: 6, steps: 18 },
      ),
      PAINT.gold,
    )
  }

  const water = shaded(new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius, 1, 26, 1, true).translate(0, 0.5, 0),
    ink({ color: PAINT.turquoise, pattern: 'water', scale: 0.12, local: true, hatch: 0.3 }),
  ))
  water.position.y = base - 0.02
  object.add(water)
  const float = joint(object)
  const buoy = new Assembly()
    .add(new THREE.CylinderGeometry(radius * 0.995, radius * 0.995, 0.02, 26), PAINT.sky)
    .add(new THREE.TorusGeometry(radius + 0.02, 0.034, 8, 30).rotateX(Math.PI / 2), PAINT.lemon)
    .add(turned([[0.001, -0.02], [radius * 0.42, 0], [radius * 0.5, 0.06], [radius * 0.3, 0.13], [0.02, 0.17], [0.015, 0.3], [0.001, 0.3]], 16), PAINT.lemon)
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2
    buoy.add(
      new THREE.ConeGeometry(0.045, 0.1, 4).rotateX(Math.PI / 2), PAINT.lemon,
      [Math.sin(a) * (radius + 0.06), 0, Math.cos(a) * (radius + 0.06)], [0, a, 0],
    )
  }

  const goal = joint(object)
  const wide = reach + 0.055
  const hoop = (_x: number, _y: number, _z: number, face: number): string => (Math.floor(face / 2) % 8 < 4 ? GOAL[0] : GOAL[1])
  const low = joint(goal)
  const high = joint(goal)
  const ring = new THREE.CylinderGeometry(wide, wide, 0.11, 32, 1, true)
  const band = (): Assembly => new Assembly().add(ring, hoop, [0, 0, 0], [0, 0, 0], { side: THREE.DoubleSide, line: 0.6 })
  const straps = joint(goal)
  const strap = new Assembly()
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2
    strap.add(new THREE.BoxGeometry(0.15, 1, 0.02).translate(0, 0.5, 0), GOAL[0], [Math.sin(a) * wide, 0, Math.cos(a) * wide], [0, a, 0])
  }
  goal.visible = false
  const follow = jointed(object, bell + 1.2, [[object, still], [float, buoy], [low, band()], [high, band()], [straps, strap]])

  const setLevel = (value: number): void => {
    const h = Math.max(0.015, value) * height
    water.scale.y = h + 0.02
    float.position.y = base + h
    follow()
  }
  setLevel(0)
  return {
    object,
    solids: [{ x: 0, z: 0, radius: reach + 0.1, top: bell + 0.5 }],
    setLevel,
    setTarget(band) {
      goal.visible = band !== null
      if (band) {
        low.position.y = base + band.low * height
        high.position.y = base + band.high * height
        straps.position.y = low.position.y
        straps.scale.y = Math.max(0.01, (band.high - band.low) * height)
      }
      follow()
    },
  }
}

/** Shows how much of a span of time has gone. */
export interface WaterClock extends Prop {
  /** 0 is the start, 1 the end: the snail has reached the bell. */
  setFraction(value: number): void
}

/** Time as a climbing snail: it crawls up a graduated reed on its own wet trail while a thread of water fills the bowl. */
export function waterClock({ height = 2.5, color = PAINT.coral }: { height?: number; color?: string } = {}): WaterClock {
  const object = new THREE.Group()
  const foot = 0.62
  const run = height - foot - 0.42
  const width = 0.3
  const reed = 0.02
  const still = new Assembly()
    .add(
      turned([[0.62, -1.2], [0.62, 0.06], [0.5, 0.12], [0.46, 0.26], [0.66, 0.42], [0.68, 0.5], [0.6, 0.5], [0.56, 0.4], [0.3, 0.32], [0.001, 0.32]], 28),
      PAINT.cream, [0, 0, 0], [0, 0, 0], PLASTER,
    )
    .add(
      cutout(
        smoothOutline(
          [
            [-width * 0.62, 0.3], [-width * 0.66, 0.9], [-width * 0.6, height - 0.3], [-width * 0.3, height - 0.02],
            [width * 0.3, height - 0.02], [width * 0.6, height - 0.3], [width * 0.66, 0.9], [width * 0.62, 0.3],
          ],
          3,
        ),
        0.09,
      ),
      PAINT.ochre, [0, 0, -0.05],
    )
    .add(new THREE.BoxGeometry(width, run + 0.1, 0.03).translate(0, run / 2, 0), PAINT.bone, [0, foot, 0.0], [0, 0, 0], ENAMEL)
    .add(turned([[0.02, 0.07], [0.05, 0.05], [0.085, -0.03], [0.1, -0.05], [0.03, -0.05]], 14), PAINT.gold, [0, height - 0.24, 0.12])
    .add(rod([0, height - 0.12, 0], [0, height - 0.17, 0.12], 0.018), PAINT.bark)
  for (let i = 0; i <= 12; i++) {
    const big = i % 3 === 0
    still.add(
      new THREE.BoxGeometry(big ? 0.1 : 0.06, big ? 0.03 : 0.018, 0.02), PAINT.navy,
      [width / 2 - (big ? 0.05 : 0.03), foot + (i / 12) * run, reed], [0, 0, 0], ENAMEL,
    )
  }
  const bowlY = height + 0.1
  const lobes = 11
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * TAU
    still.add(
      petal({ length: 0.62, width: 0.42, curl: 0.62, cup: 0.3, thick: 0.03, blunt: 2.6 }), i % 2 === 0 ? color : PAINT.bone,
      [Math.sin(a) * 0.02, bowlY - 0.02, Math.cos(a) * 0.02], [0, a, 0],
    )
  }
  still.add(turned([[0.001, -0.12], [0.1, -0.1], [0.12, 0], [0.05, 0.08]], 14), PAINT.gold, [0, bowlY - 0.02, 0])
  still.add(
    loft(
      [
        { at: [0.1, bowlY - 0.04, 0.02], r: 0.035 }, { at: [0.26, bowlY - 0.06, 0.04], r: 0.032 },
        { at: [0.36, bowlY - 0.14, 0.05], r: 0.03 }, { at: [0.38, bowlY - 0.24, 0.05], r: 0.034 },
      ],
      { sides: 8, steps: 10, side: [0, 0, 1] },
    ),
    PAINT.gold,
  )

  const below = shaded(new THREE.Mesh(new THREE.CircleGeometry(0.585, 28).rotateX(-Math.PI / 2), running(0.05, 0.16)), false)
  object.add(below)
  const fallTop = bowlY - 0.24
  const thread = shaded(new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 1, 8, 1, true).translate(0, -0.5, 0), falling(undefined, 0.05)), false)
  thread.position.set(0.38, fallTop, 0.05)
  object.add(thread)
  const trail = shaded(new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.4, 1, 0.024).translate(0, 0.5, 0),
    ink({ color: PAINT.turquoise, local: true, hatch: 0.4, glow: 0.5 }),
  ), false)
  trail.position.set(-width * 0.22, foot, reed)
  object.add(trail)
  const snail = joint(object, [-width * 0.16, foot, 0.05])
  snail.scale.setScalar(1.4)
  const coil: Array<{ at: Vec3; r: number }> = []
  for (let i = 0; i <= 22; i++) {
    const t = i / 22
    const a = 0.4 + t * 1.75 * TAU
    const r = 0.115 * Math.pow(0.22, t)
    coil.push({ at: [Math.cos(a) * r + 0.03, Math.sin(a) * r, 0.12 + t * 0.07], r: 0.075 * Math.pow(0.24, t) + 0.004 })
  }
  const body = new Assembly()
    .add(
      loft(
        [
          { at: [0.02, -0.2, 0.0], r: 0.018 }, { at: [0, -0.08, 0.02], r: 0.05, wide: 1.3 },
          { at: [0, 0.12, 0.03], r: 0.055, wide: 1.2 }, { at: [-0.01, 0.24, 0.08], r: 0.05 },
          { at: [-0.01, 0.3, 0.13], r: 0.035 },
        ],
        { sides: 9, steps: 14 },
      ),
      PAINT.bone,
    )
    .add(loft(coil, { sides: 9, steps: 38, side: [0, 0, 1] }), (_x, _y, _z, face) => (Math.floor(face / 18) % 6 === 5 ? PAINT.gold : color))
    .add(rod([-0.03, 0.3, 0.13], [-0.06, 0.4, 0.17], 0.01), PAINT.bone)
    .add(rod([0.02, 0.3, 0.13], [0.05, 0.4, 0.17], 0.01), PAINT.bone)
    .add(new THREE.SphereGeometry(0.022, 8, 6), PAINT.night, [-0.06, 0.41, 0.17])
    .add(new THREE.SphereGeometry(0.022, 8, 6), PAINT.night, [0.05, 0.41, 0.17])
  const follow = jointed(object, height + 0.8, [[object, still], [snail, body]])

  const setFraction = (value: number): void => {
    const f = clamp(value, 0, 1)
    snail.position.y = foot + f * run
    trail.scale.y = Math.max(0.001, f * run)
    trail.visible = f > 0.002
    thread.visible = f < 0.999
    below.position.y = lerp(0.35, 0.47, f)
    thread.scale.y = fallTop - below.position.y
    follow()
  }
  setFraction(0)
  return { object, solids: [{ x: 0, z: 0, radius: 0.66, top: height + 0.3 }], setFraction }
}

/** A place where an hour of the day can be marked. */
export interface Sundial extends Prop {
  /** Plants the striped flag at an hour (0..12, 6 is straight behind the sail seen from the front), or takes it away. */
  setMark(hour: number | null): void
}

/** The sail of a buried sailfish; its shadow wanders over twelve hour stones on a low round floor. */
export function sundial({ radius = 2.2, color = PAINT.azure }: { radius?: number; color?: string } = {}): Sundial {
  const object = new THREE.Group()
  const R = radius
  const still = new Assembly()
    .add(
      turned([[R + 0.3, -1.2], [R + 0.3, 0.05], [R + 0.22, 0.09], [R + 0.08, 0.09], [R + 0.04, 0.16], [R, 0.18], [0.001, 0.18]], 48),
      PAINT.cream, [0, 0, 0], [0, 0, 0], { pattern: 'stone', scale: 0.5, local: false },
    )
    .add(arcBand(R * 0.5, R * 0.54, 0, TAU - 0.001, 0.02, 48).rotateX(-Math.PI / 2), PAINT.ochre, [0, 0.185, 0], [0, 0, 0], { hatch: 0.6 })
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * TAU
    const big = h % 3 === 0
    const at: Vec3 = [Math.sin(a) * R * 0.8, 0.17, Math.cos(a) * R * 0.8]
    still.add(
      turned([[0.001, 0], [big ? 0.2 : 0.13, 0], [big ? 0.17 : 0.11, big ? 0.09 : 0.06], [0.001, big ? 0.12 : 0.08]], 16),
      big ? PAINT.coral : PAINT.bone, at,
    )
    still.add(
      new THREE.BoxGeometry(big ? 0.07 : 0.045, 0.02, R * 0.16), big ? PAINT.navy : PAINT.ochre,
      [Math.sin(a) * R * 0.63, 0.185, Math.cos(a) * R * 0.63], [0, a, 0], { hatch: 0.6 },
    )
  }
  const k = R * 0.5
  const rays: ReadonlyArray<readonly [number, number, number]> = [
    [-0.78, -0.98, 0.66], [-0.62, -0.84, 1.42], [-0.4, -0.42, 1.98], [-0.12, 0.08, 1.9], [0.16, 0.5, 1.5], [0.42, 0.82, 0.98],
    [0.66, 1.04, 0.46],
  ]
  const sail = new THREE.Shape().moveTo(-0.84 * k, 0)
  rays.forEach(([, x, y], i) => {
    const before = rays[i - 1]
    if (!before) sail.lineTo(x * k, y * k)
    else sail.quadraticCurveTo(((x + before[1]) / 2) * 0.84 * k, ((y + before[2]) / 2) * 0.84 * k, x * k, y * k)
  })
  sail.quadraticCurveTo(0.86 * k, 0.2 * k, 0.84 * k, 0)
  const course: Vec3 = [0, 0.95, 0]
  still.add(cutout(sail, 0.05).rotateY(Math.PI / 2), color, [0, 0.2, 0], course)
  for (const [x0, x1, y1] of rays) still.add(rod([0, 0, -x0 * k], [0, y1 * 1.02 * k, -x1 * 1.02 * k], 0.055, 0.036, 6), PAINT.gold, [0, 0.2, 0], course)
  still.add(
    loft(
      [
        { at: [0, 0.12, -1.15 * k], r: 0.04 }, { at: [0, 0.2, -0.75 * k], r: 0.16 }, { at: [0, 0.2, 0], r: 0.2 },
        { at: [0, 0.2, 0.7 * k], r: 0.15 }, { at: [0, 0.12, 1.1 * k], r: 0.05 },
      ],
      { sides: 12, steps: 14 },
    ),
    color, [0, 0, 0], course,
  )
  still.bake(object)
  const flag = joint(object)
  new Assembly()
    .add(rod([0, 0.1, 0], [0, 1.15, 0], 0.022, 0.016), PAINT.bark)
    .add(cutout(outline([[0, 1.12], [0.46, 1.06], [0.36, 0.95], [0.46, 0.82], [0, 0.78]]), 0.02), GOAL[0])
    .add(cutout(outline([[0.12, 1.11], [0.25, 1.09], [0.25, 0.8], [0.12, 0.79]]), 0.03), GOAL[1])
    .bake(flag)
  flag.visible = false
  return {
    object,
    solids: [
      { x: 0, z: 0, radius: R, top: 0.18, walkable: true },
      { x: 0, z: 0, half: [0.16, k * 1.05], yaw: course[1], top: 0.2 + k * 1.9 },
    ],
    setMark(hour) {
      flag.visible = hour !== null
      if (hour === null) return
      const a = Math.PI - ((hour - 6) / 12) * TAU
      flag.position.set(Math.sin(a) * R * 0.92, 0.12, Math.cos(a) * R * 0.92)
    },
  }
}

/** Shows the pace of something that never ends. */
export interface Orrery extends Prop {
  /**
   * Radians per second of the innermost shell; the others follow more slowly. At rest they hang straight
   * down; the faster they fly, the further they swing out.
   */
  setSpeed(value: number): void
}

/**
 * The old sky as a chair-o-plane: four shells on hinged rods fly around a post that carries a glowing pearl.
 * They fly at the height of a head, so the round stage under them keeps people at a distance.
 */
export function orrery({ color = PAINT.plum }: { color?: string } = {}): Orrery {
  const object = new THREE.Group()
  const stage = 1.72
  const floor = 0.58
  const heart = floor + 2.16
  const still = new Assembly()
    .add(
      turned(
        [
          [stage - 0.08, -1.2], [stage - 0.08, 0.12], [stage - 0.22, 0.2], [stage - 0.22, 0.38], [stage, 0.46], [stage, floor], [0.46, floor],
          [0.42, floor + 0.13], [0.3, floor + 0.18], [0.001, floor + 0.18],
        ],
        44,
      ),
      PAINT.cream, [0, 0, 0], [0, 0, 0], PLASTER,
    )
    .add(arcBand(0.74, 0.86, 0, TAU - 0.001, 0.02, 40).rotateX(-Math.PI / 2), PAINT.gold, [0, floor + 0.005, 0], [0, 0, 0], { hatch: 0.6, line: 0.5 })
    .add(arcBand(1.16, 1.28, 0, TAU - 0.001, 0.02, 48).rotateX(-Math.PI / 2), PAINT.gold, [0, floor + 0.005, 0], [0, 0, 0], { hatch: 0.6, line: 0.5 })
    .add(
      tusk({ length: heart - floor - 0.08, r0: 0.17, r1: 0.075, turns: 2.2, steps: 22 }),
      (_x, _y, _z, face) => (twistOf(face) % 6 < 3 ? color : PAINT.bone), [0, floor + 0.08, 0],
    )
    .add(new THREE.SphereGeometry(0.26, 24, 16), PAINT.lemon, [0, heart, 0], [0, 0, 0], { glow: 1 })
    .add(new THREE.TorusGeometry(0.4, 0.03, 8, 40), PAINT.gold, [0, heart, 0], [1.2, 0.25, 0])

  const worlds: ReadonlyArray<{ far: number; y: number; long: number; rate: number; start: number; build(a: Assembly, at: Vec3): void }> = [
    {
      far: 0.34, y: heart - 0.42, long: 0.52, rate: 1, start: 0.9,
      build: (a, at) => {
        a.add(new THREE.SphereGeometry(0.115, 14, 10), PAINT.coral, at)
        for (let i = 0; i < 9; i++) {
          const y = 1 - (2 * (i + 0.5)) / 9
          const r = Math.sqrt(1 - y * y)
          const way: Vec3 = [Math.cos(i * 2.4) * r, y, Math.sin(i * 2.4) * r]
          const tip = way.map((v, k) => (at[k] as number) + v * 0.2) as unknown as Vec3
          a.add(rod(at, tip, 0.062, 0.006, 6), PAINT.coral)
        }
      },
    },
    {
      far: 0.47, y: heart - 0.54, long: 0.74, rate: 0.62, start: 2.5,
      build: (a, at) => {
        a.add(new THREE.SphereGeometry(0.155, 20, 15), (_x, y) => (Math.abs(y) < 0.054 ? PAINT.bone : PAINT.turquoise), at, [0.3, 0, 0.2])
        a.add(arcBand(0.2, 0.28, 0, TAU - 0.001, 0.03, 30), PAINT.gold, at, [1.25, 0.2, 0])
      },
    },
    {
      far: 0.6, y: heart - 0.66, long: 0.94, rate: 0.4, start: 4.1,
      build: (a, at) => {
        const coil = Array.from({ length: 20 }, (_, i) => {
          const t = i / 19
          const r = 0.15 * Math.pow(0.2, t)
          return { at: [Math.cos(t * 10 + 1.2) * r, Math.sin(t * 10 + 1.2) * r, 0] as Vec3, r: 0.09 * Math.pow(0.22, t) + 0.003 }
        })
        a.add(
          loft(coil, { sides: 10, steps: 34, side: [0, 0, 1] }),
          (_x, _y, _z, face) => (Math.floor(face / 20) % 8 === 7 ? PAINT.bone : PAINT.terracotta), at,
        )
      },
    },
    {
      far: 0.73, y: heart - 0.78, long: 1.06, rate: 0.27, start: 5.6,
      build: (a, at) => {
        a.add(new THREE.SphereGeometry(0.15, 18, 13), PAINT.lavender, at)
        a.add(new THREE.SphereGeometry(0.06, 12, 8), PAINT.bone, [at[0] + 0.17, at[1] + 0.07, at[2] + 0.05])
      },
    },
  ]
  const collar = turned([[0.1, -0.055], [0.15, -0.05], [0.17, 0], [0.15, 0.05], [0.1, 0.055]], 18)
  const sleeves = worlds.map(({ y, start }) => joint(object, [0, y, 0], [0, start, 0]))
  const hinges = worlds.map(({ far }, i) => joint(sleeves[i] as THREE.Group, [far, 0, 0]))
  const follow = jointed(object, heart + 0.4, [
    [object, still],
    ...worlds.flatMap(({ far, long, build }, i) => {
      const arm = new Assembly()
        .add(collar, PAINT.gold)
        .add(
          loft([{ at: [0.1, 0, 0], r: 0.045 }, { at: [far * 0.6, 0.05, 0], r: 0.036 }, { at: [far, 0, 0], r: 0.036 }], { sides: 8, steps: 8, side: [0, 0, 1] }),
          PAINT.ochre,
        )
        .add(new THREE.SphereGeometry(0.058, 12, 8), PAINT.gold, [far, 0, 0])
      const hung = new Assembly().add(rod([0, 0, 0], [0, -long, 0], 0.028, 0.028, 7), PAINT.ochre)
      build(hung, [0, -long, 0])
      return [[sleeves[i] as THREE.Group, arm], [hinges[i] as THREE.Group, hung]] as const
    }),
  ])

  const settled = (): number => 1.3 * Math.tanh(Math.abs(speed) * 0.75)
  let speed = 0.5
  let swing = settled()
  const pose = (): void => {
    for (const hinge of hinges) hinge.rotation.z = swing
    follow()
  }
  pose()
  return {
    object,
    solids: [{ x: 0, z: 0, radius: stage, top: heart }],
    setSpeed(value) {
      speed = value
    },
    update(dt) {
      swing = lerp(swing, settled(), 1 - Math.exp(-3 * dt))
      if (speed === 0 && swing < 0.001) return
      worlds.forEach((w, i) => ((sleeves[i] as THREE.Group).rotation.y += speed * w.rate * dt))
      pose()
    },
  }
}
