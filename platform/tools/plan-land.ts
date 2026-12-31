/**
 * Draws the map of the land once and writes it to src/data/land.json: where every place and every
 * spring lies, and the dry river that connects them all.
 *   npx tsx --tsconfig tsconfig.json tools/plan-land.ts [picture.svg]
 *
 * Places want to lie in the direction of the skills they speak about; they push one another apart
 * until each has room. The river is the Gabriel graph of all of them: two are joined when nothing
 * lies between them, which is what makes it look like water and not like a plan.
 */
import { writeFileSync } from 'node:fs'
import { createRng } from '@/core/rng'
import { regionLandmark } from '@/engine/nature/landmarks'

interface Node {
  id: string
  kind: 'hub' | 'place' | 'spring' | 'fork'
  station: string | null
  /** Flat ground around it, metres. */
  room: number
  /** Where it wants to be. */
  angle: number
  distance: number
  x: number
  z: number
}

const SEED = 7
const rng = createRng(SEED * 101)
const at = (angle: number, distance: number): { x: number; z: number } => ({ x: Math.sin((angle / 180) * Math.PI) * distance, z: -Math.cos((angle / 180) * Math.PI) * distance })
const nodes: Node[] = [{ id: 'hub', kind: 'hub', station: null, room: 62, angle: 0, distance: 0, x: 0, z: 0 }]
const place = (station: string, room: number, ...spots: Array<[number, number]>): void => {
  spots.forEach(([angle, distance], i) => nodes.push({ id: `${station}-${'ab'[i]}`, kind: 'place', station, room, angle, distance, ...at(angle, distance) }))
}

place('cistern', 64, [344, 300], [8, 335])
place('caravan', 58, [24, 250], [52, 372])
place('oasis', 50, [34, 395], [62, 262])
place('storm', 36, [28, 640])
place('aqueduct', 56, [88, 268], [66, 640])
place('watch', 46, [98, 400])
place('spans', 56, [122, 268], [128, 660])
place('tales', 38, [150, 330])
place('heliograph', 58, [172, 262], [160, 640])
place('herald', 50, [198, 330])
place('mast', 38, [214, 230])
place('treaty', 40, [224, 345], [205, 640])
place('canyon', 60, [262, 330])
place('crossing', 48, [306, 262], [325, 640])
// Springs: where Houses open. They lie at the edge of what people know.
for (let k = 0; k < 32; k++) {
  const angle = k * 11.25 + 5.6
  const distance = 720 + (k % 2 ? 70 : 0)
  nodes.push({ id: `spring-${k}`, kind: 'spring', station: null, room: 34, angle, distance, ...at(angle, distance) })
}
// Forks: where the river divides in the empty stretches.
const FORKS: Array<[number, number]> = [...Array.from({ length: 8 }, (_, k): [number, number] => [k * 45 + 22.5, 150]), [292, 470], [288, 610], [344, 610], [271, 690], [67, 470], [114, 452], [186, 640]]
FORKS.forEach(([angle, distance], k) => nodes.push({ id: `fork-${k}`, kind: 'fork', station: null, room: 10, angle, distance, ...at(angle, distance) }))

const marks = Array.from({ length: 8 }, (_, k) => regionLandmark(k))

for (let round = 0; round < 6000; round++) {
  const heat = 1 - round / 6000
  for (const n of nodes) {
    if (n.kind === 'hub') continue
    const home = at(n.angle, n.distance)
    let fx = (home.x - n.x) * 0.02
    let fz = (home.z - n.z) * 0.02
    for (const o of nodes) {
      if (o === n) continue
      const gap = n.room + o.room + (n.kind === 'fork' || o.kind === 'fork' ? 18 : 30)
      const dx = n.x - o.x
      const dz = n.z - o.z
      const d = Math.hypot(dx, dz) || 1
      if (d < gap) {
        const push = ((gap - d) / d) * 0.45
        fx += dx * push
        fz += dz * push
      }
    }
    for (const m of marks) {
      const gap = n.room + m.reach + 12
      const dx = n.x - m.x
      const dz = n.z - m.z
      const d = Math.hypot(dx, dz) || 1
      if (d < gap) {
        const push = ((gap - d) / d) * 0.6
        fx += dx * push
        fz += dz * push
      }
    }
    const r = Math.hypot(n.x, n.z)
    if (r > 846 - n.room) {
      fx -= (n.x / r) * (r - 846 + n.room) * 0.5
      fz -= (n.z / r) * (r - 846 + n.room) * 0.5
    }
    n.x += fx + rng.normal() * heat * 0.4
    n.z += fz + rng.normal() * heat * 0.4
  }
}

const distance = (a: Node, b: Node): number => Math.hypot(a.x - b.x, a.z - b.z)
const problems: string[] = []
for (const a of nodes) {
  for (const b of nodes) if (a.id < b.id && distance(a, b) < a.room + b.room + 6) problems.push(`${a.id} and ${b.id} overlap by ${(a.room + b.room - distance(a, b)).toFixed(0)} m`)
  for (const m of marks) if (a.kind !== 'hub' && Math.hypot(a.x - m.x, a.z - m.z) < a.room + m.reach - 4) problems.push(`${a.id} stands under landmark ${m.region}`)
}

