import * as THREE from 'three'
import { SunLight } from 'three/addons/lights/SunLight.js'
import { Figure } from '@/engine/figure/Figure'
import { TRAVELLER } from '@/engine/figure/look'
import { ink, sunDirection } from '@/engine/render/InkMaterial'
import { InkPipeline } from '@/engine/render/InkPipeline'
import { BeastBodies, calmPose, type BeastPose } from '@/game/herd/beast'
import { FLOCK } from '@/science/evidence'

/** Portraits of the herd: ?set=line | moods | bound&face=90&dist=6&up=1 */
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

const SETS: Record<string, Array<Partial<BeastPose>>> = {
  line: Array.from({ length: FLOCK }, (_, i) => ({ time: i * 1.7 })),
  moods: [{ scent: 1, turn: 0.5 }, { graze: 1 }, { rest: 1, time: 1 }, { gait: 0.12, stride: 1 }, { scent: 0.5, bloom: 1, turn: -0.6 }, { rest: 1, scent: 1, bloom: 0.66 }],
  walk: Array.from({ length: FLOCK }, (_, i) => ({ gait: i / 6, stride: 1 })),
  bound: Array.from({ length: FLOCK }, (_, i) => ({ gait: i / 6, stride: 1, bound: 1, scent: 0.6 })),
}
const herd = new BeastBodies()
scene.add(herd.object)
const face = THREE.MathUtils.degToRad(num('face', 20))
const flat = new THREE.Vector3(0, 1, 0)
;(SETS[q.get('set') ?? 'line'] as Array<Partial<BeastPose>>).forEach((pose, i) => {
  herd.draw(i, new THREE.Vector3((i - 2.5) * num('gap', 1.15), 0, 0), face, flat, { ...calmPose(), ...pose })
})
herd.commit()
const person = new Figure(TRAVELLER, 1)
person.place(new THREE.Vector3(3.5 * num('gap', 1.15), 0, 0), Math.PI)
for (let k = 0; k < 60; k++) person.update(1 / 60)
scene.add(person.object)

const camera = new THREE.PerspectiveCamera(num('fov', 30), window.innerWidth / window.innerHeight, 0.1, 400)
const a = THREE.MathUtils.degToRad(num('around', 0))
const dist = num('dist', 9)
const ty = num('ty', 0.8)
camera.position.set(num('cx', 0.4) + Math.sin(a) * dist, ty + num('up', 0.5), Math.cos(a) * dist)
camera.lookAt(num('cx', 0.4), ty, 0)
pipeline.resize(window.innerWidth, window.innerHeight, num('dpr', 1))
pipeline.setUniform('uHaze', 0)
pipeline.render(scene, camera)
document.title = `ready calls=${pipeline.renderer.info.render.calls} tris=${pipeline.renderer.info.render.triangles}`
