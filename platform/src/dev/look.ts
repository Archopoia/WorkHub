import * as THREE from 'three'
import { SunLight } from 'three/addons/lights/SunLight.js'
import { InkPipeline } from '@/engine/render/InkPipeline'
import { ink, sunDirection } from '@/engine/render/InkMaterial'
import { landNormalTexture, Terrain } from '@/engine/render/Terrain'
import { archGeometry, ribcageGeometry, rockGeometry, type RockStyle } from '@/engine/kit/rocks'
import { bakeRows, trackMask, type BakedLand, type LandPlan } from '@/world/heightfield'
import { createRng } from '@/core/rng'

const canvas = document.getElementById('c') as HTMLCanvasElement
const pipeline = new InkPipeline(canvas, { preserveDrawingBuffer: true })
const plan: LandPlan = {
  seed: 7,
  radius: 900,
  clearings: [{ x: 0, z: 0, radius: 46, falloff: 60 }],
  tracks: [0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
    const a = (k / 8) * Math.PI * 2
    return { width: 3.2, points: [[0, 0], [Math.sin(a + 0.1) * 180, -Math.cos(a + 0.1) * 180], [Math.sin(a - 0.08) * 420, -Math.cos(a - 0.08) * 420], [Math.sin(a) * 700, -Math.cos(a) * 700]] as [number, number][] }
  }),
}
const t0 = performance.now()
const size = 1024
const land: BakedLand = { size, cell: 2, origin: -((size - 1) * 2) / 2, heights: bakeRows(plan, size, 2, 0, size) }
const far: BakedLand = { size: 512, cell: 20, origin: -((512 - 1) * 20) / 2, heights: bakeRows(plan, 512, 20, 0, 512) }
const track = new Float32Array(size * size)
for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) track[j * size + i] = trackMask(plan, land.origin + i * 2, land.origin + j * 2)
const lifeSize = 512
const life = new Uint8Array(lifeSize * lifeSize * 4)
for (let j = 0; j < lifeSize; j++)
  for (let i = 0; i < lifeSize; i++) {
    const x = (i / lifeSize - 0.5) * 2048
    const z = (j / lifeSize - 0.5) * 2048
    const a = Math.atan2(x, -z)
    const r = Math.hypot(x, z)
    const want = 120 + 300 * Math.max(0, Math.cos(a - 0.6)) ** 6
    const v = Math.max(0, Math.min(1, (want - r) / 130))
    const k = (j * lifeSize + i) * 4
    life[k] = v * 255
    life[k + 1] = v * 255
    life[k + 2] = v * 160
  }
const lifeTex = new THREE.DataTexture(life, lifeSize, lifeSize)
lifeTex.minFilter = lifeTex.magFilter = THREE.LinearFilter
lifeTex.needsUpdate = true
const terrain = new Terrain({ land, far, normals: landNormalTexture(land, track), life: lifeTex, lifeExtent: 2048, regionTints: ['#e9e2f4', '#f7e8cf', '#e6e8e6', '#f2cdbd', '#f8dfc0', '#e3efdf', '#f6d3da', '#dfe6f7'] })
const scene = new THREE.Scene()
scene.add(terrain.mesh)
const sun = new SunLight(0xffffff, 1)
sun.position.copy(sunDirection)
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
sun.shadow.camera.far = 420
sun.shadow.bias = -0.0008
sun.shadow.normalBias = 0.12
scene.add(sun)

