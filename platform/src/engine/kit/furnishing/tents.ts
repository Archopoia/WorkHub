import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import type { LocalSolid, Prop } from '@/engine/kit/prop'
import { CANVAS, FLAT, still, TIMBER, type Assembly, type Painter, type Vec } from './craft'
import { arc, board, cellOf, cord, crescent, curve, feather, hoop, pillow, plate, rod, stone, sunburst, surface, thrown, tube } from './forms'
import { pad } from './furniture'

/** The four ways to put a roof of cloth over somebody. */
export type TentStyle = 'bell' | 'ridge' | 'sail' | 'yurt'

/** Which tent, how large and in which colours. */
export interface TentOptions {
  /** `bell` and `ridge` can be entered from +z, `sail` is an open sun roof, `yurt` stays closed. */
  style?: TentStyle
  /** Half the width of the footprint, metres. */
  radius?: number
  color?: string
  trim?: string
}

/** Somewhere to sleep, trade or wait for the wind to drop. */
export function tent({ style = 'bell', radius = 2.4, color = PAINT.cream, trim = PAINT.coral }: TentOptions = {}): Prop {
  return { bell, ridge, sail, yurt }[style](radius, color, trim)
}

/** A wall of boxes around a circle, open where the door is. */
function ringWall(radius: number, height: number, door: number, sides = 14): LocalSolid[] {
  const step = (Math.PI * 2 - door * 2) / sides
  return Array.from({ length: sides }, (_, i) => {
    const a = door + (i + 0.5) * step
    return { x: Math.sin(a) * radius, z: Math.cos(a) * radius, half: [radius * Math.tan(step / 2), 0.1] as const, yaw: a, top: height }
  })
}

function peg(a: Assembly, x: number, z: number): void {
  const l = Math.hypot(x, z)
  a.add(rod([x * (1 + 0.1 / l), 0.2, z * (1 + 0.1 / l)], [x * (1 - 0.12 / l), -0.25, z * (1 - 0.12 / l)], 0.035, 0.02, 6), PAINT.crimson)
}

/** A guy rope down to its peg: stout enough to keep its colour between its contours, too thin to cast a clean shadow. */
function guy(a: Assembly, from: Vec, to: Vec): void {
  a.add(cord(from, to, 0.035, 0.027, 4), PAINT.bone).userData['noShadow'] = true
}

