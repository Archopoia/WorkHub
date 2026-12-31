import { createStore } from 'zustand/vanilla'

/** Every sentence a person reads exists in both languages, side by side. */
export interface Text {
  en: string
  fr: string
}

export type Lang = keyof Text

const KEY = 'workhub.lang'

function firstLang(): Lang {
  try {
    const saved = globalThis.localStorage?.getItem(KEY)
    if (saved === 'en' || saved === 'fr') return saved
  } catch {
    // Storage can be blocked; the browser language is a fine guess.
  }
  return globalThis.navigator?.language?.toLowerCase().startsWith('fr') ? 'fr' : 'en'
}

export const langStore = createStore<{ lang: Lang }>(() => ({ lang: firstLang() }))

export function setLang(lang: Lang): void {
  langStore.setState({ lang })
  try {
    globalThis.localStorage?.setItem(KEY, lang)
  } catch {
    // Not being remembered is acceptable.
  }
  if (typeof document !== 'undefined') document.documentElement.lang = lang
}

export function lang(): Lang {
  return langStore.getState().lang
}

/** The sentence in the current language, with {placeholders} filled in. */
export function tr(text: Text, values?: Record<string, string | number | Text>): string {
  return trIn(lang(), text, values)
}

/** The sentence in a given language, ready to be shown. */
export function trIn(language: Lang, text: Text, values?: Record<string, string | number | Text>): string {
  return spaced(language, values ? fillFor(language, text[language], values) : text[language])
}

/**
 * French puts a space before ; : ! ? % and inside guillemets, and a line must never break there.
 * Authors type ordinary spaces; this makes them the right ones.
 */
export function spaced(language: Lang, sentence: string): string {
  if (language !== 'fr') return sentence
  return sentence
    .replace(/[ \u00a0\u202f]([;!?»%€])/g, '\u202f$1')
    .replace(/[ \u00a0\u202f]:/g, '\u00a0:')
    .replace(/«[ \u00a0\u202f]?/g, '«\u202f')
}

/** Same sentence, same values, both languages. */
export function trBoth(text: Text, values: Record<string, string | number | Text>): Text {
  return { en: fillFor('en', text.en, values), fr: fillFor('fr', text.fr, values) }
}

/** Builds a Text from the same string in both languages (names, numbers). */
export function same(value: string): Text {
  return { en: value, fr: value }
}

/** Picks a word by number. English says "0 places", French says « 0 lieu ». */
export function plural(n: number, one: string, many: string, language: Lang = 'en'): string {
  return n === 1 || (language === 'fr' && Math.abs(n) < 2) ? one : many
}

function fillFor(language: Lang, sentence: string, values: Record<string, string | number | Text>): string {
  return sentence.replace(/\{(\w+)\}/g, (whole, key: string) => {
    const v = values[key]
    if (v === undefined) return whole
    return typeof v === 'object' ? v[language] : String(v)
  })
}
