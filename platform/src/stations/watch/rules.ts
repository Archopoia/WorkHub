import { createRng } from '@/core/rng'
import { PRACTICE_GOES } from '../common'
import { replay, type Rules } from '../contract'
import { drawLine, drawRows } from './dealing'
import { needsLamp, ROW, type Family, type Load, type Row, type Second } from './loads'
import { readState } from './reading'

/**
 * The narrow pass: two hundred pack animals asleep in a yard, and one lantern that is carried past them. Whoever
 * holds its strap lights a small lamp wherever a load would not survive the way out. The beast sets the pace, so
 * all that is kept of a sleeper is whether its lamp burned when the light left it.
 */
export interface Form {
  family: Family
  /** The way the second row leaves by. The boulder is kept for applications; free play never meets it. */
  second: Second
  /** Lines of twelve for the practice, three goes for each of the two rules. Never recorded. */
  goes: readonly [Load[][], Load[][]]
  rows: readonly [Load[], Load[]]
}

export interface State {
  /** Whether the lamp burned, for every sleeper the light has left. */
  lit: readonly [readonly boolean[], readonly boolean[]]
  /** How often the strap was let go in each row. */
  rests: readonly [number, number]
  /** Rows whose loads were told in words. Only the paper page offers that. */
  words: readonly [boolean, boolean]
  /** The beast was asked to walk more slowly. */
  slow: boolean
  /** Which bowl of fire got the log at midnight: left or right. */
  fed: 0 | 1 | null
  /** Whether the second rule had come across when its practice ended. */
  turned: boolean | null
  crossed: boolean
}

export type Action =
  | { do: 'slow' }
  | { do: 'words'; row: Row }
  | { do: 'pass'; lit: boolean }
  | { do: 'rest' }
  | { do: 'feed'; fire: 0 | 1 }
  | { do: 'turn'; clear: boolean }
  | { do: 'cross' }

const START: State = { lit: [[], []], rests: [0, 0], words: [false, false], slow: false, fed: null, turned: null, crossed: false }

/** The row whose sleepers come by now, or null between the rows and after the second. */
export function rowAt({ lit, turned }: State): Row | null {
  if (lit[0].length < ROW) return 0
  return turned !== null && lit[1].length < ROW ? 1 : null
}

const put = <T,>(pair: readonly [T, T], row: Row, value: T): readonly [T, T] => (row === 0 ? [value, pair[1]] : [pair[0], value])

export const rules: Rules<Form, State, Action> = {
  deal: ({ seed, band, family, free }) => {
    const rng = createRng(seed).fork('watch')
    const goes = (row: Row): Load[][] => Array.from({ length: PRACTICE_GOES }, (_, i) => drawLine(rng.fork(`line ${row} ${i}`), row))
    return { family: family === 1 ? 1 : 0, second: free ? 'gap' : 'arch', goes: [goes(0), goes(1)], rows: drawRows(rng.fork('rows'), band) }
  },
  begin: () => START,
  act: (_, s, a) => {
    if (s.crossed) return s
    const row = rowAt(s)
    switch (a.do) {
      case 'slow':
        return s.slow || s.lit[0].length > 0 ? s : { ...s, slow: true }
      case 'words':
        return s.words[a.row] || s.lit[a.row].length > 0 ? s : { ...s, words: put(s.words, a.row, true) }
      case 'pass':
        return row === null ? s : { ...s, lit: put(s.lit, row, [...s.lit[row], a.lit]) }
      case 'rest':
        return row === null ? s : { ...s, rests: put(s.rests, row, s.rests[row] + 1) }
      case 'feed':
        return s.fed === null && s.lit[0].length === ROW && s.lit[1].length === 0 ? { ...s, fed: a.fire } : s
      case 'turn':
        return s.turned === null && s.lit[0].length === ROW ? { ...s, turned: a.clear } : s
      case 'cross':
        return s.lit[1].length === ROW ? { ...s, crossed: true } : s
    }
  },
  over: (_, s) => s.crossed,
  progress: (_, s) => (0.94 * (s.lit[0].length + s.lit[1].length)) / (2 * ROW) + (s.turned === null ? 0 : 0.03) + (s.crossed ? 0.03 : 0),
  read: (form, record) => readState(form, replay(rules, form, record)),
}

/** A lamp wherever both signs come together and nowhere else, read off the form alone. */
export function best({ rows }: Pick<Form, 'rows'>): [boolean[], boolean[]] {
  return [rows[0].map(needsLamp), rows[1].map(needsLamp)]
}
