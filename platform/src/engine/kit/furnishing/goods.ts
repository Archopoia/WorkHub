import * as THREE from 'three'
import type { Rng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import { CLOTH, FLAT, PAPER, type Assembly, type Fit, type Vec } from './craft'
import { band, blade, board, cellOf, crescent, hoop, pillow, plate, rod, surface, thrown, tube } from './forms'

/** What is sold, carried, spilled and stored. Everything here stands on y = 0 of its place. */
export type Goods = 'fruit' | 'cloth' | 'pottery' | 'tools' | 'books' | 'fish'

/** Dyes that sit well next to each other on a counter. */
export const DYES = [PAINT.coral, PAINT.turquoise, PAINT.gold, PAINT.plum, PAINT.cream, PAINT.azure, PAINT.crimson, PAINT.lavender, PAINT.jade] as const

type FruitKind = 'orange' | 'melon' | 'pomegranate' | 'fig'

/** One fruit resting at a point. `sides` can stay low in a heap and should go up for a fruit on its own. */
export function fruit(a: Assembly, kind: FruitKind, [x, y, z]: Vec, r = 0.1, sides = 10): void {
  const p = a.within({ at: [x, y + r * 0.94, z], turn: [x * 3, z * 5, y * 2 + x] })
  if (kind === 'melon') {
    p.add(new THREE.SphereGeometry(r, 16, 8), (c) => (Math.floor((Math.atan2(c.x, c.z) / Math.PI) * 4 + 8) % 2 ? PAINT.moss : PAINT.lemon))
    p.add(rod([0, r * 0.9, 0], [r * 0.3, r * 1.3, 0], r * 0.12), PAINT.bark)
    return
  }
  const color = kind === 'orange' ? PAINT.coral : kind === 'fig' ? PAINT.plum : PAINT.crimson
  p.add(new THREE.SphereGeometry(r, sides, Math.round(sides * 0.7)), color, FLAT, kind === 'fig' ? { size: [0.86, 1.05, 0.86] } : {})
  if (kind === 'orange') p.add(blade(r * 1.1, r * 0.7, 0.5, 0.35, 3), PAINT.jade, CLOTH, { at: [0, r * 0.94, 0], turn: [1.1, 0.6, 0] })
  else p.add(new THREE.ConeGeometry(r * 0.32, r * 0.42, 6, 1, true), kind === 'fig' ? PAINT.moss : PAINT.gold, CLOTH, { at: [0, r * 1.08, 0], turn: [Math.PI, 0, 0] })
}

/** A roll of cloth lying along x. */
export function bolt(a: Assembly, fit: Fit, color: string, trim: string, length = 0.7, r = 0.09): void {
  const p = a.within(fit)
  p.add(new THREE.CylinderGeometry(r, r, length, 14).rotateZ(Math.PI / 2), color, CLOTH, { at: [0, r, 0] })
  p.add(new THREE.CylinderGeometry(r * 0.3, r * 0.3, length * 1.06, 8).rotateZ(Math.PI / 2), PAINT.bark, FLAT, { at: [0, r, 0] })
  for (const s of [-1, 1]) p.add(new THREE.CylinderGeometry(r * 1.02, r * 1.02, length * 0.07, 14).rotateZ(Math.PI / 2), trim, CLOTH, { at: [s * length * 0.38, r, 0] })
  p.add(board(length * 0.96, r * 0.16, r * 1.1, 0.004), color, CLOTH, { at: [0, r * 0.1, r * 0.75] })
}

/** A folded length of cloth. */
export function fold(a: Assembly, fit: Fit, color: string, width = 0.42, height = 0.09, depth = 0.3): void {
  a.add(pillow(width, height, depth, 0.85), color, CLOTH, { ...fit, at: [fit.at?.[0] ?? 0, (fit.at?.[1] ?? 0) + height / 2, fit.at?.[2] ?? 0] })
}

/** A thick book lying flat, spine along -x. */
export function book(a: Assembly, fit: Fit, color: string, width = 0.32, height = 0.09, depth = 0.42): void {
  const p = a.within(fit)
  const t = height * 0.2
  p.add(board(width, t, depth, 0.003), color, FLAT, { at: [0, t / 2, 0] })
  p.add(board(width, t, depth, 0.003), color, FLAT, { at: [0, height - t / 2, 0] })
  p.add(board(t * 1.3, height, depth, 0.003), color, FLAT, { at: [-width / 2, height / 2, 0] })
  p.add(board(width * 0.93, height - t * 2, depth * 0.92, 0.002), PAINT.bone, FLAT, { at: [-width * 0.01, height / 2, 0] })
}

/** An open book with two swelling pages, a picture on the left and text on the right, read from +z. */
export function openBook(a: Assembly, fit: Fit, cover: string, width = 0.62, depth = 0.42): void {
  const p = a.within(fit)
  p.add(board(width * 1.04, 0.02, depth * 1.06, 0.004), cover, FLAT, { at: [0, 0.008, 0] })
  for (const s of [-1, 1]) {
    p.add(
      surface(
        (u, v) => {
          const x = u * (width / 2)
          return [s * x, 0.024 + 0.05 * Math.sin(Math.PI * Math.pow(u, 0.6)) * (1 - u * 0.4), (v - 0.5) * depth * (s > 0 ? 1 : -1)]
        },
        6,
        1,
      ),
      PAINT.bone,
      PAPER,
    )
    if (s < 0) p.add(board(width * 0.3, 0.006, depth * 0.46, 0.001), PAINT.turquoise, PAPER, { at: [-width * 0.26, 0.073, -depth * 0.12], turn: [0, 0, 0.1] })
    for (let i = s < 0 ? 3 : 0; i < 4; i++) p.add(board(width * (i === 2 ? 0.2 : 0.32), 0.006, 0.03, 0.001), PAINT.slate, PAPER, { at: [s * width * 0.26 - (i === 2 ? 0.05 : 0), 0.073, depth * (i * 0.19 - 0.3)], turn: [0, 0, -s * 0.1] })
  }
  p.add(board(0.026, 0.01, depth * 1.2, 0.002), PAINT.crimson, FLAT, { at: [0, 0.03, depth * 0.06] })
}

/** A fish lying on its side, head towards +x. */
export function fish(a: Assembly, fit: Fit, color: string, belly: string, length = 0.5): void {
  const p = a.within(fit)
  const l = length
  p.add(
    pillow(
      l * 0.78,
      l * 0.15,
      l * 0.3,
      0,
      (v) => {
        v.z *= 1 - 0.42 * Math.max(0, -v.x / (l * 0.39))
      },
      12,
    ),
    (c) => (c.z < -l * 0.012 ? color : belly),
    FLAT,
    { at: [l * 0.11, l * 0.075, 0] },
  )
  const tail: Array<[number, number]> = [[0.06, 0.03], [-0.2, 0.17], [-0.13, 0], [-0.2, -0.17], [0.06, -0.03]].map(([x, y]) => [(x as number) * l, (y as number) * l])
  p.add(plate(tail, l * 0.04).rotateX(-Math.PI / 2), color, FLAT, { at: [-l * 0.27, l * 0.07, 0] })
  p.add(new THREE.CylinderGeometry(l * 0.032, l * 0.032, l * 0.03, 10), PAINT.night, FLAT, { at: [l * 0.38, l * 0.13, -l * 0.02] })
  p.add(blade(l * 0.16, l * 0.12, 0.2, 0.1, 3), PAINT.gold, CLOTH, { at: [l * 0.17, l * 0.152, l * 0.02], turn: [-Math.PI / 2 + 0.2, 0, 1.9] })
}

/** Tall for oil, round for grain, flask for whatever needs a stopper. */
export type JarShape = 'tall' | 'round' | 'flask'

const JARS: Record<JarShape, ReadonlyArray<readonly [number, number]>> = {
  tall: [[0, -0.02], [0.11, -0.02], [0.13, 0.03], [0.21, 0.24], [0.265, 0.5], [0.25, 0.66], [0.17, 0.8], [0.105, 0.87], [0.1, 0.92], [0.15, 0.985], [0.155, 1.0], [0.12, 0.99]],
  round: [[0, -0.02], [0.2, -0.02], [0.24, 0.02], [0.4, 0.26], [0.45, 0.48], [0.39, 0.72], [0.25, 0.84], [0.23, 0.9], [0.29, 0.98], [0.29, 1.0], [0.24, 0.99]],
  flask: [[0, -0.02], [0.22, -0.02], [0.25, 0.02], [0.33, 0.18], [0.31, 0.34], [0.18, 0.5], [0.085, 0.62], [0.075, 0.82], [0.12, 0.9], [0.12, 0.93], [0.08, 0.92]],
}

/** A thrown pot of a given height, with a painted belt. */
export function pot(a: Assembly, fit: Fit, shape: JarShape, height: number, color: string, trim: string): void {
  const p = a.within(fit)
  const profile = JARS[shape].map(([r, y]) => [r * height, y * height] as const)
  p.add(thrown(profile, 20), color)
  const [low, high] = shape === 'tall' ? [0.5, 0.66] : shape === 'round' ? [0.44, 0.62] : [0.16, 0.3]
  p.add(band(profile, low * height, high * height, 0.008, 20), (_, f) => (f % 2 ? trim : color === PAINT.navy ? PAINT.gold : PAINT.navy), CLOTH)
  if (shape === 'tall') {
    for (const s of [-1, 1]) p.add(tube([[s * 0.1, 0.9, 0], [s * 0.21, 0.94, 0], [s * 0.27, 0.84, 0], [s * 0.225, 0.7, 0]].map(([x, y, z]) => [(x as number) * height, (y as number) * height, z as number] as const), 0.026 * height, 6), trim)
  } else if (shape === 'round') {
    p.add(thrown([[0.27, 0], [0.27, 0.04], [0.09, 0.1], [0.05, 0.12], [0.075, 0.17], [0.03, 0.21], [0, 0.21]].map(([r, y]) => [(r as number) * height, (y as number) * height] as const), 18), trim, FLAT, { at: [0, height * 0.985, 0] })
  } else {
    p.add(new THREE.CylinderGeometry(height * 0.075, height * 0.055, height * 0.12, 10), PAINT.wood, FLAT, { at: [0, height * 0.97, 0] })
    p.add(hoop(height * 0.09, height * 0.022, 6, 14), trim, FLAT, { at: [0, height * 0.63, 0] })
  }
}

/** Short tools: a mallet, a saw or a coil of rope, lying flat. */
export function handTool(a: Assembly, fit: Fit, kind: 'mallet' | 'saw' | 'coil' | 'wrench', color: string): void {
  const p = a.within(fit)
  if (kind === 'coil') {
    for (let i = 0; i < 3; i++) p.add(hoop(0.15 - i * 0.008, 0.028, 6, 18), i === 1 ? color : PAINT.cream, FLAT, { at: [0, 0.03 + i * 0.045, 0] })
    return
  }
  p.add(rod([0, 0.035, 0.3], [0, 0.035, -0.12], 0.026, 0.022), PAINT.wood)
  if (kind === 'mallet') p.add(board(0.3, 0.13, 0.13), color, FLAT, { at: [0, 0.066, -0.18] })
  else if (kind === 'saw') p.add(plate([[0, 0.05], [0.13, 0.05], [0.09, 0.55], [0.03, 0.6], [0, 0.55]], 0.02).rotateX(-Math.PI / 2), color, FLAT, { at: [-0.06, 0.035, 0] })
  else p.add(plate([[-0.05, 0], [0.05, 0], [0.06, 0.1], [0.12, 0.14], [0.12, 0.28], [0.045, 0.2], [-0.045, 0.2], [-0.12, 0.28], [-0.12, 0.14], [-0.06, 0.1]], 0.05).rotateX(-Math.PI / 2), color, FLAT, { at: [0, 0.035, -0.06] })
}

/** Goods heaped over a round opening of the given radius, their middle at y = 0. */
export function heap(a: Assembly, goods: Goods, radius: number, rng: Rng): void {
  const ring = (n: number, r: number, y: number, put: (at: Vec, i: number, turn: number) => void): void => {
    for (let i = 0; i < n; i++) {
      const t = ((i + rng.range(0, 0.3)) / n) * Math.PI * 2
      put([Math.sin(t) * r, y, Math.cos(t) * r], i, t)
    }
  }
  if (goods === 'fruit') {
    const kinds: FruitKind[] = rng.shuffle(['orange', 'pomegranate', 'orange', 'fig'])
    const r = radius * 0.33
    ring(6, radius * 0.64, -r * 0.7, (at, i) => fruit(a, kinds[i % 4] as FruitKind, at, r))
    ring(3, radius * 0.32, r * 0.45, (at, i) => fruit(a, kinds[(i + 1) % 4] as FruitKind, at, r))
    fruit(a, kinds[0] as FruitKind, [0, r * 1.7, 0], r * 0.9)
  } else if (goods === 'cloth') {
    // Rolls lean outwards and show their coiled ends; one length has slipped over the rim.
    const dyes = rng.shuffle(DYES)
    ring(4, radius * 0.42, -0.2, ([x, y, z], i, t) => {
      const p = a.within({ at: [x, y, z], turn: [Math.cos(t) * 0.36, 0, -Math.sin(t) * 0.36] })
      const [r, h] = [radius * 0.32, radius * (1.5 + (i % 2) * 0.4)]
      p.add(new THREE.CylinderGeometry(r, r, h, 14), dyes[i] as string, CLOTH, { at: [0, h / 2, 0] })
      p.add(new THREE.CylinderGeometry(r * 1.04, r * 1.04, h * 0.1, 14), PAINT.cream, CLOTH, { at: [0, h * 0.84, 0] })
      p.add(new THREE.CylinderGeometry(r * 0.66, r * 0.66, 0.012, 14), PAINT.cream, FLAT, { at: [0, h, 0] })
      p.add(new THREE.CylinderGeometry(r * 0.3, r * 0.3, 0.024, 10), dyes[i] as string, FLAT, { at: [0, h, 0] })
    })
    const path = [[0.1, 0.1], [0.5, 0.13], [1.0, 0.11], [1.24, 0.07], [1.33, -0.05], [1.32, -0.22], [1.36, -0.5], [1.34, -0.72], [1.38, -0.8]] as const
    a.add(
      surface(
        (u, v) => {
          const [out, y] = path[Math.round(v * 8)] as readonly [number, number]
          return [(u - 0.5) * radius * (1.05 + 0.1 * v), y * radius, out * radius + 0.012 * Math.sin(u * 9) * v]
        },
        6,
        8,
      ),
      (_, f) => (cellOf(f, 6)[1] === 6 ? PAINT.gold : cellOf(f, 6)[1] === 7 ? PAINT.cream : (dyes[4] as string)),
      CLOTH,
      { turn: [0, 0.5, 0] },
    )
  } else if (goods === 'pottery') {
    ring(3, radius * 0.45, -0.12, ([x, y, z], i, t) => pot(a, { at: [x, y, z], turn: [Math.cos(t) * 0.3, 0, -Math.sin(t) * 0.3] }, (['flask', 'round', 'tall'] as const)[i] as JarShape, radius * 1.3, [PAINT.terracotta, PAINT.jade, PAINT.cream][i] as string, [PAINT.gold, PAINT.bone, PAINT.coral][i] as string))
  } else if (goods === 'tools') {
    // Heads up and facing out: spade, mallet, pick, saw and a rolled plan.
    const heads: ReadonlyArray<(p: Assembly, h: number) => void> = [
      (p, h) => p.add(plate([[-0.05, 0], [0.05, 0], [0.14, 0.04], [0.15, 0.17], [0.1, 0.29], [0, 0.35], [-0.1, 0.29], [-0.15, 0.17], [-0.14, 0.04]], 0.04), PAINT.azure, FLAT, { at: [0, h - 0.03, 0] }),
      (p, h) => p.add(board(0.32, 0.17, 0.17), PAINT.crimson, FLAT, { at: [0, h + 0.04, 0] }),
      (p, h) => p.add(crescent(0.21, 0.07), PAINT.gold, FLAT, { at: [0, h - 0.12, 0], turn: [0, 0, Math.PI] }),
      (p, h) => p.add(plate([[-0.07, 0], [0.05, 0], [0.1, 0.05], [0.05, 0.1], [0.1, 0.15], [0.05, 0.2], [0.1, 0.25], [0.05, 0.3], [0.05, 0.4], [-0.07, 0.36]], 0.03), PAINT.bone, FLAT, { at: [0, h - 0.04, 0] }),
      (p, h) => {
        p.add(rod([0, h - 0.3, 0], [0, h + 0.22, 0], 0.075, 0.075, 12), PAINT.bone)
        p.add(rod([0, h + 0.02, 0], [0, h + 0.09, 0], 0.082, 0.082, 12), PAINT.crimson)
      },
    ]
    ring(5, radius * 0.5, -0.22, ([x, y, z], i, t) => {
      const p = a.within({ at: [x, y, z], turn: [Math.cos(t) * 0.3, 0, -Math.sin(t) * 0.3] }).within({ turn: [0, t, 0] })
      const h = radius * (1.25 + ((i * 2) % 5) * 0.12)
      p.add(rod([0, 0, 0], [0, h, 0], 0.032), PAINT.wood)
      heads[i]?.(p, h)
    })
  } else if (goods === 'books') {
    // A pile that fills the basket to the rim, with one left open on top and one stuck in behind.
    const dyes = rng.shuffle(DYES)
    const turn = rng.range(-0.3, 0.3)
    book(a, { at: [0.02, -0.02, 0.02], turn: [0, turn, 0.03] }, dyes[0] as string, radius * 1.4, 0.13, radius * 1.05)
    book(a, { at: [-0.02, 0.11, 0.04], turn: [0.02, turn + 1.2, 0] }, dyes[1] as string, radius * 1.2, 0.11, radius * 0.95)
    openBook(a, { at: [0, 0.23, 0.05], turn: [0.06, turn - 0.35, 0.05] }, dyes[2] as string, radius * 1.45, radius * 0.95)
    book(a, { at: [radius * 0.36, -0.06, -radius * 0.62], turn: [0, 0.2, Math.PI / 2 - 0.12] }, dyes[3] as string, radius * 1.25, 0.1, radius * 0.6)
  } else {
    // Every other fish went in head first.
    ring(6, radius * 0.5, 0, (at, i, t) => {
      const dive = i % 2
      const p = a.within({ at, turn: [0, t, 0] }).within({ turn: [dive ? 0.5 : 0.34, 0, 0] })
      fish(p, { at: [0, radius * (dive ? 0.62 : 0.3), 0], turn: [0, Math.PI / 2, dive ? -Math.PI / 2 : Math.PI / 2] }, dive ? PAINT.azure : PAINT.coral, PAINT.bone, radius * 1.8)
    })
  }
}
