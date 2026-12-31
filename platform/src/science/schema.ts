import { z } from 'zod'
import { Both } from '@/core/schema'
import { GRASPS, STATION_IDS, TALLY_IDS, type Evidence, type Fact, type Reading, type VisitConditions } from './evidence'
import { FACET_IDS } from './taxonomy'

/** Checks for everything of the measuring side that is stored, sent or read back. Anything not named here is refused or dropped. */

const Count = z.object({ hits: z.number().min(0), of: z.number().min(0) })

export const EvidenceSchema = z.object({
  observable: z.string().min(1).max(80),
  episode: z.int().min(0),
  level: z.int().min(0),
  hits: z.number().min(0),
  of: z.number().positive(),
  kept: z.boolean().optional(),
}) satisfies z.ZodType<Evidence>

export const FactSchema = z.object({
  id: z.string().min(1).max(80),
  facet: z.enum(FACET_IDS),
  text: Both,
  tone: z.enum(['strong', 'open', 'plain']),
  count: Count.optional(),
  moment: Both.optional(),
}) satisfies z.ZodType<Fact>

export const ReadingSchema = z.object({
  evidence: z.array(EvidenceSchema),
  facts: z.array(FactSchema),
  flags: z.array(z.object({ id: z.enum(['too-fast', 'left-early', 'known-answer', 'idle', 'slow-machine', 'helped', 'not-clear', 'unusual-pattern']), text: Both })),
  commitments: z.array(z.object({ p: z.number().min(0).max(1), right: z.boolean() })),
  tallies: z.partialRecord(z.enum(TALLY_IDS), Count).optional(),
  measures: z.record(z.string(), z.number()),
}) satisfies z.ZodType<Reading>

export const ConditionsSchema = z.object({
  frameTime: z.number().min(0),
  device: z.enum(['keyboard', 'gamepad', 'touch']),
  lang: z.enum(['en', 'fr']),
  away: z.number().min(0),
  grasp: z.enum(GRASPS).optional(),
}) satisfies z.ZodType<VisitConditions>

export const StationSchema = z.enum(STATION_IDS)
export const FacetSchema = z.enum(FACET_IDS)
