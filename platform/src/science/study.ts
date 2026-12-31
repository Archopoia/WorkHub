import { z } from 'zod'
import { idOf } from '@/core/schema'
import { DealSchema } from '@/quests/model'
import { ConditionsSchema, EvidenceSchema, StationSchema } from './schema'

/**
 * The research format. Playtests, consenting visitors and synthetic people all end up in the same
 * shape, so every analysis can first be tried on people whose skills are known.
 * Nothing here names anybody, an employer or a job.
 */
export const StudyVisit = z.object({
  station: StationSchema,
  edition: z.int().min(1),
  deal: DealSchema,
  /** Whole days since 2020-01-01, UTC. */
  day: z.int().min(0),
  /** Order within the person's life, so that visits of one day keep their order. */
  index: z.int().min(0),
  familiar: z.number().min(0).max(1),
  dose: z.number().min(0).max(1),
  counted: z.boolean(),
  evidence: z.array(EvidenceSchema),
  commitments: z.array(z.object({ p: z.number().min(0).max(1), right: z.boolean() })),
  measures: z.record(z.string(), z.number()),
  conditions: ConditionsSchema,
  /** The actions themselves, where the person agreed to share them: lets a later edition of the rules read them again. */
  actions: z.array(z.tuple([z.number(), z.unknown()])).optional(),
})
export type StudyVisit = z.infer<typeof StudyVisit>

export const Participant = z.object({
  person: idOf('person'),
  visits: z.array(StudyVisit),
  /** Answers to optional questions (age band, gaming habits...), by question. Never sent to a House. */
  background: z.record(z.string(), z.string()),
  /** Measures from outside the game, by name: other tests, ratings collected for research only. */
  outside: z.record(z.string(), z.number()),
  /** Known only for synthetic people: their true standing per skill. */
  truth: z.record(z.string(), z.number()).optional(),
})
export type Participant = z.infer<typeof Participant>

export const Study = z.object({
  name: z.string().min(1).max(120),
  source: z.enum(['synthetic', 'playtest', 'visitors']),
  /** Editions and model the records were read with. */
  madeOn: z.string(),
  people: z.array(Participant),
})
export type Study = z.infer<typeof Study>
