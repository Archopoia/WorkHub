import { EXAMPLE_HOUSES } from '@/data/examples'
import type { ExampleHouse, ExampleJob } from '@/data/examples/shape'
import type { House, Job, Need } from '@/hiring/model'
import type { Text } from '@/i18n/text'
import { assemble, standsFor } from '@/quests/assemble'
import type { PlaceCard } from '@/quests/catalogue'
import type { StoryId } from '@/quests/model'
import { storyFor } from '@/quests/stories'
import type { StationId } from '@/science/evidence'
import type { FacetId } from '@/science/taxonomy'

/** An open job together with the House it belongs to: everything somebody needs in order to apply. */
export interface Offer {
  house: House
  job: Job
}

/**
 * The open jobs of the example Houses, in the order in which the Houses opened.
 *
 * Their quests are made here from the places that are finished today, the way a real quest is made,
 * so they grow with the land: a skill that no place looks at yet is told as something to ask about
 * in the interview, and a job none of whose skills has a place waits. The same places on the same
 * day always give the same jobs.
 */
export function exampleOffers(places: readonly PlaceCard[], now: string): Offer[] {
  const taken: StoryId[] = []
  const near = new Set<StationId>()
  // Goes up with every new place and with every new edition of one, and so whenever a quest here can change.
  const edition = places.reduce((sum, p) => sum + p.edition, 0)
  const all = EXAMPLE_HOUSES.flatMap((house) => house.jobs.map((job) => ({ house, job })))
  return all.flatMap(({ house, job }, i): Offer[] => {
    const wanted = job.needs.map(({ facet, task, main = false, reason = null }): Need => ({ facet: standsFor(facet), task, main, reason }))
    const { stops, nightAfter, minutes, coverage } = assemble(wanted, job.level, { places, near, minutes: job.minutes })
    if (stops.length === 0) return []
    const story = storyFor({ front: house.front, stops }, taken)
    taken.push(story)
    for (const { station } of stops) near.add(station)
    const lookedAt = (facet: FacetId): boolean => coverage.some((c) => c.facet === facet)
    const { id, title, contract, place, pay, work, level } = job
    return [{
      house: houseOf(house),
      job: {
        id,
        edition,
        house: house.id,
        title,
        contract,
        place,
        pay,
        work,
        ordinaryDay: [...job.ordinaryDay],
        level,
        needs: wanted.filter((n) => lookedAt(n.facet)),
        unseen: [...job.needs.filter((n) => !lookedAt(standsFor(n.facet))).map((n) => asUnseen(n.task)), ...job.unseen],
        dayOne: [...job.dayOne],
        questions: [...job.questions],
        quest: { story, stops, nightAfter, minutes },
        closedOn: null,
        ...calendar(i, job, now),
      },
    }]
  })
}

/** A task among the things no quest shows. There, and in the question it becomes, it is a line and no sentence. */
export function asUnseen({ en, fr }: Text): Text {
  return { en: en.replace(/\.$/, ''), fr: fr.replace(/\.$/, '') }
}

function houseOf({ id, name, front, color, place, about, contact }: ExampleHouse): House {
  return { id, name, front, color, place, about: { en: `${about.en} ${NOBODY.en}`, fr: `${about.fr} ${NOBODY.fr}` }, contact, privacy: null, key: null, example: true }
}

/** Part of what the House says about itself, so that it is read wherever the House is introduced. */
const NOBODY: Text = {
  en: 'This House is an example: nobody receives your application.',
  fr: 'Cette Maison est un exemple : personne ne reçoit votre candidature.',
}

const DAY = 86_400_000
const WEEK = 7

/**
 * The days of an example, counted from the Monday on which the present four weeks began. So an
 * example never closes while somebody looks at it, and its dates stay the same from one visit to
 * the next. The jobs went online one after the other, on working days. Houses close and answer on
 * a Friday, and they begin to read, and people to work, on a Monday.
 */
function calendar(index: number, { level, start, interviews, decider }: ExampleJob, now: string): Pick<Job, 'publishedOn' | 'pledge' | 'start'> {
  // The first Monday of 1970 was the fifth of January.
  const monday = 4 + 4 * WEEK * Math.floor((Math.floor(Date.parse(now) / DAY) - 4) / (4 * WEEK))
  const closes = monday + 7 * WEEK - 3 + WEEK * (index % 3)
  const reading = closes + 3
  // Whoever leads a department is met by more people, and that takes longer.
  const answers = reading + WEEK * (level + 2) - 3
  return {
    publishedOn: `${dayAt(monday - 3 * WEEK + WEEK * Math.floor(index / 5) + (index % 5))}T08:00:00.000Z`,
    pledge: { closesOn: dayAt(closes), readingOn: dayAt(reading), answersBy: dayAt(answers), interviews, decider },
    start: start === null ? null : 'weeks' in start ? dayAt(answers + 3 + WEEK * start.weeks) : next(start.on, dayAt(answers)),
  }
}

function dayAt(day: number): string {
  return new Date(day * DAY).toISOString().slice(0, 10)
}

/** The next time the calendar shows this month and day after `after`. */
function next(on: string, after: string): string {
  const year = Number(after.slice(0, 4))
  return after < `${year}-${on}` ? `${year}-${on}` : `${year + 1}-${on}`
}
