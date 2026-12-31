import { createRng, type Rng } from '@/core/rng'
import type { Band, Deal } from '../contract'
import type { Hat, Kind, Part } from './camp'
import { RUN, WALK } from './cost'
import { bestOf, earned, ONE_EYED, type OneEyed } from './ways'

export interface Form {
  /** The second set of rules: hats that climb a reed and fly away with everything. */
  climbing: boolean
  parts: Part[]
}

type Range = readonly [least: number, most: number]
/** Baskets, and halts to haul or, where hats climb, joints left. */
type Make = readonly [baskets: Range, need: Range]

/** What a part is made of: hats that are up when it begins, and hats to come, group by group, each group at one jolt. */
interface Recipe<Name> {
  up: readonly Name[]
  later: readonly (readonly Name[])[]
}

const RAISED = {
  heavy: [[5, 6], [5, 6]],
  gush: [[5, 6], [1, 2]],
  fair: [[4, 5], [3, 3]],
  good: [[3, 4], [1, 2]],
  drip: [[1, 2], [4, 6]],
  crumb: [[1, 1], [1, 2]],
} satisfies Record<string, Make>

const CLIMBING = {
  prize: [[4, 6], [3, 5]],
  patient: [[4, 6], [6, 9]],
  mid: [[3, 3], [3, 7]],
  bait: [[1, 2], [2, 3]],
  small: [[1, 2], [4, 8]],
} satisfies Record<string, Make>

const RAISED_PARTS: Record<Kind, Recipe<keyof typeof RAISED>> = {
  plain: { up: ['heavy', 'gush', 'good', 'drip'], later: [['gush'], ['fair'], ['good'], ['heavy'], ['crumb'], ['drip']] },
  crossed: { up: ['heavy', 'heavy', 'good', 'crumb'], later: [['heavy'], ['good'], ['good'], ['crumb'], ['drip'], ['drip']] },
  flurry: { up: ['heavy', 'good', 'drip'], later: [['good'], ['heavy'], ['heavy', 'good', 'crumb'], ['drip'], ['crumb']] },
}

const CLIMBING_PARTS: Record<Kind, Recipe<keyof typeof CLIMBING>> = {
  plain: { up: ['prize', 'prize', 'patient', 'mid', 'bait'], later: [['prize'], ['patient'], ['mid'], ['bait'], ['small']] },
  crossed: { up: ['prize', 'prize', 'patient', 'bait', 'bait'], later: [['prize'], ['patient'], ['mid'], ['bait'], ['bait']] },
  flurry: { up: ['prize', 'patient', 'bait', 'bait'], later: [['prize'], ['bait'], ['prize', 'bait', 'patient'], ['mid']] },
}

/** Every climbing hat is the same work, however high it stands. */
export const CLIMBING_HALTS = 3

interface Plan {
  still: readonly Kind[]
  squalls: readonly Kind[]
}

const PROGRAMME: readonly [Record<Band, Plan>, Record<Band, Plan>] = [
  {
    1: { still: ['plain'], squalls: ['plain', 'crossed'] },
    2: { still: ['crossed'], squalls: ['crossed', 'flurry'] },
    3: { still: ['flurry'], squalls: ['crossed', 'flurry'] },
  },
  {
    1: { still: ['plain', 'plain'], squalls: ['plain', 'crossed', 'crossed'] },
    2: { still: ['plain', 'crossed'], squalls: ['crossed', 'crossed', 'flurry'] },
    3: { still: ['crossed', 'flurry'], squalls: ['crossed', 'flurry', 'flurry'] },
  },
]

/** The parts of a visit, the still ones first. Free play never shows a flurry. */
export function programme({ band, family, free }: Pick<Deal, 'band' | 'family' | 'free'>): Array<Pick<Part, 'kind' | 'wind'>> {
  const { still, squalls } = (PROGRAMME[family] ?? PROGRAMME[0])[band]
  const shown = (kind: Kind): Kind => (free && kind === 'flurry' ? 'crossed' : kind)
  return [...still.map((kind) => ({ kind: shown(kind), wind: false })), ...squalls.map((kind) => ({ kind: shown(kind), wind: true }))]
}

/** Draws ten hats and gives each a place. */
function draw(rng: Rng, climbing: boolean, kind: Kind): Hat[] {
  const goods = rng.shuffle(Array.from({ length: 10 }, (_, i) => i))
  const hat = ([baskets, need]: Make, at: number): Hat => ({ goods: goods.pop() as number, baskets: rng.int(...baskets), halts: climbing ? CLIMBING_HALTS : rng.int(...need), joints: climbing ? rng.int(...need) : null, at })
  const make = climbing ? (name: string): Make => CLIMBING[name as keyof typeof CLIMBING] : (name: string): Make => RAISED[name as keyof typeof RAISED]
  const { up, later }: Recipe<string> = climbing ? CLIMBING_PARTS[kind] : RAISED_PARTS[kind]
  const groups = kind === 'flurry' ? later : rng.shuffle(later)
  let at = 0
  const hats = up.map((name) => hat(make(name), 0))
  groups.forEach((group, i) => {
    // Several at once are given room before and after.
    at += rng.int(2, 3) + (group.length > 1 ? 1 : 0) + ((groups[i - 1]?.length ?? 0) > 1 ? 4 : 0)
    hats.push(...group.map((name) => hat(make(name), at)))
  })
  return rng.shuffle(hats)
}

