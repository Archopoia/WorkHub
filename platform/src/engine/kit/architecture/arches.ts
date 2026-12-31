import type * as THREE from 'three'
import { Skin, type Point } from './forms'

/**
 * Walls pierced by the water-drop arch, the signature of the lost civilisation: straight
 * sides, a round shoulder and a crown that comes to a soft point.
 */

/** Turns a position along a wall and in front of it into x, z. */
export type Course = (along: number, off: number) => readonly [number, number]

/** A wall that runs straight along x. */
export const straight: Course = (u, off) => [u, off]

/** A full circle seen from outside; `along` 0 faces the front. */
export const round =
  (radius: number): Course =>
  (u, off) => {
    const a = u / radius
    return [Math.sin(a) * (radius + off), Math.cos(a) * (radius + off)]
  }

/** A run of the given length bent by a total angle, its ends coming forward when positive. */
export const bow = (length: number, angle: number): Course => {
  if (Math.abs(angle) < 1e-4) return straight
  const radius = length / angle
  return (u, off) => {
    const a = u / radius
    return [Math.sin(a) * (radius - off), radius - Math.cos(a) * (radius - off)]
  }
}

/** A doorway or window cut into a wall. */
export interface Opening {
  /** Middle of the opening along the wall. */
  at: number
  width: number
  /** Height where the arch begins. */
  spring: number
  /** Height of the arch above the spring. */
  rise: number
  /** Height of the sill; left out, the opening goes down into the ground. */
  sill?: number
}

/** Height of the water-drop crown, 0..1, across an opening (x from -1 to 1). */
function crown(x: number): number {
  return Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x), 1.55)), 0.62)
}

/** Height of the vault of an opening at a position along the wall. */
export const topOf = (o: Opening, u: number): number => o.spring + o.rise * crown(Math.min(1, Math.max(-1, (u - o.at) / (o.width / 2))))

/** The same opening a hand narrower: for mouldings that line the wall they stand in. */
export const lined = (o: Opening, by = 0.05): Opening => ({ ...o, width: o.width - by * 2, rise: o.rise - by })

interface ArcadeOptions {
  length: number
  /** Top of the wall, possibly changing along it. */
  height: number | ((along: number) => number)
  /** Underside; at 0 or above it is closed from below. */
  foot?: number
  thickness: number
  /** Extra thickness at the ground, for walls that lean into themselves. */
  batter?: number
  openings?: readonly Opening[]
  course?: Course
  /** The wall closes on itself. */
  closed?: boolean
  /** Longest stretch built as one flat piece. */
  step?: number
  /** Pieces per arch. */
  detail?: number
}

