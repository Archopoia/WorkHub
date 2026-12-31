import * as THREE from 'three'
import { PAINT } from '../kit/paint'
import type { FigureLook } from './look'
import type { JointName } from './skeleton'
import { hinge, Tailor, type Ring, type Weights } from './Tailor'

/** Ink identities: a contour is drawn wherever two different numbers (or colours) touch. */
const PART = {
  body: 1,
  legs: 3,
  bootR: 4,
  bootL: 5,
  head: 6,
  hat: 7,
  trim: 8,
  armR: 9,
  armL: 10,
  handR: 11,
  handL: 12,
  cape: 13,
  scarf: 14,
  sash: 15,
  pack: 16,
  eyes: 17,
  brows: 18,
  mouth: 19,
  hair: 20,
  wear: 22,
} as const

const INK = '#231d2e'

function smooth(lo: number, hi: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)))
  return t * t * (3 - 2 * t)
}

function torsoWeights(y: number): Weights {
  if (y > 1.33) return [['chest', 1]]
  if (y > 1.15) return hinge('chest', 'spine', y + (1.06 - 1.24), 0.09).map(([j, w]) => [j, w] as const)
  if (y > 1.08) return [['spine', 1]]
  return hinge('spine', 'hips', y + (0.95 - 1.02), 0.06)
}

/** Cloth below the waist hangs from four small joints so legs can push it around. */
function skirtWeights(angle: number, y: number): Weights {
  const k = smooth(0.99, 0.78, y)
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return [
    ['hips', 1 - k],
    [c > 0 ? 'skirtF' : 'skirtB', k * c * c],
    [s > 0 ? 'skirtR' : 'skirtL', k * s * s],
  ]
}

function capeWeights(y: number): Weights {
  const stops: Array<[JointName, number]> = [
    ['cape1', 1.4],
    ['cape2', 1.13],
    ['cape3', 0.86],
    ['cape4', 0.59],
  ]
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i] as [JointName, number]
    const b = stops[i + 1] as [JointName, number]
    if (y >= b[1]) {
      const t = smooth(b[1] - 0.02, a[1], y)
      return [
        [a[0], t],
        [b[0], 1 - t],
      ]
    }
  }
  return [['cape4', 1]]
}

/** Builds the complete, skinned geometry of one person. */
export function cutFigure(look: FigureLook): THREE.BufferGeometry {
  const t = new Tailor()
  const b = look.build
  torso(t, look, b)
  legs(t, look, b)
  arms(t, look, b)
  head(t, look)
  headwear(t, look)
  if (look.cape) cape(t, look.cape, look.garmentTrim, b)
  if (look.scarf) scarf(t, look.scarf, b)
  pack(t, look, b)
  return t.build()
}

