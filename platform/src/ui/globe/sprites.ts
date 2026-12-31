import { createRng } from '@/core/rng'
import { Brush } from './brush'

/** A drawing that has been made once and is kept as a picture. */
export interface Sprite {
  image: HTMLCanvasElement
  /** The same under a thin veil, made when it is first needed. */
  pale?: HTMLCanvasElement
  /** Where its foot is, in pixels of the picture. */
  x: number
  y: number
  /** What it throws on the ground to the lower right, in one flat tone, and where the foot is in that picture. */
  shadow: { image: HTMLCanvasElement; x: number; y: number } | null
  /** What it covers, in units of the drawing: left, bottom, right, top. */
  box: Bounds
}

/** A box around a drawing whose foot is at 0, 0. */
type Bounds = readonly [left: number, bottom: number, right: number, top: number]

/** A drawing at a size. All things that look alike share it, and with it the pictures made of it. */
export interface Motif {
  key: string
  draw: (b: Brush) => void
  size: number
  /** Plants. There are so many that they are only ever copied: they have a picture for each step of their lean, with their shadow in it. */
  small: boolean
  made: Map<number, Sprite>
}

/** The picture of something that leans, and where its foot is in it. */
interface Leaning {
  image: HTMLCanvasElement
  x: number
  y: number
}

/** Small things lean in steps of 15 degrees. */
const STEP = Math.PI / 12

/** How a shadow lies: for each unit a thing is high, so far to the right and so far towards us. */
const FALL = [0.6, 0.19] as const

/**
 * Drawings are made of hundreds of strokes and there are more than a thousand of them on the ball.
 * Each is therefore drawn once per size and then only copied. For a House, a copy that stands upright
 * costs a browser without a graphics card six thousandths of a millisecond, a turned one eight times as much.
 *
 * Making a picture takes up to three milliseconds, so they are made a few at a time: `picture` says
 * what is needed, `make` works through what has been asked for.
 */
export class Sprites {
  private readonly motifs = new Map<string, Motif>()
  private readonly wanted = new Map<string, readonly [motif: Motif, step: number]>()
  private readonly leaning = new Map<number, Leaning & { from: HTMLCanvasElement; lean: number }>()
  private readonly table = document.createElement('canvas')

  constructor(
    /** Radius of the ball they are made for. */
    readonly r: number,
    /** How many pixels of the screen one unit of a drawing takes. */
    readonly scale: number,
    /** Width of a contour, in units. */
    private readonly nib: number,
  ) {
    this.table.width = Math.ceil(250 * scale)
    this.table.height = Math.ceil(180 * scale)
  }

  /** Whether no picture has been made yet. */
  empty = true

  /** Whether something that has been asked for is still missing. */
  get behind(): boolean {
    return this.wanted.size > 0
  }

  motif(key: string, draw: (b: Brush) => void, size: number, small: boolean): Motif {
    const name = `${key} ${size}`
    const found = this.motifs.get(name) ?? { key, draw, size, small, made: new Map() }
    this.motifs.set(name, found)
    return found
  }

  /** The picture of something that leans so far to the right (radians). While it is not made yet, the one that comes closest, or none. */
  picture(motif: Motif, lean: number): Sprite | null {
    const step = motif.small ? Math.round(lean / STEP) : 0
    const found = motif.made.get(step)
    if (found) return found
    this.wanted.set(`${motif.key} ${motif.size} ${step}`, [motif, step])
    let best: Sprite | null = null
    let least = Number.POSITIVE_INFINITY
    for (const [other, sprite] of motif.made) {
      if (Math.abs(other - step) >= least) continue
      least = Math.abs(other - step)
      best = sprite
    }
    return best
  }

  /**
   * Something large that stands at a place and leans. `from`, its picture or the pale one, is turned once
   * and then copied, until its top would be off by more than `slack` pixels.
   */
  turned(place: number, { x, y }: Sprite, from: HTMLCanvasElement, lean: number, slack: number): Leaning {
    const kept = this.leaning.get(place)
    if (kept?.from === from && Math.abs(kept.lean - lean) * y <= slack) return kept
    // Room for every lean up to a right angle: the head goes to one side, the feet need little on the other.
    const wide = Math.max(x, from.width - x)
    const [head, feet] = [Math.ceil(Math.hypot(wide, y)) + 1, Math.ceil(Math.hypot(wide, from.height - y)) + 1]
    const image = kept?.image.width === head + feet ? kept.image : sheet(head + feet, head + feet)
    const now = { image, x: lean > 0 ? feet : head, y: head, from, lean }
    const c = image.getContext('2d')
    c?.setTransform(1, 0, 0, 1, 0, 0)
    c?.clearRect(0, 0, image.width, image.height)
    c?.setTransform(Math.cos(lean), Math.sin(lean), -Math.sin(lean), Math.cos(lean), now.x, now.y)
    c?.drawImage(from, -x, -y)
    this.leaning.set(place, now)
    return now
  }

