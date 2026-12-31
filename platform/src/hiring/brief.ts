import type { Phrase } from '@/core/schema'
import { namingWords, roleIn, type NamedRole, type Role } from '@/hiring/roles'
import { companyPart, headingOf, setsTheFrame, welcomesEverybody, type Part } from '@/hiring/words-company'
import { oneStepLess, type Experience } from '@/hiring/words-experience'
import { nearestSkills } from '@/hiring/words-near'
import { readClause, speaks, type Clue, type Kind, type Place, type Reading } from '@/hiring/words-reading'
import type { Unshown } from '@/hiring/words-limits'
import { clausesOf, foreignSentences, languageOf, sentencesOf, wordsOf, type Clause, type Stretch, type Word } from '@/hiring/words-text'
import { trBoth, type Lang, type Text } from '@/i18n/text'
import { SKILLS_AT_MOST } from '@/quests/model'
import { FACETS, facet as facetOf, type DomainId, type FacetId } from '@/science/taxonomy'

/**
 * Reads what somebody writes about a job and finds the skills in it. No model and no network: the
 * word tables (words-*.ts) can be read, questioned and corrected by anybody, and every result
 * points at the words it comes from. It proposes; only a person chooses.
 */

/** A stretch of the text that speaks of a skill, and why it was read that way. */
export interface Mention extends Place {
  facet: FacetId
  because: Text
}

/** Where a wish belongs that no quest answers. 'nowhere': nobody may ask for it. */
export type Goes = 'nowhere' | Unshown['goes']

/** Something the job needs and no quest shows, ready for `unseen` or `dayOne` of the job. */
export interface UnseenNeed {
  words: string
  topic: Phrase
  when: 'interview' | 'first-day'
}

export interface Understood {
  /** The language the text is written in. */
  lang: Lang
  /** Null when no job on file is named. Its skills are never mixed with those the text asks for. */
  role: { role: Role; sure: number } | null
  /** In the order of the text. Two skills may share words; two mentions of one skill never do. */
  mentions: Mention[]
  /** Strongest first. `because` quotes the plainest words for it, `tasks` the sentences of the text that need the skill, word for word. */
  facets: Array<{ facet: FacetId; weight: number; because: Text; tasks: string[] }>
  /** Words that can mean several things. Whoever wrote them is asked. */
  asks: Array<Place & { words: string; question: Text; choices: Array<{ facet: FacetId; text: Text }> }>
  /** What gets a plain answer instead of a skill. First what nobody may ask for, then what no quest shows. */
  declined: Array<{ words: string; answer: Text; goes: Goes; places: Place[] }>
  /** Null when the text does not say. */
  experience: Experience | null
  unseen: UnseenNeed[]
  /** Skills the text says the job does not need. */
  notNeeded: FacetId[]
  /**
   * Sentences about the work in which nothing was found. Whoever wrote them can say what they
   * take. `near`: skills the single words lean to, the closest first. A guess to ask about.
   */
  unplaced: Array<{ sentence: string; near: FacetId[] }>
  /** Lines in another language than English or French. They are left unread, and said to be. */
  foreign: string[]
}

const BECAUSE: Record<Kind, Text> = {
  said: { en: '“{words}” speaks of “{skill}”.', fr: '« {words} » parle de « {skill} ».' },
  task: { en: '“{words}” often needs “{skill}”.', fr: '« {words} » demande souvent « {skill} ».' },
  hinted: { en: '“{words}” can point to “{skill}”.', fr: '« {words} » peut renvoyer à « {skill} ».' },
}

const WEIGHT: Record<Kind, number> = { said: 0.6, task: 0.42, hinted: 0.3 }

function weigh(clue: Clue): number {
  const weight = WEIGHT[clue.kind]
  return clue.strength === 'essential' ? weight + 0.2 : clue.strength === 'welcome' ? weight / 2 : weight
}

/** A pasted advert has headings, and what stands under "About us" asks nothing of anybody. */
const ADVERT_FROM = 7
const TASKS_AT_MOST = 3
const LONG_SENTENCE = 240

interface Line {
  sentence: Stretch
  part: Part | null
}