function torso(t: Tailor, look: FigureLook, b: number): void {
  const c = look.garmentColor
  const w = (y: number): Weights => torsoWeights(y)
  const upper: Ring[] = [
    { y: 1.505, rx: 0.062, rz: 0.062, w: [['chest', 0.6], ['neck', 0.4]] },
    { y: 1.482, rx: 0.104, rz: 0.083, w: w(1.475) },
    { y: 1.455, rx: 0.158 * b, rz: 0.101, w: w(1.44) },
    { y: 1.405, rx: 0.186 * b, rz: 0.12 * b, w: w(1.39) },
    { y: 1.3, rx: 0.18 * b, rz: 0.13 * b, w: w(1.3) },
    { y: 1.2, rx: 0.168 * b, rz: 0.125 * b, w: w(1.2) },
    { y: 1.1, rx: 0.153 * b, rz: 0.118 * b, w: w(1.1) },
    { y: 1.02, rx: 0.156 * b, rz: 0.12 * b, w: w(1.02) },
    { y: 0.97, rx: 0.168 * b, rz: 0.128 * b, w: [['hips', 1]] },
  ]
  t.loft(upper, { part: PART.body, color: c, sides: 20 })

  const skirt = (hem: number, flare: number, arc?: [number, number], folds = 9): void => {
    const rings: Ring[] = []
    const rows = Math.max(4, Math.round((0.97 - hem) / 0.1))
    for (let i = 0; i <= rows; i++) {
      const u = i / rows
      const y = 0.985 - (0.985 - hem) * u
      const r = 0.168 * b + flare * Math.pow(u, 0.85)
      rings.push({ y, rx: r * 1.04, rz: r * 0.94, w: [], color: u > 0.93 ? look.garmentTrim : c })
    }
    t.loft(rings, {
      part: PART.body,
      color: c,
      sides: 26,
      ...(arc ? { arc } : {}),
      weights: (a, ring) => skirtWeights(a, ring.y),
      shape: (p, a, u) => {
        const k = 1 + 0.075 * u * Math.sin(a * folds + 1.2) + 0.03 * u * Math.sin(a * folds * 2.3)
        p.x *= k
        p.z *= k
        p.y += 0.02 * u * Math.sin(a * folds + 1.2)
      },
    })
  }
  if (look.garment === 'robe') skirt(0.17, 0.17, undefined, 8)
  else if (look.garment === 'coat') skirt(0.4, 0.13, [0.22, Math.PI * 2 - 0.22], 7)
  else if (look.garment === 'tunic') skirt(0.66, 0.085)
  else skirt(0.8, 0.05)

  if (look.garment === 'poncho') {
    const rings: Ring[] = []
    for (let i = 0; i <= 7; i++) {
      const u = i / 7
      const y = 1.5 - 0.56 * Math.pow(u, 1.12)
      rings.push({ y, rx: 0.075 + 0.35 * Math.pow(u, 0.66) * b, rz: 0.075 + 0.2 * Math.pow(u, 0.7) * b, w: [], color: i === 6 || i === 7 ? look.garmentTrim : c })
    }
    t.loft(rings, {
      part: PART.wear + 6,
      color: c,
      sides: 26,
      weights: (a, _ring, u) => {
        const s = Math.sin(a)
        const k = smooth(0.25, 1, u) * s * s * 0.72
        return [
          ['chest', 1 - k],
          [s > 0 ? 'armR' : 'armL', k],
        ]
      },
      shape: (p, a, u) => {
        const point = Math.pow(Math.abs(Math.cos(a)), 3) * 0.13 * u
        p.y -= point
        const k = 1 + 0.03 * u * Math.sin(a * 11)
        p.x *= k
        p.z *= k
      },
    })
  }
  if (look.garment === 'coat') {
    t.loft(
      [
        { y: 1.44, rx: 0.115, rz: 0.108, w: [['chest', 1]] },
        { y: 1.53, rx: 0.098, rz: 0.1, w: [['chest', 0.7], ['neck', 0.3]] },
        { y: 1.565, rx: 0.112, rz: 0.112, w: [['chest', 0.5], ['neck', 0.5]] },
      ],
      { part: PART.trim, color: look.garmentTrim, sides: 18, arc: [0.5, Math.PI * 2 - 0.5] },
    )
    // Button line, off centre.
    for (let i = 0; i < 4; i++) t.ball([0.045, 1.38 - i * 0.09, -0.128 * b - 0.002], [0.012, 0.012, 0.008], i < 2 ? 'chest' : 'spine', PART.trim, look.garmentTrim, 6)
  }
  if (look.garment !== 'poncho') {
    t.loft(
      [
        { y: 1.055, rx: 0.162 * b, rz: 0.128 * b, w: torsoWeights(1.055) },
        { y: 1.05, rx: 0.171 * b, rz: 0.136 * b, w: torsoWeights(1.05) },
        { y: 0.985, rx: 0.178 * b, rz: 0.142 * b, w: [['hips', 1]] },
        { y: 0.975, rx: 0.17 * b, rz: 0.134 * b, w: [['hips', 1]] },
      ],
      { part: PART.sash, color: look.sash, sides: 20 },
    )
    const tail = new THREE.BoxGeometry(0.055, 0.26, 0.012, 1, 3, 1)
    tail.rotateZ(0.08)
    tail.translate(0.075, 0.87, -0.146 * b)
    t.rigid(tail, [['hips', 0.45], ['skirtF', 0.55]], PART.sash, look.sash)
  }
}