/** A wall with real openings: both faces, reveals, vaults, top and ends. */
export function arcade(options: ArcadeOptions): THREE.BufferGeometry {
  const { length, height, foot = -1.5, thickness, batter = 0, openings = [], course = straight, closed = false, step = Number.POSITIVE_INFINITY, detail = 10 } = options
  const heightAt = typeof height === 'number' ? () => height : height
  const crest = Math.max(...[-0.5, -0.25, 0, 0.25, 0.5].map((f) => heightAt(f * length)))
  const stops = new Set<number>([-length / 2, length / 2])
  for (const o of openings) for (let k = 0; k <= detail; k++) stops.add(o.at - (Math.cos((k / detail) * Math.PI) * o.width) / 2)
  const sorted = [...stops].filter((u) => u >= -length / 2 - 1e-6 && u <= length / 2 + 1e-6).sort((a, b) => a - b)
  const stations: number[] = []
  for (const u of sorted) {
    const last = stations[stations.length - 1]
    if (last !== undefined && u - last < 1e-5) continue
    if (last !== undefined && u - last > step) {
      const extra = Math.ceil((u - last) / step)
      for (let k = 1; k < extra; k++) stations.push(last + ((u - last) * k) / extra)
    }
    stations.push(u)
  }
  const half = (y: number): number => thickness / 2 + (batter / 2) * Math.max(0, 1 - y / crest)
  const spot = (u: number, y: number, face: 1 | -1): Point => {
    const [x, z] = course(u, half(y) * face)
    return [x, y, z]
  }
  const breaks = stations.map((u) => {
    const ys = [foot, heightAt(u)]
    for (const o of openings) {
      if (Math.abs(u - o.at) > o.width / 2 + 1e-5) continue
      ys.push(topOf(o, u))
      if (Math.abs(Math.abs(u - o.at) - o.width / 2) < 1e-5) ys.push(o.spring)
      if (o.sill !== undefined) ys.push(o.sill)
    }
    return ys.sort((a, b) => a - b).filter((y, i, all) => i === 0 || y - (all[i - 1] as number) > 1e-5)
  })
  const skin = new Skin()
  const zip = (i: number, low: readonly [number, number], high: readonly [number, number]): void => {
    const a = stations[i] as number
    const b = stations[i + 1] as number
    const pick = (k: number, lo: number, hi: number): number[] => (breaks[k] as number[]).filter((y) => y > lo - 1e-5 && y < hi + 1e-5)
    const left = pick(i, low[0], high[0])
    const right = pick(i + 1, low[1], high[1])
    for (const face of [1, -1] as const) {
      let l = 0
      let r = 0
      while (l < left.length - 1 || r < right.length - 1) {
        const upLeft = r >= right.length - 1 || (l < left.length - 1 && (left[l + 1] as number) <= (right[r + 1] as number))
        const p = spot(a, left[l] as number, face)
        const q = spot(b, right[r] as number, face)
        const next = upLeft ? spot(a, left[l + 1] as number, face) : spot(b, right[r + 1] as number, face)
        if (face === 1) skin.triangle(p, q, next)
        else skin.triangle(q, p, next)
        if (upLeft) l += 1
        else r += 1
      }
    }
  }
  /** A level strip through the thickness of the wall between two stations. */
  const slab = (i: number, ya: number, yb: number, up: boolean): void => {
    const a = stations[i] as number
    const b = stations[i + 1] as number
    const [p, q, r, s] = [spot(a, ya, 1), spot(b, yb, 1), spot(b, yb, -1), spot(a, ya, -1)]
    if (up) skin.quad(p, q, r, s)
    else skin.quad(s, r, q, p)
  }
  for (let i = 0; i + 1 < stations.length; i++) {
    const a = stations[i] as number
    const b = stations[i + 1] as number
    const mid = (a + b) / 2
    const o = openings.find((k) => Math.abs(mid - k.at) < k.width / 2)
    const tops = [heightAt(a), heightAt(b)] as const
    if (o) {
      const crowns = [topOf(o, a), topOf(o, b)] as const
      zip(i, crowns, tops)
      slab(i, crowns[0], crowns[1], false)
      if (o.sill !== undefined && o.sill > foot) {
        zip(i, [foot, foot], [o.sill, o.sill])
        slab(i, o.sill, o.sill, true)
        if (foot >= 0) slab(i, foot, foot, false)
      }
    } else {
      zip(i, [foot, foot], tops)
      if (foot >= 0) slab(i, foot, foot, false)
    }
    slab(i, tops[0], tops[1], true)
  }
  const cheek = (u: number, low: number, high: number, facing: 1 | -1): void => {
    const [p, q, r, s] = [spot(u, low, 1), spot(u, low, -1), spot(u, high, -1), spot(u, high, 1)]
    if (facing === 1) skin.quad(p, q, r, s)
    else skin.quad(q, p, s, r)
  }
  const inside = (u: number): boolean => Math.abs(u) < length / 2 - 1e-5 || closed
  for (const o of openings) {
    if (inside(o.at - o.width / 2)) cheek(o.at - o.width / 2, o.sill ?? foot, o.spring, 1)
    if (inside(o.at + o.width / 2)) cheek(o.at + o.width / 2, o.sill ?? foot, o.spring, -1)
  }
  if (!closed) {
    for (const facing of [-1, 1] as const) {
      const u = (facing * length) / 2
      // An end that falls inside an opening is the broken edge of its arch.
      const o = openings.find((k) => Math.abs(u - k.at) < k.width / 2 - 1e-5)
      cheek(u, o ? topOf(o, u) : foot, heightAt(u), facing)
    }
  }
  return skin.build(0.55)
}

interface BeamOptions {
  length: number
  course?: Course
  /** Longest stretch built as one straight piece. */
  step?: number
  /** Height of the course along the beam: bridges, waves. */
  lift?: (along: number) => number
}

/**
 * A beam, coping or gutter drawn along a course. Its section is given as [off, height]
 * pairs that run counter-clockwise when seen from the right-hand end.
 */
export function beam(section: ReadonlyArray<readonly [number, number]>, options: BeamOptions): THREE.BufferGeometry {
  const { length, course = straight, step = length, lift = () => 0 } = options
  const count = Math.max(1, Math.ceil(length / step - 1e-6))
  const skin = new Skin()
  skin.loft(
    [...section, ...section.slice(0, 1)].map(([off, y]) =>
      Array.from({ length: count + 1 }, (_, i) => {
        const u = length * (i / count - 0.5)
        const [x, z] = course(u, off)
        return [x, y + lift(u), z] as Point
      }),
    ),
    { ends: true },
  )
  return skin.build(0.45)
}

