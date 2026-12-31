import { bothWays, day as inWords, number } from '@/i18n/format'
import { plural, trBoth, type Text } from '@/i18n/text'
import type { Station } from '@/stations/contract'
import { runningSums } from '../checks/drift'
import { mean, sum, variance } from '../checks/numbers'
import { countedVisits, heaps, resultsOf, type Result } from '../checks/results'
import { answer, around, clears, waiting, type Check, type Estimate } from '../checks/verdict'
import type { StationId } from '../evidence'
import { wilson } from '../interval'
import type { Study } from '../study'
import { facet, type FacetId } from '../taxonomy'
import { INVITED } from './play'
import { isOpening, skillsAt } from './reads'
import { join } from './report'

/**
 * The weekly watch. It looks at sets of rules and at crowds, never at one person: has a set of rules
 * got around, do too many people meet the same one, does coming back give what we take off, and do
 * newcomers still do what newcomers always did?
 *
 * It takes any study: invented people here, visitors on the day there are some.
 */

/** One visit with everything it noted taken together. */
export interface Given {
  person: string
  station: StationId
  edition: number
  family: number
  day: number
  /** Nothing was known of the place before. */
  fresh: boolean
  /** Drawn by lot to come back, rather than back of their own accord. */
  invited: boolean
  /** The standing that explains the visit best, with the usual practice taken off. */
  at: number
}

/** Every counted visit of a study in that form. */
export function givenIn(study: Study, results: readonly Result[] = resultsOf(study)): Given[] {
  const rows = heaps(results, (r) => `${r.person} ${r.visit}`)
  return study.people.flatMap(({ person, visits }) =>
    countedVisits(visits).flatMap((v, k) => {
      const own = rows.get(`${person} ${k}`)
      return own?.[0] ? [{ person, station: v.station, edition: v.edition, family: v.deal.family, day: v.day, fresh: own[0].first, invited: v.measures[INVITED] === 1, at: mean(own.map((r) => r.at)) }] : []
    }),
  )
}

/** Which set of rules somebody is told about, by its name where the place is still open. */
function named(stations: readonly Station[], id: StationId, family: number): Text {
  return stations.find((s) => s.id === id)?.families[family] ?? bothWays((l) => number(family + 1, 0, l))
}

/** No set of rules should be met in more than this share of the visits that look at a skill. */
const SHARE = 0.25

export interface Exposure {
  /** Sets of rules through which the skill is seen, over all places. */
  sets: number
  /** Share of the visits that use the most used one. */
  most: Estimate
  /** Share of people who came back at all and have met every one of them. */
  met: number | null
}

const EXPOSED: Record<'fine' | 'act', Text> = {
  fine: { en: '“{skill}” is seen through {sets} sets of rules, and none is met in more than {share} of 100 visits.', fr: '« {skill} » se voit à travers {sets} jeux de règles, et aucun n’est joué dans plus de {share} visites sur 100.' },
  act: { en: '“{skill}” is seen through only {sets}. The most used one is met in {share} of 100 visits, and we want 25 at most. What people tell one another about it helps too many. It takes {more} more.', fr: '« {skill} » ne se voit qu’à travers {sets}. Le plus utilisé est joué dans {share} visites sur 100, et nous en voulons 25 au plus. Ce que les gens s’en racontent aide trop de monde. Il en faut {more} de plus.' },
}

/** How many people share one set of rules, skill by skill. */
export function exposure(given: readonly Given[], stations: readonly Station[]): Array<{ skill: FacetId } & Check<Exposure>> {
  return [...new Set(stations.flatMap(skillsAt))].map((skill) => {
    const looking = stations.filter((s) => skillsAt(s).includes(skill))
    const visits = given.filter((g) => looking.some((s) => s.id === g.station))
    if (visits.length < 100) return { skill, ...waiting(visits.length, 100, 'visits') }
    const sets = sum(looking.map((s) => s.families.length))
    const used = [...heaps(visits, (g) => `${g.station} ${g.family}`).values()].map((l) => l.length)
    const top = Math.max(...used)
    const back = [...heaps(visits, (g) => g.person).values()].filter((own) => own.length > 1)
    const most = { value: top / visits.length, ...wilson(top, visits.length) }
    const met = back.length === 0 ? null : back.filter((own) => new Set(own.map((g) => `${g.station} ${g.family}`)).size === sets).length / back.length
    const kind = clears({ value: -most.value, low: -most.high, high: -most.low }, -SHARE) === 'act' ? 'act' : 'fine'
    // A place that is visited more often needs more sets of its own. A hair more than a quarter for each of them is no reason to ask for another.
    const wanted = ({ id }: Station): number => Math.ceil(visits.filter((g) => g.station === id).length / (SHARE * visits.length) - 0.1)
    const more = Math.max(1, sum(looking.map((s) => Math.max(0, wanted(s) - s.families.length))))
    const called: Text = { en: `${sets} ${plural(sets, 'set of rules', 'sets of rules', 'en')}`, fr: `${sets} ${plural(sets, 'jeu de règles', 'jeux de règles', 'fr')}` }
    const says = trBoth(EXPOSED[kind], { skill: facet(skill).name, sets: kind === 'act' ? called : sets, share: bothWays((l) => number(100 * most.value, 0, l)), more })
    return { skill, ...answer<Exposure>(kind, says, { have: visits.length, needs: 100, of: 'visits' }, { sets, most, met }, new Set(visits.map((g) => g.person)).size) }
  })
}

