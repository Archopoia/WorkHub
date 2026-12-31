import { FLOCK } from '@/science/evidence'

/**
 * One evening at the bottom of the dry sea. Some guests want to sleep, five beds stand in the sand, and
 * three lookouts have each tried some of them. Nobody knows enough alone. The traveller tells the lookouts
 * who the guests are, asks about beds, and asks again where an answer cannot be relied on yet.
 *
 * A hidden profile with simulated partners after Weidmann and Deming's work on teams: they say what they
 * believe, answer only what is asked, let one see whether more is left, and never say that something matters.
 */

/** The nests, from the left. */
export type Lookout = 0 | 1 | 2
/** From the left: the wooden lady, the boat, the shell, the anchor, the stern window. */
export type Bed = 0 | 1 | 2 | 3 | 4
/** One of eight things that keep people awake or, in the second set of rules, without which they cannot sleep. */
export type Matter = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7

export type PerLookout<T> = [T, T, T]
export type PerBed<T> = [T, T, T, T, T]

export const LOOKOUTS: readonly Lookout[] = [0, 1, 2]
export const BEDS: readonly Bed[] = [0, 1, 2, 3, 4]
export const MATTERS: readonly Matter[] = [0, 1, 2, 3, 4, 5, 6, 7]

export const perLookout = <T>(make: (who: Lookout) => T): PerLookout<T> => [make(0), make(1), make(2)]
export const perBed = <T>(make: (bed: Bed) => T): PerBed<T> => [make(0), make(1), make(2), make(3), make(4)]

/**
 * The five small misunderstandings, in the order of their levels of difficulty: something wrong hangs on a
 * rail; the other one who has slept there shakes their head; something is kept back; a shrug; the pelican said so.
 */
export const LAPSES = ['misheard', 'conflict', 'quiet', 'unsure', 'hearsay'] as const
export type Lapse = (typeof LAPSES)[number]

/** Something a lookout found in a bed. */
export interface Find {
  by: Lookout
  bed: Bed
  matter: Matter
  lapse: Lapse | null
  /** False when the lookout is mistaken, which a second look settles. */
  so: boolean
}

/** Something that drops out of the nest that has just answered. */
export interface Errand {
  /** The answer after which it drops. */
  after: number
  /** Which thing it is, an index into the errands of the story. */
  scene: number
  /** Its owner has no other. */
  lacks: boolean
  /** Its owner waves after it, whether they need it back or not. */
  calls: boolean
}

/** Who has dropped something, from the easiest to judge to the hardest: a wave shows the way, or leads astray. */
export const OWNERS: ReadonlyArray<Pick<Errand, 'lacks' | 'calls'>> = [
  { lacks: true, calls: true },
  { lacks: true, calls: false },
  { lacks: false, calls: false },
  { lacks: false, calls: true },
]

export interface Evening {
  /** Which set of rules: 0, lookouts tell what troubled them; 1, what they slept well on. */
  family: 0 | 1
  /** What tonight's guests cannot bear, or cannot do without: one thing for each guest. */
  needs: readonly Matter[]
  right: Bed
  /** The two lookouts who have slept in each bed; nobody where strangers are asleep, as in the practice. */
  slept: PerBed<readonly Lookout[]>
  /** In the order in which they come out of the sacks. */
  finds: readonly Find[]
  /** One lookout mishears who the guests are and hangs out one thing in place of another. */
  wrong: { by: Lookout; misses: Matter; hangs: Matter } | null
  errands: readonly Errand[]
  /** Lamps on every yard. */
  lamps: PerLookout<number>
  /** The camp that comes late finds a lamp fewer on every yard. */
  late: boolean
  /** Holds a misunderstanding that free play never shows. */
  kept: boolean
  /** Match is there: she stops guests who are beckoned too early, and the last lamp of a yard stays. */
  practice: boolean
}

/** What hangs on a rail: nothing, what the lookout misheard, or one of everything the guests hold. */
export type Rail = 'bare' | 'misheard' | 'right'
/** No rope has been handed up; one that sags, because something is still in the sack; one drawn straight. */
export type Rope = 'none' | 'sagging' | 'straight'

