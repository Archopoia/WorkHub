import { bothWays, day } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import type { Foretold } from './foretell'
import { mean, sum } from './numbers'
import { heaps } from './results'
import { answer, around, waiting, type Check, type Estimate } from './verdict'
import type { Noted } from './within'

/**
 * Does a place still give what it gave? Every week, what first-time visitors did is held against what
 * was expected of them. Small differences in one direction add up until they cannot be luck any more:
 * solutions that got around, a fault in a new edition, or other people coming.
 * Expected means expected of an average newcomer. Forecasts made for the person would carry a fault
 * of one place on to all the places visited after it.
 */
export interface Drift {
  /** Batches of a week or more, each with the people in it and how far they were off together, in standard errors. */
  weeks: Array<{ from: number; people: number; off: number }>
  /** Page's two running sums after each batch: above and below what was expected. */
  above: number[]
  below: number[]
  /** First day of the batch in which the change began. Null when there is none. */
  since: number | null
  /** How far people have been off since then, in standard deviations of a result. */
  size: number | null
  /** How far the people of the last quarter have been off, change or no change. */
  lately: Estimate & { people: number }
}

/** Each batch may be off by this much without adding up; the alarm goes off at that much. A place that is well raises one false alarm in about 460 weeks. */
const SLACK = 0.5
const ALARM = 5
/** A change smaller than this, in standard deviations of a result, is watched and not acted upon. The same bar as for fairness. */
const BIG = 0.2
/** People in a batch: weeks are put together until there are as many. */
const BATCH = 30
const BATCHES = 4
const QUARTER = 91

/** Page's running sums over a row of standard scores, and where an alarm went off. */
export function runningSums(z: readonly number[]): { above: number[]; below: number[]; alarm: number | null } {
  const above: number[] = []
  const below: number[] = []
  let alarm: number | null = null
  let up = 0
  let down = 0
  z.forEach((v, i) => {
    up = Math.max(0, up + v - SLACK)
    down = Math.max(0, down - v - SLACK)
    above.push(up)
    below.push(down)
    if (alarm === null && Math.max(up, down) > ALARM) alarm = i
  })
  return { above, below, alarm }
}

const SAYS: Record<'fine' | 'lookBetter' | 'lookWorse' | 'actBetter' | 'actWorse', Text> = {
  fine: { en: 'Week after week, first visits to this place turn out as expected.', fr: 'Semaine après semaine, les premières visites de ce lieu se passent comme prévu.' },
  lookBetter: { en: 'For some weeks, first visits here have gone a little better than expected. That can still be chance, so we keep watching.', fr: 'Depuis quelques semaines, les premières visites de ce lieu se passent un peu mieux que prévu. Ce peut encore être le hasard : nous continuons d’observer.' },
  lookWorse: { en: 'For some weeks, first visits here have gone a little less well than expected. That can still be chance, so we keep watching.', fr: 'Depuis quelques semaines, les premières visites de ce lieu se passent un peu moins bien que prévu. Ce peut encore être le hasard : nous continuons d’observer.' },
  actBetter: { en: 'Since {since}, first visits here go better than expected. Solutions may have got around, or something in the place has changed. It rests until we know.', fr: 'Depuis le {since}, les premières visites de ce lieu se passent mieux que prévu. Des solutions ont pu circuler, ou quelque chose a changé dans le lieu. Il reste au repos jusqu’à ce que nous sachions.' },
  actWorse: { en: 'Since {since}, first visits here go less well than expected. Something in the place has changed, or other people come. It rests until we know.', fr: 'Depuis le {since}, les premières visites de ce lieu se passent moins bien que prévu. Quelque chose a changé dans le lieu, ou d’autres personnes viennent. Il reste au repos jusqu’à ce que nous sachions.' },
}

/** Whole days since 2020-01-01 as a calendar day. */
function calendar(days: number): string {
  return new Date(Date.UTC(2020, 0, 1 + days)).toISOString().slice(0, 10)
}

/** Everything noted anywhere, week by week, on people who had never been there. */
export function drift(rows: readonly Foretold[]): Array<Noted & Check<Drift>> {
  return [...heaps(rows.filter((r) => r.fresh), (r) => `${r.observable}@${r.edition}`).values()].map((own) => {
    const { station, edition, observable } = own[0] as Foretold
    const batches: Foretold[][] = []
    let open: Foretold[] = []
    for (const [, week] of [...heaps(own, (r) => String(Math.floor(r.day / 7)))].sort((a, b) => Number(a[0]) - Number(b[0]))) {
      open = [...open, ...week]
      if (open.length < BATCH) continue
      batches.push(open)
      open = []
    }
    if (batches.length < BATCHES) return { station, edition, observable, ...waiting(own.length, BATCH * BATCHES) }
    const off = (r: Foretold): number => (r.seen - r.usual) / r.usualSpread
    const weeks = batches.map((b) => ({ from: b.reduce((day, r) => Math.min(day, r.day), Number.POSITIVE_INFINITY), people: b.length, off: sum(b.map(off)) / Math.sqrt(b.length) }))
    const { above, below, alarm } = runningSums(weeks.map((w) => w.off))
    // The sum that went off, or the one that stands higher today; it was last at nothing just before the change.
    const at = alarm ?? weeks.length - 1
    const better = (above[at] as number) > (below[at] as number)
    const start = (better ? above : below).slice(0, at).lastIndexOf(0) + 1
    const since = alarm === null ? null : (weeks[start] as { from: number }).from
    const size = alarm === null ? null : mean(batches.slice(start).flat().map(off))
    const last = own.reduce((day, r) => Math.max(day, r.day), 0)
    const recent = own.filter((r) => r.day > last - QUARTER)
    const lately = { ...around(mean(recent.map(off)), 1 / Math.sqrt(recent.length)), people: recent.length }
    const verdict = size !== null && Math.abs(size) >= BIG ? 'act' : size !== null || Math.max(above[at] as number, below[at] as number) > ALARM - 1 ? 'look' : 'fine'
    const kind = verdict === 'fine' ? verdict : (`${verdict}${better ? 'Better' : 'Worse'}` as const)
    const says = trBoth(SAYS[kind], since === null ? {} : { since: bothWays((l) => day(calendar(since), {}, l)) })
    return { station, edition, observable, ...answer<Drift>(verdict, says, { have: own.length, needs: BATCH * BATCHES, of: 'people' }, { weeks, above, below, since, size, lately }) }
  })
}