/** People it takes who are new, and who come back, before two sets of rules are held against each other. */
const NEW = 200
const BACK = 60
/** A lead that is watched, and one at which a set of rules rests, in standard deviations of one result. */
const WATCH = 0.25
const REST = 0.5
const SURE = 2.33

export interface Leak {
  /** How much further ahead people who come back are with these rules than with the others. */
  lead: Estimate
}

const LEAKS: Record<'fine' | 'look' | 'act', Text> = {
  fine: { en: 'With the rules “{set}”, coming back helps no more than with the other rules here.', fr: 'Avec les règles « {set} », revenir n’aide pas plus qu’avec les autres règles de ce lieu.' },
  look: { en: 'With the rules “{set}”, people who come back are a little further ahead than with the other rules here. We keep watching.', fr: 'Avec les règles « {set} », les personnes qui reviennent ont un peu plus d’avance qu’avec les autres règles de ce lieu. Nous continuons d’observer.' },
  act: { en: 'With the rules “{set}”, people who come back are much further ahead than with the other rules here. Their solutions are known, and they rest from now on.', fr: 'Avec les règles « {set} », les personnes qui reviennent ont bien plus d’avance qu’avec les autres règles de ce lieu. Leurs solutions sont connues, et elles se reposent désormais.' },
}

/** Whether people who come back know one set of rules beyond what is taken off: their lead over newcomers there, less their lead with the other rules. */
export function leaks(given: readonly Given[], stations: readonly Station[]): Array<{ station: StationId; family: number } & Check<Leak>> {
  return [...heaps(given, (g) => `${g.station}@${g.edition}`).values()].flatMap((here) => {
    const [one] = here
    const families = [...new Set(here.map((g) => g.family))].sort()
    if (!one || families.length < 2) return []
    const { station } = one
    return families.map((family) => {
      const cell = (own: boolean, fresh: boolean): number[] => here.filter((g) => (g.family === family) === own && g.fresh === fresh).map((g) => g.at)
      const [ownBack, ownNew, otherBack, otherNew] = [cell(true, false), cell(true, true), cell(false, false), cell(false, true)]
      const [fewestNew, fewestBack] = [Math.min(ownNew.length, otherNew.length), Math.min(ownBack.length, otherBack.length)]
      if (fewestNew < NEW) return { station, family, ...waiting(fewestNew, NEW, 'visits') }
      if (fewestBack < BACK) return { station, family, ...waiting(fewestBack, BACK, 'returns') }
      const cells = [ownBack, ownNew, otherBack, otherNew]
      const unit = Math.sqrt(variance([...ownNew, ...otherNew]))
      const lead = around((mean(ownBack) - mean(ownNew) - mean(otherBack) + mean(otherNew)) / unit, Math.sqrt(sum(cells.map((c) => variance(c) / c.length))) / unit)
      const sure = lead.value / ((lead.high - lead.value) / 1.96) > SURE
      const kind = sure && lead.value >= REST ? 'act' : sure && lead.value >= WATCH ? 'look' : 'fine'
      return { station, family, ...answer<Leak>(kind, trBoth(LEAKS[kind], { set: named(stations, station, family) }), { have: fewestBack, needs: BACK, of: 'returns' }, { lead }, new Set(here.map((g) => g.person)).size) }
    })
  })
}

/** People drawn by lot who have to come back before their visits say what coming back gives. */
const DRAWN = 250
/** The same bar as wherever two results are held against each other: between 44 and 56 of 100 is even. */
const EVEN = 0.06

export interface Recall {
  /** Share of those drawn by lot who did better than the first time once the usual gain is taken off. One half is right. */
  drawn: Estimate
  /** The same among those who came back of their own accord. */
  alone: Estimate | null
}