function legs(t: Tailor, look: FigureLook, b: number): void {
  for (const side of [1, -1] as const) {
    const x = 0.095 * side
    const leg: JointName = side > 0 ? 'legR' : 'legL'
    const shin: JointName = side > 0 ? 'shinR' : 'shinL'
    const foot: JointName = side > 0 ? 'footR' : 'footL'
    const w = (y: number): Weights => (y > 0.86 ? [['hips', smooth(0.86, 0.98, y)], [leg, 1 - smooth(0.86, 0.98, y)]] : hinge(leg, shin, y, 0.07))
    t.loft(
      [
        { y: 0.99, x: x * 0.8, rx: 0.088 * b, rz: 0.105 * b, w: w(0.99) },
        { y: 0.88, x, rx: 0.096 * b, rz: 0.112 * b, w: w(0.88) },
        { y: 0.74, x, rx: 0.09 * b, rz: 0.1 * b, w: w(0.74) },
        { y: 0.6, x, rx: 0.08 * b, rz: 0.088 * b, w: w(0.6) },
        { y: 0.52, x, rx: 0.077 * b, rz: 0.083 * b, w: w(0.52) },
        { y: 0.44, x, rx: 0.079 * b, rz: 0.085 * b, z: 0.004, w: w(0.44) },
        { y: 0.35, x, rx: 0.084 * b, rz: 0.088 * b, z: 0.006, w: w(0.35) },
        { y: 0.29, x, rx: 0.07, rz: 0.074, z: 0.006, w: w(0.29) },
      ],
      { part: PART.legs, color: look.trousers, sides: 12 },
    )
    const part = side > 0 ? PART.bootR : PART.bootL
    t.loft(
      [
        { y: 0.345, x, rx: 0.067, rz: 0.07, z: 0.004, w: [[shin, 1]] },
        { y: 0.33, x, rx: 0.074, rz: 0.078, z: 0.004, w: [[shin, 1]] },
        { y: 0.24, x, rx: 0.06, rz: 0.066, z: 0.004, w: [[shin, 1]] },
        { y: 0.13, x, rx: 0.05, rz: 0.058, z: 0.002, w: hinge(shin, foot, 0.1, 0.05) },
        { y: 0.075, x, rx: 0.05, rz: 0.066, z: -0.006, w: [[foot, 1]] },
      ],
      { part, color: look.boots, sides: 12 },
    )
    const shoe = new THREE.SphereGeometry(1, 14, 10)
    shoe.scale(0.05, 0.052, 0.132)
    const p = shoe.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i)
      let y = p.getY(i)
      if (y < -0.03) y = -0.032
      if (z < 0) y = y > 0 ? y * (1 + z * 3.2) : y
      if (z < -0.09) y += (-z - 0.09) * 0.55
      p.setY(i, y)
    }
    shoe.computeVertexNormals()
    shoe.translate(x, 0.036, -0.052)
    t.rigid(shoe, foot, part, look.boots)
  }
}

function arms(t: Tailor, look: FigureLook, b: number): void {
  for (const side of [1, -1] as const) {
    const x = 0.185 * side
    const arm: JointName = side > 0 ? 'armR' : 'armL'
    const fore: JointName = side > 0 ? 'foreR' : 'foreL'
    const hand: JointName = side > 0 ? 'handR' : 'handL'
    const flare = look.garment === 'robe' ? 0.052 : look.garment === 'coat' ? 0.022 : 0.006
    const w = (y: number): Weights => {
      if (y > 1.4) return [['chest', 0.35], [arm, 0.65]]
      return hinge(arm, fore, y, 0.055)
    }
    const c = look.garment === 'poncho' ? look.sash : look.garmentColor
    t.loft(
      [
        { y: 1.458, x: x * 0.8, rx: 0.02, rz: 0.03, w: [['chest', 0.6], [arm, 0.4]] },
        { y: 1.446, x: x * 0.88, rx: 0.05 * b, rz: 0.058 * b, w: w(1.455) },
        { y: 1.405, x: x * 0.97, rx: 0.063 * b, rz: 0.068 * b, w: w(1.41) },
        { y: 1.33, x: x * 1.01, rx: 0.058 * b, rz: 0.061 * b, w: w(1.33) },
        { y: 1.22, x: x * 1.03, rx: 0.053 * b, rz: 0.056 * b, w: w(1.22) },
        { y: 1.155, x: x * 1.02, rx: 0.051 * b, rz: 0.054 * b, w: w(1.155) },
        { y: 1.08, x: x * 1.02, rx: 0.049 + flare * 0.35, rz: 0.052 + flare * 0.4, w: w(1.08) },
        { y: 0.985, x: x * 1.02, rx: 0.045 + flare * 0.8, rz: 0.048 + flare, w: w(0.985) },
        { y: 0.962, x: x * 1.02, rx: 0.046 + flare, rz: 0.05 + flare * 1.25, w: w(0.96), color: look.garmentTrim },
        { y: 0.935, x: x * 1.02, rx: 0.045 + flare, rz: 0.05 + flare * 1.3, w: w(0.94), color: look.garmentTrim },
      ],
      { part: side > 0 ? PART.armR : PART.armL, color: c, sides: 12 },
    )
    const part = side > 0 ? PART.handR : PART.handL
    t.loft(
      [
        { y: 0.965, x: x * 1.02, rx: 0.026, rz: 0.03, w: [[fore, 1]] },
        { y: 0.915, x: x * 1.02, rx: 0.025, rz: 0.032, w: [[fore, 0.4], [hand, 0.6]] },
        { y: 0.88, x: x * 1.02, rx: 0.026, rz: 0.043, w: [[hand, 1]] },
        { y: 0.845, x: x * 1.015, rx: 0.024, rz: 0.044, w: [[hand, 1]] },
        { y: 0.8, x: x * 0.995, rx: 0.019, rz: 0.038, w: [[hand, 1]] },
        { y: 0.77, x: x * 0.97, rx: 0.013, rz: 0.026, w: [[hand, 1]] },
      ],
      { part, color: look.skin, sides: 10, closeBottom: true },
    )
    const thumb = new THREE.SphereGeometry(1, 8, 6)
    thumb.scale(0.012, 0.034, 0.013)
    thumb.rotateX(0.55)
    thumb.translate(x * 0.98, 0.862, -0.046)
    t.rigid(thumb, hand, part, look.skin)
  }
}