/** One answer, for one lamp. */
export interface Answer {
  by: Lookout
  /** The bed asked about, null when the lookout was shown the guests. */
  bed: Bed | null
  /** The lookout knew who wants to sleep when they were asked. */
  told: boolean
}

/** How an evening stands. */
export interface Night {
  lamps: PerLookout<number>
  rails: PerLookout<Rail>
  ropes: PerLookout<PerBed<Rope>>
  /** The sack of this rope has been gone through with the rail as it hangs now. */
  searched: PerLookout<PerBed<boolean>>
  /** Finds that have come out of the sacks, as indices, in that order. */
  out: number[]
  /** Those among them whose doubt has been settled. */
  clear: number[]
  answers: Answer[]
  /** Misunderstandings that have shown themselves, with the lamps that lookout had left. */
  met: Partial<Record<Lapse, number>>
  mended: Lapse[]
  /** Errands whose thing was handed up. */
  brought: number[]
  /** How often Match had to point at something still open. */
  pointed: number
  /** Animals by each bed when the guests were beckoned. */
  flock: PerBed<number> | null
  began: number
  ended: number | null
}

export function freshNight(e: Evening, began: number): Night {
  return {
    lamps: [...e.lamps],
    rails: perLookout(() => 'bare'),
    ropes: perLookout(() => perBed(() => 'none')),
    searched: perLookout(() => perBed(() => false)),
    out: [],
    clear: [],
    answers: [],
    met: {},
    mended: [],
    brought: [],
    pointed: 0,
    flock: null,
    began,
    ended: null,
  }
}

/** A copy that can be written on. */
export function draft(n: Night): Night {
  return {
    ...n,
    lamps: [...n.lamps],
    rails: [...n.rails],
    ropes: perLookout((who) => [...n.ropes[who]]),
    searched: perLookout((who) => [...n.searched[who]]),
    out: n.out.slice(),
    clear: n.clear.slice(),
    answers: n.answers.slice(),
    met: { ...n.met },
    mended: n.mended.slice(),
    brought: n.brought.slice(),
  }
}

// Asking ----------------------------------------------------------------------------------------------------------

/** What hangs on a lookout's rail. */
export function hanging(e: Evening, n: Night, who: Lookout): readonly Matter[] {
  const rail = n.rails[who]
  if (rail === 'bare') return []
  const { wrong } = e
  return rail === 'misheard' && wrong ? e.needs.map((m) => (m === wrong.misses ? wrong.hangs : m)) : e.needs
}

/** Finds still in the sack a lookout keeps for a bed. */
export function inSack(e: Evening, n: Night, who: Lookout, bed: Bed): number[] {
  const left: number[] = []
  e.finds.forEach((f, i) => {
    if (f.bed === bed && f.by === who && !n.out.includes(i)) left.push(i)
  })
  return left
}

/** A find that has come out and cannot be relied on yet. */
export function inDoubt(e: Evening, n: Night, find: number): boolean {
  const lapse = e.finds[find]?.lapse
  return (lapse === 'unsure' || lapse === 'conflict' || lapse === 'hearsay') && !n.clear.includes(find)
}

/** What lies by a bed or dangles on its way there: finds that came down a rope, without those that went back up for good. */
export function atBed(e: Evening, n: Night, bed: Bed): number[] {
  return n.out.filter((i) => e.finds[i]?.bed === bed && (e.finds[i]?.so || inDoubt(e, n, i)))
}

/** Whether a lookout has a lamp left for this, and anything to do with that bed. */
export function canAnswer(e: Evening, n: Night, who: Lookout, bed: Bed | null): boolean {
  return n.ended === null && n.lamps[who] > 0 && (bed === null || e.slept[bed]?.includes(who) === true)
}

/**
 * A lookout takes the end of a rope, or feels a tug at one they have. Writes on the night it is given:
 * dealing plays thousands of evenings, and `actOn` hands it a draft.
 */
export function answer(e: Evening, n: Night, who: Lookout, bed: Bed | null): void {
  if (!e.practice || n.lamps[who] > 1) n.lamps[who]--
  n.answers.push({ by: who, bed, told: n.rails[who] === 'right' })
  if (bed === null) look(e, n, who)
  else dig(e, n, who, bed)
}

