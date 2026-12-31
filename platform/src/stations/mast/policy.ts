import type { Rng } from '@/core/rng'
import { logistic } from '@/science/gaussian'
import { headStart } from '../common'
import type { Policy, Timed } from '../contract'
import { need, spare, watch } from './observables'
import { begin, act as play, everyWay, lineOf, over, toCome, together, waving, type Action, type Form, type State } from './pull'

/** What somebody expects of a work at which nobody has seen this person yet: neither good nor bad. */
const UNSEEN = 1.4

/** People of this crew at works they have not tried. */
function untried(s: State): Array<{ who: number; work: number }> {
  return s.posts.flatMap((who) => s.posts.flatMap((_, work) => (s.shown[who]?.[work] ? [] : [{ who, work }])))
}

/**
 * Looks for a way to spread the crew. Where somebody begins is a habit: with one person after the other, or
 * with the strongest haul. How far they get from there depends on how many of the ways they go through.
 */
function think(form: Form, s: State, leading: number, rng: Rng): number[] {
  const expects = (who: number, work: number): number => (s.shown[who]?.[work] ? (form.can[who]?.[work] ?? 0) : UNSEEN)
  const brings = (posts: readonly number[]): number => together(form.law, posts.map(expects))
  let best = (rng.chance(logistic(1.5 * leading - 0.8)) ? strongest : inTurn)(s.posts, expects, rng)
  const consider = (posts: number[]): boolean => {
    if (brings(posts) <= brings(best)) return false
    best = posts
    return true
  }
  // Two of them in the mind's eye, for as long as it gets better. Three at a time is a different thought.
  if (rng.chance(logistic(2 * leading - 0.6))) while (swaps(best).some(consider));
  const ways = everyWay(s.posts)
  for (let looks = Math.round(1.2 * Math.exp(1.4 * leading)); looks > 0; looks--) consider(rng.pick(ways))
  return best
}

function swaps(posts: readonly number[]): number[][] {
  return posts.flatMap((a, i) => posts.slice(i + 1).map((b, k) => posts.with(i, b).with(i + 1 + k, a)))
}

type Expects = (who: number, work: number) => number

/** The strongest haul of all first, then the strongest of what is left. */
function strongest(crew: readonly number[], expects: Expects, rng: Rng): number[] {
  const posts = crew.map(() => -1)
  const hauls = rng.shuffle(crew.flatMap((who) => crew.map((_, work) => ({ who, work })))).sort((a, b) => expects(b.who, b.work) - expects(a.who, a.work))
  for (const { who, work } of hauls) if (posts[work] === -1 && !posts.includes(who)) posts[work] = who
  return posts
}

/** One person after the other, each at the best work that is still free. */
function inTurn(crew: readonly number[], expects: Expects, rng: Rng): number[] {
  const posts = crew.map(() => -1)
  for (const who of rng.shuffle(crew)) {
    const left = rng.shuffle([...posts.keys()].filter((work) => posts[work] === -1))
    posts[left[highest(left.map((work) => expects(who, work)))] as number] = who
  }
  return posts
}

const highest = (values: readonly number[]): number => values.indexOf(Math.max(...values))

/** Plays four pulls as somebody of known skill would: tries more or less, thinks of more or fewer ways, looks along the ropes or follows a wave. */
export const policy: Policy<Form, Action> = (form, who, rng) => {
  const record: Timed<Action>[] = []
  let s = begin(form)
  let t = 5
  const act = (a: Action, seconds: number): void => {
    t += seconds * Math.exp(rng.normal(0, 0.3)) * Math.exp(-0.1 * who.hands)
    record.push({ t: Math.round(t * 100) / 100, a })
    s = play(form, s, a, t)
  }
  while (!over(form, s)) {
    const pull = s.at
    const more = headStart(who, pull)
    place(form, () => s, act, who.on('leading') + more, who.on('judgement') + more, rng)
    act({ do: 'raise' }, 6)
    while (s.at === pull && lineOf(form, s)) sing(form, () => s, act, { need: who.behind(need), watch: who.behind(watch) + more, spare: who.behind(spare) + more }, rng)
  }
  return record
}

function place(form: Form, state: () => State, act: (a: Action, seconds: number) => void, leading: number, judgement: number, rng: Rng): void {
  // Whoever has no patience for it leaves half the works untried.
  const bearable = rng.normal(4.6 - 2.8 * judgement, 1)
  for (let left = untried(state()); left.length > Math.max(0, bearable); left = untried(state())) {
    const { posts } = state()
    // A change that shows something new of both is worth the walk; most people see that, not everybody every time.
    const both = left.filter(({ who, work }) => left.some((x) => x.who === posts[work] && x.work === posts.indexOf(who)))
    act({ do: 'lead', ...rng.pick(both.length > 0 && rng.chance(0.8) ? both : left) }, 8)
  }
  // What comes in where nobody had been before can change one's mind.
  for (let thoughts = 0; thoughts < 3; thoughts++) {
    const wish = think(form, state(), leading, rng)
    const seen = untried(state()).length
    for (let i = 0; i < wish.length; i++) if (state().posts[i] !== wish[i]) act({ do: 'lead', who: wish[i] as number, work: i }, 8)
    if (untried(state()).length === seen) break
  }
}

/** One line of the song: where to go first, whether to look round again, and in the second set whom to fetch. */
function sing(form: Form, state: () => State, act: (a: Action, seconds: number) => void, skill: Record<'need' | 'watch' | 'spare', number>, rng: Rng): void {
  const line = lineOf(form, state())
  if (!line) return
  /** The rope that seems to hang lowest from where one stands; two that hang nearly alike are easily mixed up. */
  const lowest = (u: number): number => highest(state().out.map((out) => out + rng.normal(0, 0.55 * Math.exp(-0.4 * u))))
  /** Whoever does not look along the ropes goes where somebody waves, or to any of them. */
  const called = (to: number): number => {
    const callers = waving(line, state())
    return callers.length > 0 && rng.chance(to) ? rng.pick(callers) : rng.int(0, state().posts.length - 1)
  }
  const help = (rope: number, seconds: number): void => {
    if (form.law === 'all') act({ do: 'hand', rope }, seconds)
    else act({ do: 'lend', who: state().posts[fetched(rope)] as number, rope }, seconds + 3)
  }
  /** Whoever can be spared; or whoever waves and seems to have time, or stands next to it. */
  const fetched = (rope: number): number => {
    if (line.free !== null && line.free !== rope && rng.chance(logistic(1.25 * skill.spare + 1.05))) return line.free
    const idle = waving(line, state()).filter((from) => from !== rope)
    return idle.length > 0 && rng.chance(0.4) ? rng.pick(idle) : rng.pick(state().posts.flatMap((_, from) => (from === rope ? [] : [from])))
  }
  if (rng.chance(0.97)) help(rng.chance(logistic(1.35 * skill.need + 2.3)) ? lowest(skill.need) : called(0.75), 6)
  if (toCome(line, state())) {
    const before = state().help?.rope
    act({ do: 'slip' }, 1.5)
    const rope = rng.chance(logistic(1.45 * skill.watch + 0.55)) ? lowest(skill.watch) : line.kind === 'lure' && rng.chance(0.55) ? called(1) : before
    if (rope !== undefined && rope !== before) help(rope, 5)
  }
  act({ do: 'heave' }, 5)
}
