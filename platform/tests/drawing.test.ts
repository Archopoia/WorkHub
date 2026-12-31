import * as THREE from 'three'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRng } from '@/core/rng'
import type { Prop } from '@/engine/kit/prop'
import { Loop } from '@/engine/Loop'
import { instanced, tintedInk } from '@/engine/nature/instancing'
import { Scatter } from '@/engine/nature/Scatter'
import type { Solid } from '@/engine/player/Mover'
import { Bundle, Room } from '@/engine/render/Bundle'
import { carve, OFF, type Carving, type Shape } from '@/engine/render/carve'
import { shapeOf } from '@/engine/render/Carver'
import { simplest } from '@/engine/render/corners'
import { Governor, QUALITIES, type Pace } from '@/engine/render/Governor'
import { ink, PIECE, paintOf, type InkOptions, type Paint } from '@/engine/render/InkMaterial'
import { RangedMesh } from '@/engine/render/RangedMesh'
import { SunShadow } from '@/engine/render/SunShadow'
import { World } from '@/engine/World'
import { Scene, type StageServices } from '@/game/StageRunner'
import type { SceneContext } from '@/game/stage'
import { atmosphereOf, type Hour } from '@/world/atmosphere'
import type { BakedLand } from '@/world/heightfield'
import { BLOOM, DAMP, GRASS, LifeField } from '@/world/LifeField'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('the heartbeat', () => {
  it('draws nothing for a beat of the screen in which no time has gone by', async () => {
    let beat: (now: number) => void = () => undefined
    vi.stubGlobal('requestAnimationFrame', (fn: typeof beat) => {
      beat = fn
      return 1
    })
    vi.stubGlobal('cancelAnimationFrame', () => undefined)
    vi.spyOn(performance, 'now').mockReturnValue(1000)
    const loop = new Loop()
    const drawn: number[] = []
    loop.onFrame((dt) => drawn.push(dt))
    loop.start()
    for (const now of [1000, 990, 1010, 1010, 1030]) {
      beat(now)
      await new Promise((r) => setTimeout(r))
    }
    loop.stop()
    expect(drawn.map((dt) => Math.round(dt * 1000))).toEqual([20, 20])
  })
})

/** What a machine needs for one picture, in milliseconds, at a level and after so many seconds. */
type Cost = (level: number, seconds: number) => number

interface Run {
  governor: Governor
  /** Every change of level or pace, with the second it came in. */
  changes: { at: number; level: number; half: boolean }[]
  kept: Pace[]
  /** Share of the time spent on pictures that took longer than so many milliseconds. */
  late(ms: number): number
}

/** Plays a machine whose screen shows a finished picture at its next beat, and nothing in between. */
function machine(hertz: number | ((seconds: number) => number), cost: Cost, seconds: number, begin: Pace = { level: 0, half: false }, during?: (governor: Governor, seconds: number) => void): Run {
  const changes: Run['changes'] = []
  const kept: Pace[] = []
  const pictures: number[] = []
  let now = 0
  const governor = new Governor(
    QUALITIES.length,
    ({ level, half }) => changes.push({ at: now / 1000, level, half }),
    ({ level, half }) => kept.push({ level, half }),
  )
  governor.begin(begin)
  let last = 0
  let drawnAt = 0
  let work = 0
  while (now < seconds * 1000) {
    const beat = 1000 / (typeof hertz === 'number' ? hertz : hertz(now / 1000))
    now += Math.max(1, Math.ceil(work / beat - 1e-6)) * beat
    during?.(governor, now / 1000)
    work = 0
    if (governor.beat(now - last)) {
      pictures.push(now - drawnAt)
      drawnAt = now
      work = cost(governor.level, now / 1000)
    }
    last = now
  }
  return { governor, changes, kept, late: (ms) => pictures.reduce((sum, p) => sum + (p > ms ? p : 0), 0) / now }
}

const steps = (...ms: [number, number, number, number]): Cost => (level) => ms[level] as number

describe('the quality governor', () => {
  it('leaves a quick machine alone, whatever its screen', () => {
    for (const hertz of [48, 50, 60, 75, 90, 100, 120, 144, 165, 240]) {
      const run = machine(hertz, steps(5, 4, 3, 2), 120)
      expect([hertz, run.governor.level, run.governor.half]).toEqual([hertz, 0, false])
      expect(run.late(26)).toBeLessThan(0.01)
    }
  })

  it('shows a fast screen no more pictures than anybody can see', () => {
    expect(machine(120, steps(2, 2, 2, 2), 20).governor.pace).toBeCloseTo(1 / 60, 4)
    expect(1 / machine(240, steps(2, 2, 2, 2), 20).governor.pace).toBeLessThanOrEqual(80)
  })

  it('finds the best picture that keeps 60', () => {
    const run = machine(60, steps(24, 19, 13, 9), 300)
    expect(run.governor.level).toBe(2)
    expect(run.governor.half).toBe(false)
    expect(run.late(18.5)).toBeLessThan(0.06)
    expect(run.kept.at(-1)).toEqual({ level: 2, half: false })
  })

  it('comes back up after a heavy scene', () => {
    const run = machine(60, (level, t) => (steps(12, 10, 8, 6)(level, t) * (t > 20 && t < 40 ? 2.4 : 1)), 120)
    expect(run.changes.some((c) => c.level > 0)).toBe(true)
    expect(run.governor.level).toBe(0)
    expect(run.changes.filter((c) => c.at > 90)).toEqual([])
  })

  it('draws an even 30 when no level keeps 60, with the best picture that allows it', () => {
    const phone = machine(60, steps(60, 50, 40, 26), 300)
    expect([phone.governor.level, phone.governor.half]).toEqual([3, true])
    expect(phone.late(HALF)).toBeLessThan(0.12)
    const saver = machine(30, steps(8, 7, 6, 5), 300)
    expect([saver.governor.level, saver.governor.half]).toEqual([0, true])
  })

  it('is at 60 again some time after a battery saver has been switched off', () => {
    const run = machine((t) => (t < 60 ? 30 : 60), steps(8, 7, 6, 5), 300)
    expect([run.governor.level, run.governor.half]).toEqual([0, false])
  })

  it('gives a very slow machine the cheapest picture within a few of them', () => {
    const run = machine(60, steps(1800, 1300, 900, 600), 60)
    expect(run.governor.level).toBe(3)
    expect(run.changes.find((c) => c.level === 3)?.at).toBeLessThan(40)
  })

  it('does not take a tab that slept, or one long hitch, for a slow machine', () => {
    const run = machine(60, (level, t) => (Math.abs(t - 20) < 0.02 ? 900 : steps(8, 7, 6, 5)(level, t)), 60)
    expect(run.changes).toHaveLength(1)
  })

  it('changes nothing while something is being timed, and drops a trial before', () => {
    let release: (() => void) | null = null
    let heldAt = 0
    const cost: Cost = (level, t) => steps(12, 10, 8, 6)(level, t) * (t > 10 ? 2.6 : 1)
    const run = machine(60, cost, 60, { level: 1, half: false }, (governor, t) => {
      // The very moment a better picture is being tried.
      if (!release && governor.level === 0) {
        release = governor.steady()
        heldAt = t
        expect(governor.level).toBe(1)
      }
      if (t > 40) release?.()
    })
    expect(heldAt).toBeGreaterThan(5)
    expect(run.changes.filter((c) => c.at > heldAt && c.at < 40)).toEqual([])
    expect(run.changes.filter((c) => c.at > 40).length).toBeGreaterThan(0)
  })
})

