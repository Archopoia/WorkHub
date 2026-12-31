import * as THREE from 'three'
import { SunLight } from 'three/addons/lights/SunLight.js'
import { createRng } from '@/core/rng'
import { Figure, type FigureMode, type Gesture } from '@/engine/figure/Figure'
import { strangerLook, TRAVELLER, type FigureLook } from '@/engine/figure/look'
import { PAINT } from '@/engine/kit/paint'
import { InkPipeline } from '@/engine/render/InkPipeline'
import { ink, inkGlobals, sunDirection } from '@/engine/render/InkMaterial'
import { atmosphereOf, type Hour } from '@/world/atmosphere'

/**
 * People on show, side by side.
 * ?set=crowd|moves|labour|gestures (&row=0..3)|asleep|seats|things   who stands there
 * ?set=series&name=<gesture>&n=8&every=0.12&mode=sit&seat=0.75&speed=1   one gesture as a strip of pictures
 * &strangers dresses them differently; &outline draws them black; &hour=noon|night|dusk|dawn; &face, &gap, &steps
 * Camera: &dist, &around (degrees), &up, &cx, &ty, &fov, &dpr
 */
const q = new URLSearchParams(location.search)
const num = (k: string, d: number): number => Number(q.get(k) ?? d)
const canvas = document.getElementById('c') as HTMLCanvasElement
const pipeline = new InkPipeline(canvas, { preserveDrawingBuffer: true })
const scene = new THREE.Scene()
if (q.has('hour')) {
  const air = atmosphereOf(q.get('hour') as Hour, null)
  pipeline.setPalette(air.palette)
  pipeline.setUniform('uNight', air.night)
  sunDirection.set(...air.sun).normalize()
}
const sun = new SunLight(0xffffff, 1)
sun.position.copy(sunDirection)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.camera.far = 60
sun.shadow.bias = -0.0008
sun.shadow.normalBias = 0.03
scene.add(sun)
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), ink({ color: '#f3d3a2' }))
floor.receiveShadow = true
scene.add(floor)

