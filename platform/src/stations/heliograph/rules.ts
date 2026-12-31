import { FLOCK } from '@/science/evidence'
import type { Rules, Timed } from '../contract'
import { deal, type Form } from './dealing'
import { answer, BEDS, canAnswer, chosen, draft, dropped, freshNight, standing, type Bed, type Evening, type Lookout, type Night, type PerBed } from './evening'
import { read } from './reading'

/**
 * The Last Light. Three evenings at the bottom of a dry sea, on each of which a tired camp needs a bed and
 * three lookouts know part of the answer. The rules of one evening are in evening.ts, how a visit is dealt
 * in dealing.ts, what it says about somebody in reading.ts.
 */
export type { Form } from './dealing'
export * from './evening'

export interface State {
  at: number
  nights: Night[]
}

/** Handing up the end of a rope and tugging at one that hangs there are the same: once more. */
export type Action =
  | { do: 'show'; who: Lookout }
  | { do: 'ask'; who: Lookout; bed: Bed }
  | { do: 'bring'; errand: number }
  /** The guests are beckoned: animals by each bed, one to six in all. */
  | { do: 'go'; flock: PerBed<number> }

/** Something Match points at when guests are beckoned too early: a bare rail, or a rope that is missing or still sags. */
export interface Hint {
  who: Lookout
  bed: Bed | null
}

/** What is still open at the bed the guests would go to, in the practice only. */
export function pointsAt(e: Evening, n: Night, flock: readonly number[]): Hint | null {
  if (!e.practice) return null
  const bed = chosen(flock)
  const bare = e.slept[bed].find((who) => n.rails[who] !== 'right')
  if (bare !== undefined) return { who: bare, bed: null }
  const loose = e.slept[bed].find((who) => n.ropes[who][bed] !== 'straight')
  return loose === undefined ? null : { who: loose, bed }
}

/** An evening of practice that shows somebody knows what is asked: the right bed beyond doubt, and pointed at one thing at most. */
export function provenBy(e: Evening, n: Night): boolean {
  return n.flock !== null && n.pointed <= 1 && chosen(n.flock) === e.right && standing(e, n, e.right) === 'settled'
}

/** One to six animals, none of them where strangers sleep. */
function isFlock(e: Evening, flock: readonly number[]): boolean {
  const all = flock.reduce((a, b) => a + b, 0)
  return flock.length === BEDS.length && all >= 1 && all <= FLOCK && flock.every((n, bed) => Number.isInteger(n) && n >= 0 && (n === 0 || e.slept[bed as Bed].length > 0))
}

/** The same evening after an action, or the very same object if it cannot be done. */
function after(e: Evening, n: Night, a: Action, t: number): Night {
  if (n.ended !== null) return n
  const next = draft(n)
  switch (a.do) {
    case 'show':
    case 'ask': {
      const bed = a.do === 'ask' ? a.bed : null
      if (!canAnswer(e, n, a.who, bed)) return n
      answer(e, next, a.who, bed)
      return next
    }
    case 'bring':
      if (dropped(e, n) !== a.errand) return n
      next.brought.push(a.errand)
      return next
    case 'go':
      if (!isFlock(e, a.flock)) return n
      if (pointsAt(e, n, a.flock)) return { ...next, pointed: n.pointed + 1 }
      return { ...next, flock: [...a.flock], ended: t }
  }
}

/** The rules for a list of evenings; the practice is played by the same ones, only nobody keeps its record. */
export function actOn(list: readonly Evening[], s: State, a: Action, t: number): State {
  const e = list[s.at]
  const n = s.nights[s.at]
  if (!e || !n) return s
  const now = after(e, n, a, t)
  if (now === n) return s
  const nights = s.nights.with(s.at, now)
  const next = list[s.at + 1]
  return now.ended === null || !next ? { ...s, nights } : { at: s.at + 1, nights: [...nights, freshNight(next, t)] }
}

export function arrive(list: readonly Evening[]): State {
  return { at: 0, nights: list.slice(0, 1).map((e) => freshNight(e, 0)) }
}

const isOver = (form: Form, s: State): boolean => s.nights.length === form.evenings.length && s.nights.every((n) => n.ended !== null)

export const rules: Rules<Form, State, Action> = {
  deal,
  begin: (form) => arrive(form.evenings),
  act: (form, s, a, t) => actOn(form.evenings, s, a, t),
  over: isOver,
  progress: (form, s) => {
    if (isOver(form, s)) return 1
    const lamps = (form.evenings[s.at] as Evening).lamps.reduce((a, b) => a + b, 0)
    return (s.at + (0.9 * (s.nights[s.at] as Night).answers.length) / lamps) / form.evenings.length
  },
  read: (form, record: readonly Timed<Action>[]) => {
    const s = record.reduce((state, { t, a }) => actOn(form.evenings, state, a, t), arrive(form.evenings))
    // The clock already runs during the practice, of which nothing is recorded.
    return read(form, s.nights, record[0]?.t ?? 0, isOver(form, s))
  },
}
