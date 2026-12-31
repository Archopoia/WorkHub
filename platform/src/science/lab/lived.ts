import type { Rng } from '@/core/rng'
import { trBoth, type Text } from '@/i18n/text'
import type { Station } from '@/stations/contract'
import { SCALES } from '../checks/anyday'
import { foretell, type Foretold } from '../checks/foretell'
import { ratio, sum } from '../checks/numbers'
import { heaps } from '../checks/results'
import { around, type Estimate, type Verdict } from '../checks/verdict'
import { evaluate, REGISTRY, type Answer, type Case } from '../registry'
import type { Study } from '../study'
import { watch } from './monitors'
import { live, type Lived } from './play'
import { AS_ASSUMED, type Habit } from './population'
import { skillsAt } from './reads'
import { brief, gravest, join, lies, of100, ordinary, plain, type LabReport, type Outcome, type Stands } from './report'

/**
 * Whole crowds that live through a year. They show what our forecasts are worth, whether our own
 * registered questions would notice that something is wrong, and what the weekly watch says when many
 * people do not play the way we would like them to.
 */

const WEEKS = 60
/** Out of ten people. Four in ten go about it in another way, which is more than anybody should expect. */
const MIXED: Partial<Record<Habit, number>> = { usual: 6, learner: 1, trainer: 1, sharer: 1, rusher: 1 }

/** The three crowds. */
export interface Crowds {
  usual: Study
  mixed: Study
  hollow: Study
}

/** Lets all three live. Yields the visits that were played. */
export function* crowdsOf(stations: readonly Station[], people: number, rng: Rng): Generator<number, Crowds> {
  const life = { people, weeks: WEEKS }
  const usual = yield* counted(live(stations, life, rng.fork('usual')))
  const mixed = yield* counted(live(stations, { ...life, habits: MIXED }, rng.fork('mixed')))
  const hollow = yield* counted(live(stations, { ...life, world: { ...AS_ASSUMED, hollow: true } }, rng.fork('hollow')))
  return { usual, mixed, hollow }
}

/** A life that says how many visits it took since the last week. */
function* counted(life: Generator<Lived, Study>): Generator<number, Study> {
  let before = 0
  let step = life.next()
  while (!step.done) {
    yield step.value.visits - before
    before = step.value.visits
    step = life.next()
  }
  return step.value
}

const FORECASTS: Record<'again' | 'elsewhere' | 'hardly' | 'ranges', Text> = {
  again: {
    en: 'Before somebody comes back to a place, we write down what we expect. What then happened was {times} times as likely by our forecast as by one that knows nothing of the person, and {ease} times as likely as by one that only knows their ease with games.',
    fr: 'Avant que quelqu’un revienne dans un lieu, nous notons ce que nous attendons. Ce qui s’est passé ensuite était {times} fois plus probable d’après notre prévision que d’après une autre qui ne sait rien de la personne, et {ease} fois plus que d’après une troisième qui ne connaît que son aisance avec les jeux.',
  },
  elsewhere: {
    en: 'Before somebody goes to a place that is new to them, we write down what we expect from what they did elsewhere. What then happened was {times} times as likely by our forecast as by one that knows nothing of the person, and {ease} times as likely as by one that only knows their ease with games.',
    fr: 'Avant que quelqu’un aille dans un lieu nouveau pour lui, nous notons ce que nous attendons d’après ce qui a été fait ailleurs. Ce qui s’est passé ensuite était {times} fois plus probable d’après notre prévision que d’après une autre qui ne sait rien de la personne, et {ease} fois plus que d’après une troisième qui ne connaît que son aisance avec les jeux.',
  },
  hardly: { en: 'That is hardly better than knowing nothing.', fr: 'C’est à peine mieux que de ne rien savoir.' },
  ranges: { en: 'Our ranges should hold 80 of 100 results and held {inside}.', fr: 'Nos fourchettes doivent contenir 80 résultats sur 100 et en ont contenu {inside}.' },
}

