import { z } from 'zod'
import { Both } from '@/core/schema'
import { bothWays, number } from '@/i18n/format'
import type { Text } from '@/i18n/text'
import type { Station } from '@/stations/contract'
import { calibrationOf } from '../calibration'
import type { Estimate } from '../checks/verdict'
import { FacetSchema, StationSchema } from '../schema'
import { counting } from './reads'

/**
 * What the laboratory found, as one object that can be stored and shown. Every finding says in a
 * sentence what happened, how many invented people stand behind it, and whether we kept what we
 * promise. Nothing here is about real people.
 */

/** Kept, broken, or too close to call with these many people. */
export const OUTCOMES = ['holds', 'open', 'breaks'] as const
export type Outcome = (typeof OUTCOMES)[number]

/** A number and the range that would hold the truth 95 times out of 100. */
const Between = z.object({ value: z.number(), low: z.number(), high: z.number() })
/** The same in the file. There are more than a thousand of them, so it only holds the three numbers. */
const Range = z.codec(z.tuple([z.number(), z.number(), z.number()]), Between, {
  decode: ([value, low, high]) => ({ value, low, high }),
  encode: ({ value, low, high }): [number, number, number] => [value, low, high],
})

/** What every finding has. */
const Finding = z.object({
  outcome: z.enum(OUTCOMES),
  says: Both,
  /** Invented people behind it. */
  people: z.int().min(0),
})
export type Finding = z.infer<typeof Finding>

/** How well a skill was found again, next to what the platform says about itself. The file holds the numbers in this order. */
const Again = z.codec(
  z.tuple([z.int().min(1), Range, z.number(), z.number(), Range]),
  z.object({
    /** Visits that had counted by then. */
    visits: z.int().min(1),
    /** How closely what we show follows the true skill, from 0 to 1. */
    follows: Between,
    /** Share of the differences between people that is real: as we claim it, and in truth. */
    told: z.number(),
    real: z.number(),
    /** Share of the bands on the sheet that hold the true skill. We promise .8. */
    inside: Between,
  }),
  {
    decode: ([visits, follows, told, real, inside]) => ({ visits, follows, told, real, inside }),
    encode: ({ visits, follows, told, real, inside }): [number, Estimate, number, number, Estimate] => [visits, follows, told, real, inside],
  },
)
export type Again = z.infer<typeof Again>

/** What became of many stories in which one thing was wrong at one place. The file holds the numbers in this order. */
const Told = z.codec(
  z.tuple([z.int(), z.number(), z.number().nullable()]),
  z.object({
    /** People who are new, each week. */
    newcomers: z.int(),
    /** Share of the stories in which it was found. Where nothing is wrong, the share that raised an alarm all the same. */
    found: z.number(),
    /** The usual number of weeks until then: null when it was found in half of them or less. */
    weeks: z.number().nullable(),
  }),
  {
    decode: ([newcomers, found, weeks]) => ({ newcomers, found, weeks }),
    encode: ({ newcomers, found, weeks }): [number, number, number | null] => [newcomers, found, weeks],
  },
)
export type Told = z.infer<typeof Told>

/** Two versions of the same people, with one thing changed. */
const Pairs = z.object({
  /** How far the first version is shown ahead of the second, in standard deviations. */
  lead: Range,
  /** The same as pairs of people of equal skill: how many times in 100 the first is shown ahead. 50 is fair. */
  of100: Range,
})
export type Pairs = z.infer<typeof Pairs>

/** Where a registered question stands, or that our own check stopped with an error on the way to the answer. */
const Stands = z.enum(['supported', 'not-supported', 'undecided', 'not-enough-data', 'stopped'])
export type Stands = z.infer<typeof Stands>

/** Every finding about one skill at one place starts with these. */
const Here = Finding.extend({ station: StationSchema, skill: FacetSchema })

