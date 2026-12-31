import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { CLOTH, FLAT, still, TIMBER, type Assembly, type Fit, type Vec } from './craft'
import { arc, board, cellOf, feather, hoop, pillow, plate, rod, surface, thrown, tube } from './forms'
import { book, DYES, fold } from './goods'

/** Everything with legs stands on round pads, because the floor is sand. */
export function pad(a: Assembly, x: number, z: number, color: string, radius = 0.09): void {
  a.add(thrown([[radius * 0.9, -0.12], [radius, 0], [radius, 0.03], [radius * 0.45, 0.065], [0, 0.07]], 14, 0.5), color, FLAT, { at: [x, 0, z] })
}

/** A strip of cloth laid over an edge: `path` lists [z, y] from the front hem to the back hem. */
function runner(a: Assembly, x: number, width: number, path: ReadonlyArray<readonly [number, number]>, color: string, trim: string): void {
  const rows = path.length - 1
  a.add(
    surface(
      (u, v) => {
        const [z, y] = path[Math.round(v * rows)] as readonly [number, number]
        return [x + (0.5 - u) * width, y, z]
      },
      5,
      rows,
    ),
    (_, f) => {
      const [i, j] = cellOf(f, 5)
      return j === 0 || j === rows - 1 || i === 0 || i === 4 ? trim : color
    },
    CLOTH,
  )
}

export interface TableOptions {
  width?: number
  depth?: number
  round?: boolean
  color?: string
  trim?: string
}

/** Table, 0.8 m high: boards on trestles with a cloth thrown over, or a round top on one turned leg. */
export function table({ width = 1.7, depth = 0.85, round = false, color = PAINT.wood, trim = PAINT.turquoise }: TableOptions = {}): Prop {
  const r = width / 2
  return still('table', { width, depth, round, color, trim }, [round ? { x: 0, z: 0, radius: r, top: 0.8, walkable: true } : { x: 0, z: 0, half: [r, depth / 2], top: 0.8, walkable: true }], (a) => {
    if (round) {
      a.add(thrown([[r * 0.9, 0.72], [r, 0.74], [r, 0.8], [0, 0.8]], 32, 0.5), color, TIMBER)
      a.add(thrown([[r + 0.012, 0.73], [r + 0.02, 0.765], [r + 0.012, 0.795]], 32), trim, CLOTH)
      const star = Array.from({ length: 16 }, (_, i) => {
        const t = (i / 16) * Math.PI * 2
        const k = i % 2 ? 0.26 : i % 4 ? 0.5 : 0.72
        return [Math.sin(-t) * r * k, Math.cos(t) * r * k] as const
      })
      a.add(plate(star, 0.012).rotateX(-Math.PI / 2), PAINT.cream, FLAT, { at: [0, 0.8, 0] })
      a.add(thrown([[0.1, 0.1], [0.13, 0.2], [0.065, 0.32], [0.06, 0.45], [0.12, 0.58], [0.2, 0.72]], 16), trim)
      a.add(hoop(0.075, 0.03, 6, 16), PAINT.gold, FLAT, { at: [0, 0.4, 0] })
      for (let i = 0; i < 3; i++) {
        const leg = a.within({ turn: [0, (i * Math.PI * 2) / 3 + 0.5, 0] })
        const reach = Math.min(0.62, r * 0.75)
        leg.add(tube([[0, 0.2, 0], [0, 0.22, reach * 0.5], [0, 0.1, reach * 0.9], [0, 0.03, reach]], (t) => 0.06 - 0.02 * t, 8), trim)
        pad(leg, 0, reach, PAINT.bark)
      }
      return
    }
    const boards = 4
    const lengths = [0.95, 1, 0.985, 0.93]
    for (let i = 0; i < boards; i++) {
      const z = ((i + 0.5) / boards - 0.5) * depth
      a.add(board(width * (lengths[i] as number), 0.065, depth / boards - 0.004, 0.006), i === 2 ? PAINT.clay : color, FLAT, { at: [(i % 2 ? 1 : -1) * width * 0.01, 0.767, z] })
    }
    for (const s of [-1, 1]) {
      const x = s * width * 0.34
      a.add(board(0.1, 0.08, depth * 0.9), PAINT.bark, FLAT, { at: [x, 0.7, 0] })
      for (const f of [-1, 1]) {
        a.add(rod([x, 0.7, f * depth * 0.2], [x + s * 0.06, 0.02, f * depth * 0.42], 0.045, 0.04), trim)
        pad(a, x + s * 0.06, f * depth * 0.42, PAINT.bark)
      }
      a.add(rod([x + s * 0.035, 0.3, -depth * 0.33], [x + s * 0.035, 0.3, depth * 0.33], 0.03), trim)
    }
    a.add(rod([-width * 0.36, 0.3, 0], [width * 0.36, 0.3, 0], 0.03), PAINT.crimson)
    const e = depth / 2 + 0.012
    runner(a, -width * 0.16, 0.42, [[e + 0.015, 0.42], [e + 0.01, 0.5], [e, 0.76], [e - 0.03, 0.81], [0.1, 0.812], [-0.1, 0.812], [0.03 - e, 0.81], [-e, 0.76], [-e - 0.01, 0.6], [-e - 0.015, 0.52]], PAINT.coral, PAINT.gold)
  })
}

