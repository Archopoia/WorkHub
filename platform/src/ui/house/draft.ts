import { newId } from '@/core/schema'
import type { House, Job, JobQuestion } from '@/hiring/model'
import { NOTHING_SETTLED, type Settled } from '@/hiring/talk'
import { catalogue } from '@/quests/catalogue'
import { assemble, longest, type Assembly } from '@/quests/assemble'
import { storyFor } from '@/quests/stories'
import type { FacetId } from '@/science/taxonomy'

/** A job while it is being written. */
export interface Draft {
  /** What the House wrote about the work, and what was settled in the conversation. */
  brief: string
  settled: Settled
  job: Partial<Job>
  /** The longest quest the House wants, or null for as long as the skills call for. */
  minutes: number | null
}

const KEY = 'workhub.draft'

export function newDraft(house: House | null): Draft {
  const question = (id: string): JobQuestion => ({ id, ask: '', anchors: { low: '', middle: '', high: '' } })
  return {
    brief: '',
    settled: NOTHING_SETTLED,
    minutes: null,
    job: { id: newId('job'), edition: 1, house: house?.id ?? newId('house'), start: null, work: { hours: '', place: '', pace: '', company: '', public: '', travel: '' }, ordinaryDay: ['', '', ''], unseen: [], dayOne: [], questions: [question('first')], closedOn: null },
  }
}

/** The draft this browser still has, or a new one. A draft that cannot be read is begun again. */
export function openDraft(house: House | null): Draft {
  try {
    const kept = localStorage.getItem(KEY)
    return kept ? { ...newDraft(house), ...(JSON.parse(kept) as Partial<Draft>) } : newDraft(house)
  } catch {
    return newDraft(house)
  }
}

export function keepDraft(draft: Draft | null): void {
  try {
    if (draft) localStorage.setItem(KEY, JSON.stringify(draft))
    else localStorage.removeItem(KEY)
  } catch {
    // Without storage the draft lives as long as the page.
  }
}

/** Skills in their order: the first is the one that matters most. */
export function layQuest(needs: ReadonlyArray<{ facet: FacetId }>, level: 1 | 2 | 3, minutes: number | null): Assembly {
  return assemble(
    needs.map(({ facet }, i) => ({ facet, main: i === 0 })),
    level,
    { places: catalogue(), minutes: minutes ?? longest(needs.length) },
  )
}

/** The job with its needs and its quest brought in line with what was settled. */
export function settle(draft: Draft, house: Pick<House, 'front'> | null): Draft {
  const { settled, job, minutes } = draft
  const needs = settled.needs.map(({ facet, task, reason }, i) => ({ facet, task: task ?? '', reason, main: i === 0 }))
  const { quest: _, ...rest } = job
  if (needs.length === 0 || needs.length > 3) return { ...draft, job: { ...rest, needs } }
  const { stops, nightAfter, minutes: length } = layQuest(needs, job.level ?? 1, minutes)
  if (stops.length === 0) return { ...draft, job: { ...rest, needs } }
  return { ...draft, job: { ...rest, needs, quest: { story: job.quest?.story ?? storyFor({ front: house?.front ?? 'hall', stops }, []), stops, nightAfter, minutes: length } } }
}
