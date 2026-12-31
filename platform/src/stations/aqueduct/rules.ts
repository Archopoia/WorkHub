import { createRng } from '@/core/rng'
import type { Evidence, Reading, RecordFlag } from '@/science/evidence'
import { leftEarly, round } from '../common'
import type { Deal, Rules, Timed } from '../contract'
import { drawLesson, drawLine, fits, LOAVES, STONES, type Family, type Line, type Shift, type Slip, type Stone } from './stones'
import { SOUP } from './story'
import { tell, type Mistake, type Way } from './telling'

/**
 * The upper aqueduct: three lines of fifteen stones that stand on tiptoe above the beds they belong in.
 *
 * On every line five will not go down, and everybody is told so. Whoever walks along compares what stands
 * above with what lies below and lays a loaf of clay under the stones that do not fit, at most five a line.
 * Every loaf can be moved until the great rope lets the wall down.
 */

export interface Form {
  family: Family
  /** Four sides of the short line; the first is shown, the others are tried. */
  lesson: Stone[][]
  lines: Line[]
}

export interface State {
  passed: readonly (readonly boolean[])[]
  loaf: readonly (readonly boolean[])[]
  /** Highest line that takes loaves. It rises when that line gets its fifth, and never falls. */
  upTo: number
  /** Lines whose feet were read as words. Only the paper page offers that. */
  words: readonly boolean[]
  /** What somebody put into the soup on the platform: an index into `SOUP`. */
  soup: number | null
  closed: boolean
}

export type Action =
  | { do: 'pass'; line: number; stone: number }
  | { do: 'loaf'; line: number; stone: number; on: boolean }
  | { do: 'words'; line: number }
  | { do: 'soup'; gets: number }
  | { do: 'close' }

const PROGRAMME: Record<Deal['band'], readonly Shift[]> = {
  1: ['day', 'day', 'dusk'],
  2: ['day', 'dusk', 'night'],
  3: ['dusk', 'night', 'night'],
}

/** Shifts of a visit. What Buckle did by night is kept for applications; free play never meets it. */
export function programme({ band, free }: Pick<Deal, 'band' | 'free'>): Shift[] {
  return PROGRAMME[band].map((kind) => (free && kind === 'night' ? 'dusk' : kind))
}

const LEVEL: Record<Shift, number> = { day: 1, dusk: 2, night: 3 }
/** Read as words the same three lines are levels of their own, so that nobody mistakes one task for the other. */
const IN_WORDS = 3

export function levelOf(kind: Shift, words = false): number {
  return LEVEL[kind] + (words ? IN_WORDS : 0)
}

/** Loaves lying on a line. */
export function laid(s: State, line: number): number {
  return s.loaf[line]?.filter(Boolean).length ?? 0
}

/** Where the clay belongs, read off the stones alone. */
export function bestLine(line: Line, family: Family): number[] {
  return line.stones.flatMap((stone, i) => (fits(stone, family) ? [] : [i]))
}

/** Lays a loaf into a joint or takes it out again. The same list if that cannot be done: it is there already, or the tray is empty. */
export function clay(under: readonly boolean[], stone: number, on: boolean, tray: number): readonly boolean[] {
  if (under[stone] === undefined || under[stone] === on) return under
  if (on && under.filter(Boolean).length >= tray) return under
  return under.map((v, i) => (i === stone ? on : v))
}

const withRow = <T,>(rows: readonly T[], line: number, row: T): readonly T[] => rows.map((r, i) => (i === line ? row : r))

export const rules: Rules<Form, State, Action> = {
  deal: (deal) => {
    const rng = createRng(deal.seed).fork('aqueduct')
    const family: Family = deal.family === 1 ? 1 : 0
    return { family, lesson: drawLesson(rng.fork('lesson'), family), lines: programme(deal).map((kind, i) => drawLine(rng.fork(i), kind, family)) }
  },
  begin: ({ lines }) => {
    const none = (): boolean[][] => lines.map(({ stones }) => stones.map(() => false))
    return { passed: none(), loaf: none(), upTo: 0, words: lines.map(() => false), soup: null, closed: false }
  },
  act: (form, s, a) => {
    if (s.closed) return s
    switch (a.do) {
      case 'pass': {
        const row = s.passed[a.line]
        return row?.[a.stone] === false ? { ...s, passed: withRow(s.passed, a.line, row.map((v, i) => v || i === a.stone)) } : s
      }
      case 'loaf': {
        const row = s.loaf[a.line]
        if (!row || (a.on && a.line > s.upTo)) return s
        const under = clay(row, a.stone, a.on, LOAVES)
        if (under === row) return s
        const full = under.filter(Boolean).length === LOAVES
        return { ...s, loaf: withRow(s.loaf, a.line, under), upTo: full && a.line === s.upTo ? Math.min(s.upTo + 1, form.lines.length - 1) : s.upTo }
      }
      case 'words':
        return s.words[a.line] === false ? { ...s, words: s.words.map((v, i) => v || i === a.line) } : s
      case 'soup':
        return s.soup === null && SOUP[a.gets] ? { ...s, soup: a.gets } : s
      case 'close':
        return form.lines.every((_, i) => laid(s, i) === LOAVES) ? { ...s, closed: true } : s
    }
  },
  over: (_, s) => s.closed,
  progress: ({ lines }, s) => (s.closed ? 1 : (0.95 * s.passed.flat().filter(Boolean).length) / (lines.length * STONES)),
  read: (form, record) => readRecord(form, record),
}