const rng = createRng(3)
const styles: RockStyle[] = ['mesa', 'needle', 'mushroom', 'mesa', 'fin', 'needle', 'boulder']
for (let i = 0; i < 46; i++) {
  const style = styles[i % styles.length] as RockStyle
  const a = rng.range(0, Math.PI * 2)
  const r = rng.range(90, 780)
  const x = Math.sin(a) * r
  const z = -Math.cos(a) * r
  if (trackMask(plan, x, z) > 0.05) continue
  const h = style === 'mesa' ? rng.range(26, 70) : style === 'needle' ? rng.range(30, 85) : style === 'mushroom' ? rng.range(14, 30) : style === 'fin' ? rng.range(20, 46) : rng.range(3, 7)
  const rad = style === 'mesa' ? rng.range(22, 46) : style === 'needle' ? rng.range(6, 12) : style === 'mushroom' ? rng.range(7, 13) : style === 'fin' ? rng.range(9, 15) : rng.range(2, 5)
  const m = new THREE.Mesh(rockGeometry({ seed: 100 + i, radius: rad, height: h, style }), ink({ color: ['#dd9a7c', '#c97f77', '#e8b48c', '#b97a86'][i % 4] as string, pattern: 'strata', scale: h / 12 }))
  m.position.set(x, terrain.heightAt(x, z), z)
  m.rotation.y = rng.range(0, 6)
  m.castShadow = m.receiveShadow = true
  scene.add(m)
}
const arch = new THREE.Mesh(archGeometry(5, 60, 34, 6), ink({ color: '#d98f74', pattern: 'strata', scale: 3 }))
arch.position.set(70, terrain.heightAt(70, -150), -150)
arch.rotation.y = 0.5
arch.castShadow = arch.receiveShadow = true
scene.add(arch)
const ribs = new THREE.Mesh(ribcageGeometry(46, 14, 9), ink({ color: '#f3e6cf', pattern: 'bone', scale: 1.2 }))
ribs.position.set(-70, terrain.heightAt(-70, -95) - 1, -95)
ribs.rotation.y = 0.9
ribs.castShadow = ribs.receiveShadow = true
scene.add(ribs)
// a small built scene
const tower = new THREE.Mesh(new THREE.CylinderGeometry(4, 5.4, 26, 24), ink({ color: '#f1dcb6', pattern: 'stone', scale: 1.1 }))
tower.position.set(14, terrain.heightAt(14, -34) + 13, -34)
const dome = new THREE.Mesh(new THREE.SphereGeometry(5.2, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), ink({ color: '#4f9fae', pattern: 'tile', scale: 0.8 }))
dome.position.set(14, tower.position.y + 13, -34)
const wall = new THREE.Mesh(new THREE.BoxGeometry(26, 6, 1.6), ink({ color: '#e9c79c', pattern: 'stone', scale: 1 }))
wall.position.set(-2, terrain.heightAt(-2, -36) + 2.4, -36)
const crate = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.6), ink({ color: '#c98a5a', pattern: 'plank', scale: 0.32 }))
crate.position.set(-3, terrain.heightAt(-3, -14) + 0.8, -14)
const body = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.5, 18, 1), ink({ color: '#c8453f', pattern: 'cloth', scale: 0.25, side: THREE.DoubleSide }))
body.position.set(0, terrain.heightAt(0, -10) + 0.75, -10)
const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), ink({ color: '#e8b28d' }))
head.position.set(0, body.position.y + 0.82, -10)
const hat = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.55, 18), ink({ color: '#2f5f7a' }))
hat.position.set(0, body.position.y + 1.18, -10)
for (const m of [tower, dome, wall, crate, body, head, hat]) {
  m.castShadow = m.receiveShadow = true
  scene.add(m)
}

const camera = new THREE.PerspectiveCamera(52, 1, 0.25, 5200)
const q = new URLSearchParams(location.search)
const num = (k: string, d: number): number => Number(q.get(k) ?? d)
const cx = num('x', 0)
const cz = num('z', 0)
const ty = terrain.heightAt(cx, cz) + num('h', 2.6)
camera.position.set(cx, ty, cz)
camera.rotation.order = 'YXZ'
camera.rotation.y = -THREE.MathUtils.degToRad(num('yaw', 0))
camera.rotation.x = THREE.MathUtils.degToRad(num('pitch', -3))
terrain.follow(cx, cz)
const w = window.innerWidth
const h = window.innerHeight
pipeline.resize(w, h, num('dpr', 1))
camera.aspect = w / h
camera.updateProjectionMatrix()
const t1 = performance.now()
pipeline.render(scene, camera)
pipeline.renderer.getContext().finish()
document.title = `ready build=${(t1 - t0).toFixed(0)} frame=${(performance.now() - t1).toFixed(0)} calls=${pipeline.renderer.info.render.calls} tris=${pipeline.renderer.info.render.triangles}`
