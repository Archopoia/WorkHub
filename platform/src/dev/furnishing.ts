import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { EMBLEMS } from '@/data/emblems'
import type { FigureMode, Gesture } from '@/engine/figure/Figure'
import { strangerLook } from '@/engine/figure/look'
import * as kit from '@/engine/kit/furnishing'
import { PAINT } from '@/engine/kit/paint'
import { toWorld, type LocalSolid, type Prop } from '@/engine/kit/prop'
import { ink } from '@/engine/render/InkMaterial'
import { studio } from './viewer'

/**
 * Furnishings on show.
 * ?show=<name>[,<name>...]  one prop or a few side by side, with a person for scale (yaw turns them, person=0 hides the person);
 *                           tent:yurt is one version of a prop, tent alone shows them all
 * ?show=sheet&page=0..n     contact sheets
 * ?show=camp, ?show=market  composed scenes
 * ?show=emblems             all emblems on banners
 * ?solids=1                 collision shapes: blue can be stood on, red only blocks
 * The page title lists draw calls and triangles of every prop.
 */
const s = studio()
const show = s.query.get('show') ?? 'sheet'
const moving: Prop[] = []
const costs: string[] = []

function put(prop: Prop, x: number, z: number, yaw = 0): Prop {
  prop.object.position.set(x, 0, z)
  prop.object.rotation.y = THREE.MathUtils.degToRad(yaw)
  s.scene.add(prop.object)
  if (prop.update) moving.push(prop)
  if (s.query.has('solids')) for (const solid of prop.solids) prop.object.add(cage(solid))
  return prop
}

/** The edges of a solid as thin bars; mere lines would drown in their own contours. */
function cage(solid: LocalSolid): THREE.Object3D {
  const bottom = solid.bottom ?? 0
  const h = solid.top - bottom
  const g = solid.radius !== undefined ? new THREE.CylinderGeometry(solid.radius, solid.radius, h, 12) : new THREE.BoxGeometry((solid.half?.[0] ?? 0) * 2, h, (solid.half?.[1] ?? 0) * 2)
  const edges = new THREE.EdgesGeometry(g, 40).getAttribute('position') as THREE.BufferAttribute
  const paintwork = ink({ color: solid.walkable ? PAINT.azure : PAINT.crimson, glow: 1, line: 0 })
  const bars = new THREE.Group()
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()]
  for (let i = 0; i < edges.count; i += 2) {
    a.fromBufferAttribute(edges, i)
    b.fromBufferAttribute(edges, i + 1)
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, a.distanceTo(b), 5), paintwork)
    bar.position.addVectors(a, b).multiplyScalar(0.5)
    bar.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.sub(a).normalize())
    bars.add(bar)
  }
  bars.position.set(solid.x, bottom + h / 2, solid.z)
  bars.rotation.y = solid.yaw ?? 0
  return bars
}

/** Draw calls and triangles of a prop as it stands. */
function drawn(prop: Prop): [calls: number, triangles: number] {
  let calls = 0
  let triangles = 0
  prop.object.traverseVisible((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const g = o.geometry as THREE.BufferGeometry
    calls++
    triangles += (g.index ?? (g.getAttribute('position') as THREE.BufferAttribute)).count / 3
  })
  return [calls, Math.round(triangles)]
}

/** A plan to try the drawing board with: a tower, a wheel and a few dimension lines. */
function blueprint(): Prop {
  const board = kit.easel()
  const circle = Array.from({ length: 20 }, (_, i) => {
    const at = (k: number): [number, number] => [0.36 + Math.cos((k / 20) * Math.PI * 2) * 0.3, -0.12 + Math.sin((k / 20) * Math.PI * 2) * 0.3]
    return { from: at(i), to: at(i + 1), color: PAINT.azure, width: 0.022 }
  })
  const spokes = Array.from({ length: 4 }, (_, i) => {
    const t = (i / 4) * Math.PI
    return { from: [0.36 + Math.cos(t) * 0.3, -0.12 + Math.sin(t) * 0.3] as const, to: [0.36 - Math.cos(t) * 0.3, -0.12 - Math.sin(t) * 0.3] as const }
  })
  const tower: Array<[number, number]> = [[-0.6, -0.42], [-0.52, 0.2], [-0.62, 0.26], [-0.4, 0.5], [-0.18, 0.26], [-0.28, 0.2], [-0.2, -0.42], [-0.6, -0.42]]
  board.setLines([
    ...circle,
    ...spokes,
    ...tower.slice(1).map((to, i) => ({ from: tower[i] as [number, number], to, width: 0.022 })),
    { from: [-0.78, -0.5], to: [0.8, -0.5], color: PAINT.crimson },
    { from: [-0.76, -0.42], to: [-0.76, 0.5], color: PAINT.crimson },
  ])
  return board
}

