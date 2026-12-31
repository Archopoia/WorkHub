import { expect } from 'vitest'
import { createRng } from '@/core/rng'
import { answer, answersToRead, askReview, call, callQuestions, choiceOf, closeJob, decide, drawLots, invite, lockGuide, openCards, openDesk, rate, rateAnswer, receive, review, setAside, stopPlace, whomToMeet, withdraw, writeGuide, type Result } from '@/hiring/desk'
import { slotsIn } from '@/hiring/guide'
import { Desk, type Card, type Dossier, type GuideQuestion, type Member, type Moment, type Rating } from '@/hiring/model'
import type { Text } from '@/i18n/text'
import type { StationId } from '@/science/evidence'
import { RUNGS } from '@/science/rungs'
import { dairy, milkRound } from './dairy'

/**
 * The whole life of one job with twelve applicants, step by step, as it stood at 22 moments. What
 * the cards say is handed in from outside, so that the same life can be lived again with others.
 */

/* ───────── the people ───────── */

export const MAUDE: Member = { name: 'Maude Corminboeuf', role: 'Cheffe d’exploitation', trainedOn: '2027-01-20T08:00:00.000Z' }
export const YVAN: Member = { name: 'Yvan Pasquier', role: 'Responsable du dépôt', trainedOn: '2027-01-21T08:00:00.000Z' }
/** Somebody new, who has not learned yet what a count does and does not say. */
export const LINA: Member = { name: 'Lina Pittet', role: 'Cheffe d’équipe', trainedOn: null }

const NAMES = {
  awa: 'Awa Diallo',
  bruno: 'Bruno Favre',
  carla: 'Carla Nunes',
  dilan: 'Dilan Kaya',
  elise: 'Élise Rochat',
  farid: 'Farid Haddad',
  greta: 'Greta Baumann',
  hugo: 'Hugo Perrin',
  ines: 'Ines Moreau',
  jonas: 'Jonas Keller',
  kim: 'Kim Tran',
  lea: 'Léa Bonvin',
} as const
export type Who = keyof typeof NAMES
const isWho = (key: string): key is Who => key in NAMES
export const EVERYBODY: readonly Who[] = Object.keys(NAMES).filter(isWho)

export const idFor = (who: Who): string => `a-${who}001`
export const nameFor = (who: Who): string => NAMES[who]
export function whoIs(application: string): Who {
  const key = application.replace(/^a-|001$/g, '')
  if (!isWho(key)) throw new Error(`nobody is called ${application}`)
  return key
}

/** What Maude finds in the two written answers, 1 to 5. Léa wrote nothing for the second question. Greta is gone before anybody reads. */
export const WRITTEN: Readonly<Record<Who, readonly [Rating['value'], Rating['value']]>> = {
  awa: [5, 4],
  bruno: [3, 3],
  carla: [4, 2],
  dilan: [3, 4],
  elise: [2, 5],
  farid: [4, 4],
  greta: [null, null],
  hugo: [4, 3],
  ines: [3, 5],
  jonas: [1, 2],
  kim: [5, 5],
  lea: [4, null],
}

/** What the calls bring: Bruno's second answer stays below the middle description. */
export const CALLED: Readonly<Partial<Record<Who, readonly [Rating['value'], Rating['value']]>>> = {
  awa: [4, 4],
  bruno: [4, 2],
  dilan: [3, 3],
  farid: [5, 3],
  hugo: [3, 4],
  ines: [4, null],
  kim: [4, 5],
  lea: [3, 4],
}

/* ───────── what comes from the quest ───────── */

/** Everything in an application that comes from the quest. */
export interface Notes {
  cards: Card[]
  moments: Moment[]
  counted: Array<{ station: StationId; agrees: boolean }>
}

const PLACES: ReadonlyArray<{ station: StationId; about: readonly Card['facet'][] }> = milkRound.quest.stops
const TONES = ['strong', 'open', 'plain'] as const
const both = (text: string): Text => ({ en: text, fr: `${text}.` })