/** Everything that is tried, in the order in which it is told. */
export const PART_IDS = ['recovered', 'edges', 'picked', 'shape', 'together', 'things', 'numbers', 'worlds', 'practice', 'groups', 'dealt', 'twins', 'growth', 'faults', 'forecasts', 'questions', 'watch'] as const
export type Part = (typeof PART_IDS)[number]

/** Where a finding that speaks for a whole part stands in that part. `headlines` makes sentences of them. */
const Headline = z.object({ part: z.enum(PART_IDS), row: z.int().min(0) })
export type Headline = z.infer<typeof Headline>

/** The whole report. `z.encode` makes it ready for the file, and `parse` reads it from there. */
export const LabReport = z.object({
  /** The same seed, the same places and the same number of people give the same report. */
  seed: z.string().min(1),
  /** Everybody who was invented for this run, and all the visits they made. */
  people: z.int().min(1),
  visits: z.int().min(1),
  /** The places as they were when they were tried, and where their numbers came from. See `changedSince`. */
  places: z.array(z.object({ station: StationSchema, edition: z.int().min(1), name: Both, numbers: z.enum(['assumed', 'simulated', 'human']) })),
  /** Where it breaks, and what held everywhere: the gravest finding of each part. */
  breaks: z.array(Headline),
  holds: z.array(Headline),

  /** Each skill a place says it looks at, after 1, 2, 4 and 8 visits to that place alone. Without numbers where nothing there is read for it. */
  recovered: z.array(Here.extend({ after: z.array(Again) })),
  /** The same visits again, for the people who are truly far from the middle of a skill and for those who are close to it, over all skills and places. What holds on average need not hold for them. */
  edges: z.array(
    Finding.extend({
      who: z.enum(['ahead', 'middle', 'behind']),
      /** Of how many in 100 people they are ahead on average, in truth and by what we show, and the share of their bands that hold the true skill. */
      after: z.array(z.object({ visits: z.int().min(1), truly: z.number(), shown: z.number(), inside: Range })),
    }),
  ),
  /** The other way round: the tenth of all people whom we show furthest ahead in a skill. How many of them truly are ahead of the middle, how many truly belong to that tenth, and how many of their bands hold the true skill. */
  picked: z.array(Finding.extend({ seen: z.enum(['one-place', 'every-place']), after: z.array(z.object({ visits: z.int().min(1), ahead: Range, among: Range, inside: Range })) })),
  /** One person, two skills: how often the one we show higher truly is higher, and how often our own numbers say so. At every place that looks at several skills, and, under no place, after one visit to each of them. */
  shape: z.array(Finding.extend({ station: StationSchema.nullable(), after: z.array(z.object({ visits: z.int().min(1), right: Range, sure: z.number() })) })),
  /** Each skill after one visit to every place. Empty as long as there is one place. */
  together: z.array(Finding.extend({ skill: FacetSchema, places: z.array(StationSchema), after: Again })),
  /** What each thing noted at a place truly asked for, next to what we read it as, in shares that add up to 1. */
  things: z.array(
    Finding.extend({
      station: StationSchema,
      each: z.array(
        z.object({
          observable: z.string(),
          outcome: z.enum(OUTCOMES),
          asks: z.array(z.object({ skill: FacetSchema, read: z.number(), needed: Range })),
          /** Chances it gives in one visit, and how many separate ones they are worth. */
          chances: z.number(),
          worth: z.number(),
        }),
      ),
    }),
  ),
  /** How far everybody is shown too high or too low at each place, in standard deviations: with the numbers we guessed, and with those learned from invented people. */
  numbers: z.array(Finding.extend({ station: StationSchema, off: z.array(z.object({ skill: FacetSchema, guessed: Range, learned: Range })) })),
  /** What the bands and the certainty are worth when the world is not as we think, and how far everybody is shown too high or too low. The first world is as we think. */
  worlds: z.array(Finding.extend({ world: z.string(), after: Again, off: Range })),
  /** In how many of 100 pairs of equal skill somebody who trained at the place is shown ahead of somebody who is new, skill by skill: with our correction, without it, and with the best of four visits. 50 is fair. */
  practice: z.array(Finding.extend({ station: StationSchema, skills: z.array(z.object({ skill: FacetSchema, ahead: Range, uncorrected: Range, best: Range })) })),
  /** In how many of 100 pairs of equal skill somebody who plays a lot is shown ahead of somebody who hardly plays. */
  groups: z.array(Finding.extend({ station: StationSchema, skills: z.array(z.object({ skill: FacetSchema, ahead: Range })) })),
  /** Newcomers of equal skill who were dealt different rules: the two sets that lie furthest apart at each place that has several. */
  dealt: z.array(Here.extend({ pairs: Pairs })),
  /** The same person twice, with something changed that is not a skill. */
  twins: z.array(Finding.extend({ twin: z.enum(['trainer', 'told', 'rusher', 'more-gain', 'no-gain']), pairs: Pairs })),
  /** A year in which every skill truly grew, and how much of that the sheet shows after four visits, both in standard deviations. */
  growth: z.array(Finding.extend({ grew: z.number(), shown: Range })),
  /** Faults we put in on purpose, one at a time and at every place, and whether our own watch found them within half a year. */
  faults: z.array(
    Finding.extend({
      fault: z.string(),
      trials: z.int(),
      /** Share of the trials in which a check of ours stopped with an error instead of answering. */
      stopped: z.number(),
      at: z.array(z.object({ station: StationSchema, after: z.array(Told) })),
    }),
  ),
  /** What our forecasts were worth. */
  forecasts: z.array(
    Finding.extend({
      kind: z.enum(['again', 'elsewhere']),
      visits: z.int(),
      /** How many times as likely our forecast made what then happened as one that knows nothing of the person, and as one that knows only their ease with games. */
      times: Range,
      beyondEase: Range,
      /** Share of the results inside the range that should hold 80 of 100. */
      inside: Range,
    }),
  ),
  /**
   * Our own registered questions, by the names they have in the registry, put to three crowds: one that
   * is exactly as we think, one in which many train, tell others, hurry or learn, and one whose places
   * show no skill at all. A question that answers the last two like the first cannot tell them apart.
   */
  questions: z.array(Finding.extend({ id: z.string(), usual: Stands, mixed: Stands, hollow: Stands })),
  /** What the weekly watch says about the crowd in which many train, tell others, hurry or learn. */
  watch: z.array(Finding.extend({ about: z.enum(['exposure', 'leak', 'recall', 'weeks']), station: StationSchema.nullable(), skill: FacetSchema.nullable() })),
})
export type LabReport = z.infer<typeof LabReport>

