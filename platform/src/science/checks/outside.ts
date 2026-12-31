import { bothWays, number } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import { observable } from '../calibration'
import type { Belief } from '../gaussian'
import type { Study } from '../study'
import { FACETS, facet, type FacetId } from '../taxonomy'
import { correlated } from './boxes'
import { walk, type Foretold } from './foretell'
import { BACKGROUND } from './groups'
import { inUse, type Numbers } from './mirror'
import { correlation, leastSquares, mean, sum, variance } from './numbers'
import { answer, around, waiting, type Check, type Estimate } from './verdict'

/**
 * What the game says, held against what was measured elsewhere. A place can agree with itself for
 * years and still see something other than its name. Only a known test of the same skill can tell,
 * and only the work itself can tell whether it matters there.
 *
 * A study keeps such measures in `outside`, by name: a known test under the id of its skill
 * ('precision'), the same skill at work as somebody sees it who sees that work ('work.precision'),
 * and a short test of reasoning. Ratings are collected for research and for nothing else.
 */
export const REASONING = 'reasoning'

/** The name of a rating of one skill at work. */
export function atWorkOf(skill: FacetId): string {
  return `work.${skill}`
}

/** Somebody, and what the whole of their record says about them. */
export interface Profiled {
  background: Readonly<Record<string, string>>
  outside: Readonly<Record<string, number>>
  belief: Belief
  /** The skills that at least one thing in the record speaks about. */
  shown: ReadonlySet<string>
  foretold: Foretold[]
}

/** Everybody's record, read once from beginning to end. */
export function profiled(study: Study, numbers: Numbers = inUse): Profiled[] {
  return study.people.map(({ person, visits, background, outside }) => {
    const { belief, foretold } = walk(person, visits, numbers)
    return { background, outside, belief, foretold, shown: new Set(foretold.flatMap((r) => Object.keys(observable(r.observable).loads))) }
  })
}

/** People it takes to tell a relation of .40 from one of .20. */
const KNOWN_FROM = 250
/** People it takes to see a relation of .20 at all, four times out of five. */
const WORK_FROM = 200

/** How closely two rows of numbers go together, and how far each person moves that. */
function relation(x: readonly number[], y: readonly number[]): { value: number; pull: number[] } {
  const value = correlation(x, y)
  const [mx, my, sx, sy] = [mean(x), mean(y), Math.sqrt(variance(x)), Math.sqrt(variance(y))]
  return {
    value,
    pull: x.map((v, i) => {
      const [a, b] = [(v - mx) / sx, ((y[i] as number) - my) / sy]
      return (a * b - (value * (a * a + b * b)) / 2) / x.length
    }),
  }
}

/** What we see of a skill, held against a known test of it and against two things it should not be. */
export interface Known {
  /** How closely what we see goes with a known test of the same skill. */
  test: Estimate
  /** ...with a short test of reasoning, and with hours of play. */
  reasoning: Estimate
  play: Estimate
  /** The first less the larger of the other two. Above nothing, we see the skill more than anything else we know of. */
  ahead: Estimate
}

const KNOWN: Record<'fine' | 'look' | 'act', Text> = {
  fine: {
    en: 'What we see of “{skill}” goes with a known test of it ({test}), more closely than with reasoning ({reasoning}) or hours of play ({play}).',
    fr: 'Ce que nous voyons de « {skill} » va dans le sens d’un test connu de cette compétence ({test}), plus que du raisonnement ({reasoning}) ou des heures de jeu ({play}).',
  },
  look: {
    en: 'What we see of “{skill}” goes with a known test of it at {test}, with reasoning at {reasoning} and with hours of play at {play}. That is too close to say which of them we see.',
    fr: 'Ce que nous voyons de « {skill} » va avec un test connu de cette compétence à {test}, avec le raisonnement à {reasoning} et avec les heures de jeu à {play}. C’est trop proche pour dire laquelle de ces choses nous voyons.',
  },
  act: {
    en: 'What we see of “{skill}” goes less with a known test of it ({test}) than with reasoning ({reasoning}) or hours of play ({play}). It may not carry that name any longer.',
    fr: 'Ce que nous voyons de « {skill} » va moins avec un test connu de cette compétence ({test}) qu’avec le raisonnement ({reasoning}) ou les heures de jeu ({play}). Cela ne peut plus porter ce nom.',
  },
}