/** The bell just after somebody pulled it. */
function ringing(): Prop {
  const post = kit.bellPost()
  post.ring()
  return post
}

/** Scales with something in the right-hand pan. */
function tipped(): Prop {
  const balance = kit.scales()
  balance.setBalance(0.8)
  balance.pans[1].add(kit.tokenPile({ count: 5 }).object)
  return balance
}

const samples: Record<string, () => Prop> = {
  crate: () => kit.crate(),
  'crate:open': () => kit.crate({ open: true }),
  stackOfCrates: () => kit.stackOfCrates(),
  'stackOfCrates:2': () => kit.stackOfCrates({ seed: 2 }),
  barrel: () => kit.barrel(),
  'jar:tall': () => kit.jar(),
  'jar:round': () => kit.jar({ shape: 'round', color: PAINT.jade }),
  'jar:flask': () => kit.jar({ shape: 'flask', color: PAINT.azure }),
  sack: () => kit.sack(),
  'basket:fruit': () => kit.basket(),
  'basket:cloth': () => kit.basket({ goods: 'cloth' }),
  'basket:pottery': () => kit.basket({ goods: 'pottery' }),
  'basket:tools': () => kit.basket({ goods: 'tools' }),
  'basket:books': () => kit.basket({ goods: 'books' }),
  'basket:fish': () => kit.basket({ goods: 'fish' }),
  chest: () => kit.chest(),
  'chest:open': () => kit.chest({ open: true }),
  bucket: () => kit.bucket(),
  'bucket:empty': () => kit.bucket({ full: false }),
  bowl: () => kit.bowl(),
  table: () => kit.table(),
  'table:round': () => kit.table({ round: true, width: 1.4 }),
  bench: () => kit.bench(),
  stool: () => kit.stool(),
  chair: () => kit.chair(),
  rug: () => kit.rug(),
  desk: () => kit.desk(),
  bedroll: () => kit.bedroll(),
  scrollRack: () => kit.scrollRack(),
  bookStack: () => kit.bookStack(),
  lantern: () => kit.lantern(),
  'lantern:on': () => kit.lantern({ on: true }),
  lanternPost: () => kit.lanternPost(),
  'lanternPost:on': () => kit.lanternPost({ on: true }),
  campfire: () => kit.campfire(),
  'campfire:out': () => kit.campfire({ lit: false }),
  brazier: () => kit.brazier(),
  'brazier:out': () => kit.brazier({ lit: false }),
  cookingPot: () => kit.cookingPot(),
  signpost: () => kit.signpost(),
  cairn: () => kit.cairn(),
  'cairn:2': () => kit.cairn({ seed: 5, stones: 4 }),
  noticeBoard: () => kit.noticeBoard(),
  easel: () => kit.easel(),
  'easel:drawn': blueprint,
  bellPost: () => kit.bellPost(),
  'bellPost:ringing': ringing,
  toolRack: () => kit.toolRack(),
  spade: () => kit.spade(),
  pick: () => kit.pick(),
  banner: () => kit.banner(),
  'banner:tree': () => kit.banner({ color: PAINT.crimson, trim: PAINT.cream, emblem: 'tree', height: 6 }),
  bunting: () => kit.bunting(),
  kite: () => kit.kite(),
  'tent:bell': () => kit.tent(),
  'tent:ridge': () => kit.tent({ style: 'ridge', color: PAINT.gold, trim: PAINT.azure }),
  'tent:sail': () => kit.tent({ style: 'sail', color: PAINT.cream, trim: PAINT.crimson }),
  'tent:yurt': () => kit.tent({ style: 'yurt', color: PAINT.cream, trim: PAINT.plum }),
  awning: () => kit.awning(),
  cart: () => kit.cart(),
  'cart:jars': () => kit.cart({ load: 'jars', color: PAINT.jade, trim: PAINT.crimson }),
  'cart:crates': () => kit.cart({ load: 'crates', color: PAINT.gold, trim: PAINT.azure }),
  'cart:empty': () => kit.cart({ load: null }),
  'cart:broken': () => kit.cart({ broken: true }),
  'cart:broken-jars': () => kit.cart({ broken: true, load: 'jars' }),
  wagon: () => kit.wagon(),
  spyglass: () => kit.spyglass(),
  hourglass: () => kit.hourglass({ fraction: 0.85 }),
  'hourglass:late': () => kit.hourglass({ fraction: 0.2 }),
  scales: () => kit.scales(),
  'scales:tipped': tipped,
  tokenPile: () => kit.tokenPile(),
  'tokenPile:38': () => kit.tokenPile({ count: 38, color: PAINT.turquoise, trim: PAINT.gold }),
  'plantPot:1': () => kit.plantPot(),
  'plantPot:2': () => kit.plantPot({ seed: 2 }),
  'plantPot:3': () => kit.plantPot({ seed: 3 }),
  birdcage: () => kit.birdcage(),
  lostBag: () => kit.lostBag(),
  waterskin: () => kit.waterskin(),
  letterCase: () => kit.letterCase(),
  wreckedSkiff: () => kit.wreckedSkiff(),
  'wreckedSkiff:2': () => kit.wreckedSkiff({ seed: 2 }),
  'stall:fruit': () => kit.stall(),
  'stall:cloth': () => kit.stall({ goods: 'cloth', color: PAINT.gold, trim: PAINT.plum }),
  'stall:pottery': () => kit.stall({ goods: 'pottery', color: PAINT.rose, trim: PAINT.jade }),
  'stall:tools': () => kit.stall({ goods: 'tools', color: PAINT.cream, trim: PAINT.navy }),
  'stall:books': () => kit.stall({ goods: 'books', color: PAINT.cream, trim: PAINT.crimson }),
  'stall:fish': () => kit.stall({ goods: 'fish', color: PAINT.cream, trim: PAINT.turquoise }),
}

