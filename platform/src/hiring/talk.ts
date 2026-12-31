import { said, type Phrase } from '@/core/schema'
import { propose, type Understood } from '@/hiring/brief'
import { sourceOf } from '@/hiring/roles'
import { plural, trIn, type Lang, type Text } from '@/i18n/text'
import { SKILLS_AT_MOST } from '@/quests/model'
import { domain, DOMAIN_IDS, facet, type DomainId, type FacetId } from '@/science/taxonomy'

/**
 * The platform's side of the conversation about a new job, in the language of whoever writes. It
 * says what it read, what nobody may ask for and what no quest shows, and it asks one thing at a
 * time. It never decides: a person ticks every skill and ties it to a task of the job.
 */

/** A skill to tick, with the reason why it is on the list. */
export interface Offer {
  facet: FacetId
  name: string
  because: string
  /** The sentence of the text that already says which task needs it. */
  task: string | null
}

export type Turn =
  | { kind: 'greeting'; say: string; example: string }
  /** Needs no answer. `about` quotes the words it speaks of. */
  | { kind: 'remark'; say: string; about: string | null }
  /** Any number can be ticked. A tick means: the job needs this. */
  | { kind: 'skills'; say: string; offers: Offer[] }
  /** Here a tick means the opposite: this one can wait for the interview. */
  | { kind: 'too-many'; say: string; offers: Offer[] }
  /** The words in `about` can mean several things, or a whole sentence was not understood. A tick says what is meant. */
  | { kind: 'meaning'; say: string; about: string; offers: Offer[] }
  /** Answered in the writer's own words. They become `task` or `reason` of the need. */
  | { kind: 'task' | 'reason'; say: string; facet: FacetId }
  /** `about` quotes a sentence in which no skill was found. Null: nothing in the whole text. */
  | { kind: 'directions'; say: string; about: string | null; directions: Array<{ domain: DomainId; say: string }> }
  | { kind: 'done'; say: string }

/** What has been decided so far. The page keeps it, lets `tick` and `write` add each answer, and hands it back for the next question. */
export interface Settled {
  needs: ReadonlyArray<{ facet: FacetId; task: Phrase | null; reason: Phrase | null }>
  /** Every skill that was on a list, ticked or not. */
  seen: readonly FacetId[]
  /** Every `about` that was asked about, answered or passed over. */
  meant: readonly string[]
}

/** Where every conversation begins. */
export const NOTHING_SETTLED: Settled = { needs: [], seen: [], meant: [] }

