import { lang, spaced, type Lang, type Text } from './text'

/** Numbers, days and money the way people write them. All of these take the language last and default to the reader's. */

const LOCALE: Record<Lang, string> = { en: 'en-GB', fr: 'fr-FR' }

/** Builds a Text by writing the same thing once per language. */
export function bothWays(write: (language: Lang) => string): Text {
  return { en: write('en'), fr: write('fr') }
}

export function number(value: number, digits = 0, language: Lang = lang()): string {
  return new Intl.NumberFormat(LOCALE[language], { maximumFractionDigits: digits, minimumFractionDigits: digits }).format(value)
}

/** 0.62 as "62%" or « 62 % ». */
export function percent(share: number, language: Lang = lang()): string {
  return language === 'fr' ? spaced('fr', `${number(share * 100, 0, 'fr')} %`) : `${number(share * 100, 0, 'en')}%`
}

/** A calendar day (YYYY-MM-DD) or a moment (ISO 8601), as "Tuesday 3 March". The year appears when it is not `year`. */
export function day(iso: string, options: { year?: number; weekday?: boolean } = {}, language: Lang = lang()): string {
  const plainDay = iso.length === 10
  const date = new Date(plainDay ? `${iso}T12:00:00Z` : iso)
  return new Intl.DateTimeFormat(LOCALE[language], {
    day: 'numeric',
    month: 'long',
    ...(options.weekday ? { weekday: 'long' } : {}),
    ...(options.year === date.getUTCFullYear() ? {} : { year: 'numeric' }),
    ...(plainDay ? { timeZone: 'UTC' } : {}),
  }).format(date)
}

/** A moment with its time of day. */
export function moment(iso: string, language: Lang = lang()): string {
  return new Intl.DateTimeFormat(LOCALE[language], { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
}

const PER: Record<'year' | 'month' | 'day' | 'hour', Text> = {
  year: { en: 'a year', fr: 'par an' },
  month: { en: 'a month', fr: 'par mois' },
  day: { en: 'a day', fr: 'par jour' },
  hour: { en: 'an hour', fr: 'l’heure' },
}

/** "CHF 6,200 to 7,100 a month", « de 6200 à 7100 CHF par mois ». */
export function money(pay: { from: number; to: number; currency: string; per: keyof typeof PER }, language: Lang = lang()): string {
  const amount = (n: number): string => number(n, Number.isInteger(n) ? 0 : 2, language)
  const range = pay.from === pay.to
  if (language === 'fr') return `${range ? amount(pay.from) : `de ${amount(pay.from)} à ${amount(pay.to)}`}\u00a0${pay.currency} ${PER[pay.per].fr}`
  return `${pay.currency}\u00a0${range ? amount(pay.from) : `${amount(pay.from)} to ${amount(pay.to)}`} ${PER[pay.per].en}`
}

/** "about 32 minutes", "about 1 h 10". */
export function duration(minutes: number, language: Lang = lang()): string {
  const m = Math.round(minutes)
  const about = language === 'fr' ? 'environ' : 'about'
  if (m < 60) return `${about} ${m}\u00a0minutes`
  const rest = m % 60
  return `${about} ${Math.floor(m / 60)}\u00a0h${rest ? `\u00a0${String(rest).padStart(2, '0')}` : ''}`
}

/** The same at the start of a sentence. */
export function durationFirst(minutes: number, language: Lang = lang()): string {
  const said = duration(minutes, language)
  return said.charAt(0).toUpperCase() + said.slice(1)
}
