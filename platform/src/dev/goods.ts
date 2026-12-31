import * as THREE from 'three'
import type { Figure } from '@/engine/figure/Figure'
import { carpet, dress, garment, GARMENTS, hold, hung, SHELVES, type Thing, type Way } from '@/engine/kit/goods'
import { PAINT } from '@/engine/kit/paint'
import { Bundle } from '@/engine/render/Bundle'
import { ink, sunDirection } from '@/engine/render/InkMaterial'
import { BeastBodies, calmPose } from '@/game/herd/beast'
import { atmosphereOf, type Hour } from '@/world/atmosphere'
import { studio } from './viewer'

/**
 * The store of everyday things on show.
 * ?show=<name>[,<name>...]   some of them side by side with a person; &turn=degrees turns them
 * ?show=shelf&of=<shelf>     a whole shelf in rows; &row=6 things to a row
 * ?show=outlines&of=<shelf>  the same from the side, black; of=all for every one of them
 * ?show=held&of=<names>&way=chest|away|high|shoulder|side|head|back|own   people who hold them
 * ?show=worn                 the washing on animals, on people, on a kite's tail, falling and in heaps
 * ?show=carpets              one carpet unrolling, lying over a beam, full of warm air
 * &hung hangs things up by their hooks; &hour=noon|night|dusk|dawn; &bundle draws as the game does, to count calls
 * The title lists draw calls and triangles of each thing.
 */
const s = studio({ floor: new URLSearchParams(location.search).get('show') === 'outlines' ? PAINT.bone : '#f3d3a2' })
const show = s.query.get('show') ?? 'shelf'
const of = s.query.get('of') ?? 'troubles'
const every: Record<string, () => Thing> = Object.assign({}, ...Object.values(SHELVES)) as Record<string, () => Thing>
const moving: Thing[] = []
const costs: string[] = []

// Light falls as it does in the places, onto the side that faces whoever comes in.
const air = atmosphereOf((s.query.get('hour') ?? 'noon') as Hour, null)
s.pipeline.setPalette(air.palette)
sunDirection.set(...air.sun).normalize()
s.scene.traverse((o) => {
  if ((o as THREE.Light).isLight) o.position.copy(sunDirection)
})

function named(names: string): Array<[string, Thing]> {
  const list = names === 'all' ? Object.keys(every) : SHELVES[names] ? Object.keys(SHELVES[names]) : names.split(',')
  return list.map((name) => {
    const build = every[name]
    if (!build) throw new Error(`There is no ${name}.`)
    const made = build()
    if (made.update) moving.push(made)
    const [calls, triangles] = drawn(made.object)
    costs.push(`${name} ${calls}/${triangles}`)
    return [name, made]
  })
}

/** Draw calls and triangles of an object as it stands. */
function drawn(object: THREE.Object3D): [calls: number, triangles: number] {
  let calls = 0
  let triangles = 0
  object.traverseVisible((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const g = o.geometry as THREE.BufferGeometry
    calls++
    triangles += (g.index ?? (g.getAttribute('position') as THREE.BufferAttribute)).count / 3
  })
  return [calls, Math.round(triangles)]
}

const box = new THREE.Box3()

/** Stands things in rows, the first row farthest away; returns width and depth of it all. */
function rows(things: Thing[], perRow: number, depth: number): [number, number] {
  const count = Math.ceil(things.length / perRow)
  let widest = 0
  for (let r = 0; r < count; r++) {
    const row = things.slice(r * perRow, (r + 1) * perRow)
    const widths = row.map((t) => {
      box.setFromObject(t.object)
      return box.max.x - box.min.x
    })
    const gap = 0.35
    const total = widths.reduce((sum, w) => sum + w + gap, -gap)
    widest = Math.max(widest, total)
    let x = -total / 2
    row.forEach((t, i) => {
      const w = widths[i] as number
      box.setFromObject(t.object)
      t.object.position.set(x - box.min.x, 0, (r - (count - 1) / 2) * depth)
      if (s.query.has('hung')) {
        const pivot = hung(t)
        pivot.position.set(x + w / 2, 1.2, (r - (count - 1) / 2) * depth)
        s.scene.add(pivot)
      } else s.scene.add(t.object)
      x += w + gap
    })
  }
  return [widest, count * depth]
}

const black = ink({ color: PAINT.night, glow: 1, line: 0, side: THREE.DoubleSide })

function blacken(object: THREE.Object3D): void {
  object.traverse((o) => {
    if (o instanceof THREE.Mesh) o.material = black
  })
}