/** Contact sheets, back row first. */
const sheets: string[][][] = [
  [['chest', 'chest:open', 'barrel', 'jar:tall', 'crate'], ['crate:open', 'sack', 'jar:round', 'jar:flask', 'bucket', 'bucket:empty', 'bowl']],
  [['stackOfCrates', 'stackOfCrates:2', 'basket:tools', 'basket:cloth'], ['basket:fruit', 'basket:pottery', 'basket:books', 'basket:fish']],
  [['scrollRack', 'desk', 'chair', 'table'], ['table:round', 'bench', 'stool', 'bookStack'], ['bedroll', 'rug']],
  [['lanternPost', 'lanternPost:on', 'cookingPot', 'brazier', 'campfire'], ['brazier:out', 'campfire:out', 'lantern', 'lantern:on']],
  [['noticeBoard', 'signpost', 'bellPost', 'easel:drawn'], ['toolRack', 'cairn', 'cairn:2', 'spade', 'pick']],
  [['spyglass', 'scales', 'scales:tipped', 'hourglass', 'hourglass:late'], ['birdcage', 'plantPot:1', 'plantPot:2', 'plantPot:3', 'tokenPile', 'tokenPile:38'], ['lostBag', 'waterskin', 'letterCase']],
  [['wagon', 'cart:crates', 'cart:broken-jars', 'cart:jars'], ['cart', 'cart:broken', 'cart:empty', 'wreckedSkiff', 'wreckedSkiff:2']],
  [['stall:fruit', 'stall:cloth', 'stall:pottery'], ['stall:tools', 'stall:books', 'stall:fish']],
  [['tent:bell', 'tent:yurt', 'tent:ridge', 'tent:sail'], ['awning', 'banner', 'banner:tree', 'bunting']],
]

/** Colours for the show of arms: cloth and trim. */
const LIVERIES = [
  [PAINT.azure, PAINT.gold],
  [PAINT.crimson, PAINT.cream],
  [PAINT.gold, PAINT.navy],
  [PAINT.turquoise, PAINT.crimson],
  [PAINT.cream, PAINT.plum],
  [PAINT.jade, PAINT.lemon],
  [PAINT.navy, PAINT.coral],
] as const

/** Something in a composed scene. x runs to the right and z towards the camera; turned 0 degrees it faces the camera. */
type Spot = readonly [prop: Prop, x: number, z: number, turn?: number, lift?: number]
type Extra = readonly [x: number, z: number, turn: number, act?: Gesture | FigureMode]

const FACING = 215

