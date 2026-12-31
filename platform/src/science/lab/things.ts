import type { Rng } from '@/core/rng'
import { trBoth, type Text } from '@/i18n/text'
import type { Station } from '@/stations/contract'
import { calibrationOf, difficultyAt, type Calibration } from '../calibration'
import { likelihood, mixture, type Numbers } from '../checks/mirror'
import { leastSquares, mean, sum, variance, Z95 } from '../checks/numbers'
import { batches, scored } from '../checks/results'
import { around, type Estimate } from '../checks/verdict'
import type { Observable } from '../evidence'
import { fitObservable, type Sample } from '../fit'
import { learn, logistic, phi } from '../gaussian'
import { newProfile } from '../measure'
import type { StudyVisit } from '../study'
import { facet, FACET_IDS, type FacetId } from '../taxonomy'
import { visit } from './play'
import { arrive, AS_ASSUMED, draw, pairedLuck, type Inhabitant } from './population'
import { claimed, counting, sharesRead, skillsAt } from './reads'
import { brief, gravest, join, lies, of100, plain, short, sourceOf, type LabReport, type Outcome } from './report'

/**
 * Two questions to the single things a place notes. Which skills did the invented people truly need
 * for them? And what do we lose by reading them with numbers that were guessed? Where the skills
 * needed are other ones than those we read, a place speaks about the wrong thing, however well it runs.
 */

/** Somebody's first visit to a place, and everything beside skill that played a part in it. */
export interface First {
  someone: Inhabitant
  visit: StudyVisit
  beside: Map<string, number>
}

/** First visits by new people, everybody next to their mirror image, with bands and sets of rules taking turns. One yield per visit. */
export function* firstVisits(station: Station, people: number, rng: Rng): Generator<number, First[]> {
  const out: First[] = []
  for (let i = 0; i < people; i++) {
    const own = pairedLuck(rng, i)
    const pair = Math.floor(i / 2)
    const someone = draw(`p-lab-${i}`, own)
    const made = visit(someone, AS_ASSUMED, { station, day: 0, band: ([1, 2, 3] as const)[pair % 3] ?? 2, family: Math.floor(pair / 3) % station.families.length }, own)
    // The day is drawn the same way as in the visit itself, so this is the same day.
    const who = arrive(someone, AS_ASSUMED, { station: station.id, day: 0, knows: 0 }, own.fork('day'))
    out.push({ someone, visit: made, beside: new Map(station.observables.map((o) => [o.id, who.behind(o) - skillIn(o, someone)])) })
    yield 1
  }
  return out
}

/** What a thing should ask of somebody, going by what it is said to ask. */
function skillIn(o: Observable, { person }: Inhabitant): number {
  return sum(FACET_IDS.map((f) => (o.loads[f] ?? 0) * person.skill[f]))
}

/** A share this far from the one we read is another skill, and more than a shade. */
const SHADE = 0.15
/** A skill we do not read in a thing is only named when it surely plays a part, and at least this large a one. */
const NAMED = 0.1

/** People for each number that is asked for, below which nothing is said. Somebody and their mirror image are hardly more than one. */
const ENOUGH = 3

/** What one thing asked of the people who met it. */
interface Asked {
  asks: Array<{ skill: FacetId; read: number; needed: Estimate }>
  chances: number
  worth: number
}

/**
 * Which skills moved a result, each held against all the others and against everything beside skill.
 * What lies beside skill counts by one, whatever the thing, and gives the scale. Null when too few met it.
 */