function linesOf(sentences: readonly Stretch[]): Line[] {
  const headings = sentences.map((s) => headingOf(s.text))
  const advert = sentences.length >= ADVERT_FROM || headings.filter(Boolean).length > 1
  const lines: Line[] = []
  let part: Part | null = null
  sentences.forEach((sentence, i) => {
    const heading = headings[i] ?? null
    const colon = sentence.text.indexOf(':')
    const alone = colon === -1 || colon === sentence.text.length - 1
    if (heading !== null && !alone) lines.push({ sentence: { ...sentence, start: sentence.start + colon + 1, text: sentence.text.slice(colon + 1) }, part: heading })
    else if (heading !== null && advert) part = heading
    else lines.push({ sentence, part: advert ? part : null })
  })
  return lines
}

function languageOfText(words: readonly Word[], otherwise: Lang | undefined): Lang {
  const small = languageOf(words)
  if (small) return small
  const { en, fr } = speaks(words)
  if (en !== fr) return en > fr ? 'en' : 'fr'
  const role = roleIn(words, new Set(words), otherwise ?? 'en', new Set(words.map((w) => w.form)), () => '')
  return role?.language ?? otherwise ?? 'en'
}

/** One clause as it was read, with the line it stands in. */
interface Read {
  line: Line
  clause: Clause
  reading: Reading
  /** Where the words begin among which the job itself is named. */
  naming: ReadonlySet<number>
}

/**
 * What a text says about a job. `language` is what to assume when the words themselves do not tell,
 * usually the language of the page.
 */
export function understand(text: string, language?: Lang): Understood {
  const all = sentencesOf(text)
  const foreign = foreignSentences(all)
  const sentences = all.filter((s) => !foreign.includes(s))
  const words = sentences.flatMap((s) => wordsOf(s.text, s.start))
  const lang = languageOfText(words, language)
  const beside = new Set(words.map((w) => w.form))

  let role: NamedRole | null = null
  const reads: Read[] = []
  for (const [i, line] of linesOf(sentences).entries()) {
    if (line.part === 'company' || welcomesEverybody(line.sentence)) continue
    const ofLine = wordsOf(line.sentence.text, line.sentence.start)
    const naming = namingWords(ofLine, i < 2)
    const named: NamedRole | null = role ? null : roleIn(ofLine, naming, lang, beside, (w) => text.slice(w.start, w.end))
    // "Help desk of a school. Teachers ring all day": the second sentence speaks of others.
    if (named && !(i > 0 && named.several)) role = named
    const starts = new Set([...naming].map((w) => w.start))
    const from = line.sentence.start + companyPart(line.sentence)
    for (const clause of clausesOf(line.sentence)) {
      const reading = readClause(clause, languageOf(clause.words), lang)
      reads.push({ line, clause, reading: clause.start < from ? withoutPraise(reading, from) : reading, naming: starts })
    }
  }

  const quote = (p: Place): string => text.slice(p.start, p.end).replace(/\s+/g, ' ')
  const evidence = evidenceIn(reads, role)
  const facets = facetsOf(evidence, quote)
  return {
    lang,
    role: role && { role: role.role, sure: role.sure },
    mentions: evidence.map(({ clue }) => ({ start: clue.start, end: clue.end, facet: clue.facet, because: becauseOf(clue, quote) })),
    facets,
    asks: questionsIn(reads, new Set(evidence.filter((e) => e.clue.kind === 'said').map((e) => e.clue.facet)), quote),
    declined: [
      ...answersTo(reads.flatMap((r) => r.reading.forbidden), () => 'nowhere', quote),
      ...answersTo(reads.flatMap((r) => r.reading.unshown), ({ goes }) => goes, quote),
    ],
    experience: experienceIn(reads, quote),
    unseen: unseenIn(reads, quote),
    notNeeded: [...new Set(reads.flatMap((r) => r.reading.notNeeded))].filter((id) => !facets.some((f) => f.facet === id)),
    unplaced: unplacedIn(reads, role, lang),
    foreign: foreign.map((s) => s.text),
  }
}

/** What the days are like at a place counts whoever says it: "The restaurant is full every evening". */
const CIRCUMSTANCES: ReadonlySet<FacetId> = new Set<FacetId>(['pressure', 'flexibility'])