/** The bell tent wears a hat: a brim over the walls, a hat band, and a tip that has gone soft and carries a little bell. */
function bell(R: number, color: string, trim: string): Prop {
  const wall = 2
  const roof = R * 0.92 + 0.35
  const door = 0.68 / R
  const gores = 12
  return still('tent:bell', { R, color, trim }, [...ringWall(R * 0.98, wall, door), { x: 0, z: 0, radius: 0.09, top: wall + roof * 0.6 }], (a) => {
    // Walls: panels that belly out a little between their seams.
    const around = (u: number, from: number, to: number): number => from + (to - from) * u
    a.add(
      surface(
        (u, v) => {
          const t = around(u, door, Math.PI * 2 - door)
          const r = R * (0.955 + 0.045 * v) + 0.05 * Math.abs(Math.sin((u * (gores - 1) * Math.PI) / 1)) * Math.sin(Math.PI * Math.min(1, v * 1.1))
          return [Math.sin(t) * r, wall - v * (wall + 0.35), Math.cos(t) * r]
        },
        (gores - 1) * 4,
        5,
      ),
      (_, f) => {
        const [column, row] = cellOf(f, (gores - 1) * 4)
        return row === 4 ? trim : Math.floor(column / 4) % 2 ? color : row === 0 ? trim : color
      },
      CANVAS,
    )
    // The crown, leaning over at the top.
    const crown = (t: number): readonly [radius: number, y: number, dx: number, dz: number] => {
      const lean = Math.max(0, t - 0.45) / 0.55
      return [R * 1.0 * Math.pow(1 - t, 1.28) * (1 - 0.16 * Math.sin(Math.PI * t)) + 0.05, wall + roof * (t - 0.13 * lean * lean * lean), R * 0.34 * lean * lean, R * 0.07 * lean * lean]
    }
    const skin = (from: number, to: number, lift: number, rows: number, paint: string | Painter): void => {
      a.add(
        surface(
          (u, v) => {
            const [r, y, dx, dz] = crown(to + (from - to) * v)
            const seam = 1 + 0.035 * Math.abs(Math.sin(u * gores * Math.PI))
            const t = u * Math.PI * 2 + Math.PI / gores
            return [Math.sin(t) * (r * seam + lift) + dx, y, Math.cos(t) * (r * seam + lift) + dz]
          },
          gores * 3,
          rows,
        ),
        paint,
        CANVAS,
      )
    }
    skin(0, 1, 0, 13, (_, f) => (Math.floor(cellOf(f, gores * 3)[0] / 3) % 2 ? trim : color))
    skin(0.075, 0.19, 0.03, 2, PAINT.crimson)
    // The brim shades the walls; its edge is cut in scallops.
    a.add(
      surface(
        (u, v) => {
          const t = u * Math.PI * 2
          const r = R * 0.93 + v * 0.62
          const dip = v > 0.9 ? 0.13 * Math.abs(Math.sin(u * gores * 1.5 * Math.PI)) : 0
          return [Math.sin(t) * r, wall + 0.12 - 0.34 * v * v - dip, Math.cos(t) * r]
        },
        72,
        4,
      ),
      (_, f) => (cellOf(f, 72)[1] === 3 ? trim : color),
      CANVAS,
    )
    const [, tipY, tipX, tipZ] = crown(1)
    a.add(new THREE.SphereGeometry(0.17, 14, 10), PAINT.gold, FLAT, { at: [tipX + 0.05, tipY - 0.12, tipZ] })
    a.add(board(0.2, 0.035, 0.05), PAINT.night, FLAT, { at: [tipX + 0.05, tipY - 0.19, tipZ + 0.155] })
    // Curtains tied back on both sides of the door.
    for (const s of [-1, 1]) {
      const edge = Math.sin(door) * R * 0.97
      const z = Math.cos(door) * R * 0.97
      a.add(
        surface(
          (u, v) => {
            const tie = 0.56
            const open = v < tie ? 0.98 - 0.76 * Math.sin((v / tie) * Math.PI * 0.5) : 0.22 + 0.22 * Math.sin(((v - tie) / (1 - tie)) * Math.PI * 0.5)
            const x = edge * (1 - open * (s > 0 ? 1 - u : u)) + 0.04
            return [s * x, wall - 0.02 - v * (wall + 0.12), z + 0.07 + 0.05 * Math.sin(u * 9) * (0.3 + v)]
          },
          6,
          10,
        ),
        (_, f) => (cellOf(f, 6)[0] === (s > 0 ? 0 : 5) ? PAINT.gold : trim),
        CANVAS,
      )
      a.add(hoop(0.13, 0.035, 6, 14), PAINT.crimson, FLAT, { at: [s * (edge - 0.02), wall * 0.42, z + 0.07], turn: [0, 0, s * 0.35] })
      a.add(rod([s * edge, -0.6, z], [s * edge, wall + 0.05, z - 0.05], 0.05, 0.045), PAINT.wood)
    }
    for (let i = 0; i < 8; i++) {
      const t = ((i + 0.5) / 8) * Math.PI * 2
      const [x, z] = [Math.sin(t), Math.cos(t)]
      guy(a, [x * (R + 0.42), wall - 0.18, z * (R + 0.42)], [x * (R + 1.15), 0.14, z * (R + 1.15)])
      peg(a, x * (R + 1.15), z * (R + 1.15))
    }
    // Inside: the pole, a round mat and a lamp somebody forgot to put out.
    a.add(rod([0, -0.6, 0], [0, wall + roof * 0.62, 0], 0.075, 0.05, 10), PAINT.wood)
    a.add(thrown([[R * 0.72, -0.1], [R * 0.72, 0.025], [0, 0.03]], 26), PAINT.crimson, CANVAS)
    a.add(thrown([[R * 0.6, 0.0], [R * 0.6, 0.034], [0, 0.038]], 26), PAINT.gold, CANVAS)
    a.add(thrown([[R * 0.53, 0.0], [R * 0.53, 0.042], [0, 0.046]], 26), PAINT.turquoise, CANVAS)
    a.add(pillow(0.7, 0.26, 0.45, 0.6), PAINT.gold, CANVAS, { at: [-R * 0.42, 0.14, -R * 0.52], turn: [0, 0.6, 0] })
    a.add(pillow(0.62, 0.24, 0.42, 0.6), PAINT.plum, CANVAS, { at: [R * 0.36, 0.14, -R * 0.56], turn: [0, -0.5, 0] })
  })
}

