import type { Phrase } from '@/core/schema'
import { trBoth, type Lang, type Text } from '@/i18n/text'
import { NEAR_A_GROUND, NO_REASON, NOT_TO_RATE, RULES, type Rule, type Said } from './guards-words'
import { welcomesEverybody } from './words-company'
import { languageOf, sentencesOf, wordsOf } from './words-text'

/**
 * Finds the words of guards-words.ts in a text, and only where they say who is wanted or ask about
 * somebody's life. What describes customers, children in a class or a herd is left alone.
 */

/** Something that is missing or wrong, with what to write instead. */
export interface Finding {
  /** The part of a job it is about, such as 'needs.0.task'. Empty when a text was checked on its own. */
  where: string
  /** The words it is about, as they were typed. Null when something is missing. */
  words: string | null
  /** What is wrong, and what to write instead. */
  why: Text
  /** Nothing goes online with it. Everything else is advice. */
  stops: boolean
}

/** Whether a text says who is wanted, or only what the work is like. A description of the work is not read as a list of wishes. */
export type About = 'person' | 'work'

const LETTER = '[\\p{L}\\p{N}]'
const APART = '[^\\p{L}\\p{N}.!?]+'

/** In the tables one blank stands for any number of them. */
const compile = (source: string, flags: string): RegExp => new RegExp(source.replaceAll(' ?', ' *').replace(/ (?!\*)/g, ' +'), flags)
const wherever = (source: string): RegExp => compile(`(?<!${LETTER})(?:${source})(?!${LETTER})`, 'gu')
const within = (source: string): RegExp => compile(source, 'u')

const SEEKS: Record<Lang, string> = {
  en: [
    "(?:we|i)(?: are| am|'re|'m)?(?: (?:now|currently|urgently|also|always|still|only|really))*(?: (?:looking|searching) for| look for| need| seek(?:ing)?| want| hir(?:e|ing)| recruit(?:ing)?| expect| prefer| would like(?= an? | some| two ))",
    '^(?:(?:now|currently|urgently|urgent|also) )*(?:looking for|searching for|seeking|hiring|recruiting|wanted|needed|required|preferably|ideally|need|must(?: be| have)?)',
    '(?:is|are)(?: (?:now|currently|urgently|also))* (?:looking for|seeking|hiring|recruiting|after)',
    '(?:ideal|right|perfect|successful|suitable) (?:candidate|applicant|person|employee|colleague)s?(?: (?:is|are|must be|should be|will be|would be))?',
    '(?:candidates?|applicants?|you|they|she|he|person) (?:must|should|have to|has to|need to|needs to)(?: ideally)?(?: be| have)?|(?:candidates?|applicants?) needs?',
    '(?:job|position|role|work|post) (?:is |would |would be |can be )?(?:suits?|(?:ideal|perfect|suitable|reserved|right|made|nice|good|great) for)',
    '^(?:would |will |can )?(?:suits?|(?:be )?(?:ideal|perfect|suitable|reserved|good|nice|great) for)',
  ].join('|'),
  fr: [
    "(?:nous|on|je|j')(?: \\w+)? ?(?:recherch|cherch|recrut|engag|embauch|souhait|voul|veut|veux|aimer|prefer|attend)\\w*",
    '^(?!(?:vous|tu|ils?|elles?) )(?:\\w+ ){0,4}(?:re)?cherch(?:e|ent|ons)',
    '(?:recrut|embauch|engag)(?:e|ons|ent)',
    "(?:besoin|a la recherche) d(?:e|(?='))",
    '(?:vous (?:devez|devrez)|il faut|doit)(?: etre| avoir)?',
    '(?:candidate?|collegue|personne|profil|collaborat\\w+) (?:ideale?|recherchee?|souhaitee?)(?: est| sera| doit etre)?',
    '^(?:idealement|de preference|profil|uniquement)',
    '(?:poste|emploi|travail|place|metier) (?:est |serait |irait |va )?(?:ideale?|parfaite?|reservee?|convient|conviendrait|adaptee?|faite?|bien) (?:pour|aux?|a)',
    '^(?:(?:ideale?|parfaite?|reservee?|bien) (?:pour|aux?|a)|convien(?:t|drait) (?:aux?|a|pour))',
  ].join('|'),
}

/** After these words somebody else is meant: a teacher for young children, a guide who works with old people. */
const TURNS: Record<Lang, string> = {
  en: 'for|with|who|whom|whose|that|which|to|of|in|at|from|by|about|among|around|near|like|where|when|because|so|if|as|against|between|into|on|over|under|than',
  fr: 'pour|avec|qui|que|qu|dont|chez|aupres|parmi|de|d|du|a|au|aux|dans|en|sur|sous|par|comme|quand|lorsque|car|afin|contre|entre|sans',
}

