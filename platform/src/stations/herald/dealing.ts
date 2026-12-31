import { createRng, type Rng } from '@/core/rng'
import { PRACTICE_GOES } from '../common'
import type { Band, Deal } from '../contract'
import { KINDS, LOST, needs, SEATS, WHICH, type Doubt, type Form, type Kind, type Ledge, type Lesson, type Lost, type Place, type Which } from './road'

/** One ledge of a visit before it is drawn: how its family sits there, and the two ways in which stories are in doubt. */
interface Stretch {
  family: Ledge['family']
  doubts: readonly [Doubt, Doubt]
}

/** Which ledges a visit holds, from below. Both sets of rules use the same. */
export const PROGRAMME: Record<Band, readonly Stretch[]> = {
  1: [{ family: 'open', doubts: ['heard', 'heard'] }, { family: 'open', doubts: ['heard', 'sure'] }, { family: 'covered', doubts: ['heard', 'sure'] }],
  2: [{ family: 'open', doubts: ['heard', 'sure'] }, { family: 'covered', doubts: ['heard', 'sure'] }, { family: 'covered', doubts: ['sure', 'quarrel'] }],
  3: [{ family: 'covered', doubts: ['heard', 'sure'] }, { family: 'covered', doubts: ['sure', 'quarrel'] }, { family: 'covered', doubts: ['sure', 'quarrel'] }],
}

/** The ledges of one visit. Quarrels are kept for applications; in free play somebody is sure instead. */
export function programme({ band, free }: Pick<Deal, 'band' | 'free'>): Stretch[] {
  const plain = (d: Doubt): Doubt => (free && d === 'quarrel' ? 'sure' : d)
  return PROGRAMME[band].map(({ family, doubts: [a, b] }) => ({ family, doubts: [plain(a), plain(b)] }))
}

const others = (w: Which): Which[] => WHICH.filter((x) => x !== w)
const inOrder = (kinds: readonly Kind[]): Kind[] => KINDS.filter((k) => kinds.includes(k))

const orders = (list: readonly number[]): number[][] => (list.length === 0 ? [[]] : list.flatMap((x, i) => orders(list.toSpliced(i, 1)).map((after) => [x, ...after])))

/** The nine ways in which four people can sit so that nobody sits where it happened to them. */
const PASSED_ROUND = orders([0, 1, 2, 3]).filter((order) => order.every((x, i) => x !== i))

/** Whom it happened to, by place: one of the five sits at their own, the other four never do. */
function sources(rng: Rng, own: number): number[] {
  const rest = SEATS.filter((i) => i !== own)
  const order = rng.pick(PASSED_ROUND)
  return SEATS.map((i) => (i === own ? own : (rest[order[rest.indexOf(i)] as number] as number)))
}

/** What a whole visit deals out evenly, so that no side, no teller and no ledge can be trusted by habit. */
interface Hand {
  /** Whether the place that is shown at once is needed too, by ledge. */
  own: boolean[]
  /** Whether the teller happens to stand beside the bad one, for places that are needed and for the others. */
  luckNeeded: boolean[]
  luckOther: boolean[]
  bad: Which[]
}

const TWO_OF_SIX = [true, true, false, false, false, false]

function hand(rng: Rng): Hand {
  return {
    own: rng.shuffle([true, rng.chance(0.5), false]),
    luckNeeded: rng.shuffle(TWO_OF_SIX),
    luckOther: rng.shuffle(TWO_OF_SIX),
    bad: rng.shuffle(SEATS.flatMap(() => WHICH)),
  }
}

/** A seat close by whose owner was not there either. */
function neighbour(rng: Rng, place: number, source: number): number {
  return rng.shuffle(SEATS.filter((i) => i !== place && i !== source)).toSorted((a, b) => Math.abs(a - place) - Math.abs(b - place))[0] as number
}

