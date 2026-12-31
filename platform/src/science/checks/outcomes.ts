import { bothWays, number } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import type { StationId } from '../evidence'
import { phi } from '../gaussian'
import type { Study } from '../study'
import { groupings, versus, type Grouping, type Versus } from './groups'
import { bothTails, logGamma, mean, variance, Z95 } from './numbers'
import { countedVisits, heaps, type Result } from './results'
import { answer, around, waiting, type Check, type Estimate } from './verdict'
import type { Noted } from './within'

/**
 * What comes out in the end for each group: how far apart their results are, and how often people
 * were invited after a human decision. Told by place, over all Houses together, never for one House
 * or one person. A light starts an inquiry and proves nothing. A light that stays off clears nobody.
 */

/** With fewer people in a group, one alarm in five and more would be false. */
const PER_GROUP = 200
/** Four fifths, after the American guidelines of 1978. A rule of thumb, and never told without its range and its test. */
const FIFTHS = 0.8
/** A distance between averages that lights up. */
const APART = 0.35

/** Two shares held against each other: the ratio with its range, and the chance of such a difference if there were none. */
export function twoShares(yes: number, of: number, theirYes: number, theirOf: number): { ratio: Estimate; chance: number } {
  // A group of whom nobody was invited has no ratio with a range, so half a person is added on every side (Haldane).
  const more = yes === 0 ? 0.5 : 0
  const [a, n, b, m] = [yes + more, of + 2 * more, theirYes + more, theirOf + 2 * more]
  const value = a / n / (b / m)
  const reach = Math.exp(Z95 * Math.sqrt(1 / a - 1 / n + 1 / b - 1 / m))
  const both = (yes + theirYes) / (of + theirOf)
  const least = Math.min(both, 1 - both) * Math.min(of, theirOf)
  return {
    ratio: { value, low: value / reach, high: value * reach },
    chance: least < 5 ? exact(yes, of - yes, theirYes, theirOf - theirYes) : bothTails((yes / of - theirYes / theirOf) / Math.sqrt(both * (1 - both) * (1 / of + 1 / theirOf))),
  }
}

/** Fisher's exact test: the chance of a table at least this uneven, for counts too small for anything else. */
export function exact(a: number, b: number, c: number, d: number): number {
  const ways = (n: number): number => logGamma(n + 1)
  const [row, other, column, all] = [a + b, c + d, a + c, a + b + c + d]
  const log = (x: number): number => ways(row) + ways(other) + ways(column) + ways(all - column) - ways(all) - ways(x) - ways(row - x) - ways(column - x) - ways(other - column + x)
  let sum = 0
  for (let x = Math.max(0, column - other); x <= Math.min(row, column); x++) if (log(x) <= log(a) + 1e-7) sum += Math.exp(log(x))
  return Math.min(1, sum)
}

const INVITED: Record<'fine' | 'small' | 'look' | 'act', Text> = {
  fine: {
    en: 'Of 100 people who came through this place, {theirs} were invited among {group}, and {best} among {others}. That is more than four fifths, so no light goes on. It does not prove that all is fair.',
    fr: 'Sur 100 personnes passées par ce lieu, {theirs} ont été invitées parmi {group}, et {best} parmi {others}. C’est plus de quatre cinquièmes : aucun voyant ne s’allume. Cela ne prouve pas que tout est juste.',
  },
  small: {
    en: 'Of 100 people who came through this place, {theirs} were invited among {group}, and {best} among {others}. That is more than four fifths, but too steady to be chance. An inquiry begins.',
    fr: 'Sur 100 personnes passées par ce lieu, {theirs} ont été invitées parmi {group}, et {best} parmi {others}. C’est plus de quatre cinquièmes, mais trop régulier pour être le hasard. Une enquête commence.',
  },
  look: {
    en: 'Of 100 people who came through this place, {theirs} were invited among {group}, and {best} among {others}. That is less than four fifths. It can still be chance, and an inquiry begins.',
    fr: 'Sur 100 personnes passées par ce lieu, {theirs} ont été invitées parmi {group}, et {best} parmi {others}. C’est moins de quatre cinquièmes. Ce peut encore être le hasard, et une enquête commence.',
  },
  act: {
    en: 'Of 100 people who came through this place, {theirs} were invited among {group}, and {best} among {others}. That is less than four fifths, and more than chance gives. This place does not serve in hiring again until an inquiry has found the cause.',
    fr: 'Sur 100 personnes passées par ce lieu, {theirs} ont été invitées parmi {group}, et {best} parmi {others}. C’est moins de quatre cinquièmes, et plus que ce que donne le hasard. Ce lieu ne sert plus au recrutement tant qu’une enquête n’a pas trouvé la cause.',
  },
}

/** The name under which a study keeps whether somebody was invited: 1 or 0. */
export const INVITATION = 'invited'

