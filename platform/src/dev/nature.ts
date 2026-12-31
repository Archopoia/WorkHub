import * as THREE from 'three'
import { studio } from '@/dev/viewer'
import { Figure } from '@/engine/figure/Figure'
import { TRAVELLER } from '@/engine/figure/look'
import { PAINT } from '@/engine/kit/paint'
import * as flora from '@/engine/nature/flora'
import { formations, type FormationName } from '@/engine/nature/formations'
import { tintedInk } from '@/engine/nature/instancing'
import { bones, cobble, cobbles, cog, Litter, shards } from '@/engine/nature/Litter'
import { landmarkShape, regionLandmark } from '@/engine/nature/landmarks'
import { Butterflies } from '@/engine/nature/Butterflies'
import { Dust } from '@/engine/nature/Dust'
import { Flock } from '@/engine/nature/Flock'
import { Lizards } from '@/engine/nature/Lizards'
import { PackBeast } from '@/engine/nature/PackBeast'
import { REGION_NATURE, regionDirection } from '@/engine/nature/regions'
import { Rocks } from '@/engine/nature/Rocks'
import { SandWall } from '@/engine/nature/SandWall'
import { Shoal } from '@/engine/nature/Shoal'
import { SkyGiant } from '@/engine/nature/SkyGiant'
import type { Habitat } from '@/engine/nature/Troupe'
import { Vegetation } from '@/engine/nature/Vegetation'
import { SolidIndex } from '@/engine/player/Mover'
import { ink, inkGlobals } from '@/engine/render/InkMaterial'
import { InkPipeline } from '@/engine/render/InkPipeline'
import { paint } from '@/engine/render/palette'
import { World } from '@/engine/World'
import { atmosphereOf, REGION_TINTS } from '@/world/atmosphere'
import { bakeWorld } from '@/world/bake'
import type { LandPlan } from '@/world/heightfield'
import { BLOOM, DAMP, GRASS, LifeField } from '@/world/LifeField'

/**
 * Everything of src/engine/nature on one page: ?show=species | rocks | landmark | litter | beasts | dust
 * on a studio floor, ?show=meadow | ring | storm in a baked desert. The options stand above each block.
 */
const q = new URLSearchParams(location.search)
const show = q.get('show') ?? 'species'
const num = (key: string, fallback: number): number => Number(q.get(key) ?? fallback)

const SHEET: Array<[string, () => THREE.BufferGeometry, string]> = [
  ['palm', flora.palm, PAINT.leaf],
  ['umbrellaTree', flora.umbrellaTree, PAINT.jade],
  ['bottleTree', flora.bottleTree, PAINT.moss],
  ['deadTree', flora.deadTree, '#ffffff'],
  ['columnSucculent', flora.columnSucculent, '#ffffff'],
  ['reeds', flora.reeds, PAINT.leaf],
  ['waterPlant', flora.waterPlant, PAINT.leaf],
  ['bigLeafShrub', flora.bigLeafShrub, PAINT.jade],
  ['vineMound', flora.vineMound, '#ffffff'],
  ['agave', flora.agave, '#ffffff'],
  ['thornBush', flora.thornBush, '#ffffff'],
  ['grass', flora.grass, PAINT.leaf],
  ['discFlower', flora.discFlower, PAINT.coral],
  ['globeFlower', flora.globeFlower, PAINT.lavender],
  ['dryTuft', flora.dryTuft, '#ffffff'],
  ['palmFar', flora.palmFar, PAINT.leaf],
  ['umbrellaTreeFar', flora.umbrellaTreeFar, PAINT.jade],
  ['bottleTreeFar', flora.bottleTreeFar, PAINT.moss],
  ['grassFar', flora.grassFar, PAINT.leaf],
  ['cobble', cobble, PAINT.clay],
  ['cobbles', cobbles, PAINT.lavender],
  ['bones', bones, '#ffffff'],
  ['shards', shards, '#ffffff'],
  ['cog', cog, '#ffffff'],
]