function head(t: Tailor, look: FigureLook): void {
  const H: Weights = [['head', 1]]
  t.loft(
    [
      { y: 1.46, rx: 0.052, rz: 0.054, w: [['chest', 0.6], ['neck', 0.4]] },
      { y: 1.51, rx: 0.045, rz: 0.048, w: [['neck', 1]] },
      { y: 1.57, rx: 0.044, rz: 0.048, z: 0.008, w: [['head', 0.7], ['neck', 0.3]] },
    ],
    { part: PART.head, color: look.skin, sides: 12 },
  )
  t.loft(
    [
      { y: 1.543, rx: 0.026, rz: 0.03, z: -0.042, w: H },
      { y: 1.556, rx: 0.044, rz: 0.05, z: -0.032, w: H },
      { y: 1.585, rx: 0.06, rz: 0.071, z: -0.018, w: H },
      { y: 1.625, rx: 0.071, rz: 0.087, z: -0.005, w: H },
      { y: 1.665, rx: 0.0765, rz: 0.0945, z: 0.002, w: H },
      { y: 1.705, rx: 0.0785, rz: 0.0985, z: 0.004, w: H },
      { y: 1.742, rx: 0.0725, rz: 0.091, z: 0.008, w: H },
      { y: 1.772, rx: 0.052, rz: 0.066, z: 0.01, w: H },
      { y: 1.788, rx: 0.02, rz: 0.026, z: 0.01, w: H },
    ],
    { part: PART.head, color: look.skin, sides: 18, closeTop: true, closeBottom: true },
  )
  const nose = new THREE.ConeGeometry(0.0155, 0.058, 8)
  nose.rotateX(0.42)
  nose.translate(0, 1.648, -0.103)
  t.rigid(nose, 'head', PART.head, look.skin)
  for (const s of [1, -1]) t.ball([0.078 * s, 1.65, 0.008], [0.011, 0.024, 0.017], 'head', PART.head, look.skin, 8)

  const covered = look.faceWear === 'goggles' || look.faceWear === 'mask'
  if (!covered) {
    for (const s of [1, -1]) {
      t.ball([0.031 * s, 1.672, -0.0885], [0.0088, 0.0128, 0.006], 'eyes', PART.eyes, INK, 8)
      const brow = new THREE.SphereGeometry(1, 8, 5)
      brow.scale(0.0185, 0.0046, 0.006)
      brow.rotateZ(-0.14 * s)
      brow.translate(0.032 * s, 1.7, -0.0925)
      t.rigid(brow, 'brows', PART.brows, look.hairColor === PAINT.bone ? PAINT.iron : look.hairColor)
    }
  }
  if (look.faceWear !== 'veil' && look.faceWear !== 'mask') t.ball([0, 1.602, -0.0868], [0.02, 0.0034, 0.006], 'mouth', PART.mouth, INK, 8)

  if (look.faceWear === 'goggles') {
    for (const s of [1, -1]) {
      const rim = new THREE.CylinderGeometry(0.029, 0.032, 0.024, 14)
      rim.rotateX(Math.PI / 2)
      rim.rotateY(-0.2 * s)
      rim.translate(0.034 * s, 1.676, -0.092)
      t.rigid(rim, 'head', PART.wear, look.faceColor)
      const glass = new THREE.CylinderGeometry(0.022, 0.022, 0.006, 14)
      glass.rotateX(Math.PI / 2)
      glass.rotateY(-0.2 * s)
      glass.translate(0.0366 * s, 1.676, -0.1045)
      t.rigid(glass, 'head', PART.wear + 1, PAINT.sky)
    }
    t.loft(
      [
        { y: 1.664, rx: 0.081, rz: 0.099, z: 0.003, w: H },
        { y: 1.688, rx: 0.0815, rz: 0.0995, z: 0.003, w: H },
      ],
      { part: PART.wear + 2, color: PAINT.bark, sides: 18 },
    )
  } else if (look.faceWear === 'veil') {
    t.loft(
      [
        { y: 1.655, rx: 0.081, rz: 0.1, z: -0.004, w: H },
        { y: 1.62, rx: 0.083, rz: 0.106, z: -0.012, w: H },
        { y: 1.56, rx: 0.08, rz: 0.1, z: -0.012, w: H },
        { y: 1.5, rx: 0.09, rz: 0.105, z: -0.004, w: [['neck', 0.6], ['chest', 0.4]] },
        { y: 1.455, rx: 0.12, rz: 0.118, w: [['chest', 1]] },
      ],
      { part: PART.wear, color: look.headTrim, sides: 18 },
    )
  } else if (look.faceWear === 'beard') {
    t.loft(
      [
        { y: 1.632, rx: 0.076, rz: 0.078, z: -0.014, w: H },
        { y: 1.59, rx: 0.069, rz: 0.081, z: -0.022, w: H },
        { y: 1.54, rx: 0.052, rz: 0.056, z: -0.048, w: H },
        { y: 1.48, rx: 0.034, rz: 0.036, z: -0.078, w: [['head', 0.8], ['neck', 0.2]] },
        { y: 1.42, rx: 0.008, rz: 0.01, z: -0.1, w: [['head', 0.6], ['neck', 0.4]] },
      ],
      { part: PART.hair, color: look.faceColor, sides: 14, arc: [-1.75, 1.75] },
    )
  } else if (look.faceWear === 'moustache') {
    for (const s of [1, -1]) {
      const m = new THREE.SphereGeometry(1, 8, 6)
      m.scale(0.026, 0.007, 0.008)
      m.rotateZ(-0.35 * s)
      m.translate(0.022 * s, 1.613, -0.0935)
      t.rigid(m, 'head', PART.hair, look.faceColor)
    }
  } else if (look.faceWear === 'mask') {
    t.loft(
      [
        { y: 1.54, rx: 0.02, rz: 0.05, z: -0.052, w: H },
        { y: 1.58, rx: 0.056, rz: 0.079, z: -0.03, w: H },
        { y: 1.64, rx: 0.08, rz: 0.1, z: -0.012, w: H },
        { y: 1.7, rx: 0.084, rz: 0.106, z: -0.006, w: H },
        { y: 1.75, rx: 0.074, rz: 0.096, z: -0.002, w: H },
      ],
      { part: PART.wear, color: PAINT.bone, sides: 16, arc: [-1.35, 1.35] },
    )
    for (const s of [1, -1]) {
      const slit = new THREE.SphereGeometry(1, 8, 5)
      slit.scale(0.022, 0.0055, 0.008)
      slit.rotateZ(0.12 * s)
      slit.translate(0.034 * s, 1.676, -0.1055)
      t.rigid(slit, 'head', PART.eyes, INK)
    }
    const mark = new THREE.BoxGeometry(0.008, 0.07, 0.006)
    mark.translate(0, 1.61, -0.111)
    t.rigid(mark, 'head', PART.wear + 1, look.headTrim)
  }
}

