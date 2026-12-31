import { domain, type Facet } from '@/science/taxonomy'

/** Radius of the middle, where nothing is drawn, and of the rim. */
export const CORE = 34
export const RIM = 186
/** The band around the rim that carries the names of the directions. */
export const NAMES = { from: RIM + 16, to: RIM + 42 } as const

/** A distance from the middle for a value in the unit of `facetStanding`; two units on either side of the usual fill the wheel. */
export function radiusOf(value: number): number {
  const share = (Math.max(-2, Math.min(2, value)) + 2) / 4
  return CORE + (RIM - CORE) * share
}

/** A point on the wheel: degrees clockwise from north, distance from the middle. */
export function point(degrees: number, radius: number): readonly [x: number, y: number] {
  const a = (degrees * Math.PI) / 180
  return [Math.sin(a) * radius, -Math.cos(a) * radius]
}

const write = (degrees: number, radius: number): string => point(degrees, radius).map((v) => v.toFixed(2)).join(' ')

/** The outline of a piece of a ring. */
export function ringPiece(from: number, to: number, inner: number, outer: number): string {
  const wide = to - from > 180 ? 1 : 0
  return `M${write(from, inner)}L${write(from, outer)}A${outer} ${outer} 0 ${wide} 1 ${write(to, outer)}L${write(to, inner)}A${inner} ${inner} 0 ${wide} 0 ${write(from, inner)}Z`
}

/** Part of a circle. With `back` it runs the other way, so that words along it stand upright in the lower half. */
export function arc(from: number, to: number, radius: number, back = false): string {
  const [a, b] = back ? [to, from] : [from, to]
  return `M${write(a, radius)}A${radius} ${radius} 0 0 ${back ? 0 : 1} ${write(b, radius)}`
}

/** The slice of the wheel that belongs to a skill. The skills of one direction share its eighth in equal parts. */
export function sliceOf(facet: Facet): { from: number; to: number } {
  const home = domain(facet.domain)
  const width = 45 / home.facets.length
  const from = home.angle - 22.5 + width * home.facets.indexOf(facet.id)
  return { from, to: from + width }
}

/** Where the names around the wheel stand: beside it, never closer than `gap` to one another. */
export function placeNames(angles: readonly number[], radius: number, gap: number): Array<{ x: number; y: number; side: 'left' | 'right' | 'middle' }> {
  const spots = angles.map((angle) => {
    const [x, y] = point(angle, radius)
    const side: 'left' | 'right' | 'middle' = Math.abs(x) < 1 ? 'middle' : x > 0 ? 'right' : 'left'
    return { x, y, side }
  })
  for (const side of ['left', 'right'] as const) {
    // From the height of the middle outwards, each name makes room for the one before it.
    const own = spots.filter((s) => s.side === side)
    let last = -Infinity
    for (const s of own.filter((o) => o.y >= 0).sort((a, b) => a.y - b.y)) last = s.y = Math.max(s.y, last + gap)
    last = Infinity
    for (const s of own.filter((o) => o.y < 0).sort((a, b) => b.y - a.y)) last = s.y = Math.min(s.y, last - gap)
  }
  return spots
}
