import { lexicon, type Row } from '@/hiring/lexicon'
import { fold, type Clause } from '@/hiring/words-text'
import type { Lang } from '@/i18n/text'

/** How much experience a text asks for: 1 a first job, 2 some, 3 a lot. The same three steps as the level of a job. */
export type Level = 1 | 2 | 3

export interface Experience {
  level: Level
  /** The stretch of text that says so. */
  words: string
}

/** "Ten years would be nice": what is only welcome counts one step less. */
export const oneStepLess = (level: Level): Level => (level === 3 ? 2 : 1)

interface LevelRow extends Row {
  level: Level
  /** Only counts where the job itself is named: "junior developer", never "trains the juniors". */
  naming: boolean
}

const LEVELS: readonly LevelRow[] = [
  {
    level: 1,
    naming: false,
    en: 'no/without … experience, =no prior/previous experience, first job, entry level, beginner/beginners, school leaver/leavers, experience not/isn … needed/necessary/required/essential, not/t need … experience, we … train/teach you',
    fr: 'aucune/sans/pas … expérience, débutant/débutante/débutants, premier emploi/poste/job, expérience pas/non _ nécessaire/requise/exigée/obligatoire/demandée, =sans =expérience, on/nous vous/te form*, jeune diplômé',
  },
  {
    level: 1,
    naming: true,
    en: '=junior, =trainee, =apprentice, =apprenticeship, =intern, =internship, =graduate, recent/fresh graduate',
    fr: '=junior, =apprenti/=apprentie, =stage, =stagiaire, =alternance, =alternant/=alternante, contrat/place/formation _ apprentissage/alternance, jeune diplômé',
  },
  {
    level: 2,
    naming: false,
    en: 'some/first/initial/previous/prior/relevant/proven/good/similar experience, =experienced, experience/background with/in/as/of/working, track record, several years',
    fr: 'première/bonne/réelle/préalable/quelque/similaire expérience, =expérimenté/=expérimentée/=expérimentés, =confirmé/=confirmée, expérience … souhaitée/requise/exigée/similaire/en/dans/comme/avec, plusieurs années',
  },
  {
    level: 3,
    naming: false,
    en: 'extensive/considerable/strong/solid/significant/substantial/long/deep/broad/vast experience, =seasoned, =veteran, highly/very experienced, many years, years of experience',
    fr: 'solide/longue/grande/large/forte/vaste/riche expérience, expérience … solide/significative/confirmée/approfondie/longue, très expérimenté/expérimentée, chevronné*, aguerri*, nombreuses années, années _ expérience',
  },
  { level: 3, naming: true, en: '=senior, =principal', fr: '=senior, =sénior' },
]

const table = lexicon(LEVELS)

const ONES = 'zero one two three four five six seven eight nine ten eleven twelve'.split(' ')
const UNITES = 'zero un deux trois quatre cinq six sept huit neuf dix onze douze'.split(' ')

function numberOf(word: string): number {
  if (/^\d/.test(word)) return Number.parseInt(word, 10)
  if (word === 'une') return 1
  if (word === 'quinze' || word === 'fifteen') return 15
  if (word === 'vingt' || word === 'twenty') return 20
  return Math.max(ONES.indexOf(word), UNITES.indexOf(word))
}

const FIGURE = `(\\d{1,2}|${[...new Set([...ONES, ...UNITES, 'une', 'quinze', 'fifteen', 'vingt', 'twenty'])].join('|')})`
const UPTO = '(?:\\s*(?:-|a|to|or|ou|et|and|/)\\s*\\d{1,2})?\\s*\\+?'
const YEARS = `(?:ans?|annees?|years?|yrs?)(?:')?`
const TRADE = '(?:experience|metier|anciennete|pratique|practice|in (?:a|the) (?:similar|same|trade|role|field|business|industry)|(?:dans|sur) (?:un|le|la) (?:poste|fonction|domaine|metier|branche|secteur)|on the job|working)'
// A number of years means experience only next to a word that says so: children, companies and contracts have years too.
const YEARS_OF_WORK = [
  new RegExp(`\\b${FIGURE}${UPTO}\\s*${YEARS}(?:\\s+(?!old|contract|contrat)[a-z'’-]+){0,4}?\\s+(?:d'|of )?${TRADE}`),
  new RegExp(`\\bexperience\\b[^.;,]{0,30}?\\b${FIGURE}${UPTO}\\s*${YEARS}`),
  new RegExp(`\\b(?:at least|minimum|min\\.?|au moins|au minimum|plus de|more than|over)\\s+(?:of |de |d')?${FIGURE}${UPTO}\\s*${YEARS}(?!\\s+(?:old|contract|contrat|de contrat))\\s+(?:in|as|en|comme|dans|chez|of)\\b`),
  new RegExp(`(?:^|,\\s*)${FIGURE}\\s*\\+\\s*${YEARS}`),
]

/** "At least five years in" is quoted without its last word. */
const LINKS = new Set(['in', 'as', 'of', 'with', 'en', 'dans', 'comme', 'avec', 'chez', 'de', 'd'])

/** A place in a clause that speaks of experience, by its first word and the word after the last. */
export interface ExperienceClue {
  level: Level
  from: number
  to: number
  /** Years in figures settle it; adjectives only count without them. */
  figures: boolean
  naming: boolean
}

/** Every place in a clause that says how much experience the job wants. What is denied or only welcome is for the reader to judge. */
export function experienceClues(clause: Clause, language: Lang): ExperienceClue[] {
  const clues: ExperienceClue[] = table.find(clause.words, language).map((hit) => ({ level: hit.row.level, from: hit.from, to: hit.to, figures: false, naming: hit.row.naming }))
  const folded = fold(clause.text)
  // Folding turns œ into two letters; no figure is worth guessing where the letters no longer line up.
  if (folded.length !== clause.text.length) return clues
  for (const pattern of YEARS_OF_WORK) {
    const m = pattern.exec(folded)
    const years = m ? numberOf(m[1] ?? '') : -1
    if (!m || years < 0) continue
    const start = clause.start + m.index
    const from = clause.words.findIndex((w) => w.end > start && /[\p{L}\p{N}]/u.test(w.form))
    const after = clause.words.findIndex((w) => w.start >= start + m[0].length)
    clues.push({ level: years < 1 ? 1 : years < 5 ? 2 : 3, from, to: after === -1 ? clause.words.length : after, figures: true, naming: false })
    break
  }
  return clues.map((clue) => {
    let { to } = clue
    while (to - 1 > clue.from && LINKS.has(clause.words[to - 1]?.form ?? '')) to--
    return { ...clue, to }
  })
}
