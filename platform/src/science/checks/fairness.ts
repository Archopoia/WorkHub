import { bothWays, number } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import { observable as declared } from '../calibration'
import { phi } from '../gaussian'
import { crowd, gaps, skillsOf, weighed, type Facing, type Gap } from './apart'
import { about } from './boxes'
import { elsewhere, type Elsewhere } from './elsewhere'
import { groupings, versus, type Grouping, type Versus } from './groups'
import { common, inUse, mixture, type Numbers } from './mirror'
import { adjusted, bothTails, chiSquareTail, leastSquares, mean, quantile, shareBelow, sum, variance } from './numbers'
import { heaps, type Result } from './results'
import { answer, around, waiting, type Check, type Estimate } from './verdict'
import type { Noted } from './within'

/**
 * Is a place fair at equal skill? Two groups may differ in a skill, and a place that shows it does
 * its work. It is unfair when people of equal skill, judged by all the other places, do differently
 * here. Then the place is changed. Results are never corrected by group.
 *
 * What the other places say about a group is drawn towards nothing at all when they say little, and
 * its uncertainty counts. Matching people by their score instead makes the group that is ahead look
 * less skilled than it is, and nearly every fair place unfair.
 */
export interface Shift {
  /** How far this group is ahead here, and how far ahead the other places let one expect it, in standard deviations of a result. */
  here: number
  elsewhere: number
  /** The difference of the two: how much better the group does here at equal skill. */
  shift: Estimate
  /** The same as pairs of people of equal skill, one from each group: the share in which this group's is ahead. One half is even. */
  ahead: Estimate
  /** How much the shift grows with each standard deviation of known skill. */
  bySkill: Estimate
  /** The same question asked of single chances, after Mantel and Haenszel, on the scale of the Educational Testing Service: below 1 is A, small. */
  delta: Estimate & { grade: 'A' | 'B' | 'C' }
  /** Chance of so large a shift if there were none, after asking about every place at once. */
  chance: number
}

/** People it takes in each group. */
export const PER_GROUP = 200
/** A shift larger than this is never left alone. */
const BIG = 0.2
/** As long as a shift this large would still fit, nothing is called fine. */
const HIDDEN = 0.5
/** Bands of equal skill in which single chances are counted. */
const BANDS = 8

const SAYS: Record<'fine' | 'open' | 'leaning' | 'uneven' | 'act' | 'alone', Text> = {
  fine: {
    en: 'At equal skill, {group} do about as well here as {others}. In 100 pairs, one person from each group, the first group is ahead {ahead} times. Anything from {low} to {high} would still fit what we saw.',
    fr: 'À compétence égale, {group} réussissent ici à peu près comme {others}. Sur 100 paires, une personne de chaque groupe, le premier groupe est devant {ahead} fois. Tout résultat de {low} à {high} resterait compatible avec ce que nous avons vu.',
  },
  open: {
    en: 'We cannot say yet whether {group} do as well here as {others} of equal skill. In 100 pairs, one person from each group, the first group could be ahead anything from {low} to {high} times.',
    fr: 'Nous ne pouvons pas encore dire si {group} réussissent ici comme {others} de même compétence. Sur 100 paires, une personne de chaque groupe, le premier groupe pourrait être devant de {low} à {high} fois.',
  },
  leaning: {
    en: 'At equal skill, {group} may do {how} here than {others}: in 100 pairs, the first group is ahead {ahead} times, and 50 would be even. That can still be chance, so we keep watching.',
    fr: 'À compétence égale, {group} réussissent peut-être {how} ici que {others} : sur 100 paires, le premier groupe est devant {ahead} fois, et 50 serait l’équilibre. Ce peut encore être le hasard : nous continuons d’observer.',
  },
  uneven: {
    en: 'On average, {group} do as well here as {others} of equal skill, but not at every level of skill. Somebody should watch both groups play.',
    fr: 'En moyenne, {group} réussissent ici comme {others} de même compétence, mais pas à tous les niveaux. Quelqu’un devrait regarder jouer les deux groupes.',
  },
  act: {
    en: 'At equal skill, {group} do {how} here than {others}: in 100 pairs, the first group is ahead {ahead} times, and 50 would be even. This place stays out of every estimate until it treats both alike.',
    fr: 'À compétence égale, {group} réussissent {how} ici que {others} : sur 100 paires, le premier groupe est devant {ahead} fois, et 50 serait l’équilibre. Ce lieu reste en dehors de toute estimation jusqu’à ce qu’il traite les deux groupes de la même façon.',
  },
  alone: {
    en: 'Judged by all other places, {group} do {how} here than {others}: in 100 pairs, the first group is ahead {ahead} times, and 50 would be even. No other place shows this skill, so either the groups truly differ in it or the place is unfair. It stays out of every estimate until a second place tells us which.',
    fr: 'D’après tous les autres lieux, {group} réussissent {how} ici que {others} : sur 100 paires, le premier groupe est devant {ahead} fois, et 50 serait l’équilibre. Aucun autre lieu ne montre cette compétence : soit les groupes y diffèrent vraiment, soit le lieu est injuste. Il reste en dehors de toute estimation jusqu’à ce qu’un second lieu nous dise lequel des deux.',
  },
}

