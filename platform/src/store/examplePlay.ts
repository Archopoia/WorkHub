import { createRng } from '@/core/rng'
import type { ExampleApplicant } from '@/data/examples/applicants'
import { composeDossier } from '@/hiring/dossier'
import type { Dossier } from '@/hiring/model'
import type { Lang } from '@/i18n/text'
import { settleStop } from '@/journey/candidacy'
import { newJourney } from '@/journey/journey'
import { candidacyOf, keepVisit } from '@/journey/ledger'
import type { Candidacy, Journey, VisitRecord } from '@/journey/model'
import { NOTICE_EDITION } from '@/journey/notice'
import type { PlaceCard } from '@/quests/catalogue'
import { dealRoad } from '@/quests/road'
import { drawPerson, present } from '@/science/people'
import { station } from '@/stations'
import type { Offer } from './examples'

const HOUR = 3_600_000

/**
 * An invented person applies.
 *
 * A program plays the quest for them. Everything around it is as with everybody else: a road dealt
 * for this one application, the rules of the places, the ledger, the cards, the dossier. So whoever
 * looks at an example sees what the platform makes of a game, and nothing that was written for show.
 * The same person always plays the same game.
 */
export async function applyAs(who: ExampleApplicant, offer: Offer, sentOn: string, lang: Lang, places: readonly PlaceCard[]): Promise<Dossier> {
  const { candidacy, visits } = await playAs(who, offer, sentOn, lang, places)
  return composeDossier(candidacy, visits, sentOn)
}

/** Whoever plays, with the words they write if they get that far. */
type Who = Pick<ExampleApplicant, 'id' | 'name' | 'contact' | 'skill'> & Partial<ExampleApplicant>

/** The whole road of an invented person, played to its end shortly before `until`. */
export async function playAs(who: Who, { house, job }: Offer, until: string, lang: Lang, places: readonly PlaceCard[]): Promise<{ candidacy: Candidacy; visits: VisitRecord[] }> {
  const rng = createRng(who.id)
  const at = (hoursBefore: number): string => new Date(Date.parse(until) - hoursBefore * HOUR).toISOString()
  const startedOn = at(3)
  const candidacy: Candidacy = {
    id: who.id,
    house,
    job,
    road: await dealRoad(job, who.id, Uint8Array.from({ length: 32 }, () => rng.int(0, 255)), [], places),
    plot: null,
    notice: { edition: NOTICE_EDITION, on: startedOn, lang },
    startedOn,
    state: 'playing',
    visits: job.quest.stops.map(() => null),
    reused: [],
    keepsakes: [],
    choice: null,
    why: who.why?.[lang] ?? '',
    answers: [
      { question: 'stops', text: who.stops?.[lang] ?? '' },
      { question: 'too-long', text: who.tooLong?.[lang] ?? '' },
    ],
    dayOne: job.dayOne.map((_, i) => {
      const words = who.talk?.[i]
      return { answer: words ? 'talk' : 'yes', words: words?.[lang] ?? '' }
    }),
    person: { name: who.name, contact: who.contact },
    // Without a key, a House would have to answer by hand. This one never answers.
    keys: null,
    remarks: Object.fromEntries(Object.entries(who.remarks ?? {}).map(([facet, words]) => [facet, words[lang]])),
    sentOn: null,
    replies: [],
  }

  const person = drawPerson(rng.fork('person'), who.skill)
  let journey: Journey = { ...newJourney(startedOn), candidacies: [candidacy] }
  for (const [i, leg] of candidacy.road.legs.entries()) {
    const place = station(leg.station)
    const form = place.rules.deal(leg.deal)
    const actions = place.policy(form, present(person, leg.station, 0, rng.fork(`day ${i}`)), rng.fork(`hands ${i}`))
    journey = keepVisit(
      journey,
      {
        station: leg.station,
        edition: place.edition,
        deal: leg.deal,
        familiar: 0,
        counts: true,
        way: 'world',
        at: at(3 - i / 2),
        seconds: Math.round(actions.at(-1)?.t ?? 0),
        finished: true,
        dose: 1,
        actions,
        conditions: { frameTime: 1 / 60, device: 'keyboard', lang, away: 0, grasp: 'shown' },
      },
      place.rules.read(form, actions),
      'apply',
      who.id,
      places,
    )
    const visit = journey.visits.at(-1)
    if (visit) journey = settleStop(journey, who.id, visit.id)
  }
  return { candidacy: candidacyOf(journey, who.id), visits: journey.visits }
}
