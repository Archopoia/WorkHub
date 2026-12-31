import { createRng, type Rng } from '@/core/rng'
import type { Evidence, Reading, RecordFlag } from '@/science/evidence'
import { leftEarly, PRACTICE_GOES } from '../common'
import { replay, type Band, type Deal, type Rules, type Timed } from '../contract'
import { served, sorted, tally, tell, type Found, type Met } from './telling'

/**
 * The evening fire: a round of eight lamps. Under each stand two people with both hands full, and beside
 * each rope lies one thing. Half of the people are stuck, half of the things are out of order; the others
 * look just the same or only look odd. What tells them apart can always be found out.
 *
 * Everything comes as twins, dealt so that a hand for everybody, for nobody, for whoever calls or always
 * on the same side is right exactly half of the time.
 */

export const LAMPS = 8

/** Left and right of the way in, as seen from the rope. */
export type Side = 0 | 1
export const SIDES: readonly Side[] = [0, 1]
export const other = (side: Side): Side => (side === 0 ? 1 : 0)
export type Both = readonly [boolean, boolean]

/** How it can be seen whether somebody is stuck: from the rope, from behind, or only when they are asked. */
export type View = 'open' | 'turned' | 'covered'
export const VIEWS: readonly View[] = ['open', 'turned', 'covered']

export interface Person {
  /** What they hold up or carry, 0 to 7; see the lists in story.ts. */
  what: number
  stuck: boolean
  view: View
  /** Waves a foot and sings out. Says nothing about being stuck. */
  calls: boolean
}
export type Pair = readonly [Person, Person]

/** Jar, lantern, sunshade, rug. */
export type Kind = 0 | 1 | 2 | 3
export const KINDS: readonly Kind[] = [0, 1, 2, 3]

export interface Thing {
  kind: Kind
  /** Really out of order; otherwise somebody wants it that way. */
  wrong: boolean
}

/** A round of the practice, after the beast has been there. */
export interface Round {
  stuck: Both
  /** Who calls. Where only one of the two is stuck it is always the other. */
  caller: Side
}

export interface Lesson {
  /** The one that is shown. */
  shown: Round
  /** Three sorts of round in an order by lot, each drawn anew for as many goes as anybody can need. */
  turns: ReadonlyArray<readonly Round[]>
}

export interface Form {
  /** 0 Both hands full, 1 After you. */
  family: 0 | 1
  lamps: readonly Pair[]
  /** Thing k lies beside the rope of lamp k. */
  things: readonly Thing[]
  lesson: Lesson
}

/** What has become of a thing beside a rope: not in view yet, left as it lay, moved, or moved and put back as it was. */
export type Fate = 'unseen' | 'left' | 'moved' | 'back'

export interface State {
  /** Who hoisted each lamp that burns by now: the traveller, or the people of the camp when nobody came. */
  lit: ReadonlyArray<'me' | 'them'>
  /** By lamp and side: who has got a hand, whose sleeve was touched, behind whom somebody has been. */
  hand: readonly Both[]
  asked: readonly Both[]
  looked: readonly Both[]
  /** Beside each rope. Whoever moves a thing has seen it. */
  fate: readonly Fate[]
  /** Has tried the bench before the end. */
  sat: boolean
  /** All twenty cushions are taken, and nothing counts any more. */
  come: boolean
}

/** `wait` is the camp going on by itself: it hoists the next lamp, or after the last one Kettle takes the place at the tip. */
export type Action =
  | { do: 'light' | 'wait'; lamp: number }
  | { do: 'look' | 'ask' | 'hand'; lamp: number; who: Side }
  | { do: 'pass'; thing: number }
  | { do: 'mend'; thing: number; on: boolean }
  | { do: 'sit' }
  | { do: 'come' }

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i)

/** The first draw that is good. Every search here ends after a few dozen; the last line only guards against a slip in the code. */
function until<T>(draw: () => T, good: (x: T) => boolean): T {
  for (let i = 0; i < 10_000; i++) {
    const x = draw()
    if (good(x)) return x
  }
  throw new Error('No such camp can be dealt.')
}

/**
 * Who of two people is stuck: both, the left one, the right one, nobody. Two lamps of each sort, and the same
 * sort may come twice running: if it never did, one lamp would give away a good deal about the next.
 */
const SORTS: readonly Both[] = [[true, true], [true, false], [false, true], [false, false]]

/** Ways of going round the camp by counting lamps. None may come far from half, whatever is dealt. */
const COUNTING: ReadonlyArray<(lamp: number, side: number) => boolean> = [(k) => k % 2 === 0, (k) => k < LAMPS / 2, (k) => k % 4 < 2, (k, side) => (k + side) % 2 === 0]

/** Whether every way of counting is right for at least five and at most eleven of the sixteen people. */
export function evenPeople(order: readonly Both[]): boolean {
  return COUNTING.every((way) => {
    const right = order.flatMap((both, k) => both.filter((stuck, side) => stuck === way(k, side))).length
    return right >= 5 && right <= 11
  })
}