const BETTER: Text = { en: 'better', fr: 'mieux' }
const WORSE: Text = { en: 'less well', fr: 'moins bien' }

/** Counts of one band of skill: yes and no in the group it is held against, yes and no in the group in question. */
export type Band = readonly [yes: number, no: number, theirYes: number, theirNo: number]

/** Mantel and Haenszel: the odds of a yes in one group against the other, at equal skill, over all bands (error after Robins, Breslow and Greenland). */
export function mantelHaenszel(bands: readonly Band[]): { odds: number; error: number; square: number; chance: number } {
  let [yes, expected, spread, r, s, pr, x, qs] = [0, 0, 0, 0, 0, 0, 0, 0]
  for (const [a, b, c, d] of bands) {
    const n = a + b + c + d
    if (n < 2) continue
    yes += a
    expected += ((a + b) * (a + c)) / n
    spread += ((a + b) * (c + d) * (a + c) * (b + d)) / (n * n * (n - 1))
    const [ad, bc, p, q] = [(a * d) / n, (b * c) / n, (a + d) / n, (b + c) / n]
    r += ad
    s += bc
    pr += p * ad
    x += p * bc + q * ad
    qs += q * bc
  }
  const square = Math.max(Math.abs(yes - expected) - 0.5, 0) ** 2 / spread
  return { odds: r / s, error: Math.sqrt(pr / (2 * r * r) + x / (2 * r * s) + qs / (2 * s * s)), square, chance: chiSquareTail(square, 1) }
}

/** What the Educational Testing Service makes of the odds: A is small, C is large and surely more than small. */
export function delta(odds: number, error: number): Shift['delta'] {
  const range = around(-2.35 * Math.log(odds), 2.35 * error)
  const size = Math.abs(range.value)
  const grade = size < 1 || Math.abs(Math.log(odds)) < quantile(0.975) * error ? 'A' : size >= 1.5 && size - 1 > quantile(0.95) * 2.35 * error ? 'C' : 'B'
  return { ...range, grade }
}

/** A result, what the other places say about the person, and what it looks like to a crowd. */
interface Seat {
  row: Result
  at: Float64Array
  known: Elsewhere
}

/** Everybody's place on the scale of the skill in question, as far as other places show it. */
function standings(seats: readonly Seat[], usual: (row: Result) => number, middle: number): number[] {
  const own = seats.map((s) => sum(s.known.parts.map(({ row, weight }) => weight * (row.at - usual(row)))))
  // Few chances press extreme results together, so the guesses are stretched back to the spread they should have.
  const stretch = Math.sqrt(mean(seats.map((s) => s.known.certainty * s.known.spread)) / variance(own))
  return own.map((v) => middle + stretch * v)
}

