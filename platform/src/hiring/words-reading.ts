import { lexicon, type Hit, type Lexicon, type Row } from '@/hiring/lexicon'
import { MUST, NOT, NOT_A_NO, NOT_NEEDED, WISH, type Cue } from '@/hiring/words-cues'
import { experienceClues, type Level } from '@/hiring/words-experience'
import { FINE, NOBODY_MAY_ASK, NO_QUEST_SHOWS, type Forbidden, type Unshown } from '@/hiring/words-limits'
import { AMBIGUOUS, type Ambiguous } from '@/hiring/words-questions'
import { HINTED, SAID, type SkillRow } from '@/hiring/words-skills'
import { LONG_ENOUGH, mended } from '@/hiring/words-spelling'
import { TASKS } from '@/hiring/words-tasks'
import { familyOf, type Clause, type Word } from '@/hiring/words-text'
import { TRAPS } from '@/hiring/words-traps'
import type { Lang } from '@/i18n/text'
import type { FacetId } from '@/science/taxonomy'

/**
 * Reads one clause of a brief against the tables. Everything found keeps its place in the text,
 * and whatever a "not", a "no need for" or an "ideally" says about it.
 */

/** 'said': the skill is written. 'task': an everyday task that often takes it. 'hinted': a word that can also mean something else. */
export type Kind = 'said' | 'task' | 'hinted'
export type Strength = 'essential' | 'asked' | 'welcome'

export interface Place {
  start: number
  end: number
}

export interface Clue extends Place {
  facet: FacetId
  kind: Kind
  strength: Strength
  /** How many words of the table stand there. */
  named: number
  /** A comma stands in the middle. */
  broken: boolean
}

export interface Reading {
  clues: Clue[]
  notNeeded: FacetId[]
  questions: Array<Place & { about: Ambiguous }>
  forbidden: Array<Place & { about: Forbidden }>
  unshown: Array<Place & { about: Unshown; welcome: boolean }>
  experience: Array<Place & { level: Level; figures: boolean; naming: boolean; welcome: boolean }>
}

const T = {
  said: lexicon(SAID),
  hinted: lexicon(HINTED),
  tasks: lexicon(TASKS),
  traps: lexicon(TRAPS),
  ambiguous: lexicon(AMBIGUOUS),
  forbidden: lexicon(NOBODY_MAY_ASK),
  unshown: lexicon(NO_QUEST_SHOWS),
  fine: lexicon(FINE),
  notNeeded: lexicon(NOT_NEEDED),
  not: lexicon(NOT),
  notANo: lexicon(NOT_A_NO),
  must: lexicon(MUST),
  wish: lexicon(WISH),
}

const KNOWN = (['en', 'fr'] as const).map((language) => {
  const all = Object.values(T).map((table) => table.vocabulary[language])
  return { language, families: new Set(all.flatMap((v) => [...v.families])), beginnings: [...new Set(all.flatMap((v) => [...v.beginnings]))] }
})
const isKnown = (word: Word): boolean => KNOWN.some((k) => k.families.has(word.family[k.language]) || k.beginnings.some((b) => word.form.startsWith(b)))

/** The word somebody meant to type, where one letter of a long word slipped. A word the tables know is never touched. */
export function asMeant(word: Word): Word {
  const form = word.form.length < LONG_ENOUGH || isKnown(word) ? null : mended(word.form)
  return form === null ? word : { ...word, form, family: { en: familyOf(form, 'en'), fr: familyOf(form, 'fr') } }
}

const share = (a: Hit<Row>, b: Hit<Row>): boolean => a.on.some((i) => b.on.includes(i))
/** b names every word that a names, so it says at least as much. */
const covers = (b: Hit<Row>, a: Hit<Row>): boolean => a.on.every((i) => b.on.includes(i))
const longer = (b: Hit<Row>, a: Hit<Row>): boolean => b.on.length > a.on.length && covers(b, a)

interface Range {
  from: number
  to: number
}

