import { z } from 'zod'
import { Both, idOf, Instant } from '@/core/schema'
import { House, Job, Reply } from '@/hiring/model'
import { DealSchema, Road } from '@/quests/model'
import { ConditionsSchema, ReadingSchema, StationSchema } from '@/science/schema'
import { DOMAIN_IDS } from '@/science/taxonomy'

/**
 * Everything the person who plays owns: what they did, what they applied for, what they wear.
 * It lives on their own device. Two sheets grow from it, and they never touch:
 *   the player's sheet    what the visits say about the human being's skills;
 *   the character's sheet what the traveller wears, found and dyed. It changes no ability and no result.
 */

/** One finished or abandoned visit to one place. The record is what counts; the reading can always be made again from it. */
export const VisitRecord = z.object({
  id: idOf('visit'),
  station: StationSchema,
  edition: z.int().min(1),
  deal: DealSchema,
  startedOn: Instant,
  /** Seconds between the first and the last action, by the clock of the world. */
  seconds: z.number().min(0),
  purpose: z.enum(['explore', 'apply']),
  application: idOf('application').nullable(),
  /** In the world, or on the page without one. Never told to a House. */
  route: z.enum(['world', 'plain']),
  actions: z.array(z.tuple([z.number(), z.unknown()])),
  reading: ReadingSchema,
  conditions: ConditionsSchema,
  /** How well the place was known before, 0 to 1. */
  familiar: z.number().min(0).max(1),
  /** Share of a whole visit that was played. */
  dose: z.number().min(0).max(1),
  counted: z.boolean(),
})
export type VisitRecord = z.infer<typeof VisitRecord>

/** Something the world may remember of how a place was played: an index into a short written list, never how well it went. */
export const Keepsake = z.object({ station: StationSchema, value: z.int().min(0).max(9) })
export type Keepsake = z.infer<typeof Keepsake>

export const CANDIDACY_STATES = ['playing', 'ready', 'sent', 'invited', 'hired', 'declined', 'withdrawn'] as const

/** An application on the applicant's side. */
export const Candidacy = z.object({
  id: idOf('application'),
  /** Copies, as they were when the application was started. */
  house: House,
  job: Job,
  road: Road,
  /** Where the road runs on the land, by ids of world/land.ts. Settled when somebody first sets out, and kept from then on, so that it is found again after the job has closed. */
  plot: z.object({ spring: z.string(), spots: z.array(z.string()) }).nullable(),
  notice: z.object({ edition: z.int().min(1), on: Instant, lang: z.enum(['en', 'fr']) }),
  startedOn: Instant,
  state: z.enum(CANDIDACY_STATES),
  /** Visits that speak for each stop, in the order of the road; null while it is still ahead. */
  visits: z.array(idOf('visit').nullable()),
  /** Stops answered by an earlier visit: the person opened the second gate themselves. */
  reused: z.array(z.int().min(0)),
  keepsakes: z.array(Keepsake),
  /** The small decision of the night, without consequence. */
  choice: z.string().max(40).nullable(),
  why: z.string().max(1200),
  answers: z.array(z.object({ question: z.string(), text: z.string().max(3000) })),
  dayOne: z.array(z.object({ answer: z.enum(['yes', 'talk']), words: z.string().max(400) })),
  person: z.object({ name: z.string(), contact: z.string() }),
  /** The applicant's own pair of keys for this application: replies are sealed to it. */
  keys: z.object({ publicKey: z.string(), privateKey: z.record(z.string(), z.unknown()) }).nullable(),
  /** Remarks on cards, by skill. */
  remarks: z.record(z.string(), z.string().max(600)),
  sentOn: Instant.nullable(),
  replies: z.array(Reply),
})
export type Candidacy = z.infer<typeof Candidacy>

/** A choice of clothes. Names of shapes and of paints; see engine/figure/look.ts and engine/kit/paint.ts. */
export const Outfit = z.record(z.string().max(24), z.union([z.string().max(24), z.null()]))
export type Outfit = z.infer<typeof Outfit>

export const Belongings = z.object({
  /** Pinches of pigment, one hue per direction. Found, never earned by a result. */
  purse: z.partialRecord(z.enum(DOMAIN_IDS), z.int().min(0)),
  /** Shapes of clothes found so far; they lie where people went. */
  shapes: z.array(z.string().max(24)),
  /** Paints this person has mixed at least once. */
  dyes: z.array(z.string().max(24)),
  /** Things for the berth at the hub. */
  things: z.array(z.string().max(24)),
  /** Finds already made in the open land, so that each is made once. */
  finds: z.array(z.string().max(60)),
})
export type Belongings = z.infer<typeof Belongings>

export const Journey = z.object({
  /** A pseudonym; the only name research ever sees, and only with the person's consent. */
  person: idOf('person'),
  madeOn: Instant,
  outfit: Outfit,
  belongings: Belongings,
  visits: z.array(VisitRecord),
  candidacies: z.array(Candidacy),
  /** Optional, off by default, changes nothing. */
  research: z.object({ agreed: z.boolean(), on: Instant.nullable(), background: z.record(z.string().max(30), z.string().max(60)) }),
  /** Sentences the scribe wrote down along the way, for the drawn letter. */
  notes: z.array(z.object({ on: Instant, text: Both })).max(400),
})
export type Journey = z.infer<typeof Journey>
