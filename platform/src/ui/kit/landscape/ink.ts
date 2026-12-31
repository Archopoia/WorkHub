import type { Rng } from '@/core/rng'

export type Point = readonly [x: number, y: number]

/** One flat piece of a picture: an area of colour or a bundle of lines. Later pieces lie on top. `Shapes` shows them. */
export interface Shape {
  /** The path, counted in tenths (`FINE`). */
  d: string
  fill?: string
  line?: string
  width?: number
  rule?: 'evenodd'
}

/** How many units of a path make one unit of the picture. Counting in tenths keeps every path in whole numbers, which are quick to write and to read. */
export const FINE = 10

/** Writes a path in short steps from where the pen is. The place is kept in whole units, so that rounding never adds up. */
class Writer {
  d = ''
  private x = 0
  private y = 0

  move([x, y]: Point): void {
    this.x = Math.round(x * FINE)
    this.y = Math.round(y * FINE)
    this.d += `M${this.x} ${this.y}`
  }

  line(to: Point): void {
    this.go('l', to)
  }

  /** On to `to` in a curve that is pulled towards `pull`. */
  curve(pull: Point, to: Point): void {
    this.d += `q${Math.round(pull[0] * FINE) - this.x} ${Math.round(pull[1] * FINE) - this.y}`
    this.go(' ', to)
  }

  /** On in the same swing: the curve is pulled towards the mirror image of the last pull. */
  swing(to: Point): void {
    this.go('t', to)
  }

  private go(how: string, to: Point): void {
    const x = Math.round(to[0] * FINE)
    const y = Math.round(to[1] * FINE)
    this.d += `${how}${x - this.x} ${y - this.y}`
    this.x = x
    this.y = y
  }
}

/** A path through straight pieces. */
export function straight(points: readonly Point[], closed = false): string {
  const first = points[0]
  if (!first || points.length < 2) return ''
  const path = new Writer()
  path.move(first)
  for (const p of points.slice(1)) path.line(p)
  return closed ? `${path.d}z` : path.d
}

/**
 * A path that rounds every point off: each one pulls the curve towards it, and the curve passes
 * through the middle between two of them. A point given twice stays a corner.
 */
export function round(points: readonly Point[], closed = false): string {
  const first = points[0]
  const last = points[points.length - 1]
  if (!first || !last || points.length < 2) return ''
  const path = new Writer()
  path.move(closed ? between(last, first, 0.5) : first)
  for (let i = closed ? 0 : 1; i < points.length; i++) {
    const p = points[i] ?? first
    const next = points[i + 1] ?? (closed ? first : null)
    if (!next) path.line(p)
    // The middles alone say it all, but rounding would build up in the mirrored pulls. Every few points one is written out.
    else if ((i - 1) % 5 === 0 || i === 0) path.curve(p, between(p, next, 0.5))
    else path.swing(between(p, next, 0.5))
  }
  return closed ? `${path.d}z` : path.d
}

/** Puts pieces of a contour together and keeps the corners where they meet. */
export function join(...pieces: ReadonlyArray<readonly Point[]>): Point[] {
  return pieces.flatMap((piece) => {
    const first = piece[0]
    const last = piece[piece.length - 1]
    return first && last ? [first, ...piece, last] : []
  })
}

/** Points on a curve that bends towards the handles in the middle of the list, as a drawing program does it. */
export function bend(points: readonly Point[], steps: number): Point[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps
    let row = points
    while (row.length > 1) row = row.slice(1).map((p, k) => between(row[k] ?? p, p, t))
    return row[0] ?? [0, 0]
  })
}

/** Points along straight pieces, close enough together that corners stay corners when a pen rounds them off a little. */
export function along(corners: readonly Point[], gap: number): Point[] {
  return corners.flatMap((p, i) => {
    const next = corners[i + 1]
    if (!next) return [p]
    const n = Math.max(1, Math.round(Math.hypot(next[0] - p[0], next[1] - p[1]) / gap))
    return Array.from({ length: n }, (_, k) => between(p, next, k / n))
  })
}

