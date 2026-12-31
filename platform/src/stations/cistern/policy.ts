import type { Rng } from '@/core/rng'
import { logistic } from '@/science/gaussian'
import type { Presence } from '@/science/people'
import type { Policy, Timed } from '../contract'
import { blankPlan, flow, gap, isolated, NOTCHES, reached, rules, settings, STEER_ROUNDS, TRY_ROUNDS, truePlan, type Action, type Engine, type Form, type Own, type Plan, type Round, type State } from './rules'

const noWater = (n: number): number[] => Array.from({ length: n }, () => 0)

/** What somebody believes after a few rounds: the best they can say about each pipe and each basin. */
function conclude(e: Engine, tries: readonly Round[], cause: number, systems: number, rng: Rng): { plan: Plan; sure: number } {
  const plan = blankPlan(e)
  const careful = logistic(1.5 * cause + 2.9)
  const wise = logistic(1.6 * systems - 0.2)
  let doubt = 0
  const idle = tries.find((r) => r.levers.every((u) => u === 0))
  // What the water does alone, as far as this person noticed: a share of some basin's level, gained or lost.
  const alone = Array.from({ length: e.basins }, (_, o) => ({ share: 0, of: o }))
  if (idle && rng.chance(0.4 + 0.6 * wise)) {
    const moved = idle.after.map((v, o) => v - (idle.before[o] as number))
    const falling = moved.map((d, o) => ({ d, o })).filter((x) => x.d <= -0.75)
    const rising = moved.map((d, o) => ({ d, o })).filter((x) => x.d >= 0.75)
    for (const r of rising) {
      // What one basin loses the other gains: that is a siphon, if one thinks of comparing.
      const giver = falling.find((f) => Math.abs(f.d + r.d) < 0.3)
      if (giver && rng.chance(0.3 + 0.65 * wise)) {
        plan.joins.push({ from: giver.o, to: r.o })
        alone[r.o] = { share: r.d / (idle.before[giver.o] as number), of: giver.o }
      } else {
        plan.own[r.o] = 'rises'
        alone[r.o] = { share: r.d / Math.max(1, idle.before[r.o] as number), of: r.o }
      }
    }
    for (const f of falling) {
      alone[f.o] = { share: f.d / Math.max(1, idle.before[f.o] as number), of: f.o }
      if (!plan.joins.some((j) => j.from === f.o)) plan.own[f.o] = 'leaks'
    }
  }
  for (let j = 0; j < e.levers; j++) {
    const clean = tries.find((r) => isolated(r.levers) === j)
    const touched = clean ?? tries.find((r) => r.levers[j] !== 0)
    if (!touched) {
      doubt++
      continue
    }
    const push = Math.sign(touched.levers[j] as number)
    for (let o = 0; o < e.basins; o++) {
      const drift = alone[o] as { share: number; of: number }
      const expected = drift.share * (touched.before[drift.of] as number)
      const d = (touched.after[o] as number) - (touched.before[o] as number) - expected
      // Without a clean test, other levers are in the picture too, and it takes thought to subtract them.
      const muddled = !clean && !rng.chance(0.25 + 0.5 * logistic(cause))
      const seen: -1 | 0 | 1 = muddled ? (rng.pick([-1, 0, 1]) as -1 | 0 | 1) : Math.abs(d) < 0.6 ? 0 : ((Math.sign(d) * push) as -1 | 1)
      const slip = !rng.chance(careful)
      ;(plan.pipe[o] as number[])[j] = slip && rng.chance(0.5) ? rng.pick([-1, 0, 1]) : seen
      if (muddled) doubt += 0.5
      if (slip) doubt += 0.15
    }
  }
  if (!idle) doubt += 0.4
  return { plan, sure: Math.min(5, Math.max(0, Math.round(4.4 - doubt * 1.1 + rng.normal(0, 0.9)))) }
}

/** Plays the engines as somebody of known skill would: tests more or less cleanly, forgets, overlooks, corrects. */
export const policy: Policy<Form, Action> = (form, who: Presence, rng) => {
  const cause = who.on('cause')
  const systems = who.on('systems')
  const record: Timed<Action>[] = []
  let s: State = rules.begin(form)
  let t = 4
  const pause = (mean: number): number => mean * Math.exp(rng.normal(0, 0.35)) * Math.exp(-0.12 * who.hands)
  const act = (a: Action, seconds: number): void => {
    t += pause(seconds)
    record.push({ t: Math.round(t * 100) / 100, a })
    s = rules.act(form, s, a, t)
  }
  for (const e of form.engines) {
    const tidy = logistic(1.2 * cause + 2.2)
    const waits = logistic(1.1 * systems + 0.4 * cause + 0.1)
    const queue: number[][] = []
    for (const j of rng.shuffle(Array.from({ length: e.levers }, (_, i) => i))) {
      const u = noWater(e.levers)
      if (rng.chance(tidy)) u[j] = rng.pick([-NOTCHES, NOTCHES])
      else for (let k = 0; k < e.levers; k++) u[k] = rng.int(-NOTCHES, NOTCHES)
      queue.push(u)
    }
    if (rng.chance(waits)) queue.splice(rng.chance(0.5) ? 0 : queue.length, 0, noWater(e.levers))
    const more = Math.max(0, Math.round(rng.normal(1 + 0.6 * cause, 1.3)))
    for (let i = 0; i < more; i++) queue.push(settings(e.levers)[rng.int(0, 5 ** e.levers - 1)] as number[])
    for (const u of queue.slice(0, TRY_ROUNDS)) {
      if (s.level.some((v) => v < 2 || v > 22)) act({ do: 'settle' }, 2)
      act({ do: 'ring', levers: u }, 8)
    }
    const tries = s.logs[s.at]?.tries ?? []
    const { plan, sure } = conclude(e, tries, cause, systems, rng)
    plan.pipe.forEach((row, basin) => row.forEach((sign, lever) => sign !== 0 && act({ do: 'pipe', basin, lever, sign: sign as -1 | 1 }, 3)))
    plan.own.forEach((own: Own, basin) => own !== 'still' && act({ do: 'own', basin, own }, 3))
    for (const j of plan.joins) act({ do: 'join', ...j, on: true }, 3)
    act({ do: 'plan', seals: sure }, 6)
    steer(e, systems, rng, () => s, act)
    act({ do: 'next' }, 5)
  }
  return record
}

/** Brings water to the marks with a mental picture of the engine that is more or less complete. */
function steer(e: Engine, systems: number, rng: Rng, state: () => State, act: (a: Action, seconds: number) => void): void {
  const truth = truePlan(e)
  const all = settings(e.levers)
  const noise = 2.6 * Math.exp(-0.62 * systems)
  const tries = Math.round(Math.min(all.length, 5 + 16 * Math.exp(0.75 * systems)))
  for (let r = 0; r < STEER_ROUNDS; r++) {
    const { level } = state()
    if (reached(e, level) && r > 0) break
    // The plan is on the table, but keeping the water's own movement in mind takes effort.
    const minds = rng.chance(logistic(1.5 * systems + 0.35))
    const model: Engine = minds ? e : { ...e, own: truth.own.map(() => 1), siphon: null }
    let best = noWater(e.levers)
    let least = Infinity
    for (let i = 0; i < tries; i++) {
      const u = tries >= all.length ? (all[i] as number[]) : rng.pick(all)
      const g = gap(e, flow(model, level, u)) + rng.normal(0, noise)
      if (g < least) {
        least = g
        best = u
      }
    }
    act({ do: 'ring', levers: best }, 9)
  }
}
