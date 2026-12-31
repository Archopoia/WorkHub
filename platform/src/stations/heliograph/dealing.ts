import { createRng, type Rng } from '@/core/rng'
import type { Band, Deal } from '../contract'
import { answer, BEDS, chances, drawn, freshNight, LOOKOUTS, MATTERS, OWNERS, perBed, perLookout, type Bed, type Errand, type Evening, type Find, type Lapse, type Lookout, type Matter, type PerBed } from './evening'
import { best, careful, neverShows, type Hands } from './ways'

export interface Form {
  family: 0 | 1
  band: Band
  /** Evenings of practice with Match, of which most people need one. Not counted. */
  lessons: Evening[]
  evenings: Evening[]
}

/** The evening on which the camp comes late: a lamp fewer on every yard, so that how sure somebody is becomes worth asking. */
const LATE = 1

/**
 * Misunderstandings of the three evenings. On the first and the last somebody mishears who the guests are: then nothing
 * sags or dangles, and only those notice who compare what was understood with what they have said. Without it, asking
 * everybody about everything and tugging at whatever moves would earn nearly as much as thinking.
 */
const PROGRAMME: Record<Band, readonly (readonly Lapse[])[]> = {
  1: [['misheard'], ['conflict'], ['misheard', 'quiet']],
  2: [['misheard', 'quiet'], ['conflict', 'unsure'], ['misheard', 'hearsay']],
  3: [['misheard', 'quiet', 'conflict'], ['conflict', 'unsure'], ['misheard', 'quiet', 'hearsay']],
}

/** Kinds that free play never shows, and what happens there instead. */
const KEPT: Partial<Record<Lapse, Lapse>> = { hearsay: 'conflict', misheard: 'unsure' }

/** The misunderstandings planted in each evening of a visit. */
export function programme({ band, free }: Pick<Deal, 'band' | 'free'>): Lapse[][] {
  return PROGRAMME[band].map((evening) => evening.map((lapse) => (free ? (KEPT[lapse] ?? lapse) : lapse)))
}

/** Answers after which something drops out of a nest. */
const DROPS = [[1, 4, 7], [1, 4], [1, 4, 7]] as const
/** Different things that can drop; the one with the next number is the hat of the practice. */
export const SCENES = 8

/** How often each way of playing tries an evening that has been drawn, before it is used. */
const PLAYS = 12
/** Evenings drawn before one is taken that can merely be solved. One in two to one in seventy passes, so this is never reached. */
const DRAWS = 1000

/**
 * What is settled by lot before an evening is drawn. Evenings that measure nothing are turned away later, and
 * that must not turn a sagging rope, a doubt or somebody who mishears into a sign of the right bed.
 */
interface Plan {
  family: 0 | 1
  band: Band
  lapses: readonly Lapse[]
  late: boolean
  right: Bed
  /** The misunderstanding that hangs on the right bed, null if none does. */
  here: Lapse | null
  /** Whoever mishears has slept in the right bed. */
  near: boolean
}

/** An evening while it is being drawn. */
interface Sketch {
  plan: Plan
  needs: Matter[]
  /** Matters that concern nobody tonight. */
  idle: Matter[]
  slept: PerBed<[Lookout, Lookout]>
  /** The need each bed fails, null for the right one. */
  fails: PerBed<Matter | null>
  finds: Find[]
  wrong: Evening['wrong']
  /** Beds that hold a misunderstanding already. */
  taken: Set<Bed>
}

type Pair = [Lookout, Lookout]

/** Who has slept where: every pair of lookouts knows a bed, two pairs know two, and no rope runs through a strange nest. */
function sleepers(rng: Rng): PerBed<Pair> {
  const pairs: Pair[] = [[0, 1], [0, 2], [1, 2]]
  const [b, s, a] = rng.shuffle([pairs[1] as Pair, ...rng.shuffle(pairs).slice(0, 2)]) as [Pair, Pair, Pair]
  return [[0, 1], b, s, a, [1, 2]]
}

/** Each misunderstanding hangs on the right bed as often as on any other, and whoever mishears knows it as often as anybody. */
function plan(rng: Rng, about: Pick<Plan, 'family' | 'band' | 'lapses' | 'late'>): Plan {
  return { ...about, right: rng.pick(BEDS), here: about.lapses.filter((lapse) => lapse !== 'misheard')[rng.int(0, BEDS.length - 1)] ?? null, near: rng.chance(2 / LOOKOUTS.length) }
}