function stage(spots: readonly Spot[], people: readonly Extra[], view: Record<string, number>): void {
  const yaw = THREE.MathUtils.degToRad(FACING)
  let calls = 0
  let triangles = 0
  for (const [prop, x, z, turn = 0, lift = 0] of spots) {
    const [wx, wz] = toWorld(0, 0, yaw, x, z)
    put(prop, wx, wz, FACING + turn).object.position.y = lift
    const [c, t] = drawn(prop)
    calls += c
    triangles += t
  }
  const rng = createRng(s.num('seed', 12))
  people.forEach(([x, z, turn, act], i) => {
    const [wx, wz] = toWorld(0, 0, yaw, x, z)
    const figure = s.person(wx, wz, 180 - FACING - turn)
    if (i > 0) figure.wear(strangerLook(rng))
    if (act === 'sit') figure.motion.mode = act
    else if (act) figure.gesture(act as Gesture, true)
  })
  costs.push(`${spots.length} props ${calls}/${triangles}`)
  frame({ around: FACING, ...view })
}

function camp(): void {
  stage(
    [
      [kit.campfire(), 0, 0],
      [kit.cookingPot(), 0, 0],
      [kit.tent(), -5.6, -3.4, 38],
      [kit.tent({ style: 'ridge', color: PAINT.gold, trim: PAINT.azure }), 5.4, -4.4, -34],
      [kit.tent({ style: 'yurt', color: PAINT.cream, trim: PAINT.plum }), 0.2, -9.4, 6],
      [kit.tent({ style: 'sail', color: PAINT.rose, trim: PAINT.crimson }), 10.2, 0.4, -58],
      [kit.rug({ width: 3, depth: 2 }), 10.0, 0.6, -58],
      [kit.bedroll({ color: PAINT.jade }), 10.2, 0.2, -58, 0.03],
      [kit.banner(), -2.4, -5.6, -10],
      [kit.banner({ color: PAINT.crimson, trim: PAINT.cream, emblem: 'tree', height: 6 }), 2.7, -7.2, 12],
      [kit.kite(), -3.4, -1.9, 20],
      [kit.lanternPost({ on: true }), -8.4, 1.2, 70],
      [kit.bench(), -0.2, -1.75],
      [kit.stool(), 1.45, 0.7, -120],
      [kit.rug({ width: 2.2, depth: 1.5, colors: [PAINT.turquoise, PAINT.cream, PAINT.coral, PAINT.navy] }), -2.3, 1.2, 62],
      [kit.bedroll(), -3.3, -0.8, 40],
      [kit.stackOfCrates(), 3.3, -1.9, -25],
      [kit.barrel(), 4.4, -1.2],
      [kit.sack(), 4.1, -0.3, 30],
      [kit.waterskin(), 2.3, 1.7, 25],
      [kit.chest({ open: true }), -6.9, 0.5, 58],
      [kit.birdcage(), 7.6, -1.3, -40],
      [kit.plantPot({ seed: 3 }), 1.9, -5.6],
      [kit.plantPot(), -1.6, -6.1],
      [kit.cart({ load: 'jars', color: PAINT.jade, trim: PAINT.crimson }), 5.6, 3.4, 158],
      [kit.spyglass(), -5.0, 3.0, 25],
      [kit.lostBag(), -1.6, 4.0, 15],
      [kit.letterCase(), -2.1, 1.3, 30, 0.03],
      [kit.lantern({ on: true }), 9.0, 2.2],
      [kit.bucket(), 1.4, -1.3],
      [kit.cairn(), -10.4, -9.2],
    ],
    [
      [2.9, 2.2, -135, 'give'],
      [-0.6, -1.65, 0, 'sit'],
      [1.45, 0.72, -120, 'sit'],
      [-1.9, 0.6, 105, 'think'],
      [-5.0, 2.2, 25, 'spyglass'],
      [3.5, 5.4, 176, 'wave'],
    ],
    { dist: 17, up: 2.4, ty: 2.7, tx: -0.6, tz: 0.4 },
  )
}

