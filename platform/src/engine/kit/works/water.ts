import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import type { LocalSolid, Prop } from '@/engine/kit/prop'
import { turned } from '@/engine/kit/shapes'
import { ink } from '@/engine/render/InkMaterial'
import { clamp, lerp, smoothstep } from '@/world/noise'
import { Assembly, arcBand, cutout, joint, loft, outline, PLASTER, rod, smoothOutline, TAU, type Knot, type Surface, type Vec3 } from './parts'
import { Drops, falling, FOAM, Puddle, RingTubes, running, SHINE, WATER } from './stream'

/** Where water lies, runs, falls and escapes: basin, channel, sluice, waterfall, leak, patch, flood. */

/** Coursed blocks drawn in world space, so that neighbouring pieces share their joints. */
const MASONRY: Surface = { pattern: 'stone', scale: 0.36, local: false }

export interface Basin extends Prop {
  /** 0 shows the dry mosaic floor, 1 is full to the rim. */
  setLevel(value: number): void
}

/** A round pool guarded by a stone eel that bites its own tail. */
export function basin({ radius = 1.8, height = 0.72, body = PAINT.cream }: { radius?: number; height?: number; body?: string } = {}): Basin {
  const object = new THREE.Group()
  const wall = 0.24
  const still = new Assembly()
    .add(turned([[radius + wall + 0.2, -1.4], [radius + wall + 0.2, 0.06], [radius + wall + 0.06, 0.12], [radius + wall, 0.2], [radius + wall, height - 0.1], [radius - 0.01, height - 0.09]], 44), body, [0, 0, 0], [0, 0, 0], MASONRY)
    .add(turned([[radius, height - 0.09], [radius, 0.1], [0.001, 0.09]], 44), PAINT.sand, [0, 0, 0], [0, 0, 0], PLASTER)
  const petals = 9
  for (let i = 0; i < petals; i++) {
    const s = smoothOutline([[0, 0.16 * radius], [0.1 * radius, 0.4 * radius], [0, 0.74 * radius], [-0.1 * radius, 0.4 * radius]], 4)
    still.add(cutout(s, 0.02).rotateX(-Math.PI / 2), i % 3 === 0 ? PAINT.coral : i % 3 === 1 ? PAINT.jade : PAINT.gold, [0, 0.1, 0], [0, (i / petals) * TAU, 0], { hatch: 0.5 })
  }
  still.add(arcBand(radius * 0.84, radius * 0.92, 0, Math.PI * 1.45, 0.02, 40).rotateX(-Math.PI / 2), PAINT.jade, [0, 0.1, 0], [0, 0.6, 0], { hatch: 0.5 })
  const eel: Knot[] = []
  const rim = radius + wall * 0.5
  for (let i = 0; i <= 40; i++) {
    const t = i / 40
    const a = Math.PI / 2 + 0.2 + t * (TAU - 0.12)
    const tail = smoothstep(0, 0.3, t)
    const out = lerp(0.12, 0, smoothstep(0, 0.12, t))
    eel.push({ at: [Math.cos(a) * (rim - out), height + lerp(0.02, 0.05, tail), Math.sin(a) * (rim - out)], r: lerp(0.05, 0.175, tail) })
  }
  const sides = 10
  still.add(loft(eel, { sides, steps: 90, side: [0, 1, 0] }), (_x, _y, _z, face) => (Math.floor(face / (sides * 2)) % 9 < 2 ? PAINT.ochre : body), [0, 0, 0], [0, 0, 0], PLASTER)
  const jaw = Math.PI / 2 + 0.06
  const head = (g: THREE.BufferGeometry, coat: string, surface: Surface = {}): void => void still.add(g.rotateY(Math.PI / 2 - jaw), coat, [Math.cos(jaw) * rim, height + 0.06, Math.sin(jaw) * rim], [0, 0, 0], surface)
  head(loft([{ at: [0.42, 0, 0], r: 0.17 }, { at: [0.2, 0.03, 0], r: 0.2, wide: 1.1 }, { at: [-0.04, 0.05, 0], r: 0.2, wide: 1.15 }, { at: [-0.26, 0.03, 0], r: 0.13, wide: 1.3 }, { at: [-0.36, 0.01, 0], r: 0.06, wide: 1.6 }], { sides: 12, steps: 14, side: [0, 0, 1] }), body, PLASTER)
  head(cutout(outline([[0.36, 0.14], [0.2, 0.2], [0.1, 0.4], [-0.02, 0.22], [-0.1, 0.2]]), 0.05).translate(0.12, 0, 0), PAINT.ochre)
  for (const s of [-1, 1]) {
    head(new THREE.SphereGeometry(0.066, 12, 9).translate(-0.06, 0.14, 0.16 * s), PAINT.gold)
    head(new THREE.SphereGeometry(0.036, 10, 7).translate(-0.085, 0.155, 0.205 * s), PAINT.night)
  }
  still.bake(object)

  const water = new THREE.Mesh(new THREE.CircleGeometry(radius + 0.02, 44).rotateX(-Math.PI / 2), running(0.12, 0.42))
  object.add(water)
  const setLevel = (value: number): void => {
    water.visible = value > 0.003
    water.position.y = lerp(0.125, height - 0.1, clamp(value, 0, 1))
  }
  setLevel(0)
  return { object, solids: [{ x: 0, z: 0, radius: radius + wall + 0.06, top: height + 0.12 }], setLevel }
}

