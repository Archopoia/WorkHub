import { trBoth, type Text } from '@/i18n/text'
import type { Candidacy, VisitRecord } from '@/journey/model'
import { standsFor } from '@/quests/assemble'
import type { Fact, StationId } from '@/science/evidence'
import { wilson } from '@/science/interval'
import { RUNGS, rungOf } from '@/science/rungs'
import { facet, isFacetId, type FacetId } from '@/science/taxonomy'
import { STATIONS } from '@/stations'
import type { Station } from '@/stations/contract'
import type { Card, CardLine, Job, Moment, Need } from './model'

/**
 * From visits to what a House reads.
 *
 * A card holds the counted sentences about one skill the job asked for, place by place, as each
 * place told them. Nothing is added up across places, weighed or compared. What a card cannot say
 * stands on it in words. Where there is nothing to read, the card says so and why, and it never
 * says what lay behind it: that can be a machine, an illness or a rule of ours, and is nobody's business.
 */

const T = {
  differs: { en: 'Another place or another day can differ. Ask about it in the interview.', fr: 'Un autre lieu ou un autre jour peut donner autre chose. Parlez-en pendant l’entretien.' },
  ask: { en: 'Ask about this skill in the interview.', fr: 'Abordez cette compétence pendant l’entretien.' },
  empty: { en: 'This says nothing about the person.', fr: 'Cela ne dit rien de la personne.' },
  noPlace: { en: 'No place of this quest looks at this skill.', fr: 'Aucun lieu de cette quête ne porte sur cette compétence.' },
  neverTold: { en: 'A House is never told anything about this skill.', fr: 'Une Maison n’apprend jamais rien sur cette compétence.' },
  nothing: { en: '{name}: nothing can be counted.', fr: '{name} : rien ne peut être compté.' },
  missing: { en: 'One place of this quest is not part of this platform.', fr: 'Un lieu de cette quête ne fait pas partie de cette plateforme.' },
  causes: { en: 'A machine, an interruption or our own rules can be behind that, and we do not say which.', fr: 'Une machine, une interruption ou nos propres règles peuvent en être la cause, et nous ne disons pas laquelle.' },
  once: { en: 'Seen in one place only.', fr: 'Observé en un seul lieu.' },
  oneMore: { en: 'One more of these, or one fewer, and a number above would be different.', fr: 'Une fois de plus ou de moins, et un chiffre ci-dessus serait différent.' },
  at: { en: '{name}: {words}', fr: '{name} : {words}' },
}

/**
 * Stands with every card and on everything that leaves the platform, for as long as nobody has shown
 * what a place says about doing a job. Nobody may soften it.
 */
export const EXPLORATORY: Text = {
  en: 'Exploratory. Shows what this person did in a game on one day. Not validated against work. Use it to prepare interview questions, not to rank or reject.',
  fr: 'Exploratoire. Montre ce que cette personne a fait dans un jeu, un jour donné. Non validé par rapport au travail. À utiliser pour préparer l’entretien, pas pour classer ni écarter.',
}

/** Moments a House has at hand for every applicant: two for each place of the quest, never more than this. */
const MOST_MOMENTS = 4

/** The station behind an id, or null when this platform does not have it. */
export function built(id: StationId): Station | null {
  return Object.hasOwn(STATIONS, id) ? STATIONS[id] : null
}

/** The visits somebody lets speak for an application, in the order of the road. Stops still ahead are left out. */
export function visitsOf(candidacy: Pick<Candidacy, 'visits'>, all: readonly VisitRecord[]): VisitRecord[] {
  return candidacy.visits.flatMap((id) => all.find((v) => v.id === id) ?? [])
}

/** One stop of a quest, with what a House may hear about it. */
export interface Heard {
  station: StationId
  /** Skills the job asked this place about. */
  about: FacetId[]
  visit: VisitRecord | null
  facts: Fact[]
}

/**
 * The only door between a visit and a House. Through it go the facts about skills the job asked
 * this very place for, from a visit that counts and was played at the band everybody gets.
 */
export function heard(job: Job, visits: readonly VisitRecord[]): Heard[] {
  const left = visits.filter((v) => v.counted && !v.deal.free)
  return job.quest.stops.map(({ station, band, about }) => {
    const asked = about.filter((id) => told(id) && needFor(id, asksOf(job)) !== null)
    const visit = left.find((v) => v.station === station && v.deal.band === band) ?? null
    // Each visit answers for one stop.
    if (visit) left.splice(left.indexOf(visit), 1)
    return { station, about: asked, visit, facts: visit ? tellable(station, visit.reading.facts).filter((f) => asked.some((id) => alike(f.facet, id))) : [] }
  })
}

/** Facts that may leave a place. What it writes down without letting it count is for the player and for research. */
export function tellable(station: StationId, facts: readonly Fact[]): Fact[] {
  const logged = built(station)?.observables.filter((o) => o.use === 'logged').map((o) => o.id) ?? []
  return facts.filter((f) => !logged.includes(f.id))
}

/**
 * The skill, of those a job asks for, under which something is told. It is the skill itself, or the one
 * it cannot be told apart from yet; null if the job asks for neither.
 */
export function needFor(id: FacetId, asked: readonly FacetId[]): FacetId | null {
  return asked.includes(id) ? id : (asked.find((other) => alike(other, id)) ?? null)
}