  /** Makes pictures that have been asked for, for so many milliseconds. Says whether it made any. */
  make(ms: number): boolean {
    const until = performance.now() + ms
    let made = false
    for (const [name, [motif, step]] of this.wanted) {
      if (made && performance.now() > until) break
      this.wanted.delete(name)
      motif.made.set(step, this.draw(motif, step * STEP))
      made = true
      this.empty = false
    }
    return made
  }

  private draw({ key, draw, size, small }: Motif, lean: number): Sprite {
    const { table, scale } = this
    const c = table.getContext('2d')
    if (!c) throw new Error('this browser cannot draw')
    const [fx, fy] = [Math.round(table.width / 2), Math.round(table.height - 20 * scale)]
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.clearRect(0, 0, table.width, table.height)
    c.setTransform(scale, 0, 0, -scale, fx, fy)
    c.rotate(-lean)
    c.scale(size, size)
    // The smaller the thing, the finer the pen: a village must not turn into a stain.
    const brush = new Brush(c, createRng(key), this.nib / Math.sqrt(size))
    draw(brush)
    const box = around(brush.box, size, lean)
    const [left, top] = [Math.max(0, Math.floor(fx + (box[0] - 1) * scale)), Math.max(0, Math.floor(fy - (box[3] + 1) * scale))]
    const image = sheet(Math.min(table.width, Math.ceil(fx + (box[2] + 1) * scale)) - left, Math.min(table.height, Math.ceil(fy - (box[1] - 1) * scale)) - top)
    image.getContext('2d')?.drawImage(table, -left, -top)
    return { image, x: fx - left, y: fy - top, shadow: small ? null : shadowOf(image, fx - left, fy - top), box }
  }
}

/** The picture as it looks when something else is to be seen: its colours are half way to one tone, its outline stays. */
export function paleOf(sprite: Sprite, tone: string, share: number): HTMLCanvasElement {
  if (sprite.pale) return sprite.pale
  const { image } = sprite
  const pale = sheet(image.width, image.height)
  const c = pale.getContext('2d')
  if (c) {
    c.drawImage(image, 0, 0)
    c.globalCompositeOperation = 'source-atop'
    c.globalAlpha = share
    c.fillStyle = tone
    c.fillRect(0, 0, pale.width, pale.height)
  }
  sprite.pale = pale
  return pale
}

/** The same picture in one tone, laid down on the ground. */
function shadowOf(image: HTMLCanvasElement, x: number, y: number): Sprite['shadow'] {
  const flat = sheet(Math.ceil(image.width + y * FALL[0]) + 2, Math.ceil(y * FALL[1] + (image.height - y)) + 2)
  const c = flat.getContext('2d')
  if (!c) return null
  // In two steps, first half as high and then as flat as it has to be: thin lines would otherwise be lost between the pixels.
  const half = sheet(image.width, Math.ceil(image.height / 2))
  half.getContext('2d')?.drawImage(image, 0, 0, half.width, half.height)
  c.setTransform(1, 0, -FALL[0] * 2, -FALL[1] * 2, x, 1)
  c.drawImage(half, -x, -y / 2)
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.globalCompositeOperation = 'source-in'
  c.fillStyle = 'rgba(125, 74, 104, 0.36)'
  c.fillRect(0, 0, flat.width, flat.height)
  return { image: flat, x, y: 1 }
}

function sheet(w: number, h: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, w)
  canvas.height = Math.max(1, h)
  return canvas
}

/** The upright box around a box that has been made larger and leans to the right. */
export function around([x0, y0, x1, y1]: Bounds, size: number, lean: number): Bounds {
  const [sin, cos] = [Math.sin(lean) * size, Math.cos(lean) * size]
  const corners = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x = 0, y = 0]) => [x * cos + y * sin, y * cos - x * sin] as const)
  const [xs, ys] = [corners.map((p) => p[0]), corners.map((p) => p[1])]
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]
}