function sketch(rng: Rng, plan: Plan): Sketch | null {
  const matters = rng.shuffle(MATTERS)
  const count = plan.band === 3 ? 4 : 3
  const needs = matters.slice(0, count)
  const others = BEDS.filter((bed) => bed !== plan.right)
  const failed = rng.shuffle([...needs, ...others.slice(count).map(() => rng.pick(needs))])
  const slept = sleepers(rng)
  const fails = perBed((bed) => failed[others.indexOf(bed)] ?? null)
  const find = (bed: Bed, matter: Matter): Find => ({ by: rng.pick(slept[bed]), bed, matter, lapse: null, so: true })
  const finds = BEDS.flatMap((bed) => (plan.family === 0 ? needs.filter((m) => m === fails[bed]) : needs.filter((m) => m !== fails[bed])).map((m) => find(bed, m)))
  // Somebody with nothing to say that matters would teach that a lookout can be left out.
  if (LOOKOUTS.some((who) => finds.every((f) => f.by !== who))) return null
  return { plan, needs, idle: matters.slice(count), slept, fails, finds, wrong: null, taken: new Set() }
}

/** Somebody takes one thing for another when they are shown the guests. False if there is nobody who could. */
function mishear(rng: Rng, s: Sketch): boolean {
  const { plan, idle, slept, finds, taken } = s
  // What they miss lies in the right bed if anything that matters does, they know it, and nothing else hangs there.
  const here = plan.family === 1 && plan.near && plan.here === null
  const heard = finds.filter((f) => slept[plan.right].includes(f.by) === plan.near && (f.bed === plan.right) === here)
  if (heard.length === 0) return false
  const { by, bed, matter } = rng.pick(heard)
  s.wrong = { by, misses: matter, hangs: rng.pick(idle) }
  taken.add(bed)
  return true
}

/** Hangs one misunderstanding on a bed that has none yet. */
function plant(rng: Rng, { plan, needs, idle, slept, fails, finds, taken, wrong }: Sketch, lapse: Lapse): void {
  const here = lapse === plan.here
  const bed = here ? plan.right : rng.pick(BEDS.filter((b) => b !== plan.right && !taken.has(b)))
  taken.add(bed)
  const own = finds.filter((f) => f.bed === bed && needs.includes(f.matter))
  const decides = here === (plan.family === 1)
  if (decides) rng.pick(own).lapse = lapse
  else {
    const by = rng.pick(slept[bed])
    // Whoever hangs out something by mistake never brings the same thing out of a sack, or it would come out for nobody.
    if (lapse === 'quiet') finds.push({ by, bed, matter: rng.pick(idle.filter((m) => wrong?.by !== by || wrong.hangs !== m)), lapse, so: true })
    else finds.push({ by, bed, matter: fails[bed] ?? rng.pick(needs), lapse, so: false })
  }
}

/** Fills every sack with things that concern nobody tonight, so that how much somebody brings says nothing. */
function fill(rng: Rng, { plan, idle, slept, finds, wrong }: Sketch): void {
  for (const bed of BEDS) {
    for (const by of slept[bed]) {
      const own = finds.filter((f) => f.by === by && f.bed === bed)
      const free = idle.filter((m) => own.every((f) => f.matter !== m) && !(wrong?.by === by && wrong.hangs === m))
      const size = plan.band === 3 ? 3 : rng.int(2, 3)
      for (const matter of rng.shuffle(free).slice(0, Math.max(0, size - own.length))) finds.push({ by, bed, matter, lapse: null, so: true })
    }
  }
}

function drawEvening(rng: Rng, plan: Plan): Evening | null {
  const s = sketch(rng, plan)
  if (!s || (plan.lapses.includes('misheard') && !mishear(rng, s))) return null
  for (const lapse of plan.lapses) if (lapse !== 'misheard') plant(rng, s, lapse)
  fill(rng, s)
  const finds = rng.shuffle(s.finds)
  return {
    family: plan.family,
    needs: s.needs,
    right: plan.right,
    slept: s.slept,
    finds: [...finds.filter((f) => f.lapse !== 'quiet'), ...finds.filter((f) => f.lapse === 'quiet')],
    wrong: s.wrong,
    errands: [],
    // One for every bed they know and one for the camp: whoever is asked twice cannot say all they know.
    lamps: perLookout((who) => s.slept.filter((pair) => pair.includes(who)).length + (plan.late ? 0 : 1)),
    late: plan.late,
    kept: plan.lapses.some((lapse) => lapse in KEPT),
    practice: false,
  }
}

/** What a way of playing leaves of an evening. */
function worth(e: Evening, way: (hands: Hands) => void): number {
  const night = freshNight(e, 0)
  way({ e, night: () => night, up: (who, bed) => answer(e, night, who, bed) })
  return drawn(chances(e, night)[e.right])
}

/** Whether a way of playing earns this much on average. Stops as soon as the tries left could change nothing any more. */
function earns(e: Evening, least: number, way: (hands: Hands) => void): boolean {
  let sum = 0
  for (let left = PLAYS - 1; left >= 0 && sum + left + 1 >= least * PLAYS; left--) {
    sum += worth(e, way)
    if (sum >= least * PLAYS) return true
  }
  return false
}

