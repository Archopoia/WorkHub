import type { ComponentType } from 'react'
import type { Hour } from '@/world/atmosphere'
import type { Rng } from '@/core/rng'
import type { Pilot } from '@/game/pilot'
import type { StageBuilder, Tale } from '@/game/stage'
import type { Text } from '@/i18n/text'
import type { Observable, Reading, StationId } from '@/science/evidence'
import type { Presence } from '@/science/people'
import type { Memory } from '@/science/practice'
import type { FacetId, Needs } from '@/science/taxonomy'

/** An action with the second at which it was taken, counted from the start of the station. */
export interface Timed<A> {
  t: number
  a: A
}

export type Band = 1 | 2 | 3

/** How a station is dealt to a player. Decided by the quest, never by the character. */
export interface Deal {
  /** Same seed, same place: parallel forms of a family differ only by their seed. */
  seed: number
  /** 1 gentle, 2 standard, 3 demanding. */
  band: Band
  /** Which of the station's sets of rules, an index into `families`. */
  family: number
  /** Free play: nothing counts, and tasks kept for applications are left out. */
  free: boolean
  /**
   * Skills the quest asks this place about. Only parts that exist for one of them look at it: the harder last
   * piece for `challenge`, a clock for `pressure`. Free play knows no question and offers everything.
   */
  about?: FacetId[] | undefined
}

/** Whether a part that exists for one skill alone belongs into this visit. */
export function asksFor(deal: Deal, id: FacetId): boolean {
  return deal.free || (deal.about?.includes(id) ?? false)
}

/**
 * The rules of a challenge, free of pictures and sound.
 * Everything here is pure and deterministic, so a record can be replayed, checked and
 * scored again years later, and synthetic people can play it thousands of times.
 */
export interface Rules<Form, State, Action> {
  /** Draws a parallel form. Rejects and redraws until the form measures what it should. */
  deal(deal: Deal): Form
  begin(form: Form): State
  /** Applies an action. Impossible actions leave the state untouched (same reference). */
  act(form: Form, state: State, action: Action, t: number): State
  over(form: Form, state: State): boolean
  /** Share of the visit that is behind the player, 0 to 1; shown to them, never scored. */
  progress(form: Form, state: State): number
  /** Turns a finished (or abandoned) record into evidence and plain facts. */
  read(form: Form, record: readonly Timed<Action>[]): Reading
}

/** Plays the rules as a person of known abilities would, slips and hesitations included. */
export type Policy<Form, Action> = (form: Form, who: Presence, rng: Rng) => Timed<Action>[]

/** What the version without a world is given: the same form, the same rules, the same record. */
export interface PlainProps<Form, State, Action> {
  form: Form
  state: State
  act(action: Action): State
  /** Seconds since the start; stands still while the page is paused. */
  clock(): number
  tale: Tale
  /** This person has shown on an earlier visit that they know this set of rules; then nothing is practised. */
  known: boolean
  /** The practice is over: whether the person showed that they know what is asked. Called once, before the first action. */
  proven(ok: boolean): void
}

/**
 * What Plume, the scribe, may mention of a visit once the last counted place of the road is behind:
 * one small choice without a right answer, out of a short list written beforehand. Never how
 * anything went. `plain` is for whoever left nothing of the kind; all lines are about equally long,
 * so that no drawn letter looks emptier than another.
 */
export interface Echo<Action> {
  /** The line, with {x} for the thing remembered. */
  line: Text
  values: readonly Text[]
  plain: Text
  /** The place as it is drawn: the morning after, the same for everybody. */
  seen: Text
  /** Finds the remembered thing in a record: an index into `values`, or null when there is none or it cannot be told. */
  of(actions: readonly Action[]): number | null
}

/** A place of the world where something is observed. */
export interface Station<Form = unknown, State = unknown, Action = unknown> {
  id: StationId
  /** Raised whenever a change makes an old record deal, play or read differently. Records carry it. */
  edition: number
  /** Name of the place. */
  name: Text
  /** What the player does there, one short sentence. */
  pitch: Text
  /** Said before anybody plays: what is observed here, in plain words. */
  notice: Text
  /** Said to a House: what this place shows. */
  shows: Text
  /** Said to a House, and on every card: what this place does not tell. */
  silent: Text
  /** What it speaks about: 1 for the skill it is built for, 0.5 for skills it also says something about. Decides where on the compass it stands. */
  claims: Needs
  /** Only for jobs that really consist of this: the question a recruiter must answer with yes. */
  onlyIf: Text | null
  /** What practice here mostly trains. */
  memory: Memory
  /** Sets of rules it can be dealt with. Knowing one helps only partly with another. */
  families: readonly Text[]
  /**
   * The task in writing, one for every set of rules: what the practice shows, in a few plain sentences and
   * without a single hint beyond it. It waits on the pause page for whoever would rather read.
   */
  rule: readonly Text[]
  echo: Echo<Action>
  /** Usual length in minutes for bands 1, 2, 3, practice and ending included. */
  minutes: readonly [number, number, number]
  /** Hour of the light in which it is played, the same for everybody: noon unless the task itself asks for another. */
  hour?: Hour
  observables: readonly Observable[]
  /** Typical chances offered per observable and band, for planning quests. */
  yields(band: Band): Array<{ observable: string; level: number; of: number }>
  rules: Rules<Form, State, Action>
  policy: Policy<Form, Action>
  /** The place itself, loaded when somebody comes near. */
  stage(): Promise<StageBuilder<Form, State, Action>>
  /** The same challenge as a page of text, tables and buttons: for screen readers, for weak machines, for anybody who prefers it. */
  plain(): Promise<ComponentType<PlainProps<Form, State, Action>>>
  /** Carries recorded actions out by hand, for rehearsals. */
  pilot(): Promise<Pilot<Form, Action>>
}

/** Runs actions through the rules. Used by replays, scoring and synthetic people. */
export function replay<F, S, A>(rules: Rules<F, S, A>, form: F, record: readonly Timed<A>[]): S {
  let state = rules.begin(form)
  for (const { t, a } of record) {
    if (rules.over(form, state)) break
    state = rules.act(form, state, a, t)
  }
  return state
}