function hairCap(t: Tailor, color: string, low: number): void {
  const H: Weights = [['head', 1]]
  t.loft(
    [
      { y: low, rx: 0.078, rz: 0.092, z: 0.018, w: H },
      { y: 1.7, rx: 0.087, rz: 0.105, z: 0.012, w: H },
      { y: 1.75, rx: 0.082, rz: 0.1, z: 0.011, w: H },
      { y: 1.785, rx: 0.06, rz: 0.074, z: 0.012, w: H },
      { y: 1.803, rx: 0.02, rz: 0.026, z: 0.012, w: H },
    ],
    {
      part: PART.hair,
      color,
      sides: 20,
      closeTop: true,
      shape: (p, a) => {
        // Open at the face: lift the front of the hairline above the brow.
        const front = Math.max(0, Math.cos(a))
        if (p.y < 1.73) p.y = p.y + (1.728 - p.y) * smooth(0.25, 0.75, front)
      },
    },
  )
}

function headwear(t: Tailor, look: FigureLook): void {
  const H: Weights = [['head', 1]]
  const c = look.headColor
  const under = look.headwear === 'cone' || look.headwear === 'brim' || look.headwear === 'cap' || look.headwear === 'crest' || look.headwear === 'none'
  if (under && look.hair !== 'none') hairCap(t, look.hairColor, 1.6)
  if (look.headwear === 'none') {
    if (look.hair === 'bun') t.ball([0, 1.8, 0.07], [0.045, 0.042, 0.045], 'head', PART.hair, look.hairColor, 10)
    if (look.hair === 'mane') for (let i = 0; i < 7; i++) t.ball([Math.sin(i * 0.5 - 1.5) * 0.09, 1.66 - Math.abs(i - 3) * 0.012, 0.06 + Math.cos(i * 0.5 - 1.5) * 0.055], [0.04, 0.075, 0.04], 'head', PART.hair, look.hairColor, 8)
    if (look.hair === 'curls') for (let i = 0; i < 12; i++) t.ball([Math.sin(i * 1.9) * 0.075, 1.735 + (i % 3) * 0.026, 0.015 + Math.cos(i * 1.9) * 0.082], [0.036, 0.034, 0.036], 'head', PART.hair, look.hairColor, 8)
    if (look.hair === 'braid') for (let i = 0; i < 6; i++) t.ball([0, 1.66 - i * 0.045, 0.105 + 0.012 * Math.sin(i)], [0.026 - i * 0.002, 0.028, 0.024], i < 3 ? 'head' : [['neck', 0.5], ['chest', 0.5]], PART.hair, look.hairColor, 8)
    return
  }
  if (look.headwear === 'cone') {
    t.loft(
      [
        { y: 1.712, rx: 0.152, rz: 0.17, z: 0.004, w: H, color: look.headTrim },
        { y: 1.722, rx: 0.156, rz: 0.174, z: 0.004, w: H, color: look.headTrim },
        { y: 1.735, rx: 0.103, rz: 0.12, z: 0.008, w: H },
        { y: 1.8, rx: 0.088, rz: 0.1, z: 0.012, w: H },
        { y: 1.88, rx: 0.069, rz: 0.077, z: 0.018, w: [['head', 0.8], ['tip', 0.2]] },
        { y: 1.97, rx: 0.049, rz: 0.054, z: 0.03, w: [['head', 0.3], ['tip', 0.7]] },
        { y: 2.06, rx: 0.029, rz: 0.032, z: 0.05, w: [['tip', 1]] },
        { y: 2.14, rx: 0.011, rz: 0.012, z: 0.076, w: [['tip', 1]] },
      ],
      { part: PART.hat, color: c, sides: 18, closeTop: true },
    )
    t.ball([0, 2.15, 0.08], [0.017, 0.017, 0.017], 'tip', PART.trim, look.headTrim, 8)
  } else if (look.headwear === 'brim') {
    t.loft(
      [
        { y: 1.735, rx: 0.098, rz: 0.112, z: 0.01, w: H },
        { y: 1.708, rx: 0.3, rz: 0.31, z: 0.01, w: H, color: look.headTrim },
        { y: 1.716, rx: 0.306, rz: 0.316, z: 0.01, w: H, color: look.headTrim },
        { y: 1.752, rx: 0.205, rz: 0.212, z: 0.01, w: H },
        { y: 1.81, rx: 0.105, rz: 0.108, z: 0.01, w: H },
        { y: 1.875, rx: 0.016, rz: 0.016, z: 0.01, w: H },
      ],
      { part: PART.hat, color: c, sides: 26, closeTop: true },
    )
  } else if (look.headwear === 'turban') {
    t.loft(
      [
        { y: 1.71, rx: 0.086, rz: 0.104, z: 0.006, w: H },
        { y: 1.72, rx: 0.112, rz: 0.13, z: 0.008, w: H },
        { y: 1.76, rx: 0.13, rz: 0.146, z: 0.012, w: H },
        { y: 1.805, rx: 0.122, rz: 0.136, z: 0.018, w: H },
        { y: 1.845, rx: 0.088, rz: 0.1, z: 0.02, w: H },
        { y: 1.868, rx: 0.04, rz: 0.045, z: 0.022, w: H },
      ],
      { part: PART.hat, color: c, sides: 22, closeTop: true, shape: (p, a, u) => { const k = 1 + 0.045 * Math.sin(a * 4 + u * 7); p.x *= k; p.z *= k } },
    )
    t.ball([0, 1.775, -0.142], [0.016, 0.021, 0.01], 'head', PART.trim, look.headTrim, 8)
  } else if (look.headwear === 'hood') {
    t.loft(
      [
        { y: 1.44, rx: 0.175, rz: 0.135, z: 0.01, w: [['chest', 1]] },
        { y: 1.5, rx: 0.112, rz: 0.118, z: 0.01, w: [['chest', 0.6], ['neck', 0.4]] },
        { y: 1.56, rx: 0.1, rz: 0.118, z: 0.01, w: [['head', 0.7], ['neck', 0.3]] },
        { y: 1.64, rx: 0.106, rz: 0.13, z: 0.008, w: H },
        { y: 1.72, rx: 0.106, rz: 0.134, z: 0.01, w: H },
        { y: 1.79, rx: 0.084, rz: 0.115, z: 0.022, w: H },
        { y: 1.835, rx: 0.045, rz: 0.07, z: 0.05, w: H },
        { y: 1.855, rx: 0.012, rz: 0.02, z: 0.1, w: [['tip', 1]] },
      ],
      { part: PART.hat, color: c, sides: 22, closeTop: true, arc: [0.62, Math.PI * 2 - 0.62] },
    )
    t.loft(
      [
        { y: 1.6, rx: 0.072, rz: 0.075, z: 0.018, w: H },
        { y: 1.72, rx: 0.085, rz: 0.095, z: 0.014, w: H },
        { y: 1.775, rx: 0.07, rz: 0.085, z: 0.014, w: H },
      ],
      { part: PART.hair, color: look.hairColor, sides: 16, arc: [1, Math.PI * 2 - 1] },
    )
  } else if (look.headwear === 'helm') {
    t.loft(
      [
        { y: 1.6, rx: 0.09, rz: 0.106, z: 0.012, w: H },
        { y: 1.7, rx: 0.096, rz: 0.114, z: 0.008, w: H },
        { y: 1.76, rx: 0.09, rz: 0.108, z: 0.01, w: H },
        { y: 1.81, rx: 0.066, rz: 0.08, z: 0.012, w: H },
        { y: 1.84, rx: 0.022, rz: 0.028, z: 0.012, w: H },
      ],
      { part: PART.hat, color: c, sides: 20, closeTop: true, shape: (p, a) => { const f = smooth(0.3, 0.8, Math.cos(a)); if (p.y < 1.74) p.y += (1.742 - p.y) * f } },
    )
    const fin = new THREE.CylinderGeometry(0.13, 0.13, 0.014, 20, 1, false, Math.PI * 0.62, Math.PI * 0.86)
    fin.rotateZ(Math.PI / 2)
    fin.rotateX(Math.PI)
    fin.translate(0, 1.765, 0.012)
    t.rigid(fin, 'head', PART.trim, look.headTrim)
    for (const s of [1, -1]) t.ball([0.094 * s, 1.695, 0.012], [0.014, 0.028, 0.028], 'head', PART.trim, look.headTrim, 10)
  } else if (look.headwear === 'crest') {
    t.loft(
      [
        { y: 1.715, rx: 0.091, rz: 0.11, z: 0.008, w: H },
        { y: 1.742, rx: 0.09, rz: 0.109, z: 0.008, w: H },
      ],
      { part: PART.trim, color: look.headTrim, sides: 20 },
    )
    for (let i = 0; i < 5; i++) {
      const leaf = new THREE.SphereGeometry(1, 8, 10)
      leaf.scale(0.021, 0.12 - Math.abs(i - 2) * 0.014, 0.006)
      leaf.translate(0, 0.11, 0)
      leaf.rotateZ((i - 2) * -0.3)
      leaf.rotateX(0.28)
      leaf.translate((i - 2) * 0.02, 1.735, 0.03)
      t.rigid(leaf, [['head', 0.55], ['tip', 0.45]], PART.hat + i * 3, i % 2 ? look.headTrim : c)
    }
  } else if (look.headwear === 'cap' || look.headwear === 'veilhat') {
    t.loft(
      [
        { y: 1.718, rx: 0.09, rz: 0.109, z: 0.008, w: H, color: look.headTrim },
        { y: 1.735, rx: 0.091, rz: 0.11, z: 0.008, w: H, color: look.headTrim },
        { y: 1.76, rx: 0.088, rz: 0.106, z: 0.009, w: H },
        { y: 1.845, rx: 0.077, rz: 0.092, z: 0.012, w: H },
        { y: 1.856, rx: 0.066, rz: 0.08, z: 0.012, w: H },
      ],
      { part: PART.hat, color: c, sides: 18, closeTop: true },
    )
    if (look.headwear === 'veilhat') {
      t.loft(
        [
          { y: 1.74, rx: 0.097, rz: 0.116, z: 0.01, w: H },
          { y: 1.62, rx: 0.112, rz: 0.13, z: 0.014, w: H },
          { y: 1.5, rx: 0.14, rz: 0.142, z: 0.02, w: [['head', 0.35], ['chest', 0.65]] },
          { y: 1.4, rx: 0.17, rz: 0.156, z: 0.026, w: [['chest', 1]] },
        ],
        { part: PART.trim + 1, color: PAINT.bone, sides: 20, arc: [1.15, Math.PI * 2 - 1.15] },
      )
    } else {
      t.ball([0.05, 1.83, 0.055], [0.008, 0.055, 0.008], 'head', PART.trim, look.headTrim, 6)
    }
  }
}