/** Bench cut from the runner of an old skiff: the ends still curl up. */
export function bench({ width = 1.8, color = PAINT.wood, trim = PAINT.coral }: { width?: number; color?: string; trim?: string } = {}): Prop {
  const h = width / 2
  return still('bench', { width, color, trim }, [{ x: 0, z: 0, half: [h * 0.92, 0.2], top: 0.45, walkable: true }], (a) => {
    const path: Vec[] = [[-h - 0.03, 0.66, 0], [-h - 0.1, 0.57, 0], [-h, 0.46, 0], [-h * 0.75, 0.42, 0], [0, 0.415, 0], [h * 0.75, 0.42, 0], [h, 0.46, 0], [h + 0.1, 0.57, 0], [h + 0.03, 0.66, 0]]
    const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)))
    const line = curve.getPoints(28)
    const under = line.map((p, i) => {
      const t = curve.getTangent(i / 28)
      return [p.x + t.y * 0.07, p.y - t.x * 0.07] as const
    })
    a.add(plate([...under, ...line.map((p) => [p.x, p.y + 0.03] as const).reverse()], 0.4), color)
    for (const s of [-1, 1]) {
      a.add(new THREE.CylinderGeometry(0.055, 0.055, 0.44, 12).rotateX(Math.PI / 2), trim, FLAT, { at: [s * (h + 0.015), 0.69, 0] })
      const x = s * h * 0.62
      a.add(plate([[-0.2, -0.3], [-0.05, -0.3], [-0.05, 0.02], ...arc(0, 0.02, 0.05, Math.PI, 0, 6), [0.05, -0.3], [0.2, -0.3], [0.13, 0.38], [-0.13, 0.38]], 0.09).rotateY(Math.PI / 2), trim, FLAT, { at: [x, 0, 0] })
    }
    a.add(rod([-h * 0.62, 0.22, 0], [h * 0.62, 0.22, 0], 0.03), PAINT.bark)
    fold(a, { at: [h * 0.36, 0.44, 0], turn: [0, 0.06, 0] }, PAINT.turquoise, 0.5, 0.07, 0.36)
  })
}

/** Low stool: three crossed legs and a fat cushion. */
export function stool({ color = PAINT.gold, trim = PAINT.plum }: { color?: string; trim?: string } = {}): Prop {
  return still('stool', { color, trim }, [{ x: 0, z: 0, radius: 0.26, top: 0.47, walkable: true }], (a) => {
    for (let i = 0; i < 3; i++) {
      const t = (i / 3) * Math.PI * 2 + 0.4
      a.add(rod([Math.sin(t) * 0.27, 0.02, Math.cos(t) * 0.27], [-Math.sin(t + 0.5) * 0.19, 0.36, -Math.cos(t + 0.5) * 0.19], 0.035), PAINT.wood)
      pad(a, Math.sin(t) * 0.27, Math.cos(t) * 0.27, PAINT.bark, 0.065)
    }
    a.add(hoop(0.075, 0.028, 6, 14), PAINT.crimson, FLAT, { at: [0, 0.2, 0] })
    a.add(thrown([[0.2, 0.33], [0.27, 0.35], [0.29, 0.4], [0.27, 0.45], [0.2, 0.475], [0.05, 0.47], [0, 0.455]], 22, 1), (c) => (Math.floor((Math.atan2(c.x, c.z) / Math.PI) * 4 + 8) % 2 ? color : trim), CLOTH)
    a.add(new THREE.SphereGeometry(0.04, 10, 6), PAINT.crimson, FLAT, { at: [0, 0.465, 0] })
  })
}