const RECALLS: Record<'fine' | 'look' | 'act' | 'alone', Text> = {
  fine: { en: 'We take off what coming back usually gives. After that, {drawn} of 100 people we had drawn by lot did better than the first time, and 50 is right.', fr: 'Nous retirons ce que revenir apporte d’habitude. Après cela, {drawn} personnes sur 100 parmi celles que nous avions tirées au sort ont fait mieux que la première fois, et 50 est juste.' },
  look: { en: 'We take off what coming back usually gives. After that, {drawn} of 100 people we had drawn by lot did better than the first time. It should be 50, and it takes more people to be sure.', fr: 'Nous retirons ce que revenir apporte d’habitude. Après cela, {drawn} personnes sur 100 parmi celles que nous avions tirées au sort ont fait mieux que la première fois. Ce devrait être 50, et il faut plus de monde pour en être sûrs.' },
  act: { en: 'We take off what coming back usually gives. After that, {drawn} of 100 people we had drawn by lot still did better than the first time. It should be 50, so we have to change what we take off.', fr: 'Nous retirons ce que revenir apporte d’habitude. Après cela, {drawn} personnes sur 100 parmi celles que nous avions tirées au sort ont encore fait mieux que la première fois. Ce devrait être 50 : nous devons changer ce que nous retirons.' },
  alone: { en: 'Among those who came back of their own accord it was {alone}, because many of them come back after an unlucky day.', fr: 'Parmi celles qui sont revenues d’elles-mêmes, c’était {alone}, car beaucoup reviennent après un jour sans chance.' },
}

/** What coming back gives, asked of people who did not choose to. Those who do choose come back after an unlucky day and would have done better anyway. */
export function recall(given: readonly Given[]): Array<{ station: StationId } & Check<Recall>> {
  return [...heaps(given, (g) => `${g.station}@${g.edition}`).values()].flatMap((here): Array<{ station: StationId } & Check<Recall>> => {
    const [one] = here
    if (!one) return []
    const { station } = one
    const back = [...heaps(here, (g) => g.person).values()].flatMap(([first, second]) => (first?.fresh && second ? [{ invited: second.invited, better: second.at > first.at }] : []))
    const share = (own: typeof back): Estimate => ({ value: own.filter((b) => b.better).length / own.length, ...wilson(own.filter((b) => b.better).length, own.length) })
    const drawn = back.filter((b) => b.invited)
    const others = back.filter((b) => !b.invited)
    if (drawn.length < DRAWN) return [{ station, ...waiting(drawn.length, DRAWN, 'returns') }]
    const found = share(drawn)
    const kind = found.low > 0.5 - EVEN && found.high < 0.5 + EVEN ? 'fine' : found.high < 0.5 - EVEN || found.low > 0.5 + EVEN ? 'act' : 'look'
    const alone = others.length < 30 ? null : share(others)
    const of100 = (v: number): Text => bothWays((l) => number(100 * v, 0, l))
    const says = trBoth(RECALLS[kind], { drawn: of100(found.value) })
    const more = alone && alone.low > found.value ? trBoth(RECALLS.alone, { alone: of100(alone.value) }) : null
    return [{ station, ...answer<Recall>(kind, more ? join(says, more) : says, { have: drawn.length, needs: DRAWN, of: 'returns' }, { drawn: found, alone }) }]
  })
}

/** People it takes before the first week can be held against anything, and in every batch after that. */
const PAST = 200
const BATCH = 20

/** Weeks put together until there are enough people in them. `upTo` is the last week of a batch. */
export function inBatches<T>(weeks: ReadonlyArray<readonly T[]>): Array<{ upTo: number; own: T[] }> {
  const out: Array<{ upTo: number; own: T[] }> = []
  let open: T[] = []
  weeks.forEach((week, upTo) => {
    open.push(...week)
    if (open.length < BATCH) return
    out.push({ upTo, own: open })
    open = []
  })
  return out
}

/**
 * Every batch held against everything that came before it, in standard errors (after Hawkins). The
 * past of the place itself is the measure, so numbers that are a little off raise no false alarm,
 * and the scores of the batches do not depend on one another.
 */
export function againstPast(batches: ReadonlyArray<readonly number[]>): number[] {
  let n = 0
  let middle = 0
  let square = 0
  return batches.flatMap((batch) => {
    const off = n < PAST ? [] : [(mean(batch) - middle) / Math.sqrt((square / (n - 1)) * (1 / batch.length + 1 / n))]
    for (const v of batch) {
      n += 1
      const d = v - middle
      middle += d / n
      square += d * (v - middle)
    }
    return off
  })
}

