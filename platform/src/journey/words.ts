import { said, type Phrase } from '@/core/schema'
import { bothWays, day } from '@/i18n/format'
import type { Text } from '@/i18n/text'

/** Several sentences in a row, as one text. */
export function together(sentences: readonly Text[]): Text {
  return { en: sentences.map((s) => s.en).join(' '), fr: sentences.map((s) => s.fr).join(' ') }
}

/** What a House wrote, ready to stand inside a sentence of ours. */
export function theirs(phrase: Phrase): Text {
  return bothWays((language) => said(phrase, language))
}

/** A day or a moment as people write it. The year is left out when it is the same as that of `beside`. */
export function dated(iso: string, beside?: string): Text {
  return bothWays((language) => day(iso, beside ? { year: new Date(beside).getUTCFullYear() } : {}, language))
}