/** Folding sling chair with a high striped back; the sitter looks along +z. */
export function chair({ color = PAINT.coral, trim = PAINT.cream }: { color?: string; trim?: string } = {}): Prop {
  const solids = [{ x: 0, z: 0.05, half: [0.33, 0.3] as const, top: 0.47, walkable: true }, { x: 0, z: -0.34, half: [0.33, 0.09] as const, top: 1.2 }]
  return still('chair', { color, trim }, solids, (a) => {
    for (const s of [-1, 1]) {
      const x = s * 0.32
      a.add(tube([[x, 0.02, 0.36], [x, 0.24, 0.16], [x, 0.44, -0.12], [x, 0.76, -0.3], [x, 1.16, -0.4], [x, 1.26, -0.47]], 0.034, 8), PAINT.wood)
      a.add(tube([[x * 0.9, 0.02, -0.34], [x * 0.9, 0.2, -0.14], [x * 0.9, 0.38, 0.14], [x * 0.9, 0.5, 0.36]], 0.034, 8), PAINT.wood)
      pad(a, x, 0.36, PAINT.bark, 0.08)
      pad(a, x * 0.9, -0.34, PAINT.bark, 0.08)
      a.add(new THREE.SphereGeometry(0.055, 10, 8), PAINT.gold, FLAT, { at: [x, 1.29, -0.49] })
    }
    for (const [y, z] of [[0.5, 0.35], [1.14, -0.4], [0.3, 0.05]] as const) a.add(rod([-0.36, y, z], [0.36, y, z], 0.03), PAINT.bark)
    const seat = new THREE.CatmullRomCurve3([[0.3, 0.36], [0.51, 0.39], [0.44, 0.24], [0.4, 0.02], [0.47, -0.17], [0.75, -0.29], [1.17, -0.42], [1.13, -0.46]].map(([y, z]) => new THREE.Vector3(0, y, z))).getPoints(14)
    a.add(
      surface((u, v) => {
        const p = seat[Math.round(v * 14)] as THREE.Vector3
        return [(u - 0.5) * 0.58, p.y - 0.03 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v), p.z]
      }, 7, 14),
      (_, f) => (cellOf(f, 7)[0] % 2 ? color : trim),
      CLOTH,
    )
    a.add(pillow(0.42, 0.2, 0.13, 0.4), PAINT.turquoise, CLOTH, { at: [0, 0.99, -0.31], turn: [-0.25, 0, 0] })
  })
}

export interface RugOptions {
  width?: number
  depth?: number
  /** Ground, border, first and second figure colour. */
  colors?: readonly [string, string, string, string]
}