if (show === 'species') {
  const st = studio({ floor: q.has('green') ? PAINT.leaf : '#f3d3a2' })
  const only = q.get('only')?.split(',')
  const list = only ? only.map((n) => SHEET.find(([k]) => k === n) as (typeof SHEET)[number]) : SHEET
  const gap = st.num('gap', 6)
  const lines: string[] = []
  // The row always faces the camera, whatever side it is seen from.
  const facing = THREE.MathUtils.degToRad(st.num('around', 25))
  list.forEach(([name, make, tint], i) => {
    const g = make()
    const mesh = new THREE.InstancedMesh(g, tintedInk({ vertexColors: true, sway: 0.01, glow: st.num('flat', 0.4) }), 1)
    const at = (i - (list.length - 1) / 2) * gap
    mesh.setMatrixAt(0, new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(st.num('turn', 0))).setPosition(Math.cos(facing) * at, 0, -Math.sin(facing) * at))
    mesh.setColorAt(0, paint(q.get('tint') ? `#${q.get('tint')}` : tint))
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    st.scene.add(mesh)
    lines.push(`${name}:${(g.getIndex()?.count ?? 0) / 3}`)
  })
  if (!q.has('alone')) st.person(Math.cos(facing) * (-list.length / 2) * gap + Math.sin(facing) * 1.2, -Math.sin(facing) * (-list.length / 2) * gap + Math.cos(facing) * 1.2)
  st.shoot()
  document.title += ` ${lines.join(' ')}`
}

// ?show=rocks [&only=mesa,arch] [&k=region tint]
if (show === 'rocks') {
  const st = studio()
  const all = formations(1)
  const names = (q.get('only')?.split(',') ?? Object.keys(all)) as FormationName[]
  const tint = paint((REGION_NATURE[num('k', 2)] as (typeof REGION_NATURE)[number]).rock[0])
  const facing = THREE.MathUtils.degToRad(num('around', 25))
  let at = -names.reduce((sum, n) => sum + all[n].reach * 2, 0) / 2
  const lines: string[] = []
  for (const name of names) {
    const { geometry, strata, reach } = all[name]
    const mesh = new THREE.InstancedMesh(geometry, tintedInk({ vertexColors: true, pattern: 'strata', scale: strata }), 1)
    at += reach
    mesh.setMatrixAt(0, new THREE.Matrix4().makeRotationY(THREE.MathUtils.degToRad(num('turn', 0))).setPosition(Math.cos(facing) * at, 0, -Math.sin(facing) * at))
    at += reach
    mesh.setColorAt(0, tint)
    mesh.castShadow = mesh.receiveShadow = true
    mesh.frustumCulled = false
    st.scene.add(mesh)
    lines.push(`${name}:${(geometry.index?.count ?? geometry.getAttribute('position').count) / 3}`)
  }
  st.shoot()
  document.title += ` ${lines.join(' ')}`
}

// ?show=landmark&k=0..7: one landmark on a floor, seen from the side of the hub
if (show === 'landmark') {
  const st = studio()
  const { geometry, strata } = landmarkShape(num('k', 0))
  const mesh = new THREE.Mesh(geometry, ink({ vertexColors: true, pattern: 'strata', scale: strata, glow: 0.12 }))
  mesh.castShadow = mesh.receiveShadow = true
  st.scene.add(mesh)
  st.shoot()
  document.title += ` landmark:${(geometry.index?.count ?? geometry.getAttribute('position').count) / 3}`
}

