import { onBall, unit, type View } from './ball'
import { kept, lying, rows, type Turn } from './turn'

const DEGREE = Math.PI / 180

/** How the land lies when nobody has touched it: north up, seen a little from the south, so that the Houses in the north stand on the horizon. */
export const AT_REST = lying(0, 12 * DEGREE)

/** From how close the land can be seen: 1 shows all of it. It comes to rest at one of these, because everything is drawn anew for each. */
const ZOOMS = [1, 1.2, 1.44, 1.72] as const
/** As close as one gets. */
export const CLOSEST = 1.72

/** The next distance in one direction or the other. */
export function nextZoom(zoom: number, step: 1 | -1): number {
  const inwards = step === 1 ? ZOOMS : ZOOMS.toReversed()
  return inwards.find((z) => (z - zoom) * step > 0.01) ?? (step === 1 ? CLOSEST : 1)
}

/** The distance closest to where somebody let go. */
export function nearestZoom(zoom: number): number {
  return ZOOMS.reduce<number>((best, z) => (Math.abs(z - zoom) < Math.abs(best - zoom) ? z : best), 1)
}

/**
 * Where the ball lies in a picture of a given size. Coming closer means flying lower: the horizon
 * stays where it is and the ball grows downwards out of the picture.
 */
export function framed(w: number, h: number, zoom: number, turn: Turn): View {
  // In narrow pictures the Houses on both sides need room, too: they lean out over the rim.
  const r = Math.min(w * 0.424, h * 0.455)
  // Above the horizon the name of a House needs some sky. Upright pictures have it to spare.
  const sky = Math.max(h * 0.095, Math.min(104, h - 2 * r))
  return { x: w / 2, y: sky + r * zoom, r: r * zoom, turn }
}

/** Keeps the empty far side of the ball out of sight. */
export function within(turn: Turn): Turn {
  return kept(turn, 24 * DEGREE, 42 * DEGREE)
}

/** Where a place of the land comes to lie, and how far it leans towards us. */
export function seenAt({ x, y, r, turn }: View, [px, pz]: readonly [number, number]): readonly [x: number, y: number, z: number] {
  const [a, b, c] = onBall(px, pz)
  const m = rows(turn)
  const at = (row: number): number => (m[row] ?? 0) * a + (m[row + 1] ?? 0) * b + (m[row + 2] ?? 0) * c
  return [x + r * at(0), y - r * at(3), at(6)]
}

/** How far the land leans away from us while we look at a House, in degrees. Below zero it leans towards us, which leaves more room between the House and what stands before it. */
const LEANS = [5, 0, -5, -10, -15] as const

/** Where a place lies on the land, in metres. */
interface Lies {
  x: number
  z: number
}

/** Whether a place stands so close before a House that it hides more than its doorstep. */
function hides({ x, z }: Lies, house: readonly [number, number], view: View): boolean {
  const u = unit(view.r)
  const [[px, py], [hx, hy]] = [seenAt(view, [x, z]), seenAt(view, house)]
  return Math.abs(px - hx) < 56 * u && py > hy && py - hy < 48 * u
}

/** Whether a House, up to 62 units tall with its flag, has room for its name, up to five lines with a frame: beside it, or above it where the picture is narrow. */
const named = (house: readonly [number, number], view: View, w: number): boolean => w >= 640 || seenAt(view, house)[1] - 62 * unit(view.r) > 122

/**
 * The land turned so that a House stands on the horizon and its water runs down towards us, from as
 * close as the whole course can be seen. Where one of `places` would hide it or its name finds no
 * room, it comes further over to us.
 */
export function facing(w: number, h: number, house: readonly [number, number], course: ReadonlyArray<readonly [number, number]>, places: readonly Lies[]): { turn: Turn; zoom: number } {
  const leaning = (degrees: number): Turn => lying(Math.atan2(house[0], -house[1]), degrees * DEGREE)
  const whole = LEANS.flatMap((degrees) => {
    const turn = leaning(degrees)
    const zoom = ZOOMS.findLast((z) => {
      const view = framed(w, h, z, turn)
      return z < CLOSEST && course.every((p) => {
        const [x, y] = seenAt(view, p)
        return x > w * 0.06 && x < w * 0.94 && y < h * 0.9
      })
    })
    return zoom === undefined ? [] : [{ turn, zoom }]
  })
  const best = whole.find(({ turn, zoom }) => {
    const view = framed(w, h, zoom, turn)
    return named(house, view, w) && !places.some((p) => hides(p, house, view))
  })
  return best ?? whole.at(-1) ?? { turn: leaning(LEANS[0]), zoom: 1 }
}

/** The land turned so that one place lies in the upper half of the picture, where things stand upright and hide nothing. */
export function showing([x, z]: readonly [number, number]): Turn {
  const far = Math.hypot(x, z)
  // The hub itself lies in no direction, and what is close to it can be seen from everywhere.
  return far < 1 ? AT_REST : lying(Math.atan2(x, -z), 4 * DEGREE)
}
