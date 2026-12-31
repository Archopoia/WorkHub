import type { Candidacy, VisitRecord } from '@/journey/model'
import type { Fact, StationId } from '@/science/evidence'
import { built, cardsFor, heard, linesOf, momentsFor, needFor, tellable, visitsOf, type Heard } from './cards'
import { Dossier, Progress, type Job, type Proof } from './model'

/**
 * What travels to a House, and the check that its sentences come from what was done.
 *
 * The dossier is built from the few things that belong in it, never by taking things out of a
 * larger record: whatever is not named here stays with the person who played.
 */

/** Everything a House gets about one application. The candidacy must be complete; see `ready` in journey/candidacy.ts. */
export function composeDossier(candidacy: Candidacy, visits: readonly VisitRecord[], now: string): Dossier {
  const { job, house, notice, person, keys } = candidacy
  const speaking = visitsOf(candidacy, visits)
  return Dossier.parse({
    application: candidacy.id,
    house: house.id,
    job: job.id,
    edition: job.edition,
    person: { name: person.name, contact: person.contact },
    lang: notice.lang,
    why: candidacy.why,
    answers: job.questions.map((q) => ({ question: q.id, text: candidacy.answers.find((a) => a.question === q.id)?.text ?? '' })),
    // Whatever was left open is something to talk about, never a yes that nobody gave.
    dayOne: job.dayOne.map((fact, i) => ({ fact, answer: candidacy.dayOne[i]?.answer ?? 'talk', words: candidacy.dayOne[i]?.words ?? '' })),
    cards: cardsFor(job, speaking, candidacy.remarks),
    moments: momentsFor(job, speaking),
    proof: heard(job, speaking).flatMap(proofOf),
    notice,
    replyKey: keys?.publicKey ?? null,
    sentOn: now,
  })
}

/**
 * How far somebody has come, for the House that follows them while they play. Only skills on which
 * something was counted have a card in it. Null while the person has not said who they are.
 */
export function composeProgress(candidacy: Pick<Candidacy, 'id' | 'house' | 'job' | 'person' | 'startedOn' | 'visits' | 'remarks'>, visits: readonly VisitRecord[]): Progress | null {
  const { id, house, job, person, startedOn, remarks } = candidacy
  const progress = Progress.safeParse({
    application: id,
    house: house.id,
    job: job.id,
    name: person.name,
    startedOn,
    done: candidacy.visits.map((v) => v !== null),
    cards: cardsFor(job, visitsOf(candidacy, visits), remarks).filter((c) => c.status === 'measured'),
  })
  return progress.success ? progress.data : null
}

/**
 * Counts again from the proof and says, place by place, whether every sentence and every moment of
 * the dossier comes out the same. The House's program does this once, on arrival, and then drops the proof.
 *
 * A place that cannot be counted again is left out, because nothing can be said about it: its rules
 * have changed since, or the dossier brings no record of it. What it tells is then the applicant's own word.
 */
export async function recount(dossier: Dossier): Promise<Array<{ station: StationId; agrees: boolean }>> {
  const places = new Set(dossier.cards.flatMap((c) => c.seen.map((s) => s.station)))
  const asked = dossier.cards.map((c) => c.facet)
  return [...places].flatMap((station) => {
    const edition = built(station)?.edition
    const again = dossier.proof.filter((p) => p.station === station && p.edition === edition).map(factsOf)
    if (again.length === 0) return []
    const lines = dossier.cards.flatMap((c) => c.seen.filter((s) => s.station === station).map((s) => s.edition === edition && again.some((facts) => same(linesOf(facts, c.facet, asked), s.lines))))
    const moments = dossier.moments.filter((m) => m.station === station).map((m) => again.some((facts) => facts.some((f) => needFor(f.facet, asked) === m.facet && f.tone === m.tone && same(f.moment, m.text))))
    return [{ station, agrees: [...lines, ...moments].every(Boolean) }]
  })
}

/** Whether every record in a dossier was played the way this job asks everybody to play: at its places, at their band, and not as free play. */
export function playedAsAsked(dossier: Dossier, job: Job): boolean {
  return dossier.proof.every(({ station, deal }) => !deal.free && job.quest.stops.some((s) => s.station === station && s.band === deal.band))
}

/**
 * The record behind what is told about a stop. The seconds are left out wherever the count comes
 * out the same without them: they would tell how long somebody played. A record that no longer
 * gives the same facts, because the place has changed in the meantime, proves nothing and stays here.
 */
function proofOf({ visit, facts }: Heard): Proof[] {
  if (!visit || facts.length === 0) return []
  const { station, edition, deal, actions } = visit
  const whole: Proof = { station, edition, deal, actions }
  const bare: Proof = { ...whole, actions: actions.map(([, action], i) => [i, action]) }
  const holds = (proof: Proof): boolean => {
    const again = factsOf(proof)
    return facts.every((f) => again.some((g) => same(f, g)))
  }
  const proof = edition === built(station)?.edition ? [bare, whole].find(holds) : undefined
  return proof ? [proof] : []
}

/** What the place tells a House about a record. A record it cannot follow says nothing. */
function factsOf({ station, deal, actions }: Proof): Fact[] {
  const rules = built(station)?.rules
  try {
    return rules ? tellable(station, rules.read(rules.deal(deal), actions.map(([t, a]) => ({ t, a }))).facts) : []
  } catch {
    return []
  }
}

/** The same content, whatever order its parts were written in. */
function same(a: unknown, b: unknown): boolean {
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return a === b
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) => same(Reflect.get(a, key), Reflect.get(b, key)))
}