/** The ridge tent hangs over the keel of a skiff, whose prow still looks ahead. */
function ridge(R: number, color: string, trim: string): Prop {
  const half = R * 0.92
  const long = R * 1.2
  const height = R * 0.5 + 1.55
  const side = half * 0.74
  const solids: LocalSolid[] = [-1, 1].map((s) => ({ x: s * (side + 0.3), z: 0, half: [0.3, long] as const, top: 1.3 }))
  solids.push({ x: 0, z: -long + 0.05, half: [side, 0.12], top: 1.8 })
  return still('tent:ridge', { R, color, trim }, solids, (a) => {
    const bays = 7
    // The cloth hangs from the keel to a low wall and dips between the ribs.
    const drape: ReadonlyArray<readonly [number, number]> = [[0, 1], [0.1, 0.87], [0.26, 0.69], [0.45, 0.515], [0.66, 0.36], [0.86, 0.235], [0.93, 0.19], [0.985, 0.06], [1, -0.1]]
    const lift = (z: number): number => 0.16 * Math.pow(z / long, 2) + 0.1 * Math.max(0, z / long)
    const skin = (s: number, v: number, z: number, out = 0): Vec => {
      const [x, y] = drape[Math.round(v * (drape.length - 1))] as readonly [number, number]
      const sag = 0.055 * Math.abs(Math.sin(((z + long) / (2 * long)) * bays * Math.PI)) * Math.sin(Math.PI * Math.min(1, y * 1.1))
      return [s * (x * half + out), y * (height + lift(z)) - sag + out * 0.6, z]
    }
    for (const s of [-1, 1]) {
      a.add(
        surface((u, v) => skin(s, v, (s > 0 ? 1 - u * 2 : u * 2 - 1) * long), bays * 4, drape.length - 1),
        (_, f) => {
          const [column, row] = cellOf(f, bays * 4)
          return row >= 6 ? trim : Math.floor(column / 4) % 2 ? trim : color
        },
        CANVAS,
      )
      // Door flap folded back against the front.
      a.add(
        surface(
          (u, v) => {
            const [x, y] = drape[Math.round((0.06 + v * 0.9) * (drape.length - 1))] as readonly [number, number]
            return [s * x * half * (1 - u * (0.16 + 0.24 * v)), y * (height + lift(long)), long + 0.04 + 0.12 * Math.sin(Math.PI * u) + 0.02]
          },
          4,
          drape.length - 1,
        ),
        (_, f) => (cellOf(f, 4)[0] === 3 ? PAINT.gold : trim),
        CANVAS,
      )
      for (const z of [-long, long]) {
        const top = height + lift(z)
        a.add(rod([s * half * 1.02, -0.5, z], [-s * 0.2, top + 0.42, z], 0.055, 0.045), PAINT.wood)
      }
      for (const z of [-0.66, 0, 0.66]) {
        guy(a, [s * half * 0.9, height * 0.215, z * long], [s * (half + 0.62), 0.12, z * long * 1.08])
        peg(a, s * (half + 0.62), z * long * 1.08)
      }
    }
    a.add(
      surface(
        (u, v) => {
          const [x, y] = drape[Math.round(v * (drape.length - 1))] as readonly [number, number]
          return [(0.5 - u) * 2 * x * half, y * (height + lift(-long)), -long + 0.06 - 0.06 * Math.sin(Math.PI * u) * v]
        },
        8,
        drape.length - 1,
      ),
      (_, f) => (cellOf(f, 8)[1] >= 6 ? trim : color),
      CANVAS,
    )
    // Keel and prow.
    const keel = curve([[0, height + 0.24, -long - 0.45], [0, height + 0.12, -long * 0.7], [0, height + 0.02, 0], [0, height + 0.24, long * 0.85], [0, height + 0.62, long + 0.5], [0, height + 1.12, long + 0.86], [0, height + 1.42, long + 0.72], [0, height + 1.36, long + 0.48]], 22)
    a.add(tube(keel, (t) => 0.095 - 0.035 * t, 9), PAINT.turquoise)
    for (const z of [-long, long]) a.add(hoop(0.12, 0.05, 6, 14), PAINT.crimson, FLAT, { at: [0, height + lift(z) + 0.08, z], turn: [Math.PI / 2, 0, 0] })
    a.add(new THREE.SphereGeometry(0.11, 12, 8), PAINT.gold, FLAT, { at: [0, height + 1.36, long + 0.42] })
    a.add(rod([0, height + 0.9, long + 0.74], [0, height + 0.62, long + 0.74], 0.016, 0.016, 6), PAINT.night)
    a.add(thrown([[0, -0.36], [0.12, -0.34], [0.16, -0.2], [0.12, -0.06], [0, 0]], 14), PAINT.lemon, FLAT, { at: [0, height + 0.64, long + 0.74] })
    a.add(thrown([[0.17, -0.09], [0.09, 0.02], [0, 0.05]], 14), PAINT.crimson, FLAT, { at: [0, height + 0.64, long + 0.74] })
    // A long mat, and the bed at the back of it.
    a.add(
      surface((u, v) => [(u - 0.5) * half * 1.05, v === 0 || v === 1 ? -0.05 : 0.03, (v - 0.5) * long * 1.8], 1, 11),
      (_, f) => (f >> 1 === 0 || f >> 1 === 10 ? PAINT.crimson : (f >> 1) % 2 ? PAINT.cream : PAINT.crimson),
      CANVAS,
    )
    a.add(pillow(0.95, 0.24, 1.9, 0.85), PAINT.azure, CANVAS, { at: [half * 0.22, 0.12, -long * 0.42] })
    a.add(pillow(0.66, 0.2, 0.36, 0.6), PAINT.gold, CANVAS, { at: [half * 0.22, 0.27, -long * 0.42 - 0.72] })
  })
}