function asked(station: Station, o: Observable, firsts: readonly First[]): Asked | null {
  const rows = firsts.flatMap(({ someone, visit: v, beside }) => {
    const pieces = v.evidence.filter((e) => e.observable === o.id && e.of > 0)
    return pieces.length === 0 ? [] : [{ skill: someone.person.skill, pieces, band: v.deal.band, beside: beside.get(o.id) ?? 0, chances: sum(pieces.map((e) => e.of)) }]
  })
  const bands = ([1, 2, 3] as const).filter((b) => rows.some((r) => r.band === b))
  if (rows.length < ENOUGH * (bands.length + 1 + FACET_IDS.length)) return null
  const { b, se } = leastSquares(
    rows.map((r) => [...bands.map((x) => (r.band === x ? 1 : 0)), r.beside, ...FACET_IDS.map((f) => r.skill[f])]),
    rows.map((r) => sum(r.pieces.map((e) => e.hits)) / r.chances),
  )
  const at = bands.length
  const scale = b[at] ?? 1
  const near = claimed(station)
  const shares = sharesRead(station, rows.flatMap((r) => r.pieces))
  const read = (f: FacetId): number => shares.get(f) ?? 0
  const loads = FACET_IDS.map((skill, k) => ({ skill, load: (b[at + 1 + k] ?? 0) / scale, error: (se[at + 1 + k] ?? 0) / scale }))
    // Twenty-five skills are asked about at once, so one that the place never speaks about has to stand out more clearly.
    .filter(({ skill, load, error }) => read(skill) > 0 || (Math.abs(load) > NAMED && Math.abs(load) > (near.includes(skill) ? 2.5 : 4) * error))
  const all = sum(loads.map((l) => Math.abs(l.load)))
  const asks = loads.map(({ skill, load, error }) => ({ skill, read: read(skill), needed: { value: Math.abs(load) / all, low: Math.max(0, Math.abs(load) - Z95 * error) / all, high: Math.min(1, (Math.abs(load) + Z95 * error) / all) } }))

  // Judged by the skills they truly needed, do whole visits differ by more than as many separate chances would?
  const standing = rows.map((r) => r.beside + sum(loads.map((l) => l.load * r.skill[l.skill])))
  const fitted = fitObservable(o, rows.flatMap((r, i): Sample[] => r.pieces.map((e) => ({ level: e.level, u: standing[i] ?? 0, hits: e.hits, of: e.of }))), 'simulated', rows.length)
  const luck = rows.map((r, i) => {
    const parts = r.pieces.map((e) => ({ ...e, p: o.guess + (1 - o.guess) * logistic(fitted.slope * ((standing[i] ?? 0) - difficultyAt(fitted, e.level))) }))
    return { off: sum(parts.map((e) => e.hits - e.of * e.p)) ** 2, usual: sum(parts.map((e) => e.of * e.p * (1 - e.p))) }
  })
  const chances = mean(rows.map((r) => r.chances))
  return { asks, chances, worth: Math.min(chances, (chances * sum(luck.map((l) => l.usual))) / sum(luck.map((l) => l.off))) }
}

const SAYS: Record<Outcome | 'item' | 'lumps' | 'numbers', Text> = {
  holds: { en: 'Everything noted here asked the invented people for the skills we read in it.', fr: 'Tout ce qui est noté ici demandait aux personnes inventées les compétences que nous y lisons.' },
  open: { en: 'In “{thing}” we read {read}. The invented people needed {needed}, and it takes more of them to be sure.', fr: 'Dans « {thing} », nous lisons {read}. Il fallait aux personnes inventées {needed}, et il faut plus de monde pour en être sûrs.' },
  breaks: { en: 'In “{thing}” we read {read}. The invented people needed {needed}.', fr: 'Dans « {thing} », nous lisons {read}. Il fallait aux personnes inventées {needed}.' },
  item: { en: '{share}% “{skill}”', fr: '{share} % de « {skill} »' },
  lumps: { en: 'In a visit “{thing}” gives {chances} chances. They go together, and count for about {worth}.', fr: 'Par visite, « {thing} » donne {chances} occasions. Elles vont ensemble, et comptent pour environ {worth}.' },
  numbers: {
    en: 'With our first guesses, somebody exactly in the middle of “{skill}” seems to be ahead of {guessed} of 100 people. With numbers learned from other invented people it is {learned}, and 50 is right.',
    fr: 'Avec nos premières estimations, une personne exactement au milieu pour « {skill} » semble devant {guessed} personnes sur 100. Avec des nombres appris d’autres personnes inventées, c’est {learned}, et 50 est juste.',
  },
}

function list(items: ReadonlyArray<{ skill: FacetId; share: number }>): Text {
  const each = items.filter((i) => i.share >= 0.005).sort((a, b) => b.share - a.share).map((i) => trBoth(SAYS.item, { share: of100(i.share), skill: facet(i.skill).name }))
  const last = each.at(-1)
  if (!last || each.length === 1) return last ?? { en: '', fr: '' }
  return { en: `${each.slice(0, -1).map((t) => t.en).join(', ')} and ${last.en}`, fr: `${each.slice(0, -1).map((t) => t.fr).join(', ')} et ${last.fr}` }
}

