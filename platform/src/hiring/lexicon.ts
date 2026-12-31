import { familyOf, fold, type Word } from '@/hiring/words-text'
import type { Lang } from '@/i18n/text'

/**
 * Finds the phrases of the word tables in a text. The tables (words-*.ts) are there to be read and
 * corrected by people who know how recruiters write, so this is the whole notation:
 *
 *   solve … problem/issue   these words in this order; "…" leaves room for up to three others, "… …" for six
 *   hire/employ             either word. Always single words: "take on" is a phrase of its own
 *   take _ decision         "_" leaves room for one other word
 *   find (out) why          a word in brackets may be missing
 *   troubleshoot*           every word that begins like this
 *   =drive                  this very form. Without "=" the whole family is meant: solve, solves, solved, solving
 *   # years                 a number, in digits or in letters
 *   système D               a capital letter alone is this letter, written large
 *   [organisation]          only where it is an item of a list: "autonomy, organisation and care"
 *
 * Phrases are separated by commas or line breaks. Accents and capitals never matter. Small words
 * (the, of, your, le, de, votre) may stand between any two words and are left out of the tables.
 */
export interface Row {
  en: string
  fr: string
}

/** A phrase found in a text. */
export interface Hit<T> {
  row: T
  /** The line of the table, as it is written there. */
  phrase: string
  /** First word, and the word after the last. */
  from: number
  to: number
  /** The words the phrase really names, without those that merely stand in between. */
  on: number[]
}

/** What a table knows how to spell, for the search for typing errors. */
export interface Vocabulary {
  families: ReadonlySet<string>
  beginnings: ReadonlySet<string>
}

export interface Lexicon<T> {
  find(words: readonly Word[], language: Lang): Hit<T>[]
  vocabulary: Record<Lang, Vocabulary>
}

type Form = { kind: 'family' | 'exact' | 'beginning' | 'letter'; value: string } | { kind: 'number' }

interface Step {
  /** How many other words may stand before it. */
  room: number
  optional: boolean
  forms: Form[]
}

interface Phrase {
  line: string
  steps: Step[]
  /** Counts only as an item of a list. */
  item: boolean
}

const FREE = new Set('the a an of your our their his her its my to and s le la les l un une des du de d votre vos notre nos leur leurs son sa ses mon ma mes ton ta tes et ce cette ces e'.split(' '))
const FREE_AT_MOST = 3

const NUMBERS = new Set('two three four five six seven eight nine ten eleven twelve fifteen twenty thirty forty fifty sixty seventy eighty ninety hundred deux trois quatre cinq sept huit neuf dix onze douze quinze vingt trente quarante cinquante soixante septante huitante nonante cent'.split(' '))

/** The same words come back in hundreds of lines. Each is worked out once. */
const known: Record<Lang, Map<string, Form>> = { en: new Map(), fr: new Map() }

function formOf(token: string, language: Lang, line: string): Form {
  const before = known[language].get(token)
  if (before) return before
  const form = newForm(token, language, line)
  known[language].set(token, form)
  return form
}

function newForm(token: string, language: Lang, line: string): Form {
  if (token === '#') return { kind: 'number' }
  if (/^\p{Lu}$/u.test(token)) return { kind: 'letter', value: fold(token) }
  if (token.endsWith('*')) {
    const value = fold(token.slice(0, -1))
    if (value.length < 3) throw new Error(`"${token}" in "${line}" is too short a beginning`)
    return { kind: 'beginning', value }
  }
  if (token.startsWith('=')) return { kind: 'exact', value: fold(token.slice(1)) }
  return { kind: 'family', value: familyOf(fold(token), language) }
}