export interface Channel extends Prop {
  /** 0 shows the dry bed, a little is a rivulet, 1 fills the canal. */
  setFlow(value: number): void
}

/** A stretch of open canal along z, water running towards +z. Stretches can be laid end to end. */
export function channel({ length = 6, width = 1.2, body = PAINT.cream, seed = 1 }: { length?: number; width?: number; body?: string; seed?: number } = {}): Channel {
  const object = new THREE.Group()
  const rng = createRng(seed)
  const half = width / 2
  const lip = 0.4
  const bed = 0.12
  const still = new Assembly()
  for (const s of [-1, 1]) {
    const profile = outline([[half - 0.02, bed - 0.2], [half - 0.02, lip], [half + 0.24, lip], [half + 0.34, -1.2], [half - 0.02, -1.2]].map(([x, y]) => [(x as number) * s, y as number] as const))
    still.add(cutout(profile, length), body, [0, 0, 0], [0, 0, 0], MASONRY)
    let z = -length / 2
    while (z < length / 2 - 0.05) {
      let l = Math.min(rng.range(0.62, 1.15), length / 2 - z)
      if (length / 2 - z - l < 0.35) l = length / 2 - z
      const worn = rng.chance(0.09) && l < 1.1
      if (!worn) {
        const stone = new THREE.BoxGeometry(0.36, 0.09, l - 0.012)
        still.add(stone, rng.chance(0.18) ? PAINT.bone : body, [(half + 0.13 + rng.range(-0.012, 0.012)) * s, lip + 0.045 + rng.range(-0.008, 0.008), z + l / 2], [0, rng.range(-0.012, 0.012), rng.range(-0.02, 0.02)])
      }
      z += l
    }
  }
  still.add(new THREE.BoxGeometry(width, 0.4, length), PAINT.sand, [0, bed - 0.2, 0], [0, 0, 0], PLASTER)
  const plates = Math.round(length * 1.5)
  for (let i = 0; i < plates; i++) {
    const r = rng.range(0.14, 0.24) * Math.min(1.3, width)
    const corners = rng.int(5, 7)
    const shape = outline(Array.from({ length: corners }, (_, k) => {
      const a = (k / corners) * TAU
      const d = r * rng.range(0.78, 1.15)
      return [Math.cos(a) * d, Math.sin(a) * d * 1.2] as const
    }))
    still.add(cutout(shape, 0.02).rotateX(-Math.PI / 2), i % 3 === 0 ? PAINT.cream : PAINT.ochre, [rng.range(-0.3, 0.3) * width, bed + 0.008, (i / plates + 0.5 / plates - 0.5) * length], [0, rng.range(0, 3), 0], { hatch: 0.6 })
  }
  still.bake(object)

  const cuts = Math.max(6, Math.round(length * 2.5))
  const ribbon = new THREE.PlaneGeometry(2, length, 6, cuts).rotateX(-Math.PI / 2)
  const pos = ribbon.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i)
    const x = pos.getX(i)
    const bend = Math.sin((z / length) * TAU * Math.round(length / 3 + 0.5)) * 0.16
    pos.setX(i, x + bend * (1 - Math.abs(x) * 0.2))
    if (Math.abs(x) > 0.99) pos.setY(i, -0.06)
  }
  ribbon.computeVertexNormals()
  const water = new THREE.Mesh(ribbon, running(1.5, 0.46))
  object.add(water)
  const setFlow = (value: number): void => {
    const f = clamp(value, 0, 1)
    water.visible = f > 0.004
    water.position.y = bed + 0.035 + (lip - bed - 0.1) * smoothstep(0.12, 1, f)
    water.scale.x = half * lerp(0.1, 1.12, smoothstep(0, 0.42, f))
  }
  setFlow(0)
  const kerb = (s: number): LocalSolid => ({ x: (half + 0.14) * s, z: 0, half: [0.19, length / 2], top: 0.46, walkable: true })
  return { object, solids: [kerb(-1), kerb(1), { x: 0, z: 0, half: [half, length / 2], top: bed, walkable: true }], setFlow }
}