/** Page's running sums over those scores, and the batch in which they went off, counted from the first. */
export function weekly(batches: ReadonlyArray<readonly number[]>): { alarm: number | null; better: boolean; level: number } {
  const off = againstPast(batches)
  const { above, below, alarm } = runningSums(off)
  const at = alarm ?? off.length - 1
  const [up, down] = [above[at] ?? 0, below[at] ?? 0]
  return { alarm: alarm === null ? null : alarm + batches.length - off.length, better: up > down, level: Math.max(up, down) }
}

export interface Weeks {
  batches: number
  /** First day of the batch in which the alarm went off. */
  since: number | null
  better: boolean
}

const WEEKS: Record<'fine' | 'look' | 'actBetter' | 'actWorse', Text> = {
  fine: { en: 'With the rules “{set}”, newcomers do what newcomers always did here.', fr: 'Avec les règles « {set} », les personnes nouvelles font ce que les nouvelles ont toujours fait ici.' },
  look: { en: 'With the rules “{set}”, newcomers have done a little differently from before for some weeks. That can still be chance, so we keep watching.', fr: 'Avec les règles « {set} », les personnes nouvelles font depuis quelques semaines un peu autrement qu’avant. Ce peut encore être le hasard : nous continuons d’observer.' },
  actBetter: { en: 'On {since} it was no longer chance: with the rules “{set}”, newcomers do better than they used to. Solutions may have got around. These rules rest until we know.', fr: 'Au {since}, ce n’était plus le hasard : avec les règles « {set} », les personnes nouvelles réussissent mieux qu’avant. Des solutions ont pu circuler. Ces règles se reposent jusqu’à ce que nous sachions.' },
  actWorse: { en: 'On {since} it was no longer chance: with the rules “{set}”, newcomers do less well than they used to. Something here has changed, or other people come. These rules rest until we know.', fr: 'Au {since}, ce n’était plus le hasard : avec les règles « {set} », les personnes nouvelles réussissent moins bien qu’avant. Quelque chose a changé ici, ou d’autres personnes viennent. Ces règles se reposent jusqu’à ce que nous sachions.' },
}

/** Newcomers week by week, one set of rules at a time, because solutions that get around belong to one set. */
export function weeks(given: readonly Given[], stations: readonly Station[]): Array<{ station: StationId; family: number } & Check<Weeks>> {
  return [...heaps(given.filter((g) => g.fresh), (g) => `${g.station}@${g.edition} ${g.family}`).values()].flatMap((own): Array<{ station: StationId; family: number } & Check<Weeks>> => {
    const [one] = own
    if (!one) return []
    const { station, family } = one
    const byWeek = [...heaps(own, (g) => String(Math.floor(g.day / 7)))].sort((a, b) => Number(a[0]) - Number(b[0]))
    const batches = inBatches(byWeek.map(([, week]) => week)).map((b) => b.own)
    const needs = PAST + 4 * BATCH
    if (sum(batches.map((b) => b.length)) < needs) return [{ station, family, ...waiting(own.length, needs) }]
    const { alarm, better, level } = weekly(batches.map((b) => b.map((g) => g.at)))
    const since = alarm === null ? null : Math.min(...(batches[alarm] ?? own).map((g) => g.day))
    const kind = since === null ? (level > 4 ? 'look' : 'fine') : better ? 'actBetter' : 'actWorse'
    const says = trBoth(WEEKS[kind], { set: named(stations, station, family), ...(since === null ? {} : { since: bothWays((l) => inWords(new Date(Date.UTC(2020, 0, 1 + since)).toISOString().slice(0, 10), {}, l)) }) })
    return [{ station, family, ...answer<Weeks>(since === null ? (kind === 'look' ? 'look' : 'fine') : 'act', says, { have: own.length, needs, of: 'people' }, { batches: batches.length, since, better }) }]
  })
}

/** Everything the watch has to say about a study. */
export function watch(study: Study, stations: readonly Station[]): { exposure: ReturnType<typeof exposure>; leaks: ReturnType<typeof leaks>; recall: ReturnType<typeof recall>; weeks: ReturnType<typeof weeks> } {
  const given = givenIn(study)
  // Nobody comes back to the first steps, so nothing can be asked about that there. Their newcomers are watched like all others: every other place takes off what they show.
  const opening = new Set(stations.filter(isOpening).map((s) => s.id))
  const back = given.filter((g) => !opening.has(g.station))
  return { exposure: exposure(given, stations), leaks: leaks(back, stations), recall: recall(back), weeks: weeks(given, stations) }
}
