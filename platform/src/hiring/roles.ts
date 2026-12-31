import data from '@/data/roles.json'
import { FIELDS, MORE_NAMES, NO_SLIPS, SHARED_NAMES } from '@/hiring/words-jobs'
import { LONG_ENOUGH, speller } from '@/hiring/words-spelling'
import { familyOf, fold, wordsOf, type Word } from '@/hiring/words-text'
import { trBoth, type Lang, type Text } from '@/i18n/text'
import { isFacetId, type FacetId } from '@/science/taxonomy'

/** A job title on file, with the skills that stand out in it. A starting point for a conversation, never an answer. */
export interface Role {
  id: string
  title: Text
  /** Other names people use for it. */
  aliases: Record<Lang, readonly string[]>
  sector: string
  /** 'onet': from the ratings of O*NET (United States). 'expert-judgement': our own estimate, because O*NET has none for this job. */
  source: 'onet' | 'expert-judgement'
  /** How much each skill stands out in this job compared with others, 0 to 1. */
  weights: Partial<Record<FacetId, number>>
  /** What the job also needs and no quest shows. */
  blindSpots: readonly Text[]
}

/** All jobs on file. */
export const ROLES: readonly Role[] = data.map((r) => {
  const weights: Partial<Record<FacetId, number>> = {}
  for (const [id, weight] of Object.entries(r.weights)) if (isFacetId(id)) weights[id] = weight
  return {
    id: r.id,
    title: r.title,
    aliases: r.aliases,
    sector: r.sector,
    source: r.source === 'onet' ? 'onet' : 'expert-judgement',
    weights,
    blindSpots: r.blindSpots.en.map((en, i) => ({ en, fr: r.blindSpots.fr[i] ?? en })),
  }
})

const FROM: Record<Role['source'], Text> = {
  onet: { en: 'O*NET, United States', fr: 'O*NET, États-Unis' },
  'expert-judgement': { en: 'our own estimate', fr: 'notre propre estimation' },
}

/** Where the picture of a job comes from. Whoever shows the skills of a role shows this beside them. */
export function sourceOf(role: Role): Text {
  return trBoth({ en: '{from}', fr: '{from}' }, { from: FROM[role.source] })
}

interface Name {
  role: Role
  language: Lang
  /** Folded words, without the small ones between them. */
  words: string[]
  /** For names such as PM or DPO, which count only in capitals. */
  code: string | null
  beside: readonly string[] | null
}

const BETWEEN = new Set(['de', 'du', 'des', 'd', 'la', 'le', 'les', 'l', 'of', 'the', 'et', 'and', 'en', 'a', 'an'])

function wordsIn(name: string): string[] {
  const words = wordsOf(name.replace(/\([^)]*\)/g, '')).map((w) => w.form)
  const bare = words.filter((w) => !BETWEEN.has(w))
  return bare.length > 0 ? bare : words
}

/** "Chef / cheffe de projet" names two people: the chef de projet and the cheffe de projet. */
function namesInTitle(title: string): string[] {
  const [first, second] = title.replace(/\([^)]*\)/g, '').split('/').map((x) => x.trim())
  if (first === undefined || second === undefined) return [title]
  const a = first.split(' ')
  const b = second.split(' ')
  const alike = (x: string | undefined, y: string | undefined): boolean => fold(x ?? '').slice(0, 4) === fold(y ?? '').slice(0, 4)
  if (a.length === 1 && b.length > 1 && alike(a[0], b[0])) return [[...a, ...b.slice(1)].join(' '), second]
  if (b.length === 1 && a.length > 1 && alike(a.at(-1), b[0])) return [first, [...a.slice(0, -1), ...b].join(' ')]
  // "UX / product designer": the first word is no job by itself.
  return a.length === 1 && b.length > 1 && !/(?:er|or|ist|eur|ef)$/.test(first) ? [second] : [first, second]
}

function namesOf(role: Role): Name[] {
  const names: Name[] = []
  for (const language of ['en', 'fr'] as const) {
    const more = MORE_NAMES.filter((m) => m.role === role.id)
    const add = (name: string, beside: readonly string[] | null): void => {
      const field = Object.keys(FIELDS).find((f) => name.endsWith(` ${f}`))
      const short = field ? name.slice(0, -field.length - 1) : name
      names.push({ role, language, words: wordsIn(short), code: /^[A-Z&]{2,5}$/.test(short) ? short : null, beside: field ? (FIELDS[field] ?? null) : beside })
    }
    // Aliases that need company, such as "teacher", are kept in the table of names alone.
    const guarded = new Set(more.filter((m) => m.beside).flatMap((m) => m.names[language].map(fold)))
    for (const name of [...namesInTitle(role.title[language]), ...role.aliases[language]]) if (!guarded.has(fold(name))) add(name, null)
    for (const m of more) for (const name of m.names[language]) add(name, m.beside)
  }
  return names
}

