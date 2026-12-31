import type { Rng } from '@/core/rng'
import { logistic } from '@/science/gaussian'
import { headStart, round } from '../common'
import type { Policy, Timed } from '../contract'
import { HOME, type Ford, type Form } from './dealing'
import { aim, alike, CAMPS, common, gain, THINGS, walks, type Camp, type Halt, type Thing, type Wants, type Wishes } from './elders'
import { BETWEEN, OPENING, OWN, takes } from './layout'
import { ARRANGEMENTS, fits, fitting, isChoice, ROWS, sure, type Shown } from './listening'
import { MEETING, rules, seated, type Action, type FordLog, type State } from './rules'

/** What somebody brings to one ford. */
interface Bearing {
  /** Lets the elders show what matters to them. */
  asks: number
  /** Notices what nobody mentions: who walks where, how tightly somebody holds on. */
  feels: number
  /** Reckons with what is known, no more and no less. */
  weighs: number
  /** Looks for what both can have, beyond meeting halfway. */
  deals: number
}

/** Carries an action out after some thinking; false if it changed nothing. */
type Act = (action: Action, thinking: number) => boolean

/** Seconds of thinking before a cup, before hauling something new together, before a meeting and the last cup. */
const THINKING = { ask: 2, plan: 10, change: 6, haul: 0.6, meet: 2, last: 2 }

/** Plays three fords as somebody of known skill would: overlooks a walker, asks too little, forgets how tightly somebody held on, reckons loosely, halves. */
export const policy: Policy<Form, Action> = (form, who, rng) => {
  const record: Timed<Action>[] = []
  let s = rules.begin(form)
  let t = OPENING
  let where = OWN
  const act: Act = (a, thinking) => {
    const { seconds, to } = takes(s, a, where)
    const at = round(t + thinking * Math.exp(rng.normal(0, 0.4)) + seconds * Math.exp(-0.06 * who.hands))
    const next = rules.act(form, s, a, at)
    if (next === s) return false
    record.push({ t: at, a })
    s = next
    t = at
    where = to
    return true
  }
  form.fords.forEach((ford, i) => {
    const head = headStart(who, i)
    mediate(ford, { asks: who.on('briefing', 'behaviour'), feels: who.on('empathy') + head, weighs: who.on('judgement') + head, deals: who.on('negotiation') + head }, rng, () => s, act)
    act({ do: 'last' }, THINKING.last)
    t += BETWEEN
    where = OWN
  })
  return record
}

function mediate(ford: Ford, who: Bearing, rng: Rng, state: () => State, act: Act): void {
  const log = (): FordLog => state().logs[state().at] as FordLog
  const sees = CAMPS.map(() => rng.chance(logistic(1.6 + 0.9 * who.feels)))
  const wish = (): Wishes => ford.wish.map((row, camp) => row.map((w) => (typeof w === 'number' || sees[camp] ? w : (HOME[camp] as Halt))))
  const tight = rng.chance(logistic(1 + who.feels))
  const looseness = Math.max(0.15, 1.1 - 0.4 * who.weighs)

  const stakes = (camp: Camp): number[] => {
    const heeds = rng.chance(logistic(who.weighs))
    return believed(wish(), camp, log().shown[camp] ?? [], tight, heeds)
  }
  const wants = (): Wants => ({ wish: wish(), stake: CAMPS.map(stakes) })
  const loosely = (w: Wants): Wants => ({ ...w, stake: w.stake.map((row) => row.map((stake) => Math.max(0.2, stake + rng.normal(0, looseness)))) })
  const tried = (halts: readonly Halt[]): boolean => log().meetings.some((m) => alike(m.halts, halts))

  /** A cup at a thing of which it is not clear yet whether it matters more than the one they stand at. */
  const ask = (camp: Camp): boolean => {
    const from = state().stands[camp] as Thing
    const rows = fitting(ford.wish, camp, (log().shown[camp] ?? []).filter(isChoice))
    const open = THINGS.filter((thing) => thing !== from && !sure(rows, from, thing))
    return log().cups > MEETING && open.length > 0 && act({ do: 'cup', camp, thing: rng.pick(open) }, THINKING.ask)
  }
  const haul = (halts: readonly Halt[], thinking: number): void => {
    let first = thinking
    for (const thing of THINGS) if (act({ do: 'set', thing, halt: halts[thing] as Halt }, first)) first = THINKING.haul
  }
  /** Something has to move, or there is nothing new to drink over. */
  const nudge = (): void => {
    const thing = rng.pick(THINGS)
    const halt = state().halts[thing] as Halt
    act({ do: 'set', thing, halt: (halt === 4 ? 3 : halt + 1) as Halt }, THINKING.haul)
  }

  if (rng.chance(0.15)) act({ do: 'meet' }, THINKING.meet)
  const cups = CAMPS.map(() => Math.min(3, Math.round(2.1 + 0.75 * who.asks + rng.normal(0, 0.8))))
  for (const camp of rng.shuffle([...CAMPS])) for (let i = 0; i < (cups[camp] as number) && ask(camp); i++);

  // What somebody makes of all they have seen: a deal that takes everything into account, one thing for either side, or half of everything.
  const grasp = 0.65 * who.deals + 0.45 * who.weighs + 0.45 * who.feels + rng.normal(0, 0.7)
  haul(grasp > 0.4 ? best(loosely(wants()), tried) : grasp > -0.7 ? each(wish(), CAMPS.map((camp) => top(stakes(camp)))) : simple(wish(), state().stands, rng), THINKING.plan)
  if (alike(state().halts, ford.start)) nudge()

  // And once an elder has left the carpet: look for another deal, or give way to whoever pulls.
  const yields = 1.4 * who.deals + 0.2 * who.weighs + rng.normal(0, 0.6) < 0.3
  let turn = 0
  while (log().cups >= MEETING) {
    while (tried(state().halts)) nudge()
    act({ do: 'meet' }, THINKING.meet)
    const pulling = CAMPS.filter((camp) => !seated(state())[camp])
    if (pulling.length === 0 || log().cups < MEETING) break
    // Somebody who pulls a thing towards another one shows where it belongs.
    for (const { camp, from } of walks(ford.wish)) if (pulling.includes(camp) && state().stands[camp] === from) sees[camp] ||= rng.chance(logistic(0.4 + 0.9 * who.feels))
    if (rng.chance(logistic(-0.4 + 0.6 * who.asks))) ask(rng.pick(pulling))
    if (!yields) haul(best(loosely(wants()), tried), THINKING.change)
    else {
      const camp = pulling[turn++ % pulling.length] as Camp
      const thing = state().stands[camp] as Thing
      act({ do: 'set', thing, halt: towards(state().halts[thing] as Halt, aim(ford.wish, camp, thing, state().halts), rng.pick([1, 2, 4])) }, THINKING.change)
    }
  }
}

