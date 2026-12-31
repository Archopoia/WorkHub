import { spaced, trIn, type Text } from '@/i18n/text'
import { useLang } from '@/ui/hooks'

/**
 * Something to read: a sentence of ours in both languages, or words that already are in the reader's
 * language, such as a name or what `said()` returns.
 */
export type Words = Text | string

/** Turns Words into what is shown. Everything in the kit that takes Words goes through it. */
export function useWords(): (words: Words) => string {
  const lang = useLang()
  return (words) => (typeof words === 'string' ? spaced(lang, words) : trIn(lang, words))
}