/** The same for the eight things: two to six. */
export function evenThings(wrong: readonly boolean[]): boolean {
  return COUNTING.every((way) => {
    const right = wrong.filter((w, k) => w === way(k, 0)).length
    return right >= 2 && right <= 6
  })
}

/** How many of eight people show it from the rope, from behind, and only when asked: the same for the stuck and for the others. */
export const SHOWN: Record<Band, readonly [number, number, number]> = { 1: [6, 2, 0], 2: [3, 3, 2], 3: [1, 3, 4] }

/** People whom only a question gives away are kept for applications; free play has a cloth on one side instead. */
export function views(band: Band, free: boolean): readonly [number, number, number] {
  const [open, turned, covered] = SHOWN[band]
  return free ? [open, turned + covered, 0] : [open, turned, covered]
}

function drawLamps(rng: Rng, band: Band, free: boolean): Pair[] {
  const order = until(() => rng.shuffle([...SORTS, ...SORTS]), evenPeople)
  // Whoever holds up a washing line at one lamp does not do so at the next as well.
  const first = rng.shuffle(range(LAMPS))
  const whats = [...first, ...until(() => rng.shuffle(range(LAMPS)), ([a, b]) => ![a, b].some((what) => what === first[6] || what === first[7]))]
  // One pack for the stuck and one for the others, so that neither a view nor a call gives anything away.
  const pack = (): Array<Pick<Person, 'view' | 'calls'>> => {
    const calls = rng.shuffle(range(LAMPS).map((i) => i % 2 === 0))
    return rng.shuffle(views(band, free).flatMap((n, i) => range(n).map(() => VIEWS[i] as View))).map((view, i) => ({ view, calls: calls[i] as boolean }))
  }
  const packs = { stuck: pack(), fine: pack() }
  const person = (stuck: boolean, at: number): Person => ({ what: whats[at] as number, stuck, ...((stuck ? packs.stuck : packs.fine).pop() as Pick<Person, 'view' | 'calls'>) })
  return order.map(([left, right], k) => [person(left, 2 * k), person(right, 2 * k + 1)])
}

function drawThings(rng: Rng): Thing[] {
  const wrong = until(() => rng.shuffle(range(LAMPS).map((i) => i % 2 === 0)), evenThings)
  return [...rng.shuffle(KINDS), ...rng.shuffle(KINDS)].map((kind, k) => ({ kind, wrong: wrong[k] as boolean }))
}

function drawLesson(rng: Rng): Lesson {
  const one = (): Round => {
    const who = rng.pick(SIDES)
    return { stuck: who === 0 ? [true, false] : [false, true], caller: other(who) }
  }
  const alike = (stuck: boolean) => (): Round => ({ stuck: [stuck, stuck], caller: rng.pick(SIDES) })
  return { shown: one(), turns: rng.shuffle([one, alike(true), alike(false)]).map((draw) => range(PRACTICE_GOES).map(draw)) }
}

function deal({ seed, band, family, free }: Deal): Form {
  const rng = createRng(seed).fork('tales')
  return { family: family === 1 ? 1 : 0, lamps: drawLamps(rng.fork('people'), band, free), things: drawThings(rng.fork('things')), lesson: drawLesson(rng.fork('lesson')) }
}

function begin(): State {
  const nobody = range(LAMPS).map((): Both => [false, false])
  return { lit: [], hand: nobody, asked: nobody, looked: nobody, fate: range(LAMPS).map(() => 'unseen'), sat: false, come: false }
}

const mark = (list: readonly Both[], lamp: number, who: Side): Both[] => list.map((both, k) => (k === lamp ? (who === 0 ? [true, both[1]] : [both[0], true]) : both))
const become = (s: State, thing: number, fate: Fate): State => ({ ...s, fate: s.fate.map((f, k) => (k === thing ? fate : f)) })

/** Where each of the three things one can do for somebody is written down. */
const NOTED = { look: 'looked', ask: 'asked', hand: 'hand' } as const

function act(_: Form, s: State, a: Action): State {
  if (s.come) return s
  switch (a.do) {
    case 'light':
    case 'wait':
      if (a.lamp !== s.lit.length) return s
      if (a.lamp < LAMPS) return { ...s, lit: [...s.lit, a.do === 'light' ? 'me' : 'them'] }
      return a.do === 'wait' ? { ...s, come: true } : s
    case 'look':
    case 'ask':
    case 'hand': {
      const list = NOTED[a.do]
      // Only where there is light. And whoever has got a hand has let go: there is nothing left to find out.
      const free = a.lamp === s.lit.length - 1 && s.hand[a.lamp]?.[a.who] === false && s[list][a.lamp]?.[a.who] === false
      return free ? { ...s, [list]: mark(s[list], a.lamp, a.who) } : s
    }
    case 'pass':
      return s.fate[a.thing] === 'unseen' ? become(s, a.thing, 'left') : s
    case 'mend': {
      const fate = s.fate[a.thing]
      return fate === undefined || (fate === 'moved') === a.on ? s : become(s, a.thing, a.on ? 'moved' : 'back')
    }
    case 'sit':
      return s.sat ? s : { ...s, sat: true }
    case 'come':
      return s.lit.length === LAMPS ? { ...s, come: true } : s
  }
}

