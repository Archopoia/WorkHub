import type { Rng } from '@/core/rng'
import { mix } from '@/ui/kit/landscape/hours'
import { wobble, type Point } from '@/ui/kit/landscape/ink'
import { DEEP_WATER, DRY_FLOOR, SHINE, WATER } from './palette'

/** Nearly black, and warmer than black: every contour in the picture is drawn with it. */
export const INK = '#1d1826'

/** Mixed into whatever lies in shade. Sand and stone turn to mauve there, never to grey. */
const SHADE = '#6d3f5c'

/** How a solid thing takes the light. */
export interface Lit {
  /** How far the light reaches round the thing: the width of the shaded strip on its right, in units. */
  side?: number
  /** The same below, for things that lean over their own feet. */
  under?: number
  /** How dark the shaded part is, 0 to 1. */
  deep?: number
  /** Distance between two strokes in the shade; 0 leaves it plain. */
  hatch?: number
  /** Direction of these strokes in degrees; 0 is level. */
  slant?: number
  /** Width of the contour compared with the usual one; 0 draws none. */
  line?: number
  /** Corners stay corners. */
  sharp?: boolean
  /** Color of the contour. Only the smallest things have another one than ink. */
  ink?: string
}

/** Smooth curve through the middles between points, as dense as a pen needs it. A point given twice stays a corner. */
export function curve(points: readonly Point[], closed: boolean, sharp = false): Point[] {
  const out: Point[] = []
  const n = points.length
  const at = (i: number): Point => points[((i % n) + n) % n] ?? [0, 0]
  const line = (a: Point, b: Point): void => {
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2))
    for (let k = 0; k < steps; k++) out.push([a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps])
  }
  if (sharp) {
    for (let i = 0; i < (closed ? n : n - 1); i++) line(at(i), at(i + 1))
    out.push(closed ? at(0) : at(n - 1))
    return out
  }
  const middle = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  let here = closed ? middle(at(-1), at(0)) : at(0)
  if (closed) out.push(here)
  for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
    const pull = at(i)
    const next = middle(pull, at(i + 1))
    const long = Math.hypot(pull[0] - here[0], pull[1] - here[1]) + Math.hypot(next[0] - pull[0], next[1] - pull[1])
    const steps = Math.max(2, Math.ceil(long / 2))
    for (let k = closed && i === 0 ? 1 : 0; k <= steps; k++) {
      const t = k / steps
      const u = 1 - t
      out.push([u * u * here[0] + 2 * u * t * pull[0] + t * t * next[0], u * u * here[1] + 2 * u * t * pull[1] + t * t * next[1]])
    }
    here = next
  }
  if (!closed) line(here, at(n - 1))
  if (!closed) out.push(at(n - 1))
  return out
}

/** Points on an ellipse, from one angle to another (degrees, 0 to the right, counted upwards). */
export function oval(x: number, y: number, rx: number, ry: number, from = 0, to = 360, steps = 20): Point[] {
  const whole = Math.abs(to - from) >= 360
  return Array.from({ length: whole ? steps : steps + 1 }, (_, i): Point => {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180
    return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]
  })
}

/**
 * A pen and flat paints, for things that stand on the land. Units are those of the drawing: x to the
 * right, y up from the ground. The light comes from the upper left, always.
 */
export class Brush {
  /** The box around everything drawn so far: left, bottom, right, top. */
  readonly box: [number, number, number, number] = [0, 0, 0, 0]
  private readonly shift: [number, number] = [0, 0]

  constructor(
    private readonly c: CanvasRenderingContext2D,
    readonly rng: Rng,
    /** Width of a contour, in units. */
    readonly nib: number,
  ) {
    c.lineCap = 'round'
    c.lineJoin = 'round'
  }

  private trace(points: readonly Point[]): void {
    const { c, box, shift: [dx, dy] } = this
    c.beginPath()
    for (const [i, [x, y]] of points.entries()) {
      if (i === 0) c.moveTo(x, y)
      else c.lineTo(x, y)
      if (x + dx < box[0]) box[0] = x + dx
      if (y + dy < box[1]) box[1] = y + dy
      if (x + dx > box[2]) box[2] = x + dx
      if (y + dy > box[3]) box[3] = y + dy
    }
    c.closePath()
  }