function cape(t: Tailor, color: string, trim: string, b: number): void {
  const rings: Ring[] = []
  const rows = 9
  for (let i = 0; i <= rows; i++) {
    const u = i / rows
    const y = 1.475 - 1.0 * u
    rings.push({ y, rx: (0.19 + 0.13 * u) * b, rz: (0.135 + 0.1 * u) * b, z: 0.005, w: capeWeights(y), color: i >= rows - 1 ? trim : color })
  }
  t.loft(rings, {
    part: PART.cape,
    color,
    sides: 18,
    arc: [Math.PI - 1.28, Math.PI + 1.28],
    shape: (p, a, u) => {
      const k = 1 + 0.06 * u * Math.sin(a * 9)
      p.x *= k
      p.z *= k
    },
  })
  for (const s of [1, -1]) t.ball([0.15 * s * b, 1.468, -0.045], [0.02, 0.02, 0.014], 'chest', PART.trim + 2, trim, 8)
}

function scarf(t: Tailor, color: string, b: number): void {
  t.loft(
    [
      { y: 1.545, rx: 0.062, rz: 0.066, w: [['neck', 1]] },
      { y: 1.548, rx: 0.088, rz: 0.092, w: [['neck', 0.7], ['chest', 0.3]] },
      { y: 1.51, rx: 0.106, rz: 0.106, w: [['neck', 0.4], ['chest', 0.6]] },
      { y: 1.47, rx: 0.112 * b, rz: 0.108, w: [['chest', 1]] },
      { y: 1.45, rx: 0.09, rz: 0.09, w: [['chest', 1]] },
    ],
    { part: PART.scarf, color, sides: 18, shape: (p, a) => { p.y += 0.012 * Math.sin(a * 2 + 0.7) } },
  )
  const stops: JointName[] = ['scarf1', 'scarf2', 'scarf3', 'scarf4']
  const rings: Ring[] = []
  for (let i = 0; i <= 8; i++) {
    const u = i / 8
    const y = 1.49 - 0.68 * u
    const k = u * 4 - 0.5
    const i0 = Math.max(0, Math.min(3, Math.floor(k)))
    const f = Math.min(1, Math.max(0, k - i0))
    const a = stops[i0] as JointName
    const c2 = stops[Math.min(3, i0 + 1)] as JointName
    rings.push({ y, x: -0.07, z: 0.095 + 0.07 * u, rx: 0.05 + 0.012 * u, rz: 0.011, w: a === c2 ? [[a, 1]] : [[a, 1 - f], [c2, f]] })
  }
  t.loft(rings, { part: PART.scarf + 1, color, sides: 8, closeBottom: true, closeTop: true })
}