/** The sun roof is a sand skiff's sail, pulled off the boat and stretched between its mast, two oars and a rock. */
function sail(R: number, color: string, trim: string): Prop {
  const low: Vec = [-R * 1.28, 1.72, -R * 0.52]
  const high: Vec = [R * 0.98, R * 0.55 + 3.1, -R * 1.02]
  const left: Vec = [-R * 0.92, 2.2, R * 1.02]
  const right: Vec = [R * 1.16, 2.55, R * 0.9]
  const mast: Vec = [R * 0.22, 0, -R * 0.98]
  const solids: LocalSolid[] = [
    { x: mast[0], z: mast[2], radius: 0.16, top: 4 },
    { x: left[0], z: left[2], radius: 0.1, top: 2.2 },
    { x: right[0], z: right[2], radius: 0.1, top: 2.5 },
    { x: low[0], z: low[2], radius: 0.42, top: 0.75, walkable: true },
    { x: low[0], z: low[2], radius: 0.08, top: 1.8 },
  ]
  return still('tent:sail', { R, color, trim }, solids, (a) => {
    // The yard bows upwards between its ends, the cloth hollows out between yard and oars.
    const yardAt = (t: number): Vec => [low[0] + (high[0] - low[0]) * t, low[1] + (high[1] - low[1]) * t + 0.42 * Math.sin(Math.PI * t), low[2] + (high[2] - low[2]) * t]
    const cloth = (u: number, v: number, drop = 0): Vec => {
      const y = yardAt(0.04 + u * 0.9)
      const front: Vec = [left[0] + (right[0] - left[0]) * u, left[1] + (right[1] - left[1]) * u + 0.16 * Math.sin(Math.PI * u), left[2] + (right[2] - left[2]) * u - 0.34 * Math.sin(Math.PI * u)]
      const hollow = 0.42 * Math.sin(Math.PI * v) * (0.45 + 0.55 * Math.sin(Math.PI * u))
      return [y[0] + (front[0] - y[0]) * v, y[1] + (front[1] - y[1]) * v - hollow - 0.05 * Math.abs(Math.sin(u * 7 * Math.PI)) - drop, y[2] + (front[2] - y[2]) * v]
    }
    a.add(
      surface((u, v) => cloth(u, v), 21, 10),
      (_, f) => {
        const [column, row] = cellOf(f, 21)
        const stripe = Math.floor(column / 3)
        if (stripe === 4 && row > 3 && row < 7) return PAINT.turquoise
        return row === 9 || row === 0 ? trim : stripe % 2 ? trim : color
      },
      CANVAS,
    )
    // Pennons along the front edge.
    a.add(
      surface(
        (u, v) => {
          const p = cloth(u, 1)
          return [p[0], p[1] - v * (0.1 + 0.2 * Math.abs(Math.sin(u * 7 * Math.PI))), p[2] + 0.02]
        },
        42,
        1,
      ),
      (_, f) => (Math.floor(cellOf(f, 42)[0] / 6) % 2 ? color : PAINT.crimson),
      CANVAS,
    )
    a.add(tube(curve([yardAt(-0.03), yardAt(0.25), yardAt(0.5), yardAt(0.75), yardAt(1.02)], 16), (t) => 0.05 + 0.03 * Math.sin(Math.PI * t), 9), PAINT.wood)
    const cross = yardAt(0.67)
    a.add(tube(curve([[mast[0] - 0.12, -0.8, mast[2] - 0.1], [mast[0], 1.6, mast[2]], [cross[0], cross[1], cross[2] - 0.12], [cross[0] + 0.1, cross[1] + 0.85, cross[2] - 0.14]], 12), (t) => 0.1 - 0.045 * t, 10), PAINT.turquoise)
    a.add(hoop(0.13, 0.05, 6, 14), PAINT.crimson, FLAT, { at: [cross[0], cross[1] + 0.02, cross[2] - 0.06], turn: [0.5, 0, -0.5] })
    a.add(crescent(0.24, 0.06), PAINT.gold, FLAT, { at: [cross[0] + 0.1, cross[1] + 1.05, cross[2] - 0.14] })
    // Two oars hold up the front, blades in the air.
    for (const [x, y, z] of [left, right]) {
      const s = Math.sign(x)
      a.add(rod([x + s * 0.3, -0.5, z + 0.3], [x, y + 0.1, z], 0.05, 0.04), PAINT.wood)
      const p = a.within({ at: [x, y + 0.02, z], turn: [-0.11, s * 0.4, s * 0.11] })
      p.add(plate([[-0.05, 0], [0.05, 0], [0.14, 0.22], [0.15, 0.72], [0.06, 0.86], [-0.06, 0.86], [-0.15, 0.72], [-0.14, 0.22]], 0.05), PAINT.gold)
      guy(a, [x, y, z], [x + s * 0.75, 0.12, z + 0.85])
      peg(a, x + s * 0.75, z + 0.85)
      pad(a, x + s * 0.21, z + 0.21, PAINT.bark, 0.1)
    }
    // The low corner is tied to a post wedged between stones.
    a.add(rod([low[0] - 0.1, -0.5, low[2] - 0.05], [low[0], low[1] + 0.22, low[2]], 0.075, 0.06), PAINT.wood)
    for (let i = 0; i < 4; i++) {
      const t = i * 1.7
      a.add(stone(60 + i, 0.56, 0.42 + (i % 2) * 0.2, 0.5), [PAINT.clay, PAINT.mauve, PAINT.bone, PAINT.rose][i] as string, FLAT, { at: [low[0] + Math.sin(t) * 0.26, 0.14, low[2] + Math.cos(t) * 0.26], turn: [0, t, 0] })
    }
    a.add(hoop(0.09, 0.034, 6, 14), PAINT.crimson, FLAT, { at: [low[0], low[1] + 0.02, low[2]] })
  })
}