/** Notes as one person could bring them: counts, scenes and gaps by chance. */
export function notesBy(seed: string): Notes {
  const rng = createRng(`notes of ${seed}`)
  const cards = milkRound.needs.map(({ facet, task }): Card => {
    const places = rng.chance(0.8) ? PLACES.filter((p) => p.about.includes(facet)) : []
    const seen = places.map(({ station }) => ({
      station,
      edition: 1,
      lines: Array.from({ length: rng.int(1, 3) }, (_, i) => ({ text: both(`${facet} line ${i} ${rng.int(0, 999)}`), count: { hits: rng.int(0, 18), of: 18, low: 0.2, high: 0.8 } })),
    }))
    const measured = seen.length > 0
    return { facet, task, status: measured ? 'measured' : 'not-measured', because: measured ? null : both('Not visited'), seen, silent: both('This card does not tell everything'), otherwise: null, rung: rng.pick(RUNGS), remark: rng.chance(0.3) ? 'Mon écran s’est éteint une fois.' : null }
  })
  const moments = PLACES.flatMap(({ station, about }) => about.flatMap((facet) => Array.from({ length: rng.int(0, 2) }, (_, i): Moment => ({ facet, station, tone: rng.pick(TONES), text: both(`${facet} scene ${i} ${rng.int(0, 999)}`) }))))
  return { cards, moments, counted: PLACES.map(({ station }) => ({ station, agrees: true })) }
}

export function dossierOf(who: Who, { cards, moments }: Pick<Notes, 'cards' | 'moments'>, sentOn: string): Dossier {
  const number = EVERYBODY.indexOf(who) + 1
  return {
    application: idFor(who),
    house: dairy.id,
    job: milkRound.id,
    edition: 1,
    person: { name: NAMES[who], contact: `${who}@example.org` },
    lang: who === 'jonas' ? 'en' : 'fr',
    why: `Lettre ${number} : j’aime les routes du matin.`,
    answers: [
      { question: 'q1', text: `Réponse ${number} : j’appelle les deux fermes.` },
      { question: 'q2', text: who === 'lea' ? '  ' : `Récit ${number} : j’ai dessiné la consigne.` },
    ],
    dayOne: [
      { fact: 'Permis C valable', answer: 'yes', words: '' },
      { fact: 'Pouvoir commencer à 5 h', answer: 'talk', words: `Trajet ${number} : je viendrais à vélo.` },
    ],
    cards,
    moments,
    proof: [],
    notice: { edition: 3, on: sentOn, lang: 'fr' },
    replyKey: null,
    sentOn,
  }
}

/* ───────── time, and the rules that every step keeps ───────── */

/** An instant in 2027, from "02-15" and "09:30". */
export const at = (day: string, time = '09:00'): string => `2027-${day}T${time}:00.000Z`

function frozen<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value)
    Object.values(value).forEach(frozen)
  }
  return value
}

/** Takes one step, which must be possible, and checks what holds for all of them: nothing that was there is changed, the record only grows, and nobody else's application is touched. */
export function step(desk: Desk, run: (desk: Desk) => Result<Desk>): Desk {
  const before = frozen(desk)
  const after = allowed(run(before))
  if (after === before) return after
  expect(Desk.parse(after)).toEqual(after)
  const news = after.log.slice(before.log.length)
  before.log.forEach((line, i) => {
    const now = after.log[i]
    if (now === line) return
    // Only what was said by or about somebody who takes the application back leaves an older line, never the line itself.
    expect(news.some((e) => e.what === 'withdrawn' && e.application === line.application)).toBe(true)
    expect({ ...now, words: '' }).toEqual({ ...line, words: '' })
  })
  const touched = new Set(news.map((e) => e.application))
  for (const application of before.applications) if (!touched.has(application.dossier.application)) expect(after.applications).toContain(application)
  return after
}

/** What a step gives back, or the sentence with which it was refused. */
export function allowed<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.why.en)
  return result.value
}

/* ───────── the life of the job ───────── */