/** Longest time between two pictures that is still an even 30, milliseconds. */
const HALF = 41.5

describe('room in a page', () => {
  it('takes the first gap that is long enough and joins what is given back', () => {
    const room = new Room(100)
    expect([room.take(30), room.take(30), room.take(30), room.take(30)]).toEqual([0, 30, 60, null])
    room.give(0, 30)
    room.give(60, 30)
    expect(room.take(40)).toBe(60)
    room.give(30, 30)
    expect(room.take(60)).toBe(0)
  })

  it('never hands out the same place twice and is empty again in the end', () => {
    const rng = createRng(5)
    const room = new Room(400)
    const held: { start: number; count: number }[] = []
    const taken = new Uint8Array(400)
    for (let i = 0; i < 4000; i++) {
      if (held.length > 0 && rng.chance(0.5)) {
        const [{ start, count }] = held.splice(rng.int(0, held.length - 1), 1) as [{ start: number; count: number }]
        room.give(start, count)
        taken.fill(0, start, start + count)
        continue
      }
      const count = rng.int(1, 40)
      const start = room.take(count)
      if (start === null) continue
      expect(taken.subarray(start, start + count).every((t) => t === 0)).toBe(true)
      taken.fill(1, start, start + count)
      held.push({ start, count })
    }
    for (const { start, count } of held) room.give(start, count)
    expect(room.empty).toBe(true)
  })
})

describe('a mesh drawn in stretches', () => {
  it('draws neighbours together and what lies far apart in one call all the same', () => {
    const mesh = new RangedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial())
    mesh.geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(3000), 1))
    const listed = (): number[][] => Array.from({ length: mesh._multiDrawCount }, (_, i) => [(mesh._multiDrawStarts[i] as number) / 4, mesh._multiDrawCounts[i] as number])
    mesh.begin()
    mesh.stretch(0, 30, 6)
    mesh.stretch(30, 30, 6)
    mesh.stretch(66, 30, 6)
    mesh.stretch(300, 30, 6)
    mesh.stretch(90, 30, 6)
    mesh.stretch(120, 0, 6)
    expect(listed()).toEqual([[0, 96], [300, 30], [90, 30]])
    mesh.begin()
    expect(listed()).toEqual([])
  })

  it('has room for as many stretches as it takes', () => {
    const mesh = new RangedMesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial())
    for (let i = 0; i < 1000; i++) mesh.stretch(i * 10, 3, 0)
    expect(mesh._multiDrawCount).toBe(1000)
    expect([mesh._multiDrawStarts[999], mesh._multiDrawCounts[999]]).toEqual([9990, 3])
  })
})

