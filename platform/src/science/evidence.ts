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
  /** The count behind the sentence, where it is one, so that a card can show how far luck reaches. */
  count?: Tally
  /**
   * The same thing told as one small scene, in the second person, for somebody who has never seen the game:
   * no number, no verdict, nothing about feelings. Used at the end of an interview, after the last rating.
   */
  moment?: Text
}

/** A remark on the record itself, never on the person. */
export interface RecordFlag {
  id: 'too-fast' | 'left-early' | 'known-answer' | 'idle' | 'slow-machine' | 'helped' | 'not-clear' | 'unusual-pattern'
  text: Text
}

/** Animals in the flock. Leaving some of them at a place says how sure somebody is of it. */
export const FLOCK = 6

/** A judgement somebody committed to: the chance they gave it by how they acted, and whether it was right. */
export interface Commitment {
  p: number
  right: boolean
}

/** The chance behind a number of animals left at one place out of the whole flock. */
export function committed(animals: number, right: boolean): Commitment {
  return { p: Math.min(FLOCK, Math.max(0, Math.round(animals))) / FLOCK, right }
}

/** Everything a finished station says. */
export interface Reading {
  evidence: Evidence[]
  facts: Fact[]
  flags: RecordFlag[]
  /** Pooled over all stations: how well the chances people give match being right. */
  commitments: Commitment[]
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
  /** Seconds the place stood still while the clock on the wall went on: paused, out of sight, or a machine that could not keep up. */
  away: number
  /**
   * Whether the person knew what the place asks before anything was noted: from an earlier visit, or
   * shown in the practice. After three goes that did not show it, the place says nothing about them.
   */
  grasp?: Grasp
}

export const GRASPS = ['known', 'shown', 'missed'] as const
export type Grasp = (typeof GRASPS)[number]

/** One finished visit to one station, as the model sees it. */
export interface Visit {
  station: StationId
  /** Days since some fixed date; only differences matter. */
  day: number
  /** How well the person knew the place beforehand, 0 to 1; see practice.ts. */
  familiar: number
  evidence: readonly Evidence[]
}
