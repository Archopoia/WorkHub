import { z } from 'zod'
import { Both, Day, idOf, Instant, Phrase } from '@/core/schema'
import { DealSchema, Quest, SKILLS_AT_MOST } from '@/quests/model'
import { STATION_IDS } from '@/science/evidence'
import { RUNGS } from '@/science/rungs'
import { FACET_IDS } from '@/science/taxonomy'

/**
 * Everything that passes between a House and the people who apply to it.
 *
 * Words used everywhere, in code and in talk:
 *   House        a company that hires. Its job is a spring in the desert.
 *   Job          one open position, with what it needs and what the House promises.
 *   Need         a skill, tied to the task of the job that needs it.
 *   Application  one person answering one job.
 *   Card         what was seen of one skill: counted facts, never a grade.
 *   Dossier      what travels to the House, sealed: answers, cards, and the proof to count them again.
 *   Desk         a job on the House's side, with its applications and its record of decisions.
 *
 * What must never appear here, by design and by test: totals, ranks, match percentages, playing
 * time, devices, routes, adjustments, looks, wandering, skills nobody asked for, other applications.
 */

const Facet = z.enum(FACET_IDS)
const Station = z.enum(STATION_IDS)
const Name = z.string().trim().min(2).max(80)

/** What stands at the end of the road, by the kind of work done there. */
export const FRONT_IDS = ['loom', 'observatory', 'infirmary', 'depot', 'inn', 'yard', 'forge', 'school', 'archive', 'market', 'press', 'hall'] as const
export type FrontId = (typeof FRONT_IDS)[number]

export const HOUSE_COLORS = ['azure', 'turquoise', 'jade', 'leaf', 'lemon', 'gold', 'ochre', 'terracotta', 'coral', 'crimson', 'rose', 'mauve', 'lavender', 'plum', 'navy', 'slate'] as const

export const House = z.object({
  id: idOf('house'),
  name: Name,
  front: z.enum(FRONT_IDS),
  color: z.enum(HOUSE_COLORS),
  /** Town and country. */
  place: Name,
  /** One sentence about what it does. */
  about: Phrase,
  contact: z.object({ name: Name, email: z.email() }),
  /** Who answers for personal data. Asked for before the first real job goes online. */
  privacy: z.object({ name: Name, email: z.email(), address: z.string().trim().min(5).max(200) }).nullable(),
  /** Public key dossiers are sealed to, base64url. Only the House holds the other half. */
  key: z.string().nullable(),
  /** Invented by us so that the place can be tried. Nobody receives anything. */
  example: z.boolean(),
})
export type House = z.infer<typeof House>

export const Need = z.object({
  facet: Facet,
  /** The task of the job that needs this skill, in the House's own words. Applicants read it. */
  task: Phrase,
  /** Main skills get a second place where the time allows it. No skill counts more than another. */
  main: z.boolean(),
  /** For skills only some jobs really consist of: why this one does. */
  reason: Phrase.nullable(),
})
export type Need = z.infer<typeof Need>

export const CONTRACT_IDS = ['permanent', 'fixed', 'apprenticeship', 'internship', 'temporary', 'freelance'] as const
export const WORK_FACT_IDS = ['hours', 'place', 'pace', 'company', 'public', 'travel'] as const
export type WorkFactId = (typeof WORK_FACT_IDS)[number]

export const Pay = z.object({ from: z.number().positive(), to: z.number().positive(), currency: z.enum(['CHF', 'EUR', 'GBP', 'USD', 'CAD']), per: z.enum(['year', 'month', 'day', 'hour']) }).refine((p) => p.to >= p.from, 'to must not be below from')
export type Pay = z.infer<typeof Pay>

/** What the House owes everybody who applies. Without it nothing goes online. */
export const Pledge = z
  .object({
    closesOn: Day,
    /** All applications are read together, from this day. */
    readingOn: Day,
    /** Everybody has an answer by then. */
    answersBy: Day,
    interviews: z.int().min(1).max(60),
    decider: z.object({ name: Name, role: Phrase }),
  })
  .refine((p) => p.closesOn <= p.readingOn && p.readingOn < p.answersBy, 'closing, reading and answering come in this order')
export type Pledge = z.infer<typeof Pledge>

/** What the ends and the middle of a rating look like, in words. */
export const Anchors = z.object({ low: Phrase, middle: Phrase, high: Phrase })
export type Anchors = z.infer<typeof Anchors>

/** A question about the work itself, answered in writing, outside the game. */
export const JobQuestion = z.object({ id: z.string().min(1).max(20), ask: Phrase, anchors: Anchors })
export type JobQuestion = z.infer<typeof JobQuestion>

