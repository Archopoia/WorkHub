import { trBoth, type Text } from '@/i18n/text'
import type { StationId, VisitConditions } from '../evidence'
import { wilson } from '../interval'
import type { Study } from '../study'
import { heaps } from './results'
import { answer, share, waiting, type Check, type Estimate } from './verdict'

/**
 * Do people know what a place asks of them before anything is noted? Whoever is still guessing at
 * the rules shows how clear the place is, and nothing about themselves. Asked in each language on
 * its own, because a place may be clear in one and dark in the other.
 */

const NEEDS = 30
/** Newcomers who show in the practice that they know what is asked. */
const CLEAR = 0.8
/** The range has to stay above this before a place is called clear. */
const SURELY = 0.65

const SAYS: Record<'fine' | 'look' | 'act', Text> = {
  fine: {
    en: 'Before anything was noted, {share} of the newcomers who play in {lang} had shown that they knew what this place asks. It takes {bar}.',
    fr: 'Avant que quoi que ce soit ne soit noté, {share} des nouveaux venus qui jouent en {lang} avaient montré qu’ils savaient ce que ce lieu demande. Il en faut {bar}.',
  },
  look: {
    en: 'So far, {share} of the newcomers who play in {lang} have shown that they knew what this place asks. It takes {bar}, and we cannot say yet whether the place gets there.',
    fr: 'Pour l’instant, {share} des nouveaux venus qui jouent en {lang} ont montré qu’ils savaient ce que ce lieu demande. Il en faut {bar}, et nous ne pouvons pas encore dire si le lieu y arrive.',
  },
  act: {
    en: 'Only {share} of the newcomers who play in {lang} knew what this place asks, and it takes {bar}. The place has to explain itself better. Until then it says nothing about anybody.',
    fr: 'Seuls {share} des nouveaux venus qui jouent en {lang} savaient ce que ce lieu demande, et il en faut {bar}. Le lieu doit mieux s’expliquer. D’ici là, il ne dit rien de personne.',
  },
}

const LANGUAGE: Record<VisitConditions['lang'], Text> = { en: { en: 'English', fr: 'anglais' }, fr: { en: 'French', fr: 'français' } }

/** Every place in every language, on people who had never been there. Visits that did not count are looked at too: most of them did not count because of this. */
export function grasped(study: Study): Array<{ station: StationId; edition: number; lang: VisitConditions['lang'] } & Check<{ knew: Estimate }>> {
  const first = study.people.flatMap(({ visits }) => {
    const seen = new Set<StationId>()
    return visits.slice().sort((a, b) => a.day - b.day || a.index - b.index).filter((v) => {
      const fresh = !seen.has(v.station)
      seen.add(v.station)
      return fresh && (v.conditions.grasp === 'shown' || v.conditions.grasp === 'missed')
    })
  })
  return [...heaps(first, (v) => `${v.station}@${v.edition}:${v.conditions.lang}`).values()].map((own) => {
    const { station, edition, conditions } = own[0] as (typeof first)[number]
    const what = { station, edition, lang: conditions.lang }
    if (own.length < NEEDS) return { ...what, ...waiting(own.length, NEEDS) }
    const shown = own.filter((v) => v.conditions.grasp === 'shown').length
    const knew: Estimate = { value: shown / own.length, ...wilson(shown, own.length) }
    const verdict = knew.high < CLEAR ? 'act' : knew.value >= CLEAR && knew.low > SURELY ? 'fine' : 'look'
    return { ...what, ...answer(verdict, trBoth(SAYS[verdict], { share: share(knew.value), bar: share(CLEAR), lang: LANGUAGE[conditions.lang] }), { have: own.length, needs: NEEDS, of: 'people' }, { knew }) }
  })
}