describe('the shadow of the sun', () => {
  const sunAt = (hour: Hour): THREE.Vector3 => new THREE.Vector3(...atmosphereOf(hour, null).sun).normalize()
  const SUN = sunAt('noon')
  const SUNS = [SUN, sunAt('dawn'), sunAt('dusk'), sunAt('night')]

  /** A shadow whose maps are there already, as they are from the second picture on. */
  function shade(every = 2): SunShadow {
    const shadow = new SunShadow()
    shadow.every = every
    shadow.map = new THREE.WebGLRenderTarget(shadow.mapSize.x * 2, shadow.mapSize.y)
    return shadow
  }

  function eye(x: number, y: number, z: number, yaw: number, pitch: number, fov = 50): THREE.PerspectiveCamera {
    const view = new THREE.PerspectiveCamera(fov, 16 / 9, 0.1, 6000)
    view.position.set(x, y, z)
    view.rotation.set(pitch, yaw, 0, 'YXZ')
    view.updateMatrixWorld()
    return view
  }

  /** How many maps are drawn for a picture. */
  function maps(shadow: SunShadow, view: THREE.PerspectiveCamera, time: number, sun = SUN): number {
    shadow.plan(sun, view, time)
    const count = shadow.getViewportCount()
    shadow.updateMatrices()
    return count
  }

  /** How much a map has to say about a point, as the shader reckons it. */
  function weight(shadow: SunShadow, map: 0 | 1, at: THREE.Vector3): number {
    const p = at.clone().applyMatrix4(shadow.getMatrix(map))
    const out = Math.max(Math.abs(p.x * 4 - 1 - map * 2), Math.abs(p.y * 2 - 1))
    return 1 - THREE.MathUtils.smoothstep(out, 0.86, 0.96)
  }

  it('is drawn anew for every picture near by, and further off now and then', () => {
    const view = eye(0, 3, 0, 0, -0.2)
    for (const [every, expected] of [[1, [2, 2, 2, 2]], [2, [2, 1, 2, 1]], [3, [2, 1, 1, 2]]] as const) {
      const shadow = shade(every)
      expect([0, 1, 2, 3].map((i) => maps(shadow, view, i / 60))).toEqual(expected)
    }
  })

  it('is drawn anew everywhere after a step, a turn, a cut, and when the sun has moved', () => {
    const shadow = shade(1000)
    const still = eye(0, 3, 0, 0, -0.2)
    maps(shadow, still, 0)
    const after = (view: THREE.PerspectiveCamera, time: number, sun = SUN): number[] => [maps(shadow, view, time, sun), maps(shadow, view, time, sun)]
    expect(maps(shadow, still, 0)).toBe(1)
    expect(after(eye(0, 3, -0.5, 0, -0.2), 0)).toEqual([1, 1])
    expect(after(eye(0, 3, -4, 0, -0.2), 0)).toEqual([2, 1])
    expect(after(eye(0, 3, -4, 0.6, -0.2), 0)).toEqual([2, 1])
    expect(after(eye(0, 3, -4, 0.6, -0.2), 3)).toEqual([2, 1])
    expect(after(eye(0, 3, -4, 0.6, -0.2), 3, SUN.clone().add(new THREE.Vector3(0, 0.01, 0)))).toEqual([2, 1])
    shadow.renew()
    expect(after(eye(0, 3, -4, 0.6, -0.2), 3, SUN.clone().add(new THREE.Vector3(0, 0.01, 0)))).toEqual([2, 1])
  })

  it('does not crawl along its edges while somebody walks and looks around', () => {
    const shadow = shade()
    const post = new THREE.Vector3(3.3, 1.2, -14.1)
    const seen = new Set<string>()
    for (let i = 0; i < 200; i++) {
      maps(shadow, eye(i * 0.037, 2.5, i * -0.011, i * 0.004, -0.2), i / 60)
      const p = post.clone().applyMatrix4(shadow.getMatrix(0))
      const [u, v] = [p.x * shadow.mapSize.x * 2, p.y * shadow.mapSize.y].map((t) => Math.round((t - Math.floor(t)) * 100) % 100) as [number, number]
      seen.add(`${u} ${v}`)
    }
    expect(seen.size).toBeLessThanOrEqual(4)
  })

  it('is sharp around whoever the camera follows', () => {
    for (let back = 2; back <= 14; back += 2) {
      for (let pitch = -0.9; pitch <= 0.1; pitch += 0.1) {
        const shadow = shade()
        const view = eye(0, Math.max(0.6, 1.1 - Math.tan(pitch) * back), 0, 0.7, pitch)
        maps(shadow, view, 0)
        const feet = new THREE.Vector3(-Math.sin(0.7) * back, 0, -Math.cos(0.7) * back)
        expect([back, pitch, weight(shadow, 0, feet)]).toEqual([back, pitch, 1])
      }
    }
  })

  it('leaves out nothing whose shadow can be seen, even while the far map is one picture old', () => {
    const rng = createRng(8)
    const missing: string[] = []
    let judged = 0
    for (let round = 0; round < 400; round++) {
      const shadow = shade()
      const sun = rng.pick(SUNS)
      const [x, y, z, yaw, pitch] = [rng.range(-90, 90), rng.range(0.8, 9), rng.range(-90, 90), rng.range(-3, 3), rng.range(-0.9, 0.15)]
      maps(shadow, eye(x, y, z, yaw, pitch), 0, sun)
      const view = eye(x + rng.range(-0.4, 0.4), y, z + rng.range(-0.4, 0.4), yaw + rng.range(-0.02, 0.02), pitch)
      if (maps(shadow, view, 1 / 60, sun) !== 1) continue
      for (let i = 0; i < 60; i++) {
        // A spot in the picture that lies on the ground or on something up to 8 metres high.
        const ray = new THREE.Vector3(rng.range(-1, 1), rng.range(-1, 1), 1).unproject(view).sub(view.position).normalize()
        const height = rng.chance(0.5) ? 0 : rng.range(0, 8)
        const far = (height - view.position.y) / ray.y
        if (!(far > 0.5 && far < 250)) continue
        const spot = view.position.clone().addScaledVector(ray, far)
        // Something round that stands between this spot and the sun.
        const radius = rng.range(0.3, 6)
        const center = spot.clone().addScaledVector(sun, rng.range(0, (60 - spot.y) / sun.y)).add(new THREE.Vector3().randomDirection().multiplyScalar(radius * 0.95 * rng.next()))
        const body = new THREE.Sphere(center, radius)
        const near = weight(shadow, 0, spot)
        judged++
        if (near > 0 && !shadow.getFrustum(0).intersectsSphere(body)) missing.push(`near map, ${far.toFixed(0)} m away, weight ${near.toFixed(2)}, sun ${sun.y.toFixed(2)}`)
        if (near < 1 && weight(shadow, 1, spot) > 0 && !shadow.getFrustum(1).intersectsSphere(body)) missing.push(`far map, ${far.toFixed(0)} m away, sun ${sun.y.toFixed(2)}`)
      }
    }
    expect(judged).toBeGreaterThan(3000)
    expect(missing).toEqual([])
  })
})

/** A triangle as the graphics card gets it: its three corners in the world with their colour, beginning with the first in the alphabet. */
type Triangle = string

function triangle(corners: readonly [THREE.Vector3, THREE.Color][]): Triangle {
  const names = corners.map(([p, c]) => `${p.toArray().map((v) => (Math.round(v * 100) / 100 + 0).toFixed(2)).join(' ')} #${c.getHexString(THREE.LinearSRGBColorSpace)}`)
  const first = names.indexOf([...names].sort()[0] as string)
  return [0, 1, 2].map((k) => names[(first + k) % 3]).join(' | ')
}

type Body = THREE.Mesh<THREE.BufferGeometry, THREE.Material>

/** Every triangle of some meshes, where they stand and in the colour they have. */
function trianglesOf(...meshes: readonly Body[]): Triangle[] {
  return meshes
    .flatMap((mesh) => {
      mesh.updateWorldMatrix(true, false)
      const { geometry, material, matrixWorld } = mesh
      const at = geometry.getAttribute('position')
      const dye = geometry.getAttribute('color')
      const color = (paintOf(material) as Paint).color
      const inside = matrixWorld.determinant() < 0
      const list = geometry.index ? Array.from(geometry.index.array) : Array.from({ length: at.count }, (_, i) => i)
      const corner = (k: number): [THREE.Vector3, THREE.Color] => {
        const i = list[k] as number
        const c = color.clone()
        if (dye) c.multiply(new THREE.Color(dye.getX(i), dye.getY(i), dye.getZ(i)))
        return [new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(matrixWorld), c]
      }
      return Array.from({ length: list.length / 3 }, (_, t) => triangle([corner(t * 3), corner(t * 3 + (inside ? 2 : 1)), corner(t * 3 + (inside ? 1 : 2))]))
    })
    .sort()
}

