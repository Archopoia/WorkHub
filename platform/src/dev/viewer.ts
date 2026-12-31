import * as THREE from 'three'
import { SunLight } from 'three/addons/lights/SunLight.js'
import { Figure } from '@/engine/figure/Figure'
import { TRAVELLER } from '@/engine/figure/look'
import { InkPipeline } from '@/engine/render/InkPipeline'
import { ink, inkGlobals, sunDirection } from '@/engine/render/InkMaterial'

/**
 * A small photo studio for props. Query parameters aim the camera:
 * dist, around (degrees, 0 = in front, camera on +z), up (metres above ty), tx, ty, tz, fov, dpr, t (seconds of animation).
 */
export interface Studio {
  scene: THREE.Scene
  pipeline: InkPipeline
  camera: THREE.PerspectiveCamera
  query: URLSearchParams
  num(key: string, fallback: number): number
  /** Puts a person next to things, for scale. */
  person(x: number, z: number, facing?: number): Figure
  /** Runs animation callbacks for `t` seconds, draws one frame and marks the page ready. */
  shoot(update?: (dt: number, time: number) => void): void
}

export function studio(options: { floor?: string } = {}): Studio {
  const query = new URLSearchParams(location.search)
  const num = (k: string, d: number): number => Number(query.get(k) ?? d)
  const canvas = document.getElementById('c') as HTMLCanvasElement
  const pipeline = new InkPipeline(canvas, { preserveDrawingBuffer: true })
  const scene = new THREE.Scene()
  const sun = new SunLight(0xffffff, 1)
  sun.position.copy(sunDirection)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.camera.far = 200
  sun.shadow.bias = -0.0008
  sun.shadow.normalBias = 0.06
  scene.add(sun)
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2), ink({ color: options.floor ?? '#f3d3a2' }))
  floor.receiveShadow = true
  scene.add(floor)
  const camera = new THREE.PerspectiveCamera(num('fov', 36), window.innerWidth / window.innerHeight, 0.1, 1500)
  const figures: Figure[] = []
  return {
    scene,
    pipeline,
    camera,
    query,
    num,
    person(x, z, facing = 180) {
      const f = new Figure(TRAVELLER, figures.length + 1)
      f.place(new THREE.Vector3(x, 0, z), THREE.MathUtils.degToRad(facing))
      scene.add(f.object)
      figures.push(f)
      return f
    },
    shoot(update) {
      const seconds = num('t', 0.5)
      let time = 0
      for (let k = 0; k < Math.round(seconds * 60); k++) {
        time += 1 / 60
        update?.(1 / 60, time)
        for (const f of figures) f.update(1 / 60)
      }
      inkGlobals.uTime.value = time
      const a = THREE.MathUtils.degToRad(num('around', 25))
      const d = num('dist', 12)
      const target = new THREE.Vector3(num('tx', 0), num('ty', 1.5), num('tz', 0))
      camera.position.set(target.x + Math.sin(a) * d, target.y + num('up', 1.6), target.z + Math.cos(a) * d)
      camera.lookAt(target)
      pipeline.resize(window.innerWidth, window.innerHeight, num('dpr', 1))
      pipeline.render(scene, camera)
      const { calls, triangles } = pipeline.renderer.info.render
      document.title = `ready calls=${calls} tris=${triangles}`
    },
  }
}