/** The findings that speak for the whole report, in sentences that stand alone: the name of the place comes in front as soon as there are several to confuse. */
export function headlines(report: LabReport, which: 'breaks' | 'holds'): Array<Finding & Headline> {
  const several = new Set(report.recovered.map((r) => r.station)).size > 1
  return report[which].flatMap(({ part, row }) => {
    const found = report[part][row]
    if (!found) return []
    const place = several && 'station' in found ? report.places.find((p) => p.station === found.station)?.name : undefined
    const says = place ? { en: `${place.en}: ${found.says.en}`, fr: `${place.fr} : ${found.says.fr}` } : found.says
    return [{ part, row, outcome: found.outcome, people: found.people, says }]
  })
}

/** What each part asks, as a heading, and how the answer was found. */
export const PARTS: Record<Part, { asks: Text; how: Text }> = {
  recovered: {
    asks: { en: 'Do we find a skill again that we put in?', fr: 'Retrouvons-nous une compétence que nous y avons mise ?' },
    how: {
      en: 'Invented people with known skills visit one place up to eight times. We take two of them at random, again and again, and look whether the one we show ahead truly is ahead. Tossing a coin would be right in 50 of 100 pairs. Every visit asks about everything the place looks at, while a job asks about a few skills only.',
      fr: 'Des personnes inventées, aux compétences connues, visitent un lieu jusqu’à huit fois. Nous en prenons deux au hasard, encore et encore, et regardons si celle que nous montrons devant l’est vraiment. Tirer à pile ou face donnerait raison dans 50 paires sur 100. Chaque visite porte sur tout ce que le lieu regarde, alors qu’un poste ne porte que sur quelques compétences.',
    },
  },
  edges: {
    asks: { en: 'Do our bands hold for people far from the middle?', fr: 'Nos bandes tiennent-elles pour les personnes loin du milieu ?' },
    how: {
      en: 'The same visits again, with only some of the people. As long as we know little about somebody, we show them near the middle. That is right for most people, and wrong for those who are far from it.',
      fr: 'Les mêmes visites encore, avec une partie des personnes seulement. Tant que nous savons peu de quelqu’un, nous montrons cette personne près du milieu. C’est juste pour la plupart, et faux pour celles qui en sont loin.',
    },
  },
  picked: {
    asks: { en: 'Are the people we show furthest ahead truly ahead?', fr: 'Les personnes que nous montrons le plus loin devant le sont-elles vraiment ?' },
    how: { en: 'Whoever looks for somebody will look first at those we show furthest ahead. We take ten of every hundred, and look where they truly stand.', fr: 'Qui cherche quelqu’un regarde d’abord les personnes que nous montrons le plus loin devant. Nous en prenons dix sur cent, et regardons où elles se trouvent vraiment.' },
  },
  shape: {
    asks: { en: 'Do we know what one person does best?', fr: 'Savons-nous ce qu’une personne fait le mieux ?' },
    how: { en: 'The other questions compare people. This one compares two skills of the same person, and asks whether the one we show higher truly is the higher one.', fr: 'Les autres questions comparent des personnes. Celle-ci compare deux compétences de la même personne, et demande si celle que nous montrons plus haut l’est vraiment.' },
  },
  together: {
    asks: { en: 'Do several places together find more?', fr: 'Plusieurs lieux ensemble en trouvent-ils davantage ?' },
    how: { en: 'Invented people visit every place once, and we take two of them at random as before.', fr: 'Des personnes inventées visitent chaque lieu une fois, et nous en prenons deux au hasard comme avant.' },
  },
  things: {
    asks: { en: 'Does each thing we note ask for the skill we read in it?', fr: 'Chaque chose que nous notons demande-t-elle la compétence que nous y lisons ?' },
    how: { en: 'We look at which of their skills truly made a difference to each result. For each place we tell the thing that is furthest from what we read in it.', fr: 'Nous regardons lesquelles de leurs compétences ont vraiment compté pour chaque résultat. Pour chaque lieu, nous donnons la chose la plus éloignée de ce que nous y lisons.' },
  },
  numbers: {
    asks: { en: 'What do our first guesses do?', fr: 'Que changent nos premières estimations ?' },
    how: { en: 'Before anybody has played, we have to guess how hard each thing is. The same visits are read with these guesses and with numbers learned from other invented people. For each place we tell the skill that is furthest off.', fr: 'Avant la première partie, nous devons estimer la difficulté de chaque chose. Les mêmes visites sont lues avec ces estimations, puis avec des nombres appris d’autres personnes inventées. Pour chaque lieu, nous donnons la compétence pour laquelle l’erreur est la plus grande.' },
  },
  worlds: {
    asks: { en: 'What if the world is not as we think?', fr: 'Et si le monde n’est pas comme nous le pensons ?' },
    how: { en: 'Much of what we take for granted was read in other people’s studies. Here it is wrong on purpose, one thing at a time.', fr: 'Une grande part de ce que nous tenons pour acquis vient d’études menées par d’autres. Ici, c’est faux exprès, une chose à la fois.' },
  },
  practice: {
    asks: { en: 'Does training at a place put somebody ahead?', fr: 'S’entraîner dans un lieu donne-t-il de l’avance ?' },
    how: { en: 'Every invented person plays twice with the same luck: once as a newcomer, and once after five earlier visits. For each place we tell the skill for which the difference is largest.', fr: 'Chaque personne inventée joue deux fois avec la même chance : une fois comme nouvelle venue, une fois après cinq visites. Pour chaque lieu, nous donnons la compétence pour laquelle l’écart est le plus grand.' },
  },
  groups: {
    asks: { en: 'Do people with the same skills get the same result?', fr: 'À compétences égales, le résultat est-il égal ?' },
    how: {
      en: 'Every invented person plays twice with the same skills and the same luck: once as somebody who plays video games a lot, and once as somebody who hardly does. As long as no place shows ease with games by itself, we take part of it for skill. For each place we tell the skill for which the difference is largest.',
      fr: 'Chaque personne inventée joue deux fois avec les mêmes compétences et la même chance : une fois comme quelqu’un qui joue beaucoup aux jeux vidéo, une fois comme quelqu’un qui n’y joue presque pas. Tant qu’aucun lieu ne montre à part l’aisance avec les jeux, nous en prenons une partie pour de la compétence. Pour chaque lieu, nous donnons la compétence pour laquelle l’écart est le plus grand.',
    },
  },
  dealt: {
    asks: { en: 'Does it matter which rules somebody is dealt?', fr: 'Le tirage des règles change-t-il le résultat ?' },
    how: {
      en: 'A place has several sets of rules, and the draw decides who gets which. We compare newcomers of equal skill who were dealt different ones, and tell the largest difference at each place.',
      fr: 'Un lieu a plusieurs jeux de règles, et le tirage décide de qui reçoit lequel. Nous comparons des personnes nouvelles, de même compétence, qui en ont reçu de différents, et donnons le plus grand écart de chaque lieu.',
    },
  },
  twins: {
    asks: { en: 'What else moves a result without any skill?', fr: 'Qu’est-ce qui déplace encore un résultat sans aucune compétence ?' },
    how: { en: 'Every invented person plays twice with the same skills and the same luck, and one other thing is changed.', fr: 'Chaque personne inventée joue deux fois avec les mêmes compétences et la même chance, et une seule autre chose change.' },
  },
  growth: {
    asks: { en: 'Does the sheet show that somebody has learned?', fr: 'La feuille montre-t-elle que quelqu’un a appris ?' },
    how: { en: 'Every invented person lives through the same year twice: once with skills that grow, and once without.', fr: 'Chaque personne inventée vit deux fois la même année : une fois avec des compétences qui progressent, une fois sans.' },
  },
  faults: {
    asks: { en: 'Do we notice when something goes wrong?', fr: 'Remarquons-nous quand quelque chose se dérègle ?' },
    how: { en: 'We put in one fault at a time, tell many stories of the months that follow, and count how often our own watch notices.', fr: 'Nous introduisons un seul défaut à la fois, racontons de nombreuses fois les mois qui suivent, et comptons combien de fois notre propre surveillance le remarque.' },
  },
  forecasts: {
    asks: { en: 'What are our forecasts worth?', fr: 'Que valent nos prévisions ?' },
    how: { en: 'A crowd of invented people lives through a year. Before every visit we write down what we expect.', fr: 'Une foule de personnes inventées vit une année. Avant chaque visite, nous notons ce que nous attendons.' },
  },
  questions: {
    asks: { en: 'Would our own questions notice if we were wrong?', fr: 'Nos propres questions remarqueraient-elles une erreur de notre part ?' },
    how: {
      en: 'The questions we registered for real visitors are put to three crowds of invented people. Some of them take more people, more places, or something that only real people can bring.',
      fr: 'Les questions que nous avons enregistrées pour de vraies personnes sont posées à trois foules de personnes inventées. Certaines demandent plus de monde, plus de lieux, ou ce que seules des personnes réelles peuvent apporter.',
    },
  },
  watch: {
    asks: { en: 'What does the weekly watch say about a mixed crowd?', fr: 'Que dit la surveillance de chaque semaine sur une foule mêlée ?' },
    how: { en: 'In this crowd, four in ten people train on purpose, tell others, hurry or learn.', fr: 'Dans cette foule, quatre personnes sur dix s’entraînent exprès, renseignent les autres, se pressent ou apprennent.' },
  },
}

