import type { Text } from '@/i18n/text'
import type { CONTRACT_IDS, FrontId, HOUSE_COLORS, Pay, WorkFactId } from '@/hiring/model'
import type { FacetId } from '@/science/taxonomy'

/**
 * The example Houses fill the desert until real ones come, so that everything can be tried at once.
 * Everybody in them is invented. Their days, their pay and their dull hours are not: they were
 * written from what such jobs are really like in that place, because an example teaches.
 *
 * The surnames are names of small useful things, as everywhere in this world. In French that
 * says at once that nobody of that name is waiting for a letter.
 */
export interface ExampleHouse {
  id: `h-example-${string}`
  name: string
  front: FrontId
  color: (typeof HOUSE_COLORS)[number]
  /** Town and country, in a form both languages share. */
  place: string
  about: Text
  contact: { name: string; email: `${string}@${string}.example` }
  jobs: readonly ExampleJob[]
}

/** An open position as its House would describe it, before its days are set and its quest is drawn. */
export interface ExampleJob {
  id: `j-example-${string}`
  title: Text
  contract: (typeof CONTRACT_IDS)[number]
  place: Text
  /** Weeks after the last day for answers, or the day of the year on which the trade begins its year (month-day). */
  start: { weeks: number } | { on: string } | null
  pay: Pay
  work: Record<WorkFactId, Text>
  /** The first hour, what is dull, what goes wrong most often. */
  ordinaryDay: readonly [Text, Text, Text]
  level: 1 | 2 | 3
  /** The longest quest this House asks for, where it is more than the usual. A quest of three places has a night in the middle and can be played on two days. */
  minutes?: number
  needs: readonly ExampleNeed[]
  unseen: readonly Text[]
  dayOne: readonly Text[]
  questions: ReadonlyArray<{ id: string; ask: Text; anchors: { low: Text; middle: Text; high: Text } }>
  interviews: number
  decider: { name: string; role: Text }
}

export interface ExampleNeed {
  facet: FacetId
  task: Text
  main?: true
  /** Only for skills that few jobs really consist of. */
  reason?: Text
}