/** The ranges we write down before a visit should hold this share of the results, give or take half a step. */
const HELD = [0.75, 0.85] as const
/** A forecast that makes what happens less than a tenth more likely helps nobody to decide anything. */
const HARDLY = 1.1

/** What our forecasts were worth, for people who came back and for people who went somewhere new. */
export function forecasts(study: Study): LabReport['forecasts'] {
  const rows = foretell(study)
  const kinds = new Map<'again' | 'elsewhere', Foretold[]>([['again', rows.filter((r) => !r.fresh)], ['elsewhere', rows.filter((r) => r.fresh && r.visit > 0)]])
  return [...kinds].flatMap(([kind, own]) => {
    const visits = heaps(own, (r) => `${r.person} ${r.visit}`).size
    if (visits < 100) return []
    const perVisit = (of: (r: Foretold) => number): Estimate => {
      const { value, error } = ratio([...heaps(own, (r) => r.person).values()].map((mine) => [sum(mine.map(of)), new Set(mine.map((r) => r.visit)).size]))
      const { low, high } = around(value, error)
      // The things of one visit are told one after the other, so their logs add up to one chance for the whole visit.
      return { value: Math.exp(value), low: Math.exp(low), high: Math.exp(high) }
    }
    const held = ratio([...heaps(own, (r) => r.person).values()].map((mine) => [mine.filter((r) => r.fell > 0.1 && r.fell < 0.9).length, mine.length]))
    const inside = around(held.value, held.error)
    const [times, beyondEase] = [perVisit((r) => r.beyondAverage), perVisit((r) => r.beyondEase)]
    const outcome = gravest([lies(beyondEase, 1, Number.POSITIVE_INFINITY), lies(inside, HELD[0], HELD[1])])
    const says = join(
      trBoth(FORECASTS[kind], { times: plain(times.value, 2), ease: plain(beyondEase.value, 2) }),
      ...(times.high < HARDLY ? [FORECASTS.hardly] : []),
      trBoth(FORECASTS.ranges, { inside: of100(inside.value) }),
    )
    return [{ kind, people: heaps(own, (r) => r.person).size, outcome, says, visits, times: brief(times), beyondEase: brief(beyondEase), inside: brief(inside) }]
  })
}

const STANDS: Record<Stands, Text> = {
  supported: { en: 'it holds', fr: 'cela tient' },
  'not-supported': { en: 'we were wrong', fr: 'nous avions tort' },
  undecided: { en: 'not settled', fr: 'rien n’est tranché' },
  'not-enough-data': { en: 'too few people', fr: 'trop peu de monde' },
  stopped: { en: 'none, because our own check stopped with an error', fr: 'aucune, car notre propre vérification s’est arrêtée sur une erreur' },
}
const ANSWERED = {
  three: {
    en: 'Where the world is as we think, the answer is “{usual}”. Where many train, tell others, hurry or learn, it is “{mixed}”. Where places show no skill at all, it is “{hollow}”.',
    fr: 'Là où le monde est comme nous le pensons, la réponse est « {usual} ». Là où beaucoup s’entraînent, renseignent les autres, se pressent ou apprennent, c’est « {mixed} ». Là où les lieux ne montrent aucune compétence, c’est « {hollow} ».',
  },
  alone: {
    en: 'Only invented people can answer that, because only their skills are known. Their answer is “{usual}”, and it says nothing about real people.',
    fr: 'Seules des personnes inventées peuvent y répondre, car seules leurs compétences sont connues. Leur réponse est « {usual} », et elle ne dit rien des personnes réelles.',
  },
  open: { en: 'This run cannot answer that.', fr: 'Cet essai ne peut pas y répondre.' },
  bar: {
    en: 'So we ask for more than a place can give even where we are right about everything. The thing furthest from it is “{thing}”, with {found}.',
    fr: 'Nous demandons donc plus qu’un lieu ne peut donner, même là où nous avons raison sur tout. La chose la plus loin du compte est « {thing} », avec {found}.',
  },
} satisfies Record<string, Text>