/** Whether an evening tells somebody who listens from somebody who does not. The checks that turn most away come first. */
function tellsApart(rng: Rng, e: Evening): boolean {
  return earns(e, e.late ? 0.55 : 0.9, (hands) => careful(hands, rng, () => true)) && !earns(e, 0.35, (hands) => neverShows(hands, rng))
}

/** Draws evenings until one can tell careful play from thoughtless play. */
function dealEvening(rng: Rng, plan: Plan): Evening {
  let solvable: Evening | null = null
  for (let i = 0; i < DRAWS || !solvable; i++) {
    const e = drawEvening(rng, plan)
    if (!e || worth(e, best) < 1) continue
    if (tellsApart(rng, e)) return e
    solvable ??= e
  }
  return solvable
}

/** Eight things for eight different people, each kind of owner twice. */
function dealErrands(rng: Rng): Errand[][] {
  const scenes = rng.shuffle(Array.from({ length: SCENES }, (_, i) => i))
  const errands = rng.shuffle([...OWNERS, ...OWNERS]).map((owner, i) => ({ ...owner, scene: scenes[i] as number }))
  let next = 0
  return DROPS.map((drops) => errands.slice(next, (next += drops.length)).map((errand, i) => ({ after: drops[i] as number, ...errand })))
}

// Practice ----------------------------------------------------------------------------------------------------------

/** What a lesson is made of: a bed Domino knows to be wrong, the right one, and one Thermos knows to be wrong. */
interface Lesson {
  beds: readonly [Bed, Bed, Bed]
  /** The two needs, then things that concern nobody. */
  matters: readonly Matter[]
}

/** What everybody sees from the head of the stairs: thorn branch in the boat, crab by the lady; or a pillow too few, a rag camel too few. */
const FIRST_LESSON: readonly [Lesson, Lesson] = [
  { beds: [1, 2, 0], matters: [0, 1, 5, 2, 4, 3] },
  { beds: [1, 2, 0], matters: [0, 6, 7, 3, 1, 4] },
]

/** Two lookouts, two guests, three free beds. One find is not so or in doubt, one is kept back. */
function lesson(family: 0 | 1, { beds: [a, right, c], matters }: Lesson, errands: Errand[]): Evening {
  const [p, q, x, y, z, w] = matters as [Matter, Matter, Matter, Matter, Matter, Matter]
  const find = (by: Lookout, bed: Bed, matter: Matter, lapse: Lapse | null = null, so = true): Find => ({ by, bed, matter, lapse, so })
  const heart = family === 0 ? [find(0, right, q, 'unsure', false), find(1, right, x, 'quiet')] : [find(0, right, p, 'unsure'), find(1, right, q, 'quiet')]
  return {
    family,
    needs: [p, q],
    right,
    slept: perBed((bed) => (bed === a || bed === right || bed === c ? [0, 1] : [])),
    finds: [find(0, a, p), find(1, a, y), find(0, c, z), find(1, c, q), find(0, right, w), ...heart],
    wrong: null,
    errands,
    lamps: [6, 6, 0],
    late: false,
    kept: false,
    practice: true,
  }
}

function dealLessons(rng: Rng, family: 0 | 1): Evening[] {
  const first = FIRST_LESSON[family]
  // A hat drops twice: first from somebody who misses it, then from somebody with a new one on their head.
  const hats: Errand[] = [{ after: 1, scene: SCENES, lacks: true, calls: false }, { after: 5, scene: SCENES, lacks: false, calls: true }]
  // Whoever needs another evening finds other things in other beds.
  const needs = rng.shuffle(MATTERS.filter((m) => !first.matters.slice(0, 2).includes(m)))
  const spare = rng.shuffle(first.beds.filter((bed) => bed !== first.beds[1])).map((right, i) => {
    const [a, c] = rng.shuffle(first.beds.filter((bed) => bed !== right)) as [Bed, Bed]
    const own = needs.slice(2 * i, 2 * i + 2)
    return lesson(family, { beds: [a, right, c], matters: [...own, ...rng.shuffle(MATTERS.filter((m) => !own.includes(m)))] }, [])
  })
  return [lesson(family, first, hats), ...spare]
}

export function deal({ seed, band, family, free }: Deal): Form {
  const rng = createRng(seed).fork('heliograph')
  const set = family === 1 ? 1 : 0
  const errands = dealErrands(rng.fork('errands'))
  const evenings = programme({ band, free }).map((lapses, i) => {
    const at = rng.fork(i)
    const e = dealEvening(at, plan(at, { family: set, band, lapses, late: i === LATE }))
    return { ...e, errands: errands[i] ?? [] }
  })
  return { family: set, band, lessons: dealLessons(rng.fork('lessons'), set), evenings }
}