describe('the bundle', () => {
  const view = new THREE.PerspectiveCamera(60, 1, 0.1, 500)
  view.position.set(0, 12, 60)
  view.lookAt(0, 0, 0)
  view.updateMatrixWorld()

  function stage(): { scene: THREE.Scene; bundle: Bundle; picture(camera?: THREE.Camera): Triangle[]; calls(): number } {
    const scene = new THREE.Scene()
    const bundle = new Bundle()
    scene.add(bundle.group)
    const sheets = (): RangedMesh<THREE.ShaderMaterial>[] => bundle.group.children.filter((o): o is RangedMesh<THREE.ShaderMaterial> => o instanceof RangedMesh && o.visible && !o.castShadow)
    return {
      scene,
      bundle,
      calls: () => sheets().length,
      // Reads back what the bundle hands to the graphics card, the way the vertex shader does.
      picture(camera = view) {
        scene.updateMatrixWorld()
        bundle.gather(scene, camera, 1080)
        const found: Triangle[] = []
        for (const sheet of sheets()) {
          const { geometry, material } = sheet
          const rows = ((material.uniforms['tPieces'] as THREE.IUniform<THREE.DataTexture>).value.image as { data: Float32Array }).data
          const index = geometry.index as THREE.BufferAttribute
          const corner = (k: number): [THREE.Vector3, THREE.Color] => {
            const i = index.getX(k)
            const o = geometry.getAttribute('tag').getY(i) * PIECE.texels * 4
            const m = [0, 4, 8].map((row) => rows.subarray(o + row, o + row + 4)) as [Float32Array, Float32Array, Float32Array]
            const p = new THREE.Vector3().fromBufferAttribute(geometry.getAttribute('position'), i)
            const [x, y, z] = m.map(([a = 0, b = 0, c = 0, d = 0]) => a * p.x + b * p.y + c * p.z + d) as [number, number, number]
            const dye = geometry.getAttribute('color')
            return [new THREE.Vector3(x, y, z), new THREE.Color(dye.getX(i), dye.getY(i), dye.getZ(i))]
          }
          for (let d = 0; d < sheet._multiDrawCount; d++) {
            const from = (sheet._multiDrawStarts[d] as number) / 4
            for (let k = from; k < from + (sheet._multiDrawCounts[d] as number); k += 3) found.push(triangle([corner(k), corner(k + 1), corner(k + 2)]))
          }
        }
        bundle.release()
        return found.sort()
      },
    }
  }

  const thing = (geometry: THREE.BufferGeometry, options: InkOptions, x: number, y: number, z: number): Body => {
    const mesh = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(geometry, ink(options))
    mesh.position.set(x, y, z)
    mesh.rotation.set(x * 0.3, z * 0.2, 0.1)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }

  it('draws every triangle where its mesh would have drawn it, in few calls, whatever the colours', () => {
    const { scene, picture, calls } = stage()
    const things = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => thing(new THREE.BoxGeometry(1, 2, 1), { color: ['#d9a066', '#2f8f9d', '#ffffff', '#b3412f'][i % 4] as string, pattern: i % 2 ? 'stone' : 'plain' }, i * 3 - 10, i % 3, -i))
    const ball = thing(new THREE.SphereGeometry(1.5, 9, 6), { color: '#e8c547', pattern: 'plain' }, 0, 6, 0)
    ball.scale.set(-1.5, 1, 0.7)
    const parent = new THREE.Group()
    parent.position.set(2, 1, -3)
    parent.rotation.y = 0.8
    parent.add(ball)
    const large = thing(new THREE.PlaneGeometry(60, 60, 30, 30), { color: '#77aa55', pattern: 'plain', side: THREE.DoubleSide }, 0, -2, 0)
    scene.add(...things, parent, large)
    expect(picture()).toEqual(trianglesOf(...things, ball, large))
    expect(calls()).toBe(3)
    expect([...things, ball, large].every((mesh) => mesh.layers.mask === 1)).toBe(true)
  })

  it('follows whatever moves, hides, changes its paint or its shape', () => {
    const { scene, picture } = stage()
    const [a, b, c] = [-6, 0, 6].map((x) => thing(new THREE.CylinderGeometry(1, 1, 2, 7), { color: '#c96f4a', pattern: 'plank' }, x, 0, 0)) as [Body, Body, Body]
    scene.add(a, b, c)
    expect(picture()).toEqual(trianglesOf(a, b, c))
    a.position.y = 4
    b.visible = false
    expect(picture()).toEqual(trianglesOf(a, c))
    b.visible = true
    b.material = ink({ color: '#224488', pattern: 'stone' })
    expect(picture()).toEqual(trianglesOf(a, b, c))
    const at = c.geometry.getAttribute('position') as THREE.BufferAttribute
    at.setY(0, 5)
    at.needsUpdate = true
    expect(picture()).toEqual(trianglesOf(a, b, c))
    c.geometry = new THREE.BoxGeometry(1, 1, 1)
    expect(picture()).toEqual(trianglesOf(a, b, c))
    c.geometry.setDrawRange(6, 12)
    expect(picture()).toHaveLength(trianglesOf(a, b).length + 4)
    a.removeFromParent()
    c.removeFromParent()
    expect(picture()).toEqual(trianglesOf(b))
  })

  it('leaves out what is not in the picture, and those parts of something large', () => {
    const { scene, picture } = stage()
    const [seen, behind] = [thing(new THREE.BoxGeometry(1, 1, 1), { color: '#c96f4a' }, 0, 0, 0), thing(new THREE.BoxGeometry(1, 1, 1), { color: '#c96f4a' }, 0, 12, 80)]
    const ground = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(new THREE.PlaneGeometry(400, 400, 100, 100).rotateX(-Math.PI / 2), ink({ color: '#77aa55', side: THREE.DoubleSide }))
    scene.add(seen, behind)
    expect(picture()).toEqual(trianglesOf(seen))
    behind.removeFromParent()
    seen.removeFromParent()
    scene.add(ground)
    const drawn = new Set(picture())
    expect(drawn.size).toBeLessThan(trianglesOf(ground).length * 0.6)
    // Whatever part of it can be seen is there.
    const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse))
    const visible = trianglesOf(ground).filter((t) => t.split(' | ').some((corner) => frustum.containsPoint(new THREE.Vector3(...corner.split(' ').map(Number)))))
    expect(visible.length).toBeGreaterThan(2000)
    expect(visible.filter((t) => !drawn.has(t))).toEqual([])
  })

  it('takes scenery out of the scene for good and gives it back', () => {
    const { scene, bundle, picture } = stage()
    const wall = new THREE.Group()
    wall.position.set(3, 0, 0)
    const [base, cap] = [thing(new THREE.BoxGeometry(4, 1, 1), { color: '#d9a066', pattern: 'stone' }, 0, 0, 0), thing(new THREE.BoxGeometry(4, 0.2, 1), { color: '#b3412f' }, 0, 1, 0)]
    wall.add(base, cap)
    const odd = new THREE.Group()
    odd.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial()))
    scene.add(wall, odd)
    const undo = bundle.weld([wall, odd])
    expect([wall.parent, odd.parent]).toEqual([null, scene])
    expect(picture()).toEqual(trianglesOf(base, cap))
    undo()
    expect(picture()).toEqual([])
  })

  it('leaves a body to three.js whose many corners never rest, and nothing else', () => {
    const { scene, bundle } = stage()
    const flag = thing(new THREE.PlaneGeometry(4, 2, 40, 20), { color: '#b3412f', side: THREE.DoubleSide }, 0, 0, 0)
    const pennant = thing(new THREE.PlaneGeometry(1, 1, 4, 4), { color: '#b3412f', side: THREE.DoubleSide }, 2, 0, 0)
    scene.add(flag, pennant)
    flag.frustumCulled = false
    const own: string[] = []
    for (let i = 0; i < 60; i++) {
      for (const cloth of [flag, pennant]) (cloth.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true
      scene.updateMatrixWorld()
      bundle.gather(scene, view, 1080)
      // Between these two calls three.js draws whatever still is in its layer, and leaves out what it knows to be outside of the picture.
      own.push(`${flag.layers.mask} ${pennant.layers.mask} ${flag.frustumCulled}`)
      bundle.release()
    }
    expect(own[0]).toBe('0 0 false')
    expect(own.at(-1)).toBe('1 0 true')
    expect(flag.frustumCulled).toBe(false)
  })
})