/** How often each group was invited after passing through a place, against the group that was invited most. Places from which nobody was invited have nothing to compare. */
export function invitations(study: Study): Array<{ station: StationId } & Versus & Check<{ ratio: Estimate; chance: number }>> {
  const seats = study.people.flatMap(({ visits, background, outside }) => {
    const invited = outside[INVITATION]
    return invited === undefined ? [] : [...heaps(countedVisits(visits), (v) => v.station).values()].map((own) => ({ station: (own[0] as (typeof visits)[number]).station, conditions: (own[0] as (typeof visits)[number]).conditions, background, invited: invited > 0 }))
  })
  return groupings(seats).flatMap((grouping) =>
    [...heaps(seats, (s) => s.station).values()].flatMap((here) => {
      const { station } = here[0] as (typeof seats)[number]
      const groups = split(here, grouping).map(([group, own]) => ({ group, of: own.length, yes: own.filter((s) => s.invited).length }))
      const best = highest(groups, (g) => g.yes / g.of)
      return groups.flatMap((g) => {
        if (g === best || best.yes === 0) return []
        const what = { station, ...versus(grouping, g.group, best.group) }
        const least = Math.min(g.of, best.of)
        if (least < PER_GROUP) return [{ ...what, ...waiting(least, PER_GROUP, 'group', g.of + best.of) }]
        const { ratio, chance } = twoShares(g.yes, g.of, best.yes, best.of)
        const kind = ratio.value < FIFTHS ? (chance < 0.05 ? 'act' : 'look') : chance < 0.05 ? 'small' : 'fine'
        const of100 = (share: number): Text => bothWays((l) => number(100 * share, 0, l))
        const says = trBoth(INVITED[kind], { group: what.group.called, others: what.against.called, theirs: of100(g.yes / g.of), best: of100(best.yes / best.of) })
        return [{ ...what, ...answer(kind === 'small' ? 'look' : kind, says, { have: least, needs: PER_GROUP, of: 'group' }, { ratio, chance }, g.of + best.of) }]
      })
    }),
  )
}

const DISTANCE: Record<'fine' | 'look' | 'act', Text> = {
  fine: {
    en: '{Group} and {others} get similar results here: in 100 pairs, one person from each group, the first group is ahead {ahead} times. No light goes on, which does not prove that all is fair.',
    fr: 'Les résultats se ressemblent ici entre {group} et {others} : sur 100 paires, une personne de chaque groupe, le premier groupe est devant {ahead} fois. Aucun voyant ne s’allume, ce qui ne prouve pas que tout est juste.',
  },
  look: {
    en: 'Results here differ between {group} and {others}: in 100 pairs, one person from each group, the first group is ahead only {ahead} times. An inquiry begins. It may be a true difference in skill, chance, or the place.',
    fr: 'Les résultats diffèrent ici entre {group} et {others} : sur 100 paires, une personne de chaque groupe, le premier groupe n’est devant que {ahead} fois. Une enquête commence. Ce peut être un vrai écart de compétence, le hasard ou le lieu.',
  },
  act: {
    en: 'Results here surely differ between {group} and {others}: in 100 pairs, one person from each group, the first group is ahead only {ahead} times. Without a proven link to the work, this place leaves hiring and stays open for free play.',
    fr: 'Les résultats diffèrent nettement ici entre {group} et {others} : sur 100 paires, une personne de chaque groupe, le premier groupe n’est devant que {ahead} fois. Sans lien démontré avec le travail, ce lieu quitte le recrutement et reste ouvert au jeu libre.',
  },
}

/** How far apart the averages of two groups are, in standard deviations, with its range. */
export function distance(a: readonly number[], b: readonly number[]): Estimate {
  const [n, m] = [a.length, b.length]
  const d = (mean(a) - mean(b)) / Math.sqrt((variance(a) * (n - 1) + variance(b) * (m - 1)) / (n + m - 2))
  return around(d, Math.sqrt(1 / n + 1 / m + (d * d) / (2 * (n + m))))
}

/** How far apart the groups are in what is noted at a place, against the group that does best there. */
export function distances(results: readonly Result[]): Array<Noted & Versus & Check<{ apart: Estimate }>> {
  const first = results.filter((r) => r.first)
  return groupings(first).flatMap((grouping) =>
    [...heaps(first, (r) => `${r.observable}@${r.edition}`).values()].flatMap((rows) => {
      const { station, edition, observable } = rows[0] as Result
      const groups = split(rows, grouping).map(([group, own]) => ({ group, of: own.length, at: own.map((r) => r.at) }))
      const best = highest(groups, (g) => mean(g.at))
      return groups.flatMap((g): Array<Noted & Versus & Check<{ apart: Estimate }>> => {
        if (g === best) return []
        const what = { station, edition, observable, ...versus(grouping, g.group, best.group) }
        const least = Math.min(g.of, best.of)
        if (least < PER_GROUP) return [{ ...what, ...waiting(least, PER_GROUP, 'group', g.of + best.of) }]
        const apart = distance(g.at, best.at)
        const verdict = apart.value >= -APART ? 'fine' : apart.high < -APART ? 'act' : 'look'
        const group = what.group.called
        const says = trBoth(DISTANCE[verdict], { group, Group: { en: `${group.en.charAt(0).toUpperCase()}${group.en.slice(1)}`, fr: group.fr }, others: what.against.called, ahead: bothWays((l) => number(100 * phi(apart.value / Math.SQRT2), 0, l)) })
        return [{ ...what, ...answer(verdict, says, { have: least, needs: PER_GROUP, of: 'group' }, { apart }, g.of + best.of) }]
      })
    }),
  )
}

function split<T extends Parameters<Grouping['of']>[0]>(rows: readonly T[], grouping: Grouping): Array<[string, T[]]> {
  return [...heaps(rows.filter((r) => grouping.of(r) !== null), (r) => String(grouping.of(r)))]
}

/** The group that does best, among those large enough to say so. */
function highest<G extends { of: number }>(groups: readonly G[], of: (g: G) => number): G {
  const large = groups.filter((g) => g.of >= PER_GROUP)
  return (large.length > 0 ? large : groups).reduce((a, b) => (of(b) > of(a) ? b : a))
}