const HOLLOW = {
  what: { en: 'The place shows how well it happens to suit somebody, and no skill at all.', fr: 'Le lieu montre à quel point il convient par hasard à quelqu’un, et aucune compétence.' },
  blind: {
    en: 'With {people} visitors, none of the questions we can put to them notices at {blind} of {all} places. It takes a second place that looks at the same skill.',
    fr: 'Avec {people} personnes en visite, aucune des questions que nous pouvons leur poser ne le remarque dans {blind} lieux sur {all}. Il faut un second lieu qui regarde la même compétence.',
  },
  only: {
    en: 'With {people} visitors, none of the questions we can put to them notices. It takes a second place that looks at the same skill.',
    fr: 'Avec {people} personnes en visite, aucune des questions que nous pouvons leur poser ne le remarque. Il faut un second lieu qui regarde la même compétence.',
  },
  alert: { en: 'With {people} visitors, our own questions notice at every place.', fr: 'Avec {people} personnes en visite, nos propres questions le remarquent dans chaque lieu.' },
  stopped: { en: 'Our own check stopped with an error before any question was answered.', fr: 'Notre propre vérification s’est arrêtée sur une erreur avant de répondre à une seule question.' },
} satisfies Record<string, Text>

/** Our registered questions as three crowds answer them. The last two are asked the way visitors will be, whose skills nobody knows. Null where one of our checks stopped with an error, which leaves every question to that crowd without an answer. */
export interface Put {
  usual: Answer[] | null
  mixed: Answer[] | null
  hollow: Answer[] | null
}

/** Puts every registered question to all three crowds. */
export function put({ usual, mixed, hollow }: Crowds): Put {
  const like = (study: Study): Study => ({ ...study, people: study.people.map(({ truth: _, ...p }) => p) })
  const ask = (study: Study): Answer[] | null => {
    try {
      return evaluate(study).answers
    } catch {
      return null
    }
  }
  return { usual: ask(usual), mixed: ask(like(mixed)), hollow: ask(like(hollow)) }
}

/** What each question answers in each crowd. */
export function questions({ usual, mixed, hollow }: Put, people: number): LabReport['questions'] {
  return REGISTRY.questions.map((question, i) => {
    const stands = (crowd: Answer[] | null): Stands => crowd?.[i]?.status ?? 'stopped'
    const [status, crowded, empty] = [stands(usual), stands(mixed), stands(hollow)]
    // Where the world is as we think, a question that says we were wrong is itself wrong.
    const outcome: Outcome = status === 'supported' ? 'holds' : status === 'not-supported' || status === 'stopped' ? 'breaks' : 'open'
    const kind = question.check === 'recovered' ? 'alone' : [status, crowded, empty].every((s) => s === 'not-enough-data') ? 'open' : 'three'
    const says = [trBoth({ en: '“{asks}”', fr: '« {asks} »' }, { asks: question.asks }), trBoth(ANSWERED[kind], { usual: STANDS[status], mixed: STANDS[crowded], hollow: STANDS[empty] })]
    const off = (c: Case): number => Math.abs((c.answering?.value ?? question.expected) - question.expected)
    const [furthest] = (usual?.[i]?.cases ?? []).filter((c) => c.status === 'not-supported').sort((a, b) => off(b) - off(a))
    if (furthest?.about.name && furthest.answering) says.push(ordinary(trBoth(ANSWERED.bar, { thing: furthest.about.name, found: SCALES[question.kind].told(furthest.answering.value) })))
    return { id: question.id, people, outcome, says: join(...says), usual: status, mixed: crowded, hollow: empty }
  })
}

