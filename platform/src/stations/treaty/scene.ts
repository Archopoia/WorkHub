import { trBoth, type Text } from '@/i18n/text'
import type { Form, Ford } from './dealing'
import { alike, CAMPS, walks, type Camp, type Halt, type Thing } from './elders'
import { compare, isChoice, type Leaving } from './listening'
import { seated, type Action, type State } from './rules'
import { CHILDREN, GOODS, LOADS, PAIRS, SEEN, SOMEBODY, TOYS, type Named, type Pair } from './story'

/** What the landscape and the page without a world share: who stands where and how, and what one sees after everything one does. */

/** Who and what stands at one ford, or by the road. */
export interface Cast {
  ford: Ford
  /** The two elders by camp, or the two children. */
  names: readonly [Text, Text]
  goods: readonly Named[]
  /** By the road a small sister runs where walkers go at the fords. */
  sister: boolean
}

export const byTheRoad = (form: Form): Cast => ({ ford: form.lesson, names: CHILDREN, goods: TOYS, sister: true })
export const atFord = (form: Form, at: number): Cast => ({ ford: form.fords[at] as Ford, names: (PAIRS[at] as Pair).names, goods: GOODS, sister: false })

/** The two cups that begin the practice, Spout's for Cork and the visitor's for Comb. Either shows that a child had a hand on what matters less to it. */
export function firstCups({ hold }: Ford): readonly [Action, Action] {
  const elsewhere = (camp: Camp): Thing => (hold[camp] === 0 ? 1 : 0)
  return [{ do: 'cup', camp: 0, thing: elsewhere(0) }, { do: 'cup', camp: 1, thing: elsewhere(1) }]
}

const goods = ({ goods: all }: Cast, thing: Thing): Named => all[thing] as Named
const name = ({ names }: Cast, camp: Camp): Text => names[camp] as Text

/** Sentences one after the other. */
export const spoken = (parts: readonly Text[]): Text => ({ en: parts.map((x) => x.en).join(' '), fr: parts.map((x) => x.fr).join(' ') })

/**
 * How an elder stands: on the carpet, pulling at what costs them most, with both arms round what matters at
 * least twice as much as what they compared it with, with one hand on what matters more, or only beside a thing
 * that says nothing about them, because they came down with a hand on it or have stopped pulling at it.
 */
export type Pose = 'sits' | 'pulls' | 'arms' | 'hand' | 'waits'

export function poseOf(s: State, camp: Camp): Pose {
  if (seated(s)[camp]) return 'sits'
  const last = s.logs[s.at]?.shown[camp]?.findLast((x) => (isChoice(x) ? x.dear : x.hurts) === s.stands[camp])
  if (!last) return 'waits'
  if (isChoice(last)) return last.twice ? 'arms' : 'hand'
  return alike(last.halts, s.halts) ? 'pulls' : 'waits'
}

/** Where a camp pulls a thing: to its own side, or towards the thing it belongs beside. */
export function pulledTo(c: Cast, camp: Camp, thing: Thing): Text {
  const wish = c.ford.wish[camp]?.[thing]
  return typeof wish === 'object' ? trBoth(SEEN.beside, { the: goods(c, wish.by).the }) : (SEEN.to[camp] as Text)
}

/** Both elders come down and pull at everything they want at their own end, until each is left with a hand on something. */
export function pulling(c: Cast): Text {
  const each = CAMPS.map((camp, i) => {
    const walk = walks(c.ford.wish).find((w) => w.camp === camp)
    const at = { who: name(c, camp), side: SEEN.sides[camp] as Text }
    return walk ? trBoth(SEEN.leaves[i] as Text, { ...at, the: goods(c, walk.from).the, that: goods(c, walk.to).the }) : trBoth(SEEN.pulls[i] as Text, at)
  })
  const [x, y] = c.ford.hold as [Thing, Thing]
  const hands = x === y ? SEEN.sameHand : SEEN.hands
  return spoken([...each, SEEN.still, trBoth(hands, { a: name(c, 0), b: name(c, 1), x: goods(c, x).the, y: goods(c, y).the })])
}