export interface Sluice extends Prop {
  /** 0 shut and dry, 1 the gate is drawn up over the lintel and the water stands in the mouth. */
  setOpen(value: number): void
}

/** A gate held in the mouth of a stone frog; its eyes are the pulleys and turn as the gate rises. */
export function sluice({ width = 1.6, height = 1.3, body = PAINT.cream, color = PAINT.crimson }: { width?: number; height?: number; body?: string; color?: string } = {}): Sluice {
  const object = new THREE.Group()
  const half = width / 2
  const post = 0.44
  const deep = 0.62
  const brow = height + 0.62
  const eyeX = half * 0.72 + 0.14
  const eyeR = 0.3
  const still = new Assembly()
  for (const s of [-1, 1]) {
    const leg = outline([[half, -1.4], [half, height + 0.2], [half + post, height + 0.2], [half + post + 0.12, 0.1], [half + post + 0.2, -1.4]].map(([x, y]) => [(x as number) * s, y as number] as const))
    still.add(cutout(leg, deep), body, [0, 0, 0], [0, 0, 0], MASONRY)
    still.add(new THREE.BoxGeometry(0.07, height, 0.14), PAINT.bark, [(half - 0.035) * s, height / 2, 0])
    still.add(cutout(outline([[0.3, -0.6], [0.3, 0.42], [1.3, 0.3], [1.3, -0.6]]), 0.24).rotateY(-Math.PI / 2), body, [(half + 0.12) * s, 0, 0], [0, 0, 0], MASONRY)
  }
  const w = half + post
  const head = smoothOutline(
    [
      [-w * 1.04, height + 0.02],
      [-w * 1.1, height + 0.3],
      [-w * 0.98, brow - 0.02],
      [-eyeX - 0.24, brow + 0.2],
      [-eyeX, brow + 0.33],
      [-eyeX + 0.26, brow + 0.16],
      [0, brow + 0.04],
      [eyeX - 0.26, brow + 0.16],
      [eyeX, brow + 0.33],
      [eyeX + 0.24, brow + 0.2],
      [w * 0.98, brow - 0.02],
      [w * 1.1, height + 0.3],
      [w * 1.04, height + 0.02],
      [w * 0.5, height + 0.1],
      [0, height + 0.13],
      [-w * 0.5, height + 0.1],
    ],
    4,
  )
  still.add(cutout(head, 0.3), body, [0, 0, deep / 2 + 0.02], [0, 0, 0], PLASTER)
  still.add(cutout(head, 0.3), body, [0, 0, -deep / 2 - 0.02], [0, 0, 0], PLASTER)
  still.add(new THREE.BoxGeometry(width, 0.3, deep * 1.3), PAINT.sand, [0, -0.06, 0], [0, 0, 0], PLASTER)

  const gate = joint(object, [0, 0.09, 0])
  const planks = new Assembly().add(new THREE.BoxGeometry(width - 0.03, height + 0.08, 0.1).translate(0, (height + 0.08) / 2, 0), color, [0, 0, 0], [0, 0, 0], { pattern: 'plank', scale: 0.2 })
  for (const y of [0.16, height * 0.52, height * 0.9]) planks.add(new THREE.BoxGeometry(width - 0.02, 0.09, 0.15), PAINT.ochre, [0, y, 0])
  planks.add(new THREE.TorusGeometry(0.13, 0.028, 8, 20), PAINT.gold, [0, height * 0.7, 0.09])
  planks.add(rod([-half * 0.6, height, 0], [-half * 0.6, height + 0.3, 0], 0.03), PAINT.bark)
  planks.add(rod([half * 0.6, height, 0], [half * 0.6, height + 0.3, 0], 0.03), PAINT.bark)
  planks.bake(gate)

  const eyes = [-1, 1].map((s) => {
    const eye = joint(object, [eyeX * s, brow, deep / 2 + 0.16])
    new Assembly()
      .add(turned([[eyeR, 0], [eyeR * 1.06, 0.03], [eyeR * 1.06, 0.1], [eyeR * 0.9, 0.12], [0.001, 0.12]], 26).rotateX(Math.PI / 2), PAINT.gold)
      .add(new THREE.CylinderGeometry(eyeR * 0.74, eyeR * 0.74, 0.03, 24).rotateX(Math.PI / 2), PAINT.lemon, [0, 0, 0.12])
      .add(cutout(smoothOutline([[-eyeR * 0.62, 0], [0, eyeR * 0.2], [eyeR * 0.62, 0], [0, -eyeR * 0.2]], 4), 0.03), PAINT.night, [0, 0, 0.14])
      .add(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 10).rotateX(Math.PI / 2), PAINT.bone, [0, 0, 0.15])
      .bake(eye)
    return eye
  })
  const ropeX = half + post + 0.24
  const front = deep / 2 + 0.02
  const reel = brow + 0.1
  const load = new Assembly()
  const cords = new Assembly()
  for (const s of [-1, 1]) {
    still.add(rod([eyeX * s, brow + eyeR, front], [ropeX * s, reel, front], 0.022, 0.022, 7), PAINT.bark)
    load
      .add(turned([[0.05, 0], [0.17, 0.05], [0.2, 0.2], [0.15, 0.42], [0.06, 0.5], [0.05, 0.56]], 10), PAINT.iron, [ropeX * s, 0, front])
      .add(new THREE.TorusGeometry(0.185, 0.026, 7, 16).rotateX(Math.PI / 2), PAINT.ochre, [ropeX * s, 0.27, front])
    cords.add(rod([ropeX * s, -1, front], [ropeX * s, 0, front], 0.022, 0.022, 7), PAINT.bark)
  }
  still.bake(object)
  const weights = load.bake(object)
  const lines = cords.bake(object)
  lines.position.y = reel

  const race = joint(object)
  const tongue = outline([[-0.9, 0], [-0.9, 0.86], [-0.1, 0.82], [0.24, 0.62], [0.62, 0.34], [1.02, 0.2], [1.3, 0.17], [1.3, 0]])
  const sheet = new THREE.Mesh(cutout(tongue, width - 0.04, 6).rotateY(-Math.PI / 2), running(2.6, 0.42))
  race.add(sheet)
  race.position.y = 0.09
  const setOpen = (value: number): void => {
    const o = clamp(value, 0, 1)
    gate.position.y = 0.09 + o * (height - 0.02)
    for (const [i, eye] of eyes.entries()) eye.rotation.z = (i === 0 ? -1 : 1) * o * Math.PI * 0.5
    const hang = lerp(height + 0.28, 0.2, o)
    weights.position.y = hang
    lines.scale.y = reel - hang - 0.5
    race.visible = o > 0.01
    race.scale.y = Math.max(0.02, o * height)
  }
  setOpen(0)
  const pier = (s: number): LocalSolid => ({ x: (half + post / 2 + 0.06) * s, z: 0, half: [post / 2 + 0.1, deep / 2 + 0.16], top: brow })
  return { object, solids: [pier(-1), pier(1), { x: 0, z: 0, half: [half, 0.12], top: height + 0.1 }], setOpen }
}

