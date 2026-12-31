import type { Rng } from '@/core/rng'
import { logistic } from '@/science/gaussian'
import type { Presence } from '@/science/people'
import { does, headStart } from '../common'
import type { Policy, Timed } from '../contract'
import { agreed } from './observables'
import { blankPlan, gap, isolated, NOTCHES, reached, rules, settings, shut, steered, STEER_STROKES, STEPS, still, TRY_STROKES, type Action, type Form, type Plan, type State, type Stroke, type Terrace } from './rules'

/** What somebody believes after a few strokes: the best they can say about each pipe and each pool. */
function conclude(t: Terrace, siphons: boolean, tries: readonly Stroke[], cause: number, systems: number, rng: Rng): Plan {
  const plan = blankPlan(t)
  const careful = logistic(1.5 * cause + 2.9)
  const wise = logistic(1.6 * systems - 0.2)
  const quiet = tries.find((r) => r.gates.every((u) => u === 0))
  // What the water does alone, as far as this person noticed, in steps per stroke.
  const alone = shut(t.pools)
  if (quiet && rng.chance(0.4 + 0.6 * wise)) {
    const falling: number[] = []
    const rising: number[] = []
    quiet.after.forEach((v, o) => {
      const d = v - (quiet.before[o] as number)
      alone[o] = d
      if (d < 0) falling.push(o)
      if (d > 0) rising.push(o)
    })
    if (siphons) {
      // What one pool loses another gains: they run into one another, if one thinks of comparing.
      if (falling.length > 0 && rising.length > 0 && rng.chance(0.3 + 0.65 * wise)) plan.joins.push({ from: rng.pick(falling), to: rng.pick(rising) })
    } else {
      if (rising.length > 0) plan.wells = rng.pick(rising)
      if (falling.length > 0) plan.seeps = rng.pick(falling)
    }
  }
  for (let j = 0; j < t.gates; j++) {
    const clean = tries.find((r) => isolated(r.gates) === j && r.after.every((v, o) => v >= (r.before[o] as number) - 1))
    const touched = clean ?? tries.find((r) => (r.gates[j] as number) > 0)
    if (!touched) continue
    for (let o = 0; o < t.pools; o++) {
      const rose = (touched.after[o] as number) - (touched.before[o] as number)
      // Without a clean test other gates are in the picture too, and it takes thought to subtract them.
      const muddled = !clean && !rng.chance(0.25 + 0.5 * logistic(cause))
      const seen = muddled ? rng.chance(0.45) : rose - (alone[o] as number) > 0 || (touched.before[o] as number) + (touched.gates[j] as number) > STEPS + 1
      const slip = !rng.chance(careful) && rng.chance(0.5)
      ;(plan.pipe[o] as boolean[])[j] = slip ? rng.chance(0.4) : seen
    }
  }
  return plan
}

/** Plays the garden as somebody of known skill would: tests more or less cleanly, forgets, overlooks, corrects. */
export const policy: Policy<Form, Action> = (form, who: Presence, rng) => {
  const record: Timed<Action>[] = []
  let s: State = rules.begin(form)
  let t = 4
  const pause = (mean: number): number => mean * Math.exp(rng.normal(0, 0.35)) * Math.exp(-0.12 * who.hands)
  const act = (a: Action, seconds: number): void => {
    t += pause(seconds)
    record.push({ t: Math.round(t * 100) / 100, a })
    s = rules.act(form, s, a, t)
  }
  form.terraces.forEach((terrace, i) => {
    if (i > 0) act({ do: 'climb' }, 9)
    const cause = who.on('cause') + headStart(who, i)
    const systems = who.on('systems') + headStart(who, i)
    const { gates } = terrace
    const tidy = logistic(1.2 * cause + 2.2)
    const waits = logistic(1.1 * systems + 0.4 * cause + 0.4)
    const queue: number[][] = []
    for (const j of rng.shuffle(shut(gates).map((_, k) => k))) {
      const u = shut(gates)
      if (rng.chance(tidy)) u[j] = rng.chance(0.75) ? NOTCHES : 1
      else for (let k = 0; k < gates; k++) u[k] = rng.int(0, NOTCHES)
      queue.push(u)
    }
    if (rng.chance(waits)) queue.splice(rng.chance(0.6) ? 0 : queue.length, 0, shut(gates))
    const more = Math.max(0, Math.round(rng.normal(1 + 0.6 * cause, 1.3)))
    for (let k = 0; k < more; k++) queue.push(rng.pick(settings(gates)))
    for (const u of queue.slice(0, TRY_STROKES)) act({ do: 'stroke', gates: u }, 7 + 3 * u.filter((v) => v > 0).length)
    const plan = conclude(terrace, form.siphons, s.logs[s.at]?.tries ?? [], cause, systems, rng)
    if (plan.seeps !== null) act({ do: 'mark', what: 'seeps', pool: plan.seeps }, 7)
    if (plan.wells !== null) act({ do: 'mark', what: 'wells', pool: plan.wells }, 7)
    for (const j of plan.joins) act({ do: 'join', ...j, on: true }, 7)
    for (let gate = 0; gate < gates; gate++) plan.pipe.forEach((row, pool) => row[gate] && act({ do: 'pipe', pool, gate, on: true }, 6))
    for (let gate = 0; gate < gates; gate++) if (does(who, agreed, rng)) act({ do: 'latch', gate, on: true }, 4)
    act({ do: 'dig' }, 6)
    steer(terrace, systems, rng, () => s, act)
  })
  return record
}

/** Brings water to the turtles with a mental picture of the terrace that is more or less complete. */
function steer(t: Terrace, systems: number, rng: Rng, state: () => State, act: (a: Action, seconds: number) => void): void {
  const all = settings(t.gates)
  const noise = 0.85 * Math.exp(-0.75 * systems)
  const looks = Math.round(Math.min(all.length, 7 + 10 * Math.exp(0.75 * systems)))
  // The pipes lie open, but keeping the water's own movement in mind takes effort, and planning ahead more so.
  const minds = rng.chance(logistic(1.5 * systems + 0.35))
  const plans = rng.chance(logistic(1.6 * systems - 0.3))
  const picture = minds ? t : still(t)
  for (let r = 0; r < STEER_STROKES; r++) {
    const { level } = state()
    if (reached(t, level) && r > 0) break
    let best = shut(t.gates)
    let least = Infinity
    for (let i = 0; i < looks; i++) {
      const u = looks >= all.length ? (all[i] as number[]) : rng.pick(all)
      const after = steered(picture, level, u)
      let g = value(picture, after, plans && r < STEER_STROKES - 1 ? 1 : 0)
      g += rng.normal(0, noise)
      if (g < least) {
        least = g
        best = u
      }
    }
    act({ do: 'stroke', gates: best }, 9)
  }
}

/** How far from the turtles this is, counting water that is too high as worse, with one stroke of foresight if wished. */
function value(t: Terrace, level: readonly number[], ahead: number): number {
  const over = level.reduce((sum, v, o) => sum + Math.max(0, v - (t.wish[o] as number)), 0)
  const now = gap(t, level) + over
  if (ahead === 0 || now === 0) return now
  let best = Infinity
  for (const u of settings(t.gates)) best = Math.min(best, value(t, steered(t, level, u), 0))
  return best + 0.25 + 0.1 * now
}