const STOPS_NOT = new Set('and but who that when if because et mais qui que quand si pour car'.split(' '))
const NOT_REACHES = 5
const JOINS = new Set(['and', 'et', '&', 'or', 'ou'])
/** Where a stretch such as "knowledge of ..." ends. */
const ENDS = new Set('who that which is are was were will would can must should when such including preferred ideally idealement qui que dont est sont sera seront serait doit tel telle tels telles comme notamment requis requise required needed necessary exige exigee souhaite souhaitee necessaire obligatoire indispensable for pour avec with'.split(' '))
const ARTICLES = new Set(['the', 'a', 'an', 'un', 'une'])
const GOES_ON = 7
/** "Risk analytics expertise": in English the trade can stand in front. */
const TRADE_BEFORE = new Set(['expertise', 'knowledge'])
const NAMES_NEXT = new Set('of in on about with across around within for regarding'.split(' '))
const NO_TRADE = new Set('have having bring bringing provide provides share sharing demonstrate demonstrated proven strong solid good deep great sound basic working excellent extensive specialist existing your his her their our'.split(' '))
const GOES_BACK = 4

/** Nobody stops reading at "checks every" or « soutient ceux ». A quote that ends with one of these goes on. */
const LEAVES_OPEN = new Set(
  (
    'the a an each every all any with after before for to of from at by about who that which when if until while what how somebody someone everybody everyone they he she we you is are was be has not gets our your their his her ' +
    'le la les l un une des du de d en dans au aux chaque tous toutes avec sans apres avant pour par chez entre ceux celles celui celle qui que qu ce quand si on il elle ils elles nous vous lui leur leurs son sa ses notre votre vos nos est sont fasse'
  ).split(' '),
)
const GOES_ON_AFTER = 4
/** "Notices when a child" waits for what the child does, « jusqu’à ce que le dossier » for what becomes of it. */
const WAITS = new Set(['when', 'if', 'until', 'quand', 'lorsque', 'lorsqu', 'si', 'jusqu'])
const WAITS_AT_MOST = 6
const NEW_THOUGHT = new Set([...'because before after so where while parce avant apres car alors ou pendant pour'.split(' '), ...JOINS])
const SMALL = new Set([...LEAVES_OPEN, ...JOINS, ...'in into on over as such using like related etc en dans sur vers comme lors dont'.split(' ')])
const isSmall = (word: Word | undefined): boolean => !word || SMALL.has(word.form)
const FRENCH_NO = new Set(['pas', 'jamais', 'rien'])
const BEFORE_NO = new Set(['ne', 'n', 'se', 's', 'le', 'l', 'la', 'les', 'y', 'en'])