/** Seconds that feet and hands need by themselves: three metres past a stone, a loaf taken up and laid down. */
const HANDS = { pass: 1, loaf: 2.2 }
/** Seconds of looking below which nobody can have compared a line. With walking and laying that makes 45 out in the open. */
const LOOKING = 19

/** How one line was gone along. */
interface Track {
  seconds: number
  /** What is left of them when walking and laying are taken off. */
  looking: number
  /** Loaves taken out again. */
  moved: number
  /** Loaves laid or taken out at a stone that had been left behind. */
  back: number
  /** How the loaf came to lie under a stone, or that it was taken away from there. */
  ways: Map<number, Way>
}

/** Plays a record again and notes on the way what the last state does not tell. */
function follow(form: Form, record: readonly Timed<Action>[]): { end: State; tracks: Track[] } {
  const tracks = form.lines.map((): Track => ({ seconds: 0, looking: 0, moved: 0, back: 0, ways: new Map() }))
  let s = rules.begin(form)
  let before = record[0]?.t ?? 0
  /** Where the loaf in the hand was taken from. */
  let from: string | null = null
  for (const { t, a } of record) {
    const now = s
    s = rules.act(form, now, a, t)
    const gap = t - before
    before = t
    if (s === now || (a.do !== 'pass' && a.do !== 'loaf')) continue
    const track = tracks[a.line] as Track
    track.seconds += gap
    track.looking += Math.max(0, gap - HANDS[a.do])
    if (a.do === 'pass') continue
    const passed = now.passed[a.line] ?? []
    const back = passed.slice(a.stone + 1).some(Boolean)
    const here = `${a.line}:${a.stone}`
    if (back) track.back++
    if (!a.on) track.moved++
    const last = laid(s, a.line) === LOAVES && passed.every(Boolean)
    track.ways.set(a.stone, !a.on ? 'taken' : from !== null && from !== here ? 'moved' : last ? 'last' : back ? 'back' : 'straight')
    from = a.on ? null : here
  }
  return { end: s, tracks }
}

const FAST: RecordFlag = {
  id: 'too-fast',
  text: { en: 'At least one line was done in less time than it takes to look along it. It is not counted.', fr: 'Au moins une ligne a été faite en moins de temps qu’il n’en faut pour la parcourir du regard. Elle n’est pas comptée.' },
}
const NEIGHBOURS: RecordFlag = {
  id: 'unusual-pattern',
  text: { en: 'On at least one line all the clay lay in joints side by side. It is not counted.', fr: 'Sur au moins une ligne, toute l’argile était dans des joints voisins. Elle n’est pas comptée.' },
}
const IDLE: RecordFlag = {
  id: 'idle',
  text: { en: 'No loaf of clay was laid, so there is nothing to count.', fr: 'Aucun pain d’argile n’a été posé : il n’y a rien à compter.' },
}
const LEFT = leftEarly('The visit ended before the wall came down. Lines without their five loaves are not counted.', 'La visite s’est arrêtée avant que le mur descende. Les lignes sans leurs cinq pains d’argile ne sont pas comptées.')

/** Sorts of mistake, for the record. */
const SORTS: Record<string, readonly Slip[]> = { gone: ['gone'], other: ['other'], changed: ['swap', 'twice'] }

function readRecord(form: Form, record: readonly Timed<Action>[]): Reading {
  const { end, tracks } = follow(form, record)
  const evidence: Evidence[] = []
  const measures: Record<string, number> = {}
  const flags = new Set<RecordFlag>()
  const told: Mistake[] = []
  form.lines.forEach(({ kind, stones }, i) => {
    const track = tracks[i]
    const under = stones.flatMap((_, j) => (end.loaf[i]?.[j] ? [j] : []))
    if (!track || under.length < LOAVES) return
    measures[`line${i + 1}.seconds`] = round(track.seconds)
    measures[`line${i + 1}.moved`] = track.moved
    measures[`line${i + 1}.back`] = track.back
    const fast = track.looking < LOOKING
    const neighbours = (under.at(-1) ?? 0) - (under[0] ?? 0) === LOAVES - 1
    if (fast) flags.add(FAST)
    if (neighbours) flags.add(NEIGHBOURS)
    if (fast || neighbours) return
    const wrong = stones.flatMap((stone, j): Mistake[] => (stone.slip === null ? [] : [{ stone, clay: under.includes(j), way: track.ways.get(j) ?? null, passed: end.passed[i]?.[j] ?? false }]))
    evidence.push({ observable: 'aqueduct.joints', episode: i, level: levelOf(kind, end.words[i]), hits: wrong.filter((m) => m.clay).length, of: wrong.length, ...(kind === 'night' ? { kept: true } : {}) })
    told.push(...wrong)
  })
  for (const [sort, slips] of Object.entries(SORTS)) {
    for (const near of [false, true]) {
      const all = told.filter(({ stone }) => stone.near === near && stone.slip !== null && slips.includes(stone.slip))
      if (all.length > 0) measures[`${sort}.${near ? 'near' : 'plain'}`] = round(all.filter((m) => m.clay).length / all.length)
    }
  }
  if (!record.some(({ a }) => a.do === 'loaf')) flags.add(IDLE)
  else if (!end.closed) flags.add(LEFT)
  return { evidence, facts: tell(form.family, told, end.closed), flags: [...flags], commitments: [], measures }
}
