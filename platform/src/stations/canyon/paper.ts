import { trBoth, type Text } from '@/i18n/text'
import { chartOf, FOOT, shortest, towards, turn, type Exit, type Slit } from './rock'
import { legNow, walkNow, type Course, type Run, type State } from './run'
import { AHEAD, BEFORE, BEHIND, DRESSED, HALL, HOW, LANDED, type Piece } from './story'

/** The chase in words: which way out lies where for somebody on the floor, and what is told once they have been through it. */

export const capital = (x: Text): Text => ({ en: x.en.charAt(0).toUpperCase() + x.en.slice(1), fr: x.fr.charAt(0).toUpperCase() + x.fr.slice(1) })
export const joined = (list: readonly Text[]): Text => ({ en: list.map((x) => x.en).join(' '), fr: list.map((x) => x.fr).join(' ') })

/** A way out as it lies before somebody: in steps of 30 degrees, 0 straight on, less to the left, 180 behind them. */
export interface Before extends Exit {
  side: number
}

/** The slit somebody came by last, in this leg or the one before. None: they are still where it all began. */
const cameBy = ({ walks }: State): number | null => walks.flatMap((w) => w.passes).at(-1)?.slit ?? null

/** Where somebody looks: towards the kite if they have just been up, otherwise the way they came out of the slit. */
export function facing(run: Run, s: State): number {
  if (s.up) return towards(s.at, legNow(run, s).to)
  const back = chartOf(run.slits).exits[s.at]?.find(({ slit }) => slit === cameBy(s)) as Exit
  return (back.mouth + 180) % 360
}

/** The ways out of where somebody stands, from left to right, the one behind them last. */
export function waysOut(run: Run, s: State): Before[] {
  const front = facing(run, s)
  const side = (mouth: number): number => {
    const steps = Math.round(turn(front, mouth) / 30)
    return steps === -6 ? 180 : steps * 30
  }
  return (chartOf(run.slits).exits[s.at] as readonly Exit[]).map((e) => ({ ...e, side: side(e.mouth) })).sort((a, b) => a.side - b.side)
}

/** How a slit is walked from here: along the ground, up or down a stair, down over a ledge, or to the foot of one. */
export type Step = 'level' | 'up' | 'down' | 'drop' | 'foot'
export function stepOf({ ends, way }: Slit, to: number): Step {
  if (to >= FOOT) return 'foot'
  if (way === 'ledge') return 'drop'
  return way === 'level' ? 'level' : to === ends[0] ? 'up' : 'down'
}

const nth = (list: readonly Text[], n: number): Text => list[n % list.length] as Text

/** What is told of a way through a slit: how it was, what the river did, and what stands behind it. `wet` is where the river lay before. */
export function passed(run: Run, before: State, after: State, wet: Course): Text {
  const { to: goal } = legNow(run, before)
  const last = walkNow(after).passes.at(-1) as { slit: number; to: number }
  const slit = run.slits[last.slit] as Slit
  const step = stepOf(slit, last.to)
  const count = after.walks.reduce((n, w) => n + w.passes.length, 0)
  const turned = before.at >= FOOT || (step !== 'foot' && cameBy(before) === last.slit)
  const kind = turned ? 'back' : step === 'level' ? 'bend' : step

  const how = kind !== 'bend' ? HOW[kind] : slit.bend === null ? HOW.straight : nth(HOW.bend, count)
  const river = (): Text => {
    if (walkNow(before).ahead === null) return kind === 'bend' || kind === 'back' ? nth(BEHIND[kind], count) : BEHIND[kind]
    const [next] = shortest(chartOf(run.slits), before.at, goal)
    return next?.slit === last.slit ? BEFORE.followed : BEFORE.left
  }
  const hall = last.to === goal ? HALL.kite : wet.halls.has(last.to) ? HALL.wet : HALL.dry
  const overtaken = walkNow(before).ahead === null && walkNow(after).ahead !== null
  return joined([how, river(), ...(last.to < FOOT ? [hall] : []), ...(overtaken ? [wet.led ? AHEAD.again : AHEAD.first] : [])])
}

/** What becomes of a piece that has come off, counted from the first after the nightshirt, 0. */
export function landing(washing: readonly Piece[], piece: number): Text {
  const dressed = DRESSED[piece]
  return dressed ? trBoth(dressed, { Piece: capital((washing[piece + 1] as Piece).name) }) : (LANDED[piece - DRESSED.length] as Text)
}

/** The way the river takes from here when it runs in front. */
export function inFront(run: Run, s: State): Exit | null {
  return walkNow(s).ahead === null ? null : (shortest(chartOf(run.slits), s.at, legNow(run, s).to)[0] ?? null)
}
