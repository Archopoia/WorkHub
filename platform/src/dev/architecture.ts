import * as THREE from 'three'
import { aqueduct, bridge, BUILDING_STYLES, cisternHall, colonnade, compassPlaza, dwelling, gateway, housePost, pavilion, ruin, RUIN_KINDS, stairs, starPool, tableOfWaters, terrace, tower, wallRun, wGate, type BuildingStyle, type DwellingRoof, type RoofKind, type RuinKind, type WallCrown } from '@/engine/kit/architecture'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { toWorld } from '@/engine/kit/prop'
import { ink } from '@/engine/render/InkMaterial'
import { studio } from './viewer'

/** Where to stand to see the composed scenes from the ground (`&ground`), and how steeply they are seen from the air. */
const SCENES: Record<string, { rise: number; ground: Record<string, number> }> = {
  village: { rise: 0.42, ground: { dist: 14.6, up: -2.6, ty: 4.6, around: 14, fov: 66 } },
  hub: { rise: 0.62, ground: { dist: 27, up: -1, ty: 3.6, around: 18, fov: 50 } },
}

/**
 * Looks at the architecture kit: ?show=<name>, with the camera parameters of the studio.
 * Without `dist` the camera steps back until the whole subject fits; `yaw` turns the subject
 * under the fixed sun while `around` stays relative to its front; `solids` draws what the
 * subject blocks.
 */
const query = new URLSearchParams(location.search)
const name = query.get('show') ?? 'towers'
if (query.has('ground')) for (const [key, value] of Object.entries(SCENES[name]?.ground ?? {})) if (!query.has(key)) query.set(key, String(value))
const turn = Number(query.get('yaw') ?? -65)
query.set('around', String(Number(query.get('around') ?? 25) + turn))
if (query.has('tx') || query.has('tz')) {
  const [tx, tz] = toWorld(0, 0, THREE.MathUtils.degToRad(turn), Number(query.get('tx') ?? 0), Number(query.get('tz') ?? 0))
  query.set('tx', String(tx))
  query.set('tz', String(tz))
}
// The studio reads its camera from the address, which afterwards goes back to what was asked for.
const asked = location.href
history.replaceState(null, '', `?${query}`)
const stage = studio()
history.replaceState(null, '', asked)
const { num } = stage
const yaw = THREE.MathUtils.degToRad(turn)
const props: Prop[] = []

function put(prop: Prop, x = 0, z = 0, facing = 0, lift = 0): Prop {
  const [wx, wz] = toWorld(0, 0, yaw, x, z)
  prop.object.position.set(wx, lift, wz)
  prop.object.rotation.y = yaw + THREE.MathUtils.degToRad(facing)
  stage.scene.add(prop.object)
  props.push(prop)
  if (query.has('solids')) for (const s of prop.solids) prop.object.add(ghost(s))
  return prop
}

function person(x: number, z: number, facing = 180, y = 0): void {
  const [wx, wz] = toWorld(0, 0, yaw, x, z)
  stage.person(wx, wz, facing - turn).object.position.y = y
}

/** Compass arm k (clockwise from north, halves allowed) at a distance from the middle. */
function onRing(k: number, radius: number): [number, number] {
  const a = (k * Math.PI) / 4
  return [Math.sin(a) * radius, -Math.cos(a) * radius]
}

function ghost(s: Prop['solids'][number]): THREE.Object3D {
  const bottom = Math.max(-0.5, s.bottom ?? -4)
  const h = s.top - bottom
  const g = s.radius !== undefined ? new THREE.CylinderGeometry(s.radius, s.radius, h, 24) : new THREE.BoxGeometry((s.half?.[0] ?? 0) * 2, h, (s.half?.[1] ?? 0) * 2)
  const mesh = new THREE.Mesh(g, ink({ color: s.walkable ? '#7fd08a' : '#ff6a5a', glow: 1 }))
  mesh.position.set(s.x, bottom + h / 2 + 0.01, s.z)
  mesh.rotation.y = s.yaw ?? 0
  return mesh
}

