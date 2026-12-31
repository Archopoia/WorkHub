import { Phrase } from '@/core/schema'
import { day } from '@/i18n/format'
import type { Text } from '@/i18n/text'

/** A value out of a damaged record, if it is still there. */
function dig(raw: unknown, path: readonly string[]): unknown {
  let here = raw
  for (const step of path) {
    if (typeof here !== 'object' || here === null) return undefined
    here = Reflect.get(here, step)
  }
  return here
}

/** Words out of a damaged record, in both languages, or `otherwise` when they are gone too. */
export function wordsIn(raw: unknown, path: readonly string[], otherwise: Text): Text {
  const found = Phrase.safeParse(dig(raw, path))
  if (!found.success) return otherwise
  return typeof found.data === 'string' ? { en: found.data, fr: found.data } : found.data
}

/** A day out of a damaged record, written out in both languages. */
export function dayIn(raw: unknown, path: readonly string[], otherwise: Text): Text {
  const found = dig(raw, path)
  if (typeof found !== 'string' || Number.isNaN(Date.parse(found))) return otherwise
  return { en: day(found, {}, 'en'), fr: day(found, {}, 'fr') }
}