/** Every thing that counts at a place, with the skills it truly asked for. The sentence is about the one that is furthest from what we read in it, and about the one whose chances stand and fall together most. */
export function thingsAt(station: Station, firsts: readonly First[]): LabReport['things'] {
  const found = counting(station).flatMap((o) => {
    const one = asked(station, o, firsts)
    return one ? [{ ...one, o, outcome: gravest(one.asks.map((a) => lies(a.needed, a.read - SHADE, a.read + SHADE))) }] : []
  })
  const outcome = gravest(found.map((f) => f.outcome))
  const off = ({ asks }: Asked): number => Math.max(...asks.map((a) => Math.abs(a.needed.value - a.read)))
  const [worst] = found.filter((f) => f.outcome === outcome).sort((a, b) => off(b) - off(a))
  if (!worst) return []
  const says = trBoth(SAYS[outcome], { thing: worst.o.name, read: list(worst.asks.map((a) => ({ skill: a.skill, share: a.read }))), needed: list(worst.asks.map((a) => ({ skill: a.skill, share: a.needed.value }))) })
  const [lumped] = found.filter((f) => f.worth < 0.9 * f.chances).sort((a, b) => a.worth / a.chances - b.worth / b.chances)
  return [{
    station: station.id, people: firsts.length, outcome,
    says: lumped ? join(says, trBoth(SAYS.lumps, { thing: lumped.o.name, chances: plain(lumped.chances), worth: plain(lumped.worth) })) : says,
    each: found.map(({ o, outcome: own, asks, chances, worth }) => ({
      observable: o.id, outcome: own, asks: asks.map((a) => ({ skill: a.skill, read: short(a.read), needed: brief(a.needed) })), chances: short(chances), worth: short(worth),
    })),
  }]
}

/** An error of everybody at once that is smaller than this is left alone: it moves nobody past more than two people in a hundred. */
const SMALL = 0.05

/** How far everybody is shown too high or too low at one place, with the numbers we guessed and with learned ones. Half of the people teach, the other half are read. The sentence is about the skill that is furthest off. */
export function numbersAt(station: Station, firsts: readonly First[]): LabReport['numbers'] {
  // Nobody is parted from their mirror image.
  const half = 2 * Math.floor(firsts.length / 4)
  const teachers = firsts.slice(0, half)
  const readers = firsts.slice(half)
  const start = new Map(station.observables.map((o): [string, Calibration] => [o.id, { observable: o.id, source: 'assumed', n: 0, ...o.start }]))
  const taught = new Map(station.observables.map((o): [string, Calibration] => [o.id, fitObservable(o, teachers.flatMap(({ someone, visit: v, beside }) => {
    const u = (beside.get(o.id) ?? 0) + skillIn(o, someone)
    return v.evidence.filter((e) => e.observable === o.id && e.of > 0).map((e) => ({ level: e.level, u, hits: e.hits, of: e.of }))
  }), 'simulated', half)]))
  const from = (numbers: ReadonlyMap<string, Calibration>): Numbers => (id) => numbers.get(id) ?? calibrationOf(id)
  const before = readers.map((f) => believed(f.visit, from(start)))
  const after = readers.map((f) => believed(f.visit, from(taught)))
  const off = skillsAt(station).map((skill) => {
    // Everybody together stands exactly in the middle, so the middle of what we show is the error itself.
    const shift = (seen: readonly Float64Array[]): Estimate => {
      const at = (i: number): number => seen[i]?.[facet(skill).index] ?? 0
      const pairs = Array.from({ length: Math.floor(seen.length / 2) }, (_, k) => (at(2 * k) + at(2 * k + 1)) / 2)
      return brief(around(mean(pairs), Math.sqrt(variance(pairs) / pairs.length)))
    }
    return { skill, guessed: shift(before), learned: shift(after) }
  })
  const inUse = sourceOf(station) === 'assumed' ? 'guessed' : 'learned'
  const [worst] = [...off].sort((a, b) => Math.abs(b[inUse].value) - Math.abs(a[inUse].value))
  if (!worst) return []
  const seems = ({ value }: Estimate): Text => of100(phi(value))
  return [{
    station: station.id, people: readers.length,
    outcome: gravest(off.map((o) => lies(o[inUse], -SMALL, SMALL))),
    says: trBoth(SAYS.numbers, { skill: facet(worst.skill).name, guessed: seems(worst.guessed), learned: seems(worst.learned) }),
    off,
  }]
}

/** What one visit makes us believe about somebody nobody knew before, read with some numbers. */
function believed(v: StudyVisit, numbers: Numbers): Float64Array {
  const { belief } = newProfile()
  for (const [id, pieces] of scored(v.evidence)) {
    const { along, shift } = mixture(id, v.station, v.familiar)
    learn(belief, along, likelihood(id, numbers, batches(pieces), shift))
  }
  return belief.mean
}