/** Surface of a list of triangles, or of those that are wanted. */
function surface({ position }: Shape, list: Uint32Array, wanted: (t: number) => boolean = () => true): number {
  const corner = (i: number): THREE.Vector3 => new THREE.Vector3().fromArray(position, (list[i] as number) * 3)
  let sum = 0
  for (let t = 0; t < list.length; t += 3) if (wanted(t)) sum += new THREE.Triangle(corner(t), corner(t + 1), corner(t + 2)).getArea()
  return sum
}

/** Gives every corner of a geometry a colour. */
function dyed(geometry: THREE.BufferGeometry, colorAt: (p: THREE.Vector3) => string): THREE.BufferGeometry {
  const at = geometry.getAttribute('position')
  const color = new Float32Array(at.count * 3)
  for (let i = 0; i < at.count; i++) new THREE.Color(colorAt(new THREE.Vector3().fromBufferAttribute(at, i))).toArray(color, i * 3)
  return geometry.setAttribute('color', new THREE.BufferAttribute(color, 3))
}

describe('simpler shapes for what is far away', () => {
  const shaped = (geometry: THREE.BufferGeometry, scale = 1): Shape => shapeOf(geometry, geometry.hasAttribute('color'), scale) as Shape
  const every = ({ seen, shade }: Carving): Uint32Array[] => [...seen, ...shade]
  /** A tube that stands on the ground, one bone below its knee and one above. */
  const limb = (): THREE.BufferGeometry => {
    const geometry = new THREE.CylinderGeometry(0.06, 0.06, 1, 10, 20).translate(0, 0.5, 0)
    const at = geometry.getAttribute('position')
    const above = Array.from({ length: at.count }, (_, i) => THREE.MathUtils.clamp((at.getY(i) - 0.45) / 0.1, 0, 1))
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from(above.flatMap(() => [0, 1, 0, 0])), 4))
    return geometry.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from(above.flatMap((a) => [1 - a, a, 0, 0])), 4))
  }

  it('lie where the thing lies, in fewer and fewer triangles', async () => {
    const ball = shaped(new THREE.SphereGeometry(1, 60, 40))
    const { whole, seen, shade } = await carve(ball)
    expect(whole).toHaveLength(ball.index.length)
    expect(surface(ball, whole)).toBeCloseTo(surface(ball, ball.index), 4)
    for (const [lists, offs] of [[seen, OFF.seen], [shade, OFF.shade]] as const) {
      let before = ball.index.length
      lists.forEach((list, i) => {
        expect(list.length).toBeLessThan(before * 0.7)
        before = list.length
        for (let t = 0; t < list.length; t += 3) {
          const middle = new THREE.Vector3()
          for (let k = 0; k < 3; k++) middle.add(new THREE.Vector3().fromArray(ball.position, (list[t + k] as number) * 3))
          expect(1 - middle.length() / 3).toBeLessThan((offs[i] as number) * 2)
        }
      })
    }
  })

  it('may be off by so many metres, however large the thing is drawn', async () => {
    const [small, large] = await Promise.all([1, 10].map((scale) => carve(shaped(new THREE.SphereGeometry(1, 60, 40), scale)))) as [Carving, Carving]
    expect(small.seen[0]?.length).toBeLessThan((large.seen[0]?.length ?? 0) / 3)
  })

  it('keep the borders between colours', async () => {
    const wavy = shaped(dyed(new THREE.PlaneGeometry(4, 4, 40, 40).toNonIndexed(), () => '#d9a066'))
    // Triangle by triangle, so that no triangle has two colours.
    const red = (t: number): boolean => {
      const [x, y] = [0, 1].map((k) => [0, 1, 2].reduce((sum, c) => sum + (wavy.position[(t + c) * 3 + k] as number), 0) / 3) as [number, number]
      return x > Math.round(Math.sin(y * 2) * 6) / 10
    }
    for (let t = 0; t < wavy.part.length; t += 3) if (red(t)) for (let c = 0; c < 3; c++) wavy.color.set([200, 20, 20, 255], (t + c) * 4)
    const isRed = (list: Uint32Array) => (t: number): boolean => wavy.color[(list[t] as number) * 4 + 1] === 20
    const { seen } = await carve(wavy)
    for (const [i, list] of seen.entries()) {
      expect(list.length).toBeLessThan(wavy.index.length / 4)
      for (let t = 0; t < list.length; t++) expect(isRed(list)(t)).toBe(isRed(list)(t - (t % 3)))
      expect(Math.abs(surface(wavy, list, isRed(list)) - surface(wavy, wavy.index, isRed(wavy.index)))).toBeLessThan((OFF.seen[i] as number) * 3)
    }
  })

  it('let no pole, rope or stake get thin or melt away', async () => {
    const pole = shaped(new THREE.CylinderGeometry(0.05, 0.05, 4, 9, 14, true))
    for (const list of every(await carve(pole))) {
      expect(list.length).toBeLessThan(pole.index.length / 2)
      expect(surface(pole, list)).toBeGreaterThan(surface(pole, pole.index) * 0.9)
    }
  })

  it('know both sides of a leaf for the eye, and one of them for the light', async () => {
    const top = new THREE.PlaneGeometry(1.2, 0.5, 12, 6)
    const at = top.getAttribute('position')
    for (let i = 0; i < at.count; i++) at.setZ(i, 0.15 * at.getX(i) ** 2)
    top.computeVertexNormals()
    const count = at.count
    const leaf = new THREE.BufferGeometry()
    leaf.setAttribute('position', new THREE.BufferAttribute(Float32Array.from([...at.array, ...at.array]), 3))
    leaf.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from([...top.getAttribute('normal').array, ...Array.from(top.getAttribute('normal').array, (n) => -n)]), 3))
    const index = Array.from((top.index as THREE.BufferAttribute).array)
    leaf.setIndex([...index, ...index.map((_, k) => (index[k - (k % 3) + (2 - (k % 3))] as number) + count)])
    const shape = shaped(leaf)
    const { seen, shade } = await carve(shape)
    const side = surface(shape, shape.index) / 2
    for (const list of seen) {
      const under = (t: number): boolean => (list[t] as number) >= count
      expect(list.length).toBeLessThan(shape.index.length / 3)
      expect(surface(shape, list, under)).toBeGreaterThan(side * 0.9)
      expect(surface(shape, list, (t) => !under(t))).toBeGreaterThan(side * 0.9)
    }
    for (const list of shade) {
      expect(list.length).toBeLessThan(shape.index.length / 6)
      expect(surface(shape, list)).toBeGreaterThan(side * 0.65)
      expect(surface(shape, list)).toBeLessThan(side * 1.05)
    }
  })

  it('bend where the thing bends', async () => {
    const arm = shaped(limb())
    for (const list of every(await carve(arm))) {
      expect(list.length).toBeLessThan(arm.index.length * 0.6)
      for (let t = 0; t < list.length; t += 3) {
        const heights = [0, 1, 2].map((k) => arm.position[(list[t + k] as number) * 3 + 1] as number)
        expect(Math.min(...heights) < 0.3 && Math.max(...heights) > 0.7).toBe(false)
      }
    }
  })

  /** A scene whose shapes are carved here and not in a worker. `picture` shows it to `view` and calls `during` when three.js would draw it. */
  function stage(): { scene: THREE.Scene; bundle: Bundle; picture(during?: () => void): Promise<void> } {
    const scene = new THREE.Scene()
    const bundle = new Bundle({ order: (shape, done) => void carve(shape).then(done), idle: true, dispose: () => undefined })
    scene.add(bundle.group)
    const view = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 6000)
    return {
      scene,
      bundle,
      async picture(during) {
        scene.updateMatrixWorld()
        bundle.gather(scene, view, 1080)
        during?.()
        bundle.release()
        await new Promise((r) => setTimeout(r))
      },
    }
  }

  /** Triangles that meshes of the bundle draw: what the viewer sees, or what throws shadows. */
  const drawn = (bundle: Bundle, shade = false): number => {
    let corners = 0
    for (const mesh of bundle.group.children) if (mesh instanceof RangedMesh && mesh.castShadow === shade && mesh.visible) for (let d = 0; d < mesh._multiDrawCount; d++) corners += mesh._multiDrawCounts[d] as number
    return corners / 3
  }

  it('stand in for what is far away, never for what is near or has changed', async () => {
    const { scene, bundle, picture } = stage()
    const vase = new THREE.Mesh(new THREE.SphereGeometry(1, 60, 40), ink({ color: '#c96f4a' }))
    const triangles = (vase.geometry.index as THREE.BufferAttribute).count / 3
    vase.castShadow = true
    scene.add(vase)
    const seen: number[] = []
    for (const far of [5, 5, 5, 60, 200, 600, 5]) {
      vase.position.z = -far
      await picture(() => seen.push(drawn(bundle)))
    }
    expect(seen.slice(0, 3)).toEqual([triangles, triangles, triangles])
    expect(seen.at(-1)).toBe(triangles)
    for (const i of [3, 4, 5]) expect(seen[i]).toBeLessThan((seen[i - 1] as number) * 0.7)
    // A map of the sun shows nothing finer than its texels, however near the viewer is.
    const shadow = new SunShadow()
    const eye = new THREE.PerspectiveCamera(55, 16 / 9, 0.1, 6000)
    eye.updateMatrixWorld()
    shadow.plan(new THREE.Vector3(0.3, 1, 0.2), eye, 0)
    const caster = bundle.group.children.find((o) => o.castShadow) as THREE.Mesh
    const cast = (): number => {
      caster.onBeforeShadow(...([null, null, null, shadow.getCamera(0)] as unknown as Parameters<typeof caster.onBeforeShadow>))
      return drawn(bundle, true)
    }
    await picture(() => expect(cast()).toBeLessThan(triangles * 0.5))
    const at = vase.geometry.getAttribute('position') as THREE.BufferAttribute
    at.setX(400, 1.4)
    at.needsUpdate = true
    await picture(() => expect(cast()).toBe(triangles))
    vase.position.z = -60
    await picture(() => expect(drawn(bundle)).toBe(triangles))
  })

  it('stand in for people and plants for the time of a picture, and leave out who is too small to be seen', async () => {
    const { scene, bundle, picture } = stage()
    const geometry = limb()
    const person = new THREE.SkinnedMesh(geometry, ink({ color: '#224488' }))
    const bones = [new THREE.Bone(), new THREE.Bone()]
    person.add(...bones)
    person.bind(new THREE.Skeleton(bones))
    person.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.5, 0), 0.6)
    const herb = new THREE.SphereGeometry(0.4, 24, 16)
    const herbs = new THREE.InstancedMesh(herb, ink({ color: '#77aa55', sway: 0.2 }), 12)
    for (let i = 0; i < 12; i++) herbs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(Math.cos(i) * 6, 0, Math.sin(i) * 6))
    herbs.frustumCulled = false
    scene.add(person, herbs)
    const own = [geometry.index?.count, herb.index?.count] as [number, number]
    const seen: (number | null)[][] = []
    for (const far of [8, 8, 8, 70, 1200]) {
      person.position.z = herbs.position.z = -far
      await picture(() => {
        seen.push([person, herbs].map((mesh) => (mesh.layers.mask === 0 ? null : (mesh.geometry.index?.count ?? 0))))
        expect(herbs.frustumCulled).toBe(herbs.layers.mask === 1)
        // Every copy lies within the bounds that three.js asks for.
        expect(herbs.boundingSphere?.radius).toBeGreaterThan(6.4)
        expect(herbs.boundingSphere?.radius).toBeLessThan(7)
        bundle.shade(0.1)
        if (seen.length > 3) expect(herbs.geometry.index?.count).toBeLessThan(own[1] / 3)
      })
      expect([person.geometry, herbs.geometry, person.layers.mask, herbs.layers.mask, herbs.frustumCulled]).toEqual([geometry, herb, 1, 1, false])
    }
    expect(seen.slice(0, 3)).toEqual([own, own, own])
    expect(seen[3]?.[0]).toBeLessThan(own[0] * 0.6)
    expect(seen[3]?.[1]).toBeLessThan(own[1] * 0.7)
    expect(seen[4]).toEqual([null, null])
    // Whose corners are rewritten is drawn as it is.
    ;(herb.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true
    herbs.position.z = -70
    await picture(() => expect(herbs.geometry).toBe(herb))
  })

  it('are chosen by what is allowed, and not given up at once', () => {
    const versions = [{ off: 0.02 }, { off: 0.06 }, { off: 0.2 }] as const
    expect([0.01, 0.02, 0.059, 0.07, 5].map((off) => simplest(versions, off, null)?.off)).toEqual([undefined, 0.02, 0.02, 0.06, 0.2])
    expect([0.02, 0.018, 0.016].map((off) => simplest(versions, off, versions[0])?.off)).toEqual([0.02, 0.02, undefined])
  })
})