/** The one fault that no weekly watch can find: places that show no skill. Whether any of our questions gives them away. */
export function hollowOf({ usual, hollow }: Put, people: number, places: readonly Station[]): LabReport['faults'][number] {
  const at = places.map((station) => {
    const mine = skillsAt(station)
    const here = ({ about }: Case): boolean => about.places.some((p) => p.station === station.id) || about.skills.some((s) => mine.includes(s)) || (about.places.length === 0 && about.skills.length === 0)
    const alert = (hollow ?? []).some(({ cases }, i) => usual?.[i]?.status !== 'not-supported' && cases.some((c) => c.status === 'not-supported' && here(c)))
    return { station: station.id, after: [{ newcomers: Math.round(people / WEEKS), found: alert ? 1 : 0, weeks: null }] }
  })
  const blind = at.filter((a) => a.after.every((x) => x.found === 0)).length
  const says = trBoth(HOLLOW[!hollow ? 'stopped' : blind === 0 ? 'alert' : places.length === 1 ? 'only' : 'blind'], { people, blind, all: places.length })
  return { fault: 'hollow', people, trials: 1, stopped: hollow ? 0 : 1, outcome: blind === 0 ? 'holds' : 'breaks', says: join(HOLLOW.what, says), at }
}

type Seen = LabReport['watch'][number]
const HEARD: Record<Verdict, Outcome> = { fine: 'holds', look: 'open', 'not-enough-data': 'open', act: 'breaks' }

const WELL: Record<Seen['about'], Text> = {
  exposure: { en: 'Skills seen through enough sets of rules: {count}.', fr: 'Compétences vues à travers assez de jeux de règles : {count}.' },
  leak: { en: 'Sets of rules with which coming back helps no more than with the others: {count}.', fr: 'Jeux de règles avec lesquels revenir n’aide pas plus qu’avec les autres : {count}.' },
  recall: { en: 'Places where what we take off for coming back is about right: {count}.', fr: 'Lieux où ce que nous retirons parce que quelqu’un revient est à peu près juste : {count}.' },
  weeks: { en: 'Sets of rules with which newcomers do what newcomers always did: {count}.', fr: 'Jeux de règles avec lesquels les personnes nouvelles font ce que les nouvelles ont toujours fait : {count}.' },
}
const COUNT = {
  settled: { en: '{fine} of {all}', fr: '{fine} sur {all}' },
  some: { en: '{fine} of {all}, and it takes more people to say it of {open} more', fr: '{fine} sur {all}, et il faut plus de monde pour le dire de {open} de plus' },
  none: { en: 'it takes more people to say', fr: 'il faut plus de monde pour le dire' },
} satisfies Record<string, Text>

/** What the weekly watch says about the mixed crowd: one sentence for whatever is well, and one more for each thing that is not, or not yet clear. */
export function watched({ mixed }: Crowds, stations: readonly Station[]): LabReport['watch'] {
  const seen = watch(mixed, stations)
  const rows: Array<Seen & { verdict: Verdict }> = [
    ...seen.exposure.map(({ skill, verdict, says, people }) => ({ about: 'exposure' as const, station: null, skill, people, outcome: HEARD[verdict], says, verdict })),
    ...seen.leaks.map(({ station, verdict, says, people }) => ({ about: 'leak' as const, station, skill: null, people, outcome: HEARD[verdict], says, verdict })),
    ...seen.recall.map(({ station, verdict, says, people }) => ({ about: 'recall' as const, station, skill: null, people, outcome: HEARD[verdict], says, verdict })),
    ...seen.weeks.map(({ station, verdict, says, people }) => ({ about: 'weeks' as const, station, skill: null, people, outcome: HEARD[verdict], says, verdict })),
  ]
  return (['exposure', 'leak', 'recall', 'weeks'] as const).flatMap((about) => {
    const own = rows.filter((r) => r.about === about)
    const [fine, open] = [own.filter((r) => r.outcome === 'holds').length, own.filter((r) => r.outcome === 'open').length]
    const settled = own.length - open
    const count = trBoth(COUNT[settled === 0 ? 'none' : open === 0 ? 'settled' : 'some'], { fine, all: settled, open })
    const well: Seen = { about, station: null, skill: null, people: mixed.people.length, outcome: fine === own.length ? 'holds' : 'open', says: trBoth(WELL[about], { count }) }
    const told = own.filter((r) => r.verdict === 'look' || r.verdict === 'act').map(({ verdict: _, ...r }): Seen => ({ ...r, says: ordinary(r.says) }))
    return own.length === 0 ? [] : [well, ...told]
  })
}
