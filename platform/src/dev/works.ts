import * as THREE from 'three'
import type { Prop } from '@/engine/kit/prop'
import { PAINT } from '@/engine/kit/paint'
import { turned } from '@/engine/kit/shapes'
import * as works from '@/engine/kit/works'
import { Assembly, loft } from '@/engine/kit/works/parts'
import { sunDirection } from '@/engine/render/InkMaterial'
import { studio, type Studio } from './viewer'

/**
 * Photo studio of the waterworks.
 * ?show=<name>&v=<0..1>            one machine with its main setter at v
 * ?show=sheet&page=<n>&v=<0..1>    many machines side by side
 * ?show=cistern&v=<0..1>           an engine with its valves, columns, pipes and basin
 * ?show=awakening&v=<0..1>         a spring and everything that depends on it coming alive
 * Extra: sun=back puts the light behind the subject, hands=1 lets the person hold the grips.
 */

interface Exhibit {
  prop: Prop & { grips?: works.Grips; stand?: THREE.Object3D }
  set(v: number): void
  /** Camera distance and height of interest. */
  dist?: number
  ty?: number
  /** Half the room it takes on a sheet. */
  room?: number
}

const EXHIBITS: Record<string, () => Exhibit> = {
  valve: () => {
    const prop = works.valve()
    return { prop, set: (v) => prop.setAngle(v * Math.PI * 2), dist: 4.5, ty: 1 }
  },
  lever: () => {
    const prop = works.lever()
    return { prop, set: (v) => prop.setPosition(v), dist: 4.5, ty: 0.9 }
  },
  slider: () => {
    const prop = works.slider()
    return { prop, set: (v) => prop.setPosition(v * 2 - 1), dist: 5, ty: 0.9, room: 1.6 }
  },
  crank: () => {
    const prop = works.crank()
    return { prop, set: (v) => prop.setAngle(v * Math.PI * 2), dist: 4.5, ty: 0.9 }
  },
  gauge: () => {
    const prop = works.gauge({ bands: [
      { from: 0, to: 0.3, color: PAINT.sky }, { from: 0.3, to: 0.7, color: PAINT.leaf },
      { from: 0.7, to: 1, color: PAINT.coral },
    ] })
    prop.setTarget(0.62)
    return { prop, set: prop.setValue, dist: 5, ty: 1.4 }
  },
  column: () => {
    const prop = works.column()
    prop.setTarget({ low: 0.55, high: 0.7 })
    return { prop, set: prop.setLevel, dist: 7, ty: 1.6 }
  },
  basin: () => {
    const prop = works.basin()
    return { prop, set: prop.setLevel, dist: 8, ty: 0.6, room: 2.6 }
  },
  channel: () => {
    const prop = works.channel()
    return { prop, set: prop.setFlow, dist: 8, ty: 0.5, room: 1.4 }
  },
  sluice: () => {
    const prop = works.sluice()
    return { prop, set: prop.setOpen, dist: 8, ty: 1.2, room: 1.9 }
  },
  waterfall: () => {
    const prop = works.waterfall()
    return { prop, set: prop.setFlow, dist: 13, ty: 2.6, room: 2.2 }
  },
  leak: () => {
    const prop = works.leak()
    return { prop, set: prop.setFlow, dist: 6, ty: 0.8 }
  },
  plank: () => ({ prop: works.patch({ kind: 'plank' }), set: () => {}, dist: 4 }),
  cloth: () => ({ prop: works.patch({ kind: 'cloth' }), set: () => {}, dist: 4 }),
  plate: () => ({ prop: works.patch({ kind: 'plate' }), set: () => {}, dist: 4 }),
  spring: () => {
    const prop = works.spring()
    return { prop, set: prop.setFlow, dist: 13, ty: 1.9, room: 2.9 }
  },
  flood: () => {
    const prop = works.flood()
    return { prop, set: prop.setLevel, dist: 9, ty: 0.2, room: 2.8 }
  },
  pipes: () => {
    const prop = works.pipeRun({ points: [[-2.6, 0.5, 0], [-0.5, 0.5, 0], [-0.5, 1.8, 0], [1.3, 1.8, 0], [1.3, 0.5, 0], [1.3, 0.5, 1.9], [2.9, 0.5, 1.9]] })
    return { prop, set: prop.setFlow, dist: 9, ty: 1, room: 3 }
  },
  waterwheel: () => {
    const prop = works.waterwheel()
    return { prop, set: (v) => prop.setSpeed(v * 2), dist: 9, ty: 1.5, room: 1.9 }
  },
  gears: () => {
    const prop = works.gears()
    return { prop, set: (v) => prop.setAngle(v * Math.PI * 2), dist: 6, ty: 1.1, room: 1.6 }
  },
  pump: () => {
    const prop = works.pump()
    return { prop, set: prop.setPhase, dist: 7, ty: 1.5, room: 1.6 }
  },
  bellows: () => {
    const prop = works.bellows()
    return { prop, set: prop.setPress, dist: 5, ty: 0.7, room: 1.3 }
  },
  engine: () => {
    const prop = works.engine({ inputs: s.num('in', 3), outputs: s.num('out', 3) })
    const set = (v: number): void => {
      prop.setPulse(v)
      prop.setAwake(v > 0.05)
      for (let i = 0; i < prop.anchors.inputs.length; i++) prop.setInput(i, Math.sin(v * 5 + i * 2))
    }
    return { prop, set, dist: 14, ty: 2.1, room: 4 }
  },
  windlass: () => {
    const prop = works.windlass()
    return { prop, set: (v) => prop.setAngle(v * Math.PI * 4), dist: 5, ty: 0.9, room: 1.2 }
  },
  waterClock: () => {
    const prop = works.waterClock()
    return { prop, set: prop.setFraction, dist: 7, ty: 1.5, room: 1.1 }
  },
  sundial: () => {
    const prop = works.sundial()
    prop.setMark(4)
    return { prop, set: () => {}, dist: 10, ty: 1, room: 2.8 }
  },
  orrery: () => {
    const prop = works.orrery()
    return { prop, set: (v) => prop.setSpeed(v * 2), dist: 8, ty: 1.5, room: 2.1 }
  },
  crane: () => {
    const prop = works.crane()
    const set = (v: number): void => {
      prop.setYaw(s.num('yaw', 0.6))
      prop.setReach(v)
      prop.setLift(s.num('lift', 0.5))
    }
    return { prop, set, dist: 18, ty: 3.4, room: 3.4 }
  },
  mast: () => {
    const prop = works.mast()
    return { prop, set: prop.setRaise, dist: 24, ty: 3.6, room: 5.4 }
  },
  heliograph: () => {
    const prop = works.heliograph()
    const set = (v: number): void => {
      prop.aim(s.num('yaw', 0.25), s.num('pitch', 0.15))
      prop.setShutter(v)
      prop.setFlash(v > 0.9)
    }
    return { prop, set, dist: 17, ty: 3, room: 3.2 }
  },
  signalLamp: () => {
    const prop = works.signalLamp()
    return { prop, set: (v) => prop.setOn(v > 0.5), dist: 7, ty: 1.5 }
  },
  signalArms: () => {
    const prop = works.signalArms()
    return { prop, set: (v) => prop.setArms(Math.round(v * 7), Math.round(v * 3)), dist: 9, ty: 2.2, room: 2 }
  },
  alarmHorn: () => {
    const prop = works.alarmHorn()
    return { prop, set: (v) => void (v > 0.5 && prop.blow()), dist: 7, ty: 1.4, room: 1.1 }
  },
  gong: () => {
    const prop = works.gong()
    return { prop, set: (v) => void (v > 0.5 && prop.strike()), dist: 7, ty: 1.4, room: 1.5 }
  },
  sealDoor: () => {
    const prop = works.sealDoor()
    return { prop, set: prop.setOpen, dist: 9, ty: 1.6, room: 2.3 }
  },
}

