import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { turned } from '@/engine/kit/shapes'
import { ink } from '@/engine/render/InkMaterial'
import { clamp, lerp, smoothstep } from '@/world/noise'
import { Assembly, coated, joint, loft, rod, TAU, type Knot, type Surface, type Vec3 } from './parts'

export interface Engine extends Prop {
  /**
   * Places on the ground in front of the engine: input machines stand on the near row, columns behind
   * them in the gaps, so that no machine and no person at work hides a reading.
   */
  readonly anchors: { readonly inputs: readonly THREE.Vector3[]; readonly outputs: readonly THREE.Vector3[] }
  /** Turns the lily that belongs to an input: -1 looks left, 0 at the people in front, 1 right. */
  setInput(index: number, value: number): void
  /** 0 breathed out, 1 breathed in; the swelling runs from the throat through both horns. */
  setPulse(value: number): void
  /** Opens the eyes, lights the pearls and starts the mouth; `update` takes a second to do it. */
  setAwake(on: boolean): void
}

export interface EngineOptions {
  /** 2 to 4 machines that act on it. */
  inputs?: number
  /** 2 to 4 columns that show what it does. */
  outputs?: number
  body?: string
  accent?: string
}

const MASONRY: Surface = { pattern: 'stone', scale: 0.4, local: false }

/** Metres between two input machines. */
const GAP = 2.2

/** `outputs` places between and beside `inputs` machines, from left to right, close to the middle and as even as possible. */
function gaps(inputs: number, outputs: number): number[] {
  const free = Array.from({ length: inputs + 3 }, (_, k) => (k - inputs / 2 - 1) * GAP).sort((a, b) => Math.abs(a) - Math.abs(b) || b - a)
  const skip = (inputs + outputs) % 2 === 0 ? 1 : 0
  return free.slice(skip, skip + outputs).sort((a, b) => a - b)
}

/** Where the horns curl and how fast they grow. */
const COIL = { x: 1.36, y: 1.86, start: 2.56, turn: 1.3, first: 1.6, growth: 2.2 }
const THICK = ((COIL.growth - 1) / (COIL.growth + 1)) * 1.1
const EYE = 0.43