  /** Draws something with its foot at another place. */
  at(x: number, y: number, draw: () => void): void {
    const { c, shift } = this
    c.translate(x, y)
    shift[0] += x
    shift[1] += y
    draw()
    c.translate(-x, -y)
    shift[0] -= x
    shift[1] -= y
  }

  /** A flat patch without a line around it. */
  flat(points: readonly Point[], color: string, sharp = false): void {
    this.trace(curve(points, true, sharp))
    this.c.fillStyle = color
    this.c.fill()
  }

  /** A solid thing: lit side, shaded side with strokes, contour. `inside` paints on it before the contour closes it. */
  form(points: readonly Point[], color: string, { side = 4, under = 1, deep = 0.42, hatch = 3, slant = 58, line = 1, sharp = false, ink = INK }: Lit = {}, inside?: () => void): void {
    const { c } = this
    const outline = curve(points, true, sharp)
    c.save()
    this.trace(outline)
    c.clip()
    c.fillStyle = mix(color, SHADE, deep)
    c.fill()
    if (hatch > 0 && side + under > 1.5) this.strokes(outline, hatch, slant)
    // What is left of the shade when the lit shape is laid over it a little to the left.
    c.translate(-side, under)
    this.trace(outline)
    c.fillStyle = color
    c.fill()
    c.translate(side, -under)
    inside?.()
    c.restore()
    if (line > 0) this.ink([...outline, ...outline.slice(0, 2)], line, ink)
  }

  /** Strokes across everything the outline holds. Meant to be used inside a clip. */
  private strokes(outline: readonly Point[], gap: number, slant: number): void {
    const { c, rng } = this
    const xs = outline.map((p) => p[0])
    const ys = outline.map((p) => p[1])
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
    const a = (slant * Math.PI) / 180
    const [dx, dy] = [Math.cos(a), Math.sin(a)]
    const reach = Math.hypot(x1 - x0, y1 - y0) / 2 + 2
    const [mx, my] = [(x0 + x1) / 2, (y0 + y1) / 2]
    c.beginPath()
    for (let d = -reach; d < reach; d += gap * rng.range(0.75, 1.25)) {
      const bow = rng.range(-0.6, 0.6)
      c.moveTo(mx - dy * d - dx * reach, my + dx * d - dy * reach)
      c.quadraticCurveTo(mx - dy * (d + bow), my + dx * (d + bow), mx - dy * d + dx * reach, my + dx * d + dy * reach)
    }
    c.strokeStyle = INK
    c.globalAlpha = 0.75
    c.lineWidth = this.nib * 0.5
    c.stroke()
    c.globalAlpha = 1
  }

  /** The contour pen on points that are already dense: never quite even, thin where it starts and ends. */
  private ink(dense: readonly Point[], weight: number, color = INK, open = false): void {
    const { c, nib } = this
    const press = wobble(this.rng, 26)
    const left: Point[] = []
    const right: Point[] = []
    let walked = 0
    const n = dense.length
    for (const [i, p] of dense.entries()) {
      const a = dense[i - 1] ?? p
      const b = dense[i + 1] ?? p
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      walked += Math.hypot(p[0] - a[0], p[1] - a[1])
      const taper = open ? 0.35 + 0.65 * Math.min(1, (6 * i) / n, (6 * (n - 1 - i)) / n) : 1
      const half = nib * 0.5 * weight * taper * (1 + 0.34 * press(walked))
      left.push([p[0] - ((b[1] - a[1]) / long) * half, p[1] + ((b[0] - a[0]) / long) * half])
      right.push([p[0] + ((b[1] - a[1]) / long) * half, p[1] - ((b[0] - a[0]) / long) * half])
    }
    this.trace([...left, ...right.reverse()])
    c.fillStyle = color
    c.fill()
  }

  /** A line of its own: a crack, a rope, a pole. `weight` 1 is as strong as a contour. */
  line(points: readonly Point[], weight = 0.7, color = INK, sharp = false): void {
    this.ink(curve(points, false, sharp), weight, color, true)
  }