/** What a company says of itself is praise and asks nothing of anybody. `from`: where it stops. */
function withoutPraise(reading: Reading, from: number): Reading {
  const asks = (p: Place): boolean => p.start >= from
  return {
    clues: reading.clues.filter((clue) => asks(clue) || (clue.kind === 'task' && CIRCUMSTANCES.has(clue.facet))),
    notNeeded: reading.notNeeded,
    questions: reading.questions.filter(asks),
    forbidden: reading.forbidden.filter(asks),
    unshown: reading.unshown.filter(asks),
    experience: reading.experience.filter(asks),
  }
}

type Quote = (place: Place) => string

interface Evidence {
  clue: Clue
  read: Read
}

const becauseOf = (clue: Clue, quote: Quote): Text => trBoth(BECAUSE[clue.kind], { words: quote(clue), skill: facetOf(clue.facet).name })

const PLAIN: Record<Kind, number> = { said: 0, task: 1, hinted: 2 }
/** Of two clues, the one a reader would point at: named outright, in more words, in one breath. */
const plainestFirst = ({ clue: a }: Evidence, { clue: b }: Evidence): number =>
  PLAIN[a.kind] - PLAIN[b.kind] || b.named - a.named || Number(a.broken) - Number(b.broken) || b.end - b.start - (a.end - a.start) || a.start - b.start
const isWork = (e: Evidence): boolean => e.read.line.part === 'tasks'
/** What stands under "Your tasks" describes the work better than what stands under "Your profile". */
const clearestFirst = (a: Evidence, b: Evidence): number => PLAIN[a.clue.kind] - PLAIN[b.clue.kind] || Number(isWork(b)) - Number(isWork(a)) || plainestFirst(a, b)
const overlap = (a: Place, b: Place): boolean => a.start < b.end && b.start < a.end

/** The clues that count, in the order of the text: of those for one skill at one place, the plainest. */
function evidenceIn(reads: readonly Read[], role: Place | null): Evidence[] {
  const kept: Evidence[] = []
  const notLeading = reads.some((r) => r.reading.notNeeded.includes('leading'))
  const found = reads.flatMap((read) => read.reading.clues.map((clue) => ({ read, clue: read.line.part === 'wish' && clue.strength === 'asked' ? { ...clue, strength: 'welcome' as const } : clue })))
  for (const e of found.sort(plainestFirst)) {
    // A job title is no description: a "quality inspector" has not yet been asked for care. Only who
    // leads a team is named after the skill, unless the text says that there is no team.
    if (role && e.clue.start >= role.start && e.clue.end <= role.end && (e.clue.facet !== 'leading' || notLeading)) continue
    if (!kept.some((k) => k.clue.facet === e.clue.facet && overlap(k.clue, e.clue))) kept.push(e)
  }
  return kept.sort((a, b) => a.clue.start - b.clue.start || a.clue.end - b.clue.end)
}

function facetsOf(evidence: readonly Evidence[], quote: Quote): Understood['facets'] {
  const facets = new Map<FacetId, Evidence[]>()
  for (const e of evidence) facets.set(e.clue.facet, [...(facets.get(e.clue.facet) ?? []), e])
  return [...facets]
    .map(([id, own]) => {
      const [clearest = own[0]] = [...own].sort(clearestFirst)
      const weight = 1 - own.reduce((left, e) => left * (1 - weigh(e.clue)), 1)
      // The first task is the sentence that the reason quotes.
      const tasks = [...(clearest ? [clearest] : []), ...own.filter(isWork), ...own].flatMap(taskOf)
      return { facet: id, weight: Math.round(weight * 100) / 100, because: clearest ? becauseOf(clearest.clue, quote) : facetOf(id).definition, tasks: [...new Set(tasks)].slice(0, TASKS_AT_MOST) }
    })
    .sort((a, b) => b.weight - a.weight)
}

/** "Checks every crate against the order" describes something, "precise, friendly, organised" only lists. */
function describes(text: string): boolean {
  const words = wordsOf(text).length
  return words >= 5 && words / text.split(/[,;]/).length > 3
}