const NAMES: readonly Name[] = ROLES.flatMap(namesOf)

const ONE_OF_THEM: Record<Lang, ReadonlyArray<readonly [RegExp, string]>> = {
  en: [[/ies$/, 'y'], [/sses$/, 'ss'], [/men$/, 'man'], [/([^s])s$/, '$1']],
  fr: [[/([^s])s$/, '$1'], [/ffe$/, 'f'], [/(i?)ere$/, '$1er'], [/(?:euse|(?<=[at])rice)$/, 'eur'], [/enne$/, 'en'], [/(ant|ent|at)e$/, '$1'], [/ive$/, 'if'], [/ee$/, 'e']],
}

/**
 * Women and men, one and several come to the same word, and nothing else does: "reports" is no
 * "reporter", and who writes « conseillez » names no « conseiller ».
 */
function person(form: string, language: Lang): string {
  return ONE_OF_THEM[language].reduce((w, [ending, instead]) => (w.length > 4 ? w.replace(ending, instead) : w), form)
}

/** The words of a name as they are compared. In French the job comes first, « agent administratif », and what follows agrees with it. */
const keyOf = (form: string, at: number, language: Lang): string => (language === 'en' || at === 0 ? person(form, language) : familyOf(form, language))

// Words of one language that mean something else in the other: a chef de projet does not cook, a commercial is no salesperson.
const NOT_ABROAD: Record<Lang, ReadonlySet<string>> = { fr: new Set(['chef', 'server', 'miller', 'turner']), en: new Set(['commercial', 'hotline', 'prof', 'juriste']) }

const byFirst: Record<Lang, Map<string, Name[]>> = { en: new Map(), fr: new Map() }
for (const name of NAMES) {
  const first = keyOf(name.words[0] ?? '', 0, name.language)
  const drawer = byFirst[name.language].get(first)
  if (drawer) drawer.push(name)
  else byFirst[name.language].set(first, [name])
}

const vocabulary = new Set(NAMES.flatMap((n) => n.words))
const meant = speller(vocabulary)

const BREAKERS = new Set(
  (
    'for at in with to who whom that which from on by is are was were will must needs has have can does when where if because so ' +
    'pour chez avec qui que dans sur a au aux en est sont doit sera lors afin dont si quand car'
  ).split(' '),
)
/** « Nos infirmières » are there already, and « le service commercial » is a department. */
const OF_OTHERS = new Set(['our', 'your', 'their', 'the', 'nos', 'vos', 'leurs', 'les'])
const DEPARTMENTS = new Set(['service', 'departement', 'equipe', 'direction', 'pole'])
const SEEKING = new Set('for need needs seek seeking want wants hire hiring recruit recruiting as cherche cherchons cherchent recherche recherchons recrute recrutons recrutent engage engageons engagent embauche embauchons besoin etes es comme poste intitule'.split(' '))
const FAR_ENOUGH = 8

/**
 * The words of a sentence among which the job itself is named: its beginning when it opens the
 * text, and whatever follows "we are looking for". Everybody named elsewhere is a colleague, a
 * customer or a patient.
 */
export function namingWords(words: readonly Word[], opens: boolean): Set<Word> {
  const naming = new Set<Word>()
  const read = (from: number): void => {
    for (let i = from; i < Math.min(words.length, from + FAR_ENOUGH); i++) {
      const word = words[i]
      if (!word || (i > from && BREAKERS.has(word.form))) return
      naming.add(word)
    }
  }
  if (opens) read(0)
  words.forEach((word, i) => {
    if (!SEEKING.has(word.form)) return
    const next = words[i + 1]?.form
    // "looking for" and "as a" lead to the name; "for the shop" does not.
    if (word.form === 'for' && !/^(?:looking|searching|look)$/.test(words[i - 1]?.form ?? '')) return
    if (word.form === 'as' && next !== 'a' && next !== 'an') return
    read(i + 1)
  })
  return naming
}

export interface NamedRole {
  role: Role
  /** How sure it is that the job was named, 0 to 1. */
  sure: number
  /** The language of the name. */
  language: Lang
  /** "Nurses", where the name on file is "nurse". */
  several: boolean
  start: number
  end: number
}