/** Words that can stand between "you are" or the start of a title and what is asked of the person. */
const LEADS: Record<Lang, string> = {
  en: 'a|an|the|one|two|very|quite|also|preferably|ideally|and|or|new|good|nice|motivated|dynamic|energetic|friendly|reliable|smart|fit|strong|healthy|single|attractive|enthusiastic|passionate|ambitious|full|part|time|experienced|junior|person|somebody|someone|candidate|applicant|man|woman|be',
  fr: "une?|la|le|l|des|tres|aussi|et|ou|plutot|idealement|de preference|motivee?s?|dynamiques?|energiques?|serieu(?:x|se)s?|nouve(?:au|lle)|bon|bonne|jolie?|petite?|personne|quelqu'un|candidate?|homme|femme|etre",
}

/** With one of these a line is a sentence. Without, it is a title or a list of wishes. */
const VERBS: Record<Lang, string> = {
  en: "i|we|you|he|she|they|it|is|are|am|was|were|has|have|had|do|does|did|will|would|can|could|may|might|shall|there|(?<=')(?:re|s|ll|ve|m)",
  fr: 'je|j|nous|vous|il|elle|on|ils|elles|est|sont|etait|etaient|ont|avez|avons|etes|sommes|sera|serez|seront|peut|peuvent|pouvez|doit|doivent|devez|font|faites|va|vont|allez|qui|que|qu|se|s|ne|n',
}

/** Asked with a question mark, or as "tell us ..." and « indiquez ... ». */
const ASKS: Record<Lang, string> = {
  en: '\\?\\s*$|^(?:please )?(?:tell|write|state|describe|indicate|give|say|specify|mention)(?![\\p{L}\\p{N}])',
  fr: "\\?\\s*$|^(?:merci d(?:e |')|veuillez )?(?:indiqu|decri|parl|precis|donn|racont|dit|ecri|mentionn)\\w+",
}

interface Manner {
  asks: RegExp
  seeks: RegExp
  sought: RegExp
  first: RegExp
  sentence: RegExp
}

const mannerOf = (language: Lang): Manner => ({
  asks: within(ASKS[language]),
  seeks: within(`(?<!${LETTER})(?:${SEEKS[language]})(?!${LETTER})`),
  sought: within(
    `(?<!${LETTER})(?:(?:${SEEKS[language]})(?:${APART}(?!(?:${TURNS[language]})(?!${LETTER}))${LETTER}+){0,6}|(?:you are|you're|vous etes|tu es)(?:${APART}(?:${LEADS[language]})(?!${LETTER}))*)(?:${APART}|(?<='))$`,
  ),
  first: within(`^${APART.replace('+', '*')}(?:(?:${LEADS[language]})(?!${LETTER})${APART})*$`),
  sentence: within(`(?<!${LETTER})(?:${VERBS[language]})(?!${LETTER})`),
})
const MANNERS: Record<Lang, Manner> = { en: mannerOf('en'), fr: mannerOf('fr') }

const ITEM_BEGINS = within("(?:^|[,;:/(&+•·]) ?(?:(?:and|or|in|with|also|preferably|ideally|only|et|ou|en|avec|de preference|idealement|uniquement) )?$| (?:and|or|et|ou) $")
const ITEM_ENDS = within(`^ ?(?:[,;:/)&+•·.!?]|$)|^ (?:and|or|please|only|preferred|required|needed|wanted|if possible|et|ou|svp|uniquement|exigee?s?|souhaitee?s?|obligatoire|de preference|si possible|imperatif|indispensable)(?!${LETTER})`)

/** « Une personne dynamique »: in a line without a verb this is the one who is wanted. */
const SOMEBODY = within(`(?<!${LETTER})(?:person|somebody|someone|candidate|applicant|personne|quelqu'un(?: de)?|candidate?) $`)

