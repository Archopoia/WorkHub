import { said, type Phrase } from '@/core/schema'
import kit from '@/data/interview.json'
import { bothWays } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import { facet, type FacetId } from '@/science/taxonomy'
import type { Anchors, Guide, GuideQuestion, Job, Rating } from './model'

/**
 * The interview: the same questions for everybody, in the same order, rated against the same
 * descriptions. This file drafts it from the kit in data/interview.json. The House then makes it
 * its own and locks it at its desk before anybody is interviewed.
 */

interface Skill {
  past: Text
  situation: Text
  anchors: { low: Text; middle: Text; high: Text }
  /** For the unrated talk about the quest at the end. */
  probe: Text
}

/** Skills that never go to a House are not in the kit. */
const SKILLS: Partial<Record<FacetId, Skill>> = kit.skills
const UNSEEN: { ask: Text; anchors: Skill['anchors'] } = kit.unseen
const MINUTES = kit.minutes

/** More questions than a person can listen to with care are never drafted, whatever the job needs. */
const MOST = 12
/** With nine questions an interview takes 48 minutes. Beyond that only what has no question yet is added. */
const ENOUGH = 9

/**
 * What the interviewer reads or says around the questions. `opening` and `closing` are spoken
 * ({date} is the day by which everybody has an answer), the others explain how to rate.
 */
export const INTERVIEW_TEXTS: Record<'opening' | 'ratingRule' | 'between' | 'noAnswer' | 'momentIntro' | 'closing' | 'average' | 'humility', Text> = kit.common

/**
 * A first version of the interview: for each skill one question about the past and one situation,
 * and one question for everything the quest cannot show. When that would take too long, situations
 * are left out, and those of the main skills stay longest. Questions on main skills count double.
 */
export function draftGuide(job: Pick<Job, 'needs' | 'unseen'>): Guide {
  const needs = job.needs.flatMap(({ facet: id, main }) => {
    const skill = SKILLS[id]
    return skill ? [{ id, skill, main }] : []
  })
  let room = ENOUGH - needs.length - job.unseen.length
  const withSituation = new Set([...needs.filter((n) => n.main), ...needs.filter((n) => !n.main)].flatMap(({ id }) => (room-- > 0 ? [id] : [])))
  const questions = [
    ...needs.flatMap(({ id, skill, main }): GuideQuestion[] => {
      const same = { about: id, probe: skill.probe, anchors: skill.anchors, weight: main ? 2 : 1 } as const
      const past: GuideQuestion = { ...same, id: `${id}.past`, kind: 'past', ask: skill.past }
      return withSituation.has(id) ? [past, { ...same, id: `${id}.situation`, kind: 'situation', ask: skill.situation }] : [past]
    }),
    ...job.unseen.map((need, i): GuideQuestion => ({
      id: `unseen.${i + 1}`,
      about: 'unseen',
      kind: 'unseen',
      ask: trBoth(UNSEEN.ask, { unseen: bothWays((language) => said(need, language)) }),
      probe: null,
      anchors: UNSEEN.anchors,
      weight: 1,
    })),
  ].slice(0, MOST)
  return { lockedOn: null, minutes: minutesFor(questions.length), questions }
}

/** How long an interview with this many questions takes, with the welcome, two moments from the quest and time for the person's own questions. */
export function minutesFor(questions: number): number {
  return MINUTES.welcome + questions * MINUTES.question + MINUTES.moments + MINUTES.theirs
}

/** Places in a question where an example from the job still has to be written, such as "[a hard task from the job]". */
export function slotsIn({ ask }: Pick<GuideQuestion, 'ask'>): string[] {
  const texts = typeof ask === 'string' ? [ask] : [ask.en, ask.fr]
  return texts.flatMap((text) => text.match(/\[[^\]]*\]/g) ?? [])
}

/** What the interview is about. The person who is invited reads this at least two days before; the questions themselves are not told. */
export function topicsOf(job: Pick<Job, 'needs' | 'unseen'>): Text[] {
  return [...job.needs.map((n) => facet(n.facet).name), ...job.unseen.map((need) => bothWays((language) => said(need, language)))]
}

/**
 * The House's own ratings of one interview, read as one average from 1 to 5. Within a single
 * interview a gap between two skills says little, so there is no average per skill. Questions
 * without an answer are left out; they are never a low rating. Null: nothing was rated.
 */
export function averageOf(guide: Pick<Guide, 'questions'>, ratings: readonly Rating[]): number | null {
  let sum = 0
  let weights = 0
  for (const { id, weight } of guide.questions) {
    for (const { question, value } of ratings) {
      if (question !== id || value === null) continue
      sum += weight * value
      weights += weight
    }
  }
  return weights === 0 ? null : sum / weights
}

/** Whether the ends and the middle of a rating are described, each in its own words. */
export function described({ low, middle, high }: Anchors): boolean {
  const plain = (phrase: Phrase): string => (typeof phrase === 'string' ? phrase : phrase.en).trim().toLowerCase()
  const words = [plain(low), plain(middle), plain(high)]
  return words.every((w) => w !== '') && new Set(words).size === 3
}