/** Share of best play that no way of choosing with one eye shut may earn. */
const LIMIT: Record<Kind, number> = { plain: 0.65, crossed: 0.45, flurry: 0.45 }

/** How a part is tried out. */
interface Trial {
  wind: boolean
  pace: number
  /** Seconds of looking before each way. */
  look: number
  /** How much more a one-eyed way may earn here. */
  more: number
  /** How many choices that count best play has to meet. */
  least: number
}
const TRIALS = {
  still: { wind: false, pace: RUN, look: 0, more: 0, least: 4 },
  run: { wind: true, pace: RUN, look: 0.8, more: 0, least: 4 },
  walk: { wind: true, pace: WALK, look: 2.5, more: 0.15, least: 3 },
  /** A squall for somebody who does not want to be hurried. */
  calm: { wind: false, pace: RUN, look: 0, more: 0.15, least: 0 },
} satisfies Record<string, Trial>

type Test = readonly [eye: OneEyed | 'both', trial: keyof typeof TRIALS]
type Sets<T> = readonly [raised: T, climbing: T]

/** Ways that do not care where a hat stands while the air is still: they are tried before the hats are given places. */
const PLACELESS: Sets<readonly OneEyed[]> = [
  ['most baskets', 'lowest'],
  ['highest', 'most baskets', 'lowest'],
]
/**
 * All others, those that throw out most for their trouble first, or a visit would take several times as long to
 * deal. Two never come near a limit where hats do not climb and are left out there: always the highest, and too
 * few choices for somebody who walks.
 */
const STILL: Sets<readonly Test[]> = [
  [['next round the ring', 'still'], ['nearest', 'still'], ['longest up', 'still'], ['newest', 'still']],
  [['longest up', 'still'], ['next round the ring', 'still'], ['nearest', 'still'], ['newest', 'still']],
]
const SQUALL: Sets<readonly Test[]> = [
  [
    ['most baskets', 'run'], ['nearest', 'walk'], ['next round the ring', 'walk'], ['nearest', 'run'], ['next round the ring', 'run'], ['lowest', 'run'], ['most baskets', 'walk'], ['longest up', 'run'],
    ['longest up', 'walk'], ['newest', 'run'], ['nearest', 'calm'], ['next round the ring', 'calm'], ['lowest', 'walk'], ['longest up', 'calm'], ['newest', 'calm'], ['newest', 'walk'], ['both', 'run'],
  ],
  [
    ['highest', 'run'], ['nearest', 'run'], ['longest up', 'run'], ['next round the ring', 'run'], ['longest up', 'walk'], ['nearest', 'walk'], ['highest', 'walk'], ['next round the ring', 'walk'], ['both', 'run'], ['longest up', 'calm'],
    ['most baskets', 'run'], ['most baskets', 'walk'], ['next round the ring', 'calm'], ['nearest', 'calm'], ['both', 'walk'], ['newest', 'run'], ['newest', 'walk'], ['lowest', 'run'], ['lowest', 'walk'], ['newest', 'calm'],
  ],
]

/** Whether a part tells somebody who looks at one thing from somebody who weighs both, and offers the latter enough choices. */
function passes(part: Part, [eye, name]: Test): boolean {
  const { wind, pace, look, more, least }: Trial = TRIALS[name]
  if (eye === 'both') return earned(part, wind, (sight) => bestOf(sight, wind ? pace : null), pace, look).choices >= least
  return earned(part, wind, ONE_EYED[eye], pace, look).share <= LIMIT[part.kind] + more
}

/** Ways to give the hats of one draft their places before others are drawn. */
const PLACINGS = 6
/** Drafts for one part after which the last is taken as it is. One in twenty or thirty passes, so nobody has ever got there. */
const DRAFTS = 1000

/** Two steps, because most drafts can be thrown out before anybody has walked: first the hats, then their places. */
function dealPart(rng: Rng, climbing: boolean, { kind, wind }: Pick<Part, 'kind' | 'wind'>): Part {
  const set = climbing ? 1 : 0
  const before: Test[] = [...PLACELESS[set].map((eye): Test => [eye, wind ? 'calm' : 'still']), ...(wind ? [] : ([['both', 'still']] as Test[]))]
  const after = wind ? SQUALL[set] : STILL[set]
  for (let drafts = 1; ; drafts++) {
    const draft: Part = { kind, wind, hats: draw(rng, climbing, kind) }
    if (drafts === DRAFTS) return draft
    if (!before.every((test) => passes(draft, test))) continue
    for (let placings = 0; placings < PLACINGS; placings++) {
      const part = { ...draft, hats: rng.shuffle(draft.hats) }
      if (after.every((test) => passes(part, test))) return part
    }
  }
}

export function deal({ seed, band, family, free }: Deal): Form {
  const rng = createRng(seed).fork('storm')
  const climbing = family === 1
  return { climbing, parts: programme({ band, family, free }).map((part, i) => dealPart(rng.fork(i), climbing, part)) }
}