const PAGES = [
  ['valve', 'lever', 'slider', 'crank', 'windlass'], ['gauge', 'column', 'waterClock', 'orrery', 'sundial'],
  ['basin', 'channel', 'sluice'], ['waterfall', 'leak', 'plank', 'cloth', 'plate', 'flood'], ['pipes', 'waterwheel'],
  ['gears', 'pump', 'bellows'], ['spring', 'engine'], ['crane', 'mast'], ['heliograph', 'signalArms', 'signalLamp', 'alarmHorn'],
  ['gong', 'sealDoor'],
]

const query = new URLSearchParams(location.search)
if (query.get('sun') !== 'back') sunDirection.set(-0.62, 0.56, 0.5).normalize()
const s = studio()
const v = s.num('v', 0.5)
const show = query.get('show') ?? 'sheet'
const updates: Array<(dt: number, time: number) => void> = []
const counted = new THREE.Group()
s.scene.add(counted)

function add<P extends Prop>(prop: P, x: number, z = 0, yaw = 0): P {
  prop.object.position.set(x, 0, z)
  prop.object.rotation.y = yaw
  counted.add(prop.object)
  if (prop.update) updates.push((dt, time) => prop.update?.(dt, time))
  return prop
}

function put(name: string, x: number): Exhibit {
  const make = EXHIBITS[name]
  if (!make) throw new Error(`works: no exhibit called ${name}`)
  const e = make()
  add(e.prop, x)
  e.set(v)
  return e
}