/** Every skill of which the study holds a known test. */
export function known(people: readonly Profiled[]): Array<{ skill: FacetId } & Check<Known>> {
  // From the least to the most, in the order of the form.
  const hours = Object.keys(BACKGROUND.gaming.answers)
  return FACETS.filter((f) => people.some((p) => p.outside[f.id] !== undefined)).map((f) => {
    const rows = people.flatMap((p) => {
      const [test, reasoning, play] = [p.outside[f.id], p.outside[REASONING], hours.indexOf(p.background.gaming ?? '')]
      return !p.shown.has(f.id) || test === undefined || reasoning === undefined || play < 0 ? [] : [{ seen: p.belief.mean[f.index] as number, test, reasoning, play }]
    })
    if (rows.length < KNOWN_FROM) return { skill: f.id, ...waiting(rows.length, KNOWN_FROM) }
    const to = (of: 'test' | 'reasoning' | 'play'): ReturnType<typeof relation> => relation(rows.map((r) => r.seen), rows.map((r) => r[of]))
    const [test, reasoning, play] = [to('test'), to('reasoning'), to('play')]
    const other = play.value > reasoning.value ? play : reasoning
    const ahead = around(test.value - other.value, Math.sqrt(sum(test.pull.map((v, i) => (v - (other.pull[i] as number)) ** 2))))
    const range = (r: typeof test): Estimate => correlated(r.value, rows.length)
    const numbers = { test: range(test), reasoning: range(reasoning), play: range(play), ahead }
    const verdict = ahead.high < 0 ? 'act' : ahead.low > 0 && numbers.test.low > 0 ? 'fine' : 'look'
    return { skill: f.id, ...answer(verdict, trBoth(KNOWN[verdict], { skill: facet(f.id).name, test: plain(test.value), reasoning: plain(reasoning.value), play: plain(play.value) }), { have: rows.length, needs: KNOWN_FROM, of: 'people' }, numbers) }
  })
}

/** What we see of a skill, held against what others see of it at work. */
export interface AtWork {
  /** How closely what we see goes with what others see of the same skill at work. */
  work: Estimate
  /** What is left of it between people who reason equally well. */
  beyond: Estimate
}

/** A relation with the work smaller than this is not worth anybody's time. */
const MATTERS = 0.2
/** What has to be left of it between people who reason equally well. Otherwise a short test of reasoning does the same in less time. */
const ADDS = 0.1

const WORKS: Record<'fine' | 'look' | 'borrowed' | 'act', Text> = {
  fine: {
    en: 'In this study, what we see of “{skill}” goes with what others see of it at work ({work}), and still does between people who reason equally well ({beyond}). That may not hold for other jobs.',
    fr: 'Dans cette étude, ce que nous voyons de « {skill} » va dans le sens de ce que d’autres en voient au travail ({work}), y compris entre personnes qui raisonnent aussi bien ({beyond}). Cela peut ne pas valoir pour d’autres métiers.',
  },
  look: {
    en: 'In this study, what we see of “{skill}” goes with what others see of it at work at {work}, and at {beyond} between people who reason equally well. That is not enough to say that it matters in this kind of job.',
    fr: 'Dans cette étude, ce que nous voyons de « {skill} » va avec ce que d’autres en voient au travail à {work}, et à {beyond} entre personnes qui raisonnent aussi bien. Ce n’est pas assez pour dire que cela compte dans ce métier.',
  },
  borrowed: {
    en: 'In this study, what we see of “{skill}” goes with what others see of it at work ({work}). But only {beyond} is left between people who reason equally well. A short test of reasoning may tell as much.',
    fr: 'Dans cette étude, ce que nous voyons de « {skill} » va dans le sens de ce que d’autres en voient au travail ({work}). Mais il n’en reste que {beyond} entre personnes qui raisonnent aussi bien. Un court test de raisonnement en dit peut-être autant.',
  },
  act: {
    en: 'In this study, what we see of “{skill}” hardly goes with what others see of it at work ({work}). It tells nothing about this kind of job.',
    fr: 'Dans cette étude, ce que nous voyons de « {skill} » n’a presque aucun lien avec ce que d’autres en voient au travail ({work}). Cela n’apprend rien sur ce type de métier.',
  },
}

/** Every skill that somebody has rated at work, on people in one kind of job. */
export function atWork(people: readonly Profiled[]): Array<{ skill: FacetId } & Check<AtWork>> {
  return FACETS.filter((f) => people.some((p) => p.outside[atWorkOf(f.id)] !== undefined)).map((f) => {
    const rows = people.flatMap((p) => {
      const [work, reasoning] = [p.outside[atWorkOf(f.id)], p.outside[REASONING]]
      return !p.shown.has(f.id) || work === undefined || reasoning === undefined ? [] : [{ seen: p.belief.mean[f.index] as number, work, reasoning }]
    })
    if (rows.length < WORK_FROM) return { skill: f.id, ...waiting(rows.length, WORK_FROM) }
    const work = correlated(correlation(rows.map((r) => r.seen), rows.map((r) => r.work)), rows.length)
    // What reasoning explains is taken out of both sides first.
    const left = (of: 'seen' | 'work'): number[] => {
      const { b } = leastSquares(rows.map((r) => [1, r.reasoning]), rows.map((r) => r[of]))
      return rows.map((r) => r[of] - (b[0] as number) - (b[1] as number) * r.reasoning)
    }
    const beyond = correlated(correlation(left('seen'), left('work')), rows.length - 1)
    const kind = work.high < MATTERS ? 'act' : work.value < MATTERS ? 'look' : beyond.value >= ADDS && beyond.low > 0 ? 'fine' : 'borrowed'
    const verdict = kind === 'borrowed' ? (beyond.high < ADDS ? 'act' : 'look') : kind
    return { skill: f.id, ...answer(verdict, trBoth(WORKS[kind], { skill: facet(f.id).name, work: plain(work.value), beyond: plain(beyond.value) }), { have: rows.length, needs: WORK_FROM, of: 'people' }, { work, beyond }) }
  })
}

function plain(value: number): Text {
  return bothWays((l) => number(value, 2, l))
}