/** Woven rug: stepped lozenges in a toothed border, fringed at both ends, one corner turned up. */
export function rug({ width = 2.6, depth = 1.7, colors = [PAINT.crimson, PAINT.cream, PAINT.navy, PAINT.gold] }: RugOptions = {}): Prop {
  return still('rug', { width, depth, colors }, [], (a) => {
    const [ground, border, one, two] = colors
    const columns = Math.max(9, Math.round(width / 0.1) | 1)
    const rows = Math.max(7, Math.round(depth / 0.1) | 1)
    const medal = Math.max(5, rows - 5)
    const figures = Math.max(1, Math.round((columns - 5) / (medal + 1)))
    const lift = (u: number, v: number): number => 0.028 + 0.2 * Math.pow(Math.max(0, u + v - 1.72) / 0.28, 2) + 0.012 * Math.sin(u * 9 + v * 4)
    a.add(
      surface(
        (u, v) => {
          const edge = u === 0 || u === 1 || v === 0 || v === 1
          const grid = (t: number, n: number): number => (t === 0 ? 0 : t === 1 ? 1 : (t * (n + 2) - 1) / n)
          const x = grid(u, columns)
          const z = grid(v, rows)
          const turned = 1 - 0.35 * Math.pow(Math.max(0, x + z - 1.72) / 0.28, 2) * 0.2
          return [(x - 0.5) * width * turned, edge ? lift(x, z) - 0.07 : lift(x, z), (z - 0.5) * depth * turned]
        },
        columns + 2,
        rows + 2,
      ),
      (_, f) => {
        const [ci, cj] = cellOf(f, columns + 2)
        const i = Math.max(0, Math.min(columns - 1, ci - 1))
        const j = Math.max(0, Math.min(rows - 1, cj - 1))
        const rim = Math.min(i, j, columns - 1 - i, rows - 1 - j)
        if (rim === 0) return border
        if (rim === 1) return (i + j) % 2 ? border : one
        const span = (columns - 4) / figures
        const cx = (i - 2 + 0.5) % span
        const d = Math.round(Math.abs(cx - span / 2)) + Math.abs(j - (rows - 1) / 2)
        const reach = Math.min(span / 2, (rows - 5) / 2)
        if (d > reach) return ground
        return d > reach - 1 ? border : d > reach - 3 ? one : d > 0.5 ? two : ground
      },
      { ...CLOTH, scale: 0.12, line: 0.4 },
    )
    const tufts = Math.round(depth / 0.13)
    for (const s of [-1, 1]) {
      for (let i = 0; i < tufts; i++) {
        const v = (i + 0.5) / tufts
        const y = lift(s > 0 ? 1 : 0, v)
        a.add(board(0.13, 0.02, 0.05, 0.008), border, FLAT, { at: [s * (width / 2 + 0.05), y - 0.016, (v - 0.5) * depth * 0.97], turn: [0, 0, (y - 0.028) * 3] })
      }
    }
    a.root.traverse((o) => (o.userData['noShadow'] = true))
  })
}

/** Somebody took a door off its hinges, laid it over a trunk and a pile of ledgers, and called it a desk. The writer sits at the back. */
export function desk({ color = PAINT.turquoise, trim = PAINT.ochre }: { color?: string; trim?: string } = {}): Prop {
  return still('desk', { color, trim }, [{ x: 0, z: 0, half: [0.98, 0.42], top: 0.82, walkable: true }], (a) => {
    const w = 1.95
    const d = 0.84
    const outline = [[-w / 2, -d / 2], [w / 2 - d / 2, -d / 2], ...arc(w / 2 - d / 2, 0, d / 2, -Math.PI / 2, Math.PI / 2, 14), [-w / 2, d / 2]] as Array<[number, number]>
    a.add(plate(outline, 0.07).rotateX(-Math.PI / 2), color, TIMBER, { at: [0, 0.78, 0] })
    for (const x of [-0.72, 0.28]) a.add(board(0.13, 0.035, d * 0.98), PAINT.bark, FLAT, { at: [x, 0.822, 0] })
    a.add(hoop(0.085, 0.02, 6, 16), PAINT.gold, FLAT, { at: [0.72, 0.832, 0.24] })
    a.add(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 12), PAINT.gold, FLAT, { at: [0.72, 0.83, 0.33] })
    // Left support: a strapped trunk. Right support: ledgers nobody opens any more.
    a.add(board(0.6, 0.82, 0.72), trim, TIMBER, { at: [-0.58, 0.34, 0] })
    a.add(board(0.64, 0.06, 0.76), PAINT.bark, FLAT, { at: [-0.58, 0.52, 0] })
    for (const x of [-0.76, -0.4]) a.add(board(0.08, 0.8, 0.78), PAINT.crimson, FLAT, { at: [x, 0.35, 0] })
    a.add(board(0.12, 0.14, 0.05), PAINT.gold, FLAT, { at: [-0.58, 0.5, 0.39] })
    const ledgers = [PAINT.plum, PAINT.cream, PAINT.azure, PAINT.coral, PAINT.moss]
    let y = -0.05
    ledgers.forEach((c, i) => {
      const h = [0.18, 0.13, 0.19, 0.14, 0.16][i] as number
      book(a, { at: [0.5 + (i % 2) * 0.03, y, (i % 3) * 0.02 - 0.02], turn: [0, Math.PI / 2 + ((i * 7) % 5) * 0.06 - 0.12, 0] }, c, 0.56, h, 0.66)
      y += h
    })
    openBook(a.fine(), { at: [-0.05, 0.835, -0.08], turn: [0, Math.PI + 0.12, 0] }, PAINT.crimson)
    a.add(thrown([[0, 0], [0.085, 0], [0.1, 0.05], [0.06, 0.11], [0.065, 0.14], [0.04, 0.14]], 14), PAINT.night, FLAT, { at: [0.46, 0.82, -0.2] })
    a.add(feather(0.72, 0.2, 0.34), PAINT.coral, CLOTH, { at: [0.46, 0.9, -0.2], turn: [0.1, 0.5, -0.12] })
    a.add(board(0.26, 0.012, 0.34, 0.004), PAINT.bone, FLAT, { at: [-0.5, 0.825, 0.12], turn: [0, 0.3, 0] })
    a.add(board(0.26, 0.012, 0.34, 0.004), PAINT.rose, FLAT, { at: [-0.44, 0.835, 0.08], turn: [0, -0.1, 0] })
  })
}