/** Stands before or under somebody, to be touched, embraced, pulled at or sat on. */
type Prop = 'post' | 'wall' | 'bar' | 'rope' | 'sack' | 'box' | 'back'
interface Pose {
  mode?: FigureMode
  speed?: number
  back?: boolean
  gesture?: Gesture
  /** Goes on top of the gesture. */
  also?: Gesture
  vy?: number
  turning?: number
  strain?: number
  stoop?: number
  seat?: number
  /** Where both hands hold on: metres ahead of the feet, height, half the distance between them. */
  hands?: readonly [number, number, number]
  /** What the gesture is about: metres to the right, up, ahead, and half its thickness. */
  about?: readonly [number, number, number, number?]
  prop?: Prop
}
const GESTURES: Gesture[][] = [
  ['wave', 'point', 'here', 'sweep', 'beckon', 'halt', 'whistle', 'nod', 'refuse', 'shrug', 'think', 'listen', 'give', 'take'],
  ['pat', 'drink', 'carry', 'work', 'write', 'spyglass', 'kneel', 'cheer', 'clap', 'bow', 'crossed', 'mourn', 'sigh', 'flinch'],
  ['sleep', 'yawn', 'shiver', 'proud', 'open', 'hush', 'avert', 'rummage', 'raise'],
  ['touch', 'hug', 'hang', 'lean', 'tiptoe', 'hop', 'dance', 'kick', 'footwave', 'footfish'],
]
const SETS: Record<string, () => Pose[]> = {
  crowd: () => Array.from({ length: num('n', 9) }, () => ({})),
  moves: () => [{}, { speed: 1.4 }, { speed: 3.4 }, { speed: 6.6 }, { mode: 'air', vy: 3 }, { mode: 'glide', speed: 9.5 }, { mode: 'skiff', speed: 16, turning: 0.8 }, { mode: 'sit' }],
  labour: () => [
    { strain: -1, hands: [0.32, 1.05, 0.16] }, { strain: -1, speed: 1.4, back: true, hands: [0.32, 1.05, 0.16] },
    { strain: 1, hands: [0.6, 1.08, 0.24] }, { strain: 1, speed: 1.4, hands: [0.6, 1.08, 0.24] },
    { stoop: 0.5, hands: [0.45, 0.5, 0.18] }, { stoop: 1, hands: [0.42, 0.16, 0.18] }, { hands: [0.4, 1.0, 0.17] }, { speed: 3.1, hands: [0.4, 1.0, 0.17] },
  ],
  gestures: () => (GESTURES[num('row', 0)] as Gesture[]).map((gesture) => ({ gesture })),
  asleep: () => [
    { gesture: 'sleep' }, { gesture: 'lean', also: 'sleep', prop: 'back' }, { gesture: 'crossed', also: 'sleep' }, { mode: 'sit', gesture: 'sleep' }, { mode: 'sit', seat: 0.05, gesture: 'sleep' },
    { mode: 'lie', seat: 0 }, { mode: 'lie', seat: 0, gesture: 'sleep' }, { mode: 'lie', seat: 0.45, gesture: 'sleep' },
  ],
  seats: () => [{ seat: 0.05 }, { seat: 0.05 }, { seat: 0.2 }, { seat: 0.32 }, { seat: 0.45 }, { seat: 0.6 }, { seat: 0.8, gesture: 'kick' as Gesture }, { seat: 0.8, gesture: 'footwave' as Gesture }].map((p) => ({ mode: 'sit', ...p })),
  things: () => [
    { gesture: 'touch', about: [0.12, 1.25, 0.55, 0.1], prop: 'wall' }, { gesture: 'touch', about: [0.15, 0.45, 0.55, 0.1], prop: 'box' }, { gesture: 'pat', about: [0.1, 0.75, 0.5, 0.1], prop: 'box' },
    { gesture: 'hug', about: [0, 1.15, 0.36, 0.17], prop: 'post' }, { gesture: 'hug', about: [0, 1.25, 0.62, 0.45], prop: 'post' }, { gesture: 'rummage', about: [0.2, 0.62, 0.5], prop: 'sack' },
    { gesture: 'lean', about: [0, 1.0, 0.42], prop: 'rope' }, { gesture: 'lean', about: [0, 1.0, 0.42], prop: 'rope', speed: 1, back: false }, { gesture: 'raise', about: [0, 1.92, 0.06], prop: 'bar' }, { gesture: 'hang', about: [0, 2.0, 0.04], prop: 'bar' },
    { gesture: 'footfish', about: [0.35, 0.0, 0.62], prop: undefined }, { gesture: 'point', about: [2, 3, 3] },
  ],
  series: () => Array.from({ length: num('n', 8) }, () => ({
    gesture: q.get('name') as Gesture, mode: (q.get('mode') ?? 'ground') as FigureMode, seat: num('seat', 0.45), speed: num('speed', 0),
    ...(q.has('about') ? { about: (q.get('about') as string).split(',').map(Number) as [number, number, number], prop: (q.get('prop') ?? 'post') as Prop } : {}),
  })),
}

const set = q.get('set') ?? 'crowd'
const poses = (SETS[set] ?? SETS.crowd as () => Pose[])()
const rng = createRng(num('seed', 5))
const heading = THREE.MathUtils.degToRad(num('face', 180))
const figures: Figure[] = []

function box(w: number, h: number, d: number, color: string, at: THREE.Vector3): void {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), ink({ color }))
  mesh.position.copy(at)
  mesh.rotation.y = -heading
  mesh.castShadow = mesh.receiveShadow = true
  scene.add(mesh)
}