/** "We never ask your age." */
const REFUSED = within("(?<![\\p{L}\\p{N}])(?:not|never|nobody|no need|regardless|whatever|don't|doesn't|won't|isn't|aren't|needn't|pas|jamais|inutile|peu importe|quel que soit|nul besoin|aucun besoin)(?![\\p{L}\\p{N}])[^,;:.]{0,60}$")
/** "Not because of your age." In a refusal a "not" further away denies nothing: "we did not take you because of your age". */
const NO_GROUND = within("(?:(?:not|n't) (?:because of|due to|about)|nothing to do with|regardless of|whatever|pas (?:a cause d(?:e|')|pour|liee? a)|rien a voir avec|quel que soit|independamment de) ?$")
/** « Votre âge ne compte pas. » */
const PLAYS_NO_PART = within(
  "^ (?:(?:is|are|was|were)(?: not|n't) (?:important|needed|asked|required|relevant|necessary|the reason|a reason)|(?:does|do|did|will|should|may|must)(?: not|n't) (?:matter|count|play|decide|change|interest)|(?:plays?|played|has|have|had) no" +
    "|ne (?:compte|joue|change|pese|decide|nous interesse)|n'(?:a (?:pas (?:d'|besoin|compte|joue)|aucun|joue aucun)|est pas (?:import|demand|necess|exig|requis|une raison)|entre|importe|interesse))",
)
/** Where a law really asks for something, the words may be right. */
const LAW = within('(?<![\\p{L}\\p{N}])(?:by law|the law|laws|legally|legal (?:requirement|minimum|limit)|regulations?|statutory|loi|legal(?:e|ement)?|reglement\\w*|ordonnance)(?![\\p{L}\\p{N}])')
const BY_LAW: Text = {
  en: 'Keep “{words}” only if a law really asks for it, and name that law. If not, write what the work asks for.',
  fr: 'Gardez « {words} » seulement si une loi l’exige vraiment, et citez cette loi. Sinon, écrivez ce que le travail demande.',
}
const ANOTHER_WAY = /(?<!\p{L})(?:or|ou)(?!\p{L})|[ée]quivalent/iu

interface Ground {
  why: Text
  patterns: RegExp[]
}

interface Spotter {
  rule: Rule
  place: keyof Said
  pattern: RegExp
}

const spottersOf = (language: Lang): Spotter[] =>
  RULES.flatMap((rule) =>
    (['always', 'sought', 'wanted', 'first', 'asked'] as const).flatMap((place) => (rule.said[language][place] ?? []).map((source) => ({ rule, place, pattern: wherever(source) }))),
  )
const SPOTTERS: Record<Lang, readonly Spotter[]> = { en: spottersOf('en'), fr: spottersOf('fr') }

/** Grounds are looked for in both languages at once. */
const readable = (table: ReadonlyArray<{ why: Text; said: Record<Lang, readonly string[]> }>): Ground[] => table.map(({ why, said }) => ({ why, patterns: [...said.en, ...said.fr].map(wherever) }))
const REASONS = readable(NO_REASON)
const NEAR = readable(NEAR_A_GROUND)
const NEVER_RATED = readable(NOT_TO_RATE)

interface Spot {
  start: number
  end: number
  words: string
  why: Text
  stops: boolean
}

/**
 * Small letters, no accents, a blank for each hyphen. A dash after a blank begins something new,
 * as in "-young -dynamic". Every letter keeps its place, so that the words can be quoted as they
 * were typed.
 */