const shows: Record<string, () => void> = {
  tower() {
    put(tower({ height: num('height', 22), roof: (query.get('roof') ?? 'dome') as RoofKind, seed: num('seed', 1), ...(query.has('stair') ? { stair: true } : {}) }))
    person(1.4, num('pz', 6))
  },
  dwelling() {
    put(
      dwelling({
        roof: (query.get('roof') ?? 'terrace') as DwellingRoof,
        volumes: num('volumes', 2) as 1 | 2 | 3,
        windCatcher: query.has('wind'),
        seed: num('seed', 1),
      }),
    )
    person(2.2, 6.4)
  },
  dwellings() {
    put(dwelling({ roof: 'terrace', volumes: 3, seed: 1, windCatcher: true }), -17, 0)
    put(dwelling({ roof: 'dome', volumes: 2, seed: 2, body: PAINT.rose, trim: PAINT.jade, awning: PAINT.lemon }), 0, 0)
    put(dwelling({ roof: 'vault', volumes: 3, seed: 3, body: PAINT.sand, trim: PAINT.azure, awning: null, windCatcher: true }), 17, 0)
    person(2.2, 6.4)
  },
  gateway() {
    const style = query.get('style') as BuildingStyle | null
    if (style) put(gateway({ style }))
    else BUILDING_STYLES.forEach((s, i) => put(gateway({ style: s }), (i - 2) * 17, 0))
    person(0.6, 3)
  },
  colonnade() {
    put(colonnade({ curve: num('curve', 0), bays: num('bays', 5) }))
    person(1.2, 3)
  },
  aqueduct() {
    const broken = query.get('broken')
    const a = aqueduct({ brokenBay: broken === null ? null : Number(broken), bays: num('bays', 5), water: !query.has('dry') })
    a.setRepaired(query.has('repaired'))
    put(a)
    person(1.4, 8)
  },
  cisternHall() {
    put(cisternHall({ radius: num('radius', 12), height: num('height', 15) }))
    person(1.2, num('pz', 3))
  },
  pavilion() {
    const roof = query.get('roof') as RoofKind | null
    put(pavilion(roof ? { roof } : {}))
    person(0.5, 1.4, 180, 0.18)
  },
  ruin() {
    const kind = query.get('kind') as RuinKind | null
    if (kind) put(ruin({ kind, seed: num('seed', 1) }))
    else RUIN_KINDS.forEach((k, i) => put(ruin({ kind: k, seed: i + 1 }), (i - 3) * 24, 0))
    person(num('px', 1.2), num('pz', 8))
  },
  compassPlaza() {
    put(compassPlaza(query.has('radius') ? { radius: num('radius', 34) } : {}))
    person(num('px', 2), num('pz', 14), 180, 0.26)
  },
  starPool() {
    const pool = starPool()
    pool.setValues(query.get('values')?.split(',').map(Number) ?? [0.9, 0.55, 0.7, 0.35, 1, 0.2, 0.6, 0.45])
    put(pool)
    person(num('px', 1.6), num('pz', 6.8))
  },
  tableOfWaters() {
    put(tableOfWaters())
    person(num('px', 0.6), num('pz', 3.7))
  },
  housePost() {
    const post = housePost({ style: (query.get('style') ?? 'shell') as BuildingStyle, water: !query.has('dry'), seed: num('seed', 1) })
    put(post)
    for (const [i, p] of post.stand.slice(0, 2).entries()) person(p.x, p.z, i ? 60 : 200, p.y)
    person(post.door.x + 0.7, post.door.z + 1.5, 0, post.door.y)
  },
  houses() {
    const gap = num('gap', 42)
    BUILDING_STYLES.forEach((style, i) => put(housePost({ style, water: true, seed: i + 1 }), (i - 2) * gap, 0))
    person(0, 18)
  },
  village() {
    put(tower({ height: 30, roof: 'shell', seed: 2 }), -11, -17)
    put(tower({ height: 17, roof: 'onion', roofColor: PAINT.turquoise, seed: 5 }), 14.5, -23)
    put(dwelling({ volumes: 3, roof: 'terrace', windCatcher: true, seed: 1 }), 3, -13, -4)
    put(dwelling({ volumes: 2, roof: 'dome', body: PAINT.rose, trim: PAINT.jade, awning: PAINT.lemon, seed: 2 }), 17, -5, -52)
    put(dwelling({ volumes: 3, roof: 'vault', body: PAINT.sand, trim: PAINT.azure, seed: 3 }), -18, -3, 48)
    put(dwelling({ volumes: 1, roof: 'dome', body: PAINT.clay, trim: PAINT.cream, seed: 4 }), 20.5, 9, -84)
    put(pavilion(), 0.5, 1)
    put(gateway({ style: 'cluster' }), -3, 19, 0)
    put(wallRun({ crown: 'wave', length: 13 }), 11.4, 19.6, -4)
    put(wallRun({ crown: 'wave', length: 9, broken: true, seed: 3 }), -14.6, 19.8, 6)
    put(colonnade({ bays: 4, curve: 0.5 }), -30, 9, 70)
    put(aqueduct({ bays: 4 }), 4, -42)
    person(1.5, 9, 200)
    person(-4.6, 6.5, 80)
    person(-3.2, 7.1, 230)
    person(-2.4, 24, 180)
  },
  hub() {
    const plaza = compassPlaza({ basin: false })
    put(plaza)
    const pool = starPool()
    pool.setValues([0.95, 0.6, 0.8, 0.4, 0.9, 0.3, 0.7, 0.5])
    put(pool, 0, 0, 0, plaza.level)
    const table = onRing(0.5, 17)
    put(tableOfWaters(), table[0], table[1], 0, plaza.level - 0.13)
    const roofs: RoofKind[] = ['dome', 'crown', 'shell', 'onion', 'cone']
    for (const [i, [k, r, height]] of ([[0.5, 47, 34], [2.5, 52, 22], [6.5, 49, 27], [7.5, 55, 40], [1.5, 58, 17]] as const).entries()) {
      const [x, z] = onRing(k, r)
      put(tower({ roof: roofs[i] as RoofKind, height, seed: i + 3 }), x, z, -k * 45 + 180)
    }
    for (const k of [0.5, 6.5, 7.5]) {
      const [x, z] = onRing(k, 39)
      put(colonnade({ bays: 5, curve: 0.5 }), x, z, -k * 45)
    }
    person(-3.6, 12.6, 160, plaza.level)
    person(1.2, 11.4, 200, plaza.level)
    person(table[0] - 1.4, table[1] + 3.8, 160, plaza.level - 0.13)
  },
  wGate() {
    const gate = wGate(query.has('height') ? { height: num('height', 17) } : {})
    put(gate)
    person(gate.before.x, num('pz', gate.before.z), 180)
  },
  wallRun() {
    const crown = query.get('crown') as WallCrown | null
    if (crown) put(wallRun({ crown, broken: query.has('broken') }))
    else {
      const crowns: WallCrown[] = ['teeth', 'wave', 'channel', 'plain']
      // Runs of one line share their piers.
      crowns.forEach((k, i) => put(wallRun({ crown: k, length: 14, broken: i === 1, seed: i + 1 }), (i - 1.5) * 14, 0))
    }
    person(1.4, 4)
  },
  stairs() {
    put(stairs({ height: num('height', 1.8), width: num('width', 3) }))
    person(0.4, 5.4)
  },
  terrace() {
    if (query.has('radius')) put(terrace({ radius: num('radius', 6), steps: num('steps', 1), height: num('height', 0.72) }))
    else put(terrace({ half: [6, 4], steps: num('steps', 2), height: num('height', 0.72) }))
    person(1.2, 2, 160, num('height', 0.72))
  },
  bridge() {
    const b = bridge({ length: num('length', 16), rise: num('rise', 2.4), rail: !query.has('bare') })
    put(b)
    person(0, 3, 180, b.deckAt(3))
  },
  towers() {
    const roofs: RoofKind[] = ['dome', 'onion', 'cone', 'crown', 'shell']
    roofs.forEach((roof, i) => put(tower({ roof, height: num('height', 22) + ((i * 7) % 5) * 2.5, seed: i + 1, stair: i === 1 }), (i - 2) * 14, 0))
    person(0, 8)
  },
}