function alike(a: FacetId, b: FacetId): boolean {
  return standsFor(a) === standsFor(b)
}

function asksOf(job: Pick<Job, 'needs'>): FacetId[] {
  return job.needs.map((n) => n.facet)
}

/** What a place counted for one skill of those asked for, each sentence with how far luck alone could carry it. */
export function linesOf(facts: readonly Fact[], id: FacetId, asked: readonly FacetId[]): CardLine[] {
  return facts.filter((f) => needFor(f.facet, asked) === id).map(({ text, count }) => ({ text, count: count && count.of > 0 && count.hits <= count.of ? { hits: count.hits, of: count.of, ...wilson(count.hits, count.of) } : null }))
}

/**
 * One card per skill the job asked for, in the order the House named them.
 * `visits` holds the visits that speak for this application, at most one per stop; see visitsOf.
 */
export function cardsFor(job: Job, visits: readonly VisitRecord[], remarks: Record<string, string> = {}): Card[] {
  const stops = heard(job, visits)
  return job.needs.map((need) => ({ ...cardOf(need, stops.filter((s) => s.about.some((id) => alike(id, need.facet))), asksOf(job)), remark: remarks[need.facet]?.trim() || null }))
}

/**
 * Small scenes a House may talk about at the end of an interview. Everybody has the same number at
 * hand, as far as their visits hold that many, and they are spread evenly: over the places first,
 * then over things done well and things to ask about.
 */
export function momentsFor(job: Job, visits: readonly VisitRecord[]): Moment[] {
  const stops = heard(job, visits).filter((s) => s.about.length > 0)
  const left = stops.flatMap(({ station, facts }) => facts.flatMap(({ facet: id, tone, moment }): Moment[] => (moment ? [{ facet: needFor(id, asksOf(job)) ?? id, station, tone, text: moment }] : [])))
  const most = Math.min(MOST_MOMENTS, 2 * stops.length)
  const chosen: Moment[] = []
  while (chosen.length < most) {
    const used = (same: (c: Moment) => boolean): number => chosen.filter(same).length
    // Smaller goes first, digit by digit; a scene that is neither strong nor open waits for the others of its place.
    const turn = (m: Moment): number => 1000 * used((c) => c.station === m.station) + 100 * (used((c) => c.station === m.station && c.tone === m.tone) + (m.tone === 'plain' ? 1 : 0)) + 10 * used((c) => c.tone === m.tone) + used((c) => c.facet === m.facet)
    const [next] = left.toSorted((a, b) => turn(a) - turn(b))
    if (!next) break
    chosen.push(next)
    left.splice(left.indexOf(next), 1)
  }
  return chosen
}

/** Skills that are told to the player alone never reach a House, even if a job asks for them. */
function told(id: FacetId): boolean {
  return facet(id).report !== 'player'
}

function cardOf({ facet: id, task }: Need, stops: readonly Heard[], asked: readonly FacetId[]): Omit<Card, 'remark'> {
  const seen: Card['seen'] = []
  const gaps: Text[] = []
  const limits: Text[] = []
  const counted: Text[] = []
  const several = stops.filter((s) => linesOf(s.facts, id, asked).length > 0).length > 1
  for (const { station, visit, facts } of stops) {
    const place = built(station)
    const lines = linesOf(facts, id, asked)
    if (!place || !visit || lines.length === 0) {
      gaps.push(place ? trBoth(T.nothing, { name: place.name }) : T.missing)
      continue
    }
    // With several places on one card, each sentence says whose it is.
    const from = (words: Text): Text => (several ? trBoth(T.at, { name: place.name, words }) : words)
    seen.push({ station, edition: visit.edition, lines })
    limits.push(from(place.silent))
    counted.push(...whatCounts(place, facts.filter((f) => needFor(f.facet, asked) === id), id).map(from))
  }
  // A card is only as well founded as the least known of its places.
  const rungs = stops.map(({ station, visit }) => rungOf(station, visit?.edition ?? built(station)?.edition ?? 0))
  const rung = RUNGS.find((r) => rungs.includes(r)) ?? 'E0'
  if (seen.length === 0) {
    const because = !told(id) ? T.neverTold : gaps.length === 0 ? T.noPlace : say(gaps.includes(T.missing) ? gaps : [...gaps, T.causes])
    return { facet: id, task, status: 'not-measured', because, seen, silent: say([T.empty, T.ask]), otherwise: null, rung }
  }
  return { facet: id, task, status: 'measured', because: null, seen, silent: say([...limits, ...(gaps.length > 0 ? [...gaps, T.empty] : []), ...(seen.length === 1 ? [T.once] : []), T.differs]), otherwise: say([...counted, T.oneMore]), rung }
}

/** What a place counts for a skill, in its own words: what stands on the card, else everything scored that speaks about the skill. */
function whatCounts(place: Station, facts: readonly Fact[], id: FacetId): Text[] {
  const onCard = place.observables.filter((o) => facts.some((f) => f.id === o.id))
  const all = onCard.length > 0 ? onCard : place.observables.filter((o) => o.use === 'scored' && Object.keys(o.loads).some((f) => isFacetId(f) && alike(f, id)))
  return all.length > 0 ? [say(all.map((o) => o.counts))] : []
}

function say(sentences: readonly Text[]): Text {
  return { en: sentences.map((s) => s.en).join(' '), fr: sentences.map((s) => s.fr).join(' ') }
}