/** The yurt has wound a turban around its roof and stuck a feather in it. */
function yurt(R: number, color: string, trim: string): Prop {
  const wall = 1.75
  const dome = R * 0.68
  return still('tent:yurt', { R, color, trim }, [{ x: 0, z: 0, radius: R * 1.02, top: wall + dome * 0.6 }, { x: 0, z: R * 1.02, half: [0.7, 0.28], top: 2.6 }], (a) => {
    a.add(
      surface(
        (u, v) => {
          const t = u * Math.PI * 2
          const r = R * (0.97 + 0.03 * Math.sin(Math.PI * v))
          return [Math.sin(t) * r, wall + 0.1 - v * (wall + 0.6), Math.cos(t) * r]
        },
        40,
        4,
      ),
      color,
      CANVAS,
    )
    // A belt of tall painted teeth, and two ropes to keep the felt on.
    a.add(
      surface(
        (u, v) => {
          const t = u * Math.PI * 2
          return [Math.sin(t) * (R + 0.02), 0.92 - v * 0.46, Math.cos(t) * (R + 0.02)]
        },
        32,
        1,
      ),
      (_, f) => (f % 2 ? trim : PAINT.navy),
      CANVAS,
    )
    for (const y of [0.4, 0.99]) a.add(new THREE.TorusGeometry(R + 0.03, 0.035, 6, 40).rotateX(Math.PI / 2), PAINT.crimson, FLAT, { at: [0, y, 0] })
    // The wraps run around the dome in a spiral; every turn bulges like wound cloth.
    const wraps = 9
    const twist = 1.35
    a.add(
      surface(
        (u, v) => {
          const s = 1 - v
          const t = u * Math.PI * 2 + s * twist * 2
          const bulge = 0.085 * Math.abs(Math.sin(u * wraps * Math.PI))
          const tuck = v > 0.96 ? -0.14 : 0
          const r = R * (1.1 * Math.cos(s * 1.33) + 0.0) + bulge * (1 - s * 0.6) + tuck
          return [Math.sin(t) * r, wall - 0.12 + dome * Math.pow(Math.sin(s * 1.42), 0.92) + bulge * 0.5, Math.cos(t) * r]
        },
        wraps * 5,
        11,
      ),
      (_, f) => (Math.floor(cellOf(f, wraps * 5)[0] / 5) % 3 === 2 ? PAINT.gold : Math.floor(cellOf(f, wraps * 5)[0] / 5) % 3 ? trim : color),
      CANVAS,
    )
    const top = wall - 0.12 + dome
    a.add(thrown([[R * 0.3, -0.24], [R * 0.31, 0.02], [R * 0.25, 0.15], [R * 0.1, 0.26], [0, 0.28]], 20), trim, CANVAS, { at: [0, top, 0] })
    a.add(hoop(R * 0.31, 0.055, 7, 24), PAINT.gold, FLAT, { at: [0, top - 0.02, 0] })
    // Jewel and feather over the door.
    const jewel = a.within({ at: [0, top - 0.06, R * 0.36], turn: [-0.5, 0, 0] })
    jewel.add(new THREE.CylinderGeometry(0.2, 0.2, 0.1, 18).rotateX(Math.PI / 2), PAINT.gold)
    jewel.add(new THREE.SphereGeometry(0.12, 14, 8), PAINT.crimson, FLAT, { at: [0, 0, 0.05] })
    jewel.add(feather(R * 0.68, 0.46, -0.26), PAINT.turquoise, CANVAS, { at: [0, 0.1, -0.02], turn: [0.3, 0, 0.05] })
    jewel.add(feather(R * 0.46, 0.34, 0.24), PAINT.coral, CANVAS, { at: [0.05, 0.1, 0.03], turn: [0.32, 0, -0.18] })
    // The door stands in a deep frame, so the wraps end behind it.
    const z = R * 1.1 + 0.1
    a.add(board(1.02, 2.4, 0.12), PAINT.turquoise, TIMBER, { at: [0, 0.86, z] })
    a.add(plate([[-0.7, -0.4], [0.7, -0.4], [0.7, 2.0], ...arc(0, 2.0, 0.7, 0, Math.PI, 12).slice(1, -1), [-0.7, 2.0]], 0.66, [[[-0.52, -0.39], [0.52, -0.39], [0.52, 1.92], ...arc(0, 1.92, 0.52, 0, Math.PI, 10).slice(1, -1), [-0.52, 1.92]]]), PAINT.bark, FLAT, { at: [0, 0, z - 0.17] })
    a.add(plate(arc(0, 1.92, 0.54, 0, Math.PI, 12), 0.1), PAINT.turquoise, FLAT, { at: [0, 0, z] })
    a.add(sunburst(0.3, 0.17, 0.05), PAINT.gold, FLAT, { at: [0, 1.28, z + 0.08] })
    a.add(new THREE.SphereGeometry(0.06, 10, 8), PAINT.crimson, FLAT, { at: [0.36, 0.95, z + 0.1] })
    a.add(stone(12, 1.5, 0.26, 0.8), PAINT.bone, FLAT, { at: [0, 0.02, z + 0.42] })
  })
}

