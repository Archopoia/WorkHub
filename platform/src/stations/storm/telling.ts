import { trBoth, type Text } from '@/i18n/text'
import type { Count, Fact } from '@/science/evidence'
import { toneOf } from '../common'
import type { Hat, Part } from './camp'
import type { Choice, Open, Worth } from './cost'
import { metres } from './layout'
import { full, GOODS } from './story'

/** A choice that counts, with what it was worth. */
export interface Weighed extends Choice, Worth {}

/** A part that says something. */
export interface Seen {
  part: Part
  wind: boolean
  choices: Weighed[]
}

/** The counted sentences of a visit, each with one small scene that really took place. */
export function tell(seen: readonly Seen[]): Fact[] {
  const [still, windy] = [half(seen, false), half(seen, true)]
  const facts: Fact[] = []
  if (still) facts.push({ id: 'storm.before', facet: 'prioritising', text: trBoth(STILL, { ...still.count }), tone: toneOf(still.share), count: still.count })
  // A card about pressure shows this sentence alone, so it holds the other half as well.
  if (windy) facts.push({ id: 'storm.wind', facet: 'pressure', text: still ? trBoth(BESIDE, { ...windy.count, hits0: still.count.hits, of0: still.count.of }) : trBoth(WINDY, { ...windy.count }), tone: toneOf(windy.share), count: windy.count })
  return withMoments(facts, still, windy)
}

const STILL: Text = {
  en: 'In still air, took the hat next whose waiting would have cost most in {hits} of {of} choices.',
  fr: 'Sans vent, a pris ensuite le chapeau dont l’attente aurait coûté le plus dans {hits} choix sur {of}.',
}
const WINDY: Text = {
  en: 'With a gust every five seconds, took the hat next whose waiting would have cost most in {hits} of {of} choices.',
  fr: 'Avec une rafale toutes les cinq secondes, a pris ensuite le chapeau dont l’attente aurait coûté le plus dans {hits} choix sur {of}.',
}
const BESIDE: Text = {
  en: 'With a gust every five seconds, took the hat next whose waiting would have cost most in {hits} of {of} choices; in still air, in {hits0} of {of0}.',
  fr: 'Avec une rafale toutes les cinq secondes, a pris ensuite le chapeau dont l’attente aurait coûté le plus dans {hits} choix sur {of} ; sans vent, dans {hits0} sur {of0}.',
}

/** Everything that was chosen in still air, or everything that was chosen in the wind. */
interface Half {
  count: Count
  share: number
  scenes: Scene[]
}

function half(seen: readonly Seen[], wind: boolean): Half | null {
  const parts = seen.filter((x) => x.wind === wind)
  const choices = parts.flatMap((x) => x.choices)
  if (choices.length === 0) return null
  const count = { hits: choices.filter((c) => c.near).length, of: choices.length }
  return { count, share: count.hits / count.of, scenes: parts.flatMap(scenesOf) }
}

/** One scene of something that worked and one of something that did not, where a visit has both. The half in which more worked tells the first. */
function withMoments(facts: readonly Fact[], still: Half | null, windy: Half | null): Fact[] {
  const windier = (windy?.share ?? 0) > (still?.share ?? 0)
  const first = clearest(windier ? windy : still, true, null)
  const second = clearest(windier ? still : windy, false, first)
  return facts.map((fact) => {
    const moment = (fact.id === 'storm.wind') === windier ? first : second
    return moment ? { ...fact, moment } : fact
  })
}

/** A choice between two hats that stood for something, told as it looked. */
interface Scene {
  worked: boolean
  /** How much the two were apart in what they would have cost. */
  apart: number
  text: Text
}

/** The scene in which most hung on the choice, of the wanted kind if there is one. */
function clearest(from: Half | null, worked: boolean, told: Text | null): Text | null {
  const scenes = (from?.scenes ?? []).filter((x) => x.text.en !== told?.en).toSorted((a, b) => b.apart - a.apart)
  return (scenes.find((x) => x.worked === worked) ?? scenes[0])?.text ?? null
}