const T = {
  greeting: { en: 'What will this person do? Describe a normal day in three sentences.', fr: 'Que fera cette personne ? Décrivez une journée normale en trois phrases.' },
  one: { en: 'Your text speaks of one skill. Does the job really need it?', fr: 'Votre texte parle d’une compétence. Le poste la demande-t-il vraiment ?' },
  several: { en: 'Your text speaks of these skills. Which ones can the job not do without?', fr: 'Votre texte parle de ces compétences. Desquelles le poste ne peut-il pas se passer ?' },
  many: { en: 'Your text speaks of {n} skills. Which two or three matter most?', fr: 'Votre texte parle de {n} compétences. Quelles sont les deux ou trois qui comptent le plus ?' },
  oneMore: { en: 'Now your text speaks of one more skill. Does the job really need it?', fr: 'Votre texte parle maintenant d’une compétence de plus. Le poste la demande-t-il vraiment ?' },
  severalMore: { en: 'Now your text speaks of {n} more skills. Which ones can the job not do without?', fr: 'Votre texte parle maintenant de {n} compétences de plus. Desquelles le poste ne peut-il pas se passer ?' },
  titleOnly: { en: 'From the title alone, these skills often stand out in this job. Which ones does yours need?', fr: 'D’après le seul intitulé, ces compétences ressortent souvent dans ce métier. Lesquelles votre poste demande-t-il ?' },
  mixed: { en: 'The first one is in your text, the others often stand out in this job. Which ones does yours need?', fr: 'La première est dans votre texte, les autres ressortent souvent dans ce métier. Lesquelles votre poste demande-t-il ?' },
  often: { en: 'Often stands out for “{job}”. Source: {source}.', fr: 'Ressort souvent pour « {job} ». Source : {source}.' },
  tooMany: { en: 'A quest shows three skills at most. Which ones can wait for the interview?', fr: 'Une quête montre trois compétences au plus. Lesquelles peuvent attendre l’entretien ?' },
  task: { en: 'Which task needs “{skill}”? People who apply will read your sentence.', fr: 'Quelle tâche demande « {skill} » ? Les personnes qui postulent liront votre phrase.' },
  nothing: { en: 'No skill in these words yet. What comes closest to the work?', fr: 'Ces mots ne parlent encore d’aucune compétence. Qu’est-ce qui se rapproche le plus du travail ?' },
  near: { en: 'This sentence did not lead to a skill. Is it about one of these?', fr: 'Cette phrase n’a mené à aucune compétence. Parle-t-elle de l’une de celles-ci ?' },
  unplaced: { en: 'This sentence did not lead to a skill. What comes closest to it?', fr: 'Cette phrase n’a mené à aucune compétence. Qu’est-ce qui s’en rapproche le plus ?' },
  unticked: { en: 'Nothing is ticked yet. What comes closest to the work?', fr: 'Rien n’est encore coché. Qu’est-ce qui se rapproche le plus du travail ?' },
  within: { en: 'Here is what a quest can show about that. Which ones does the job need?', fr: 'Voici ce qu’une quête peut en montrer. Quelles compétences le poste demande-t-il ?' },
  done: { en: 'That is enough for a quest. You can still change every word.', fr: 'C’est assez pour une quête. Vous pouvez encore changer chaque mot.' },
  doneWithOne: { en: 'One skill is enough for a quest. Another sentence about the day would tell you more.', fr: 'Une compétence suffit pour une quête. Une phrase de plus sur la journée vous en dirait davantage.' },
  interview: { en: 'No quest shows {what}. Keep {it} for the interview.', fr: 'Aucune quête ne montre {what}. Gardez {it} pour l’entretien.' },
  firstDay: { en: 'No quest checks {what}. Put {it} on the list for the first day.', fr: 'Aucune quête ne vérifie {what}. Mettez {it} dans la liste du premier jour.' },
  foreign: { en: 'This is in another language and was not read. If it matters, write it in English or French.', fr: 'Ceci est dans une autre langue et n’a pas été lu. Si c’est important, écrivez-le en français ou en anglais.' },
} satisfies Record<string, Text>

const LEVEL: Record<1 | 2 | 3, Text> = {
  1: { en: 'This sounds like a first job. The places will be set for that, the same for everybody.', fr: 'Cela ressemble à un premier emploi. Les lieux seront réglés pour cela, les mêmes pour tout le monde.' },
  2: { en: 'This asks for some experience. The places will be set for that, the same for everybody.', fr: 'Cela demande un peu d’expérience. Les lieux seront réglés pour cela, les mêmes pour tout le monde.' },
  3: { en: 'This asks for a lot of experience. The places will be more demanding, the same for everybody.', fr: 'Cela demande beaucoup d’expérience. Les lieux seront plus exigeants, les mêmes pour tout le monde.' },
}

/** Only some jobs really consist of these. Whoever writes says why this one does. */
const REASON: Partial<Record<FacetId, Text>> = {
  vigilance: { en: 'Does this job mostly consist of watching something for a long time? Say what, and for how long.', fr: 'Ce poste consiste-t-il surtout à surveiller quelque chose pendant longtemps ? Dites quoi, et pendant combien de temps.' },
  pressure: { en: 'Are there regular moments when several things must be done at once, against the clock? Name one.', fr: 'Y a-t-il régulièrement des moments où plusieurs choses doivent être faites en même temps, contre la montre ? Citez-en un.' },
}

