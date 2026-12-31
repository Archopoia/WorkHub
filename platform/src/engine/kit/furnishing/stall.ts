import * as THREE from 'three'
import { createRng } from '@/core/rng'
import type { EmblemId } from '@/data/emblems'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { buildBasket } from './containers'
import { CANVAS, CLOTH, FLAT, still, wall, type Assembly, type Vec } from './craft'
import { emblemFace } from './emblem'
import { arc, board, cellOf, cord, hoop, plate, rod, sunburst, surface, tube } from './forms'
import { bolt, book, DYES, fish, fold, fruit, handTool, openBook, pot, type Goods } from './goods'
import { pad } from './furniture'

/** What a stall sells and the two colours of its shell. */
export interface StallOptions {
  goods?: Goods
  color?: string
  trim?: string
}

const SIGN: Record<Goods, EmblemId> = { fruit: 'seed', cloth: 'knot', pottery: 'spring', tools: 'anvil', books: 'book', fish: 'fish' }

const COUNTER = 0.97

/** Market stall in the shade of a giant scallop shell. The seller stands at z = -0.5, customers in front. */
export function stall({ goods = 'fruit', color = PAINT.cream, trim = PAINT.coral }: StallOptions = {}): Prop {
  const solids = [
    { x: 0, z: 0.45, half: [1.34, 0.42] as const, top: COUNTER, walkable: true },
    { x: 1.3, z: 1.32, radius: 0.34, top: 0.5 },
    { x: -1.3, z: 1.32, radius: 0.34, top: 0.5 },
    ...[-1, 1].flatMap((s) => [wall([0, -1.36], [s * 0.85, -1.42], 0.16, 2.2), wall([s * 0.85, -1.42], [s * 1.66, -0.85], 0.16, 1.6), wall([s * 1.66, -0.85], [s * 2.02, 0.7], 0.16, 1.2)]),
  ]
  return still('stall', { goods, color, trim }, solids, (a) => {
    const shade = a.shaded()
    const rib = shell(shade, color, trim)
    counter(shade.fine(), color, trim, SIGN[goods])
    display(shade.fine(), goods, rib)
  })
}

type Rib = (number: number, along: number) => THREE.Vector3

/** The hood opens like a shell behind the seller: gores of cloth between ten ribs that spring from one hinge. Returns where a rib runs. */
function shell(a: Assembly, color: string, trim: string): Rib {
  const gores = 9
  const spread = 1.36
  const spine = new THREE.CatmullRomCurve3([[0, -1.26], [0.55, -1.44], [1.35, -1.36], [2.12, -0.86], [2.62, -0.02], [2.72, 0.92]].map(([y, z]) => new THREE.Vector3(0, y, z)))
  const at = (angle: number, s: number): THREE.Vector3 => {
    const p = spine.getPoint(Math.min(1, s))
    return new THREE.Vector3(Math.sin(angle) * p.y * 0.77, 0.5 + Math.cos(angle) * p.y, p.z)
  }
  const inside = new THREE.Vector3(0, 1.4, 0.3)
  const skin = (u: number, v: number): Vec => {
    const swell = Math.abs(Math.sin(u * gores * Math.PI))
    const p = at((u - 0.5) * 2 * spread, 0.05 + v * (0.86 + 0.09 * swell))
    p.addScaledVector(p.clone().sub(inside).normalize(), 0.13 * swell * Math.min(1, v * 1.6))
    return [p.x, p.y, p.z]
  }
  a.add(
    surface((u, v) => skin(1 - u, v), gores * 4, 12),
    (_, f) => {
      const [column, row] = cellOf(f, gores * 4)
      return row >= 10 ? (Math.floor(column / 4) % 2 ? color : trim) : Math.floor(column / 4) % 2 ? trim : color
    },
    CANVAS,
  )
  const rib: Rib = (number, along) => at((number / gores - 0.5) * 2 * spread, along)
  for (let i = 0; i <= gores; i++) {
    const line = Array.from({ length: 9 }, (_, k) => rib(i, 0.03 + (k / 8) * 0.9)).map((p) => [p.x, p.y, p.z] as const)
    a.add(tube(line, (t) => 0.046 - 0.012 * t, 6), PAINT.wood)
  }
  // The hinge of the shell, with its two ears, on a block of stone.
  a.add(plate([[-0.82, 0.02], [-0.3, -0.3], [0.3, -0.3], [0.82, 0.02], [0.7, 0.34], [0.34, 0.5], [-0.34, 0.5], [-0.7, 0.34]], 0.24), PAINT.gold, FLAT, { at: [0, 0.42, -1.34] })
  a.add(sunburst(0.26, 0.15, 0.06), PAINT.crimson, FLAT, { at: [0, 0.52, -1.47] })
  a.add(board(1.0, 0.6, 0.4), PAINT.bone, FLAT, { at: [0, -0.1, -1.34] })
  for (const [number, s] of [[2, -1], [7, 1]] as const) {
    const rim = rib(number, 0.9)
    a.add(rod([s * 1.52, 0.02, 1.0], [rim.x, rim.y + 0.05, rim.z], 0.05, 0.04), PAINT.wood)
    a.add(hoop(0.07, 0.032, 6, 14), PAINT.crimson, FLAT, { at: [rim.x, rim.y - 0.04, rim.z] })
    pad(a, s * 1.52, 1.0, PAINT.bark, 0.11)
  }
  return rib
}