/** The heart of a cistern: a sleeping creature with two ram's horns coiled around its eyes and a crown of lilies. */
export function engine({ inputs = 3, outputs = 3, body = PAINT.clay, accent = PAINT.jade }: EngineOptions = {}): Engine {
  const object = new THREE.Group()
  const row = (places: readonly number[], z: number): THREE.Vector3[] => places.map((x) => new THREE.Vector3(x, 0, z))
  const anchors = { inputs: row(Array.from({ length: inputs }, (_, i) => (i - (inputs - 1) / 2) * GAP), 4.9), outputs: row(gaps(inputs, outputs), 2.7) }

  const still = new Assembly()
  const step = (w: number, d: number, y: number, h: number): void => {
    const s = new THREE.Shape()
    s.absellipse(0, 0, w, d, 0, TAU, false)
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 26 }).rotateX(-Math.PI / 2)
    g.deleteAttribute('uv')
    still.add(g, PAINT.cream, [0, y, -0.1], [0, 0, 0], MASONRY)
  }
  step(3.25, 1.5, -1.4, 1.62)
  step(2.95, 1.24, 0.1, 0.34)

  const trunk: ReadonlyArray<readonly [number, number]> = [[0.62, 0.3], [0.56, 0.52], [0.4, 0.74]]
  const rings = 7
  const pipe: Array<readonly [number, number]> = [...trunk]
  for (let i = 0; i < rings; i++) {
    const y = 0.84 + i * 0.29
    pipe.push([0.33, y], [0.43 - i * 0.006, y + 0.09], [0.43 - i * 0.006, y + 0.19], [0.33, y + 0.28])
  }
  pipe.push([0.36, 2.92], [0.3, 3.3], [0.12, 3.52], [0.001, 3.56])
  still.add(turned(pipe, 20), (_x, y) => (y < 0.76 || y > 2.88 ? PAINT.ochre : accent), [0, 0, 0.24])
  const mouth: Vec3 = [0, 1.02, 0.7]
  still
    .add(turned([[0.44, -0.24], [0.5, -0.1], [0.53, 0], [0.5, 0.09], [0.42, 0.1], [0.42, 0.0]], 30).rotateX(Math.PI / 2), PAINT.gold, mouth)
    .add(new THREE.CylinderGeometry(0.43, 0.43, 0.03, 28).rotateX(Math.PI / 2), PAINT.night, mouth)

  for (const s of [-1, 1]) {
    still
      .add(new THREE.CylinderGeometry(1.3, 1.3, 0.1, 30).rotateX(Math.PI / 2), PAINT.bark, [s * COIL.x, COIL.y + 0.06, -0.12])
      .add(new THREE.SphereGeometry(EYE * 0.95, 22, 14), PAINT.lemon, [s * COIL.x, COIL.y, 0.12], [0, 0, 0], { glow: 1 })
      .add(new THREE.TorusGeometry(EYE * 1.06, 0.06, 9, 34), PAINT.gold, [s * COIL.x, COIL.y, 0.2])
  }

  const arms = [
    ...anchors.outputs.map((to) => ({ to, r: 0.2, stripe: PAINT.bone, tone: body, ring: 0.68 })),
    ...anchors.inputs.map((to) => ({ to, r: 0.15, stripe: PAINT.gold, tone: accent, ring: 0.5 })),
  ].sort((p, q) => p.to.x - q.to.x)
  arms.forEach(({ to, r, stripe, tone, ring }, i) => {
    const x = lerp(-2.6, 2.6, i / (arms.length - 1))
    const out = 1.3 * Math.sqrt(1 - (x / 3.1) ** 2) - 0.2
    const z = to.z - ring + 0.06
    const bend = Math.min(2.05, z - 0.25)
    const deep = -r * 0.42
    const sides = 9
    const knots: Knot[] = [
      { at: [x, 0.34, out], r: r * 1.15 },
      { at: [lerp(x, to.x, 0.26), 0.24, out + 0.32], r: r * 1.1 },
      { at: [lerp(x, to.x, 0.78), deep + 0.05, lerp(out + 0.32, bend, 0.58)], r },
      { at: [lerp(x, to.x, 0.985), deep, bend], r: r * 0.95 },
      { at: [to.x, deep, z], r: r * 0.85 },
    ]
    still.add(loft(knots, { sides, steps: 15 }), (_x, _y, _z, face) => (Math.floor(face / (sides * 2)) % 4 === 3 ? stripe : tone))
    still.add(turned([[ring + 0.13, -0.5], [ring + 0.12, 0.05], [ring + 0.06, 0.1], [ring - 0.02, 0.1], [ring - 0.04, 0.02]], 28), PAINT.ochre, [to.x, 0, to.z])
  })
  still.bake(object)

  const ribs = 30
  const step1 = (COIL.turn * TAU) / (ribs - 1)
  const spine = (i: number): { x: number; y: number; r: number; a: number } => {
    const a = COIL.start - i * step1
    const r = COIL.first * Math.pow(COIL.growth, -(i * step1) / TAU)
    return { x: Math.cos(a) * r, y: Math.sin(a) * r, r, a }
  }
  const rib = coated(turned([[0.78, -0.9], [0.97, -0.45], [1.01, 0], [0.96, 0.5], [0.8, 0.9]], 15, 0.9), (_x, y) => (y > 0.5 ? PAINT.bone : body))
  const horns = new THREE.InstancedMesh(rib, ink({ local: true, vertexColors: true }), ribs * 2)
  const lit = ink({ color: PAINT.lemon, glow: 1, local: true })
  const dull = ink({ color: PAINT.bone, local: true })
  const pearls = Array.from({ length: ribs }, (_, i) => i).filter((i) => i % 3 === 0 && i > 3)
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 9), dull, pearls.length * 2)
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const at = new THREE.Vector3()
  const size = new THREE.Vector3()
  const Z = new THREE.Vector3(0, 0, 1)
  const X = new THREE.Vector3(1, 0, 0)
  const setPulse = (value: number): void => {
    for (const [k, s] of [-1, 1].entries()) {
      for (let i = 0; i < ribs; i++) {
        const { x, y, r, a } = spine(i)
        const breath = 0.94 + 0.14 * smoothstep(0, 1, clamp(value * 1.7 - (i / ribs) * 0.7, 0, 1))
        const thick = r * THICK * breath
        q.setFromAxisAngle(Z, s * a)
        at.set(s * (COIL.x + x), COIL.y + y, 0)
        horns.setMatrixAt(k * ribs + i, m.compose(at, q, size.set(thick, r * step1 * 0.62, thick)))
        const n = pearls.indexOf(i)
        if (n < 0) continue
        const out = r + thick * 0.62
        at.set(s * (COIL.x + Math.cos(a) * out), COIL.y + Math.sin(a) * out, thick * 0.76)
        lamps.setMatrixAt(k * pearls.length + n, m.compose(at, q, size.setScalar(0.035 + r * 0.058)))
      }
    }
    horns.instanceMatrix.needsUpdate = true
    lamps.instanceMatrix.needsUpdate = true
  }

  const dome = new THREE.SphereGeometry(EYE * 1.02, 20, 6, 0, TAU, 0, Math.PI / 2)
  const upper = new THREE.InstancedMesh(dome, ink({ color: accent, local: true, side: THREE.DoubleSide }), 2)
  const lower = new THREE.InstancedMesh(dome, ink({ color: body, local: true, side: THREE.DoubleSide }), 2)
  const pupil = turned([[EYE * 0.42, -0.08], [EYE * 0.42, -0.016], [EYE * 0.3, 0.003], [0.001, 0.012]], 20).rotateX(Math.PI / 2)
  const pupils = new THREE.InstancedMesh(pupil.translate(0, 0, EYE * 0.945), ink({ color: PAINT.night, local: true }), 2)
  const look = new THREE.Euler()
  const gaze = (open: number, time: number): void => {
    for (const [k, s] of [-1, 1].entries()) {
      at.set(s * COIL.x, COIL.y, 0.12)
      size.setScalar(1)
      upper.setMatrixAt(k, m.compose(at, q.setFromAxisAngle(X, 0.42 - open * 1.2), size))
      lower.setMatrixAt(k, m.compose(at, q.setFromAxisAngle(X, Math.PI + 0.42 + open * 0.5), size))
      const turn = 0.34 * Math.sin(time * 0.5) * smoothstep(0.2, 0.7, Math.abs(Math.sin(time * 0.23)))
      pupils.setMatrixAt(k, m.compose(at, q.setFromEuler(look.set(0.1 + 0.08 * Math.sin(time * 0.7), turn, 0)), size))
    }
    upper.instanceMatrix.needsUpdate = true
    lower.instanceMatrix.needsUpdate = true
    pupils.instanceMatrix.needsUpdate = true
  }
  for (const mesh of [horns, lamps, upper, lower, pupils]) {
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 3.6)
    object.add(mesh)
  }

  const rosette = joint(object, [mouth[0], mouth[1], mouth[2] + 0.04])
  const blades = new Assembly()
  for (let k = 0; k < 7; k++) blades.add(loft([{ at: [0, 0.06, 0], r: 0.03, wide: 1.6 }, { at: [0.05, 0.22, 0.03], r: 0.03, wide: 3.4 }, { at: [0.14, 0.37, 0], r: 0.02, wide: 2.4 }], { sides: 7, steps: 6, side: [1, 0, 0.5] }), k === 0 ? PAINT.crimson : PAINT.bone, [0, 0, 0], [0, 0, (k / 7) * TAU])
  blades.add(new THREE.SphereGeometry(0.1, 14, 10), PAINT.gold, [0, 0, 0.03]).bake(rosette)

  const gap = Math.min(1.05, 2.9 / Math.max(1, inputs - 1))
  const petalTone = [accent, PAINT.rose, PAINT.rose, PAINT.bone, PAINT.bone, PAINT.rose, PAINT.night]
  const crown = anchors.inputs.map((_, i) => {
    const x = (i - (inputs - 1) / 2) * gap
    const foot = 3.02 + 0.34 * smoothstep(0.1, 1.2, Math.abs(x))
    const lily = joint(object, [x, foot, -0.06])
    lily.rotation.order = 'YXZ'
    const tall = 1.72 - 0.42 * Math.abs(x) - (foot - 3.02) * 0.6
    const sides = 10
    const head: Vec3 = [0, tall, 0.36]
    new Assembly()
      .add(turned([[0.27, -0.2], [0.27, 0.26], [0.2, 0.33], [0.13, 0.36]], 16), PAINT.ochre)
      .add(loft([{ at: [0, 0.2, 0], r: 0.13 }, { at: [0, tall * 0.42, -0.1], r: 0.1 }, { at: [0, tall * 0.78, -0.12], r: 0.085 }, { at: [0, tall * 1.02, 0.04], r: 0.08 }, { at: [0, tall + 0.03, 0.22], r: 0.085 }, { at: head, r: 0.1 }], { sides, steps: 20 }), (_x, _y, _z, face) => (Math.floor(face / (sides * 2)) % 4 === 3 ? PAINT.gold : accent))
      .add(trumpet(), (_x, _y, _z, face) => petalTone[Math.floor(face / 2) % petalTone.length] as string, head, [-0.12, 0, 0])
      .add(rod([0, 0, 0.1], [0, 0.03, 0.44], 0.022, 0.016, 6), PAINT.gold, head)
      .add(new THREE.SphereGeometry(0.075, 10, 7), PAINT.crimson, [head[0], head[1] + 0.05, head[2] + 0.46])
      .bake(lily)
    return lily
  })

  let awake = false
  let open = 0
  let spin = 0
  setPulse(0)
  gaze(0, 0)
  return {
    object,
    solids: [
      { x: 0, z: -0.1, half: [2.9, 1.1], top: 0.44, walkable: true },
      { x: 0, z: 0, half: [2.62, 0.62], top: 3.6 },
      { x: 0, z: 0.45, radius: 0.55, top: 3.2 },
    ],
    anchors,
    setInput(index, value) {
      const lily = crown[index]
      if (lily) lily.rotation.y = value * 1.35
    },
    setPulse,
    setAwake(on) {
      awake = on
      lamps.material = on ? lit : dull
    },
    update(dt, time) {
      open = clamp(open + (awake ? dt : -dt) / 1.2, 0, 1)
      if (open > 0 || awake) gaze(smoothstep(0, 1, open), time)
      spin += dt * open * 2.6
      rosette.rotation.z = -spin
      const bow = 0.5 * (1 - smoothstep(0.2, 1, open))
      crown.forEach((lily, i) => (lily.rotation.x = bow + open * 0.035 * Math.sin(time * 1.3 + i * 1.9)))
    },
  }
}

/** The mouth of a lily, opening towards +z. */
function trumpet(): THREE.BufferGeometry {
  return turned([[0.09, -0.04], [0.13, 0.12], [0.24, 0.29], [0.4, 0.41], [0.38, 0.425], [0.2, 0.3], [0.08, 0.12], [0.001, 0.11]], 20).rotateX(Math.PI / 2)
}