/** Size of the shade in metres, its height at the front, and the two colours of the stripes. */
export interface AwningOptions {
  width?: number
  depth?: number
  /** Clear height at the front, metres. */
  height?: number
  color?: string
  trim?: string
}

/** Striped sun roof to put against a wall: the wall is at z = 0 and the shade reaches out to z = depth. */
export function awning({ width = 4, depth = 2.6, height = 2.3, color = PAINT.cream, trim = PAINT.turquoise }: AwningOptions = {}): Prop {
  const w = width / 2
  const back = height + 0.55
  const posts = [[-w, 0.08], [w, 0.08], [-w, depth], [w, depth]] as const
  return still('awning', { width, depth, height, color, trim }, posts.map(([x, z]) => ({ x, z, radius: 0.09, top: height })), (a) => {
    const stripes = Math.max(3, Math.round(width / 0.55) | 1)
    const roof = (u: number, v: number): Vec => {
      const y = back + (height - back) * v - 0.2 * Math.sin(Math.PI * v) - 0.13 * Math.sin(Math.PI * u) * (0.25 + 0.75 * v)
      return [(u - 0.5) * (width + 0.24), y, -0.04 + v * (depth + 0.12)]
    }
    a.add(surface(roof, stripes * 2, 7), (_, f) => (Math.floor(cellOf(f, stripes * 2)[0] / 2) % 2 ? trim : color), CANVAS)
    a.add(
      surface(
        (u, v) => {
          const p = roof(u, 1)
          return [p[0], p[1] - v * (0.12 + 0.17 * Math.abs(Math.sin(u * stripes * Math.PI))), p[2] + 0.02 + v * 0.03]
        },
        stripes * 6,
        1,
      ),
      (_, f) => (Math.floor(cellOf(f, stripes * 6)[0] / 6) % 2 ? color : trim),
      CANVAS,
    )
    a.add(rod([-w - 0.14, back + 0.01, 0.02], [w + 0.14, back + 0.01, 0.02], 0.05), PAINT.wood)
    for (const s of [-1, 1]) {
      a.add(rod([s * w, -0.6, 0.08], [s * w, back + 0.05, 0.03], 0.055), PAINT.wood)
      // The front stands on two oars, blades up.
      a.add(rod([s * (w + 0.04), -0.6, depth + 0.06], [s * w, height + 0.12, depth], 0.055, 0.042), PAINT.wood)
      a.add(plate([[-0.05, 0], [0.05, 0], [0.15, 0.2], [0.15, 0.62], [0.05, 0.76], [-0.05, 0.76], [-0.15, 0.62], [-0.15, 0.2]], 0.05), PAINT.coral, FLAT, { at: [s * w, height + 0.08, depth], turn: [0, s * 0.35, 0] })
      a.add(hoop(0.06, 0.028, 6, 12), PAINT.crimson, FLAT, { at: [s * w, height + 0.02, depth] })
      guy(a, [s * w, height, depth], [s * (w + 0.5), 0.12, depth + 0.75])
      peg(a, s * (w + 0.5), depth + 0.75)
      pad(a, s * (w + 0.04), depth + 0.05, PAINT.bark, 0.11)
    }
  })
}