/** What somebody takes the stakes of a camp to be: the middle of all that fits what they noticed. */
function believed(wish: Wishes, camp: Camp, shown: readonly Shown[], tight: boolean, heeds: boolean): number[] {
  const agrees = (row: readonly number[], x: Shown): boolean => fits(wish, camp, row, x) || (isChoice(x) && !tight && fits(wish, camp, row, { ...x, twice: !x.twice }))
  const among = (list: readonly Shown[]): (readonly number[])[] => ROWS.filter((row) => list.every((x) => agrees(row, x)))
  const choices = shown.filter(isChoice)
  const all = heeds ? among(shown) : []
  // Whoever has overlooked a walker cannot make sense of every pull, and goes by the cups alone.
  const rows = all.length > 0 ? all : among(choices)
  return THINGS.map((t) => rows.reduce((sum, row) => sum + (row[t] as number), 0) / rows.length)
}

const top = (stakes: readonly number[]): Thing => stakes.indexOf(Math.max(...stakes)) as Thing

const towards = (halt: Halt, goal: Halt, steps: number): Halt => (halt + Math.sign(goal - halt) * Math.min(steps, Math.abs(goal - halt))) as Halt

/** What both want beside the same thing goes wherever that stands. */
const tied = (wish: Wishes, halts: readonly Halt[]): Halt[] => halts.map((halt, t) => (common(wish, t as Thing) ? aim(wish, 0, t as Thing, halts) : halt))

const halves = (wish: Wishes): Halt[] => tied(wish, THINGS.map(() => 2))

/** One thing for either camp where it wants it, and the rest halfway; all of it halfway if that is the same thing. */
function each(wish: Wishes, things: readonly Thing[]): Halt[] {
  const halts = halves(wish)
  return things[0] === things[1] ? halts : tied(wish, halts.map((halt, t) => (things.includes(t as Thing) ? aim(wish, things.indexOf(t as Thing) as Camp, t as Thing, halts) : halt)))
}

/** Ways to settle it without asking what anything is worth to anybody. */
function simple(wish: Wishes, stands: readonly Thing[], rng: Rng): Halt[] {
  const kind = rng.next()
  if (kind < 0.5) return halves(wish)
  if (kind < 0.75) return each(wish, stands)
  const left = rng.shuffle([...THINGS]).slice(0, 2)
  return tied(wish, THINGS.map((t) => HOME[left.includes(t) ? 0 : 1]))
}

/** The arrangement that brings both the most, multiplied, going by what somebody believes, and leaving out what has been tried. */
function best(w: Wants, tried: (halts: readonly Halt[]) => boolean): readonly Halt[] {
  let found: readonly Halt[] = halves(w.wish)
  let most = 0
  for (const halts of ARRANGEMENTS) {
    const both = gain(w, 0, halts) * gain(w, 1, halts)
    if (both > most && !tried(halts)) {
      found = halts
      most = both
    }
  }
  return found
}