// ?show=beasts [&only=pack,lizards,butterflies,shoal,flock,giant] [&speed=&load=&yaw= of the pack beast] [&scare=1]
// &close=lizards moves the first animal of a kind into the middle of the picture
if (show === 'beasts') {
  const st = studio()
  const wanted = (q.get('only') ?? 'pack,lizards,butterflies,shoal,flock').split(',')
  const land: Habitat = { heightAt: () => 0, solids: new SolidIndex(), life: new LifeField() }
  land.life.bloomAt(-7, 3, 5, 3, { [BLOOM]: 1 })
  land.life.settle()
  const dust = new Dust()
  st.scene.add(dust.object)
  const visitor = new THREE.Vector3()
  const kinds: Record<string, () => { object: THREE.Object3D; update(dt: number): void }> = {
    pack: () => {
      const beast = new PackBeast({}, 3)
      beast.place(new THREE.Vector3(), THREE.MathUtils.degToRad(num('yaw', 180)))
      beast.setLoad(num('load', 4))
      beast.motion.speed = num('speed', 0)
      st.person(2.7, 1.6, 200)
      return beast
    },
    lizards: () => {
      const lizards = new Lizards(land, { seed: 2, dust })
      return { object: lizards.object, update: (dt) => lizards.update(dt, visitor.x, visitor.z) }
    },
    butterflies: () => {
      const butterflies = new Butterflies(land, { seed: 2 })
      return { object: butterflies.object, update: (dt) => butterflies.update(dt, -6, 3) }
    },
    shoal: () => {
      const pool = new THREE.Mesh(new THREE.CircleGeometry(4.4, 40).rotateX(-Math.PI / 2), ink({ color: PAINT.turquoise, pattern: 'water' }))
      pool.position.set(8, 0.05, 3)
      st.scene.add(pool)
      const shoal = new Shoal({ seed: 2, x: 8, y: 0.05, z: 3, radius: 4 })
      return { object: shoal.object, update: (dt) => shoal.update(dt, visitor.x, visitor.z) }
    },
    flock: () => {
      const flock = new Flock(land, { seed: 2, height: num('height', 26) })
      return { object: flock.object, update: (dt) => flock.update(dt, 0, 0) }
    },
    giant: () => {
      const giant = new SkyGiant({ seed: 2 })
      giant.call(0, 0, 0, THREE.MathUtils.degToRad(num('heading', 60)), num('aside', 220))
      return { object: giant.object, update: (dt) => giant.update(dt, 0, 0, 0) }
    },
  }
  const animals = wanted.map((name) => {
    const animal = (kinds[name] as (typeof kinds)[string])()
    st.scene.add(animal.object)
    return { name, ...animal, update: (dt: number) => animal.update(dt) }
  })
  const close = animals.find(({ name }) => name === q.get('close'))
  st.shoot((dt, time) => {
    for (const { update } of animals) update(dt)
    dust.update(dt)
    // Somebody walks up to the first of them in the last moments before the picture.
    if (close && q.has('scare') && time > num('t', 0.5) - num('scare', 1)) visitor.copy(whereabouts(close.object)).add(new THREE.Vector3(0, 0, 4))
    if (close) for (const { object } of [...animals, dust]) object.position.copy(whereabouts(close.object)).multiplyScalar(-1).setY(0)
  })
}

/** Middle of the first animal that is on view in a troupe, in its own coordinates. */
function whereabouts(troupe: THREE.Object3D): THREE.Vector3 {
  const position = (troupe as THREE.Mesh<THREE.BufferGeometry>).geometry.getAttribute('position')
  const part = (troupe as THREE.Mesh<THREE.BufferGeometry>).geometry.getAttribute('part')
  const box = new THREE.Box3()
  const p = new THREE.Vector3()
  let animal = -1
  for (let i = 0; i < position.count; i++) {
    const id = Math.floor(part.getX(i) / 32)
    p.fromBufferAttribute(position, i)
    if (p.lengthSq() === 0 || (animal >= 0 && id !== animal)) continue
    animal = id
    box.expandByPoint(p)
  }
  return box.getCenter(new THREE.Vector3())
}

// ?show=dust: what a step, a landing, a wake and a falling block throw up, and three splashes, after t seconds
if (show === 'dust') {
  const st = studio()
  const dust = new Dust()
  st.scene.add(dust.object)
  const water = new THREE.Mesh(new THREE.PlaneGeometry(9, 3).rotateX(-Math.PI / 2), ink({ color: PAINT.turquoise, pattern: 'water' }))
  water.position.set(0, 0.02, 3)
  st.scene.add(water)
  st.person(-7, 0, 90)
  ;[0.2, 0.5, 1, 2, 4].forEach((amount, i) => dust.puff(new THREE.Vector3([-5, -3.5, -1.5, 1.2, 5][i] as number, 0, 0), amount))
  ;[0.2, 1, 3].forEach((amount, i) => dust.splash(new THREE.Vector3((i - 1) * 3, 0.03, 3), amount))
  st.shoot((dt) => dust.update(dt))
}