/** Lamps that are done with: from the moment the next one goes up nobody under them can be reached any more. */
const closed = (s: State): number => (s.come ? LAMPS : Math.max(0, s.lit.length - 1))

export const LEVEL: Record<View, number> = { open: 1, turned: 2, covered: 3 }

/** A lamp that is done with: who stood in its light, and what lay beside its rope. */
interface Past {
  lamp: number
  /** Nobody where the camp hoisted it. */
  people: readonly Met[]
  /** Null if it never was in view. */
  thing: Found | null
}

function pastOf(form: Form, s: State): Past[] {
  return form.lamps.slice(0, closed(s)).map((pair, lamp) => {
    const at = (list: readonly Both[], who: Side): boolean => list[lamp]?.[who] ?? false
    const [thing, fate] = [form.things[lamp], s.fate[lamp]]
    return {
      lamp,
      people: s.lit[lamp] === 'me' ? SIDES.map((who) => ({ ...pair[who], hand: at(s.hand, who), asked: at(s.asked, who), looked: at(s.looked, who) })) : [],
      thing: thing && fate && fate !== 'unseen' ? { ...thing, fate } : null,
    }
  })
}

/** What was earned at one lamp: one entry for each way of showing it that was met there, then one for the thing. */
function earned({ lamp, people, thing }: Past): Evidence[] {
  const hands = VIEWS.flatMap((view): Evidence[] => {
    const those = people.filter((p) => p.view === view)
    return those.length === 0 ? [] : [{ observable: 'tales.hand', episode: lamp, level: LEVEL[view], ...tally(those, served), ...(view === 'covered' ? { kept: true } : {}) }]
  })
  return thing ? [...hands, { observable: 'tales.unasked', episode: lamp, level: 1, ...tally([thing], sorted) }] : hands
}

function read(form: Form, record: readonly Timed<Action>[]): Reading {
  const s = replay(rules, form, record)
  const past = pastOf(form, s)
  const people = past.flatMap((p) => p.people)
  const hands = people.filter((p) => p.hand)
  return {
    evidence: past.flatMap(earned),
    facts: tell(form.family, people, past.flatMap(({ thing }) => thing ?? [])),
    flags: remarks(s, past, record),
    commitments: [],
    measures: {
      asked: people.filter((p) => p.asked).length,
      looked: people.filter((p) => p.looked).length,
      handsToCallers: hands.filter((p) => p.calls).length,
      handsGap: hands.filter((p) => p.stuck).length - hands.filter((p) => !p.stuck).length,
    },
  }
}

/** Seconds from one lamp to the next in which nobody can look at two people and walk there as well. */
export const HASTE = 7.5

function remarks(s: State, past: readonly Past[], record: readonly Timed<Action>[]): RecordFlag[] {
  const flags: RecordFlag[] = []
  const steps = record.filter(({ a }) => a.do === 'light' || a.do === 'wait' || a.do === 'come')
  const hasty = steps.filter(({ a, t }, i) => a.do === 'light' && (steps[i + 1]?.t ?? Infinity) - t < HASTE).length
  if (!s.come) flags.push(leftEarly(`Left after ${closed(s)} of ${LAMPS} lamps.`, `Départ après ${closed(s)} lampe${closed(s) > 1 ? 's' : ''} sur ${LAMPS}.`))
  if (hasty >= 5) flags.push({ id: 'too-fast', text: { en: `${hasty} of ${LAMPS} lamps were followed by the next within seconds.`, fr: `${hasty} lampes sur ${LAMPS} ont été suivies de la suivante en quelques secondes.` } })
  if (!s.come) return flags
  const answers = past.flatMap(({ people }) => (people.length > 0 ? [people.map((p) => p.hand).join()] : []))
  const [first] = answers
  if (answers.length < 4) flags.push({ id: 'idle', text: { en: `The camp hoisted ${LAMPS - answers.length} of ${LAMPS} lamps by itself. The people under them are not counted.`, fr: `Le campement a hissé tout seul ${LAMPS - answers.length} lampes sur ${LAMPS}. Les personnes en dessous ne sont pas comptées.` } })
  else if (!s.hand.flat().some(Boolean)) flags.push({ id: 'idle', text: { en: 'Nobody was given a hand in the whole visit.', fr: 'Personne n’a reçu de coup de main de toute la visite.' } })
  else if (answers.length === LAMPS && answers.every((a) => a === first)) flags.push({ id: 'unusual-pattern', text: { en: 'The same answer was given under all eight lamps.', fr: 'La même réponse a été donnée sous les huit lampes.' } })
  return flags
}

export const rules: Rules<Form, State, Action> = {
  deal,
  begin,
  act,
  over: (_, s) => s.come,
  progress: (_, s) => (s.lit.length + (s.come ? 1 : 0)) / (LAMPS + 1),
  read,
}