function scenesOf({ part, wind, choices }: Seen): Scene[] {
  const climbing = part.hats[0]?.joints !== null
  const [contrasts, intro] = climbing ? [CLIMBING, CLIMB[wind ? 'wind' : 'still']] : [RAISED, OFF[wind ? 'wind' : 'still']]
  return choices.flatMap((c) => {
    const at = c.open.findIndex((x) => x.hat === c.chosen)
    const [own, cost] = [c.open[at] as Open, c.costs[at] as number]
    const way = (x: Open): number => metres(c.here, x.hat, x.halts)
    // Beside a good choice stands one that would have cost clearly more, beside another the one that would have cost least.
    const isOther = (x: Open, j: number): boolean => (c.near ? (c.costs[j] as number) - cost >= c.stake : x.hat === c.best)
    return c.open.flatMap((x, j) => {
      if (j === at || !isOther(x, j)) return []
      return contrasts.flatMap((it): Scene[] => {
        const end = it.fits(own, x, way) ? it.a : it.fits(x, own, way) ? it.b : null
        if (!end) return []
        const [a, b] = end === it.a ? [own, x] : [x, own]
        const holds = ({ hat }: Open): Text => full(GOODS[(part.hats[hat] as Hat).goods] as Text)
        return [{ worked: c.near, apart: Math.abs((c.costs[j] as number) - cost), text: joined(intro, it.both, trBoth(end, { a: holds(a), b: holds(b) })) }]
      })
    })
  })
}

const joined = (...parts: readonly Text[]): Text => ({ en: parts.map((x) => x.en).join(' '), fr: parts.map((x) => x.fr).join(' ') })

/** Two hats that are up at once, by what sets them apart for somebody who can only go to one. */
interface Contrast {
  fits(a: Open, b: Open, way: (x: Open) => number): boolean
  both: Text
  /** What somebody does who goes to the first hat, or to the second. {a} and {b} are what stands under them. */
  a: Text
  b: Text
}

const isFew = (x: Open): boolean => x.baskets <= 2
const isMany = (x: Open): boolean => x.baskets >= 4
const isLow = (x: Open): boolean => x.halts <= 2
const isHigh = (x: Open): boolean => x.halts >= 4
const isAtTheTop = (x: Open): boolean => (x.joints ?? 0) <= 3
const isMuchNearer = (a: Open, b: Open, way: (x: Open) => number): boolean => 1.5 * way(a) <= way(b)

const OFF: Record<'still' | 'wind', Text> = {
  still: { en: 'Two of the big hats that cover a camp’s stores have come off.', fr: 'Deux des grands chapeaux qui protègent les réserves d’un campement se sont soulevés.' },
  wind: { en: 'A red wind goes over a camp, gust after gust. Two of the big hats that cover its stores have come off.', fr: 'Un vent rouge passe sur un campement, rafale après rafale. Deux des grands chapeaux qui protègent ses réserves se sont soulevés.' },
}
const RAISED: readonly Contrast[] = [
  {
    fits: (a, b, way) => isFew(a) && isMany(b) && isMuchNearer(a, b, way),
    both: { en: 'The near one covers a basket or two, the far one a whole pile.', fr: 'Le plus proche n’abrite qu’un panier ou deux, l’autre toute une pile.' },
    a: { en: 'You begin with the near one, and the far one goes on losing bowls of {b}.', fr: 'Vous commencez par le plus proche, et l’autre continue de perdre des bols {b}.' },
    b: { en: 'You leave the near one and walk to the far one.', fr: 'Vous laissez le plus proche et vous marchez jusqu’à l’autre.' },
  },
  {
    fits: (a, b) => isMany(a) && isHigh(a) && isLow(b) && b.baskets <= a.baskets - 2,
    both: { en: 'One covers a whole pile but stands high, and it will take a lot of pulling to bring it down. The other covers fewer baskets and is almost down.', fr: 'L’un abrite toute une pile, mais il est très haut, et il faudra tirer longtemps pour le ramener. L’autre abrite moins de paniers, et il est presque en bas.' },
    a: { en: 'You take the rope of the high one. While you pull, the other goes on losing bowls of {b}.', fr: 'Vous prenez la corde du plus haut. Pendant que vous tirez, l’autre continue de perdre des bols {b}.' },
    b: { en: 'You bring the low one down first. While you pull, the other goes on losing bowls of {a}.', fr: 'Vous ramenez d’abord le plus bas. Pendant que vous tirez, l’autre continue de perdre des bols {a}.' },
  },
  {
    fits: (a, b) => Math.abs(a.baskets - b.baskets) <= 1 && isLow(a) && isHigh(b),
    both: { en: 'Both cover about as many baskets. One is almost down, the other stands high and will take a lot of pulling.', fr: 'Ils abritent à peu près autant de paniers. L’un est presque en bas, l’autre est très haut, et il faudra tirer longtemps pour le ramener.' },
    a: { en: 'You bring the low one down first. While you pull, the other goes on losing bowls of {b}.', fr: 'Vous ramenez d’abord le plus bas. Pendant que vous tirez, l’autre continue de perdre des bols {b}.' },
    b: { en: 'You take the rope of the high one. While you pull, the other goes on losing bowls of {a}.', fr: 'Vous prenez la corde du plus haut. Pendant que vous tirez, l’autre continue de perdre des bols {a}.' },
  },
  {
    fits: (a, b) => a.baskets <= 3 && isMany(b) && b.baskets >= a.baskets + 2 && Math.abs(a.halts - b.halts) <= 1,
    both: { en: 'Both will take about as much pulling, but one covers a few baskets and the other a whole pile.', fr: 'Il faudra tirer à peu près autant pour l’un que pour l’autre, mais l’un abrite quelques paniers et l’autre toute une pile.' },
    a: { en: 'You begin with the few, and the other goes on losing bowls of {b}.', fr: 'Vous commencez par les quelques paniers, et l’autre continue de perdre des bols {b}.' },
    b: { en: 'You begin with the pile.', fr: 'Vous commencez par la pile.' },
  },
]