/** Puts a person to work at a machine that stands at x, z. */
function hold(stage: Studio, prop: Exhibit['prop'], x: number, z = 0): void {
  const front = Math.max(...prop.solids.map((q) => q.z + (q.half?.[1] ?? q.radius ?? 0)))
  const person = stage.person(x, z + front + 0.39, 0)
  const { grips, stand } = prop
  prop.object.updateMatrixWorld(true)
  if (stand) {
    const way = stand.getWorldDirection(new THREE.Vector3())
    person.place(stand.getWorldPosition(new THREE.Vector3()), Math.atan2(-way.x, -way.z))
  }
  if (!grips) return
  person.reach.right = grips.right.getWorldPosition(new THREE.Vector3())
  person.reach.left = grips.left.getWorldPosition(new THREE.Vector3())
}

function aim(defaults: Record<string, number>): void {
  for (const [k, value] of Object.entries(defaults)) if (!s.query.has(k)) s.query.set(k, String(value))
}

/** Distance from which a box of this size fits the picture, seen from an angle in degrees. */
function fit(size: THREE.Vector3, around: number): number {
  const a = THREE.MathUtils.degToRad(around)
  const [cos, sin] = [Math.abs(Math.cos(a)), Math.abs(Math.sin(a))]
  const across = (size.x * cos + size.z * sin) / 2
  const towards = (size.x * sin + size.z * cos) / 2
  return towards + (1.05 * Math.max(across / s.camera.aspect, size.y / 2)) / Math.tan(THREE.MathUtils.degToRad(s.camera.fov / 2))
}

const HALL = { x: 0, z: 3.4, radius: 9 }

/** Bare hall to judge a cistern in: a low round wall and the ribs of a whale. */
function hall(): void {
  const stone = { pattern: 'stone', scale: 0.6, local: false } as const
  const all = new Assembly()
    .add(turned([[HALL.radius, -0.6], [HALL.radius, 0.012], [0.001, 0.012]], 60), PAINT.sand, [HALL.x, 0, HALL.z], [0, 0, 0], stone)
    .add(
      turned([[HALL.radius + 0.5, -0.6], [HALL.radius + 0.4, 1.2], [HALL.radius + 0.5, 1.3], [HALL.radius, 1.3], [HALL.radius + 0.1, 0]], 60),
      PAINT.cream, [HALL.x, 0, HALL.z], [0, 0, 0], stone,
    )
  for (let i = -4; i <= 4; i++) {
    const rib = loft(
      [
        { at: [0, -0.4, -9.2], r: 0.46 }, { at: [0, 2.6, -9.6], r: 0.4 }, { at: [0, 5.6, -8.6], r: 0.32 },
        { at: [0, 7.9, -6.2], r: 0.22 }, { at: [0, 8.9, -3.6], r: 0.06 },
      ],
      { sides: 10, steps: 26 },
    )
    all.add(rib, PAINT.bone, [HALL.x, 0, HALL.z], [0, i * 0.42, 0], { pattern: 'bone', scale: 0.2 })
  }
  s.scene.add(all.bake())
}

