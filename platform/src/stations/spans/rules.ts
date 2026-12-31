import { createRng } from '@/core/rng'
import type { Band, Deal, Rules, Timed } from '../contract'
import { crossing, leaningLine, oldField, stands, tie, tread, untouched, type Site, type Span } from './piles'
import { read, type Step } from './reading'

/**
 * The High Spans: rows of old piles lead from a stone rim across a sleeping cloud to a spring, and gutters
 * laid over them would bring its water to a dry grove. Nobody can tell which pile bears. Whoever comes down
 * with one stands halfway between the gutters and a row of full pots, and either is a way to help. The cloud
 * breathes in all the while and closes every bay after the same time, whatever was done there.
 *
 * What is looked at: whether somebody goes back after a fall, and at which end of a crack they begin.
 */

/** Bays, each with a grove and a span, and each with a crack in the path behind it. */
export const BAYS = 3
/** Rows of piles between the rim and the rock. */
export const ROWS = 5
/** Steps of the stair that stand out of the cloud when somebody arrives; when the last has gone under, the bay closes. */
export const STEPS = 7
/** Pots in a bay: three for each of its eight willows. */
export const POTS = 24

/** Slanted spans run off to one side on their way out. Free play never shows them. */
export type Kind = 'straight' | 'slanted'

export interface Bay {
  kind: Kind
  span: Span
}

export interface Form {
  /** 0: old piles, 1: leaning ones. */
  family: 0 | 1
  bays: Bay[]
  /** Behind every bay the rim is split: one row of piles on one half of it, two on the other. */
  cracks: Array<{ wideInside: boolean; narrow: Span; wide: Span }>
}

export interface BayLog {
  /** Somebody stood on one of its piles. */
  tried: boolean
  /** The last gutter reached the trough on the rock. */
  over: boolean
  falls: number
  gold: number
  pots: number
}

export interface State {
  at: 'way' | 'bay' | 'crack' | 'done'
  /** The bay one is in or on the way to; at a crack, the one before it. */
  bay: number
  /** Steps of the stair the cloud has climbed. */
  step: number
  site: Site
  logs: BayLog[]
}

export type Action =
  /** Onto the landing of the next bay. The cloud begins to breathe in. */
  | { do: 'arrive' }
  /** Onto a pile, over a gutter just laid to it: which of those in reach, counted from the left. Null where there is only the one. */
  | { do: 'stand'; pile: number | null }
  /** Ropes that pull at a pile that has leant over, from the left and from the right. */
  | { do: 'rope'; left: number; right: number }
  /** The last gutter lies in the trough. */
  | { do: 'over' }
  /** A pot for a hanging willow. */
  | { do: 'pot' }
  /** The cloud climbs a step of the stair. The place does that by itself. */
  | { do: 'rise' }
  /** The first gutter at a crack, at its wide or its narrow end. */
  | { do: 'end'; wide: boolean }
  /** Nobody touched the gutters at a crack, so others laid them. */
  | { do: 'laid' }

/** Old piles in reach, row by row. */
export const OLD: Record<Band, readonly number[]> = { 1: [3, 3, 3, 3, 3], 2: [4, 4, 3, 3, 3], 3: [4, 4, 4, 4, 4] }
/** Ropes the five leaning piles of a bay take together, for three bays in any order. */
export const PULLS: Record<Band, readonly number[]> = { 1: [4, 4, 5], 2: [4, 5, 5], 3: [5, 5, 5] }
/** How many of the three spans run off to one side. */
export const SLANTED: Record<Band, number> = { 1: 1, 2: 2, 3: 3 }
/** How far a slanted span has run off by the time it reaches the rock, in decimetres. */
const SLANT = 15