function counter(a: Assembly, color: string, trim: string, sign: EmblemId): void {
  const w = 2.6
  const front = 0.83
  for (const [i, width] of [w, w * 1.02, w * 0.985].entries()) a.add(board(width, 0.06, 0.265, 0.006), i === 1 ? PAINT.ochre : PAINT.wood, FLAT, { at: [(i - 1) * 0.02, COUNTER - 0.03, 0.18 + i * 0.27] })
  for (const s of [-1, 1]) a.add(board(0.08, 1.2, 0.72), PAINT.wood, FLAT, { at: [s * (w / 2 - 0.08), 0.33, 0.45] })
  a.add(board(w * 0.94, 0.06, 0.6), PAINT.wood, FLAT, { at: [0, 0.36, 0.42] })
  const folds = 9
  a.add(
    surface(
      (u, v) => {
        const x = (u - 0.5) * (w + 0.04)
        const hem = v > 0.9 ? 0.1 * Math.abs(Math.sin(u * folds * Math.PI)) : 0
        return [x, v === 0 ? COUNTER + 0.008 : COUNTER - 0.03 - v * 0.74 - hem, (v === 0 ? front - 0.12 : front + 0.035) + 0.035 * Math.sin(u * folds * Math.PI * 2) * v]
      },
      folds * 6,
      5,
    ),
    (_, f) => {
      const [column, row] = cellOf(f, folds * 6)
      return row === 0 ? trim : row === 4 ? PAINT.gold : Math.floor(column / 6) % 2 ? trim : color
    },
    CLOTH,
  )
  a.add(new THREE.CylinderGeometry(0.33, 0.33, 0.05, 26).rotateX(Math.PI / 2), PAINT.navy, FLAT, { at: [0, 0.56, front + 0.085] })
  a.add(new THREE.TorusGeometry(0.33, 0.026, 6, 30), PAINT.gold, FLAT, { at: [0, 0.56, front + 0.09] })
  a.add(emblemFace(sign, 0.5), PAINT.gold, FLAT, { at: [0, 0.56, front + 0.122] })
}