/** A small land of soft dunes with a track across it, there at once. */
function smallWorld(): World {
  const bake = (size: number, cell: number): BakedLand => {
    const origin = (-(size - 1) * cell) / 2
    const heights = Float32Array.from({ length: size * size }, (_, i) => 3 * Math.sin((origin + (i % size) * cell) / 23) * Math.cos((origin + Math.floor(i / size) * cell) / 31))
    return { size, cell, origin, heights }
  }
  const land = bake(256, 2)
  return new World({ plan: { seed: 1, radius: 240, clearings: [], tracks: [] }, land, far: bake(64, 26), track: new Float32Array(256 * 256) }, ['#d9a066'])
}

describe('the ground', () => {
  it('is as high as it was, however finely it is drawn', () => {
    const { terrain } = smallWorld()
    const heights = (): number[] => Array.from({ length: 50 }, (_, i) => terrain.heightAt(i * 3.7 - 90, i * -2.3 + 40))
    terrain.follow(10, 20)
    const before = heights()
    const fine = terrain.mesh.geometry
    terrain.refine(64)
    expect(terrain.mesh.geometry).not.toBe(fine)
    expect(heights()).toEqual(before)
    terrain.refine(96)
    expect(terrain.mesh.geometry).toBe(fine)
  })

  it('lies where one walks, also right after it is drawn more finely or coarsely', () => {
    const { terrain } = smallWorld()
    for (const density of [96, 64, 96]) {
      terrain.refine(density)
      terrain.follow(31.3, -12.8)
      const at = terrain.mesh.geometry.getAttribute('position')
      let near = 0
      for (let i = 0; i < at.count; i++) {
        const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)]
        if (Math.hypot(x - 31.3, z + 12.8) > 30) continue
        near++
        expect(Math.abs(terrain.heightAt(x, z) - y)).toBeLessThan(0.05)
      }
      expect(near).toBeGreaterThan(600)
    }
  })

  it('moves along ring by ring with whoever walks or rides, and all at once with whoever is set down elsewhere', () => {
    const { terrain } = smallWorld()
    const at = terrain.mesh.geometry.getAttribute('position') as THREE.BufferAttribute
    const moved = (x: number): number => {
      at.clearUpdateRanges()
      terrain.follow(x, 0)
      return at.updateRanges.length
    }
    const all = moved(0)
    expect(all).toBeGreaterThan(4)
    const steps = Array.from({ length: 400 }, (_, i) => moved((i + 1) * 0.45))
    expect(Math.max(...steps)).toBeLessThanOrEqual(2)
    expect(steps.reduce((a, b) => a + b)).toBeGreaterThan(40)
    expect(moved(-4000)).toBe(all)
  })
})