/** They look down at the carpet and hang out one of everything the guests hold. */
function look(e: Evening, n: Night, who: Lookout): void {
  const before = n.rails[who]
  const mishears = e.wrong?.by === who
  if (mishears && before === 'bare') {
    n.rails[who] = 'misheard'
    n.met.misheard = n.lamps[who]
  } else {
    n.rails[who] = 'right'
    if (mishears && before === 'misheard') n.mended.push('misheard')
  }
  if (n.rails[who] === before) return
  for (const bed of BEDS) {
    n.searched[who][bed] = false
    if (n.ropes[who][bed] === 'straight' && inSack(e, n, who, bed).length > 0) n.ropes[who][bed] = 'sagging'
  }
}

/** They settle what is in doubt on this rope, then reach into the sack of this bed. */
function dig(e: Evening, n: Night, who: Lookout, bed: Bed): void {
  const doubts = n.out.filter((i) => e.finds[i]?.by === who && e.finds[i]?.bed === bed && inDoubt(e, n, i))
  for (const i of doubts) {
    n.clear.push(i)
    mend(n, e.finds[i]?.lapse)
  }
  const sack = inSack(e, n, who, bed)
  if (n.rails[who] === 'bare') {
    // Without knowing who wants to sleep they bring whatever comes first.
    const next = doubts.length === 0 ? sack.shift() : undefined
    if (next !== undefined) bring(e, n, next)
    n.ropes[who][bed] = sack.length > 0 ? 'sagging' : 'straight'
    return
  }
  const quiet = sack.filter((i) => e.finds[i]?.lapse === 'quiet')
  if (n.searched[who][bed]) {
    for (const i of quiet) {
      bring(e, n, i)
      mend(n, 'quiet')
    }
    n.ropes[who][bed] = 'straight'
    return
  }
  n.searched[who][bed] = true
  const asked = hanging(e, n, who)
  for (const i of sack) if (!quiet.includes(i) && asked.includes((e.finds[i] as Find).matter)) bring(e, n, i)
  n.ropes[who][bed] = quiet.length > 0 ? 'sagging' : 'straight'
  if (quiet.length > 0) n.met.quiet ??= n.lamps[who]
}

function bring(e: Evening, n: Night, find: number): void {
  n.out.push(find)
  const f = e.finds[find]
  if (f?.lapse && inDoubt(e, n, find)) n.met[f.lapse] ??= n.lamps[f.by]
}

function mend(n: Night, lapse: Lapse | null | undefined): void {
  if (lapse && !n.mended.includes(lapse)) n.mended.push(lapse)
}

/** Answers during which a dropped thing can be handed up, or left. */
const STAYS = 3

/** The thing lying below a nest at the moment, as an index into the errands of the evening. */
export function dropped(e: Evening, n: Night): number | null {
  const used = n.answers.length
  const i = n.ended === null ? e.errands.findIndex(({ after }) => used >= after && used < after + STAYS) : -1
  return i < 0 || n.brought.includes(i) ? null : i
}

/** The lookout who dropped it: whoever had just answered. */
export function ownerOf(e: Evening, n: Night, errand: number): Lookout | null {
  const at = e.errands[errand]
  return at ? (n.answers[at.after - 1]?.by ?? null) : null
}

// What the beds say -------------------------------------------------------------------------------------------------

/** Everything by a bed that concerns tonight's guests, beyond doubt or not yet. */
export function lying(e: Evening, n: Night, bed: Bed): { sure: Matter[]; maybe: Matter[] } {
  const sure: Matter[] = []
  const maybe: Matter[] = []
  for (const i of n.out) {
    const f = e.finds[i]
    if (f?.bed !== bed || !e.needs.includes(f.matter)) continue
    if (inDoubt(e, n, i)) maybe.push(f.matter)
    else if (f.so) sure.push(f.matter)
  }
  return { sure, maybe }
}