/** Every chance counted as yes or no, one voice per person, in bands of equal skill and equal cases. */
function bandsOf(groups: ReadonlyArray<{ seats: readonly Seat[]; skill: readonly number[] }>): Band[] {
  const sorted = groups.flatMap((g) => g.skill).sort((a, b) => a - b)
  const cuts = Array.from({ length: BANDS - 1 }, (_, k) => shareBelow(sorted, (k + 1) / BANDS))
  const everybody = groups.flatMap(({ seats, skill }, k) => seats.map(({ row }, i) => ({ row, k, band: cuts.filter((c) => (skill[i] as number) >= c).length })))
  return [...heaps(everybody, ({ row, band }) => `${band}:${[...new Set(row.pieces.map((e) => e.level))].sort().join()}`).values()].map((band) => {
    const yes = [0, 0]
    const all = [0, 0]
    for (const { row, k } of band) {
      yes[k] = (yes[k] as number) + sum(row.pieces.map((e) => e.hits)) / sum(row.pieces.map((e) => e.of))
      all[k] = (all[k] as number) + 1
    }
    const [a, c] = yes as [number, number]
    return [a, (all[0] as number) - a, c, (all[1] as number) - c]
  })
}

/** Everything about one question that does not depend on the other questions asked with it. */
function found(theirs: readonly Seat[], others: readonly Seat[], gap: Gap, usual: (row: Result) => number, numbers: Numbers): Omit<Shift, 'chance'> & { chances: [shift: number, bySkill: number, delta: number] } {
  const { row } = theirs[0] as Seat
  const everything = mixture(row.observable, row.station, 0).along
  const skills = skillsOf(row)
  const luck = shareBelow([...theirs, ...others].map((s) => s.row.luck).sort((a, b) => a - b), 0.5)
  const unit = Math.sqrt(common(everything, everything) + luck)
  const alike = Math.sqrt(common(everything, everything) - common(skills, skills) + luck)
  const ahead = (v: number): number => phi((v * unit) / (alike * Math.SQRT2))
  const shift = around((gap.found - gap.expected) / unit, gap.error / unit)
  const groups = [
    { seats: others, skill: standings(others, usual, -gap.expected / 2) },
    { seats: theirs, skill: standings(theirs, usual, gap.expected / 2) },
  ]
  const spread = Math.sqrt(variance(groups.flatMap((g) => g.skill)))
  const { b, se } = leastSquares(groups.flatMap(({ skill }, k) => skill.map((t) => [1, t / spread, k, (k * t) / spread])), groups.flatMap(({ seats }) => seats.map((s) => s.row.at / unit)))
  const { odds, error } = mantelHaenszel(bandsOf(groups))
  // Not knowing how far the groups truly differ leaves this answer open as well.
  const wide = Math.hypot(error, numbers(row.observable).slope * Math.sqrt(gap.open))
  return {
    here: gap.found / unit,
    elsewhere: gap.expected / unit,
    shift,
    ahead: { value: ahead(shift.value), low: ahead(shift.low), high: ahead(shift.high) },
    bySkill: around(b[3] as number, se[3] as number),
    delta: delta(odds, wide),
    chances: [bothTails((gap.found - gap.expected) / gap.error), bothTails((b[3] as number) / (se[3] as number)), bothTails(Math.log(odds) / wide)],
  }
}

/** Everything noted anywhere, for every way of grouping people, each group against the largest one. */
export function fairness(results: readonly Result[], numbers: Numbers = inUse): Array<Noted & Versus & Check<Shift>> {
  const records = heaps(results, (r) => r.person)
  const first = results.filter((r) => r.first && declared(r.observable).kind !== 'control')
  const things = [...heaps(first, (r) => `${r.observable}@${r.edition}`).values()].map((rows) => weighed(rows, numbers).map(({ row, at }): Seat => ({ row, at, known: elsewhere(records.get(row.person) as Result[], row.observable, row.station) })))
  return groupings(first).flatMap((grouping) => {
    const sizes = heaps(first.filter((r) => grouping.of(r) !== null), (r) => String(grouping.of(r)))
    const [largest, ...rest] = [...sizes].sort((a, b) => b[1].length - a[1].length).map(([group]) => group)
    return rest.flatMap((group) => compare(grouping, group, largest as string, things, numbers))
  })
}