/** Reads one block of a table. Mistakes in the notation stop the program: they are ours, never the writer's. */
export function phrasesOf(block: string, language: Lang): Phrase[] {
  return block
    .split(/[,\n]/)
    .map((line) => line.trim())
    .filter((line) => line !== '')
    .map((line) => {
      const steps: Step[] = []
      let room = 0
      const item = /^\[[^\s\]]+\]$/.test(line)
      for (const token of (item ? line.slice(1, -1) : line).split(/\s+/)) {
        if (token === '_') room += 1
        else if (token === '…') room += 3
        else {
          const optional = token.startsWith('(') && token.endsWith(')')
          const bare = optional ? token.slice(1, -1) : token
          if (!/^(?:=[\p{L}\p{N}]+|[\p{L}\p{N}#]+\*?)(?:\/(?:=[\p{L}\p{N}]+|[\p{L}\p{N}#]+\*?))*$/u.test(bare)) throw new Error(`"${token}" in "${line}" is not in the notation of the word tables`)
          steps.push({ room, optional, forms: bare.split('/').map((form) => formOf(form, language, line)) })
          room = 0
        }
      }
      if (steps.length === 0 || steps[0]?.optional || steps[0]?.room !== 0 || room !== 0) throw new Error(`"${line}" must begin and end with a word`)
      return { line, steps, item }
    })
}

function fits(word: Word, step: Step, language: Lang): boolean {
  return step.forms.some((form) => {
    switch (form.kind) {
      case 'number':
        return /^\d/.test(word.form) || NUMBERS.has(word.form)
      case 'letter':
        return word.large && word.form === form.value
      case 'beginning':
        return word.form.startsWith(form.value)
      case 'exact':
        return word.form === form.value
      case 'family':
        return word.family[language] === form.value
    }
  })
}

/** The nearest words that complete a phrase begun at `at`, or null. A comma may only be crossed where the phrase leaves room for several words. */
function follow(phrase: Phrase, words: readonly Word[], at: number, language: Lang): number[] | null {
  const from = (step: number, next: number, on: number[]): number[] | null => {
    const wanted = phrase.steps[step]
    if (!wanted) return on
    let others = 0
    let free = 0
    for (let i = next; i < words.length; i++) {
      const word = words[i]
      if (!word || (word.breaks && wanted.room < 3)) break
      if (fits(word, wanted, language)) {
        const rest = from(step + 1, i + 1, [...on, i])
        if (rest) return rest
      }
      if (FREE.has(word.form)) {
        if (++free > FREE_AT_MOST) break
      } else if (++others > wanted.room) break
    }
    return wanted.optional ? from(step + 1, next, on) : null
  }
  const on = from(1, at + 1, [at])
  const last = phrase.steps.at(-1)
  if (!on || !last || phrase.steps.length === 1) return on
  // "answer … customer/question" means both words of "answers customer questions".
  for (let i = (on.at(-1) ?? at) + 1; i < words.length; i++) {
    const word = words[i]
    if (!word || word.breaks || !fits(word, last, language)) break
    on.push(i)
  }
  return on
}

const JOINS = new Set(['and', 'or', 'et', 'ou', '&', '+'])

/** Nothing but commas, the ends of the line or an "and" beside it. */
function isItem(words: readonly Word[], at: number): boolean {
  const next = words[at + 1]
  return (at === 0 || words[at]?.breaks === true || JOINS.has(words[at - 1]?.form ?? '')) && (!next || next.breaks || JOINS.has(next.form))
}

function keysOf(form: Form): string {
  if (form.kind === 'number') return '#'
  if (form.kind === 'beginning') return `*${form.value.slice(0, 3)}`
  return `${form.kind === 'family' ? '~' : '='}${form.value}`
}

/** Prepares a table for searching. Phrases are filed under their first word, so that a long table costs a text next to nothing. */
export function lexicon<T extends Row>(rows: readonly T[]): Lexicon<T> {
  const filed: Record<Lang, Map<string, Array<{ row: T; phrase: Phrase }>>> = { en: new Map(), fr: new Map() }
  const families: Record<Lang, Set<string>> = { en: new Set(), fr: new Set() }
  const beginnings: Record<Lang, Set<string>> = { en: new Set(), fr: new Set() }
  for (const row of rows) {
    for (const language of ['en', 'fr'] as const) {
      for (const phrase of phrasesOf(row[language], language)) {
        for (const key of new Set(phrase.steps[0]?.forms.map(keysOf))) {
          const drawer = filed[language].get(key)
          if (drawer) drawer.push({ row, phrase })
          else filed[language].set(key, [{ row, phrase }])
        }
        for (const form of phrase.steps.flatMap((s) => s.forms)) {
          if (form.kind === 'family') families[language].add(form.value)
          else if (form.kind === 'exact') families[language].add(familyOf(form.value, language))
          else if (form.kind === 'beginning') beginnings[language].add(form.value)
        }
      }
    }
  }
  return {
    vocabulary: { en: { families: families.en, beginnings: beginnings.en }, fr: { families: families.fr, beginnings: beginnings.fr } },
    find(words, language) {
      const hits: Hit<T>[] = []
      const drawers = filed[language]
      words.forEach((word, at) => {
        const keys = [`~${word.family[language]}`, `=${word.form}`, `*${word.form.slice(0, 3)}`]
        if (/^\d/.test(word.form) || NUMBERS.has(word.form)) keys.push('#')
        const seen = new Set<Phrase>()
        for (const key of keys) {
          for (const { row, phrase } of drawers.get(key) ?? []) {
            const first = phrase.steps[0]
            if (!first || seen.has(phrase) || !fits(word, first, language) || (phrase.item && !isItem(words, at))) continue
            seen.add(phrase)
            const on = follow(phrase, words, at, language)
            if (on) hits.push({ row, phrase: phrase.line, from: at, to: (on.at(-1) ?? at) + 1, on })
          }
        }
      })
      return hits
    },
  }
}
