import type { Text } from '@/i18n/text'
import type { FacetId } from './taxonomy'

/** Every place that observes something. The first steps at the hub ('baseline') only measure ease with the controls. */
export const STATION_IDS = ['baseline', 'cistern', 'caravan', 'watch', 'aqueduct', 'treaty', 'storm', 'heliograph', 'mast', 'canyon', 'oasis', 'herald', 'crossing', 'spans', 'tales'] as const
export type StationId = (typeof STATION_IDS)[number]

/** How strongly scores of this kind usually agree with one another; sets how cautious the model is. */
export type EvidenceKind = 'ability' | 'behaviour' | 'knowledge' | 'control'

/** Something a station watches for, decided before anybody plays. */
export interface Observable {
  id: string
  name: Text
  /** One sentence, in the present tense, about what counts as a success. */
  counts: Text
  loads: Partial<Record<FacetId, number>>
  kind: EvidenceKind
  /** Only 'scored' reaches a profile; 'logged' is kept for research and never shown as a skill. */
  use: 'scored' | 'logged'
  /** Chance of succeeding without the skill. */
  guess: number
  /** Assumed before calibration: how sharply success depends on skill, and the skill needed for even odds at levels 1, 2, 3... */
  start: { slope: number; difficulty: readonly number[] }
  /** Entries of references.json this rests on. */
  sources: readonly string[]
}

/** What one part of one station showed: successes out of chances, at a level of difficulty. */
export interface Evidence {
  observable: string
  /** Pieces from the same episode share their luck. */
  episode: number
  level: number
  /** Fractions are allowed for graded outcomes. */
  hits: number
  of: number
  /** The episode used a kind of task that free play never shows. */
  kept?: boolean
}

/**
 * Small things that happen at several places and mean little at any one of them.
 * They are only told once enough have come together.
 */
export const TALLY_IDS = ['harder', 'change', 'need', 'window', 'retry', 'promise'] as const
export type TallyId = (typeof TALLY_IDS)[number]
export interface Tally {
  hits: number
  of: number
}

/** A plain sentence about what happened, with its numbers, for the player and the recruiter alike. */
export interface Fact {
  id: string
  facet: FacetId
  text: Text
  /** Where it could go in a conversation: something done well, something to ask about, or neither. */
  tone: 'strong' | 'open' | 'plain'
}

/** A remark on the record itself, never on the person. */
export interface RecordFlag {
  id: 'too-fast' | 'left-early' | 'known-answer' | 'idle' | 'slow-machine' | 'helped' | 'unusual-pattern'
  text: Text
}

/** A judgement the player put a number of wax seals on: the stated chance of being right, and whether it was. */
export interface Sealed {
  p: number
  right: boolean
}

/** Stated chance behind a number of seals: none is a coin toss, five is certainty. */
export function sealed(seals: number, right: boolean): Sealed {
  return { p: 0.5 + 0.1 * Math.min(5, Math.max(0, Math.round(seals))), right }
}

/** Everything a finished station says. */
export interface Reading {
  evidence: Evidence[]
  facts: Fact[]
  flags: RecordFlag[]
  /** Pooled over all stations: how well stated confidence matches being right. */
  sealed: Sealed[]
  /** Pooled over all stations; see TALLY_IDS. */
  tallies?: Partial<Record<TallyId, Tally>>
  /** Raw measures kept for research, by name. */
  measures: Record<string, number>
}

/** Conditions of a visit that are nuisances, not skills. */
export interface VisitConditions {
  /** Median seconds per frame. */
  frameTime: number
  device: 'keyboard' | 'gamepad' | 'touch'
  lang: 'en' | 'fr'
}

/** One finished visit to one station, as the model sees it. */
export interface Visit {
  station: StationId
  /** Days since some fixed date; only differences matter. */
  day: number
  /** How well the person knew the place beforehand, 0 to 1; see practice.ts. */
  familiar: number
  evidence: readonly Evidence[]
}
