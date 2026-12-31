import { createRng } from '@/core/rng'
import type { Text } from '@/i18n/text'
import type { Station } from '@/stations/contract'
import { edges, picked } from './edges'
import { faultsAt, faultsOf, type After, type Fault } from './faults'
import { AFTER, recovered, shownAround, shownAt, together, type Shown } from './found'
import { crowdsOf, forecasts, hollowOf, put, questions, watched } from './lived'
import { dealtAt, groupsAt, growthOf, practiceAt, twinsOf, versions, type Versions } from './pairs'
import { AS_ASSUMED } from './population'
import { counting, speaks } from './reads'
import { PART_IDS, PARTS, sourceOf, type Again, type Finding, type LabReport, type Outcome, type Pairs, type Part } from './report'
import { shape } from './shape'
import { firstVisits, numbersAt, thingsAt } from './things'
import { worlds } from './worlds'

/**
 * The whole laboratory, one trial after the other. It runs in slices, so that a page can show how far
 * it has come and stop whenever it likes, and it takes the places as they are: a new one is tried like
 * all the others without a change here.
 */

/** What to run. The same order at the same places always gives the same report. */
export interface Order {
  seed: string
  /** Invented people for each place in the largest trials, at least one; the smaller trials take their share of it. With a few dozen the report comes in seconds, and leaves nearly everything open. */
  people: number
  /** Invented people in each of the crowds that live through a year. */
  crowd: number
}

/** How far a run has come, and the question it is working on. */
export interface Progress {
  /** From 0 to 1. */
  done: number
  doing: Text
}

/** Visits each trial asks for: per invented person at every place, and per person of a crowd. Only a page that shows progress needs them. */
const VISITS = { here: 8 + 2 + 14 + 10.5 + 6, crowd: 9 }

/** Runs every trial at every place. */
export function* run(stations: readonly Station[], { seed, people, crowd }: Order): Generator<Progress, LabReport> {
  const rng = createRng(seed)
  const places = stations.filter(speaks)
  const all = people * VISITS.here * places.length + crowd * VISITS.crowd
  const some = Math.max(2, Math.round(people / 2))
  let [visits, invented] = [0, 0]
  function* on<T>(part: Part, of: number, trial: Generator<number, T>): Generator<Progress, T> {
    invented += of
    let step = trial.next()
    while (!step.done) {
      visits += step.value
      yield { done: Math.min(0.99, visits / all), doing: PARTS[part].asks }
      step = trial.next()
    }
    return step.value
  }

  const found = new Map<string, Shown[][][]>()
  const things: LabReport['things'][] = []
  const numbers: LabReport['numbers'][] = []
  const dealt: LabReport['dealt'][] = []
  const twins: Array<{ station: Station; versions: Versions }> = []
  const faults: Array<{ station: Station; found: Record<Fault, After[]> }> = []
  for (const station of places) {
    const own = (trial: string): ReturnType<typeof rng.fork> => rng.fork(`${trial} ${station.id}`)
    found.set(station.id, yield* on('recovered', people, shownAt(station, stations, AS_ASSUMED, AFTER, people, own('recovered'))))
    const firsts = yield* on('things', 2 * people, firstVisits(station, 2 * people, own('things')))
    things.push(thingsAt(station, firsts))
    numbers.push(numbersAt(station, firsts))
    dealt.push(dealtAt(station, firsts))
    twins.push({ station, versions: yield* on('practice', some, versions(station, stations, some, own('twins'))) })
    faults.push({ station, found: yield* on('faults', 2 * some, faultsAt(station, stations, firsts, 2 * some, own('faults'))) })
  }
  const around = yield* on('together', places.length > 1 ? people : 0, shownAround(stations, people, rng.fork('together')))
  const others = yield* on('worlds', some * places.length, worlds(places, stations, some, rng.fork('worlds')))
  const crowds = yield* on('forecasts', 3 * crowd, crowdsOf(stations, crowd, rng.fork('crowds')))
  const answers = put(crowds)

  const parts: Pick<LabReport, Part> = {
    recovered: stations.flatMap((station) => recovered(station, found.get(station.id) ?? [], people)),
    edges: edges([...found.values()]),
    picked: picked([...found.values()], around),
    shape: shape([...places.map((station) => ({ station, after: AFTER, shown: found.get(station.id) ?? [] })), { station: null, after: [around.visits], shown: [around.shown] }], people),
    together: together(around, people),
    things: things.flat(),
    numbers: numbers.flat(),
    worlds: others,
    practice: twins.flatMap((t) => practiceAt(t.station, t.versions)),
    groups: twins.flatMap((t) => groupsAt(t.station, t.versions)),
    dealt: dealt.flat(),
    twins: twinsOf(twins),
    growth: growthOf(twins),
    faults: [...faultsOf(faults, 2 * some), hollowOf(answers, crowd, places)],
    forecasts: forecasts(crowds.usual),
    questions: questions(answers, crowd),
    watch: watched(crowds, stations),
  }
  return {
    seed,
    people: invented,
    visits,
    places: stations.filter((s) => counting(s).length > 0).map((s) => ({ station: s.id, edition: s.edition, name: s.name, numbers: sourceOf(s) })),
    breaks: told(parts, 'breaks', places),
    holds: told(parts, 'holds', places),
    ...parts,
  }
}

