import { createRng } from '@/core/rng'
import { answer, answersToRead, askReview, call, cardsOf, closeJob, decide, drawLots, invite, lockGuide, meetAll, momentsOf, openCards, openDesk, rate, rateAnswer, receive, review, setAside, stopPlace, withdraw, writeGuide, type Result, type Verdict } from '@/hiring/desk'
import type { WHY } from '@/hiring/desk-words'
import type { Desk, Dossier, Member } from '@/hiring/model'
import { spaced, type Text } from '@/i18n/text'
import { facet } from '@/science/taxonomy'
import { dairy, milkRound } from './dairy'
import { at, dossierOf, idFor, LINA, MAUDE, MEETING_PLACE, notesBy, ownQuestions, REASONS, step, YVAN, type Life, type Who } from './deskLife'

/** Every corner somebody could cut at a desk, by the sentence that refuses it. Each is tried in a state in which nothing else stands in the way. */

export interface Shortcut {
  tries: (life: Life) => Array<Result<unknown>>
  /** What stands in the sentence in place of {day}, {name} and so on. */
  says?: Record<string, string | number | Text>
}

const on = (en: string, fr: string): Text => ({ en, fr })
/** What a House typed in one language, as it stands inside a sentence of ours. */
const typed = (words: string): Text => on(words, spaced('fr', words))
const hat = (): ReturnType<typeof createRng> => createRng('a hat')

/** A reason that would pass, for tries that are refused for something else. */
export const GOOD = 'Votre plan pour la ferme du col était précis. Il nous manque quelqu’un qui a déjà conduit un 18 tonnes en hiver.'
export const declined = { outcome: 'declined', reason: GOOD, quest: 'none' } as const satisfies Verdict
const hired = { ...declined, outcome: 'hired' } as const
export const MEETING = { on: at('02-24', '14:00'), with: MAUDE.name, words: MEETING_PLACE }
const { counted } = notesBy('anybody')

/** Takes several steps, one after the other; all of them must be possible. */
export const after = (desk: Desk, ...steps: Array<(desk: Desk) => Result<Desk>>): Desk => steps.reduce(step, desk)

/** Somebody who applied in time and whose application is found later. */
export function nora(sentOn = at('02-14', '23:00')): Dossier {
  return { ...dossierOf('greta', notesBy('nora'), sentOn), application: 'a-nora001', person: { name: 'Nora Weiss', contact: 'nora@example.org' } }
}
export const withNora = (desk: Desk, now: string): Desk => after(desk, (d) => receive(d, nora(), counted, now))

/** One interview, rated from the first question to the last. */
export function rateWhole(desk: Desk, who: Who, by: Member, now: string): Desk {
  return after(desk, ...desk.guide.questions.map(({ id }) => (d: Desk) => rate(d, idFor(who), { question: id, value: 3 }, by.name, now)))
}

/** Somebody has asked for another look on 10 March, and Yvan answers two days later. */
export function lookedAgain(desk: Desk, who: Who, look: Parameters<typeof review>[2], now = at('03-12')): Desk {
  return after(
    desk,
    (d) => askReview(d, idFor(who), 'Je pense que l’exemple de la pompe n’a pas été compris.', at('03-10')),
    (d) => review(d, idFor(who), look, YVAN, now),
  )
}

/** Yvan has begun to rate the interview with Léa on 25 February and stopped after the first question. */
const begun = (life: Life): Desk => after(life.at('rated').desk, (d) => rate(d, idFor('lea'), { question: d.guide.questions[0]?.id ?? '', value: 4 }, YVAN.name, at('02-25')))