export interface Waterfall extends Prop {
  /** 0 a dry lip, a little gives a few threads, 1 a closed curtain. */
  setFlow(value: number): void
}

/** A curtain of water pouring from the lips of a stone catfish into its own foam. */
export function waterfall({ width = 2.4, height = 4, body = PAINT.cream }: { width?: number; height?: number; body?: string } = {}): Waterfall {
  const object = new THREE.Group()
  const half = width / 2
  const lipZ = 0.5
  const s1 = Math.min(1.2, 0.55 + width * 0.12)
  const still = new Assembly()
  const lips = (y: number, r: number, out: number, bow: number): THREE.BufferGeometry =>
    loft(
      [
        { at: [-half - 0.34 * s1, y - 0.02, -0.1], r: r * 0.7 },
        { at: [-half - 0.1, y, lipZ * 0.55], r },
        { at: [-half * 0.5, y + bow, out], r },
        { at: [0, y + bow * 1.2, out + 0.05], r },
        { at: [half * 0.5, y + bow, out], r },
        { at: [half + 0.1, y, lipZ * 0.55], r },
        { at: [half + 0.34 * s1, y - 0.02, -0.1], r: r * 0.7 },
      ],
      { sides: 10, steps: 30, side: [0, 1, 0] },
    )
  still
    .add(lips(height - 0.12 * s1, 0.16 * s1, lipZ - 0.12, 0), body, [0, 0, 0], [0, 0, 0], PLASTER)
    .add(lips(height + 0.4 * s1, 0.24 * s1, lipZ - 0.02, 0.12 * s1), body, [0, 0, 0], [0, 0, 0], PLASTER)
    .add(new THREE.BoxGeometry(width + 0.2, 0.5 * s1, 0.34), PAINT.slate, [0, height + 0.14 * s1, 0.02])
    .add(loft([{ at: [0, height + 0.5 * s1, lipZ - 0.1], r: 0.24 * s1, wide: (half / (0.24 * s1)) * 0.72 }, { at: [0, height + 0.78 * s1, 0.1], r: 0.28 * s1, wide: (half / (0.28 * s1)) * 0.92 }, { at: [0, height + 0.7 * s1, -0.6], r: 0.42 * s1, wide: (half / (0.42 * s1)) * 1.0 }], { sides: 20, steps: 10 }), body, [0, 0, 0], [0, 0, 0], PLASTER)
  for (const s of [-1, 1]) {
    const eye: Vec3 = [half * 0.62 * s, height + 0.94 * s1, lipZ * 0.55]
    still
      .add(new THREE.SphereGeometry(0.2 * s1, 18, 12), PAINT.gold, eye)
      .add(new THREE.SphereGeometry(0.11 * s1, 14, 10), PAINT.night, [eye[0], eye[1] + 0.03, eye[2] + 0.12 * s1])
      .add(loft([{ at: [s * (half + 0.05), height + 0.12, lipZ * 0.7], r: 0.07 * s1 }, { at: [s * (half + 0.5 * s1), height + 0.1, lipZ + 0.2], r: 0.055 * s1 }, { at: [s * (half + 0.62 * s1), height - 0.7 * s1, lipZ + 0.14], r: 0.04 * s1 }, { at: [s * (half + 0.42 * s1), height - 1.3 * s1, lipZ + 0.2], r: 0.022 * s1 }, { at: [s * (half + 0.56 * s1), height - 1.55 * s1, lipZ + 0.3], r: 0.01 }], { sides: 8, steps: 22, side: [0, 0, 1] }), PAINT.ochre)
  }
  still.bake(object)

  const rng = createRng(11)
  const strands = Math.max(5, Math.round(width * 2.4))
  const share = Array.from({ length: strands }, () => rng.range(0.6, 1.5))
  const whole = share.reduce((sum, w) => sum + w, 0)
  let edge = -half
  const strand = share.map((w) => {
    const wide = (w / whole) * width
    const x = edge + wide / 2
    edge += wide
    return { x, half: wide * 0.72, z: rng.range(-0.03, 0.09), late: clamp(Math.abs(x) / half + rng.range(-0.18, 0.12), 0, 1) * 0.62 }
  })
  const curtain = new THREE.InstancedMesh(fallingSheet(height, lipZ, () => 1), falling(WATER, 0.34), strands)
  const tongues = new THREE.InstancedMesh(fallingSheet(height, lipZ + 0.07, (t) => Math.sqrt(Math.max(0, 1 - t)) * (0.7 + 0.5 * t)), falling(SHINE, 0.3), strands)
  for (const mesh of [curtain, tongues]) {
    mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, height / 2, 0.6), Math.hypot(width, height) * 0.7 + 1)
    object.add(mesh)
  }
  const pool = joint(object, [0, 0, lipZ + 0.42])
  const splash = new Puddle(1, [0.1, 0, 0.2, 0.05, 0.3, 0.15], running(0.4, 0.4), 0.1)
  splash.mesh.scale.set(half + 0.7, 1, 1.05)
  pool.add(splash.mesh)
  const each = Math.max(6, Math.round(width * 3.4))
  const lump = Array.from({ length: each * 3 }, (_, i) => {
    const row = i % 3
    const across = ((Math.floor(i / 3) + 0.5 + rng.range(-0.3, 0.3)) / each) * 2 - 1
    return { x: across * 1.14, y: row === 1 ? 0.15 : 0, z: (row - 1) * 0.22 + rng.range(-0.07, 0.07), r: rng.range(0.17, 0.27), phase: rng.range(0, TAU) }
  })
  const foam = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 7), ink({ color: FOAM, local: true, hatch: 0.3 }), lump.length)
  foam.boundingSphere = new THREE.Sphere(new THREE.Vector3(), width + 1)
  pool.add(foam)
  const spray = new Drops(16, width + 2)
  pool.add(spray.mesh)
  const hops = Array.from({ length: spray.count }, () => ({ x: rng.range(-0.95, 0.95) * half, way: rng.range(0.2, 1), up: rng.range(1.6, 3), late: rng.next(), r: rng.range(0.022, 0.05) }))
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const at = new THREE.Vector3()
  const size = new THREE.Vector3()
  const way = new THREE.Vector3()
  let flow = 0
  const boil = (time: number): void => {
    lump.forEach((l, i) => {
      const beat = 0.8 + 0.26 * Math.sin(time * 6 + l.phase)
      const under = smoothstep(Math.abs(l.x) * 0.62, Math.abs(l.x) * 0.62 + 0.4, flow)
      const s = l.r * beat * under + 1e-4
      foam.setMatrixAt(i, m.compose(at.set(l.x * half, l.y * under + s * 0.3, l.z), q, size.set(s * 1.25, s, s)))
    })
    foam.instanceMatrix.needsUpdate = true
    hops.forEach((h, i) => {
      const life = (2 * h.up) / GRAVITY
      const t = ((time / life + h.late) % 1) * life
      at.set(h.x * smoothstep(0, 0.6, flow), 0.15 + h.up * t - 0.5 * GRAVITY * t * t, 0.15 + h.way * t)
      spray.put(i, at, way.set(0, h.up - GRAVITY * t, h.way), h.r * smoothstep(0.1, 0.5, flow))
    })
  }
  const setFlow = (value: number): void => {
    flow = clamp(value, 0, 1)
    strand.forEach((l, i) => {
      const grown = smoothstep(l.late, l.late + 0.38, flow)
      const thread = smoothstep(l.late * 0.5, l.late * 0.5 + 0.12, flow) * 0.045
      curtain.setMatrixAt(i, m.compose(at.set(l.x, 0, l.z), q, size.set(Math.max(1e-4, thread, l.half * grown), 1, 1)))
      const reach = 0.5 + 0.42 * Math.abs(Math.sin(i * 2.4 + 0.8))
      const slim = l.half * (0.28 + 0.2 * Math.sin(i * 3.7)) * grown
      tongues.setMatrixAt(i, m.compose(at.set(l.x + l.half * 0.4 * Math.sin(i * 5), height * (1 - reach), l.z + 0.02), q, size.set(Math.max(1e-4, slim), reach, 1)))
    })
    curtain.instanceMatrix.needsUpdate = true
    tongues.instanceMatrix.needsUpdate = true
    curtain.visible = tongues.visible = foam.visible = spray.mesh.visible = flow > 0.004
    splash.spread(Math.sqrt(flow), 0.05)
    boil(0)
  }
  setFlow(0)
  return {
    object,
    solids: [{ x: 0, z: 0.1, half: [half + 0.3, 0.6], bottom: height - 0.5, top: height + 1.2 }],
    setFlow,
    update(_dt, time) {
      if (flow > 0.004) boil(time)
    },
  }
}