/** Points on a curve that goes through all the given ones (Catmull-Rom). */
export function through(knots: readonly Point[], steps: number): Point[] {
  const out: Point[] = []
  for (let i = 0; i < knots.length - 1; i++) {
    const b = knots[i]
    const c = knots[i + 1]
    if (!b || !c) continue
    const a = knots[i - 1] ?? b
    const d = knots[i + 2] ?? c
    const one = (k: 0 | 1, t: number): number => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)
    for (let s = 0; s < steps; s++) out.push([one(0, s / steps), one(1, s / steps)])
  }
  const last = knots[knots.length - 1]
  return last ? [...out, last] : out
}

/** The point at a share of the way from a to b. */
export function between(a: Point, b: Point, share: number): Point {
  return [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share]
}

/** A slow, smooth, never repeating wobble between about -1 and 1. */
export function wobble(rng: Rng, length: number): (x: number) => number {
  const speed = (times: number): number => (times * Math.PI * 2) / (length * rng.range(0.85, 1.2))
  const [a, b, c] = [speed(1), speed(2.27), speed(3.54)]
  const [p, q, r] = [rng.range(0, 7), rng.range(0, 7), rng.range(0, 7)]
  return (x) => (Math.sin(x * a + p) + 0.5 * Math.sin(x * b + q) + 0.3 * Math.sin(x * c + r)) / 1.5
}

/** A line as a pen draws it: thin where it starts and ends, and never quite even in between. Returned as an area to fill with ink. */
export function pen(points: readonly Point[], weight: number, rng: Rng): string {
  if (points.length < 3) return ''
  const press = wobble(rng, 11)
  const left: Point[] = []
  const right: Point[] = []
  for (const [i, p] of points.entries()) {
    const a = points[Math.max(0, i - 1)] ?? p
    const b = points[Math.min(points.length - 1, i + 1)] ?? p
    const long = Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) || 1
    const t = i / (points.length - 1)
    const half = weight * 0.5 * (0.3 + 0.7 * Math.min(1, 5 * t, 5 * (1 - t))) * (1 + 0.3 * press(i))
    const nx = (-(b[1] - a[1]) / long) * half
    const ny = ((b[0] - a[0]) / long) * half
    left.push([p[0] + nx, p[1] + ny])
    right.push([p[0] - nx, p[1] - ny])
  }
  return round([...left, ...right.reverse()], true)
}

/** The sheet one draws on, from the line `top` to the line `bottom`. Everything lands on top of what is already there; what lies outside is left away. */
export class Sheet {
  readonly shapes: Shape[] = []

  constructor(
    readonly ink: string,
    private readonly top: number,
    private readonly bottom: number,
  ) {}

  private seen(points: readonly Point[]): boolean {
    return points.some(([, y]) => y > this.top) && points.some(([, y]) => y < this.bottom)
  }

  /** A flat area with round contours, and a hole in it where one is given. */
  area(points: readonly Point[], fill: string, hole?: readonly Point[]): void {
    const d = this.seen(points) ? round(points, true) : ''
    if (d) this.shapes.push({ d: hole ? `${d}${round(hole, true)}` : d, fill, ...(hole ? { rule: 'evenodd' as const } : {}) })
  }

  /** A flat area with straight edges and corners. */
  block(points: readonly Point[], fill: string): void {
    const d = this.seen(points) ? straight(points, true) : ''
    if (d) this.shapes.push({ d, fill })
  }

  /** A small thing in flat colour with an even line around it. */
  piece(points: readonly Point[], fill: string, width: number, ink = this.ink): void {
    const d = this.seen(points) ? round(points, true) : ''
    if (d) this.shapes.push({ d, fill, line: ink, width })
  }

  /** One important line. */
  pen(points: readonly Point[], weight: number, rng: Rng, ink = this.ink): void {
    const d = pen(points, weight, rng)
    if (d && this.seen(points)) this.shapes.push({ d, fill: ink })
  }

  /** Many thin lines at once: hatching, cracks, ripples. */
  lines(lines: ReadonlyArray<readonly Point[]>, width: number, ink = this.ink): void {
    const d = lines.map((line) => (this.seen(line) ? round(line) : '')).join('')
    if (d) this.shapes.push({ d, line: ink, width })
  }
}