/** An engine with three valves in front of it, three columns that answer, and the pipes to a basin. */
function cistern(): void {
  hall()
  const heart = add(works.engine(), 0)
  heart.setAwake(v > 0.05)
  heart.setPulse(v)
  const tones = [PAINT.turquoise, PAINT.lemon, PAINT.coral]
  const turns = [v * 1.6 - 0.8, 0.7 - v, Math.sin(v * 5) * 0.8]
  const valves = heart.anchors.inputs.map((at, i) => {
    const valve = add(works.valve({ color: tones[i] ?? PAINT.jade }), at.x, at.z)
    const turn = turns[i] ?? 0
    valve.setAngle(turn * Math.PI)
    heart.setInput(i, turn)
    return valve
  })
  heart.anchors.outputs.forEach((at, i) => {
    const column = add(works.column({ color: PAINT.lavender }), at.x, at.z)
    column.setLevel([0.2 + 0.55 * v, 0.85 - 0.4 * v, 0.1 + 0.3 * v][i] ?? v)
    const low = [0.68, 0.38, 0.55][i] ?? 0.5
    column.setTarget({ low, high: low + 0.14 })
  })
  add(works.pipeRun({ points: [[-9.6, 2.3, -0.7], [-4.9, 2.3, -0.7], [-4.9, 0.5, -0.7], [-2.9, 0.5, -0.7]] }), 0).setFlow(v)
  add(works.pipeRun({ points: [[2.9, 0.5, -0.5], [5.6, 0.5, -0.5], [5.6, 1.45, -0.5], [5.6, 1.45, 3.9]], color: PAINT.coral }), 0).setFlow(v)
  add(works.basin({ radius: 1.5 }), 5.6, 5.3).setLevel(v)
  const mine = s.num('at', 0)
  const at = heart.anchors.inputs[mine]
  const valve = valves[mine]
  if (at && valve) hold(s, valve, at.x, at.z)
  aim({ fov: 50, dist: 9.6, around: 7, ty: 1.9, up: 0.7, tx: 0.3, tz: 2 })
}

/** The source and what lives from it: a wheel in one channel, thirsty ground at the end of the other. */
function awakening(): void {
  const source = add(works.spring({ mouths: [0, Math.PI / 2] }), 0)
  source.setFlow(v)
  const late = Math.max(0, (v - 0.35) / 0.65)
  const long = [8, 5]
  source.outlets.forEach(({ x, z, yaw }, i) => {
    const length = long[i] ?? 5
    const reach = (d: number): [number, number] => [x + Math.sin(yaw) * d, z + Math.cos(yaw) * d]
    add(works.channel({ length, width: 1.2, seed: i + 3 }), ...reach(length / 2), yaw).setFlow(late)
    if (i === 0) add(works.waterwheel({ radius: 1.4, width: 1.08 }), ...reach(4.6), yaw).setSpeed(late * 1.6)
    if (i === 0) add(works.sluice({ width: 1.2, height: 0.95 }), ...reach(length + 0.3), yaw).setOpen(late)
    else add(works.flood({ radius: 2.6 }), ...reach(length + 1.7), yaw).setLevel(late)
  })
  s.person(-2.6, 3, 140)
  aim({ dist: 17, around: -38, ty: 1.7, up: 2.2, tx: 0.7, tz: 3 })
}

if (show === 'sheet') {
  const names = PAGES[s.num('page', 0)] ?? []
  const made = names.map((n) => EXHIBITS[n]?.().room ?? 0.95)
  let x = -made.reduce((a, b) => a + b, 0)
  names.forEach((n, i) => {
    const room = made[i] as number
    x += room
    const e = put(n, x)
    if (query.has('hands')) hold(s, e.prop, x)
    x += room
  })
  const box = new THREE.Box3().setFromObject(counted)
  box.min.y = 0
  const middle = box.getCenter(new THREE.Vector3())
  aim({ tx: middle.x, ty: middle.y, tz: middle.z, around: 15, up: 1.2 })
  aim({ dist: fit(box.getSize(new THREE.Vector3()), s.num('around', 15)) })
} else if (show === 'cistern') {
  cistern()
} else if (show === 'awakening') {
  awakening()
} else {
  const e = put(show, 0)
  if (query.has('hands')) hold(s, e.prop, 0)
  else if (query.get('person') !== '0') s.person((e.room ?? 0.95) + 0.5, 0.4, 150)
  aim({ dist: e.dist ?? 6, ty: e.ty ?? 1.2 })
}

s.shoot((dt, time) => {
  for (const u of updates) u(dt, time)
})

let meshes = 0
let triangles = 0
counted.traverse((o) => {
  const mesh = o as THREE.Mesh
  if (!mesh.isMesh) return
  meshes += 1
  const g = mesh.geometry
  const copies = (mesh as unknown as THREE.InstancedMesh).isInstancedMesh ? (mesh as unknown as THREE.InstancedMesh).count : 1
  triangles += ((g.index?.count ?? g.getAttribute('position').count) / 3) * copies
})
document.title += ` | works meshes=${meshes} tris=${Math.round(triangles)}`