export const Job = z.object({
  id: idOf('job'),
  /** Raised when anything that applicants meet is changed. */
  edition: z.int().min(1),
  house: idOf('house'),
  title: Phrase,
  contract: z.enum(CONTRACT_IDS),
  place: Phrase,
  /** Null: as soon as possible. */
  start: Day.nullable(),
  pay: Pay,
  work: z.record(z.enum(WORK_FACT_IDS), Phrase),
  /** One true, ordinary day in three sentences: the first hour, what is dull, what goes wrong most often. */
  ordinaryDay: z.tuple([Phrase, Phrase, Phrase]),
  /** 1 a first job, 2 some experience, 3 a lot. Decides how demanding the places are, for everybody alike. */
  level: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  needs: z.array(Need).min(1).max(SKILLS_AT_MOST),
  /** Things the job needs and no quest can show. Each becomes a question in the interview. */
  unseen: z.array(Phrase).max(8),
  /** What must be true on the first day. Shown before anybody plays; never an automatic refusal. */
  dayOne: z.array(Phrase).max(4),
  questions: z.array(JobQuestion).min(1).max(2),
  pledge: Pledge,
  quest: Quest,
  publishedOn: Instant,
  closedOn: Instant.nullable(),
})
export type Job = z.infer<typeof Job>

/** A counted sentence on a card, with how far luck alone could carry the same person in that place, that day. */
export const CardLine = z.object({
  text: Both,
  count: z.object({ hits: z.number().min(0), of: z.number().positive(), low: z.number().min(0).max(1), high: z.number().min(0).max(1) }).nullable(),
})
export type CardLine = z.infer<typeof CardLine>

/** One small scene to talk about at the end of an interview. No number, no verdict. */
export const Moment = z.object({ facet: Facet, station: Station, tone: z.enum(['strong', 'open', 'plain']), text: Both })
export type Moment = z.infer<typeof Moment>

export const Card = z.object({
  facet: Facet,
  task: Phrase,
  status: z.enum(['measured', 'not-measured', 'set-aside']),
  /** Why there is nothing to read, or why it is not to be used. */
  because: Phrase.nullable(),
  /** One entry for each place that looked at the skill. */
  seen: z.array(z.object({ station: Station, edition: z.int().min(1), lines: z.array(CardLine).min(1) })),
  /** What the card does not tell. */
  silent: Both,
  /** What would have made it read differently. */
  otherwise: Both.nullable(),
  rung: z.enum(RUNGS),
  /** The applicant's own word about it: a noise, a bug, a bad screen. */
  remark: z.string().max(600).nullable(),
})
export type Card = z.infer<typeof Card>

/** The record behind the cards. The House's program counts again from it, then forgets it; no person is shown it. */
export const Proof = z.object({ station: Station, edition: z.int().min(1), deal: DealSchema, actions: z.array(z.tuple([z.number(), z.unknown()])) })
export type Proof = z.infer<typeof Proof>

export const Dossier = z.object({
  application: idOf('application'),
  house: idOf('house'),
  job: idOf('job'),
  edition: z.int().min(1),
  person: z.object({ name: Name, contact: z.string().trim().min(3).max(200) }),
  lang: z.enum(['en', 'fr']),
  /** What draws the person to this work. Never rated; it opens the conversation. */
  why: z.string().max(1200),
  answers: z.array(z.object({ question: z.string(), text: z.string().max(3000) })),
  /** For each fact of the first day: true, or something to talk about. */
  dayOne: z.array(z.object({ fact: Phrase, answer: z.enum(['yes', 'talk']), words: z.string().max(400) })),
  cards: z.array(Card).min(1).max(SKILLS_AT_MOST),
  /** Everybody has the same number of moments at hand; which ones are used is decided after the last rating. */
  moments: z.array(Moment),
  proof: z.array(Proof),
  /** Which text was read before the first counted step, when and in which language. */
  notice: z.object({ edition: z.int().min(1), on: Instant, lang: z.enum(['en', 'fr']) }),
  /** Public key replies are sealed to, base64url. Null: the reply goes to the contact above. */
  replyKey: z.string().nullable(),
  sentOn: Instant,
})
export type Dossier = z.infer<typeof Dossier>

/**
 * How far somebody has come on their road, sent again and again while they play. It holds what a
 * House may read of an application that is not finished: who it is, which places lie behind them,
 * and what was counted there. The written answers are not in it, and nothing here is checked yet:
 * that happens when the application itself arrives, with its proof.
 */
export const Progress = z.object({
  application: idOf('application'),
  house: idOf('house'),
  job: idOf('job'),
  name: Name,
  startedOn: Instant,
  /** For each stop of the quest, in order: whether it lies behind them. The first that does not is where they are. */
  done: z.array(z.boolean()).min(1).max(12),
  cards: z.array(Card).max(SKILLS_AT_MOST),
})
export type Progress = z.infer<typeof Progress>

