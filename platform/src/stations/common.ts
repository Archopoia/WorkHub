import type { Rng } from '@/core/rng'
import type { Count, Fact, Grasp, Observable, Reading, RecordFlag } from '@/science/evidence'
import { logistic } from '@/science/gaussian'
import type { Presence } from '@/science/people'
import type { Station } from './contract'

/** How a share of successes is told: something to be proud of, something to talk about, or neither. */
export function toneOf(share: number, strong = 0.75, open = 0.45): Fact['tone'] {
  return share >= strong ? 'strong' : share < open ? 'open' : 'plain'
}

/** Keeps numbers in records short. */
export function round(value: number, digits = 2): number {
  const k = 10 ** digits
  return Math.round(value * k) / k
}

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0
  const s = values.slice().sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? (s[m] as number) : ((s[m - 1] as number) + (s[m] as number)) / 2
}

/** Adds one chance to a count. */
export function count(so: Count | undefined, hit: boolean): Count {
  return { hits: (so?.hits ?? 0) + (hit ? 1 : 0), of: (so?.of ?? 0) + 1 }
}

/**
 * What being quick to learn adds to every ability in the first counted round under rules somebody has
 * never met, in the units of a skill: the load of `learning` in `moments.first` of an observable.
 */
export const FIRST = 0.35

/** The same for a synthetic player: a head start in the round with index 0, nothing later on. */
export function headStart(who: Presence, round: number): number {
  return round === 0 ? FIRST * who.person.skill.learning : 0
}

/**
 * Whether a synthetic person does a thing this once: a decision that is one chance of an observable,
 * drawn as the model itself would bet. For small events only. A main task is played, not drawn.
 */
export function does(who: Presence, o: Observable, rng: Rng, level = 1): boolean {
  const { slope, difficulty } = o.start
  return rng.chance(o.guess + (1 - o.guess) * logistic(slope * (who.behind(o) - (difficulty[level - 1] ?? 0))))
}

/** For places whose landscape is still to come: they can be read, dealt and played on paper. */
export function notBuilt(): Promise<never> {
  return Promise.reject(new Error('The landscape of this place is not built yet.'))
}

/** Whether one can walk into a place, or only cross it on paper. */
export const isBuilt = (place: Pick<Station, 'stage'>): boolean => place.stage !== notBuilt

/** The remark for a visit that ended early, in the words of the place. */
export function leftEarly(en: string, fr: string): RecordFlag {
  return { id: 'left-early', text: { en, fr } }
}

/** Goes at a practice before the people of the place help out. */
export const PRACTICE_GOES = 3

const NOT_CLEAR: RecordFlag = {
  id: 'not-clear',
  text: {
    en: 'The practice did not show that the task was clear, so nothing of this visit counts.',
    fr: 'L’entraînement n’a pas montré que la tâche était claire : rien de cette visite ne compte.',
  },
}

/** What a reading is worth once it is known whether the person knew what was asked of them. */
export function graspOf(known: boolean, proven: boolean | null): Grasp | undefined {
  return proven === null ? (known ? 'known' : undefined) : proven ? 'shown' : 'missed'
}

export function withGrasp(reading: Reading, grasp: Grasp | undefined): Reading {
  return grasp === 'missed' ? { ...reading, flags: [...reading.flags, NOT_CLEAR] } : reading
}
