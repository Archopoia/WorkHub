import * as THREE from 'three'
import { SunLight } from 'three/addons/lights/SunLight.js'
import { createRng } from '@/core/rng'
import { Figure, type FigureMode, type Gesture } from '@/engine/figure/Figure'
import { strangerLook, TRAVELLER } from '@/engine/figure/look'
import { InkPipeline } from '@/engine/render/InkPipeline'
import { ink, sunDirection } from '@/engine/render/InkMaterial'

const q = new URLSearchParams(location.search)
const num = (k: string, d: number): number => Number(q.get(k) ?? d)
const canvas = document.getElementById('c') as HTMLCanvasElement
const pipeline = new InkPipeline(canvas, { preserveDrawingBuffer: true })
const scene = new THREE.Scene()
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

const figures: Figure[] = []
const set = q.get('set') ?? 'crowd'
const poses: Array<{ mode?: FigureMode; speed?: number; gesture?: Gesture; vy?: number; turning?: number }> =
  set === 'moves'
    ? [{}, { speed: 1.4 }, { speed: 3.4 }, { speed: 6.6 }, { mode: 'air', vy: 3 }, { mode: 'glide', speed: 9.5 }, { mode: 'skiff', speed: 16, turning: 0.8 }, { mode: 'sit' }]
    : set === 'gestures'
      ? (['wave', 'point', 'give', 'think', 'crossed', 'cheer', 'shrug', 'carry', 'work', 'spyglass', 'kneel', 'bow', 'beckon', 'write', 'mourn'] as Gesture[]).map((gesture) => ({ gesture }))
      : Array.from({ length: num('n', 9) }, () => ({}))
const rng = createRng(num('seed', 5))
poses.forEach((pose, i) => {
  const look = set === 'crowd' && i > 0 ? strangerLook(rng) : TRAVELLER
  const f = new Figure(look, i + 1)
  const span = num('gap', 1.15)
  f.place(new THREE.Vector3((i - (poses.length - 1) / 2) * span, 0, 0), THREE.MathUtils.degToRad(num('face', 180)))
  f.motion.mode = pose.mode ?? 'ground'
  f.motion.speed = pose.speed ?? 0
  f.motion.turning = pose.turning ?? 0
  const yaw = THREE.MathUtils.degToRad(num('face', 180))
  f.motion.velocity.set(Math.sin(yaw) * (pose.speed ?? 0), pose.vy ?? 0, -Math.cos(yaw) * (pose.speed ?? 0))
  if (pose.gesture) f.gesture(pose.gesture, true)
  if (q.has('talk')) f.talking = true
  scene.add(f.object)
  figures.push(f)
})
for (let k = 0; k < num('steps', 90); k++) for (const f of figures) f.update(1 / 60)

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