/** Places that are new, dealt by other rules or read with other numbers than when the laboratory last ran. What it says about them is out of date. Where nothing counts there is nothing to try. */
export function changedSince(report: Pick<LabReport, 'places'>, stations: readonly Station[]): Station[] {
  return stations.filter((s) => {
    const then = report.places.find((p) => p.station === s.id)
    return counting(s).length > 0 && (!then || then.edition !== s.edition || then.numbers !== sourceOf(s))
  })
}

/** Where the numbers of a place come from: the least sure of them decides. */
export function sourceOf(station: Station): LabReport['places'][number]['numbers'] {
  const all = counting(station).map((o) => calibrationOf(o.id).source)
  return all.includes('assumed') ? 'assumed' : all.includes('simulated') ? 'simulated' : 'human'
}

/**
 * So many things are tried at once that every twentieth would seem to break by luck alone. So a break
 * has to be clear by half as much again as the range that is shown: luck does that once in some 600 times.
 */
const CLEARLY = 1.5
const surely = ({ value, low, high }: Estimate): { least: number; most: number } => ({ least: value - CLEARLY * (value - low), most: value + CLEARLY * (high - value) })

/** Whether a range lies where it should: all of it inside, clearly outside, or neither. */
export function lies(found: Estimate, from: number, to: number): Outcome {
  if (found.low >= from && found.high <= to) return 'holds'
  const { least, most } = surely(found)
  return most < from || least > to ? 'breaks' : 'open'
}