function draw({ seed, band, family: set, free }: Deal): Form {
  const rng = createRng(seed).fork('spans')
  const family = set % 2 === 0 ? 0 : 1
  const pulls = rng.shuffle(PULLS[band])
  const bays = rng.shuffle([0, 1, 2]).map((place, i): Bay => {
    const own = rng.fork(`bay ${i}`)
    const kind = !free && place < SLANTED[band] ? 'slanted' : 'straight'
    const slant = kind === 'straight' ? 0 : own.chance(0.5) ? SLANT : -SLANT
    return { kind, span: family === 0 ? oldField(own, OLD[band], slant) : leaningLine(own, ROWS, pulls[i] as number, slant) }
  })
  // The wide end lies inside at one or two of the three, so that keeping to one side is not a choice between them.
  const cracks = rng.shuffle([true, false, rng.chance(0.5)]).map((wideInside, i) => {
    const own = rng.fork(`crack ${i}`)
    const over = (rows: number): Span => crossing(own, family === 0 ? 'old' : 'leaning', rows)
    return { wideInside, narrow: over(1), wide: over(2) }
  })
  return { family, bays, cracks }
}

/** What hands do and what the cloud does. Whatever is impossible just now leaves the state as it is. */
function act(form: Form, s: State, a: Action): State {
  switch (a.do) {
    case 'arrive':
      return s.at === 'way' ? { ...s, at: 'bay', step: 0, site: untouched((form.bays[s.bay] as Bay).span), logs: [...s.logs, { tried: false, over: false, falls: 0, gold: 0, pots: 0 }] } : s
    case 'end':
    case 'laid':
      if (s.at !== 'crack') return s
      return s.bay === BAYS - 1 ? { ...s, at: 'done' } : { ...s, at: 'way', bay: s.bay + 1 }
    default:
      return s.at === 'bay' ? work((form.bays[s.bay] as Bay).span, s, s.logs[s.bay] as BayLog, a) : s
  }
}

function work(span: Span, s: State, log: BayLog, a: Exclude<Action, { do: 'arrive' | 'end' | 'laid' }>): State {
  const noted = (change: Partial<BayLog>): BayLog[] => [...s.logs.slice(0, -1), { ...log, ...change }]
  switch (a.do) {
    case 'stand': {
      const site = tread(span, s.site, a.pile)
      if (site === s.site) return s
      return { ...s, site, logs: noted({ tried: true, gold: site.gold, falls: log.falls + (site.gold === s.site.gold ? 1 : 0) }) }
    }
    case 'rope': {
      const site = tie(span, s.site, a.left, a.right)
      return site === s.site ? s : { ...s, site }
    }
    case 'over':
      return stands(span, s.site) ? { ...s, at: 'crack', logs: noted({ over: true }) } : s
    case 'pot':
      return log.pots < POTS ? { ...s, logs: noted({ pots: log.pots + 1 }) } : s
    case 'rise':
      return { ...s, step: s.step + 1, at: s.step + 1 === STEPS ? 'crack' : 'bay' }
  }
}

const begin = (form: Form): State => ({ at: 'way', bay: 0, step: 0, site: untouched((form.bays[0] as Bay).span), logs: [] })

/** A record played over again, step by step. Whatever was impossible has left no trace. */
function stepsOf(form: Form, record: readonly Timed<Action>[]): Step[] {
  const steps: Step[] = []
  let before = begin(form)
  for (const { a } of record) {
    const after = act(form, before, a)
    if (after !== before) steps.push({ before, a, after })
    before = after
  }
  return steps
}

export const rules: Rules<Form, State, Action> = {
  deal: draw,
  begin,
  act,
  // The last thing counted is the first gutter at the last crack. What follows is told and hauled, and not noted.
  over: (_, s) => s.at === 'done',
  // Goes by the breath of the cloud alone, so that neither kind of work seems to get anybody further.
  progress: (_, s) => (s.at === 'done' ? 1 : (s.bay + (s.at === 'bay' ? (0.9 * s.step) / STEPS : s.at === 'crack' ? 0.9 : 0)) / BAYS),
  read: (form, record) => {
    const steps = stepsOf(form, record)
    return read(form, steps, steps.at(-1)?.after ?? begin(form))
  },
}