/** Builds what the gesture is about, so that one can see whether the hands are on it. */
function stand(prop: Prop, at: THREE.Vector3, radius: number, from: THREE.Vector3): void {
  const ahead = new THREE.Vector3(Math.sin(heading), 0, -Math.cos(heading))
  const round = (r: number, h: number, color: string, y: number): void => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 18), ink({ color }))
    mesh.position.set(at.x, y, at.z)
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
  }
  if (prop === 'post') round(radius, at.y + 0.5, PAINT.clay, (at.y + 0.5) / 2)
  else if (prop === 'sack') round(0.24, at.y, PAINT.ochre, at.y / 2)
  else if (prop === 'wall') box(0.7, 1.9, 0.1, PAINT.terracotta, at.clone().addScaledVector(ahead, 0.05).setY(0.95))
  else if (prop === 'box') box(0.6, at.y, 0.4, PAINT.jade, at.clone().setY(at.y / 2))
  else if (prop === 'back') box(0.8, 2, 0.12, PAINT.terracotta, from.clone().addScaledVector(ahead, -0.32).setY(1))
  else if (prop === 'bar') box(0.7, 0.04, 0.04, PAINT.wood, at.clone())
  else {
    const line = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.6, 8).rotateX(Math.PI / 2), ink({ color: PAINT.bone }))
    line.position.copy(at).addScaledVector(ahead, 0.6)
    line.rotation.y = -heading
    scene.add(line)
  }
}

poses.forEach((pose, i) => {
  const look: FigureLook = (set === 'crowd' && i > 0) || q.has('strangers') ? strangerLook(rng) : TRAVELLER
  const f = new Figure(look, i + 1)
  const at = new THREE.Vector3((i - (poses.length - 1) / 2) * num('gap', 1.15), 0, 0)
  f.place(at, heading)
  f.motion.mode = pose.mode ?? 'ground'
  f.motion.speed = pose.speed ?? 0
  f.motion.turning = pose.turning ?? 0
  f.motion.back = pose.back ?? false
  f.motion.strain = pose.strain ?? 0
  f.motion.stoop = pose.stoop ?? 0
  f.motion.seat = pose.seat ?? 0.45
  const point = (right: number, up: number, ahead: number): THREE.Vector3 =>
    new THREE.Vector3(at.x + Math.cos(heading) * right + Math.sin(heading) * ahead, up, Math.sin(heading) * right - Math.cos(heading) * ahead)
  if (pose.hands) {
    const [ahead, height, half] = pose.hands
    f.reach.right = point(half, height, ahead)
    f.reach.left = point(-half, height, ahead)
    box(half * 2 + 0.2, 0.05, 0.05, PAINT.crimson, point(0, height, ahead))
  }
  if ((f.motion.mode === 'sit' || f.motion.mode === 'lie') && f.motion.seat > 0.1) {
    const long = f.motion.mode === 'lie' ? 1.9 : 0.42
    box(0.62, f.motion.seat, long, PAINT.wood, point(0, f.motion.seat / 2, f.motion.mode === 'lie' ? 0 : -0.1))
  }
  f.motion.velocity.set(Math.sin(heading) * (pose.speed ?? 0), pose.vy ?? 0, -Math.cos(heading) * (pose.speed ?? 0))
  const about = pose.about ? { at: point(pose.about[0], pose.about[1], pose.about[2]), radius: pose.about[3] ?? 0 } : null
  if (pose.prop) stand(pose.prop, about?.at ?? at, about?.radius ?? 0.1, at)
  if (pose.gesture) f.gesture(pose.gesture, true, about)
  if (pose.also) f.gesture(pose.also, true)
  if (q.has('talk')) f.talking = true
  if (q.has('outline')) f.mesh.material = ink({ color: PAINT.night, glow: 1, local: true })
  scene.add(f.object)
  figures.push(f)
})
figures.forEach((f, i) => {
  const steps = num('steps', 90) + (set === 'series' ? Math.round(i * num('every', 0.12) * 60) : 0)
  for (let k = 0; k < steps; k++) f.update(1 / 60)
})
inkGlobals.uTime.value = num('steps', 90) / 60

const camera = new THREE.PerspectiveCamera(num('fov', 30), window.innerWidth / window.innerHeight, 0.1, 400)
const dist = num('dist', 13)
const a = THREE.MathUtils.degToRad(num('around', 0))
const ty = num('ty', 1.05)
camera.position.set(num('cx', 0) + Math.sin(a) * dist, ty + num('up', 0.7), Math.cos(a) * dist)
camera.lookAt(num('cx', 0), ty, 0)
pipeline.resize(window.innerWidth, window.innerHeight, num('dpr', 1))
pipeline.setUniform('uHaze', 0)
pipeline.render(scene, camera)
document.title = `ready calls=${pipeline.renderer.info.render.calls} tris=${pipeline.renderer.info.render.triangles}`