export const SHORTCUTS: Record<keyof typeof WHY, Shortcut> = {
  unknown: { tries: (life) => [answer(life.at('decided').desk, 'a-nobody000', MAUDE.name, at('03-02'))] },
  gone: {
    tries: (life) => {
      const { desk } = life.at('halfway')
      const greta = idFor('greta')
      return [rateAnswer(desk, greta, { question: 'q1', value: 3 }, MAUDE.name, at('02-15')), decide(desk, greta, declined, MAUDE, at('02-15')), withdraw(desk, greta, at('02-15')), receive(desk, dossierOf('greta', notesBy('greta'), at('02-14')), counted, at('02-15'))]
    },
  },
  who: {
    tries: (life) => {
      const called = life.at('called').desk
      const opened = life.at('opened').desk
      const decided = life.at('decided').desk
      return [' ', 'x', 'M'.repeat(81)].flatMap((nobody) => [
        openDesk(dairy, milkRound, 1, nobody, milkRound.publishedOn),
        rateAnswer(called, idFor('awa'), { question: 'call.q1', value: 3 }, nobody, at('02-17')),
        call(life.at('read').desk, nobody, at('02-17')),
        meetAll(called, nobody, at('02-18')),
        drawLots(called, 6, hat(), nobody, at('02-18')),
        lockGuide(after(life.at('movedUp').desk, (d) => writeGuide(d, ownQuestions(d.guide.questions))), nobody, at('02-19')),
        invite(life.at('locked').desk, idFor('awa'), MEETING, nobody, at('02-19')),
        rate(life.at('interviews').desk, idFor('lea'), { question: 'cause.past', value: 3 }, nobody, at('02-23', '10:00')),
        openCards(life.at('rated').desk, idFor('awa'), { ...MAUDE, name: nobody }, at('02-25')),
        setAside(opened, idFor('awa'), 'cause', 'Un marteau-piqueur sous la fenêtre.', { ...MAUDE, name: nobody }, at('02-25')),
        stopPlace(opened, 'cistern', 'Le son manquait dans ce lieu.', { ...MAUDE, name: nobody }, at('02-25')),
        decide(opened, idFor('awa'), declined, { ...MAUDE, name: nobody }, at('02-25')),
        answer(decided, idFor('awa'), nobody, at('03-02')),
        review(life.at('asked').desk, idFor('elise'), { outcome: 'kept', reason: GOOD }, { ...YVAN, name: nobody }, at('03-12')),
        closeJob(life.at('answered').desk, nobody, at('03-02')),
      ])
    },
  },
  closed: {
    tries: (life) => {
      const { desk, now } = life.at('over')
      const awa = idFor('awa')
      return [
        closeJob(desk, MAUDE.name, now),
        rateAnswer(desk, awa, { question: 'q1', value: 5 }, MAUDE.name, now),
        call(desk, MAUDE.name, now),
        meetAll(desk, MAUDE.name, now),
        drawLots(desk, 6, hat(), MAUDE.name, now),
        writeGuide(desk, desk.guide.questions),
        lockGuide(desk, MAUDE.name, now),
        invite(desk, awa, { ...MEETING, on: at('03-25') }, MAUDE.name, now),
        rate(desk, awa, { question: 'cause.past', value: 5 }, MAUDE.name, now),
        setAside(desk, awa, 'cause', 'Un marteau-piqueur sous la fenêtre.', MAUDE, now),
        stopPlace(desk, 'cistern', 'Le son manquait dans ce lieu.', MAUDE, now),
        decide(desk, awa, declined, MAUDE, now),
      ]
    },
  },
  otherHouse: { tries: () => [openDesk({ ...dairy, id: 'h-0000000000aa' }, milkRound, 1, MAUDE.name, milkRound.publishedOn)] },
  tooLong: {
    says: { room: 1900, length: 1901 },
    tries: (life) => [
      invite(life.at('locked').desk, idFor('awa'), { ...MEETING, words: 'x'.repeat(1901) }, MAUDE.name, at('02-19')),
      setAside(life.at('opened').desk, idFor('awa'), 'cause', 'x'.repeat(1901), MAUDE, at('02-25')),
      stopPlace(life.at('opened').desk, 'cistern', 'x'.repeat(1901), MAUDE, at('02-25')),
    ],
  },
  learnFirst: {
    tries: (life) => [
      openCards(life.at('rated').desk, idFor('awa'), LINA, at('02-25')),
      decide(life.at('drawn').desk, idFor('carla'), declined, LINA, at('02-26')),
      review(life.at('asked').desk, idFor('elise'), { outcome: 'kept', reason: GOOD }, LINA, at('03-12')),
    ],
  },

  otherJob: { tries: (life) => [receive(life.at('arriving').desk, { ...nora(), job: 'j-0000000000aa' }, counted, at('02-14')), receive(life.at('arriving').desk, { ...nora(), house: 'h-0000000000aa' }, counted, at('02-14'))] },
  here: {
    tries: (life) => {
      const again = dossierOf('awa', notesBy('a second try'), at('02-11'))
      return [receive(life.at('arriving').desk, again, counted, at('02-11')), receive(life.at('rated').desk, again, counted, at('02-25')), receive(life.at('over').desk, again, counted, at('03-20'))]
    },
  },
  late: { says: { day: on('14 February', '14 février'), name: 'Nora Weiss', contact: 'nora@example.org' }, tries: (life) => [receive(life.at('reading').desk, nora('2027-02-15T12:00:00.000Z'), counted, at('02-15', '14:00'))] },
  afterClosing: { says: { name: 'Nora Weiss', contact: 'nora@example.org' }, tries: (life) => [receive(life.at('over').desk, nora(), counted, at('03-20'))] },

  notYet: {
    says: { day: on('15 February', '15 février') },
    tries: (life) => [answersToRead(life.at('arriving').desk, MAUDE.name, 'q1', at('02-14', '23:59')), rateAnswer(life.at('arriving').desk, idFor('awa'), { question: 'q1', value: 4 }, MAUDE.name, at('02-14', '23:59'))],
  },
  noQuestion: { tries: (life) => [answersToRead(life.at('read').desk, MAUDE.name, 'q3', at('02-16')), rateAnswer(life.at('read').desk, idFor('awa'), { question: 'cause.past', value: 4 }, MAUDE.name, at('02-16'))] },
  firstQuestion: {
    says: { ask: typed('Un camion tombe en panne à 6 h et deux fermes attendent. Que faites-vous pendant la première demi-heure ?') },
    tries: (life) => [answersToRead(life.at('reading').desk, MAUDE.name, 'q2', at('02-15')), rateAnswer(life.at('read').desk, idFor('awa'), { question: 'q2', value: 4 }, YVAN.name, at('02-16'))],
  },
  settledRatings: {
    tries: (life) => [
      rateAnswer(life.at('calling').desk, idFor('awa'), { question: 'q1', value: 1 }, MAUDE.name, at('02-17')),
      rateAnswer(life.at('calling').desk, idFor('carla'), { question: 'q2', value: 5 }, MAUDE.name, at('02-17')),
      rateAnswer(life.at('drawn').desk, idFor('bruno'), { question: 'call.q2', value: 5 }, MAUDE.name, at('02-18')),
    ],
  },
  nothingWritten: { tries: (life) => [rateAnswer(life.at('halfway').desk, idFor('lea'), { question: 'q2', value: 1 }, MAUDE.name, at('02-16'))] },
  notCalled: { tries: (life) => [rateAnswer(life.at('called').desk, idFor('carla'), { question: 'call.q1', value: 4 }, MAUDE.name, at('02-17'))] },
  readFirst: {
    tries: (life) => {
      const { desk, now } = life.at('halfway')
      return [meetAll(desk, MAUDE.name, now), call(desk, MAUDE.name, now), drawLots(desk, 6, hat(), MAUDE.name, now), invite(desk, idFor('awa'), MEETING, MAUDE.name, now), decide(desk, idFor('jonas'), declined, MAUDE, now)]
    },
  },
  newFirst: {
    tries: (life) => {
      const now = at('02-25')
      const called = withNora(life.at('called').desk, now)
      const rated = withNora(life.at('rated').desk, now)
      return [meetAll(called, MAUDE.name, now), drawLots(called, 6, hat(), MAUDE.name, now), openCards(rated, idFor('awa'), MAUDE, now), decide(rated, idFor('awa'), declined, MAUDE, now), decide(rated, idFor('carla'), declined, MAUDE, now)]
    },
  },
  settled: {
    tries: (life) => {
      const { desk, now } = life.at('drawn')
      return [drawLots(desk, 6, hat(), MAUDE.name, now), meetAll(desk, MAUDE.name, now), call(desk, MAUDE.name, now)]
    },
  },
  settleFirst: { tries: (life) => [invite(life.at('read').desk, idFor('awa'), MEETING, MAUDE.name, at('02-16')), decide(life.at('called').desk, idFor('carla'), declined, MAUDE, at('02-17'))] },
  roomForAll: {
    tries: (life) => {
      const { desk, now } = life.at('read')
      const roomy = { ...desk, job: { ...desk.job, pledge: { ...desk.job.pledge, interviews: 8 } } }
      return [drawLots(desk, 8, hat(), MAUDE.name, now), drawLots(desk, 99, hat(), MAUDE.name, now), drawLots(roomy, 8, hat(), MAUDE.name, now), call(roomy, MAUDE.name, now)]
    },
  },
  calledAlready: { tries: (life) => [call(life.at('called').desk, MAUDE.name, at('02-17'))] },
  callsFirst: {
    tries: (life) => {
      const { desk, now } = life.at('calling')
      return [meetAll(desk, MAUDE.name, now), drawLots(desk, 6, hat(), MAUDE.name, now), call(desk, MAUDE.name, now)]
    },
  },
  callNew: {
    tries: (life) => {
      const now = at('02-18')
      const read = after(withNora(life.at('called').desk, now), ...(['q1', 'q2'] as const).map((question) => (d: Desk) => rateAnswer(d, 'a-nora001', { question, value: 4 }, MAUDE.name, now)))
      return [meetAll(read, MAUDE.name, now), drawLots(read, 6, hat(), MAUDE.name, now)]
    },
  },
  fewer: { says: { places: 6 }, tries: (life) => [5, 0, -1, 5.9, NaN].map((places) => drawLots(life.at('called').desk, places, hat(), MAUDE.name, at('02-18'))) },

  guideFixed: { tries: (life) => [writeGuide(life.at('interviews').desk, life.at('interviews').desk.guide.questions.slice(1))] },
  guideSize: {
    tries: (life) => {
      const { desk } = life.at('movedUp')
      const [one] = desk.guide.questions
      if (!one) throw new Error('the draft is empty')
      return [writeGuide(desk, []), writeGuide(desk, Array.from({ length: 13 }, (_, i) => ({ ...one, id: `own.${i}` }))), writeGuide(desk, [one, { ...one }])]
    },
  },
  blank: {
    tries: (life) => {
      const { desk } = life.at('movedUp')
      const [one, ...others] = desk.guide.questions
      if (!one) throw new Error('the draft is empty')
      return [{ ask: '  ' }, { ask: { en: '', fr: 'Et vous ?' } }, { ask: 'x'.repeat(4001) }, { anchors: { ...one.anchors, middle: ' ' } }].map((change) => writeGuide(desk, [{ ...one, ...change }, ...others]))
    },
  },
  longer: {
    says: { minutes: 48 },
    tries: (life) => {
      const { desk } = life.at('invited')
      return [writeGuide(desk, [...desk.guide.questions, ...desk.guide.questions.slice(0, 1).map((q) => ({ ...q, id: 'one.more' }))])]
    },
  },
  lockedAlready: { tries: (life) => [lockGuide(life.at('locked').desk, MAUDE.name, at('02-19'))] },
  slot: { says: { slot: on('[A machine, a report or a service]', '[Une machine, un rapport ou un service]') }, tries: (life) => [lockGuide(life.at('movedUp').desk, MAUDE.name, at('02-19'))] },
  noQuestionFor: { says: { need: facet('precision').name }, tries: (life) => [lockGuide(after(life.at('locked').desk, (d) => writeGuide(d, d.guide.questions.filter((q) => q.about !== 'precision'))), MAUDE.name, at('02-19'))] },
  unseenFirst: { says: { n: 3 }, tries: (life) => [lockGuide(after(life.at('locked').desk, (d) => writeGuide(d, d.guide.questions.filter((q) => q.id !== 'unseen.2'))), MAUDE.name, at('02-19'))] },
  anchors: {
    says: { ask: 'Montrez-nous comment vous répartissez trois camions.' },
    tries: (life) => {
      const anchors = { low: 'Répond', middle: 'répond ', high: 'Répond bien' }
      const twice = after(life.at('locked').desk, (d) => writeGuide(d, d.guide.questions.map((q, i) => (i === 0 ? { ...q, ask: 'Montrez-nous comment vous répartissez trois camions.', anchors } : q))))
      return [lockGuide(twice, MAUDE.name, at('02-19'))]
    },
  },

  notChosen: { tries: (life) => (['kim', 'bruno', 'carla'] as const).map((who) => invite(life.at('drawn').desk, idFor(who), MEETING, MAUDE.name, at('02-19'))) },
  metAlready: { tries: (life) => [invite(life.at('rated').desk, idFor('awa'), { ...MEETING, on: at('03-01') }, MAUDE.name, at('02-25'))] },
  when: { tries: (life) => ['lundi à 9 h', '2027-02-24', '2027-02-30T09:00:00.000Z', ''].map((date) => invite(life.at('locked').desk, idFor('awa'), { ...MEETING, on: date }, MAUDE.name, at('02-19'))) },
  twoDays: { says: { day: on('21 February', '21 février') }, tries: (life) => [at('02-20', '23:00'), at('02-19', '10:00'), at('02-01')].map((date) => invite(life.at('locked').desk, idFor('awa'), { ...MEETING, on: date }, MAUDE.name, at('02-19', '08:45'))) },
  beforeAnswers: { says: { day: on('5 March', '5 mars') }, tries: (life) => [invite(life.at('locked').desk, idFor('awa'), { ...MEETING, on: at('03-06') }, MAUDE.name, at('02-19'))] },
  withWhom: { tries: (life) => [' ', 'M', 'x'.repeat(81)].map((name) => invite(life.at('locked').desk, idFor('awa'), { ...MEETING, with: name }, MAUDE.name, at('02-19'))) },
  where: { tries: (life) => ['', '  ', 'ok'].map((words) => invite(life.at('locked').desk, idFor('awa'), { ...MEETING, words }, MAUDE.name, at('02-19'))) },

  lockFirst: {
    tries: (life) => {
      const invited = after(life.at('movedUp').desk, (d) => invite(d, idFor('awa'), MEETING, MAUDE.name, at('02-19')))
      return [rate(invited, idFor('awa'), { question: 'cause.past', value: 4 }, MAUDE.name, at('02-24', '15:00'))]
    },
  },
  notInvited: { tries: (life) => [rate(life.at('locked').desk, idFor('awa'), { question: 'cause.past', value: 4 }, MAUDE.name, at('02-22')), rate(life.at('invited').desk, idFor('carla'), { question: 'cause.past', value: 4 }, MAUDE.name, at('02-22'))] },
  interviewAhead: { says: { day: on('22 February', '22 février') }, tries: (life) => [rate(life.at('invited').desk, idFor('awa'), { question: 'cause.past', value: 4 }, MAUDE.name, at('02-21', '23:59'))] },
  notInGuide: { tries: (life) => ['q1', 'call.q1', 'overall'].map((question) => rate(life.at('interviews').desk, idFor('lea'), { question, value: 4 }, MAUDE.name, at('02-23', '10:00'))) },
  inOrder: {
    says: { ask: on('Tell me about a problem that came back until you found where it came from. How did you find the cause?', spaced('fr', 'Racontez-moi un problème qui revenait sans cesse jusqu’à ce que vous en trouviez l’origine. Comment avez-vous trouvé la cause ?')) },
    tries: (life) => ['cause.situation', 'unseen.3'].map((question) => rate(life.at('interviews').desk, idFor('lea'), { question, value: 4 }, MAUDE.name, at('02-23', '10:00'))),
  },
  cardsAreOpen: { tries: (life) => [rate(life.at('opened').desk, idFor('awa'), { question: 'cause.past', value: 4 }, LINA.name, at('02-25'))] },
  decided: {
    tries: (life) => [
      rate(life.at('decided').desk, idFor('awa'), { question: 'cause.past', value: 5 }, MAUDE.name, at('02-27')),
      invite(life.at('decided').desk, idFor('awa'), { ...MEETING, on: at('03-04') }, MAUDE.name, at('02-27')),
      invite(life.at('decided').desk, idFor('carla'), { ...MEETING, on: at('03-04') }, MAUDE.name, at('02-27')),
      setAside(life.at('decided').desk, idFor('awa'), 'cause', 'Un marteau-piqueur sous la fenêtre.', MAUDE, at('02-27')),
    ],
  },

  noInterview: { tries: (life) => [momentsOf(life.at('rated').desk, idFor('carla'), MAUDE.name)] },
  rateFirst: { tries: (life) => [momentsOf(life.at('invited').desk, idFor('awa'), MAUDE.name), momentsOf(life.at('rated').desk, idFor('awa'), LINA.name), momentsOf(begun(life), idFor('lea'), YVAN.name)] },
  cardsClosed: { tries: (life) => [cardsOf(life.at('rated').desk, idFor('awa'), MAUDE.name), cardsOf(life.at('opened').desk, idFor('awa'), YVAN.name), cardsOf(life.at('opened').desk, idFor('hugo'), MAUDE.name), cardsOf(life.at('corrected').desk, idFor('hugo'), MAUDE.name)] },
  needsInterview: { tries: (life) => [openCards(life.at('rated').desk, idFor('carla'), MAUDE, at('02-25')), openCards(life.at('asked').desk, idFor('elise'), YVAN, at('03-12'))] },
  rateAll: { tries: (life) => [openCards(life.at('invited').desk, idFor('awa'), MAUDE, at('02-22'))] },
  oneToMeet: {
    says: { name: 'Kim Tran' },
    tries: (life) => {
      const three = (['lea', 'dilan', 'farid'] as const).reduce((d, who) => rateWhole(d, who, MAUDE, at('02-24', '10:00')), life.at('interviews').desk)
      return [openCards(three, idFor('awa'), MAUDE, at('02-24', '10:05'))]
    },
  },
  moreToMeet: { says: { n: 4 }, tries: (life) => [openCards(life.at('interviews').desk, idFor('awa'), MAUDE, at('02-22', '12:00'))] },
  finishYours: { says: { n: 8 }, tries: (life) => [openCards(begun(life), idFor('lea'), YVAN, at('02-25')), decide(begun(life), idFor('lea'), declined, YVAN, at('02-25'))] },
  othersRating: { says: { name: 'Yvan Pasquier' }, tries: (life) => [openCards(begun(life), idFor('lea'), MAUDE, at('02-26', '08:59'))] },
  retakeAhead: {
    says: { day: on('26 March', '26 mars') },
    tries: (life) => {
      const desk = lookedAgain(life.at('answered').desk, 'hugo', { outcome: 'retake', reason: GOOD })
      return [openCards(desk, idFor('hugo'), YVAN, at('03-26')), decide(desk, idFor('hugo'), declined, YVAN, at('03-26'))]
    },
  },
  openFirst: { tries: (life) => [setAside(life.at('rated').desk, idFor('awa'), 'cause', 'Un marteau-piqueur sous la fenêtre.', MAUDE, at('02-25')), setAside(life.at('opened').desk, idFor('awa'), 'cause', 'Un marteau-piqueur sous la fenêtre.', YVAN, at('02-25'))] },
  noCardHere: {
    tries: (life) => {
      const asked = after(life.at('answered').desk, (d) => askReview(d, idFor('hugo'), '', at('03-10')))
      return [setAside(life.at('opened').desk, idFor('awa'), 'vigilance', 'Un marteau-piqueur sous la fenêtre.', MAUDE, at('02-25')), review(asked, idFor('hugo'), { outcome: 'card-removed', about: 'vigilance', reason: GOOD }, YVAN, at('03-12'))]
    },
  },
  asideAlready: { tries: (life) => [setAside(life.at('corrected').desk, idFor('awa'), 'sequencing', 'Encore un marteau-piqueur.', MAUDE, at('02-25'))] },
  sayWhy: { tries: (life) => [setAside(life.at('opened').desk, idFor('awa'), 'cause', ' bruit    ', MAUDE, at('02-25')), stopPlace(life.at('opened').desk, 'cistern', 'bug', MAUDE, at('02-25'))] },
  noPlace: { tries: (life) => [stopPlace(life.at('opened').desk, 'watch', 'Le son manquait dans ce lieu.', MAUDE, at('02-25'))] },
  stoppedAlready: { tries: (life) => [stopPlace(life.at('opened').desk, 'herald', 'Le son manquait dans ce lieu.', MAUDE, at('02-25'))] },

  meetFirst: { says: { day: on('22 February', '22 février') }, tries: (life) => [decide(life.at('invited').desk, idFor('awa'), declined, MAUDE, at('02-20')), decide(life.at('invited').desk, idFor('awa'), hired, MAUDE, at('02-23'))] },
  hasPlace: { tries: (life) => [decide(life.at('drawn').desk, idFor('awa'), declined, MAUDE, at('02-19')), decide(life.at('reopened').desk, idFor('elise'), declined, YVAN, at('03-12'))] },
  hireAfterInterview: { tries: (life) => (['awa', 'kim', 'carla'] as const).map((who) => decide(life.at('drawn').desk, idFor(who), hired, MAUDE, at('02-19'))) },
  roundFirst: { says: { n: 4 }, tries: (life) => [decide(life.at('interviews').desk, idFor('awa'), hired, MAUDE, at('02-22', '12:00'))] },
  sent: { tries: (life) => [decide(life.at('answered').desk, idFor('carla'), hired, MAUDE, at('03-03')), decide(life.at('asked').desk, idFor('elise'), hired, YVAN, at('03-12'))] },
  somebodyElse: { tries: (life) => [decide(life.at('metAgain').desk, idFor('elise'), declined, MAUDE, at('03-18')), decide(life.at('metAgain').desk, idFor('elise'), declined, { ...MAUDE, name: ' maude  CORMINBOEUF ' }, at('03-18'))] },
  reviewStands: { tries: (life) => [YVAN, MAUDE].map((by) => decide(lookedAgain(life.at('answered').desk, 'lea', { outcome: 'kept', reason: GOOD }), idFor('lea'), hired, by, at('03-13'))) },
  cardsUnopened: { tries: (life) => [decide(life.at('rated').desk, idFor('awa'), { ...declined, quest: 'one-of-several' }, MAUDE, at('02-25')), decide(life.at('opened').desk, idFor('awa'), { ...declined, quest: 'one-of-several' }, YVAN, at('02-25'))] },
  noTalk: { tries: (life) => (['questions', 'one-of-several'] as const).map((quest) => decide(life.at('drawn').desk, idFor('carla'), { ...declined, quest }, MAUDE, at('02-19'))) },
  ownWords: {
    tries: (life) => [
      ...['', 'Non.', `  ${'Votre plan était clair, merci à vous.'.padEnd(39, '.')}   `].map((reason) => decide(life.at('drawn').desk, idFor('carla'), { ...declined, reason }, MAUDE, at('02-19'))),
      review(life.at('asked').desk, idFor('elise'), { outcome: 'kept', reason: 'Je suis d’accord.' }, YVAN, at('03-12')),
    ],
  },
  sameWords: {
    tries: (life) => {
      const { desk } = life.at('drawn')
      const toCarla = `Carla, ${GOOD}`
      const one = after(desk, (d) => decide(d, idFor('carla'), { ...declined, reason: toCarla }, MAUDE, at('02-26', '10:00')))
      const three = after(one, (d) => decide(d, idFor('elise'), { ...declined, reason: REASONS.elise }, MAUDE, at('02-26', '10:10')), (d) => decide(d, idFor('jonas'), { ...declined, reason: REASONS.jonas }, YVAN, at('02-26', '10:20')))
      const again = [toCarla, GOOD, GOOD.toUpperCase(), GOOD.replaceAll('.', ' !'), `Bruno : ${GOOD}`]
      // The record keeps only the beginning of a reason as long as this one.
      const long = Array.from({ length: 55 }, (_, i) => `Point ${i + 1} : le plan oubliait une des fermes.`).join(' ')
      const atLength = after(desk, (d) => decide(d, idFor('carla'), { ...declined, reason: long }, MAUDE, at('02-26', '10:00')))
      return [...again.map((reason) => decide(one, idFor('bruno'), { ...declined, reason }, MAUDE, at('02-26', '11:00'))), decide(atLength, idFor('bruno'), { ...declined, reason: long }, MAUDE, at('02-26', '11:00')), decide(three, idFor('bruno'), declined, YVAN, at('02-26', '11:00')), review(life.at('asked').desk, idFor('elise'), { outcome: 'kept', reason: REASONS.round[5] }, YVAN, at('03-12'))]
    },
  },
  decideFirst: { tries: (life) => [answer(life.at('drawn').desk, idFor('carla'), MAUDE.name, at('02-26')), answer(life.at('opened').desk, idFor('awa'), MAUDE.name, at('02-26')), answer(life.at('metAgain').desk, idFor('elise'), YVAN.name, at('03-18'))] },

  noAnswerYet: { tries: (life) => [askReview(life.at('decided').desk, idFor('carla'), 'Pourquoi ?', at('03-01'))] },
  hired: { tries: (life) => [askReview(life.at('answered').desk, idFor('awa'), 'Pourquoi ?', at('03-03'))] },
  onceOnly: { tries: (life) => [askReview(life.at('asked').desk, idFor('elise'), 'Encore une fois.', at('03-11')), askReview(life.at('answeredAgain').desk, idFor('elise'), 'Encore une fois.', at('03-19')), askReview(lookedAgain(life.at('answered').desk, 'lea', { outcome: 'kept', reason: GOOD }), idFor('lea'), 'Encore une fois.', at('03-19'))] },
  reviewOver: { says: { day: on('1 April', '1 avril') }, tries: (life) => [askReview(life.at('answered').desk, idFor('elise'), 'Pourquoi ?', at('04-02', '00:00'))] },
  notAsked: {
    tries: (life) => {
      const kept = lookedAgain(life.at('answered').desk, 'lea', { outcome: 'kept', reason: GOOD })
      return [
        review(life.at('answered').desk, idFor('elise'), { outcome: 'kept', reason: GOOD }, YVAN, at('03-12')),
        review(life.at('reopened').desk, idFor('elise'), { outcome: 'kept', reason: GOOD }, YVAN, at('03-12')),
        review(kept, idFor('lea'), { outcome: 'changed', reason: REASONS.carla }, YVAN, at('03-13')),
      ]
    },
  },
  otherEyes: { tries: (life) => [review(life.at('asked').desk, idFor('elise'), { outcome: 'changed', reason: GOOD }, MAUDE, at('03-12')), review(life.at('asked').desk, idFor('elise'), { outcome: 'changed', reason: GOOD }, { ...MAUDE, name: 'MAUDE CORMINBOEUF' }, at('03-12'))] },
  questNoPart: { tries: (life) => [review(life.at('asked').desk, idFor('elise'), { outcome: 'retake', reason: GOOD }, YVAN, at('03-12')), review(life.at('asked').desk, idFor('elise'), { outcome: 'card-removed', about: 'cause', reason: GOOD }, YVAN, at('03-12'))] },

  answered: { tries: (life) => [withdraw(life.at('answered').desk, idFor('carla'), at('03-03')), answer(life.at('answered').desk, idFor('carla'), MAUDE.name, at('03-03')), withdraw(life.at('over').desk, idFor('awa'), at('03-20'))] },
  stillOpen: { says: { day: on('14 February', '14 février') }, tries: (life) => [closeJob(life.at('empty').desk, MAUDE.name, at('01-20')), closeJob(life.at('arriving').desk, MAUDE.name, at('02-14', '23:59'))] },
  oneWaits: { tries: (life) => [closeJob(life.at('reopened').desk, MAUDE.name, at('03-12')), closeJob(lookedAgain(life.at('answered').desk, 'lea', { outcome: 'kept', reason: GOOD }), MAUDE.name, at('03-12'))] },
  someWait: { says: { n: 10 }, tries: (life) => [closeJob(life.at('decided').desk, MAUDE.name, at('02-27'))] },
  reviewWaits: { tries: (life) => [closeJob(life.at('asked').desk, MAUDE.name, at('03-11'))] },
}
