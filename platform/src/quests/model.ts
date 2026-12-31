import { z } from 'zod'
import { idOf } from '@/core/schema'
import { STATION_IDS } from '@/science/evidence'
import { FACET_IDS } from '@/science/taxonomy'

/**
 * A quest is the playable form of one job: a few places in a fixed order, and the thing that
 * travels along with whoever plays it. It is the same for everybody who applies for that job.
 *
 * A road is a quest dealt to one person: every form is drawn before the first step, so nothing
 * that happens on the way can change what is asked.
 */

/** What travels with the player, and with it the story: the water itself, a bell, a table... */
export const STORY_IDS = ['first-water', 'bell', 'missing-hour', 'long-table', 'before-wind', 'handover', 'barge', 'blank-map'] as const
export type StoryId = (typeof STORY_IDS)[number]

export const BandSchema = z.union([z.literal(1), z.literal(2), z.literal(3)])

/**
 * As many skills as one job can ask about, and as many places as one quest can hold. Two skills seen
 * in two places each tell more than four seen once, and people give their free time for it
 * (docs/science/synthesis.md, contradiction 4 and e.6).
 */
export const SKILLS_AT_MOST = 3
export const PLACES_AT_MOST = 3

/** One place of a quest. */
export const Stop = z.object({
  station: z.enum(STATION_IDS),
  /** 1 gentle, 2 standard, 3 demanding; follows from how much experience the job needs. */
  band: BandSchema,
  /** Skills of the job this place is asked about. The others it could speak of are not reported. */
  about: z.array(z.enum(FACET_IDS)).min(1).max(SKILLS_AT_MOST),
})
export type Stop = z.infer<typeof Stop>

export const Quest = z.object({
  story: z.enum(STORY_IDS),
  stops: z.array(Stop).min(1).max(PLACES_AT_MOST),
  /** After this many stops night falls, people camp and the road can wait until another day. 0: too short for a night. */
  nightAfter: z.int().min(0).max(PLACES_AT_MOST - 1),
  /** Median length in minutes, first tries and the way between the places included. */
  minutes: z.int().min(1).max(120),
})
export type Quest = z.infer<typeof Quest>

export const DealSchema = z.object({
  seed: z.int().min(0),
  band: BandSchema,
  family: z.int().min(0),
  free: z.boolean(),
  /** Skills this place is asked about, as at its stop. */
  about: z.array(z.enum(FACET_IDS)).max(SKILLS_AT_MOST).optional(),
})

export const Leg = z.object({ station: z.enum(STATION_IDS), deal: DealSchema })
export type Leg = z.infer<typeof Leg>

export const Road = z.object({
  job: idOf('job'),
  /** Edition of the job. People who were given different editions are never compared. */
  edition: z.int().min(1),
  application: idOf('application'),
  story: z.enum(STORY_IDS),
  legs: z.array(Leg).min(1).max(PLACES_AT_MOST),
  nightAfter: z.int().min(0).max(PLACES_AT_MOST - 1),
  /** Fingerprint of all of the above, stored before the first step. A visit whose deal does not match is not counted. */
  seal: z.string().min(8),
})
export type Road = z.infer<typeof Road>