const STAGES = ['empty', 'arriving', 'reading', 'halfway', 'read', 'calling', 'called', 'drawn', 'movedUp', 'locked', 'invited', 'interviews', 'rated', 'opened', 'corrected', 'decided', 'answered', 'asked', 'reopened', 'metAgain', 'answeredAgain', 'over'] as const
export type StageId = (typeof STAGES)[number]

/** How things stood at one moment. */
export interface Stage {
  id: StageId
  desk: Desk
  now: string
}

export interface Life {
  stages: readonly Stage[]
  at: (id: StageId) => Stage
}

/** Reasons in the words of the people who decide. Each speaks of the work and of what was read or heard. */
export const REASONS = {
  carla: 'Votre récit de la consigne s’arrête au moment où l’autre ne comprend pas. Ce poste demande de vérifier chaque matin que les chauffeurs ont compris.',
  elise: 'Pour le camion en panne, vous attendez le garage sans prévenir les fermes. Le lait ne peut pas attendre une demi-heure chez nous.',
  jonas: 'Neither answer says who has to be told when a round changes. That is the first thing this job does every morning.',
  bruno: 'Au téléphone, vous avez répété la consigne plus fort. Nous cherchons une autre façon de la donner quand elle ne passe pas.',
  /** For the first of the round, then for the others in their order. Nobody came to the last interview. */
  round: [
    'Vous avez planifié trois camions au tableau et vous avez gardé une réserve pour la ferme du col. C’est notre travail de chaque matin.',
    'Vous connaissez très bien les règles du lait. L’autre personne avait déjà organisé des tournées avec trois véhicules, et nous n’avons qu’une place.',
    'Vous ne pouvez pas commencer avant septembre, et la personne qui part nous quitte en avril. Écrivez-nous si vous êtes libre plus tôt.',
    'Votre plan de la semaine était clair. Il manquait la pompe de secours, dont nous avons parlé, et ce poste en répond seul la nuit.',
    'Votre exemple du frigo montrait bien comment vous cherchez une panne. Il nous faut en plus quelqu’un qui conduit déjà un 18 tonnes.',
    'Nous vous avons attendu à l’entretien et nous n’avons pas eu de nouvelles. Si quelque chose est arrivé ce jour-là, écrivez-nous.',
  ],
  changed: 'La question ne disait pas qu’il fallait prévenir les fermes. Votre deuxième réponse est la plus précise de toutes. Nous voulons vous rencontrer.',
  hiredAgain: 'Vous avez montré au tableau comment vous préviendriez les fermes, dans quel ordre et avec quels mots. Nous ouvrons une seconde place pour vous.',
} as const

/** The blanks in the draft of the interview, filled in as somebody at the dairy would do it. */
const FILLED: Readonly<Record<string, Text>> = {
  'cause.situation': { en: 'The pump at the depot', fr: 'La pompe du dépôt' },
  'sequencing.situation': { en: 'The plan for a holiday week', fr: 'Le plan d’une semaine de fête' },
  'briefing.situation': { en: 'the round of the third lorry', fr: 'la tournée du troisième camion' },
}

export function ownQuestions(questions: readonly GuideQuestion[]): GuideQuestion[] {
  const fill = (ask: string, words: string): string => slotsIn({ ask }).reduce((whole, slot) => whole.replace(slot, words), ask)
  return questions.map((q) => {
    const words = FILLED[q.id]
    return words && typeof q.ask !== 'string' ? { ...q, ask: { en: fill(q.ask.en, words.en), fr: fill(q.ask.fr, words.fr) } } : q
  })
}

export const MEETING_PLACE = 'Au dépôt, route de la Gruyère 14. Entrée par la cour.'