function compare(grouping: Grouping, group: string, against: string, things: ReadonlyArray<readonly Seat[]>, numbers: Numbers): Array<Noted & Versus & Check<Shift>> {
  const sides = things.map((seats) => ({ theirs: seats.filter((s) => grouping.of(s.row) === group), others: seats.filter((s) => grouping.of(s.row) === against) })).filter((s) => s.theirs.length > 0 && s.others.length > 0)
  // Things seen by few people say little about the groups; ten in each is the least.
  const met = sides.filter((s) => Math.min(s.theirs.length, s.others.length) >= 10)
  const facing = met.map(({ theirs, others }): Facing => {
    const { row } = theirs[0] as Seat
    const everything = mixture(row.observable, row.station, 0).along
    const of = (seats: readonly Seat[]): Facing['theirs'] => crowd(seats.map((s) => ({ person: s.row.person, at: s.at })), common(everything, everything))
    return { station: row.station, skills: skillsOf(row), theirs: of(theirs), others: of(others) }
  })
  const apart = gaps(facing)
  const usual = new Map(sides.flatMap(({ theirs, others }) => [theirs, others].map((seats): [string, number] => [key((seats[0] as Seat).row, grouping), mean(seats.map((s) => s.row.at))])))
  const ready = met.flatMap((side, i) => (Math.min(side.theirs.length, side.others.length) < PER_GROUP ? [] : [{ side, ...found(side.theirs, side.others, apart[i] as Gap, (r) => usual.get(key(r, grouping)) ?? r.at, numbers) }]))
  // Every place is asked the same question, so the chance of a false alarm is shared out among them.
  const shared = [0, 1, 2].map((k) => adjusted(ready.map((r) => r.chances[k] as number)))
  const shown = heaps(met.flatMap((s) => about((s.theirs[0] as Seat).row.observable).map((skill) => ({ skill, station: (s.theirs[0] as Seat).row.station }))), (x) => x.skill)
  return sides.map((side): Noted & Versus & Check<Shift> => {
    const { row } = side.theirs[0] as Seat
    const what = { station: row.station, edition: row.edition, observable: row.observable, ...versus(grouping, group, against) }
    const people = side.theirs.length + side.others.length
    const i = ready.findIndex((r) => r.side === side)
    const answered = ready[i]
    if (!answered) return { ...what, ...waiting(Math.min(side.theirs.length, side.others.length), PER_GROUP, 'group', people) }
    const { side: _, chances: __, ...rest } = answered
    const [chance, bySkill, single] = shared.map((s) => s[i] as number) as [number, number, number]
    const sure = (chance < 0.05 && Math.abs(rest.shift.value) > BIG) || (single < 0.05 && rest.delta.grade !== 'A')
    const kind = sure
      ? about(row.observable).every((skill) => shown.get(skill)?.some((x) => x.station !== row.station)) ? 'act' : 'alone'
      : Math.abs(rest.shift.value) > BIG ? 'leaning' : bySkill < 0.05 ? 'uneven' : rest.shift.low < -HIDDEN || rest.shift.high > HIDDEN ? 'open' : 'fine'
    const of100 = (v: number): Text => bothWays((l) => number(100 * v, 0, l))
    const says = trBoth(SAYS[kind], { group: what.group.called, others: what.against.called, how: rest.shift.value > 0 ? BETTER : WORSE, ahead: of100(rest.ahead.value), low: of100(rest.ahead.low), high: of100(rest.ahead.high) })
    return { ...what, ...answer<Shift>(sure ? 'act' : kind === 'fine' ? 'fine' : 'look', says, { have: Math.min(side.theirs.length, side.others.length), needs: PER_GROUP, of: 'group' }, { ...rest, chance }, people) }
  })
}

function key(r: Result, grouping: Grouping): string {
  return `${r.observable}@${r.edition}:${grouping.of(r)}`
}
