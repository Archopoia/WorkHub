import { createRng } from '@/core/rng'
import { FRONT_IDS, HOUSE_COLORS } from '@/hiring/model'
import { assemble } from '@/quests/assemble'
import { FACET_IDS, facet } from '@/science/taxonomy'
import { exampleOffers } from '@/store/examples'
import { PLACES } from '../../../tests/fixtures/places'
import type { Offered } from './stage'

/** So many open jobs, to look at the globe with and to test it: first the examples of the platform, then others made from them with skills drawn by lot. */
export function openJobs(n: number): Offered[] {
  const examples = exampleOffers(PLACES, '2026-03-02T08:00:00.000Z')
  const rng = createRng('jobs for the globe')
  const asked = FACET_IDS.filter((id) => facet(id).offer !== 'no' && facet(id).report !== 'player')
  return Array.from({ length: n }, (_, i): Offered[] => {
    const example = examples[i % examples.length]
    if (!example) return []
    if (i < examples.length) return [example]
    const needs = rng.shuffle(asked).slice(0, 3).map((id, k) => ({ facet: id, task: facet(id).name, main: k === 0, reason: null }))
    const { stops, nightAfter, minutes } = assemble(needs, 2, { places: PLACES })
    return [{
      house: { ...example.house, id: `${example.house.id}-${i}`, front: rng.pick(FRONT_IDS), color: rng.pick(HOUSE_COLORS) },
      job: { ...example.job, id: `${example.job.id}-${i}`, needs, quest: { ...example.job.quest, stops, nightAfter, minutes } },
    }]
  }).flat()
}