/** An open book with two swelling pages, read from +z. */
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
    )
    for (let i = 0; i < 3; i++) p.add(board(width * (i === 2 ? 0.2 : 0.32), 0.006, 0.022, 0.001), PAINT.slate, FLAT, { at: [s * width * 0.26 - (i === 2 ? 0.05 : 0), 0.073, -depth * 0.24 + i * depth * 0.2], turn: [0, 0, -s * 0.1] })
  }
}

/** Sleeping mat with a turned-down blanket and a bolster; the head lies towards -z. */
export function bedroll({ color = PAINT.azure, trim = PAINT.cream }: { color?: string; trim?: string } = {}): Prop {
  return still('bedroll', { color, trim }, [], (a) => {
    a.add(pillow(0.92, 0.17, 2.0, 0.92), PAINT.ochre, CLOTH, { at: [0, 0.035, 0] })
    a.add(
      surface(
        (u, v) => {
          const x = (u - 0.5) * 2
          const side = Math.pow(Math.abs(x), 9)
          return [x * (0.55 - 0.02 * side), 0.15 - side * 0.17 + 0.05 * Math.sin(Math.PI * u) * (1 - v * 0.4) + 0.012 * Math.sin(v * 17 + x * 2) * (1 - side), -0.28 + v * 1.32]
        },
        14,
        12,
      ),
      (_, f) => {
        const row = cellOf(f, 14)[1]
        return row < 2 ? trim : row % 4 === 3 ? PAINT.gold : color
      },
      CLOTH,
    )
    a.add(new THREE.CylinderGeometry(0.12, 0.12, 0.78, 16).rotateZ(Math.PI / 2), PAINT.crimson, CLOTH, { at: [0, 0.2, -0.76] })
    for (const s of [-1, 1]) {
      a.add(new THREE.CylinderGeometry(0.125, 0.125, 0.07, 16).rotateZ(Math.PI / 2), trim, CLOTH, { at: [s * 0.33, 0.2, -0.76] })
      a.add(new THREE.SphereGeometry(0.05, 8, 6), PAINT.gold, FLAT, { at: [s * 0.41, 0.2, -0.76] })
    }
    a.add(new THREE.CylinderGeometry(0.15, 0.15, 1.0, 16).rotateZ(Math.PI / 2), color, CLOTH, { at: [0, 0.14, 1.02] })
    for (const s of [-1, 1]) a.add(new THREE.CylinderGeometry(0.16, 0.16, 0.06, 16).rotateZ(Math.PI / 2), PAINT.bark, FLAT, { at: [s * 0.28, 0.14, 1.02] })
  })
}