/** We may be a little surer than we are right, and never by this much. */
const MUCH = 0.1

/** Whether we are right as often as our own numbers say. */
export function earned(sure: number, right: Estimate): Outcome {
  if (sure > surely(right).most) return 'breaks'
  return sure - right.low <= MUCH ? 'holds' : 'open'
}

/** The gravest of several outcomes. */
export function gravest(outcomes: readonly Outcome[]): Outcome {
  return outcomes.includes('breaks') ? 'breaks' : outcomes.includes('open') ? 'open' : 'holds'
}

/** Three digits are more than anybody needs, and keep the file small. */
export function short(value: number): number {
  return Number((Math.round(value * 1000) / 1000).toPrecision(3)) || 0
}

/** A range with short numbers. */
export function brief({ value, low, high }: Estimate): Estimate {
  return { value: short(value), low: short(low), high: short(high) }
}

/** Several sentences as one text. */
export function join(...parts: readonly Text[]): Text {
  return { en: parts.map((p) => p.en).join(' '), fr: parts.map((p) => p.fr).join(' ') }
}

/** A share as a whole number out of 100, for a sentence that says what it is out of. */
export function of100(share: number): Text {
  return plain(100 * share)
}

/** Our other pages keep a sign and its number on one line with spaces that never break. What is stored has ordinary ones, and the page that shows it makes them right. */
export function ordinary({ en, fr }: Text): Text {
  const plainly = (sentence: string): string => sentence.replace(/[\u00a0\u202f]/g, ' ')
  return { en: plainly(en), fr: plainly(fr) }
}

/** A number the way each language writes it. */
export function plain(value: number, digits = 0): Text {
  // Rounded first, so that nothing is ever told as minus nothing.
  const rounded = Number(value.toFixed(digits)) || 0
  return bothWays((l) => number(rounded, digits, l))
}
