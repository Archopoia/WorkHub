import { DAWN, sceneOf, search, STAY, type Circle, type Day, type People } from './rounds'
import { netOf, PLACES, START, stretchesBetween, wayTo, type Net, type Valley } from './valley'

/** Twine's own morning, with which the practice begins. Nobody deals it: it follows from the valley. */

/** People at the two houses she goes to, and at others who are still waiting when the rack is empty. */
const HERS: readonly People[] = [2, 4]
const TAKEN: People = 2
const LEFT: readonly People[] = [1, 2, 1]
/** Noon's rack holds no more than this in the gentlest band. */
const RACK = 12

/** The nearest of some houses, the first of equals. */
const nearestOf = (net: Net, houses: readonly number[], from: number): number | null =>
  houses.reduce<number | null>((best, h) => (best === null || stretchesBetween(net, from, h) < stretchesBetween(net, from, best) ? h : best), null)

/**
 * The house nearest to the start, then the one nearest to that; the rack holds just what this takes. On the way the
 * musicians take a third circle along. In the second rules she goes to the second house by way of the reed bed, and
 * those who live there have no reeds. Null where the valley has no such morning, or where her round is not the best one.
 */
export function twinesDay(valley: Valley): Day | null {
  const net = netOf(valley)
  const first = nearestOf(net, valley.houses, START)
  const over = valley.cutter ?? first
  const second = nearestOf(net, valley.houses.filter((h) => h !== first), over ?? START)
  if (first === null || second === null || over === null) return null
  const there = stretchesBetween(net, START, first)
  const walked = there + stretchesBetween(net, first, over) + stretchesBetween(net, over, second)
  const jars = walked + HERS.length
  const hers = [first, second].map((at, i): Circle => ({ at, people: HERS[i] ?? 1, until: STAY, reeds: i === 0 || valley.cutter === null }))
  const others = valley.houses.filter((h) => h !== first && h !== second)
  const parade = valley.cutter === null ? paradeBy(valley, net, others, [first, second], there + 1, walked) : null
  if (jars > RACK || (valley.cutter === null && !parade)) return null
  const free = others.filter((h) => !parade?.way.includes(h)).sort((a, b) => stretchesBetween(net, START, b) - stretchesBetween(net, START, a))
  const left = LEFT.map((people, i): Circle => ({ at: free[i] ?? START, people, until: STAY, reeds: true }))
  if (free.length < LEFT.length) return null
  const circles = [...hers, ...(parade ? [{ at: parade.at, people: TAKEN, until: parade.way.length - 1, reeds: true }] : []), ...left]
  const day: Day = { jars, circles, way: parade?.way ?? [], change: 'none', after: 0, behind: 'strap' }
  return search(sceneOf(valley, day), DAWN).people === 6 ? day : null
}

/** A way of the musicians that ends at one of these houses while Twine walks from her first to her second one, and passes neither. */
function paradeBy(valley: Valley, net: Net, houses: readonly number[], hers: readonly number[], from: number, to: number): { at: number; way: number[] } | null {
  const [, second = START] = hers
  const near = houses.toSorted((a, b) => stretchesBetween(net, second, a) - stretchesBetween(net, second, b))
  for (const at of near) {
    for (const [bench] of PLACES.entries()) {
      const long = valley.cairns[bench] ? stretchesBetween(net, bench, at) : 0
      if (long < from || long > to || houses.includes(bench)) continue
      const way = [bench, ...wayTo(net, bench, at)]
      if (!way.some((cairn) => cairn === START || hers.includes(cairn))) return { at, way }
    }
  }
  return null
}