/** A baked piece of desert with eight spokes and a camera that looks over a traveller's shoulder. */
async function landscape(): Promise<{ world: World; pipeline: InkPipeline; camera: THREE.PerspectiveCamera; finish(note?: string): void }> {
  const pipeline = new InkPipeline(document.getElementById('c') as HTMLCanvasElement, { preserveDrawingBuffer: true })
  const plan: LandPlan = {
    seed: num('seed', 7),
    radius: 900,
    clearings: [{ x: 0, z: 0, radius: 46, falloff: 60 }],
    tracks: Array.from({ length: 8 }, (_, k) => {
      const a = (k / 8) * Math.PI * 2
      return { width: 3.2, points: [[0, 0], [Math.sin(a + 0.1) * 180, -Math.cos(a + 0.1) * 180], [Math.sin(a - 0.08) * 420, -Math.cos(a - 0.08) * 420], [Math.sin(a) * 700, -Math.cos(a) * 700]] as [number, number][] }
    }),
  }
  const world = new World(await bakeWorld(plan), REGION_TINTS)
  const camera = new THREE.PerspectiveCamera(num('fov', 55), window.innerWidth / window.innerHeight, 0.15, 5200)
  const [x, z] = standpoint()
  const yaw = THREE.MathUtils.degToRad(num('yaw', num('k', 0) * 45))
  const back = num('back', 6.2)
  const cx = x - Math.sin(yaw + 0.12) * back
  const cz = z + Math.cos(yaw + 0.12) * back
  camera.position.set(cx, Math.max(world.heightAt(cx, cz) + 0.6, world.heightAt(x, z) + num('up', 2.7)), cz)
  camera.lookAt(x + Math.sin(yaw) * 40, world.heightAt(x, z) + 1.6 + num('look', 3), z - Math.cos(yaw) * 40)
  if (!q.has('alone')) {
    const traveller = new Figure(TRAVELLER, 1)
    traveller.place(new THREE.Vector3(x, world.heightAt(x, z), z), yaw)
    for (let i = 0; i < 30; i++) traveller.update(1 / 60)
    world.scene.add(traveller.object)
  }
  return {
    world,
    pipeline,
    camera,
    finish(note = '') {
      world.terrain.follow(camera.position.x, camera.position.z)
      inkGlobals.uTime.value = 3
      pipeline.resize(window.innerWidth, window.innerHeight, num('dpr', 1))
      pipeline.render(world.scene, camera)
      const { calls, triangles } = pipeline.renderer.info.render
      document.title = `ready calls=${calls} tris=${triangles} ${note}`
    },
  }
}

/** Where the traveller stands: x and z, or `far` metres out in region k. */
function standpoint(): [number, number] {
  const [dx, dz] = regionDirection(num('k', 0))
  const far = num('far', 0)
  return [num('x', dx * far), num('z', dz * far)]
}

// ?show=meadow&life=0..1 [&k=region&far=metres] [&grow=seconds since the spring opened] [&bench=1]
if (show === 'meadow') {
  const { world, camera, finish } = await landscape()
  const [sx, sz] = standpoint()
  const { x, z } = camera.position
  const life = num('life', 1)
  const poolX = sx + 14
  const poolZ = sz - 26
  const plants = new Vegetation(world, { seed: 5, avoid: (px, pz) => Math.hypot(px - poolX, pz - poolZ) < 9.5 })
  const bloom = (level: number): void => {
    world.life.bloomAt(x, z, num('radius', 150), 110, { [GRASS]: level, [DAMP]: level * 0.8, [BLOOM]: level * 0.7 })
    world.life.bloomAt(poolX, poolZ, 12, 7, { [DAMP]: level })
  }
  if (life > 0.3) {
    const pool = new THREE.Mesh(new THREE.CircleGeometry(9, 40).rotateX(-Math.PI / 2), ink({ color: PAINT.turquoise, pattern: 'water' }))
    world.add(pool, poolX, poolZ, 0.12)
  }
  if (q.has('grow')) {
    plants.update(x, z, 0)
    bloom(life)
    for (let t = 0; t < num('grow', 1); t += 1 / 60) {
      world.tick(1 / 60)
      plants.update(x, z, 1 / 60)
    }
  } else {
    bloom(life)
    world.life.settle()
    world.refreshLife()
    plants.update(x, z, 0)
  }
  let note = ''
  if (q.has('bench')) note = bench(plants, x, z)
  finish(note + tally(plants.object))
}