function display(a: Assembly, goods: Goods, rib: Rib): void {
  const top = a.within({ at: [0, COUNTER, 0] })
  const rng = createRng(goods)
  const beside = (s: number): Assembly => a.within({ at: [s * 1.3, 0, 1.32], turn: [0, s * 0.3, 0] })
  if (goods === 'fruit') {
    for (const [i, kind] of (['orange', 'melon', 'pomegranate'] as const).entries()) {
      const tray = top.within({ at: [(i - 1) * 0.84, 0.1, 0.44], turn: [0.3, 0, 0] })
      tray.add(board(0.76, 0.05, 0.62), PAINT.bark)
      for (const s of [-1, 1]) {
        tray.add(board(0.04, 0.13, 0.62), [PAINT.turquoise, PAINT.gold, PAINT.azure][i] as string, FLAT, { at: [s * 0.37, 0.06, 0] })
        tray.add(board(0.78, 0.13, 0.04), [PAINT.turquoise, PAINT.gold, PAINT.azure][i] as string, FLAT, { at: [0, 0.06, s * 0.3] })
      }
      const r = kind === 'melon' ? 0.155 : 0.115
      const spots: Vec[] = kind === 'melon' ? [[-0.18, 0, 0.1], [0.18, 0, 0.09], [0, 0, -0.14], [0, 0.22, 0.02]] : [[-0.22, 0, 0.15], [0, 0, 0.16], [0.22, 0, 0.14], [-0.12, 0, -0.08], [0.12, 0, -0.09], [0, 0.17, 0.05]]
      for (const [x, y, z] of spots) fruit(tray, kind, [x, y + 0.02, z], r)
    }
    buildBasket(beside(-1), {}, 'fruit', PAINT.ochre, PAINT.turquoise, 3)
    buildBasket(beside(1), {}, 'fruit', PAINT.wood, PAINT.coral, 6)
  } else if (goods === 'cloth') {
    for (const [i, x, y, z] of [[0, -0.7, 0, 0.3], [1, -0.7, 0, 0.55], [2, -0.7, 0.2, 0.42]] as const) bolt(top, { at: [x, y, z], turn: [0, 0.05 * (i - 1), 0] }, DYES[i * 2] as string, DYES[i * 2 + 1] as string, 0.9, 0.12)
    for (let i = 0; i < 4; i++) fold(top, { at: [0.12, i * 0.115, 0.4], turn: [0, 0.07 * ((i * 5) % 3) - 0.07, 0] }, DYES[(i * 2 + 1) % 9] as string, 0.52, 0.125, 0.42)
    // One length hangs over the edge so people can feel it.
    top.add(
      surface(
        (u, v) => {
          const x = 0.88 + (u - 0.5) * 0.56 + 0.03 * Math.sin(v * 5)
          const run = v * 1.5
          return run < 0.66 ? [x, 0.018 + 0.012 * Math.sin(u * 9), 0.16 + run] : [x, 0.012 - (run - 0.66), 0.9 + 0.03 * Math.sin(u * 9 + v * 3)]
        },
        8,
        18,
      ),
      (_, f) => {
        const row = cellOf(f, 8)[1]
        return row % 6 === 4 ? PAINT.gold : row % 6 === 5 ? PAINT.cream : PAINT.plum
      },
      CLOTH,
    )
    buildBasket(beside(-1), {}, 'cloth', PAINT.ochre, PAINT.turquoise, 3)
    buildBasket(beside(1), {}, 'cloth', PAINT.wood, PAINT.coral, 5)
  } else if (goods === 'pottery') {
    const row = [['round', 0.5, PAINT.jade, PAINT.bone], ['flask', 0.6, PAINT.azure, PAINT.gold], ['tall', 0.86, PAINT.cream, PAINT.crimson], ['flask', 0.46, PAINT.plum, PAINT.cream], ['round', 0.42, PAINT.terracotta, PAINT.gold]] as const
    row.forEach(([shape, height, color, trim], i) => pot(top, { at: [-1.0 + i * 0.5, 0, 0.42 + (i % 2) * 0.1], turn: [0, i, 0] }, shape, height, color, trim))
    pot(beside(-1), {}, 'tall', 0.98, PAINT.terracotta, PAINT.bone)
    pot(beside(1), {}, 'round', 0.74, PAINT.azure, PAINT.gold)
  } else if (goods === 'tools') {
    const tilted = top.within({ at: [0, 0.16, 0.42], turn: [0.42, 0, 0] })
    tilted.add(board(2.36, 0.05, 0.74), PAINT.jade)
    const kinds = ['wrench', 'saw', 'mallet', 'wrench'] as const
    kinds.forEach((kind, i) => handTool(tilted, { at: [-0.94 + i * 0.44, 0.03, 0.02], turn: [0, 0.12 - i * 0.07, 0], size: 1.24 }, kind, [PAINT.coral, PAINT.cream, PAINT.iron, PAINT.gold][i] as string))
    handTool(tilted, { at: [0.88, 0.03, 0], size: 1.4 }, 'coil', PAINT.crimson)
    buildBasket(beside(-1), {}, 'tools', PAINT.ochre, PAINT.turquoise, 3)
    buildBasket(beside(1), {}, 'tools', PAINT.wood, PAINT.coral, 8)
  } else if (goods === 'books') {
    for (const [x, count] of [[-0.92, 4], [0.98, 3]] as const) {
      let y = 0
      for (let i = 0; i < count; i++) {
        const h = rng.range(0.1, 0.15)
        book(top, { at: [x, y, 0.44], turn: [0, Math.PI / 2 + rng.range(-0.2, 0.2), 0] }, DYES[(i * 2 + count) % 9] as string, 0.42, h, 0.5)
        y += h
      }
    }
    for (let i = 0; i < 6; i++) {
      const h = 0.09 + (i % 3) * 0.02
      book(top, { at: [-0.42 + i * 0.125, 0.18 + (i % 2) * 0.03, 0.3], turn: [0, Math.PI / 2, Math.PI / 2 - (i === 5 ? 0.25 : 0)] }, DYES[(i * 4 + 1) % 9] as string, 0.36 + (i % 2) * 0.06, h, 0.3)
    }
    openBook(top, { at: [0.02, 0.0, 0.66], turn: [0.0, 0, 0] }, PAINT.crimson, 0.6, 0.34)
    buildBasket(beside(-1), {}, 'books', PAINT.ochre, PAINT.turquoise, 3)
    buildBasket(beside(1), {}, 'books', PAINT.wood, PAINT.coral, 5)
  } else {
    const slab = top.within({ at: [0, 0.21, 0.42], turn: [0.58, 0, 0] })
    slab.add(board(2.36, 0.05, 0.74), PAINT.sky)
    const catches = [[PAINT.azure, PAINT.bone], [PAINT.coral, PAINT.cream], [PAINT.gold, PAINT.bone], [PAINT.plum, PAINT.rose]] as const
    catches.forEach(([color, belly], i) => fish(slab, { at: [-0.86 + i * 0.57, 0.025, 0.02], turn: [0, -Math.PI / 2 + 0.42, 0] }, color, belly, 0.92))
    // The best of the morning hangs from the ribs.
    for (const [i, number] of [3, 6].entries()) {
      const { x, y, z } = rib(number, 0.86)
      a.add(cord([x, y, z], [x, y - 0.42, z], 0, 0.014, 2), PAINT.night)
      fish(a, { at: [x, y - 0.8, z], turn: [0, Math.PI / 2 + (i ? 0.35 : -0.25), Math.PI / 2] }, i ? PAINT.coral : PAINT.azure, PAINT.bone, 0.78)
    }
    buildBasket(beside(-1), {}, 'fish', PAINT.ochre, PAINT.turquoise, 3)
    buildBasket(beside(1), {}, 'fish', PAINT.wood, PAINT.coral, 5)
  }
  // Coins go into the bowl of a half shell next to the seller's hand.
  top.add(plate([...arc(0, 0, 0.13, 0, Math.PI, 10)], 0.05).rotateX(-Math.PI / 2), PAINT.gold, FLAT, { at: [1.2, 0.03, 0.2], turn: [0, 0.4, 0] })
}