const over = ({ told: claimed, real }: Again): number => claimed - real
const uneven = ({ of100 }: Pairs): number => Math.abs(of100.value - 50)

/** How grave each finding is among those of its part, and what it is about when one part speaks about several things. */
const GRAVITY: { [P in Part]: { of(row: LabReport[P][number]): number; about?(row: LabReport[P][number]): string } } = {
  recovered: { of: (r) => Math.max(...r.after.map(over)), about: (r) => (r.after.length === 0 ? 'unread' : 'read') },
  edges: { of: (r) => 1 - Math.min(...r.after.map((a) => a.inside.value)) },
  picked: { of: (r) => 1 - Math.min(...r.after.map((a) => a.inside.value)) },
  shape: { of: (r) => Math.max(...r.after.map((a) => a.sure - a.right.value)) },
  together: { of: (r) => over(r.after) },
  things: { of: (r) => Math.max(...r.asks.map((a) => Math.abs(a.needed.value - a.read))) },
  numbers: { of: (r) => Math.max(...r.off.map((o) => Math.abs(o.guessed.value))) },
  // That places could be hollow is told among the faults; here it is the gravest of the worlds that may well be ours.
  worlds: { of: (r) => (r.world === 'hollow' ? -1 : over(r.after)) },
  practice: { of: (r) => Math.max(...r.skills.map((s) => uneven(s.pairs))) },
  groups: { of: (r) => Math.max(...r.skills.map((s) => uneven(s.pairs))) },
  dealt: { of: (r) => uneven(r.pairs) },
  twins: { of: (r) => uneven(r.pairs), about: (r) => r.twin },
  growth: { of: (r) => r.grew - r.shown.value },
  faults: { of: () => 0, about: (r) => r.fault },
  forecasts: { of: (r) => -r.beyondEase.value, about: (r) => r.kind },
  questions: { of: () => 0 },
  watch: { of: () => 0, about: (r) => r.about },
}

/** The gravest sentence of every part that broke somewhere, or of every one that held everywhere. */
function told(parts: Pick<LabReport, Part>, outcome: Extract<Outcome, 'breaks' | 'holds'>, places: readonly Station[]): LabReport['breaks'] {
  const from = <P extends Part>(part: P): LabReport['breaks'] => {
    const { of, about = () => '' } = GRAVITY[part]
    const rows: Array<LabReport[P][number]> = [...parts[part]]
    return [...new Set(rows.map(about))].flatMap((subject) => {
      const own = rows.filter((r) => about(r) === subject)
      if (outcome === 'holds' && own.some((r) => r.outcome !== 'holds')) return []
      const [gravest] = own.filter((r) => r.outcome === outcome).sort((a, b) => of(b) - of(a))
      return gravest ? [{ part, says: at(gravest, places) }] : []
    })
  }
  return PART_IDS.flatMap((p) => from(p))
}

/** With the name of the place in front, as soon as there are several to confuse. */
function at(finding: Finding, places: readonly Station[]): Text {
  const station = places.length > 1 && 'station' in finding ? places.find((s) => s.id === finding.station) : undefined
  return station ? { en: `${station.name.en}: ${finding.says.en}`, fr: `${station.name.fr} : ${finding.says.fr}` } : finding.says
}