/** A lookout has nothing more to say about a bed that these guests need to know. */
function through(e: Evening, n: Night, who: Lookout, bed: Bed): boolean {
  return n.ropes[who][bed] === 'straight' && (n.rails[who] === 'right' || inSack(e, n, who, bed).length === 0)
}

/**
 * How a bed stands, as far as one can know: out of the question, open, open with half of it told and nothing
 * against it, or beyond doubt the right one.
 */
export type Standing = 'out' | 'open' | 'half' | 'settled'

export function standing(e: Evening, n: Night, bed: Bed): Standing {
  const who = e.slept[bed]
  if (who.length === 0) return 'out'
  const { sure, maybe } = lying(e, n, bed)
  if (e.family === 0) {
    if (sure.length > 0) return 'out'
    if (maybe.length > 0) return 'open'
    const done = who.filter((w) => through(e, n, w, bed)).length
    return done === who.length ? 'settled' : done > 0 ? 'half' : 'open'
  }
  const missing = e.needs.filter((m) => !sure.includes(m))
  if (missing.length === 0) return 'settled'
  if (missing.some((m) => !maybe.includes(m)) && who.every((w) => through(e, n, w, bed))) return 'out'
  return missing.length === 1 && maybe.length === 0 ? 'half' : 'open'
}

const WEIGHT: Record<Standing, number> = { out: 0, open: 1, half: 2, settled: 1 }

/**
 * How likely each bed is to be the right one, for somebody who has understood everything the lookouts said.
 * The shares are honest: of beds told as a third, a third turn out right (tests/heliograph.test.ts).
 */
export function chances(e: Evening, n: Night): PerBed<number> {
  const all = perBed((bed) => standing(e, n, bed))
  const settled = all.includes('settled')
  const weight = perBed((bed) => (settled && all[bed] !== 'settled' ? 0 : WEIGHT[all[bed]]))
  const sum = weight.reduce((a, b) => a + b, 0)
  return perBed((bed) => weight[bed] / sum)
}

/** How much has been drawn out of the lookouts, by the share of the right bed: nothing for one in five, all of it beyond doubt. */
export const drawn = (share: number): number => Math.max(0, (share - 1 / BEDS.length) / (1 - 1 / BEDS.length))

/** Nothing is left open: one bed has all of it. */
export const isKnown = (shares: readonly number[]): boolean => shares.includes(1)

// The herd ----------------------------------------------------------------------------------------------------------

function spreads(beds: number, animals: number): number[][] {
  if (beds === 1) return [[animals]]
  return Array.from({ length: animals + 1 }, (_, n) => spreads(beds - 1, animals - n).map((rest) => [n, ...rest])).flat()
}

/** All ways to spread the six animals over the beds. */
export const SPREADS = spreads(BEDS.length, FLOCK) as Array<PerBed<number>>

/** How well a herd lies by what is known, 1 at most. Animals that lie nowhere count as spread evenly. */
export function fit(flock: readonly number[], shares: readonly number[]): number {
  const idle = (FLOCK - flock.reduce((a, b) => a + b, 0)) / BEDS.length
  return 1 - shares.reduce((sum, p, bed) => sum + Math.abs(((flock[bed] ?? 0) + idle) / FLOCK - p), 0) / 2
}

/** The spread that fits what is known best; of several, the one nearest to how the animals already lie. */
export function bestSpread(shares: readonly number[], near: readonly number[] = []): PerBed<number> {
  let best: PerBed<number> = [0, 0, 0, 0, 0]
  let most = -Infinity
  for (const flock of SPREADS) {
    const value = fit(flock, shares) + overlap(flock, near) * 1e-6
    if (value > most + 1e-9) {
      most = value
      best = flock
    }
  }
  return best
}

/** Animals that two spreads leave at the same beds. */
export function overlap(a: readonly number[], b: readonly number[]): number {
  return a.reduce((sum, n, bed) => sum + Math.min(n, b[bed] ?? 0), 0)
}

/** Where the guests go to sleep: to most of the animals, at a tie to the bed farther left. */
export function chosen(flock: readonly number[]): Bed {
  return BEDS.reduce<Bed>((best, bed) => ((flock[bed] ?? 0) > (flock[best] ?? 0) ? bed : best), 0)
}