/** Places the camera so that the props just fill the picture; whatever the address says wins. */
function frame(rise: number): void {
  const points: THREE.Vector3[] = []
  for (const { object } of props) {
    object.updateWorldMatrix(true, true)
    object.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      const position = (o.geometry as THREE.BufferGeometry).getAttribute('position')
      for (let i = 0; i < position.count; i += 7) points.push(new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld))
    })
  }
  for (const p of points) p.y = Math.max(0, p.y)
  const a = THREE.MathUtils.degToRad(num('around', 0))
  const away = new THREE.Vector3(Math.sin(a), rise, Math.cos(a)).normalize()
  const right = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a))
  const above = away.clone().cross(right)
  const steep = Math.tan(THREE.MathUtils.degToRad(stage.camera.fov / 2))
  const wide = steep * stage.camera.aspect
  /** How far an edge of the picture has to move out so that no point lies beyond it. */
  const edge = (side: THREE.Vector3, sign: 1 | -1, slope: number): number => points.reduce((most, p) => Math.max(most, sign * p.dot(side) + slope * p.dot(away)), -Infinity)
  const [top, bottom, east, west] = [edge(above, 1, steep), edge(above, -1, steep), edge(right, 1, wide), edge(right, -1, wide)]
  const dist = (Math.max((top + bottom) / steep, (east + west) / wide) * 0.54) / Math.hypot(1, rise)
  const target = above.multiplyScalar((top - bottom) / 2).addScaledVector(right, (east - west) / 2)
  for (const [key, value] of Object.entries({ dist, up: dist * rise, tx: target.x, ty: target.y, tz: target.z })) if (!stage.query.has(key)) stage.query.set(key, String(value))
}

const show = shows[name]
if (!show) throw new Error(`nothing called ${name}; try ${Object.keys(shows).join(', ')}`)
show()
if (!query.has('dist')) frame(SCENES[name]?.rise ?? 0.1)
stage.shoot((dt, time) => {
  for (const p of props) p.update?.(dt, time)
})
document.title += ` | ${props.map(weight).join(' ')}`

/** Draw calls and triangles of one prop. */
function weight(prop: Prop): string {
  let calls = 0
  let triangles = 0
  prop.object.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (!mesh.isMesh) return
    calls += 1
    triangles += (mesh.geometry.getIndex()?.count ?? mesh.geometry.getAttribute('position').count) / 3
  })
  return `${prop.object.name}:${calls}/${triangles}`
}
