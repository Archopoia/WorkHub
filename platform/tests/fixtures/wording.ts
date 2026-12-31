import type { Text } from '@/i18n/text'

/** What is wrong with the way a sentence of ours is typed, or with its words. For tests that walk through every sentence of a module. */

/** Words the platform has promised never to use about people, in both languages. */
const PROMISED: Text = {
  en: 'emotion\\w*|stress\\w*|anxi\\w*|frustrat\\w*|moods?|calm\\w*|composure|honest\\w*|integrity|personalit\\w*|potentials?|talent\\w*|culture fit|fit score|match|rank\\w*|top candidate|intelligen\\w*|IQ|resilien\\w*|agil\\w*|weak\\w*|poor\\w*|fail\\w*|cheat\\w*|suspicious\\w*|scientifically validated|unbiased|predict\\w*',
  fr: 'émotion\\p{L}*|stress\\p{L}*|anxi\\p{L}*|frustr\\p{L}*|humeurs?|calmes?|sang-froid|honnête\\p{L}*|intégrité|personnalités?|potentiels?|talent\\p{L}*|compatibilité culturelle|classements?|meilleur candidat|intelligen\\p{L}*|QI|résilien\\p{L}*|agil\\p{L}*|faibles?|faiblesse\\p{L}*|échecs?|échou\\p{L}*|trich\\p{L}*|suspect\\p{L}*|scientifiquement validé\\p{L}*|sans biais|prédi\\p{L}*',
}
const words = (list: string): RegExp => new RegExp(`(?<!\\p{L})(?:${list})(?!\\p{L})`, 'iu')
const NEVER = { en: words(PROMISED.en), fr: words(PROMISED.fr) }

/** Every fault in both languages, as a list that should be empty. */
export function faults({ en, fr }: Text): string[] {
  const found = (name: string, pattern: RegExp, text: string): string[] => {
    const hit = pattern.exec(text)
    return hit ? [`${name} (${hit[0]}): ${text}`] : []
  }
  return [
    ...[en, fr].flatMap((text) => [
      ...found('empty', /^\s*$/, text),
      ...found('sign', /['"!—]|\u00a0|\u202f| {2}|\.\.\.|^\s|\s$/, text),
      ...found('placeholder without a value', /undefined|NaN|\[object/, text),
    ]),
    // An ordinary space stands before the signs that French sets apart; the page makes it one that never breaks.
    ...found('French space', /[^ ][;:?»%](?!\d)|«[^ ]/, fr),
    ...found('English space', / [;:?%]|[«»]/, en),
    ...found('promised word', NEVER.en, en),
    ...found('promised word', NEVER.fr, fr),
  ]
}

/** Numbers that stand in one language only. "4,900" and « 4900 » are the same number, and so are "6:15" and « 6 h 15 ». */
export function otherNumbers({ en, fr }: Text): string[] {
  const numbers = (text: string): string => (text.replace(/(\d),(?=\d{3})/g, '$1').match(/\d+/g) ?? []).map(Number).toSorted((a, b) => a - b).join(' ')
  return numbers(en) === numbers(fr) ? [] : [`other numbers in French: ${en} | ${fr}`]
}

/** Every pair of sentences somewhere in a value, with the way to it. */
export function textsIn(value: unknown, at = ''): Array<{ at: string; text: Text }> {
  if (typeof value !== 'object' || value === null) return []
  if ('en' in value && 'fr' in value && typeof value.en === 'string' && typeof value.fr === 'string') return [{ at, text: { en: value.en, fr: value.fr } }]
  return Object.entries(value).flatMap(([key, inner]) => textsIn(inner, `${at}/${key}`))
}