/** Reads one clause. `spoken` is its language, or null when it does not tell; then `usual` comes first and the other language fills the gaps. */
export function readClause(clause: Clause, spoken: Lang | null, usual: Lang): Reading {
  const words = clause.words.map(asMeant)
  const own = spoken ?? usual
  const abroad = own === 'en' ? 'fr' : 'en'

  const look = <R extends Row>(table: Lexicon<R>): Hit<R>[] => {
    const here = table.find(words, own)
    // "Team player" in a French sentence is still a team player. Single words are too often false friends.
    const there = table.find(words, abroad).filter((h) => (spoken === null || h.on.length > 1) && !here.some((x) => share(x, h)))
    return [...here, ...there]
  }

  const traps = look(T.traps)
  const fine = look(T.fine)
  // "Pregnant women" may be patients. "No pregnant women" is another matter.
  const forbidden = longest(look(T.forbidden).filter((h) => !fine.some((f) => share(f, h) && !longer(h, f))))
  const free = (h: Hit<Row>): boolean => !traps.some((t) => covers(t, h)) && !forbidden.some((f) => covers(f, h))
  const saidFirst = longest(look(T.said).filter(free))
  const unshown = longest(look(T.unshown).filter((h) => free(h) && ![...fine, ...forbidden].some((f) => share(f, h)))).filter((h) => !saidFirst.some((s) => longer(s, h)))
  const said = saidFirst.filter((h) => !unshown.some((u) => covers(u, h)))
  const ambiguous = longest(look(T.ambiguous).filter((h) => free(h) && !said.some((s) => covers(s, h)) && !unshown.some((u) => covers(u, h))))

  const segment: number[] = []
  words.forEach((w, i) => segment.push((segment[i - 1] ?? 0) + (i > 0 && w.breaks ? 1 : 0)))
  const experience = experienceClues({ ...clause, words }, own)
  // What follows "experience in" or "knowledge of" names a trade; a task in there is not a task of this job.
  const trade = [...unshown.filter((h) => h.row.goesOn), ...experience]
  const ofTrade = (h: Hit<Row>): boolean => trade.some((t) => t.from <= h.from && segment[t.from] === segment[h.from])
  const tasks = longest((spoken === null ? look(T.tasks) : T.tasks.find(words, own)).filter((h) => free(h) && !ofTrade(h) && !said.some((s) => share(s, h)) && !unshown.some((u) => covers(u, h))))
  const hinted = longest(T.hinted.find(words, own).filter((h) => free(h) && !ofTrade(h) && ![...said, ...tasks, ...ambiguous, ...unshown].some((s) => share(s, h))))

  const things = [...said, ...tasks, ...hinted, ...ambiguous, ...unshown, ...forbidden]
  const segmentStart = (i: number): number => segment.indexOf(segment[i] ?? 0)
  const segmentEnd = (i: number): number => segment.lastIndexOf(segment[i] ?? 0) + 1

  const scope = (cue: Hit<Cue>): Range => {
    const start = segmentStart(cue.from)
    const behind = things.some((h) => h.from >= start && h.from < cue.from && h.to <= cue.from + 1) || experience.some((e) => e.from >= start && e.to <= cue.from)
    if (cue.row.reach === 'around' && behind) {
      let from = start
      // "Excel, SAP and English are a plus": the whole list is.
      if (words.slice(start, cue.from).some((w) => JOINS.has(w.form))) while (from > 0 && from - segmentStart(from - 1) <= 3) from = segmentStart(from - 1)
      return { from, to: cue.to }
    }
    return { from: cue.from, to: cue.row.reach === 'near' ? segmentEnd(cue.to - 1) : words.length }
  }

  const spare = (h: Hit<Row>): boolean => !things.some((t) => covers(t, h) && t.on.length > h.on.length)
  /** "Never late" and "without being asked" bring their own negation. It says nothing about the words behind it. */
  const ownWord = (h: Hit<Row>): boolean => things.some((t) => t.on.length > 1 && h.on[0] !== undefined && t.on.includes(h.on[0]))
  /** "Doesn't give up": the table knows it as "t give up". */
  const ownNo = (h: Hit<Row>): boolean => things.some((t) => t.on.length > 1 && share(t, h))
  const cancels = look(T.notANo)
  const refusals = look(T.notNeeded).filter((h) => !ownWord(h) && !cancels.some((c) => share(c, h)))
  const denied: Range[] = refusals.map(scope)
  for (const no of look(T.not)) {
    if (ownNo(no) || cancels.some((c) => share(c, no)) || refusals.some((r) => share(r, no))) continue
    let from = no.from
    for (let i = no.from - 1; i >= Math.max(0, no.from - 4) && own === 'fr'; i--) if (words[i]?.form === 'ne' || words[i]?.form === 'n') from = i
    let to = no.to
    while (to < Math.min(segmentEnd(no.from), no.to + NOT_REACHES) && !STOPS_NOT.has(words[to]?.form ?? '')) to++
    denied.push({ from, to })
  }
  const needed = longest(look(T.must)).filter((h) => spare(h) && !refusals.some((r) => share(r, h)) && !denied.some((d) => d.from < h.from && h.from < d.to)).map(scope)
  const wishes = longest(look(T.wish)).filter((h) => (spare(h) || unshown.some((u) => covers(u, h))) && !refusals.some((r) => share(r, h)))
  const wished = wishes.map(scope)

  const within = (h: { from: number }, ranges: readonly Range[]): boolean => ranges.some((r) => h.from >= r.from && h.from < r.to)
  /** Under a "no", or with one in the middle: "leads no team". */
  const refused = (h: Range): boolean => denied.some((d) => d.from < h.to && h.from < d.to && (h.from >= d.from || d.from > h.from))
  const place = (h: Range): Place => ({ start: words[h.from]?.start ?? clause.start, end: words[h.to - 1]?.end ?? clause.end })
  const quoted = (h: Range): Place => {
    let { from, to } = h
    if (own === 'fr' && words.slice(from, to).some((w) => FRENCH_NO.has(w.form))) while (from > 0 && !words[from]?.breaks && BEFORE_NO.has(words[from - 1]?.form ?? '')) from--
    const waits = words.slice(from, to).some((w) => WAITS.has(w.form))
    const last = Math.min(words.length, h.to + (waits ? WAITS_AT_MOST : GOES_ON_AFTER))
    while (to < last && !words[to]?.breaks && (LEAVES_OPEN.has(words[to - 1]?.form ?? '') || (waits && !NEW_THOUGHT.has(words[to]?.form ?? '')))) to++
    return place({ from, to })
  }
  const strength = (h: Hit<Row>): Strength => (within(h, wished) ? 'welcome' : within(h, needed) ? 'essential' : 'asked')

  const goesOn = (h: Hit<Unshown>): Range => {
    let { from, to } = h
    const last = Math.min(segmentEnd(h.to - 1), h.to + GOES_ON)
    if (own === 'en' && TRADE_BEFORE.has(words[to - 1]?.form ?? '') && !NAMES_NEXT.has(words[to]?.form ?? '')) {
      while (from > Math.max(segmentStart(h.from), h.from - GOES_BACK) && !isSmall(words[from - 1]) && !NO_TRADE.has(words[from - 1]?.form ?? '')) from--
      return { from, to }
    }
    // "Understanding of the trade", « maîtrise d’un outil »: only a later article begins something new.
    while (to < last && !ENDS.has(words[to]?.form ?? '') && !(to > h.to + 1 && ARTICLES.has(words[to]?.form ?? ''))) to++
    while (to > h.from + 1 && isSmall(words[to - 1])) to--
    return { from, to }
  }
  // "Knowledge of Excel" is about Excel.
  const lines = unshown.filter((h) => !within(h, denied)).map((h) => ({ h, range: h.row.goesOn ? goesOn(h) : h }))
  // "Fluent German" and "German and English" are one wish.
  for (const a of lines) {
    for (const b of lines) {
      if (a.h.row === b.h.row && b.range.from < a.range.to && a.range.from < b.range.to) a.range = b.range = { from: Math.min(a.range.from, b.range.from), to: Math.max(a.range.to, b.range.to) }
    }
  }
  const exact = lines.filter((a) => !(a.h.row.goesOn && lines.some((b) => b !== a && !b.h.row.goesOn && b.h.from >= a.range.from && b.h.to <= a.range.to)))

  const clues: Clue[] = []
  const notNeeded: FacetId[] = []
  for (const [kind, hits] of [['said', said], ['task', tasks], ['hinted', hinted]] as const) {
    for (const h of hits as readonly Hit<SkillRow>[]) {
      if (refused(h)) notNeeded.push(h.row.facet)
      else clues.push({ facet: h.row.facet, kind, strength: strength(h), named: h.on.length, broken: segment[h.from] !== segment[h.to - 1], ...quoted(h) })
    }
  }
  return {
    clues,
    notNeeded,
    questions: ambiguous.filter((h) => !within(h, denied)).map((h) => ({ about: h.row, ...place(h) })),
    forbidden: forbidden.filter((h) => !within(h, denied) || h.on.some((i) => denied.some((d) => d.from === i))).map((h) => ({ about: h.row, ...quoted(h) })),
    unshown: exact.map(({ h, range }) => ({ about: h.row, welcome: within(h, wished), ...place(range) })),
    experience: experience
      .filter((e) => !within(e, denied) || e.level === 1)
      // "Some experience" and « expérience souhaitée » are steps of their own. Only a wish beside them takes one off.
      .map((e) => ({ ...e, welcome: within(e, wishes.filter((w) => w.to <= e.from || w.from >= e.to).map(scope)), ...place(e) })),
  }
}

/** Of several phrases at one place, those that name the most words. */
function longest<R extends Row>(hits: readonly Hit<R>[]): Hit<R>[] {
  return hits.filter((h, i) => !hits.some((o, j) => longer(o, h) || (j < i && o.row === h.row && o.on.length === h.on.length && covers(o, h))))
}

/** How many skills, limits and questions a text names in each language. Decides when the small words do not. */
export function speaks(words: readonly Word[]): Record<Lang, number> {
  const count = (language: Lang): number => [T.said, T.ambiguous, T.unshown, T.forbidden, T.tasks].reduce((n, t) => n + t.find(words, language).length, 0)
  return { en: count('en'), fr: count('fr') }
}
