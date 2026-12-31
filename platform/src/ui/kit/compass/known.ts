import type { Text } from '@/i18n/text'
import type { FacetId } from '@/science/taxonomy'

/** How much is known about a skill of the person who plays. Only 'range' and 'point' have a band to draw; 'facts' never gets one. */
export type SkillState = 'not-visited' | 'facts' | 'too-early' | 'range' | 'point'

/** One skill as the compass and the tree show it. A skill that is left out counts as not visited. */
export interface SkillSeen {
  facet: FacetId
  state: SkillState
  /** How many places have looked at it. */
  places: number
  /** The band as `facetStanding` gives it, in its own unit. Null while it is too early. */
  band: { mean: number; low: number; high: number } | null
}

/** Where 'about as often' ends, in the unit of `facetStanding`. */
const EDGE = 0.5

/**
 * A band in words, without a number: whether things came off less often, as often or more often than
 * we expect from somebody who is new to these places. A wide band says all of those.
 */
export function bandInWords({ low, high }: { low: number; high: number }): Text {
  const from = part(low)
  const to = part(high)
  if (from === 'less' && to === 'more') return { en: 'Still wide open: less often, as often or more often than we expect of a newcomer', fr: 'Encore tout ouvert : moins souvent, aussi souvent ou plus souvent que ce qu’on attend de quelqu’un qui découvre ces lieux' }
  if (to === 'less') return { en: 'Came off less often than we expect of a newcomer', fr: 'Réussi moins souvent que ce qu’on attend de quelqu’un qui découvre ces lieux' }
  if (from === 'less') return { en: 'Came off as often as we expect of a newcomer, or less often', fr: 'Réussi aussi souvent que ce qu’on attend de quelqu’un qui découvre ces lieux, ou moins souvent' }
  if (from === 'more') return { en: 'Came off more often than we expect of a newcomer', fr: 'Réussi plus souvent que ce qu’on attend de quelqu’un qui découvre ces lieux' }
  if (to === 'more') return { en: 'Came off as often as we expect of a newcomer, or more often', fr: 'Réussi aussi souvent que ce qu’on attend de quelqu’un qui découvre ces lieux, ou plus souvent' }
  return { en: 'Came off about as often as we expect of a newcomer', fr: 'Réussi à peu près aussi souvent que ce qu’on attend de quelqu’un qui découvre ces lieux' }
}

function part(value: number): 'less' | 'same' | 'more' {
  return value < -EDGE ? 'less' : value > EDGE ? 'more' : 'same'
}

/** What is known about a skill, in one sentence. */
export function knownAbout(skill: SkillSeen | undefined): Text {
  if (!skill || skill.state === 'not-visited') return { en: 'Not visited', fr: 'Pas visité' }
  if (skill.state === 'facts') return { en: 'Told in counts, without a band', fr: 'Dit en chiffres, sans bande' }
  if (skill.state === 'too-early' || !skill.band) return { en: 'Too early to say', fr: 'Trop tôt pour le dire' }
  return bandInWords(skill.band)
}