const asOneLine = (text: string): string => text.replace(/^[\s:;,-]+/, '').replace(/\s+/g, ' ')

/** The sentence that describes the work behind a clue, or nothing when it only lists qualities. */
function taskOf({ read }: Evidence): string[] {
  const { sentence } = read.line
  const { text } = sentence.text.length > LONG_SENTENCE ? read.clause : sentence
  // Applicants read these sentences. Nothing that nobody may ask for gets there.
  return describes(text) && read.reading.forbidden.length === 0 ? [asOneLine(text)] : []
}

const UNPLACED_AT_MOST = 2
/** The first sentence of a short text is often no more than the name of the job and of the place. */
const A_TITLE = 9

/** What stands under "Your tasks" comes first, then what the words lean to at all. */
function unplacedIn(reads: readonly Read[], role: Place | null, lang: Lang): Understood['unplaced'] {
  const lines = [...new Set(reads.map((r) => r.line))]
  const silent = ({ clues, questions, forbidden, unshown, experience, notNeeded }: Reading): boolean => [clues, questions, forbidden, unshown, experience, notNeeded].every((found) => found.length === 0)
  const open = lines.filter(({ sentence }, i) => {
    const names = role !== null && role.start >= sentence.start && role.end <= sentence.end
    const title = i === 0 && wordsOf(sentence.text).length <= A_TITLE
    return !names && !title && sentence.text.length <= LONG_SENTENCE && describes(sentence.text) && !setsTheFrame(sentence) && reads.every((r) => r.line.sentence !== sentence || silent(r.reading))
  })
  return open
    .map(({ sentence, part }) => {
      const words = wordsOf(sentence.text)
      return { sentence: asOneLine(sentence.text), near: nearestSkills(words, languageOf(words) ?? lang), first: Number(part === 'tasks') }
    })
    .sort((a, b) => b.first - a.first || Number(b.near.length > 0) - Number(a.near.length > 0))
    .slice(0, UNPLACED_AT_MOST)
    .map(({ sentence, near }) => ({ sentence, near }))
}

function questionsIn(reads: readonly Read[], said: ReadonlySet<FacetId>, quote: Quote): Understood['asks'] {
  const asks = new Map<string, Understood['asks'][number]>()
  for (const { about, start, end } of reads.flatMap((r) => r.reading.questions)) {
    // What the text says elsewhere in plain words needs no question.
    if (asks.has(about.question.en) || about.choices.some((c) => said.has(c.facet))) continue
    asks.set(about.question.en, { start, end, words: quote({ start, end }), question: about.question, choices: about.choices.map((c) => ({ ...c })) })
  }
  return [...asks.values()]
}

const onceEach = (words: readonly string[]): string[] => words.filter((w, i) => words.findIndex((o) => o.toLowerCase() === w.toLowerCase()) === i)

/** One answer per theme, however often a text touches it. */
function answersTo<L extends { about: string; answer: Text }>(found: ReadonlyArray<Place & { about: L }>, goes: (limit: L) => Goes, quote: Quote): Understood['declined'] {
  const themes = new Map<string, { limit: L; places: Place[] }>()
  for (const { about, start, end } of found) {
    const theme = themes.get(about.about)
    if (theme) theme.places.push({ start, end })
    else themes.set(about.about, { limit: about, places: [{ start, end }] })
  }
  return [...themes.values()].map(({ limit, places }) => ({ words: onceEach(places.map(quote)).join(', '), answer: limit.answer, goes: goes(limit), places }))
}