if (show === 'outlines') {
  const things = named(of).map(([, t]) => t)
  const perRow = s.num('row', 8)
  const high = s.num('high', 1.25)
  const [wide] = rows(things, perRow, 0.0001)
  things.forEach((t, i) => {
    blacken(t.object)
    t.object.position.y = -Math.floor(i / perRow) * high
  })
  const count = Math.ceil(things.length / perRow)
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), ink({ color: PAINT.bone, glow: 1, line: 0 }))
  wall.position.z = -8
  s.scene.add(wall)
  s.scene.children.forEach((o) => {
    if (o instanceof THREE.Mesh && o !== wall && o.geometry instanceof THREE.PlaneGeometry) o.visible = false
  })
  const middle = -((count - 1) * high) / 2 + high * 0.42
  s.query.set('tx', '0')
  s.query.set('ty', String(middle))
  s.query.set('up', '0')
  s.query.set('around', s.query.get('around') ?? '0')
  // A long lens from far away: no perspective, everything fills the picture.
  s.camera.fov = 6
  s.camera.updateProjectionMatrix()
  s.query.set('dist', String(Math.max(count * high, ((wide + 0.8) * innerHeight) / innerWidth) / (2 * Math.tan(THREE.MathUtils.degToRad(3)))))
} else if (show === 'held') {
  const way = (s.query.get('way') ?? 'chest') as Way
  const facing = s.num('facing', 180)
  const pairs = named(of).map(([, t], i, all) => {
    const f = s.person((i - (all.length - 1) / 2) * s.num('gap', 1.5), 0, facing)
    s.scene.add(t.object)
    return [f, t] as [Figure, Thing]
  })
  moving.push({ update: () => pairs.forEach(([f, t]) => hold(f, t, way)) } as unknown as Thing)
} else if (show === 'worn') {
  worn()
} else if (show === 'carpets') {
  carpets()
} else {
  const names = show === 'shelf' ? of : show
  const things = named(names).map(([, t]) => t)
  const turn = THREE.MathUtils.degToRad(s.num('turn', 0))
  const [wide, deep] = rows(things, s.num('row', show === 'shelf' ? 5 : 9), s.num('deep', 1.7))
  for (const t of things) t.object.rotation.y = turn
  if (!s.query.has('alone')) s.person(-wide / 2 - 0.8, deep / 2 - 0.85, 160)
}

/** The ways of a carpet. */
function carpets(): void {
  ;[0, 0.35, 0.7, 1].forEach((k, i) => {
    const c = carpet()
    c.unroll(k)
    c.object.position.set(-5.4 + i * 1.9, 0, -0.6)
    s.scene.add(c.object)
  })
  const over = carpet({ field: PAINT.jade })
  over.lay(0.1)
  over.object.position.set(2.2, 1, 0)
  const air = carpet({ field: PAINT.plum })
  air.object.position.set(4.6, 1.1, 0)
  const up = carpet({ upright: true })
  up.object.position.set(-6.8, 0, 0)
  s.scene.add(over.object, air.object, up.object)
  moving.push({ update: (_dt: number, time: number) => air.billow(1, time) } as unknown as Thing)
}

/** One garment of each kind in every state it knows. */
function worn(): void {
  const flat = new THREE.Vector3(0, 1, 0)
  const face = THREE.MathUtils.degToRad(s.num('face', 60))
  const herds = [new BeastBodies(), new BeastBodies()]
  for (const herd of herds) s.scene.add(herd.object)
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 9), ink({ color: PAINT.bark }))
  mast.position.set(-8.2, 4.5, -2)
  s.scene.add(mast)
  GARMENTS.forEach((name, i) => {
    const x = (i - (GARMENTS.length - 1) / 2) * 1.5
    const put = (state: Parameters<ReturnType<typeof garment>['wear']>[0], at: [number, number, number], turn = 0) => {
      const g = garment(name, { phase: i * 1.7, worn: state })
      g.object.position.set(...at)
      g.object.rotation.y = turn
      s.scene.add(g.object)
      moving.push(g)
      return g
    }
    const herd = herds[Math.floor(i / 6)] as BeastBodies
    herd.draw(i % 6, new THREE.Vector3(x, 0, 1.4), face, flat, { ...calmPose(), time: i })
    put('beast', [x, 0, 1.4], face).object.scale.setScalar(herd.sizeOf(i % 6))
    const f = s.person(x, -0.9, 180 + (i % 2 ? 25 : -25))
    const own = garment(name, { phase: i })
    s.scene.add(own.object)
    moving.push(own, { update: () => dress(f, own) } as unknown as Thing)
    put('ground', [x, 0, 3.1])
    put('falling', [x, 3.1, -2.4], i)
    if (i < 6) put('mast', [-8.2, 8.2 - i * 1.25, -2])
  })
  for (const herd of herds) herd.commit()
}

if (s.query.has('bundle')) {
  const bundle = new Bundle()
  s.scene.add(bundle.group)
  s.scene.onBeforeRender = (renderer, scene, camera) => bundle.gather(scene, camera, renderer.domElement.height)
  s.scene.onAfterRender = () => bundle.release()
}

const from = performance.now()
s.shoot((dt, time) => {
  for (const t of moving) t.update?.(dt, time)
})
document.title += ` | ${costs.join(', ')} | ${(performance.now() - from).toFixed(0)} ms`