/** What a cup at a thing brings about. Empty if nobody can come for it. */
export function answered(c: Cast, before: State, after: State, camp: Camp, thing: Thing): Text | null {
  const from = before.stands[camp] as Thing
  if (from === thing || (before.logs[before.at]?.cups ?? 0) < 1) return null
  const now = after.stands[camp] as Thing
  const who = name(c, camp)
  if (before.logs[before.at]?.shown === after.logs[after.at]?.shown) return trBoth(now === from ? SEEN.shrugs : SEEN.crosses, { who, the: goods(c, now).the, at: goods(c, now).at })
  const { twice } = compare(c.ford.stake[camp] as readonly number[], from, thing)
  const grip = trBoth(twice ? SEEN.arms : SEEN.hand, { the: goods(c, now).the, of: goods(c, now).of })
  const answer = trBoth(now === thing ? SEEN.stays : SEEN.returns, { who, the: goods(c, thing).the, at: goods(c, thing).at, from: goods(c, from).the, grip })
  // Whoever could live with how things stand still can.
  return seated(after)[camp] ? spoken([answer, trBoth(SEEN.sitsAgain, { who })]) : answer
}

/** Both on the carpet, and what each makes of how things stand. */
export function met(c: Cast, after: State): Text {
  const names = { a: name(c, 0), b: name(c, 1) }
  const sit = seated(after)
  const goes = (camp: Camp): { the: Text; to: Text } => {
    const thing = after.stands[camp] as Thing
    return { the: goods(c, thing).the, to: pulledTo(c, camp, thing) }
  }
  const [left, right] = [goes(0), goes(1)]
  const what = sit.every(Boolean)
    ? SEEN.bothSit
    : sit[0]
      ? trBoth(SEEN.oneSits, { ...names, ...right })
      : sit[1]
        ? trBoth(SEEN.oneSits, { a: names.b, b: names.a, ...left })
        : trBoth(after.stands[0] !== after.stands[1] ? SEEN.twoPull : left.to.en === right.to.en ? SEEN.samePullSameWay : SEEN.samePull, { ...names, ...left, that: right.the, too: right.to })
  return spoken([trBoth(SEEN.meets, names), what])
}

/** A thing in another hollow, who gets up because of it or may sit down again, and whether somebody can stop walking. */
export function hauled(c: Cast, before: State, after: State, thing: Thing): Text {
  const [was, is] = [seated(before), seated(after)]
  const up = CAMPS.filter((camp) => was[camp] && !is[camp])
  const down = CAMPS.filter((camp) => is[camp] && !was[camp])
  const some = (list: readonly Camp[], one: Text, both: Text): Text[] => (list[0] === undefined ? [] : [list.length > 1 ? both : trBoth(one, { who: name(c, list[0]) })])
  const walk = strolled(c, after.halts)
  return spoken([
    trBoth(SEEN.hauls, { the: goods(c, thing).the, n: hollowOf(after.halts[thing] as Halt) }),
    ...some(up, SEEN.rises, SEEN.bothRise),
    ...some(down, SEEN.sitsAgain, SEEN.bothSitAgain),
    ...(walk?.rests && !strolled(c, before.halts)?.rests ? [walk.text] : []),
  ])
}

/** The number of a hollow, for somebody who cannot see it: 1 at the potters' end, 5 at the weavers'. */
export const hollowOf = (halt: Halt): number => halt + 1

/** Whoever goes to and fro between two neighbours all day, or rests because they stand in line. Both camps mean the same two if both send somebody. */
export function strolled(c: Cast, halts: readonly Halt[]): { from: Thing; to: Thing; rests: boolean; text: Text } | null {
  const [walk, other] = walks(c.ford.wish)
  if (!walk) return null
  const { from, to } = walk
  const rests = halts[from] === halts[to]
  const line = c.sister ? (rests ? SEEN.sits : SEEN.runs) : other ? (rests ? SEEN.bothRest : SEEN.bothWalk) : rests ? SEEN.rests : SEEN.walks
  const [a, b] = [goods(c, from), goods(c, to)]
  return { from, to, rests, text: trBoth(line, { who: SOMEBODY[walk.camp], from: a.the, of: a.of, to: b.the, at: b.at, ofTo: b.of, load: LOADS[Math.min(from, to)] as Text }) }
}

/** What an elder left the carpet over, if it was over things standing like this. */
export const left = (s: State, camp: Camp, halts: readonly Halt[]): Leaving | undefined => s.logs[s.at]?.shown[camp]?.find((x): x is Leaving => !isChoice(x) && alike(x.halts, halts))