const GRAVITY = 9.8

/** A strand of water, 2 wide: out of a mouth at `height`, over its lip at `lipZ` and down. `width(t)` shapes it from lip (0) to foot (1). */
function fallingSheet(height: number, lipZ: number, width: (t: number) => number): THREE.BufferGeometry {
  const across = 6
  const down = 16
  const position: number[] = []
  const index: number[] = []
  const bend = [[0.04, -0.42], [0.08, -0.16], [0.05, 0.02]] as const
  const rows = bend.length + down
  for (let j = 0; j < rows; j++) {
    const lip = bend[j]
    const t = lip ? 0 : (j - bend.length + 1) / down
    const y = lip ? height + lip[0] : height * (1 - t)
    const z = lipZ + (lip ? lip[1] : 0.06 + 0.3 * Math.sqrt(t))
    const w = width(t) * (1 + 0.22 * t * t)
    for (let i = 0; i <= across; i++) {
      const u = (i / across) * 2 - 1
      position.push(u * w, y, z + 0.09 * (1 - u * u) * Math.min(1, w))
      if (j === rows - 1 || i === across) continue
      const a = j * (across + 1) + i
      index.push(a, a + across + 1, a + 1, a + 1, a + across + 1, a + across + 2)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export interface Leak extends Prop {
  /** 0 a dry crack, 1 a hard jet. */
  setFlow(value: number): void
}

/** A crack at `height` in whatever stands behind it (the plane z = 0), with water shooting out towards +z. */
export function leak({ size = 0.5, height = 1 }: { size?: number; height?: number } = {}): Leak {
  const object = new THREE.Group()
  const star = [[-0.62, 0.08], [-0.2, 0.1], [-0.3, 0.42], [-0.06, 0.16], [0.1, 0.55], [0.12, 0.14], [0.6, 0.26], [0.2, 0.0], [0.42, -0.36], [0.06, -0.12], [-0.12, -0.52], [-0.14, -0.1]] as const
  new Assembly()
    .add(cutout(outline(star.map(([x, y]) => [x * size, y * size] as const)), 0.03), PAINT.night, [0, height, 0.01])
    .add(cutout(outline([[-0.2, 0.04], [-0.04, 0.12], [0.14, 0.06], [0.1, -0.08], [-0.1, -0.08]].map(([x, y]) => [(x as number) * size, (y as number) * size] as const)), 0.05), PAINT.slate, [0, height, 0.012])
    .bake(object)
  const jets = [
    { yaw: 0.04, pitch: 0.42, power: 1, r: 0.2, thin: 1 },
    { yaw: 0.72, pitch: 0.7, power: 0.72, r: 0.11, thin: 0.12 },
    { yaw: -0.68, pitch: 0.35, power: 0.66, r: 0.1, thin: 0.12 },
  ]
  const tubes = new RingTubes({ tubes: jets.length, rings: 16, sides: 8, radius: 0.1 * size, spacing: 0.18, material: falling(WATER, 0.1 * size + 0.05), reach: 6 })
  tubes.mesh.castShadow = true
  object.add(tubes.mesh)
  const drops = new Drops(30, 6)
  object.add(drops.mesh)
  const splash = new Puddle(0.9 * Math.sqrt(size / 0.5), [0.1, 0, 0.25, 0.1, 0.3], running(0.2, 0.3), 0.14)
  object.add(splash.mesh)
  const rng = createRng(5)
  /** Two thirds fly out of the crack, the others leap up where the jet hits the ground. */
  const seeds = Array.from({ length: drops.count }, (_, i) =>
    i % 3 === 0
      ? { leaps: true, yaw: rng.range(-Math.PI, Math.PI), pitch: rng.range(0.9, 1.35), power: rng.range(0.4, 0.7), late: rng.next(), r: rng.range(0.03, 0.055) }
      : { leaps: false, yaw: rng.range(-0.7, 0.7), pitch: rng.range(0.1, 0.9), power: rng.range(0.5, 1), late: rng.next(), r: rng.range(0.016, 0.034) },
  )
  const foot = new THREE.Vector3()
  const side = new THREE.Vector3()
  const v = new THREE.Vector3()
  const p = new THREE.Vector3()
  let flow = 0
  const pose = (time: number): void => {
    const on = flow > 0.01
    tubes.mesh.visible = drops.mesh.visible = on
    splash.spread(smoothstep(0.05, 1, flow), 0.05)
    if (!on) return
    jets.forEach((jet, k) => {
      const shiver = 1 + 0.05 * Math.sin(time * 13 + k * 2) + 0.03 * Math.sin(time * 29 + k)
      const speed = lerp(0.7, 4.2, Math.sqrt(flow)) * jet.power * shiver
      const yaw = jet.yaw + 0.04 * Math.sin(time * 9 + k)
      const vx = Math.sin(yaw) * Math.cos(jet.pitch) * speed
      const vz = Math.cos(yaw) * Math.cos(jet.pitch) * speed
      const vy = Math.sin(jet.pitch) * speed
      const end = (vy + Math.sqrt(vy * vy + 2 * GRAVITY * (height - 0.05))) / GRAVITY
      side.set(vz, 0, -vx).normalize()
      const thick = jet.r * size * lerp(0.35, 1, flow)
      tubes.along(k, (t, out) => out.set(vx * t * end, height + vy * t * end - 0.5 * GRAVITY * (t * end) ** 2, vz * t * end), side, (t) => thick * (0.72 + 0.55 * t + 0.08 * Math.sin(t * 22 - time * 24)) * lerp(1, jet.thin, t))
      if (k === 0) splash.mesh.position.copy(foot.set(vx * end, 0, vz * end))
    })
    seeds.forEach((d, i) => {
      const speed = lerp(0.6, 4, flow) * d.power
      v.set(Math.sin(d.yaw) * Math.cos(d.pitch), Math.sin(d.pitch), Math.cos(d.yaw) * Math.cos(d.pitch)).multiplyScalar(speed)
      const from = d.leaps ? 0.05 : height
      const life = (v.y + Math.sqrt(v.y * v.y + 2 * GRAVITY * from)) / GRAVITY
      const t = ((time / life + d.late) % 1) * life
      p.set(v.x * t, from + v.y * t - 0.5 * GRAVITY * t * t, v.z * t)
      if (d.leaps) p.add(foot)
      v.y -= GRAVITY * t
      drops.put(i, p, v, d.r * (size / 0.5) * smoothstep(0, 0.2, t / life) * smoothstep(0.02, 0.3, flow))
    })
  }
  pose(0)
  return {
    object,
    solids: [],
    setFlow(value) {
      flow = clamp(value, 0, 1)
      pose(0)
    },
    update(_dt, time) {
      if (flow > 0.01) pose(time)
    },
  }
}

export type PatchKind = 'plank' | 'cloth' | 'plate'

/** Something to press over a leak: same `size` and `height` as the crack it covers. */
export function patch({ kind = 'plank', size = 0.5, height = 1 }: { kind?: PatchKind; size?: number; height?: number } = {}): Prop {
  const object = new THREE.Group()
  const s = size
  const all = new Assembly()
  if (kind === 'plank') {
    const wood: Surface = { pattern: 'plank', scale: 0.16 }
    all
      .add(new THREE.BoxGeometry(0.42 * s, 1.7 * s, 0.05), PAINT.wood, [-0.2 * s, height, 0.045], [0, 0, 0.12], wood)
      .add(new THREE.BoxGeometry(0.4 * s, 1.6 * s, 0.05), PAINT.ochre, [0.23 * s, height + 0.04 * s, 0.05], [0, 0, -0.05], wood)
      .add(new THREE.BoxGeometry(1.7 * s, 0.3 * s, 0.05), PAINT.bark, [0, height + 0.06 * s, 0.1], [0, 0, -0.22], wood)
    for (const [x, y] of [[-0.6, 0.2], [0.6, -0.08], [-0.2, 0.12], [0.24, 0.0]] as const) all.add(new THREE.CylinderGeometry(0.035 * s, 0.05 * s, 0.04, 8).rotateX(Math.PI / 2), PAINT.iron, [x * s, height + y * s, 0.135])
  } else if (kind === 'cloth') {
    const wrap = smoothOutline([[-0.95, 0.5], [-0.3, 0.68], [0.4, 0.56], [0.96, 0.62], [0.82, 0.05], [0.95, -0.52], [0.25, -0.62], [-0.4, -0.5], [-0.92, -0.62], [-0.8, 0.02]].map(([x, y]) => [(x as number) * s, (y as number) * s] as const), 4)
    all
      .add(cutout(wrap, 0.05), PAINT.lavender, [0, height, 0.045], [0, 0, 0], { pattern: 'cloth', scale: 0.16 })
      .add(cutout(outline([[-0.28, -0.2], [-0.24, 0.24], [0.26, 0.2], [0.2, -0.26]].map(([x, y]) => [(x as number) * s, (y as number) * s] as const)), 0.03), PAINT.coral, [0.3 * s, height - 0.12 * s, 0.085], [0, 0, 0.2], { pattern: 'cloth', scale: 0.12 })
    for (const y of [0.3, -0.3]) all.add(loft([{ at: [-1.05 * s, y * s, 0.02], r: 0.03 }, { at: [-0.4 * s, (y + 0.04) * s, 0.09], r: 0.03 }, { at: [0.4 * s, (y - 0.04) * s, 0.09], r: 0.03 }, { at: [1.05 * s, y * s, 0.02], r: 0.03 }], { sides: 7, steps: 12, side: [0, 1, 0] }), PAINT.bark, [0, height, 0])
    all.add(new THREE.TorusGeometry(0.07 * s, 0.024, 7, 12), PAINT.bark, [-0.12 * s, height + 0.35 * s, 0.11]).add(new THREE.TorusGeometry(0.07 * s, 0.024, 7, 12), PAINT.bark, [0.04 * s, height + 0.36 * s, 0.12], [0.4, 0.3, 0])
  } else {
    all
      .add(turned([[0.86 * s, 0], [0.86 * s, 0.035], [0.78 * s, 0.06], [0.001, 0.075]], 26).rotateX(Math.PI / 2), PAINT.gold, [0, height, 0.02])
      .add(turned([[0.42 * s, 0], [0.42 * s, 0.03], [0.32 * s, 0.06], [0.001, 0.07]], 20).rotateX(Math.PI / 2), PAINT.jade, [0, height, 0.08])
    for (let i = 0; i < 8; i++) all.add(new THREE.SphereGeometry(0.055 * s, 9, 7), PAINT.bark, [Math.cos((i / 8) * TAU) * 0.68 * s, height + Math.sin((i / 8) * TAU) * 0.68 * s, 0.09])
  }
  all.bake(object)
  return { object, solids: [] }
}

export interface Flood extends Prop {
  /** 0 dry ground, 1 the puddle has crept out to its radius. */
  setLevel(value: number): void
}

/** Water creeping over level ground. */
export function flood({ radius = 2.5, seed = 1 }: { radius?: number; seed?: number } = {}): Flood {
  const object = new THREE.Group()
  const rng = createRng(seed)
  const lobes = Array.from({ length: 9 }, () => rng.next())
  const rim = new Puddle(radius, lobes, ink({ color: SHINE, local: true, hatch: 0 }), 0.12)
  const water = new Puddle(radius * 0.93, lobes, running(0.15, 0.5), 0.12)
  object.add(rim.mesh, water.mesh)
  return {
    object,
    solids: [],
    setLevel(value) {
      const l = clamp(value, 0, 1)
      rim.spread(l, 0.035 + l * 0.02)
      water.spread(l, 0.045 + l * 0.025)
    },
  }
}