function unseenIn(reads: readonly Read[], quote: Quote): UnseenNeed[] {
  const needs = new Map<string, UnseenNeed>()
  for (const { line, reading } of reads) {
    for (const { about, start, end, welcome } of reading.unshown) {
      if (about.goes === 'advert') continue
      const words = quote({ start, end })
      // What is only welcome cannot be required on the first day.
      const when = welcome || line.part === 'wish' ? 'interview' : about.goes
      const key = about.topic?.en ?? words.toLowerCase()
      // "Knowledge" alone says nothing about what somebody should know.
      if (about.topic === null && about.goesOn && when === 'interview' && !/\s/.test(words)) continue
      // « Maîtrise de Sage et d’Excel » is about « Sage et Excel », "Welsh is an advantage" about Welsh.
      const topic = about.topic ?? words.replace(/ (et|ou) (?:d['’]|de |du |des )/gi, ' $1 ').replace(/ (?:is|are|est|sont) .+$/, '')
      if (!needs.has(key)) needs.set(key, { words, topic, when })
    }
  }
  return [...needs.values()]
}

/** Years in figures settle it. Otherwise "no experience needed" comes first, then the name of the job, then the adjectives. */
function experienceIn(reads: readonly Read[], quote: Quote): Experience | null {
  const found = reads.flatMap(({ line, reading, naming }) =>
    reading.experience
      .filter((e) => !e.naming || [...naming].some((start) => start >= e.start && start < e.end))
      .map((e) => (e.welcome || line.part === 'wish' ? { ...e, level: oneStepLess(e.level) } : e)),
  )
  const most = (list: typeof found): (typeof found)[number] | undefined => [...list].sort((a, b) => b.level - a.level)[0]
  const best = most(found.filter((e) => e.figures)) ?? found.find((e) => !e.naming && e.level === 1) ?? most(found.filter((e) => e.naming)) ?? most(found)
  return best ? { level: best.level, words: quote(best) } : null
}

/** Two skills of one direction tell much the same story, so a third needs a strong case. */
const SAME_DIRECTION = 2
const STRONG_CASE = 0.9

/**
 * The skills to put forward, strongest first, as many as a quest can show. A record that
 * names every skill comes from a job on file; there, skills that only some jobs consist of are left
 * out. A shorter one comes from a text, and what it names it has called for.
 */
export function suggest(weights: Partial<Record<FacetId, number>>, most: number = SKILLS_AT_MOST): FacetId[] {
  const onFile = FACETS.every((f) => weights[f.id] !== undefined)
  const strongest = new Map<FacetId, number>()
  for (const { id, offer, mergedWith } of FACETS) {
    const weight = weights[id] ?? 0
    if (weight <= 0 || offer === 'no' || (offer === 'conditional' && onFile)) continue
    const shown = mergedWith ?? id
    strongest.set(shown, Math.max(weight, strongest.get(shown) ?? 0))
  }
  const chosen: FacetId[] = []
  const inDirection = new Map<DomainId, number>()
  for (const [id, weight] of [...strongest].sort((a, b) => b[1] - a[1])) {
    const { domain } = facetOf(id)
    const there = inDirection.get(domain) ?? 0
    if (chosen.length >= most) break
    if (there >= SAME_DIRECTION && (there > SAME_DIRECTION || weight < STRONG_CASE)) continue
    chosen.push(id)
    inDirection.set(domain, there + 1)
  }
  return chosen
}

/**
 * What to put before the person who writes: skills their own words name, and, apart from them,
 * skills that often stand out in the job they named. The second list is only ever shown with its source.
 */
export function propose({ facets, role, notNeeded }: Pick<Understood, 'facets' | 'role' | 'notNeeded'>, most: number = SKILLS_AT_MOST): { named: FacetId[]; usual: FacetId[] } {
  const named = suggest(Object.fromEntries(facets.map((f) => [f.facet, f.weight])), most)
  const usual = role ? suggest(role.role.weights, most + named.length + notNeeded.length).filter((id) => !named.includes(id) && !notNeeded.includes(id)) : []
  return { named, usual: usual.slice(0, most) }
}

/** One text in each language that goes through every kind of line. */
const READ_AHEAD: Text = {
  en: 'About us\nWe are a bakery and we look for somebody who is never late.\nYour tasks\nThe lift has its moods, and so has the front door.\nThree years of experience.',
  fr: 'Qui sommes-nous\nNous sommes une boulangerie et nous cherchons quelqu’un de ponctuel.\nVos tâches\nLe monte-charge a ses humeurs, et la porte d’entrée aussi.\nTrois ans d’expérience.',
}
// Patterns and tables are only made ready when they are first used. Nobody who types should wait for that.
understand(READ_AHEAD.en)
understand(READ_AHEAD.fr)
