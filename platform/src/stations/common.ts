import type { Fact, Grasp, Reading, RecordFlag, Tally } from '@/science/evidence'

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

/** Adds one chance to a tally. */
export function count(tally: Tally | undefined, hit: boolean): Tally {
  return { hits: (tally?.hits ?? 0) + (hit ? 1 : 0), of: (tally?.of ?? 0) + 1 }
}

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