/** Lives through the whole job. Everybody's notes come from `notes`; every step is taken by `take`, which checks it unless told otherwise. */
export function liveThrough(notes: (who: Who) => Notes = notesBy, take = step): Life {
  const stages: Stage[] = []
  let now = milkRound.publishedOn
  let desk = allowed(openDesk(dairy, milkRound, 20270118, MAUDE.name, now))
  const go = (on: string, run: (desk: Desk, now: string) => Result<Desk>): void => {
    now = on
    desk = take(desk, (d) => run(d, on))
  }
  const keep = (id: StageId, on = now): void => {
    now = on
    stages.push({ id, desk, now })
  }
  const arrives = (who: Who, sentOn: string, found = sentOn): void => {
    const { counted, ...brought } = notes(who)
    go(found, (d, t) => receive(d, dossierOf(who, brought, sentOn), counted, t))
  }

  keep('empty', at('01-20'))
  arrives('hugo', at('01-25', '18:20'))
  arrives('awa', at('01-29', '05:10'))
  arrives('lea', at('02-02', '21:45'))
  arrives('greta', at('02-03', '12:00'))
  arrives('jonas', at('02-09', '07:30'))
  keep('arriving', at('02-10'))
  go(at('02-12', '08:00'), (d, t) => withdraw(d, idFor('greta'), t))
  for (const [i, who] of (['carla', 'dilan', 'farid', 'bruno', 'ines', 'elise'] as const).entries()) arrives(who, at('02-13', `1${i}:15`))
  // On an island in the far west it is still the last day.
  arrives('kim', at('02-15', '11:30'), at('02-15', '13:00'))
  keep('reading', at('02-15', '14:00'))

  // Maude reads everybody. Yvan begins and does not finish.
  const reads = (question: 'q1' | 'q2', on: string): void => {
    for (const { application } of allowed(answersToRead(desk, MAUDE.name, question, on))) {
      const [first, second] = WRITTEN[whoIs(application)]
      go(on, (d, t) => rateAnswer(d, application, { question, value: question === 'q1' ? first : second }, MAUDE.name, t))
    }
  }
  reads('q1', at('02-15', '15:00'))
  go(at('02-15', '15:30'), (d, t) => rateAnswer(d, idFor('kim'), { question: 'q1', value: 1, note: 'Trop court.' }, YVAN.name, t))
  keep('halfway')
  reads('q2', at('02-16', '10:00'))
  keep('read')

  go(at('02-17', '08:00'), (d, t) => call(d, MAUDE.name, t))
  keep('calling')
  // One call after the other, each of about ten minutes.
  for (const [n, who] of EVERYBODY.filter((w) => CALLED[w]).entries()) {
    for (const [i, value] of (CALLED[who] ?? []).entries()) {
      const question = callQuestions(desk)[i]?.id ?? ''
      go(at('02-17', `1${n}:${i === 0 ? '20' : '25'}`), (d, t) => rateAnswer(d, idFor(who), { question, value }, MAUDE.name, t))
    }
  }
  keep('called')
  go(at('02-18', '08:00'), (d, t) => drawLots(d, 6, createRng('a hat with seven names'), MAUDE.name, t))
  keep('drawn')
  // The second in line takes the application back, and the seventh moves up.
  const second = choiceOf(desk)?.line[1] ?? ''
  go(at('02-18', '17:00'), (d, t) => withdraw(d, second, t))
  keep('movedUp')

  go(at('02-19', '08:00'), (d) => writeGuide(d, ownQuestions(d.guide.questions)))
  go(at('02-19', '08:30'), (d, t) => lockGuide(d, MAUDE.name, t))
  keep('locked')
  const round = whomToMeet(desk).invite
  const meets = (i: number, time = i % 2 === 0 ? '09:00' : '10:30'): string => at(`02-${22 + Math.floor(i / 2)}`, time)
  round.forEach((id, i) => {
    const meeting = { on: meets(i), with: i < 2 ? `${MAUDE.name} et ${YVAN.name}` : MAUDE.name, words: MEETING_PLACE }
    go(at('02-19', '09:00'), (d, t) => invite(d, id, meeting, MAUDE.name, t))
  })
  keep('invited')

  // Two people listen to the first two interviews. Nobody comes to the last one.
  const listens = (i: number, by: Member, on: string): void => {
    const rng = createRng(`${by.name} listens to interview ${i}`)
    for (const [n, { id: question }] of desk.guide.questions.entries()) {
      const value = i === round.length - 1 ? null : rng.pick([2, 3, 4, 5, null] as const)
      go(on, (d, t) => rate(d, round[i] ?? '', { question, value, note: n === 0 ? 'A posé une question sur les pompes.' : '' }, by.name, t))
    }
  }
  for (const i of round.keys()) {
    listens(i, MAUDE, meets(i, i % 2 === 0 ? '09:50' : '11:20'))
    if (i < 2) listens(i, YVAN, meets(i, i % 2 === 0 ? '09:55' : '11:25'))
    if (i === 1) keep('interviews')
  }
  keep('rated')

  go(at('02-25', '08:00'), (d, t) => stopPlace(d, 'herald', 'Le son manquait dans ce lieu sur certains téléphones.', YVAN, t))
  const [first = '', next = ''] = round
  go(at('02-25', '08:10'), (d, t) => openCards(d, first, MAUDE, t))
  keep('opened')
  go(at('02-25', '08:20'), (d, t) => setAside(d, first, 'sequencing', 'La personne nous a dit qu’un marteau-piqueur passait sous la fenêtre.', MAUDE, t))
  // A rating changed after the cards were open closes them again.
  go(at('02-25', '08:30'), (d, t) => openCards(d, next, MAUDE, t))
  const question = desk.guide.questions[0]?.id ?? ''
  const before = desk.applications.find((a) => a.dossier.application === next)?.interviewRatings.find((r) => r.question === question && r.by === MAUDE.name)?.value
  go(at('02-25', '08:40'), (d, t) => rate(d, next, { question, value: before === 4 ? 5 : 4, note: 'Relu mes notes : l’exemple était complet.' }, MAUDE.name, t))
  keep('corrected')

  for (const who of ['carla', 'elise', 'jonas', 'bruno'] as const) go(at('02-26', '10:00'), (d, t) => decide(d, idFor(who), { outcome: 'declined', reason: REASONS[who], quest: 'none' }, MAUDE, t))
  for (const [i, id] of round.entries()) {
    const verdict = { outcome: i === 0 ? 'hired' : 'declined', reason: REASONS.round[i] ?? '', quest: i === 1 ? 'one-of-several' : 'questions' } as const
    go(at('02-26', `1${i + 1}:00`), (d, t) => openCards(d, id, MAUDE, t))
    go(at('02-26', `1${i + 1}:30`), (d, t) => decide(d, id, verdict, MAUDE, t))
  }
  keep('decided')
  for (const { dossier } of desk.applications.filter((a) => a.step === 'decided')) go(at('03-02'), (d, t) => answer(d, dossier.application, MAUDE.name, t))
  keep('answered')

  const elise = idFor('elise')
  go(at('03-10', '20:00'), (d, t) => askReview(d, elise, 'La question ne disait pas que les fermes attendaient sans le savoir.', t))
  keep('asked')
  go(at('03-12', '09:00'), (d, t) => review(d, elise, { outcome: 'changed', reason: REASONS.changed }, YVAN, t))
  keep('reopened')
  go(at('03-12', '09:30'), (d, t) => invite(d, elise, { on: at('03-17', '14:00'), with: YVAN.name, words: MEETING_PLACE }, YVAN.name, t))
  for (const { id } of desk.guide.questions) go(at('03-17', '14:50'), (d, t) => rate(d, elise, { question: id, value: 4 }, YVAN.name, t))
  go(at('03-18', '09:00'), (d, t) => openCards(d, elise, YVAN, t))
  keep('metAgain')
  go(at('03-18', '09:20'), (d, t) => decide(d, elise, { outcome: 'hired', reason: REASONS.hiredAgain, quest: 'none' }, YVAN, t))
  go(at('03-18', '10:00'), (d, t) => answer(d, elise, YVAN.name, t))
  keep('answeredAgain')
  go(at('03-19'), (d, t) => closeJob(d, MAUDE.name, t))
  keep('over')

  expect(stages.map((s) => s.id)).toEqual(STAGES)
  return {
    stages,
    at: (id) => {
      const stage = stages.find((s) => s.id === id)
      if (!stage) throw new Error(`${id} was never reached`)
      return stage
    },
  }
}
