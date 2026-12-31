import { mix } from '@/ui/kit/landscape/hours'
import type { Point } from '@/ui/kit/landscape/ink'
import { INK, oval, type Brush } from '../../brush'
import { PAINT as P } from '../../palette'

/** How a place looks from above. Asleep it is broken and dry; `awake`, with an open job that leads there, it is mended and the water is back. */
export type PlaceDrawing = (b: Brush, awake: boolean) => void

/** The colour of the sand, into which everything fades that nobody looks after. */
export const DUST = '#e3c69d'

/** The colour of a thing, or what the sun has left of it. */
export const dyed = (awake: boolean): ((color: string) => string) => (color) => (awake ? color : mix(color, DUST, 0.56))

/** An opening in a wall, solid black as a pen fills it. */
export function hole(b: Brush, x: number, y: number, wide: number, high: number, color = INK): void {
  b.flat([[x - wide / 2, y], [x - wide / 2, y], [x - wide / 2, y + high * 0.7], [x, y + high * 1.12], [x + wide / 2, y + high * 0.7], [x + wide / 2, y], [x + wide / 2, y]], color)
}

/** A small fire with its foot at `x`, `y`. */
export function flame(b: Brush, x: number, y: number, size: number): void {
  b.form([[x - size * 0.5, y], [x - size * 0.7, y + size * 0.6], [x, y + size * 1.9], [x, y + size * 1.9], [x + size * 0.6, y + size * 0.7], [x + size * 0.45, y]], P.gold, { side: size * 0.4, under: 0, deep: 0.1, hatch: 0, line: 0.7 })
}

/** Tufts at the edge of a wall that has water again. */
export function moss(b: Brush, places: ReadonlyArray<Point>, size = 3): void {
  for (const [x, y] of places) b.form(oval(x, y, size, size * 0.62, 0, 360, 9).map(([px, py], i): Point => [px, py + (i % 2 ? 0.7 : -0.2)]), P.moss, { side: size * 0.6, under: size * 0.3, hatch: 0, line: 0.65 })
}