function market(): void {
  const goods = [
    ['pottery', PAINT.rose, PAINT.jade],
    ['cloth', PAINT.gold, PAINT.plum],
    ['fruit', PAINT.cream, PAINT.coral],
    ['fish', PAINT.cream, PAINT.turquoise],
    ['books', PAINT.cream, PAINT.crimson],
    ['tools', PAINT.cream, PAINT.navy],
  ] as const
  stage(
    [
      ...goods.map(([kind, color, trim], i): Spot => {
        const t = -80 + i * 32
        const a = THREE.MathUtils.degToRad(t)
        return [kit.stall({ goods: kind, color, trim }), Math.sin(a) * 9.4, -Math.cos(a) * 8.6 + 1, -t]
      }),
      [kit.wagon(), -1.4, -13.2, 4],
      [kit.banner({ color: PAINT.jade, trim: PAINT.lemon, emblem: 'scales', height: 6 }), -5.6, 3.2, 10],
      [kit.banner({ color: PAINT.navy, trim: PAINT.coral, emblem: 'shell', height: 6 }), 5.6, 3.2, -10],
      [kit.bunting({ from: [-5.5, 6.1, 0], to: [5.5, 6.1, 0] }), 0, 3.2],
      [kit.table({ round: true, width: 1.5 }), 0.2, -1.2],
      [kit.tokenPile({ count: 14 }), 0.45, -1.1, 0, 0.8],
      [kit.bowl(), -0.2, -1.2, 0, 0.8],
      [kit.scales(), -2.4, -2.4, 15],
      [kit.chair(), 1.5, -1.0, -110],
      [kit.awning({ width: 4.4, depth: 2.6 }), 14.6, 3.6, -72],
      [kit.table(), 13.1, 3.4, -72],
      [kit.scrollRack(), 14.2, 2.2, -72],
      [kit.lanternPost({ on: true }), -10.8, 4.6, 60],
      [kit.lanternPost(), 9.2, 5.6, -60],
      [kit.cart({ load: 'jars', color: PAINT.jade, trim: PAINT.crimson }), 6.9, 0.2, 140],
      [kit.cart({ broken: true, load: 'sacks' }), -6.6, 5.6, 28],
      [kit.signpost(), 2.6, 5.6],
      [kit.noticeBoard(), -2.4, 5.6, 14],
      [kit.stackOfCrates({ seed: 2 }), 4.9, -6.0, -30],
      [kit.barrel(), -9.3, 1.9],
      [kit.basket({ goods: 'cloth' }), -4.3, -3.4, 20],
      [kit.jar({ height: 1.2 }), -5.4, -4.2],
      [kit.plantPot({ seed: 1 }), 1.3, 5.9],
      [kit.birdcage(), 3.3, -3.4],
    ],
    [
      [0.9, 2.2, 160],
      [-1.0, -0.4, 140, 'think'],
      [-2.7, -3.6, -20, 'work'],
      [2.0, -4.4, 175, 'point'],
      [-6.3, -1.2, -100, 'carry'],
      [6.0, -2.7, 130, 'shrug'],
      [-5.2, 4.6, -60, 'mourn'],
      [3.8, 4.6, -150, 'write'],
      [-1.2, -7.2, 170, 'give'],
      [9.9, 3.4, 60, 'crossed'],
    ],
    { dist: 20, up: 2.2, ty: 3, tx: 0, tz: 0 },
  )
}

function emblems(): void {
  EMBLEMS.forEach(({ id }, i) => {
    const [color, trim] = LIVERIES[i % LIVERIES.length] as (typeof LIVERIES)[number]
    samples[`arms:${id}`] = () => kit.banner({ color, trim, emblem: id, height: 4.2 })
  })
  const names = EMBLEMS.map(({ id }) => `arms:${id}`)
  display([names.slice(0, 8), names.slice(8, 16), names.slice(16)], 0.42)
}

/** The samples a name stands for: one version, or every version of a prop. */
function versions(name: string): string[] {
  if (samples[name]) return [name]
  const all = Object.keys(samples)
  const found = all.filter((key) => key.startsWith(`${name}:`))
  if (!found.length) throw new Error(`No furnishing called ${name}. There are ${all.join(', ')}`)
  return found
}