function pack(t: Tailor, look: FigureLook, b: number): void {
  const c = look.packColor
  if (look.pack === 'none') return
  const strap = (): void => {
    const g = new THREE.TorusGeometry(0.2, 0.011, 6, 30)
    g.scale(0.98 * b, 1.42, 0.78 * b)
    g.rotateZ(0.52)
    g.translate(0, 1.22, 0)
    t.rigid(g, [['chest', 0.6], ['spine', 0.4]], PART.pack + 30, PAINT.bark)
  }
  if (look.pack === 'satchel') {
    strap()
    const bag = new THREE.BoxGeometry(0.075, 0.18, 0.23, 1, 2, 2)
    bag.translate(-0.215 * b, 0.94, 0.02)
    t.rigid(bag, 'hips', PART.pack, c)
    const flap = new THREE.BoxGeometry(0.088, 0.075, 0.245)
    flap.translate(-0.216 * b, 1.0, 0.02)
    t.rigid(flap, 'hips', PART.pack + 31, PAINT.ochre)
  } else if (look.pack === 'tank') {
    for (const s of [1, -1]) {
      const tank = new THREE.CapsuleGeometry(0.062, 0.24, 5, 12)
      tank.translate(0.07 * s, 1.27, 0.2)
      t.rigid(tank, 'chest', PART.pack + (s + 1), c)
      const cap = new THREE.CylinderGeometry(0.02, 0.026, 0.05, 8)
      cap.translate(0.07 * s, 1.475, 0.2)
      t.rigid(cap, 'chest', PART.pack + 32, PAINT.iron)
    }
  } else if (look.pack === 'bedroll') {
    const roll = new THREE.CylinderGeometry(0.078, 0.078, 0.42, 14)
    roll.rotateZ(Math.PI / 2)
    roll.translate(0, 1.16, 0.205)
    t.rigid(roll, [['chest', 0.5], ['spine', 0.5]], PART.pack, c)
    for (const s of [1, -1]) {
      const band = new THREE.CylinderGeometry(0.083, 0.083, 0.022, 14)
      band.rotateZ(Math.PI / 2)
      band.translate(0.12 * s, 1.16, 0.205)
      t.rigid(band, [['chest', 0.5], ['spine', 0.5]], PART.pack + 33, PAINT.bark)
    }
  } else {
    strap()
    for (let i = 0; i < 3; i++) {
      const tube = new THREE.CylinderGeometry(0.034, 0.034, 0.5, 10)
      tube.translate((i - 1) * 0.06, 0.04 * (i % 2), 0)
      tube.rotateZ(-0.5)
      tube.translate(0, 1.27, 0.19)
      t.rigid(tube, 'chest', PART.pack + i, i === 1 ? PAINT.cream : c)
    }
  }
}