// ?show=ring&k=0..7: the skyline towards region k from the hub (or from x, z); &bare hides the vegetation
if (show === 'ring') {
  const { world, pipeline, camera, finish } = await landscape()
  const { palette } = atmosphereOf('noon', num('k', 0), num('mood', 0.75))
  pipeline.setPalette(palette)
  world.setPalette(palette)
  const from = performance.now()
  const rocks = new Rocks(world, { seed: num('seed', 7), keepClear: (x, z) => Math.hypot(x, z) < 70 })
  const raised = performance.now() - from
  if (!q.has('bare')) {
    const plants = new Vegetation(world, { seed: 5, avoid: (x, z) => Math.hypot(x, z) < 46 })
    plants.update(camera.position.x, camera.position.z, 0)
  }
  rocks.update(camera)
  const { text } = regionLandmark(num('k', 0))
  finish(`raised in ${raised.toFixed(0)} ms ${tally(rocks.object)} | ${text.en}`)
}

// ?show=storm [&distance=metres] [&strength=0..1] [&k=bearing] [&t=seconds]: a sand wall coming in
if (show === 'storm') {
  const { world, pipeline, camera, finish } = await landscape()
  const k = num('k', 0)
  const { palette } = atmosphereOf(k === 0 ? 'noon' : 'dusk', k, 0.7)
  pipeline.setPalette(palette)
  world.setPalette(palette)
  const wall = new SandWall({ seed: 3, bearing: THREE.MathUtils.degToRad(num('bearing', k * 45)) })
  wall.setDistance(num('distance', 520))
  wall.setStrength(num('strength', 1))
  world.scene.add(wall.object)
  const { x, z } = camera.position
  let slowest = 0
  for (let t = 0; t < num('t', 1); t += 1 / 60) {
    const from = performance.now()
    wall.update(1 / 60, x, world.heightAt(x, z), z)
    slowest = Math.max(slowest, performance.now() - from)
  }
  finish(`slowest update ${slowest.toFixed(1)} ms ${tally(wall.object)}`)
}

// ?show=litter: what lies in the sand around a traveller
if (show === 'litter') {
  const { world, camera, finish } = await landscape()
  const { x, z } = camera.position
  const litter = new Litter(world, { seed: num('seed', 7), avoid: () => false })
  litter.update(x, z, 0)
  let note = ''
  if (q.has('bench')) note = bench(litter, x, z)
  finish(note + tally(litter.object))
}

/** Time of one update while travelling at 25 m/s for 40 seconds. */
function bench(plants: { update(x: number, z: number, dt: number): void }, x: number, z: number): string {
  const times: number[] = []
  for (let i = 0; i < 2400; i++) {
    const a = i / 380
    const px = x + Math.sin(a) * (25 * 380) / 60
    const pz = z + (Math.cos(a) - 1) * (25 * 380) / 60
    const from = performance.now()
    plants.update(px, pz, 1 / 60)
    times.push(performance.now() - from)
  }
  plants.update(x, z, 1 / 60)
  const slow = times.map((t, i) => [t, i] as const).sort((a, b) => b[0] - a[0]).slice(0, 4).map(([t, i]) => `${t.toFixed(1)}@${i}`)
  times.sort((a, b) => a - b)
  const at = (p: number): string => (times[Math.floor((times.length - 1) * p)] as number).toFixed(2)
  return `update ms mean=${(times.reduce((a, b) => a + b, 0) / times.length).toFixed(3)} p50=${at(0.5)} p95=${at(0.95)} p99=${at(0.99)} slowest=${slow.join(',')} `
}

/** Copies and triangles per mesh. */
function tally(root: THREE.Object3D): string {
  let draws = 0
  let triangles = 0
  const lines: string[] = []
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !o.visible) return
    const geometry = o.geometry as THREE.BufferGeometry
    const copies = o instanceof THREE.InstancedMesh ? o.count : 1
    draws++
    triangles += ((geometry.getIndex()?.count ?? geometry.getAttribute('position').count) / 3) * copies
    lines.push(`${o.name}:${copies}`)
  })
  return `[own draws=${draws} tris=${triangles}] ${lines.join(' ')}`
}