const CLIMB: Record<'still' | 'wind', Text> = {
  still: { en: 'Two of the big hats that cover a camp’s stores are climbing up their reeds. At the top they fly off with all their baskets.', fr: 'Deux des grands chapeaux qui protègent les réserves d’un campement montent le long de leur roseau. Arrivés en haut, ils s’envolent avec tous leurs paniers.' },
  wind: { en: 'A red wind goes over a camp, and with every gust two of the big hats that cover its stores climb higher up their reeds. At the top they fly off with all their baskets.', fr: 'Un vent rouge passe sur un campement et, à chaque rafale, deux des grands chapeaux qui protègent ses réserves montent un peu plus le long de leur roseau. Arrivés en haut, ils s’envolent avec tous leurs paniers.' },
}
const CLIMBING: readonly Contrast[] = [
  {
    fits: (a, b) => isFew(a) && isAtTheTop(a) && isMany(b) && (b.joints ?? 0) > (a.joints ?? 0),
    both: { en: 'One is almost at the top, with a basket or two. The other is lower down, with a whole bunch of them.', fr: 'L’un est presque en haut, avec un panier ou deux. L’autre est plus bas, avec toute une grappe.' },
    a: { en: 'You take the rope of the one near the top, and the other goes on climbing.', fr: 'Vous prenez la corde de celui du haut, et l’autre continue de monter.' },
    b: { en: 'You leave the one near the top and take the rope of the other.', fr: 'Vous laissez celui du haut et vous prenez la corde de l’autre.' },
  },
  {
    fits: (a, b) => a.baskets >= 3 && b.baskets >= 3 && isAtTheTop(a) && (b.joints ?? 0) >= (a.joints ?? 0) + 3,
    both: { en: 'Both carry a good many baskets. One is almost at the top, the other still has a long way to go.', fr: 'Tous deux portent beaucoup de paniers. L’un est presque en haut, l’autre a encore du chemin.' },
    a: { en: 'You take the rope of the one near the top, and the other goes on climbing.', fr: 'Vous prenez la corde de celui du haut, et l’autre continue de monter.' },
    b: { en: 'You take the rope of the lower one, and the one near the top goes on climbing.', fr: 'Vous prenez la corde du plus bas, et celui du haut continue de monter.' },
  },
  {
    fits: (a, b, way) => isFew(a) && isMany(b) && isMuchNearer(a, b, way),
    both: { en: 'The near one carries a basket or two, the far one a whole bunch.', fr: 'Le plus proche porte un panier ou deux, l’autre toute une grappe.' },
    a: { en: 'You begin with the near one, and the far one goes on climbing.', fr: 'Vous commencez par le plus proche, et l’autre continue de monter.' },
    b: { en: 'You leave the near one and walk to the far one.', fr: 'Vous laissez le plus proche et vous marchez jusqu’à l’autre.' },
  },
  {
    fits: (a, b) => isFew(a) && isMany(b),
    both: { en: 'One carries a basket or two, the other a whole bunch.', fr: 'L’un porte un panier ou deux, l’autre toute une grappe.' },
    a: { en: 'You take the rope of the one with the basket or two, and the other goes on climbing.', fr: 'Vous prenez la corde de celui qui en porte le moins, et l’autre continue de monter.' },
    b: { en: 'You take the rope of the one with the whole bunch.', fr: 'Vous prenez la corde de celui qui en porte le plus.' },
  },
]