/** The eight directions of the compass, the way one would say them at work. */
export const DIRECTIONS: Record<DomainId, Text> = {
  reasoning: { en: 'Finding out why, and deciding', fr: 'Comprendre pourquoi, et décider' },
  planning: { en: 'Putting the work in order', fr: 'Mettre le travail dans l’ordre' },
  rigour: { en: 'Getting it right, and on time', fr: 'Faire juste, et à l’heure' },
  tenacity: { en: 'Starting, and not giving up', fr: 'Se lancer, et ne pas lâcher' },
  cooperation: { en: 'Being there for other people', fr: 'Être là pour les autres' },
  influence: { en: 'Explaining things, and leading people', fr: 'Expliquer, et diriger une équipe' },
  adaptability: { en: 'Coping when things change', fr: 'Faire face quand les choses changent' },
  creativity: { en: 'Finding another way', fr: 'Trouver une autre solution' },
}

/** Days described the way they help most: what somebody does, and what goes wrong. */
const EXAMPLES: readonly [Text, ...Text[]] = [
  {
    en: 'Takes in the goods at six and checks every crate against the order. When something is missing, calls the supplier and finds another way before the kitchen opens. Leaves a clear note for the evening team.',
    fr: 'Réceptionne la marchandise à six heures et contrôle chaque caisse avec le bon de commande. S’il manque quelque chose, appelle le fournisseur et trouve une autre solution avant l’ouverture de la cuisine. Laisse une consigne claire à l’équipe du soir.',
  },
  {
    en: 'Forty people come to the counter every morning, each with another question. Listens first, then explains the form in plain words. Decides alone which cases cannot wait.',
    fr: 'Quarante personnes viennent au guichet chaque matin, chacune avec une autre question. Écoute d’abord, puis explique le formulaire avec des mots simples. Décide sans aide quels dossiers ne peuvent pas attendre.',
  },
  {
    en: 'Eight bicycles a day, and each one is broken in its own way. Looks for the cause before ordering a part. Shows the two apprentices how it is done.',
    fr: 'Huit vélos par jour, et chacun a sa panne. Cherche la cause avant de commander une pièce. Montre aux deux apprentis comment faire.',
  },
]

/** The first thing anybody reads. A House that already has jobs online sees another example each time. */
export function greet(language: Lang, jobsSoFar = 0): Turn {
  return { kind: 'greeting', say: trIn(language, T.greeting), example: trIn(language, EXAMPLES[jobsSoFar % EXAMPLES.length] ?? EXAMPLES[0]) }
}

const QUOTED: Text = { en: '“{words}”', fr: '« {words} »' }
const AND: Text = { en: '{some} and {last}', fr: '{some} et {last}' }

function listed(topics: readonly Phrase[], language: Lang): string {
  const quoted = topics.map((topic) => trIn(language, QUOTED, { words: said(topic, language) }))
  const last = quoted.pop() ?? ''
  return quoted.length === 0 ? last : trIn(language, AND, { some: quoted.join(', '), last })
}

/**
 * What there is to say about a text before anything is asked. First what nobody may ask for. With
 * `before`, what was understood of a shorter text, only what is new is said.
 */
export function remarks(understood: Understood, before: Understood | null = null): Turn[] {
  const { lang, declined, unseen, experience, foreign } = understood
  /** Words added to a wish that had its answer already are quoted without the old ones. */
  const added = ({ words, answer }: Understood['declined'][number]): string => {
    const earlier = before?.declined.find((d) => d.answer.en === answer.en)?.words
    return earlier !== undefined && words.startsWith(`${earlier}, `) ? words.slice(earlier.length + 2) : words
  }
  const turns: Turn[] = declined.filter((d) => d.goes === 'nowhere' || d.goes === 'advert').map((d) => ({ kind: 'remark', say: trIn(lang, d.answer), about: added(d) }))
  for (const [when, text] of [['first-day', T.firstDay], ['interview', T.interview]] as const) {
    const known = (before?.unseen ?? []).filter((u) => u.when === when).map((u) => said(u.topic, lang))
    const topics = unseen.filter((u) => u.when === when && !known.includes(said(u.topic, lang))).map((u) => u.topic)
    const it = lang === 'fr' ? plural(topics.length, 'cela', 'tout cela', 'fr') : plural(topics.length, 'it', 'them')
    if (topics.length > 0) turns.push({ kind: 'remark', say: trIn(lang, text, { what: listed(topics, lang), it }), about: null })
  }
  if (experience) turns.push({ kind: 'remark', say: trIn(lang, LEVEL[experience.level]), about: experience.words })
  const [line] = foreign
  if (line !== undefined) turns.push({ kind: 'remark', say: trIn(lang, T.foreign), about: foreign.length > 1 ? `${line} …` : line })
  const told = new Set((before ? remarks(before) : []).map((turn) => JSON.stringify(turn)))
  return turns.filter((turn) => !told.has(JSON.stringify(turn)))
}