/** Points along the edge of an opening: up the left side, over the crown, down the right. */
function outline(o: Opening, detail: number): Array<readonly [number, number]> {
  const low = o.sill ?? -0.4
  const out: Array<readonly [number, number]> = [[o.at - o.width / 2, low]]
  for (let k = 0; k <= detail; k++) {
    const u = o.at - (Math.cos((k / detail) * Math.PI) * o.width) / 2
    out.push([u, topOf(o, u)])
  }
  out.push([o.at + o.width / 2, low])
  return out
}

interface SurroundOptions {
  /** Width of the moulding on the wall. */
  border: number
  /** How far it stands proud. */
  depth: number
  /** Position of its back, measured from the middle of the wall. */
  off?: number
  course?: Course
  detail?: number
  /** Finished at the back as well: arches that stand free. */
  free?: boolean
  /** Paint of the stones or growth rings, in turn; they are then drawn one by one. */
  tints?: readonly string[]
}

/** The moulding around an opening. With a sill it also closes below. */
export function surround(o: Opening, options: SurroundOptions): THREE.BufferGeometry {
  return moulding(outline(o, options.detail ?? 12), options, o.sill !== undefined)
}

/** A moulding along any edge drawn on a wall; it lies to the left of the way the edge runs. */
export function moulding(edge: ReadonlyArray<readonly [number, number]>, options: SurroundOptions, closed = false): THREE.BufferGeometry {
  const { border, depth, off = 0, course = straight, free = false, tints } = options
  const n = edge.length
  const at = (k: number): readonly [number, number] => edge[closed ? (k + n) % n : Math.min(n - 1, Math.max(0, k))] as readonly [number, number]
  const put = (u: number, y: number, z: number): Point => {
    const [x, zz] = course(u, z)
    return [x, y, zz]
  }
  const normal = (p: readonly [number, number], q: readonly [number, number]): [number, number] => {
    const dx = q[0] - p[0]
    const dy = q[1] - p[1]
    const l = Math.hypot(dx, dy)
    return l < 1e-6 ? [0, 0] : [-dy / l, dx / l]
  }
  const skin = new Skin()
  const rows: Point[][] = []
  for (let k = 0; k < n + (closed ? 1 : 0); k++) {
    const [u, y] = at(k)
    const n1 = normal(at(k - 1), [u, y])
    const n2 = normal([u, y], at(k + 1))
    let nx = n1[0] + n2[0]
    let ny = n1[1] + n2[1]
    const l = Math.hypot(nx, ny) || 1
    nx /= l
    ny /= l
    const both = Math.hypot(n1[0], n1[1]) > 0 && Math.hypot(n2[0], n2[1]) > 0
    const miter = both ? 1 / Math.max(0.6, nx * n1[0] + ny * n1[1]) : 1
    const [ou, oy] = [u + nx * border * miter, y + ny * border * miter]
    rows.push([put(ou, oy, off), put(ou, oy, off + depth), put(u, y, off + depth), put(u, y, off)])
  }
  skin.loft(rows, { closed: free, partOf: tints ? (_, j) => j : undefined, tints })
  if (free && !closed) {
    skin.fan((rows[0] as Point[]).slice().reverse())
    skin.fan(rows[n - 1] as Point[])
  }
  return skin.build(0.5)
}

/** A standing slab with the outline of the water-drop arch: merlons, shutters, stelae. */
export function dropSlab(width: number, height: number, thickness: number, detail = 10): THREE.BufferGeometry {
  const o: Opening = { at: 0, width, spring: height * 0.42, rise: height * 0.58, sill: 0 }
  const edge = outline(o, detail)
  const face = (z: number): Point[] => edge.map(([x, y]) => [x, y, z] as Point)
  const front = face(thickness / 2)
  const back = face(-thickness / 2)
  const skin = new Skin()
  skin.fan(front.slice().reverse())
  skin.fan(back)
  skin.loft([front, back], { closed: true })
  return skin.build(0.5)
}

/** The filling of an opening: a door leaf made of upright boards, a blind or simply the dark behind a window. */
export function pane(o: Opening, options: { detail?: number; boards?: number } = {}): THREE.BufferGeometry {
  const { detail = 12, boards = 1 } = options
  const edge = outline(o, detail)
  const low = o.sill ?? -0.4
  const skin = new Skin()
  for (let k = 1; k + 2 < edge.length; k++) {
    const [a, ya] = edge[k] as readonly [number, number]
    const [b, yb] = edge[k + 1] as readonly [number, number]
    skin.part = Math.floor((((a + b) / 2 - o.at) / o.width + 0.5) * boards)
    skin.quad([a, low, 0], [b, low, 0], [b, yb, 0], [a, ya, 0])
  }
  return skin.build(0.4)
}
