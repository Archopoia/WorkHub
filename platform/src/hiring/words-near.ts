import { phrasesOf } from '@/hiring/lexicon'
import { HINTED, SAID } from '@/hiring/words-skills'
import { TASKS } from '@/hiring/words-tasks'
import { familyOf, isSmall, type Word } from '@/hiring/words-text'
import { FACETS, type FacetId } from '@/science/taxonomy'
import type { Lang } from '@/i18n/text'

/**
 * For a sentence in which no phrase of the tables stands. Its single words still lean somewhere:
 * "nose" and "faults" mostly stand in the rows about finding causes. That is good enough to ask
 * about and never more than that.
 */

/** How often a word stands in the rows of each skill, by its family and, for `x*`, by its beginning. */
type Uses = Map<string, Map<FacetId, number>>

function count(language: Lang): Uses {
  const uses: Uses = new Map()
  for (const { facet, ...row } of [...SAID, ...TASKS, ...HINTED]) {
    for (const { steps } of phrasesOf(row[language], language)) {
      const keys = steps.flatMap((s) => s.forms).flatMap((form) => (form.kind === 'beginning' ? [`${form.value}*`] : form.kind === 'family' ? [form.value] : form.kind === 'exact' ? [familyOf(form.value, language)] : []))
      for (const key of new Set(keys)) {
        const own = uses.get(key) ?? new Map<FacetId, number>()
        uses.set(key, own.set(facet, (own.get(facet) ?? 0) + 1))
      }
    }
  }
  return uses
}

const counted: Partial<Record<Lang, Uses>> = {}
const OFFERED = new Set<FacetId>(FACETS.filter((f) => f.offer !== 'no').map((f) => f.id))
const SHORTEST_BEGINNING = 3
/** A word that stands in one row only says little. */
const DOUBT = 1.5
/** Below this, the words lean nowhere in particular. */
const CLEAR = 0.5
const AT_MOST = 5

/** The skills a sentence may be about, the closest first. Empty when its words say nothing. */
export function nearestSkills(words: readonly Word[], language: Lang): FacetId[] {
  const uses = (counted[language] ??= count(language))
  const leaning = new Map<FacetId, number>()
  const seen = new Set<string>()
  for (const { form, family } of words) {
    if (isSmall(form, language) || seen.has(family[language])) continue
    seen.add(family[language])
    const keys = [family[language], ...Array.from({ length: Math.max(0, form.length - SHORTEST_BEGINNING + 1) }, (_, i) => `${form.slice(0, SHORTEST_BEGINNING + i)}*`)]
    const own = new Map<FacetId, number>()
    for (const key of keys) for (const [facet, n] of uses.get(key) ?? []) own.set(facet, (own.get(facet) ?? 0) + n)
    const all = [...own.values()].reduce((sum, n) => sum + n, 0)
    for (const [facet, n] of own) leaning.set(facet, (leaning.get(facet) ?? 0) + n / (all + DOUBT))
  }
  return [...leaning]
    .filter(([facet, lean]) => OFFERED.has(facet) && lean >= CLEAR)
    .sort((a, b) => b[1] - a[1])
    .slice(0, AT_MOST)
    .map(([facet]) => facet)
}