  /** Many even hairlines at once. */
  hairs(lines: ReadonlyArray<readonly Point[]>, weight = 0.55, color = INK): void {
    const { c } = this
    c.beginPath()
    for (const line of lines)
      for (const [i, [x, y]] of line.entries()) {
        if (i === 0) c.moveTo(x, y)
        else c.lineTo(x, y)
      }
    c.strokeStyle = color
    c.lineWidth = this.nib * weight
    c.stroke()
  }

  /** Dots of the pen or of a colour: pebbles, rivets, flowers. */
  dots(places: ReadonlyArray<Point>, radius: number, color = INK): void {
    const { c } = this
    c.beginPath()
    for (const [x, y] of places) {
      c.moveTo(x + radius, y)
      c.arc(x, y, radius, 0, Math.PI * 2)
    }
    c.fillStyle = color
    c.fill()
  }

  /**
   * A strip along a line, with a contour on both sides: a trunk, a beam, a bone, a horn. Returns what lies
   * across it at a share of its length, bowed a little like a ring round something thick.
   */
  bar(points: readonly Point[], width: number | ((share: number) => number), color: string, lit: Lit = {}, inside?: (across: (share: number, bow?: number) => Point[]) => void): void {
    const dense = curve(points, false)
    const wide = typeof width === 'number' ? () => width : width
    const left: Point[] = []
    const right: Point[] = []
    for (const [i, p] of dense.entries()) {
      const a = dense[i - 1] ?? p
      const b = dense[i + 1] ?? p
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const half = wide(i / (dense.length - 1)) / 2
      left.push([p[0] - ((b[1] - a[1]) / long) * half, p[1] + ((b[0] - a[0]) / long) * half])
      right.push([p[0] + ((b[1] - a[1]) / long) * half, p[1] - ((b[0] - a[0]) / long) * half])
    }
    const across = (share: number, bow = 0.18): Point[] => {
      const i = Math.round(Math.max(0, Math.min(1, share)) * (dense.length - 1))
      const a = left[i] ?? points[0] ?? [0, 0]
      const b = right[i] ?? a
      const [mx, my] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
      return [a, [mx + (a[1] - b[1]) * -bow, my + (a[0] - b[0]) * bow], b]
    }
    this.form([...left, ...[...right].reverse()], color, { side: wide(0.5) * 0.4, under: 0, hatch: 0, sharp: true, ...lit }, inside && ((): void => inside(across)))
  }

  /** Cuts a hole through everything drawn so far, so that what lies behind shows. */
  cut(points: readonly Point[]): void {
    this.trace(curve(points, true))
    this.c.globalCompositeOperation = 'destination-out'
    this.c.fill()
    this.c.globalCompositeOperation = 'source-over'
  }

  /** Standing water: a pool seen at a slant, with a rim of stone and lines of light. Dry, it shows its cracked floor. */
  pool(x: number, y: number, rx: number, ry: number, wet: boolean, rim = '#f1dcb6'): void {
    this.form(oval(x, y, rx, ry), rim, { side: 0, under: 0, hatch: 0, line: 0.85 })
    const inner = oval(x, y + ry * 0.04, rx * 0.8, ry * 0.72)
    this.form(inner, wet ? WATER : DRY_FLOOR, { side: 0, under: 0, hatch: 0, line: 0.5 }, () => {
      this.flat(oval(x, y + ry * 0.5, rx * 0.95, ry * 0.75), wet ? DEEP_WATER : '#9c6a5c')
      if (wet) this.hairs([[[x - rx * 0.5, y - ry * 0.25], [x + rx * 0.1, y - ry * 0.28]], [[x - rx * 0.1, y - ry * 0.45], [x + rx * 0.4, y - ry * 0.42]]], 0.8, SHINE)
      else this.hairs([[[x - rx * 0.5, y - ry * 0.2], [x - rx * 0.1, y - ry * 0.35], [x + rx * 0.2, y - ry * 0.15]], [[x - rx * 0.1, y - ry * 0.35], [x, y - ry * 0.6]]], 0.5)
    })
  }
}
