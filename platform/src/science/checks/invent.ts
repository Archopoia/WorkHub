import { createRng, type Rng } from '@/core/rng'
import { observable } from '../calibration'
import type { Evidence, StationId, VisitConditions } from '../evidence'
import { ASSUMPTIONS } from '../measure'
import { drawPerson, type Person } from '../people'
import { familiarity, PRACTICE, type Play } from '../practice'
import type { Participant, Study, StudyVisit } from '../study'
import { isFacetId } from '../taxonomy'
import { inUse, successAt } from './mirror'

/**
 * Invented studies. A check that has never been seen to notice a fault proves nothing, so every check
 * is first tried on people whose truth is known, once with all well and once with a fault put in.
 * Nothing in here says anything about real people.
 */

/** A place as far as an invented visit needs it. The cards of the catalogue have this shape. */
export interface InventedPlace {
  station: StationId
  edition: number
  families: readonly unknown[]
  yields(band: 1 | 2 | 3): ReadonlyArray<{ observable: string; level: number; of: number }>
}

/** Everything that is known about one invented visit while its luck is being drawn. */
export interface InventedMoment {
  /** Number of the person, and of the visit in their record. */
  who: number
  visit: number
  day: number
  station: StationId
  observable: string
  background: Record<string, string>
  conditions: VisitConditions
}

/** An invented world: who lives in it, where they go, and what is wrong with it. Whatever is left out is as the model assumes. */
export interface Invention {
  seed: string
  people: number
  /** Where a person goes, and on which day. */
  route(who: number, rng: Rng): Array<{ place: InventedPlace; day: number; band?: 1 | 2 | 3 }>
  background?(who: number, rng: Rng): Record<string, string>
  conditions?(who: number, rng: Rng): Partial<VisitConditions>
  /** Changes somebody after they were drawn: a group that differs, a skill that is another one in disguise. */
  person?(drawn: Person, background: Record<string, string>, rng: Rng): Person
  /** Difficulty the model knows nothing of, in standard deviations. This is where most faults are put in. */
  harder?(moment: InventedMoment): number
  outside?(person: Person, background: Record<string, string>, rng: Rng): Record<string, number>
}

const PLAIN: VisitConditions = { frameTime: 1 / 60, device: 'keyboard', lang: 'en', away: 0 }

/** Chances that belong to one episode of an invented visit. */
const EPISODE = 3

/** Lets invented people live through their visits. The same world always gives the same study. */
export function invent(world: Invention): Study {
  const people: Participant[] = []
  for (let who = 0; who < world.people; who++) {
    const rng = createRng(`${world.seed}:${who}`)
    const background = world.background?.(who, rng.fork('background')) ?? {}
    const conditions = { ...PLAIN, ...world.conditions?.(who, rng.fork('conditions')) }
    const drawn = drawPerson(rng.fork('person'))
    const person = world.person?.(drawn, background, rng.fork('change')) ?? drawn
    const ledger: Play[] = []
    const visits: StudyVisit[] = world.route(who, rng.fork('route')).map(({ place, day, band = rng.pick([1, 2, 3] as const) }, visit) => {
      const { station } = place
      const known = new Set(ledger.filter((p) => p.station === station).map((p) => p.family))
      const free = place.families.map((_, f) => f).filter((f) => !known.has(f))
      const family = free.length > 0 ? rng.pick(free) : rng.int(0, place.families.length - 1)
      const familiar = familiarity(ledger, { station, family }, day)
      ledger.push({ station, family, day, dose: 1, counted: true })
      const form = rng.normal()
      const evidence: Evidence[] = place.yields(band).flatMap(({ observable: id, level, of }) => {
        const o = observable(id)
        const skill = Object.entries(o.loads).reduce((s, [f, w]) => s + (isFacetId(f) ? w * person.skill[f] : 0), 0)
        const practice = o.kind === 'control' ? 0 : familiar * (PRACTICE.gain + PRACTICE.spread * person.gains[station])
        const u = skill + (o.kind === 'control' ? 1 : ASSUMPTIONS.ease) * person.ease + ASSUMPTIONS.knack[o.kind] * person.knack[station] + ASSUMPTIONS.form[o.kind] * form + practice
        const p = successAt(id, inUse, level, 0)(u - (world.harder?.({ who, visit, day, station, observable: id, background, conditions }) ?? 0))
        return Array.from({ length: Math.ceil(of / EPISODE) }, (_, episode): Evidence => {
          const chances = Math.min(EPISODE, of - episode * EPISODE)
          return { observable: id, episode, level, hits: Array.from({ length: chances }, () => rng.chance(p)).filter(Boolean).length, of: chances }
        })
      })
      return { station, edition: place.edition, deal: { seed: rng.int(0, 2 ** 31), band, family, free: false }, day, index: visit, familiar, dose: 1, counted: true, evidence, commitments: [], measures: {}, conditions: { ...conditions, grasp: known.size > 0 ? 'known' : (conditions.grasp ?? 'shown') } }
    })
    people.push({ person: `p-invented-${String(who).padStart(5, '0')}`, visits, background, outside: world.outside?.(person, background, rng.fork('outside')) ?? {}, truth: { ...person.skill } })
  }
  return { name: `Invented people (${world.seed})`, source: 'synthetic', madeOn: 'our assumptions', people }
}