/** Rack of diamond pigeonholes, stuffed with scrolls. */
export function scrollRack({ seed = 1, color = PAINT.jade, trim = PAINT.gold }: { seed?: number; color?: string; trim?: string } = {}): Prop {
  return still('scrollRack', { seed, color, trim }, [{ x: 0, z: 0, half: [0.8, 0.24], top: 1.85 }], (a) => {
    const rng = createRng(seed)
    const w = 1.44
    const h = 1.44
    const low = 0.22
    const c = w / 2
    a.add(board(w + 0.04, h, 0.05), PAINT.bark, FLAT, { at: [0, low + h / 2, -0.19] })
    for (const s of [-1, 1]) {
      a.add(board(0.09, h + 0.5, 0.46), color, TIMBER, { at: [s * (w / 2 + 0.03), low + h / 2 - 0.17, 0] })
      a.add(board(0.17, 0.08, 0.54), PAINT.bark, FLAT, { at: [s * (w / 2 + 0.03), 0.03, 0] })
    }
    a.add(board(w + 0.1, 0.07, 0.46), color, FLAT, { at: [0, low, 0] })
    a.add(board(w + 0.3, 0.08, 0.54), trim, FLAT, { at: [0, low + h + 0.03, 0] })
    a.add(plate([[-0.42, 0], [0.42, 0], ...arc(0, 0, 0.3, 0.25, Math.PI - 0.25, 10)], 0.08), color, FLAT, { at: [0, low + h + 0.07, 0] })
    // Slats run corner to corner; scrolls roll down into the lowest corner of every diamond.
    for (const s of [-1, 1]) {
      for (let k = -1; k <= 1; k++) {
        const shift = k * c
        const from = Math.max(-w / 2, -h / 2 - shift)
        const to = Math.min(w / 2, h / 2 - shift)
        const mid = (from + to) / 2
        a.add(board((to - from) * Math.SQRT2, 0.045, 0.38, 0.004), color, FLAT, { at: [s * mid, low + h / 2 + mid + shift, 0], turn: [0, 0, (s * Math.PI) / 4] })
      }
    }
    const dyes = rng.shuffle(DYES)
    let count = 0
    const lay = (x: number, y: number): void => {
      const r = rng.range(0.076, 0.088)
      const out = rng.range(0.2, 0.32)
      const dye = dyes[count++ % dyes.length] as string
      const p = a.fine().within({ at: [x, low + h / 2 + y, out] })
      p.add(new THREE.CylinderGeometry(r, r, 0.36, 12).rotateX(Math.PI / 2), PAINT.bone, FLAT, { at: [0, 0, -0.18] })
      p.add(new THREE.CylinderGeometry(r * 1.08, r * 1.08, 0.09, 12).rotateX(Math.PI / 2), dye, FLAT, { at: [0, 0, -0.03] })
      p.add(new THREE.CylinderGeometry(r * 0.4, r * 0.4, 0.09, 8).rotateX(Math.PI / 2), PAINT.gold, FLAT, { at: [0, 0, 0.04] })
    }
    const pile = [[0, -0.21], [-0.1, -0.1], [0.1, -0.1], [0, 0.0]] as const
    for (const [x, y] of [[-c / 2, 0], [c / 2, 0], [0, -c / 2], [0, c / 2]] as const) for (const [dx, dy] of pile.slice(0, rng.int(2, 4))) lay(x + dx, y + dy)
    for (const s of [-1, 1]) {
      for (const dx of [-0.17, 0, 0.17]) if (rng.chance(0.75)) lay((s * c) / 2 + dx, -h / 2 + 0.115)
      if (rng.chance(0.6)) lay((s * c) / 2, h / 2 - 0.21)
      for (const y of [-c / 2, c / 2]) if (rng.chance(0.6)) lay(s * (w / 2 - 0.1), y - 0.1)
    }
  })
}

/** Pile of heavy books, the top one left open. */
export function bookStack({ seed = 1 }: { seed?: number } = {}): Prop {
  const rng = createRng(seed)
  const covers = rng.shuffle(DYES)
  const heights = Array.from({ length: rng.int(4, 5) }, () => rng.range(0.12, 0.19))
  const top = heights.reduce((sum, h) => sum + h, 0)
  return still('bookStack', { seed }, [{ x: 0, z: 0, half: [0.26, 0.31], top: top + 0.08, walkable: true }], (a) => {
    let y = 0
    heights.forEach((h, i) => {
      book(a, { at: [rng.range(-0.03, 0.03), y, rng.range(-0.02, 0.02)], turn: [0, Math.PI / 2 + rng.range(-0.28, 0.28) + (i % 3 === 1 ? Math.PI : 0), 0] }, covers[i] as string, rng.range(0.42, 0.5), h, rng.range(0.56, 0.64))
      y += h
    })
    openBook(a, { at: [0.02, y, 0], turn: [0, rng.range(-0.4, 0.4), 0] }, covers[7] as string, 0.62, 0.44)
    a.add(board(0.05, 0.006, 0.2, 0.002), PAINT.crimson, CLOTH, { at: [0.02, y + 0.03, 0.28], turn: [0.5, 0, 0] })
  })
}