/** The job named in a sentence, or null. `beside` holds every word of the text, for names that need company. */
export function roleIn(words: readonly Word[], naming: ReadonlySet<Word>, language: Lang, beside: ReadonlySet<string>, raw: (word: Word) => string): NamedRole | null {
  let best: (NamedRole & { size: number }) | null = null
  words.forEach((word, at) => {
    if (!naming.has(word)) return
    for (const known of [language, language === 'en' ? 'fr' : 'en'] as const) {
      const spelt = spelling(word.form)
      for (const name of byFirst[known].get(keyOf(spelt, 0, known)) ?? []) {
        if (known !== language && name.words.length === 1 && NOT_ABROAD[language].has(name.words[0] ?? '')) continue
        if (name.beside && !name.beside.some((b) => beside.has(fold(b)))) continue
        if (name.code !== null && raw(word) !== name.code) continue
        const end = reach(words, at, name)
        if (end === null) continue
        // A name whose company is there says more than the same name alone.
        const size = name.words.length + (name.beside ? 0.5 : 0)
        const before = words[at - 1]?.form ?? ''
        if (best && (best.size > size || (best.size === size && best.start <= word.start))) continue
        const slip = words.slice(at, end + 1).some((w) => spelling(w.form) !== w.form)
        const sure = (name.words.length === 1 && SHARED_NAMES.has(name.words[0] ?? '') ? 0.6 : at <= 1 ? 0.95 : 0.9) - (slip ? 0.15 : 0) - (known === language ? 0 : 0.05)
        const head = known === 'fr' ? 0 : name.words.length - 1
        const several = /[^s]s$/.test(words[known === 'fr' ? at : end]?.form ?? '') && !(name.words[head] ?? '').endsWith('s')
        if ((several && OF_OTHERS.has(before)) || (name.words.length === 1 && DEPARTMENTS.has(before))) continue
        const [from, to] = bothForms(words, at, end)
        best = { role: name.role, sure, language: known, several, start: words[from]?.start ?? word.start, end: words[to]?.end ?? word.end, size }
      }
    }
  })
  if (!best) return null
  const { role, sure, language: named, several, start, end }: NamedRole = best
  return { role, sure, language: named, several, start, end }
}

const OR_ELSE = new Set(['ou', 'or', 'et', 'and', 'un', 'une'])

/** « Contrôleur / contrôleuse qualité » names one job twice, and all of it is the name. */
function bothForms(words: readonly Word[], from: number, to: number): readonly [number, number] {
  const root = (i: number): string | undefined => words[i]?.form.slice(0, 4)
  const twin = (i: number): boolean => root(i) !== undefined && (root(i) === root(from) || root(i) === root(to))
  let before = from - 1
  while (OR_ELSE.has(words[before]?.form ?? '')) before--
  let after = to + 1
  while (OR_ELSE.has(words[after]?.form ?? '')) after++
  if (!twin(after)) return [twin(before) ? before : from, to]
  after += to - from
  while (BETWEEN.has(words[after]?.form ?? '')) after++
  return [twin(before) ? before : from, Math.min(words.length - 1, after)]
}

function spelling(form: string): string {
  return form.length < LONG_ENOUGH || vocabulary.has(form) || NO_SLIPS.has(form) ? form : (meant(form) ?? form)
}

const ARTICLES = new Set(['le', 'la', 'les', 'l', 'the'])

/** Index of the last word of a name that begins at `at`, or null. */
function reach(words: readonly Word[], at: number, name: Name): number | null {
  let i = at
  for (const [k, wanted] of name.words.entries()) {
    if (k === 0) continue
    i++
    // « Conseiller les clients » is a task, « conseiller clientèle » a job. « Responsable de la sécurité » has its « de ».
    if (ARTICLES.has(words[i]?.form ?? '')) return null
    while (i < words.length && BETWEEN.has(words[i]?.form ?? '') && words[i]?.form !== wanted) i++
    const word = words[i]
    if (!word || word.breaks || keyOf(spelling(word.form), k, name.language) !== keyOf(wanted, k, name.language)) return null
  }
  return i
}

/** Jobs whose name fits what somebody has typed so far, best first. For the search field. */
export function findRoles(query: string, language: Lang, most = 6): Role[] {
  const asked = wordsOf(query).map((w) => w.form)
  const wanted = asked.filter((w) => !BETWEEN.has(w))
  const typed = wanted.length > 0 ? wanted : asked
  if (typed.length === 0) return []
  const line = typed.join(' ')
  const found = new Map<Role, number>()
  for (const name of NAMES) {
    const own = name.language === language ? 0.5 : 0
    const points = closeness(line, typed, name.words) + own
    if (points >= 1 && points > (found.get(name.role) ?? 0)) found.set(name.role, points)
  }
  for (const role of ROLES) if (wordsIn(role.title[language]).join(' ') === line) found.set(role, 9)
  return [...found].sort((a, b) => b[1] - a[1]).slice(0, most).map(([role]) => role)
}

/** From 6, the very name, down to 1, one letter off. Zero: something else. */
function closeness(line: string, typed: readonly string[], name: readonly string[]): number {
  const whole = name.join(' ')
  if (whole === line) return 6
  if (whole.startsWith(line)) return 5
  if (typed.every((t) => name.some((n) => n.startsWith(t)))) return 4
  if (name.every((n) => typed.includes(n))) return 3
  const slips = typed.every((t) => name.some((n) => n.startsWith(t) || spelling(t) === n))
  return slips ? 1 : 0
}