/** Steps of an application, in order. A person who is not invited goes from 'read' or 'called' to 'decided'. */
export const STEP_IDS = ['received', 'read', 'called', 'invited', 'rated', 'decided', 'answered', 'withdrawn'] as const
export type StepId = (typeof STEP_IDS)[number]

export const GuideQuestion = z.object({
  id: z.string().min(1).max(60),
  /** A skill of the job, or something the quest cannot show. */
  about: z.union([Facet, z.literal('unseen')]),
  kind: z.enum(['past', 'situation', 'unseen']),
  ask: Phrase,
  probe: Phrase.nullable(),
  anchors: Anchors,
  weight: z.union([z.literal(1), z.literal(2)]),
})
export type GuideQuestion = z.infer<typeof GuideQuestion>

/** The interview: the same questions for everybody, fixed before the first one. */
export const Guide = z.object({ lockedOn: Instant.nullable(), minutes: z.int().min(5).max(120), questions: z.array(GuideQuestion).min(1).max(12) })
export type Guide = z.infer<typeof Guide>

/** Null: not answered. That is never a low rating. */
export const Rating = z.object({ by: Name, question: z.string(), value: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.null()]), note: z.string().max(2000), on: Instant })
export type Rating = z.infer<typeof Rating>

export const Decision = z.object({
  outcome: z.enum(['hired', 'declined']),
  /** In the decider's own words; the person reads it. */
  reason: z.string().trim().min(40).max(3000),
  /** What part the quest played in it. */
  quest: z.enum(['none', 'questions', 'one-of-several']),
  by: z.object({ name: Name, role: Phrase }),
  on: Instant,
  /** Until then the person can ask for somebody else to look again. */
  reviewUntil: Day,
})
export type Decision = z.infer<typeof Decision>

/** One application on the House's desk. */
export const Application = z.object({
  dossier: Dossier,
  receivedOn: Instant,
  step: z.enum(STEP_IDS),
  /** Ratings of the written answers, then of the interview. */
  answerRatings: z.array(Rating),
  interviewRatings: z.array(Rating),
  invitation: z.object({ on: Instant, minutes: z.int(), with: Name }).nullable(),
  decision: Decision.nullable(),
  /** Set when the person asks for another look: by whom it was looked at, and what came of it. */
  review: z.object({ askedOn: Instant, words: z.string().max(2000), by: Name.nullable(), outcome: z.enum(['kept', 'changed', 'retake', 'card-removed']).nullable(), reason: z.string().nullable() }).nullable(),
})
export type Application = z.infer<typeof Application>

/** Something that happened at a desk. The list only grows. */
export const DeskEntry = z.object({
  on: Instant,
  by: z.string().max(80),
  what: z.enum(['published', 'criteria-locked', 'received', 'answer-rated', 'called', 'drawn', 'invited', 'rated', 'card-set-aside', 'place-stopped', 'decided', 'answered', 'withdrawn', 'review-asked', 'reviewed', 'closed']),
  application: idOf('application').nullable(),
  words: z.string().max(2000),
})
export type DeskEntry = z.infer<typeof DeskEntry>

export const Desk = z.object({
  job: Job,
  guide: Guide,
  /** Makes the reading order random, different for every reader, and the same tomorrow. */
  seed: z.int().min(0),
  /** Who is on the road for this job and has not sent the application yet, with the moment they were last there. */
  playing: z.array(Progress.extend({ seenOn: Instant })).default([]),
  applications: z.array(Application),
  /** Places the House no longer wants to use for this job, with the reason. */
  stopped: z.array(z.object({ station: Station, reason: z.string() })),
  log: z.array(DeskEntry),
})
export type Desk = z.infer<typeof Desk>
export type Player = Desk['playing'][number]

/** Somebody who may decide, with the day on which they learned what a count does and does not say. */
export const Member = z.object({ name: Name, role: Phrase, trainedOn: Instant.nullable() })
export type Member = z.infer<typeof Member>

/** What a House sends back. */
export const Reply = z.object({
  application: idOf('application'),
  house: idOf('house'),
  job: idOf('job'),
  kind: z.enum(['received', 'invited', 'hired', 'declined', 'closed']),
  on: Instant,
  /** Written by a person, not by us. */
  words: z.string().max(3000),
  meeting: z.object({ on: Instant, minutes: z.int(), with: Name, topics: z.array(Both), moments: z.array(Both) }).nullable(),
  quest: z.enum(['none', 'questions', 'one-of-several']).nullable(),
  reviewUntil: Day.nullable(),
})
export type Reply = z.infer<typeof Reply>
