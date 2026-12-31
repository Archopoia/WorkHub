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
  return fill(text[lang()], values)
}

/** Same sentence, same values, both languages. */
export function trBoth(text: Text, values: Record<string, string | number | Text>): Text {
  return { en: fillFor('en', text.en, values), fr: fillFor('fr', text.fr, values) }
}

/** Builds a Text from the same string in both languages (names, numbers). */
export function same(value: string): Text {
  return { en: value, fr: value }
}

/** Picks a word by number, for sentences built around counts. */
export function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many
}

function fill(sentence: string, values?: Record<string, string | number | Text>): string {
  return values ? fillFor(lang(), sentence, values) : sentence
}

function fillFor(language: Lang, sentence: string, values: Record<string, string | number | Text>): string {
  return sentence.replace(/\{(\w+)\}/g, (whole, key: string) => {
    const v = values[key]
    if (v === undefined) return whole
    return typeof v === 'object' ? v[language] : String(v)
  })
}