/** Rows of props that never hide each other, seen by a camera that takes them all in. */
function display(rows: string[][], tilt: number): void {
  const around = s.num('around', 215)
  const a = THREE.MathUtils.degToRad(around)
  const right = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a))
  const near = new THREE.Vector3(Math.sin(a), 0, Math.cos(a))
  const everything = new THREE.Box3()
  const corners: THREE.Vector3[] = []
  let depth = 0
  rows.forEach((names, r) => {
    const props = names.map((name) => {
      const make = samples[name]
      if (!make) throw new Error(`No sample called ${name}`)
      const prop = put(make(), 0, 0, around + s.num('yaw', -18))
      costs.push(`${name} ${drawn(prop).join('/')}`)
      return { object: prop.object, ...extent(prop.object, right, near) }
    })
    if (r === 0 && s.query.get('person') !== '0') props.unshift({ object: s.person(0, 0, around - 10).object, width: 0.9, depth: 0.6, height: 2.1, x: 0, z: 0 })
    const deepest = Math.max(...props.map((p) => p.depth))
    if (r > 0) depth += Math.max(...props.map((p) => p.height)) / Math.tan(tilt) + deepest * 0.5 + 0.2
    let x = -props.reduce((sum, p) => sum + p.width + 0.5, 0) / 2
    for (const p of props) {
      x += p.width / 2 + 0.25
      p.object.position.addScaledVector(right, x - p.x).addScaledVector(near, depth - p.z)
      x += p.width / 2 + 0.25
      p.object.updateMatrixWorld(true)
      const box = new THREE.Box3().setFromObject(p.object)
      box.min.y = Math.max(0, box.min.y)
      everything.union(box)
      for (let i = 0; i < 8; i++) corners.push(new THREE.Vector3(i & 1 ? box.min.x : box.max.x, i & 2 ? box.min.y : box.max.y, i & 4 ? box.min.z : box.max.z))
    }
    depth += deepest * 0.5
  })
  aim(corners, everything.getCenter(new THREE.Vector3()), around, tilt)
}

/** Size of an object as the camera sees it, and where its middle lies. */
function extent(object: THREE.Object3D, right: THREE.Vector3, near: THREE.Vector3): { width: number; depth: number; height: number; x: number; z: number } {
  object.updateMatrixWorld(true)
  const seen = new THREE.Box3()
  const p = new THREE.Vector3()
  object.traverseVisible((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const position = (o.geometry as THREE.BufferGeometry).getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < position.count; i += 3) {
      p.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld)
      seen.expandByPoint(new THREE.Vector3(p.dot(right), p.y, p.dot(near)))
    }
  })
  return { width: seen.max.x - seen.min.x, depth: seen.max.z - seen.min.z, height: seen.max.y, x: (seen.max.x + seen.min.x) / 2, z: (seen.max.z + seen.min.z) / 2 }
}

/** Backs the camera off until every corner is in the picture; anything in the address wins. */
function aim(corners: readonly THREE.Vector3[], target: THREE.Vector3, around: number, tilt: number): void {
  const a = THREE.MathUtils.degToRad(around)
  const out = new THREE.Vector3(Math.sin(a) * Math.cos(tilt), Math.sin(tilt), Math.cos(a) * Math.cos(tilt))
  const right = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a))
  const up = new THREE.Vector3().crossVectors(out, right)
  const high = Math.tan(THREE.MathUtils.degToRad(s.camera.fov / 2)) * 0.95
  const wide = high * s.camera.aspect
  let distance = 0
  for (let pass = 0; pass < 6; pass++) {
    distance = 0
    const span = [Infinity, -Infinity, Infinity, -Infinity] as [number, number, number, number]
    for (const c of corners) {
      const d = c.clone().sub(target)
      distance = Math.max(distance, d.dot(out) + Math.abs(d.dot(right)) / wide, d.dot(out) + Math.abs(d.dot(up)) / high)
    }
    for (const c of corners) {
      const d = c.clone().sub(target)
      const k = distance - d.dot(out)
      span[0] = Math.min(span[0], d.dot(right) / k)
      span[1] = Math.max(span[1], d.dot(right) / k)
      span[2] = Math.min(span[2], d.dot(up) / k)
      span[3] = Math.max(span[3], d.dot(up) / k)
    }
    target.addScaledVector(right, ((span[0] + span[1]) / 2) * distance).addScaledVector(up, ((span[2] + span[3]) / 2) * distance)
  }
  frame({ around, dist: distance * Math.cos(tilt), up: distance * Math.sin(tilt), tx: target.x, ty: target.y, tz: target.z })
}

function frame(defaults: Record<string, number>): void {
  for (const [key, value] of Object.entries(defaults)) if (!s.query.has(key)) s.query.set(key, String(value))
}

if (show === 'camp') camp()
else if (show === 'market') market()
else if (show === 'emblems') emblems()
else if (show === 'sheet') display(sheets[s.num('page', 0)] ?? [], 0.5)
else display([show.split(',').flatMap(versions)], 0.24)

s.shoot((dt, time) => {
  for (const p of moving) p.update?.(dt, time)
})
document.title += ` | ${costs.join(', ')}`