/** As many skills as one need to choose from. The rest of a long advert is not worth a fifth bubble. */
const OFFERS_AT_MOST = 8

const COUNT: Record<Lang, readonly string[]> = {
  en: ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'],
  fr: ['aucune', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit'],
}

/** Two skills that no quest can tell apart yet are asked about once, under the name that the text calls for most. */
const standsFor = (id: FacetId): FacetId => facet(id).mergedWith ?? id

/** Whether nobody has been asked about a skill so far. */
function stillOpen({ seen, needs }: Settled): (id: FacetId) => boolean {
  const asked = new Set([...seen, ...needs.map((n) => n.facet)].map(standsFor))
  return (id) => !asked.has(standsFor(id))
}

/** The skills not yet put forward, or null when there are none. */
function nextList(understood: Understood, settled: Settled): Turn | null {
  const { lang, facets, role } = understood
  const { seen } = settled
  const fresh = stillOpen(settled)
  const inText = facets.filter((f, i) => facet(f.facet).offer !== 'no' && facets.findIndex((o) => standsFor(o.facet) === standsFor(f.facet)) === i).slice(0, OFFERS_AT_MOST)
  const named = inText.filter((f) => fresh(f.facet)).map((f): Offer => ({ facet: f.facet, name: trIn(lang, facet(f.facet).name), because: trIn(lang, f.because), task: f.tasks[0] ?? null }))
  // With two skills in their own words nobody needs to be told what is usual.
  const often = role && inText.length < 2 ? propose(understood).usual.filter(fresh) : []
  const usual = role ? often.map((id): Offer => ({ facet: id, name: trIn(lang, facet(id).name), because: trIn(lang, T.often, { job: role.role.title, source: sourceOf(role.role) }), task: null })) : []
  const offers = [...named, ...usual]
  if (offers.length === 0) return null

  const again = seen.length > 0
  const say = usual.length > 0 ? (named.length > 0 ? T.mixed : T.titleOnly) : named.length === 1 ? (again ? T.oneMore : T.one) : again ? T.severalMore : named.length > SKILLS_AT_MOST ? T.many : T.several
  return { kind: 'skills', say: trIn(lang, say, { n: COUNT[lang][named.length] ?? named.length }), offers }
}

/** With two skills the picture is clear. Before that, a sentence nobody could read is worth a question. */
const ENOUGH = 2
const GUESSES_AT_MOST = 3

/** Asks about the next sentence that led nowhere. Null when none is left, or when all it could be about has been decided. */
function nextUnread({ lang, unplaced }: Understood, settled: Settled): Turn | null {
  if (settled.needs.length >= ENOUGH) return null
  const fresh = stillOpen(settled)
  for (const { sentence, near } of unplaced) {
    if (settled.meant.includes(sentence)) continue
    if (near.length === 0) return directions(lang, T.unplaced, sentence)
    const open = near.filter((id, i) => fresh(id) && near.findIndex((o) => standsFor(o) === standsFor(id)) === i).slice(0, GUESSES_AT_MOST)
    const offers = open.map((id): Offer => ({ facet: id, name: trIn(lang, facet(id).name), because: trIn(lang, facet(id).definition), task: sentence }))
    if (offers.length > 0) return { kind: 'meaning', say: trIn(lang, T.near), about: sentence, offers }
  }
  return null
}

const directions = (lang: Lang, say: Text, about: string | null): Turn => ({ kind: 'directions', say: trIn(lang, say), about, directions: DOMAIN_IDS.map((id) => ({ domain: id, say: trIn(lang, DIRECTIONS[id]) })) })

/** The one thing to ask next, or that everything needed is there. */
export function ask(understood: Understood, settled: Settled): Turn {
  const { lang } = understood
  const { needs, meant } = settled
  const list = nextList(understood, settled)
  if (list) return list
  const open = needs.length < SKILLS_AT_MOST ? understood.asks.find((a) => !meant.includes(a.words) && !a.choices.some((c) => needs.some((n) => n.facet === c.facet))) : undefined
  if (open) {
    const offers = open.choices.map((c): Offer => ({ facet: c.facet, name: trIn(lang, facet(c.facet).name), because: trIn(lang, c.text), task: null }))
    return { kind: 'meaning', say: trIn(lang, open.question), about: open.words, offers }
  }
  const unread = nextUnread(understood, settled)
  if (unread) return unread
  if (needs.length === 0) return directions(lang, settled.seen.length > 0 ? T.unticked : T.nothing, null)
  if (needs.length > SKILLS_AT_MOST) {
    const offers = needs.map((n): Offer => ({ facet: n.facet, name: trIn(lang, facet(n.facet).name), because: trIn(lang, facet(n.facet).definition), task: n.task === null ? null : said(n.task, lang) }))
    return { kind: 'too-many', say: trIn(lang, T.tooMany), offers }
  }
  const without = needs.find((n) => n.task === null)
  if (without) return { kind: 'task', say: trIn(lang, T.task, { skill: facet(without.facet).name }), facet: without.facet }
  for (const { facet: id, reason } of needs) {
    const question = REASON[id]
    if (question && reason === null) return { kind: 'reason', say: trIn(lang, question), facet: id }
  }
  return { kind: 'done', say: trIn(lang, needs.length === 1 ? T.doneWithOne : T.done) }
}

/** The skills of one direction, for somebody who found no words for the work. `sentence`: the one that was asked about; it names the task. */
export function skillsIn(direction: DomainId, language: Lang, sentence: string | null = null): Turn {
  const offers = domain(direction)
    .facets.map(facet)
    .filter((f) => f.offer !== 'no' && f.mergedWith === null)
    .map((f): Offer => ({ facet: f.id, name: trIn(language, f.name), because: trIn(language, f.definition), task: sentence }))
  return { kind: 'skills', say: trIn(language, T.within), offers }
}

/** What is decided once somebody has ticked some of the offers of a turn. An empty list passes the question over. */
export function tick(settled: Settled, turn: Turn, ticked: readonly FacetId[]): Settled {
  if (turn.kind === 'too-many') return { ...settled, needs: settled.needs.filter((n) => !ticked.includes(n.facet)) }
  const meant = (turn.kind === 'meaning' || turn.kind === 'directions') && turn.about !== null ? [...settled.meant, turn.about] : settled.meant
  if (turn.kind !== 'skills' && turn.kind !== 'meaning') return { ...settled, meant }
  const chosen = turn.offers.filter((o) => ticked.includes(o.facet))
  // A skill that is on the list already stays there once. A sentence it lacked so far is welcome.
  const known = settled.needs.map((n) => ({ ...n, task: n.task ?? chosen.find((o) => o.facet === n.facet)?.task ?? null }))
  const more = chosen.filter((o) => !settled.needs.some((n) => standsFor(n.facet) === standsFor(o.facet)))
  return {
    needs: [...known, ...more.map((o) => ({ facet: o.facet, task: o.task, reason: null }))],
    seen: [...new Set([...settled.seen, ...turn.offers.map((o) => o.facet)])],
    meant,
  }
}

/** What is decided once somebody has written the task, or the reason, that was asked for. A blank line decides nothing. */
export function write(settled: Settled, turn: Turn, words: string): Settled {
  const line = words.trim()
  if ((turn.kind !== 'task' && turn.kind !== 'reason') || line === '') return settled
  return { ...settled, needs: settled.needs.map((n) => (n.facet !== turn.facet ? n : turn.kind === 'task' ? { ...n, task: line } : { ...n, reason: line })) }
}