function drawLedge(rng: Rng, { family, doubts }: Stretch, h: Hand, k: number, lack: boolean): Ledge {
  const kinds = rng.shuffle(KINDS)
  const lost = rng.shuffle(LOST)
  const own = rng.int(0, SEATS.length - 1)
  const from = sources(rng, own)
  const inDoubt = rng.shuffle(SEATS.filter((i) => i !== own))
  const ways = [...rng.shuffle(doubts), ...rng.shuffle(doubts)]
  const luck = [...h.luckNeeded.slice(2 * k, 2 * k + 2), ...h.luckOther.slice(2 * k, 2 * k + 2)]
  const places = SEATS.map((i): Place => {
    const bad = h.bad[k * SEATS.length + i] as Which
    const source = from[i] as number
    const n = inDoubt.indexOf(i)
    const doubt = n < 0 ? null : (ways[n] as Doubt)
    const says = doubt === null || luck[n] ? bad : rng.pick(others(bad))
    const rival = doubt === 'quarrel' ? { who: neighbour(rng, i, source), says: rng.pick(others(says)) } : null
    return { kind: kinds[i] as Kind, bad, source, doubt, says, rival, lost: lack ? (lost[i] as Lost) : null }
  })
  const need = [...inDoubt.slice(0, 2), ...(h.own[k] ? [own] : [])].map((i) => kinds[i] as Kind)
  const looks = family === 'open' ? need : [...need.toSpliced(rng.int(0, need.length - 1), 1), rng.pick(KINDS.filter((x) => !need.includes(x)))]
  return { family, places, looks: inOrder(looks), need: inOrder(need) }
}

/** Ways to leave things about without looking at anybody: by the place, or by what is most fun to watch. */
const HABITS: ReadonlyArray<(p: Place, i: number) => boolean> = [(_, i) => i < 2, (_, i) => i < 3, (_, i) => i > 2, (_, i) => i > 1, (p) => p.kind === 'donkey' || p.kind === 'slab']
/** Of fifteen places, how many a habit may get right. Half of them is what luck gives. */
const HABIT_LIMIT = 9

/** Whether a set of ledges tells somebody who looks from somebody who has a habit. */
function sound(ledges: readonly Ledge[]): boolean {
  const wanted = ledges.flatMap((l) => l.places.filter((_, i) => needs(l, i)))
  const timesNeeded = KINDS.map((kind) => ledges.filter((l) => l.need.includes(kind)).length)
  const onSide = WHICH.map((w) => wanted.filter((p) => p.bad === w).length)
  const right = HABITS.map((habit) => ledges.reduce((sum, l) => sum + l.places.filter((p, i) => habit(p, i) === needs(l, i)).length, 0))
  return timesNeeded.every((n) => n > 0 && n < ledges.length) && onSide.every((n) => n >= 2 && n <= 3) && right.every((n) => n <= HABIT_LIMIT)
}

/** One draw in sixteen is sound, so nobody ever comes near this many. */
const MOST_DRAWS = 1000

/** Draws the ledges of a visit until they are sound. */
function drawLedges(rng: Rng, stretches: readonly Stretch[], lack: boolean): Ledge[] {
  const draw = (): Ledge[] => {
    const h = hand(rng)
    return stretches.map((s, k) => drawLedge(rng, s, h, k, lack))
  }
  let ledges = draw()
  for (let n = 1; n < MOST_DRAWS && !sound(ledges); n++) ledges = draw()
  return ledges
}

/** The bad slab stays, because a door lies on it; of the drifts another one is bad at every go. The story is always told beside a wrong one. */
function drawLesson(rng: Rng): Lesson {
  const slab = rng.pick(WHICH)
  return { slab, told: rng.pick(others(slab)), goes: rng.shuffle(WHICH).slice(0, PRACTICE_GOES).map((drift) => ({ drift, told: rng.pick(others(drift)) })) }
}

export function deal(d: Deal): Form {
  const rng = createRng(d.seed).fork('herald')
  const lack = d.family % 2 === 1
  return { lack, lesson: drawLesson(rng.fork('lesson')), ledges: drawLedges(rng.fork(lack ? 'lack' : 'bring'), programme(d), lack) }
}