describe('what grows around the viewer', () => {
  interface Count {
    trunks: string[]
    trees: number
    shrubs: number
  }

  /** Shrubs without a trunk and trees with one, on every site of the land. */
  function garden(world: World): { plants: Scatter; shrubs: THREE.InstancedMesh; trees: THREE.InstancedMesh } {
    const [shrubs, trees] = ['shrubs', 'trees'].map((name) => instanced(new THREE.BoxGeometry(1, 1, 1), tintedInk({}), 4000, name)) as [THREE.InstancedMesh, THREE.InstancedMesh]
    const plants = new Scatter(world, {
      seed: 3,
      cell: 10,
      sites: 6,
      reach: 80,
      steep: 9,
      track: 0.5,
      gather: 0.4,
      hug: false,
      avoid: () => false,
      stocks: [{ mesh: shrubs, shade: 0 }, { mesh: trees, shade: 0 }],
      rule: (stand, roll) => {
        const tree = roll(9) < 0.3
        stand.near = tree ? 1 : 0
        stand.trunk = tree ? 0.4 : 0
        stand.reach = tree ? 80 : 60
        stand.room = 0.5
        stand.wide = stand.tall = 1
        stand.low = -1
        stand.high = 9
      },
    })
    return { plants, shrubs, trees }
  }

  const trunksNear = (world: World, x: number, z: number, radius: number): string[] => {
    const found = new Set<Solid>()
    for (let dx = -radius; dx <= radius; dx += 6) for (let dz = -radius; dz <= radius; dz += 6) world.solids.near(x + dx, z + dz, (s) => found.add(s))
    return [...found].filter((s) => Math.hypot(s.x - x, s.z - z) < radius).map((s) => `${s.x.toFixed(2)} ${s.z.toFixed(2)}`).sort()
  }

  /** A clock that goes on by so many milliseconds each time somebody looks at it. */
  const clock = (step: number): void => {
    let now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => (now += step))
  }

  it('stands in the way at the same places whether one comes on foot, riding or at once, on a fast machine or on a slow one', () => {
    const expected = (() => {
      const world = smallWorld()
      garden(world).plants.update(100, 30, 1 / 60)
      return trunksNear(world, 100, 30, 34)
    })()
    expect(expected.length).toBeGreaterThan(30)
    for (const [step, speed, hertz, plenty] of [[0, 27, 60, 1], [5, 27, 60, 0.45], [5, 27, 15, 1], [0.3, 3.4, 60, 0.45]] as const) {
      clock(step)
      const world = smallWorld()
      world.plenty = plenty
      const { plants } = garden(world)
      const from = 100 - speed * 6
      plants.update(from, 30, 1 / hertz)
      for (let i = 1; i <= 6 * hertz; i++) plants.update(from + (i * speed) / hertz, 30, 1 / hertz)
      expect(trunksNear(world, 100, 30, 34)).toEqual(expected)
      vi.restoreAllMocks()
    }
  })

  it('settles new ground in small bites while one travels, the nearest first', () => {
    const settledIn = (step: number): number[] => {
      const world = smallWorld()
      const heights = vi.spyOn(world, 'heightAt')
      const { plants } = garden(world)
      plants.update(-100, 0, 1 / 60)
      heights.mockClear()
      clock(step)
      const cells: number[] = []
      for (let i = 1; i <= 240; i++) {
        plants.update(-100 + i * 0.45, 0, 1 / 60)
        // Five looks at the ground for each of the six sites of a cell, however many of them hold something.
        cells.push(Math.ceil(heights.mock.calls.length / 30))
        heights.mockClear()
      }
      vi.restoreAllMocks()
      return cells
    }
    const [quick, slow] = [settledIn(0), settledIn(0.25)]
    expect(Math.max(...quick)).toBeGreaterThan(12)
    expect(Math.max(...slow)).toBeLessThanOrEqual(5)
    expect(slow.reduce((a, b) => a + b)).toBeGreaterThan(quick.reduce((a, b) => a + b) * 0.9)
  })

  it('thins out what is only to be looked at on slower machines, never what stands in the way', () => {
    const [full, thin] = [1, 0.45].map((plenty) => {
      const world = smallWorld()
      world.plenty = plenty
      const { plants, shrubs, trees } = garden(world)
      plants.update(0, 0, 1 / 60)
      return { trunks: trunksNear(world, 0, 0, 60), trees: trees.count, shrubs: shrubs.count }
    }) as [Count, Count]
    expect(thin.trunks).toEqual(full.trunks)
    expect(thin.trees).toBe(full.trees)
    expect(thin.shrubs / full.shrubs).toBeCloseTo(0.45, 1)
  })
})