interface Arm {
  from: string
  to: string
  points: Array<[number, number]>
  length: number
}
const arms: Arm[] = []
const clears = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number): number => {
  const dx = bx - ax
  const dz = bz - az
  const t = Math.min(1, Math.max(0, ((cx - ax) * dx + (cz - az) * dz) / (dx * dx + dz * dz)))
  return Math.hypot(ax + dx * t - cx, az + dz * t - cz)
}
for (let i = 0; i < nodes.length; i++)
  for (let j = i + 1; j < nodes.length; j++) {
    const a = nodes[i] as Node
    const b = nodes[j] as Node
    const mx = (a.x + b.x) / 2
    const mz = (a.z + b.z) / 2
    const r = distance(a, b) / 2
    if (r > 230) continue
    if (nodes.some((c) => c !== a && c !== b && Math.hypot(c.x - mx, c.z - mz) < r * 0.985)) continue
    if (marks.some((m) => clears(a.x, a.z, b.x, b.z, m.x, m.z) < m.reach + 6)) continue
    if (nodes.some((c) => c !== a && c !== b && clears(a.x, a.z, b.x, b.z, c.x, c.z) < c.room + 4)) continue
    // A lazy river: it leaves the straight line and comes back.
    const n = Math.max(3, Math.round((r * 2) / 34))
    const bend = Math.min(26, r * 0.22) * (rng.chance(0.5) ? 1 : -1)
    const wave = rng.range(0.9, 1.7)
    const ux = (b.x - a.x) / (2 * r)
    const uz = (b.z - a.z) / (2 * r)
    const points: Array<[number, number]> = []
    for (let k = 0; k <= n; k++) {
      const t = k / n
      const s = Math.sin(t * Math.PI) * bend * Math.sin(t * Math.PI * wave + 0.6)
      points.push([Math.round((a.x + ux * 2 * r * t - uz * s) * 10) / 10, Math.round((a.z + uz * 2 * r * t + ux * s) * 10) / 10])
    }
    let length = 0
    for (let k = 1; k < points.length; k++) length += Math.hypot((points[k] as [number, number])[0] - (points[k - 1] as [number, number])[0], (points[k] as [number, number])[1] - (points[k - 1] as [number, number])[1])
    arms.push({ from: a.id, to: b.id, points, length: Math.round(length) })
  }

/** Everything that can be reached from the hub. */
function reach(river: readonly Arm[]): Set<string> {
  const reached = new Set(['hub'])
  for (let grown = true; grown; ) {
    grown = false
    for (const e of river) {
      if (reached.has(e.from) !== reached.has(e.to)) {
        reached.add(e.from).add(e.to)
        grown = true
      }
    }
  }
  return reached
}
// Springs feed the river, not one another: arms between two of them stay only where there is no other way.
const spring = (id: string): boolean => id.startsWith('spring')
for (const e of arms.filter((x) => spring(x.from) && spring(x.to)).sort((a, b) => b.length - a.length)) {
  const without = arms.filter((x) => x !== e)
  if (reach(without).size === reach(arms).size) arms.splice(arms.indexOf(e), 1)
}
const reached = reach(arms)
for (const n of nodes) if (!reached.has(n.id)) problems.push(`${n.id} is cut off`)

const land = {
  seed: SEED,
  radius: 900,
  nodes: nodes.map((n) => ({ id: n.id, kind: n.kind, station: n.station, room: n.room, x: Math.round(n.x * 10) / 10, z: Math.round(n.z * 10) / 10 })),
  arms,
}
writeFileSync(new URL('../src/data/land.json', import.meta.url), `${JSON.stringify(land)}\n`)
console.log(`${nodes.length} nodes, ${arms.length} arms, ${Math.round(arms.reduce((s, e) => s + e.length, 0))} m of river`)
console.log(problems.length ? problems.join('\n') : 'no overlaps, everything reachable')

const picture = process.argv[2]
if (picture) {
  const color = { hub: '#c41e3a', place: '#2f9e8f', spring: '#3f7fb5', fork: '#888' }
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-900 -900 1800 1800" width="1100" height="1100" style="background:#f4ead6">',
    ...marks.map((m) => `<circle cx="${m.x}" cy="${m.z}" r="${m.reach}" fill="#e3c9a4"/>`),
    ...arms.map((e) => `<polyline points="${e.points.map((p) => p.join(',')).join(' ')}" fill="none" stroke="#7ab6c9" stroke-width="6"/>`),
    ...nodes.map((n) => `<circle cx="${n.x}" cy="${n.z}" r="${n.room}" fill="none" stroke="${color[n.kind]}" stroke-width="4"/><text x="${n.x}" y="${n.z + 6}" font-size="20" text-anchor="middle" font-family="sans-serif">${n.id}</text>`),
    '</svg>',
  ]
  writeFileSync(picture, svg.join('\n'))
}
