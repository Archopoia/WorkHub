/** Where a channel runs: smooth lines through a few points. Nothing here is drawn. */

/** A point on the way of a stretch. */
export interface Bend {
  x: number
  z: number
  /** Height of the bed; without it the bed lies on the ground. */
  y?: number
  /** Metres by which the bed breaks off here, seen from `from` to `to`; less than 0 is a step up. */
  drop?: number
  /** The water falls through the air instead of down a wall of its own. */
  free?: boolean
  /** Metres for which the water hesitates here; without it as long as the step is high. */
  pause?: number
}

/** A point of the finished line, with the way it has there and the metres to it. */
export interface Station extends Bend {
  y: number
  /** Direction, level. */
  tx: number
  tz: number
  s: number
}

type Point = Bend & { y: number }

/** Rounds the corners of a line, but not where it breaks off, and swings its middle sideways by `bend`. */
export function trace(through: readonly Point[], width: number, bend: number): Point[] {
  const [first, last] = [through[0], through[through.length - 1]] as [Point, Point]
  if (bend !== 0 && through.length === 2) {
    const long = Math.hypot(last.x - first.x, last.z - first.z) || 1
    const n = Math.max(6, Math.ceil(long / 1.1))
    const [nx, nz] = [-(last.z - first.z) / long, (last.x - first.x) / long]
    return Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n
      const off = bend * Math.sin(Math.PI * t) ** 1.4
      const y = first.y + (last.y - first.y) * t
      return i === 0 ? first : i === n ? last : { x: first.x + (last.x - first.x) * t + nx * off, z: first.z + (last.z - first.z) * t + nz * off, y }
    })
  }
  const out: Point[] = [first]
  for (let i = 1; i < through.length - 1; i++) {
    const [a, p, b] = [through[i - 1], through[i], through[i + 1]] as [Point, Point, Point]
    const before = Math.hypot(a.x - p.x, a.z - p.z)
    const after = Math.hypot(b.x - p.x, b.z - p.z)
    const r = Math.min(width * 1.3, before * 0.48, after * 0.48)
    const straight = before < 1e-3 || after < 1e-3 || ((p.x - a.x) * (b.x - p.x) + (p.z - a.z) * (b.z - p.z)) / (before * after) > 0.999
    if (p.drop || straight) {
      out.push(p)
      continue
    }
    const at = (q: Point, d: number): Point => ({ x: p.x + ((q.x - p.x) * r) / d, z: p.z + ((q.z - p.z) * r) / d, y: p.y + ((q.y - p.y) * r) / d })
    const [from, to] = [at(a, before), at(b, after)]
    for (let k = 0; k <= 4; k++) {
      const t = k / 4
      const mix = (u: number, v: number, w: number): number => u * (1 - t) ** 2 + 2 * v * t * (1 - t) + w * t * t
      out.push({ x: mix(from.x, p.x, to.x), z: mix(from.z, p.z, to.z), y: mix(from.y, p.y, to.y) })
    }
  }
  out.push(last)
  return out
}

/** Metres along a line, up to every one of its points. */
export function lengths(line: ReadonlyArray<{ x: number; z: number }>): number[] {
  const out = [0]
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]] as [{ x: number; z: number }, { x: number; z: number }]
    out.push((out[i - 1] as number) + Math.hypot(b.x - a.x, b.z - a.z))
  }
  return out
}

/** The point so many metres along a line, and the way it has there. The bed drops only behind a step: ask with `after` for its lower side. */
export function pointAt(line: readonly Point[], upTo: readonly number[], s: number, after = false): Station {
  let i = 1
  while (i < line.length - 1 && ((upTo[i] as number) < s - 1e-6 || (after && Math.abs((upTo[i] as number) - s) < 1e-6))) i++
  const [a, b] = [line[i - 1], line[i]] as [Point, Point]
  const long = (upTo[i] as number) - (upTo[i - 1] as number)
  const t = long > 0 ? Math.min(1, Math.max(0, (s - (upTo[i - 1] as number)) / long)) : 0
  const from = a.y - (a.drop ?? 0)
  // Round a bend the way turns a little from one point of the line to the next.
  const look = 0.35
  const back = i > 1 && s - (upTo[i - 1] as number) < look && !a.drop ? (line[i - 2] as Point) : a
  const on = i < line.length - 1 && (upTo[i] as number) - s < look && !b.drop ? (line[i + 1] as Point) : b
  const [dx, dz] = [on.x - back.x, on.z - back.z]
  const d = Math.hypot(dx, dz) || 1
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: from + (b.y - from) * t, tx: dx / d, tz: dz / d, s }
}
