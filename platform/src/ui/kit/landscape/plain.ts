import type { Point } from './ink'

/**
 * The flat land under everything, seen from a low hill. The horizon is the line 0 of the picture, and
 * whatever lies on the plain is placed in metres, so that the river, the meadows and the plants all
 * grow towards us in the same way.
 */
const EYE = 3.5
const LENS = 900
const CENTRE = 800

/** From metres on the plain (to the right, away from us) to the paper. */
export function toPaper([x, away]: Point): Point {
  return [CENTRE + (LENS * x) / away, (LENS * EYE) / away]
}

/** From the paper back to metres on the plain. */
export function toPlain([x, y]: Point): Point {
  const away = (LENS * EYE) / y
  return [((x - CENTRE) * away) / LENS, away]
}

/** How long a metre is for something that stands on this line of the paper. */
export function metre(y: number): number {
  return y / EYE
}