describe('the life of the land', () => {
  const GREEN = { [GRASS]: 1, [DAMP]: 0.8, [BLOOM]: 0.6 }

  it('spreads outwards from a spring like a slow wave', () => {
    const life = new LifeField()
    life.bloomAt(0, 0, 90, 80, GREEN)
    const ring = (radius: number): number => {
      let sum = 0
      for (let i = 0; i < 24; i++) sum += life.at(radius * Math.cos((i / 24) * Math.PI * 2), radius * Math.sin((i / 24) * Math.PI * 2))
      return sum / 24
    }
    const profile = (): number[] => [5, 30, 55, 80].map(ring)
    expect(profile()).toEqual([0, 0, 0, 0])
    life.advance(3)
    const early = profile()
    expect(early[0]).toBeGreaterThan(0.5)
    expect(early[3]).toBe(0)
    for (let seconds = 3; seconds < 30; seconds += 3) {
      const now = profile() as [number, number, number, number]
      expect(now[0] >= now[1] && now[1] >= now[2] && now[2] >= now[3]).toBe(true)
      life.advance(3)
    }
    expect(profile().every((level) => level > 0.97)).toBe(true)
  })

  it('comes out the same in one long step, in many short ones, and at once', () => {
    const grown = (advance: (life: LifeField) => void): Uint8Array => {
      const life = new LifeField()
      life.bloomAt(-120, 40, 60, 50, GREEN)
      life.bloomAlong([[-300, 0], [0, 60], [260, -40]], 9, 14, GREEN)
      advance(life)
      return life.now
    }
    const apart = (a: Uint8Array, b: Uint8Array): number => a.reduce((most, v, i) => Math.max(most, Math.abs(v - (b[i] as number))), 0)
    const steps = (seconds: number, dt: number) => (life: LifeField) => {
      for (let i = 0; i < Math.round(seconds / dt); i++) life.advance(dt)
    }
    expect(apart(grown(steps(6, 0.1)), grown(steps(6, 6)))).toBeLessThanOrEqual(1)
    expect(apart(grown(steps(6, 0.1)), grown(() => {}))).toBeGreaterThan(200)
    expect(apart(grown(steps(120, 0.5)), grown((life) => life.settle()))).toBe(0)
  })

  it('hands out exactly the rows that have changed', () => {
    const life = new LifeField()
    const copy = new Uint8Array(life.now.length)
    let [sent, most] = [0, 0]
    const send = (): void => {
      let now = 0
      life.takeChanges((start, count) => {
        copy.set(life.now.subarray(start, start + count), start)
        now += count
      })
      sent += now
      most = Math.max(most, now)
    }
    life.bloomAt(200, -300, 60, 50, GREEN)
    for (let i = 0; i < 300; i++) {
      if (i === 40) life.bloomAlong([[-900, 900], [-700, 700]], 9, 14, GREEN)
      life.advance(0.1)
      send()
      if (i % 20 === 0) expect(copy).toEqual(life.now)
    }
    expect(copy).toEqual(life.now)
    // Never more than a small share of the whole field at once, and nothing once everything has grown.
    expect(most).toBeLessThan(life.now.length * 0.04)
    const before = sent
    life.advance(10)
    send()
    expect(sent).toBe(before)
  })

  it('never takes back what is green already', () => {
    const life = new LifeField()
    life.bloomAt(0, 0, 60, 40, GREEN)
    life.settle()
    const level = life.at(20, 0)
    life.bloomAt(30, 0, 60, 40, { [GRASS]: 0.3 })
    for (let i = 0; i < 100; i++) {
      life.advance(0.1)
      expect(life.at(20, 0)).toBeGreaterThanOrEqual(level)
    }
  })
})

describe('scenery that is set', () => {
  const block = (): Prop => {
    const object = new THREE.Group()
    object.name = 'block'
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1), ink({ color: '#d9a066', pattern: 'stone' }))
    mesh.position.y = 0.5
    object.add(mesh)
    return { object, solids: [{ x: 0, z: 0, half: [1, 0.5], top: 1 }] }
  }

  const scene = (world: World, build: (ctx: SceneContext) => void): Scene =>
    new Scene({ world, recorder: { event: () => {} }, storyHost: { rig: { release: () => {} } } } as unknown as StageServices, 'test', { x: 20, z: -10, yaw: 0.6 }, build)

  const solids = (world: World): Solid[] => {
    const found: Solid[] = []
    world.solids.near(20, -10, (s) => found.push(s))
    return found
  }

  it('blocks the way like everything else, and is drawn without being in the scene', () => {
    const [set, put] = [smallWorld(), smallWorld()]
    const [a, b] = [block(), block()]
    const place = scene(set, (ctx) => ctx.set(a, 1, 2, 0.3, 0.25))
    scene(put, (ctx) => ctx.put(b, 1, 2, 0.3, 0.25))
    expect(solids(set)).toEqual(solids(put))
    expect(solids(set)).toHaveLength(1)
    expect([a.object.parent, b.object.parent]).toEqual([null, put.scene])
    put.scene.updateMatrixWorld()
    expect(a.object.matrixWorld.elements).toEqual(b.object.matrixWorld.elements)
    place.dispose()
    expect(solids(set)).toEqual([])
  })

  it('refuses what moves by itself', () => {
    expect(() => scene(smallWorld(), (ctx) => ctx.set({ ...block(), update: () => {} }, 0, 0))).toThrow(/put/)
  })

  it('gives away whoever moves or hides something all the same', () => {
    const [still, moved, hidden] = [block(), block(), block()]
    moved.object.name = 'moved'
    hidden.object.name = 'hidden'
    const place = scene(smallWorld(), (ctx) => {
      for (const prop of [still, moved, hidden]) ctx.set(prop, 0, 0)
    })
    expect(place.strays()).toEqual([])
    moved.object.position.x += 0.01
    hidden.object.visible = false
    expect(place.strays()).toEqual(['moved', 'hidden'])
  })
})