function plain(text: string): string {
  let out = ''
  for (const [i, c] of [...text.matchAll(/./gsu)].map((m) => [m.index, m[0]] as const)) {
    if (/[’‘ʼ`]/.test(c)) out += "'"
    else if (/[-‐‑–—]/.test(c)) out += /\s/.test(text.charAt(i - 1)) ? ';' : ' '
    else if (/[\s«»“”"]/.test(c)) out += ' '
    else {
      const bare = c.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      out += bare.length === c.length ? bare : c
    }
  }
  return out
}

/** What kind of sentence it is: a question to the person, a wish, a line without a verb. */
type Kind = Record<'asks' | 'seeks' | 'line', boolean>

function stands(place: keyof Said, before: string, after: string, manner: Manner, kind: Kind): boolean {
  if (place === 'always') return true
  if (place === 'asked') return kind.asks
  if (place === 'first') return kind.line && manner.first.test(before)
  if (manner.sought.test(before)) return true
  if (place === 'wanted' && kind.line && SOMEBODY.test(before)) return true
  return place === 'wanted' && (kind.seeks || kind.line) && ITEM_BEGINS.test(before) && ITEM_ENDS.test(after)
}

function spotsIn(typed: string, language: Lang, about: About): Spot[] {
  const text = plain(typed)
  const manner = MANNERS[language]
  const person = about === 'person'
  const kind: Kind = { asks: person && manner.asks.test(text), seeks: person && manner.seeks.test(text), line: person && !manner.sentence.test(text) }
  const lawful = LAW.test(text)
  return SPOTTERS[language].flatMap(({ rule, place, pattern }) => {
    if (rule.opensWithOr && ANOTHER_WAY.test(typed)) return []
    return [...text.matchAll(pattern)].flatMap((m): Spot[] => {
      const end = m.index + m[0].length
      const before = text.slice(0, m.index)
      const after = text.slice(end)
      if (!stands(place, before, after, manner, kind) || REFUSED.test(before) || PLAYS_NO_PART.test(after)) return []
      return [{ start: m.index, end, words: typed.slice(m.index, end), why: rule.stops && lawful ? BY_LAW : rule.why, stops: rule.stops && !lawful }]
    })
  })
}

/** Where two rules speak about the same words, one is told: the one that stops, then the one that sees more. */
function settled(spots: readonly Spot[]): Spot[] {
  const kept: Spot[] = []
  for (const spot of spots.toSorted((a, b) => Number(b.stops) - Number(a.stops) || b.end - b.start - (a.end - a.start) || a.start - b.start)) {
    if (!kept.some((k) => spot.start < k.end && k.start < spot.end)) kept.push(spot)
  }
  return kept.toSorted((a, b) => a.start - b.start)
}

function told(spots: readonly Spot[]): Finding[] {
  const seen = new Set<string>()
  return spots.flatMap(({ words, why, stops }) => {
    const key = `${why.en}/${words.toLowerCase()}`
    if (seen.has(key)) return []
    seen.add(key)
    return [{ where: '', words, why: trBoth(why, { words }), stops }]
  })
}

function findIn(text: string, languages: readonly Lang[], about: About): Finding[] {
  const typed = text.normalize('NFC')
  return told(sentencesOf(typed).flatMap((sentence) => (welcomesEverybody(sentence) ? [] : settled(languages.flatMap((language) => spotsIn(sentence.text, language, about))))))
}

/**
 * Words in a text that should not stand there, each with what to write instead. Meant for one
 * field of a job or for a question of the interview, in the language the field is for. When
 * somebody typed French into the English field, or the other way round, both sets of rules read it.
 */
export function checkWords(text: string, language: Lang): Finding[] {
  const guess = languageOf(wordsOf(text))
  return findIn(text, guess === null || guess === language ? [language] : [language, guess], 'person')
}

/** The same for words in whatever languages the House wrote them. A text in one language is read in the one it seems to be in. */
export function checkPhrase(phrase: Phrase, about: About): Finding[] {
  if (typeof phrase === 'string') {
    const guess = languageOf(wordsOf(phrase))
    return findIn(phrase, guess ? [guess] : ['en', 'fr'], about)
  }
  return [...findIn(phrase.en, ['en'], about), ...findIn(phrase.fr, ['fr'], about)]
}

/**
 * What cannot become a question of the interview: strength and eyesight are for a doctor to judge,
 * confidence and optimism for nobody. Each finding says how to put the work in its place.
 */
export function checkRated(phrase: Phrase): Finding[] {
  return (typeof phrase === 'string' ? [phrase] : [phrase.en, phrase.fr]).flatMap((text) => told(sentencesOf(text.normalize('NFC')).flatMap(({ text: typed }) => settled(groundsIn(typed, NEVER_RATED)))))
}

/**
 * Grounds that may never stand behind a decision: age, family, origin, health, looks, faith, an
 * empty card. The person reads the reason, and so would a court. Both languages are read, because
 * nobody says in which one the decider writes. This finds plain wordings only. A ground that is
 * wrapped up well passes, and then it is the person who can ask for another look.
 */
export function checkReason(reason: string): Finding[] {
  return told(sentencesOf(reason.normalize('NFC')).flatMap(({ text }) => settled(pleaded(text, REASONS))))
}

/**
 * Words in a reason that come near such a ground without naming it. They stop nothing. A page
 * shows them beside the field, so that the decider looks at the sentence again before sending it.
 * What checkReason already found is left out.
 */
export function doubtsIn(reason: string): Finding[] {
  return told(
    sentencesOf(reason.normalize('NFC')).flatMap(({ text }) => {
      const found = pleaded(text, REASONS)
      return settled(pleaded(text, NEAR).filter((spot) => !found.some((f) => spot.start < f.end && f.start < spot.end)))
    }),
  ).map((f) => ({ ...f, stops: false }))
}

/** Grounds in one sentence, without those it says played no part. */
function pleaded(typed: string, grounds: readonly Ground[]): Spot[] {
  const text = plain(typed)
  return groundsIn(typed, grounds).filter(({ start, end }) => !NO_GROUND.test(text.slice(0, start)) && !PLAYS_NO_PART.test(text.slice(end)))
}

function groundsIn(typed: string, grounds: readonly Ground[]): Spot[] {
  const text = plain(typed)
  return grounds.flatMap(({ why, patterns }) =>
    patterns.flatMap((pattern) => [...text.matchAll(pattern)].map((m): Spot => ({ start: m.index, end: m.index + m[0].length, words: typed.slice(m.index, m.index + m[0].length), why, stops: true }))),
  )
}
