import type { Rng } from '@/core/rng'
import { logistic } from '@/science/gaussian'
import type { Presence } from '@/science/people'
import { round } from '../common'
import type { Policy, Timed } from '../contract'
import type { Action, Form } from './rules'
import { LOAVES, type Family, type Line, type Stone } from './stones'
import { SOUP } from './story'

/**
 * How clearly a stone that will not go down stands out from the others, in units of somebody's own uncertainty (d′).
 * The middle and its spread are those of published inspection work; a bare brick stands out more, a look-alike less.
 */
const CLEAR = { usual: 1.9, skill: 0.36, gone: 1.3, plain: 0.55, near: -0.45, least: 0.15 }
/** Seconds of looking at one stone: four or five feet in their places, or four doors and whoever sleeps in whatever order. */
const LOOK: Record<Family, number> = { 0: 4.2, 1: 5.2 }
/** Seconds for three metres of wall, for a loaf taken up and laid down, and from one line up to the next. */
const WALK = 0.9
const LAY = 2.6
const CLIMB = 12
/** The weaker second look at a stone, as a share of the first. */
const AGAIN = 0.55

/** How clearly somebody sees today, in the same units. */
export function eyeOf(who: Presence): number {
  return CLEAR.usual + CLEAR.skill * who.on('precision')
}

/** How far a stone stands out for them from one that goes down. The lines and the practice ask for the same eye. */
export function standsOut(stone: Stone, eye: number): number {
  if (stone.slip === null) return 0
  return Math.max(CLEAR.least, eye + (stone.slip === 'gone' ? CLEAR.gone : stone.near ? CLEAR.near : CLEAR.plain))
}

/** What somebody brings along the wall today. */
interface Mood {
  /** How clearly they see. */
  eye: number
  /** How sure they want to be before they lay a loaf. */
  strict: number
  pace: number
  /** How readily they go back. */
  patient: number
}

/** Goes along one line: lays clay where it looks wrong, thinks better of it, and comes back for whatever is left on the tray. */
function walk({ stones }: Line, family: Family, { eye, strict, pace, patient }: Mood, rng: Rng, act: (a: { do: 'pass'; stone: number } | { do: 'loaf'; stone: number; on: boolean }, seconds: number) => void): void {
  const bar = Math.max(0.3, eye) / 2 + strict
  const clear = stones.map((stone) => standsOut(stone, eye))
  const seen = clear.map((d) => rng.normal(d, 1))
  const look = (share: number): number => LOOK[family] * share * pace * Math.exp(rng.normal(0, 0.3))
  const under: number[] = []
  const weakest = (): number => under.reduce((a, b) => ((seen[a] ?? 0) < (seen[b] ?? 0) ? a : b))
  const lay = (stone: number, seconds: number): void => {
    under.push(stone)
    act({ do: 'loaf', stone, on: true }, seconds)
  }
  stones.forEach((_, i) => {
    const now = seen[i] ?? 0
    // What lies near the bar is looked at longer.
    let spent = look(1 + 0.4 * Math.exp(-Math.abs(now - bar)))
    if (now > bar && under.length === LOAVES && now > (seen[weakest()] ?? 0) && rng.chance(logistic(1.2 + 0.6 * patient))) {
      const from = weakest()
      const way = (i - from) * WALK
      under.splice(under.indexOf(from), 1)
      act({ do: 'loaf', stone: from, on: false }, spent + way + LAY)
      spent = way
    }
    if (now > bar && under.length < LOAVES) {
      lay(i, spent + LAY)
      spent = 0
    }
    act({ do: 'pass', stone: i }, spent + WALK)
  })
  if (under.length === LOAVES) return
  const rest = stones.flatMap((_, i) => (under.includes(i) ? [] : [i]))
  const careful = rng.chance(logistic(1.6 + 0.8 * patient))
  const twice = seen.map((x, i) => (careful ? (x + (clear[i] ?? 0) + rng.normal((x - (clear[i] ?? 0)) / 2, Math.sqrt(0.75))) / 2 : x))
  const chosen = rest.sort((a, b) => (twice[b] ?? 0) - (twice[a] ?? 0)).slice(0, LOAVES - under.length).sort((a, b) => b - a)
  let spent = stones.length * WALK + (careful ? rest.reduce((sum) => sum + look(AGAIN), 0) : 0)
  for (const stone of chosen) {
    lay(stone, spent + LAY)
    spent = 0
  }
}

/** Plays a visit as somebody of known skill would: sees more or less clearly, overlooks, doubts and corrects. */
export const policy: Policy<Form, Action> = (form, who, rng) => {
  const record: Timed<Action>[] = []
  let t = 0
  const act = (a: Action, seconds: number): void => {
    t += seconds
    record.push({ t: round(t), a })
  }
  const mood: Mood = { eye: eyeOf(who), strict: rng.normal(0.15, 0.35), pace: Math.exp(rng.normal(0, 0.22)), patient: rng.normal() }
  form.lines.forEach((line, i) => {
    if (i > 0) t += CLIMB
    walk(line, form.family, mood, rng, (a, seconds) => act({ ...a, line: i }, seconds))
  })
  if (rng.chance(0.8)) act({ do: 'soup', gets: rng.int(0, SOUP.length - 1) }, CLIMB)
  act({ do: 'close' }, 9)
  return record
}
