import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest'
import { createRng } from '@/core/rng'
import * as entrance from '@/hiring/desk'
import { answer, answersToRead, askReview, call, callQuestions, cardsOf, choiceOf, closeJob, decide, drawLots, drawnLine, dueList, hasty, invite, leftToRate, leftToRead, letterTo, lockGuide, logLine, meetAll, momentsOf, openCards, openDesk, personOf, rate, rateAnswer, ratingsFor, readingOrder, receive, recordOf, review, setAside, stillToMeet, stopPlace, whomToMeet, withdraw, writeGuide, type Result } from '@/hiring/desk'
import * as due from '@/hiring/desk-due'
import * as letters from '@/hiring/desk-letters'
import * as state from '@/hiring/desk-state'
import { NOTE, WHY } from '@/hiring/desk-words'
import { built } from '@/hiring/cards'
import { checkJob, checkReason, checkWords } from '@/hiring/guards'
import { averageOf } from '@/hiring/guide'
import { Reply, type Card, type Desk, type DeskEntry, type GuideQuestion, type Job, type Member, type Moment, type StepId } from '@/hiring/model'
import { moment } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import { RUNGS } from '@/science/rungs'
import { facet, type FacetId } from '@/science/taxonomy'
import { dairy, milkRound } from './fixtures/dairy'
import { allowed, at, dossierOf, EVERYBODY, idFor, LINA, liveThrough, MAUDE, MEETING_PLACE, nameFor, notesBy, REASONS, whoIs, YVAN, type Notes, type Stage, type StageId, type step, type Who } from './fixtures/deskLife'
import { after, declined, GOOD, lookedAgain, MEETING, nora, rateWhole, SHORTCUTS, withNora } from './fixtures/deskShortcuts'
import { faults, otherNumbers, textsIn } from './fixtures/wording'

const life = liveThrough()
/** Takes a step without the checks, for lives that are only lived to be compared. */
const quick: typeof step = (desk, run) => allowed(run(desk))

const ids = (...people: Who[]): string[] => people.map(idFor)
const PRESENT = EVERYBODY.filter((who) => who !== 'greta')

function one(desk: Desk, who: Who): Desk['applications'][number] {
  const found = desk.applications.find((a) => a.dossier.application === idFor(who))
  if (!found) throw new Error(`${who} never applied`)
  return found
}

/** The latest line of the record about one person, or about everybody, that says what was done. */
function lastLine(desk: Desk, what: DeskEntry['what'], who: Who | null = null): DeskEntry {
  const found = desk.log.findLast((e) => e.what === what && e.application === (who && idFor(who)))
  if (!found) throw new Error(`nobody was ${what}`)
  return found
}

/** The sentence with which a step was refused. */
const refusal = (result: Result<unknown>): Text | 'it was possible' => (result.ok ? 'it was possible' : result.why)

describe('the life of a job with twelve applicants', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('takes everybody from an application to an answer', () => {
    const standing = ({ desk }: Stage): Partial<Record<StepId, string>> => {
      const groups: Partial<Record<StepId, string>> = {}
      for (const { dossier, step: at } of desk.applications) groups[at] = [groups[at], whoIs(dossier.application)].filter(Boolean).join(' ')
      return groups
    }
    const called = { called: 'hugo awa lea dilan farid bruno ines kim', read: 'jonas carla elise', withdrawn: 'greta' }
    const movedUp = { called: 'hugo awa lea dilan farid bruno kim', read: 'jonas carla elise', withdrawn: 'greta ines' }
    const rest = { called: 'bruno', read: 'jonas carla elise', withdrawn: 'greta ines' }
    const everybody = 'hugo awa lea jonas carla dilan farid bruno elise kim'
    const answered = { answered: everybody, withdrawn: 'greta ines' }
    expect(Object.fromEntries(life.stages.map((s) => [s.id, standing(s)]))).toEqual({
      empty: {},
      arriving: { received: 'hugo awa lea greta jonas' },
      reading: { received: 'hugo awa lea jonas carla dilan farid bruno ines elise kim', withdrawn: 'greta' },
      // Léa wrote nothing for the second question, so there is no more of hers to read.
      halfway: { received: 'hugo awa jonas carla dilan farid bruno ines elise kim', read: 'lea', withdrawn: 'greta' },
      read: { read: 'hugo awa lea jonas carla dilan farid bruno ines elise kim', withdrawn: 'greta' },
      calling: called,
      called,
      drawn: called,
      movedUp,
      locked: movedUp,
      invited: { invited: 'hugo awa lea dilan farid kim', ...rest },
      interviews: { rated: 'hugo awa', invited: 'lea dilan farid kim', ...rest },
      rated: { rated: 'hugo awa lea dilan farid kim', ...rest },
      opened: { rated: 'hugo lea dilan farid kim', opened: 'awa', ...rest },
      // Hugo's cards were open for ten minutes. A changed rating has closed them.
      corrected: { rated: 'hugo lea dilan farid kim', opened: 'awa', ...rest },
      decided: { decided: everybody, withdrawn: 'greta ines' },
      answered,
      asked: answered,
      reopened: { answered: everybody.replace(' elise', ''), read: 'elise', withdrawn: 'greta ines' },
      metAgain: { answered: everybody.replace(' elise', ''), opened: 'elise', withdrawn: 'greta ines' },
      answeredAgain: answered,
      over: answered,
    } satisfies Record<StageId, Partial<Record<StepId, string>>>)
    expect(life.at('over').desk.job.closedOn).toBe(at('03-19'))
  })

  it('meets those whose answers reach the middle description, by lot because there are too many', () => {
    // Below 3 in one answer: Carla (4, 2), Élise (2, 5), Jonas (1, 2). A blank counts against nobody, and
    // neither does the 1 that Yvan gave Kim, because he has not read everybody.
    const written = ids('awa', 'bruno', 'dilan', 'farid', 'hugo', 'ines', 'kim', 'lea')
    expect(whomToMeet(life.at('halfway').desk)).toEqual({ next: 'read', options: [], suitable: [], places: 6, invite: [] })
    expect(whomToMeet(life.at('read').desk)).toEqual({ next: 'choose', options: ['call', 'draw', 'meet-all'], suitable: written, places: 6, invite: [] })
    expect(whomToMeet(life.at('calling').desk)).toMatchObject({ next: 'rate-calls', options: [], suitable: written })
    // On the telephone Bruno's second answer (4, 2) stays below the middle description.
    const suitable = written.filter((id) => id !== idFor('bruno'))
    expect(whomToMeet(life.at('called').desk)).toEqual({ next: 'choose', options: ['draw', 'meet-all'], suitable, places: 6, invite: [] })

    const { places, number, line } = choiceOf(life.at('drawn').desk) ?? { places: null, number: null, line: [] }
    expect(places).toBe(6)
    expect(line.toSorted()).toEqual(suitable)
    // Anybody can draw it again from the number in the record, in whatever order the people lie.
    expect(drawnLine(suitable.toReversed(), number ?? 0)).toEqual(line)
    expect(whomToMeet(life.at('drawn').desk)).toMatchObject({ next: 'invite', places: 6, invite: line.slice(0, 6) })
    // The second in line leaves, and the seventh gets the place.
    expect(whomToMeet(life.at('movedUp').desk).invite).toEqual([line[0], ...line.slice(2)])
  })

  it('asks everybody the same questions in the same order, for as long as it told them', () => {
    const { guide, applications } = life.at('rated').desk
    expect(guide).toMatchObject({ lockedOn: at('02-19', '08:30'), minutes: 48 })
    expect(guide.questions).toHaveLength(9)
    const met = applications.filter((a) => a.invitation)
    expect(met).toHaveLength(6)
    for (const { interviewRatings, invitation } of met) {
      const asked = Map.groupBy(interviewRatings, (r) => r.by)
      expect([...asked.keys()]).toEqual(invitation?.with === MAUDE.name ? [MAUDE.name] : [MAUDE.name, YVAN.name])
      for (const mine of asked.values()) expect(mine.map((r) => r.question)).toEqual(guide.questions.map((q) => q.id))
      expect(invitation?.minutes).toBe(48)
    }
    // Nobody came to the last interview. That is no low rating but none at all.
    expect(averageOf(guide, one(life.at('rated').desk, 'kim').interviewRatings)).toBeNull()
  })

  it('keeps a card of one person, and a place of the quest for all, out of everything that follows', () => {
    const { desk } = life.at('decided')
    for (const who of ['awa', 'hugo', 'lea', 'dilan', 'farid', 'kim'] as const) {
      const brought = notesBy(who)
      const aside = (f: FacetId): boolean => who === 'awa' && f === 'sequencing'
      const expected = brought.cards.map((card) => {
        if (aside(card.facet)) return { ...card, status: 'set-aside', because: 'La personne nous a dit qu’un marteau-piqueur passait sous la fenêtre.', seen: [] }
        if (card.seen.some((s) => s.station === 'herald')) return { ...card, status: 'set-aside', because: 'Le son manquait dans ce lieu sur certains téléphones.', seen: [] }
        return card
      })
      expect(cardsOf(desk, idFor(who), MAUDE.name)).toEqual({ ok: true, value: expected })

      const scenes = allowed(momentsOf(desk, idFor(who), MAUDE.name)).flatMap((text) => brought.moments.filter((m) => m.text.en === text.en))
      expect(scenes.filter((m) => m.station === 'herald' || aside(m.facet))).toEqual([])
    }
  })

  it('closes the cards again when a rating is changed after they were open, and says so for good', () => {
    const { desk } = life.at('corrected')
    expect(cardsOf(desk, idFor('hugo'), MAUDE.name)).toEqual({ ok: false, why: WHY.cardsClosed })
    const changed = lastLine(desk, 'rated', 'hugo')
    expect(changed).toMatchObject({ by: MAUDE.name, words: expect.stringMatching(/^cause\.past [1-5–] → [1-5]$/) })
    expect(recordOf(desk, idFor('hugo')).slice(-2)).toEqual([changed, { on: changed.on, by: MAUDE.name, what: 'cards-closed', application: idFor('hugo'), words: '' }])
    // What it was before is told only once nobody has to rate alone any more.
    const [, before = '', , now = ''] = changed.words.split(' ')
    expect(logLine(desk, changed).en).toBe('Maude Corminboeuf changed the rating of question 1 of the interview.')
    expect(logLine(life.at('decided').desk, changed).en).toBe(`Maude Corminboeuf changed the rating of question 1 of the interview, from ${before === '–' ? '“not answered”' : before} to ${now}.`)
  })

  it('lets somebody else look at a refusal again, and that changes the decision', () => {
    const first = one(life.at('asked').desk, 'elise')
    expect(first.decision).toMatchObject({ outcome: 'declined', by: { name: MAUDE.name }, reviewUntil: '2027-04-01' })
    expect(first.review).toEqual({ askedOn: at('03-10', '20:00'), words: 'La question ne disait pas que les fermes attendaient sans le savoir.', by: null, outcome: null, reason: null })
    // She was never met. She gets an interview now, although all six places had been taken.
    const reopened = life.at('reopened').desk
    expect(one(reopened, 'elise')).toMatchObject({ step: 'read', decision: null, review: { by: YVAN.name, outcome: 'changed', reason: REASONS.changed } })
    expect(whomToMeet(reopened).invite).toEqual(ids('elise'))
    const { desk } = life.at('answeredAgain')
    expect(one(desk, 'elise').decision).toEqual({ outcome: 'hired', reason: REASONS.hiredAgain, quest: 'none', by: { name: YVAN.name, role: YVAN.role }, on: at('03-18', '09:20'), reviewUntil: '2027-04-17' })
    // What Maude decided stays in the record, as she wrote it.
    const decided = recordOf(desk, idFor('elise')).filter((e) => e.what === 'decided')
    expect(decided.map((e) => [e.by, e.words])).toEqual([[MAUDE.name, `declined: ${REASONS.elise}`], [YVAN.name, `hired: ${REASONS.hiredAgain}`]])
  })

  it('writes down everything that happened, once, in the order in which it happened', () => {
    const { log } = life.at('over').desk
    expect(Object.fromEntries([...Map.groupBy(log, (e) => e.what)].map(([what, lines]) => [what, lines.length]))).toEqual({
      published: 1,
      received: 12,
      withdrawn: 2,
      // Eleven first answers read by Maude and one by Yvan, ten second answers, then two questions in eight calls.
      'answer-rated': 11 + 1 + 10 + 2 * 8,
      called: 8,
      // The draw, and a line of seven.
      drawn: 1 + 7,
      'criteria-locked': 1,
      invited: 6 + 1,
      // Nine questions each: six interviews rated by Maude, two by Yvan, and Élise's in March. One rating was changed.
      rated: 9 * (6 + 2 + 1) + 1,
      'place-stopped': 1,
      'card-set-aside': 1,
      // Six people, Hugo twice, and Élise in March.
      'cards-opened': 6 + 1 + 1,
      'cards-closed': 1,
      decided: 10 + 1,
      answered: 10 + 1,
      'review-asked': 1,
      reviewed: 1,
      closed: 1,
    } satisfies Record<DeskEntry['what'], number>)
    const times = log.map((e) => e.on)
    expect(times).toEqual(times.toSorted())
  })

  it('is the same on any day of the world and with any luck, because time and chance are handed in', () => {
    vi.useFakeTimers({ now: Date.parse('1999-12-31T23:59:59Z') })
    vi.spyOn(Math, 'random').mockImplementation(() => {
      throw new Error('nobody throws dice here')
    })
    expect(JSON.stringify(liveThrough(undefined, quick).stages)).toBe(JSON.stringify(life.stages))
  })
})

describe('no step can be skipped', () => {
  const keys = Object.keys(WHY).filter((key): key is keyof typeof WHY => key in WHY)

  it.each(keys.map((key) => [WHY[key].en, key] as const))('%s', (_, key) => {
    const { tries, says } = SHORTCUTS[key]
    const why = says ? trBoth(WHY[key], says) : WHY[key]
    const answers = tries(life).map(refusal)
    expect(answers.length).toBeGreaterThan(0)
    for (const [i, said] of answers.entries()) expect(said, `try ${i + 1}`).toEqual(why)
    expect(faults(WHY[key])).toEqual([])
  })

  it('and nobody can say more than there is room for', () => {
    const { desk } = life.at('opened')
    const wide = 'Un exemple clair. '.repeat(170)
    const refused = [
      rateAnswer(life.at('read').desk, idFor('awa'), { question: 'q1', value: 5, note: 'x'.repeat(2001) }, MAUDE.name, at('02-16')),
      rate(desk, idFor('lea'), { question: 'cause.past', value: 5, note: 'x'.repeat(2001) }, MAUDE.name, at('02-25')),
      askReview(life.at('answered').desk, idFor('elise'), 'x'.repeat(2001), at('03-10')),
      decide(desk, idFor('awa'), { ...declined, reason: wide }, MAUDE, at('02-25')),
    ]
    const rooms = [[2000, 2001], [2000, 2001], [2000, 2001], [3000, wide.trim().length]] as const
    expect(refused.map(refusal)).toEqual(rooms.map(([room, length]) => trBoth(WHY.tooLong, { room, length })))
  })

  it('and nobody is refused for what may not decide, asked what may not be asked, or offered a job that may not go online', () => {
    const age = 'Votre dossier est très bon, mais à votre âge la tournée du matin serait trop dure pour vous.'
    const [ground] = checkReason(age)
    expect(ground?.stops).toBe(true)
    expect(refusal(decide(life.at('drawn').desk, idFor('carla'), { ...declined, reason: age }, MAUDE, at('02-19')))).toEqual(ground?.why)
    expect(refusal(review(life.at('asked').desk, idFor('elise'), { outcome: 'kept', reason: age }, YVAN, at('03-12')))).toEqual(ground?.why)

    const children = 'Avez-vous des enfants, et qui s’en occupe à 5 h ?'
    const asking = after(life.at('locked').desk, (d) => writeGuide(d, d.guide.questions.map((q, i) => (i === 0 ? { ...q, ask: children } : q))))
    expect(refusal(lockGuide(asking, MAUDE.name, at('02-19')))).toEqual(checkWords(children, 'fr').find((f) => f.stops)?.why)

    const wanted = { ...milkRound, title: 'Jeune homme pour la tournée du lait' }
    expect(refusal(openDesk(dairy, wanted, 1, MAUDE.name, milkRound.publishedOn))).toEqual(checkJob(wanted, dairy).find((f) => f.stops)?.why)
  })

  it('but each rule goes exactly as far as it says', () => {
    const { desk: locked } = life.at('locked')
    const meet = (date: string, now: string, words = MEETING_PLACE) => refusal(invite(locked, idFor('awa'), { ...MEETING, on: date, words }, MAUDE.name, now))
    // Two days to prepare, and no interview after 5 March, when everybody has been promised an answer.
    expect(meet(at('02-21', '08:00'), at('02-19', '23:00'))).toBe('it was possible')
    expect(meet(at('03-05', '18:00'), at('02-19'))).toBe('it was possible')
    expect(meet(at('03-06'), at('03-03'))).toEqual(trBoth(WHY.beforeAnswers, { day: { en: '5 March', fr: '5 mars' } }))
    // Once that promise cannot be kept any more, a late interview is better than none.
    expect(meet(at('03-06'), at('03-04'))).toBe('it was possible')
    expect(meet(MEETING.on, at('02-19'), ' Zug ')).toBe('it was possible')

    // A name has 2 to 80 characters, and a note may fill the room it has.
    for (const by of ['Bo', 'M'.repeat(80)]) expect(refusal(invite(locked, idFor('awa'), { ...MEETING, with: by }, by, at('02-19')))).toBe('it was possible')
    expect(refusal(rateAnswer(life.at('read').desk, idFor('awa'), { question: 'q1', value: 5, note: 'x'.repeat(2000) }, MAUDE.name, at('02-16')))).toBe('it was possible')

    const { desk: open, now } = life.at('opened')
    // Ten characters say why, nine do not.
    for (const act of [(why: string) => setAside(open, idFor('awa'), 'cause', why, MAUDE, now), (why: string) => stopPlace(open, 'cistern', why, MAUDE, now)]) {
      expect(refusal(act(' trop fort '))).toEqual(WHY.sayWhy)
      expect(refusal(act(' trop froid '))).toBe('it was possible')
    }

    // Twelve questions fit, and after the invitations as many as people have been told of.
    const [first] = open.guide.questions
    if (!first) throw new Error('the draft is empty')
    const many = (n: number): GuideQuestion[] => Array.from({ length: n }, (_, i) => ({ ...first, id: `own.${i}` }))
    expect(allowed(writeGuide(locked, many(12))).guide).toMatchObject({ minutes: 60, lockedOn: null })
    expect(refusal(writeGuide(life.at('invited').desk, many(9)))).toBe('it was possible')
    expect(refusal(writeGuide(life.at('invited').desk, many(10)))).toEqual(trBoth(WHY.longer, { minutes: 48 }))
  })

  it('and what is done twice is done once', () => {
    const { desk, now } = life.at('opened')
    const same = one(desk, 'awa').interviewRatings.find((r) => r.by === MAUDE.name)
    expect(allowed(openCards(desk, idFor('awa'), MAUDE, now))).toBe(desk)
    expect(same && allowed(rate(desk, idFor('awa'), same, MAUDE.name, now))).toBe(desk)
    const { desk: reading } = life.at('halfway')
    expect(allowed(rateAnswer(reading, idFor('awa'), { question: 'q1', value: 5 }, ' maude corminboeuf', at('02-16')))).toBe(reading)
  })
})

describe('the order in which people are met', () => {
  const { desk } = life.at('read')

  it('is the same for one reader today, tomorrow and however the name is typed, and lies in no order of arrival', () => {
    const mine = readingOrder(desk, MAUDE.name)
    expect(mine.toSorted()).toEqual(ids(...PRESENT).toSorted())
    expect(readingOrder(desk, '  maude  CORMINBOEUF')).toEqual(mine)
    expect(readingOrder({ ...desk, applications: desk.applications.toReversed() }, MAUDE.name)).toEqual(mine)
    for (const { desk: later } of life.stages.filter((s) => s.desk.applications.length === 12)) {
      const still = later.applications.filter((a) => a.step !== 'withdrawn').map((a) => a.dossier.application)
      expect(readingOrder(later, MAUDE.name)).toEqual(mine.filter((id) => still.includes(id)))
    }
  })

  it('lets somebody new slip in without moving the others', () => {
    const more = withNora(desk, at('02-16', '12:00'))
    for (const question of ['', 'q1', 'q2']) {
      expect(readingOrder(more, MAUDE.name, question)).toHaveLength(12)
      expect(readingOrder(more, MAUDE.name, question).filter((id) => id !== 'a-nora001')).toEqual(readingOrder(desk, MAUDE.name, question))
    }
  })

  it('is another one for every reader, every question and every job', () => {
    const orders = [desk.seed, desk.seed + 1].flatMap((seed) => [MAUDE, YVAN, LINA].flatMap(({ name }) => ['', 'q1', 'q2'].map((question) => readingOrder({ ...desk, seed }, name, question).join())))
    expect(new Set(orders).size).toBe(2 * 3 * 3)
  })

  it('puts nobody forward: over many jobs every order of four people comes up equally often', () => {
    const { applications } = desk
    const four = applications.filter((a) => a.step !== 'withdrawn').slice(0, 4)
    const seen = new Map<string, number>()
    for (let seed = 0; seed < 4800; seed++) {
      const order = readingOrder({ ...desk, seed, applications: four }, MAUDE.name).join()
      seen.set(order, (seen.get(order) ?? 0) + 1)
    }
    // 24 orders, 200 times each. 13.8 is the spread of such a count; 60 is more than four of them.
    expect(seen.size).toBe(24)
    for (const [order, times] of seen) expect(Math.abs(times - 200), order).toBeLessThan(60)
  })

  it('shows an answer without a name, and without what others think of it', () => {
    const now = at('02-16')
    for (const reader of [MAUDE.name, YVAN.name]) {
      const answers = allowed(answersToRead(life.at('halfway').desk, reader, 'q1', now))
      expect(answers.map((a) => a.application)).toEqual(readingOrder(desk, reader, 'q1'))
      for (const shown of answers) {
        expect(Object.keys(shown)).toEqual(['application', 'text', 'lang', 'rating'])
        if (shown.rating) expect(shown.rating.by).toBe(reader)
        expect(JSON.stringify(shown)).not.toContain(nameFor(whoIs(shown.application)))
      }
      expect(answers.filter((a) => a.rating).length).toBe(reader === MAUDE.name ? 11 : 1)
    }
    // Léa wrote nothing, so there is nothing of hers to read.
    expect(allowed(answersToRead(desk, MAUDE.name, 'q2', now)).map((a) => whoIs(a.application))).not.toContain('lea')
    expect(leftToRead(desk, YVAN.name)).toEqual({ question: milkRound.questions[0], answers: 10 })
    expect(leftToRead(desk, MAUDE.name)).toBeNull()
  })

  it('offers nobody an answer whose rating it would refuse', () => {
    const now = at('02-16')
    const { desk: calling } = life.at('calling')
    for (const { application, rating } of allowed(answersToRead(calling, 'Somebody New', 'q1', now))) {
      expect(rating).toBeNull()
      expect(rateAnswer(calling, application, { question: 'q1', value: 3 }, 'Somebody New', now).ok).toBe(true)
    }
    expect(allowed(answersToRead(calling, MAUDE.name, 'q1', now)).length).toBeGreaterThan(0)
  })

  it('leaves out the name and the address where somebody signs an answer, and no other word', () => {
    const { desk: all } = life.at('read')
    const shown = (name: string, text: string, lang: 'en' | 'fr' = 'fr'): string => {
      const applications = all.applications.map((a) => (a.dossier.application === idFor('awa') ? { ...a, dossier: { ...a.dossier, lang, person: { name, contact: 'awa@example.org' }, answers: [{ question: 'q1', text }] } } : a))
      return allowed(answersToRead({ ...all, applications }, MAUDE.name, 'q1', at('02-16'))).find((a) => a.application === idFor('awa'))?.text ?? 'nothing'
    }
    expect(shown('Awa Diallo', 'Je m’appelle Awa. J’appelle les deux fermes. Cordialement, Awa DIALLO, awa.diallo@example.org.')).toBe('Je m’appelle [nom]. J’appelle les deux fermes. Cordialement, [nom], [nom].')
    expect(shown('Élise Rochat', 'D’abord la ferme du col.\nElise ROCHAT')).toBe('D’abord la ferme du col.\n[nom]')
    expect(shown('Jean-Pierre Ott', 'J’ai mis une pierre sous la roue. Jean-Pierre')).toBe('J’ai mis une pierre sous la roue. [nom]')
    expect(shown('Rose van der Berg', 'Rose here. I call the van, then I carry one rose to each farm.', 'en')).toBe('[name] here. I call the van, then I carry one rose to each farm.')
    // Two letters alone are too often an ordinary word. The whole name goes all the same.
    expect(shown('Li Wu', 'Les livraisons du samedi attendent. Li Wu')).toBe('Les livraisons du samedi attendent. [nom]')
    expect(shown('Sam Le', 'Le samedi, je pars tôt. Sam')).toBe('Le samedi, je pars tôt. [nom]')
    expect(shown('awa diallo', 'je pars tôt. awa')).toBe('je pars tôt. [nom]')
    // Whoever writes no name reads as they wrote.
    for (const a of allowed(answersToRead(all, MAUDE.name, 'q1', at('02-16')))) expect(a.text).toBe(all.applications.find((b) => b.dossier.application === a.application)?.dossier.answers[0]?.text)
  })

  it('says who somebody is only once it is settled whom one meets, or to call somebody', () => {
    const seen = (id: StageId): Who[] => EVERYBODY.filter((who) => life.at(id).desk.applications.length > 0 && personOf(life.at(id).desk, idFor(who)) !== null)
    for (const id of ['empty', 'arriving', 'reading', 'halfway', 'read'] as const) expect(seen(id)).toEqual([])
    // Carla, Élise and Jonas were not called.
    expect(seen('calling')).toEqual(['awa', 'bruno', 'dilan', 'farid', 'hugo', 'ines', 'kim', 'lea'])
    expect(seen('drawn')).toEqual(PRESENT)
    expect(seen('over')).toEqual(PRESENT.filter((who) => who !== 'ines'))
    // Everything in the person's own words comes with the name, and nothing that was seen of them.
    expect(personOf(life.at('drawn').desk, idFor('kim'))).toEqual({
      name: 'Kim Tran',
      contact: 'kim@example.org',
      lang: 'fr',
      why: 'Lettre 11 : j’aime les routes du matin.',
      dayOne: [
        { fact: 'Permis C valable', answer: 'yes', words: '' },
        { fact: 'Pouvoir commencer à 5 h', answer: 'talk', words: 'Trajet 11 : je viendrais à vélo.' },
      ],
      answers: [
        { question: 'q1', text: 'Réponse 11 : j’appelle les deux fermes.' },
        { question: 'q2', text: 'Récit 11 : j’ai dessiné la consigne.' },
      ],
    })
  })

  it('and the rating of somebody else is seen once one’s own is complete', () => {
    const { desk: met } = life.at('interviews')
    const by = (reader: string, d: Desk = met): string[] => [...new Set(allowed(ratingsFor(d, idFor('awa'), reader)).interview.map((r) => r.by))]
    expect(by(MAUDE.name)).toEqual([MAUDE.name, YVAN.name])
    expect(by(LINA.name)).toEqual([])
    const begun = after(met, (d) => rate(d, idFor('awa'), { question: 'cause.past', value: 2 }, LINA.name, at('02-22', '12:00')))
    expect(by(LINA.name, begun)).toEqual([LINA.name])
    expect(leftToRate(begun, one(begun, 'awa'), LINA.name)).toBe(8)
    // The written answers come out for everybody once people have been chosen on them.
    const written = (id: StageId): string[] => [...new Set(allowed(ratingsFor(life.at(id).desk, idFor('kim'), LINA.name)).answers.map((r) => r.by))]
    expect(written('read')).toEqual([])
    expect(written('calling')).toEqual([MAUDE.name, YVAN.name])
  })
})

describe('whom to meet', () => {
  const now = at('02-16', '12:00')
  const reads = (desk: Desk, by: Member, value: (who: Who, i: number) => 1 | 2 | 3 | 4 | 5): Desk =>
    (['q1', 'q2'] as const).reduce((d, question, i) => allowed(answersToRead(d, by.name, question, now)).reduce((e, { application }) => quick(e, (f) => rateAnswer(f, application, { question, value: value(whoIs(application), i) }, by.name, now)), d), desk)
  const readNora = (desk: Desk, on: string): Desk => after(withNora(desk, on), ...(['q1', 'q2'] as const).map((question) => (d: Desk) => rateAnswer(d, 'a-nora001', { question, value: 4 }, MAUDE.name, on)))

  it('leaves out only those whom everybody who has read them all puts below the middle description', () => {
    // Yvan reads everybody too and gives a 2 to each of them, but a 4 and a 3 to Élise.
    const both = reads(life.at('read').desk, YVAN, (who, i) => (who === 'elise' ? (i === 0 ? 4 : 3) : 2))
    expect(whomToMeet(both).suitable).toEqual(ids('awa', 'bruno', 'dilan', 'elise', 'farid', 'hugo', 'ines', 'kim', 'lea'))
    // When he alone has read them all, only she is left.
    const alone = reads(life.at('reading').desk, YVAN, (who, i) => (who === 'elise' ? (i === 0 ? 4 : 3) : 2))
    expect(whomToMeet(alone)).toMatchObject({ next: 'choose', options: ['meet-all'], suitable: ids('elise') })
  })

  it('does not count somebody who has read only some of them, neither before nor after the calls', () => {
    // Yvan reads all first answers, and of the second ones only Carla's, which Maude has rated 2.
    const first = allowed(answersToRead(life.at('read').desk, YVAN.name, 'q1', now)).reduce((d, a) => quick(d, (e) => rateAnswer(e, a.application, { question: 'q1', value: 5 }, YVAN.name, now)), life.at('read').desk)
    const some = after(first, (d) => rateAnswer(d, idFor('carla'), { question: 'q2', value: 5 }, YVAN.name, now))
    const { suitable } = whomToMeet(life.at('read').desk)
    expect(suitable).not.toContain(idFor('carla'))
    expect(whomToMeet(some).suitable).toEqual(suitable)
    const calling = after(some, (d) => call(d, MAUDE.name, now))
    expect(calling.log.slice(some.log.length).map((e) => e.application)).toEqual(suitable)
    expect(whomToMeet(calling).suitable).toEqual(suitable)
    // Once he has given all of them a 5 for everything, nobody is below the middle for everybody.
    const all = allowed(answersToRead(some, YVAN.name, 'q2', now)).reduce((d, a) => quick(d, (e) => rateAnswer(e, a.application, { question: 'q2', value: 5 }, YVAN.name, now)), some)
    expect(whomToMeet(all).suitable).toEqual(ids(...PRESENT))
  })

  it('can be all of them, however many were promised', () => {
    const all = after(life.at('read').desk, (d) => meetAll(d, MAUDE.name, now))
    expect(choiceOf(all)).toEqual({ places: null, number: null, line: ids('awa', 'bruno', 'dilan', 'farid', 'hugo', 'ines', 'kim', 'lea') })
    expect(whomToMeet(all)).toMatchObject({ next: 'invite', places: 8, invite: choiceOf(all)?.line })
    const less = after(all, (d) => withdraw(d, idFor('awa'), now))
    expect(whomToMeet(less).invite).toEqual(ids('bruno', 'dilan', 'farid', 'hugo', 'ines', 'kim', 'lea'))
  })

  it('is fair when it is drawn: everybody gets a place equally often', () => {
    const { suitable } = whomToMeet(life.at('read').desk)
    const rng = createRng('three thousand hats')
    const met = new Map<string, number>()
    for (let i = 0; i < 3000; i++) for (const id of drawnLine(suitable, rng.int(1, 999_999_999)).slice(0, 6)) met.set(id, (met.get(id) ?? 0) + 1)
    // Six places for eight people are 2250 of 3000. 23.7 is the spread of such a count; 100 is more than four of them.
    expect(met.size).toBe(8)
    for (const [id, times] of met) expect(Math.abs(times - 2250), id).toBeLessThan(100)
    // Somebody may hold more interviews than promised, and draws for those.
    const seven = after(life.at('read').desk, (d) => drawLots(d, 7, createRng('a hat'), MAUDE.name, now))
    expect(whomToMeet(seven)).toMatchObject({ places: 7, invite: choiceOf(seven)?.line.slice(0, 7) })
  })

  it('calls whoever is found after the calls too, and nobody a second time', () => {
    const late = readNora(life.at('called').desk, at('02-18', '12:00'))
    expect(whomToMeet(late).next).toBe('call')
    const again = after(late, (d) => call(d, MAUDE.name, at('02-18', '13:00')))
    expect(again.log.slice(late.log.length).map((e) => [e.what, e.application])).toEqual([['called', 'a-nora001']])
    expect(whomToMeet(again).next).toBe('rate-calls')
    // Whoever reads her answers did not have to read those of the others, and still counts for her.
    const byYvan = after(withNora(life.at('called').desk, at('02-18', '12:00')), ...['q1', 'q2'].map((question) => (d: Desk) => rateAnswer(d, 'a-nora001', { question, value: 2 }, YVAN.name, at('02-18', '12:00'))))
    expect(whomToMeet(byYvan)).toMatchObject({ next: 'choose', suitable: whomToMeet(life.at('called').desk).suitable })
    // Her call does not reach the middle description, and that of the others still counts as it did.
    const rated = after(again, ...['call.q1', 'call.q2'].map((question) => (d: Desk) => rateAnswer(d, 'a-nora001', { question, value: 2 }, MAUDE.name, at('02-18', '13:10'))))
    expect(whomToMeet(rated)).toMatchObject({ next: 'choose', suitable: whomToMeet(life.at('called').desk).suitable })
  })

  it('puts somebody who is found after the draw behind the others, and moves them up like everybody', () => {
    const late = readNora(life.at('drawn').desk, at('02-18', '12:00'))
    const line = choiceOf(late)?.line ?? []
    expect(whomToMeet(late).suitable).toContain('a-nora001')
    expect(whomToMeet(late).invite).toEqual(line.slice(0, 6))
    const two = after(late, ...line.slice(0, 2).map((id) => (d: Desk) => withdraw(d, id, at('02-18', '13:00'))))
    expect(whomToMeet(two).invite).toEqual([...line.slice(2), 'a-nora001'])
  })

  it('gives the place of somebody who leaves to the next in line, unless they have been met', () => {
    const now = at('02-22', '12:00')
    // Awa and Hugo have been met, Léa not yet. Everybody else in the line has a date, so Nora is next.
    const late = readNora(life.at('interviews').desk, now)
    expect(whomToMeet(late).invite).toEqual([])
    expect(whomToMeet(after(late, (d) => withdraw(d, idFor('lea'), now))).invite).toEqual(['a-nora001'])
    expect(whomToMeet(after(late, (d) => withdraw(d, idFor('awa'), now))).invite).toEqual([])
  })

  it('ends when somebody is hired', () => {
    expect(stillToMeet(life.at('interviews').desk).toSorted()).toEqual(ids('dilan', 'farid', 'kim', 'lea'))
    const { desk } = life.at('decided')
    expect(one(desk, 'awa').decision?.outcome).toBe('hired')
    const more = readNora(desk, at('02-27'))
    expect(whomToMeet(more).suitable).toContain('a-nora001')
    expect(whomToMeet(more).invite).toEqual([])
    // Also where the House meets everybody, and would have met her too if nobody had been hired.
    const all = { ...more, log: more.log.map((e) => (e.what === 'drawn' && !e.application ? { ...e, words: 'all' } : e)) }
    expect(whomToMeet(all).invite).toEqual([])
    const nobody = { ...all, applications: all.applications.map((a) => (a.decision ? { ...a, decision: { ...a.decision, outcome: 'declined' as const } } : a)) }
    expect(whomToMeet(nobody).invite).toEqual(['a-nora001'])
  })
})

describe('the two moments', () => {
  it('come from places still in use, and from skills whose card was not put aside', () => {
    const scene = (about: FacetId, station: Moment['station'], tone: Moment['tone']): Moment => ({ facet: about, station, tone, text: { en: `${about} at the ${station}`, fr: `${about}, ${station}` } })
    const scenes = [scene('cause', 'cistern', 'strong'), scene('sequencing', 'caravan', 'open'), scene('briefing', 'herald', 'open')]
    const { desk, now } = liveThrough((who) => ({ ...notesBy(who), moments: scenes }), quick).at('rated')
    const told = (d: Desk, who: Who): string[] => allowed(momentsOf(d, idFor(who), MAUDE.name)).map((t) => t.en)
    const silent = (d: Desk): Result<Desk> => stopPlace(d, 'herald', 'Le son manquait dans ce lieu.', MAUDE, now)

    expect(told(desk, 'awa')).toEqual(['cause at the cistern', expect.stringMatching(/^(sequencing at the caravan|briefing at the herald)$/)])
    expect(told(after(desk, silent), 'awa')).toEqual(['cause at the cistern', 'sequencing at the caravan'])
    const aside = after(desk, (d) => openCards(d, idFor('awa'), MAUDE, now), (d) => setAside(d, idFor('awa'), 'sequencing', 'Un marteau-piqueur sous la fenêtre.', MAUDE, now))
    expect(told(aside, 'awa')).toEqual(['cause at the cistern', 'briefing at the herald'])
    // Where only one is left, a general question takes the place of the other. For Hugo nothing was put aside.
    expect(told(after(aside, silent), 'awa')).toEqual(['cause at the cistern', 'What did you find hardest in the quest, and why?'])
    expect(told(after(aside, silent), 'hugo')).toEqual(['cause at the cistern', 'sequencing at the caravan'])
  })
})

describe('what to do next', () => {
  const each = (people: readonly Who[], say: (name: string) => string): string[] => people.map((who) => say(nameFor(who)))
  const told = (desk: Desk, now: string, by: Member, language: 'en' | 'fr' = 'en'): string[] => dueList(desk, now, by.name).map((d) => d.text[language])
  /** When the six interviews take place. */
  const WHEN = { awa: at('02-22', '09:00'), hugo: at('02-22', '10:30'), lea: at('02-23', '09:00'), dilan: at('02-23', '10:30'), farid: at('02-24', '09:00'), kim: at('02-24', '10:30') } as const
  const MET = ['awa', 'hugo', 'lea', 'dilan', 'farid', 'kim'] as const
  const youMeet = (who: (typeof MET)[number]): string => `You meet ${nameFor(who)} on ${moment(WHEN[who], 'en')}.`
  const OPEN = each(['bruno', 'carla', 'elise', 'jonas'], (name) => `Decide about ${name} by 5 March.`)

  it('is said in one or two short sentences, with whom and until when', () => {
    const list = Object.fromEntries(life.stages.map(({ id, desk, now }) => [id, told(desk, now, MAUDE).toSorted()]))
    const guide = 'Go through the interview questions and lock them before the first interview.'
    const invites = (people: readonly Who[]): string[] => each(people, (name) => `Give ${name} a date for the interview, no later than 5 March.`)
    const cards = (people: readonly Who[]): string[] => each(people, (name) => `Open the cards of ${name}, then decide by 5 March.`)
    const expected: Record<StageId, string[]> = {
      empty: ['There are no applications at the moment. People can apply until 14 February.'],
      arriving: ['5 people have applied so far. All answers are read together from 15 February.'],
      reading: ['Read 11 answers to one question, without the names. You promised to answer by 5 March.'],
      halfway: ['Read 10 answers to one question, without the names. You promised to answer by 5 March.'],
      read: ['Say whom you meet. 8 people are suitable, and there is room for 6.'],
      calling: each(['awa', 'bruno', 'dilan', 'farid', 'hugo', 'ines', 'kim', 'lea'], (name) => `Call ${name} for ten minutes and rate the answers.`),
      called: ['Say whom you meet. 7 people are suitable, and there is room for 6.'],
      drawn: [guide, ...invites(['awa', 'ines', 'hugo', 'lea', 'dilan', 'farid']), ...OPEN, 'Decide about Kim Tran by 5 March.'],
      movedUp: [guide, ...invites(MET), ...OPEN],
      locked: [...invites(MET), ...OPEN],
      invited: [...MET.map(youMeet), ...OPEN],
      interviews: [...MET.slice(2).map(youMeet), ...OPEN],
      rated: [...cards(MET), ...OPEN],
      opened: [...cards(MET.slice(1)), ...OPEN, 'Decide about Awa Diallo by 5 March.'],
      corrected: [...cards(MET.slice(1)), ...OPEN, 'Decide about Awa Diallo by 5 March.'],
      decided: each([...MET, 'bruno', 'carla', 'elise', 'jonas'], (name) => `Send ${name} your answer by 5 March.`),
      answered: ['Everybody has an answer. You can close the job.'],
      asked: ['Élise Rochat asks for another look. You decided the first time, so ask somebody else to answer by 9 April.'],
      reopened: ['Give Élise Rochat a date for the interview, no later than 11 April.'],
      metAgain: ['Decide about Élise Rochat by 11 April.'],
      answeredAgain: ['Everybody has an answer. You can close the job.'],
      over: [],
    }
    expect(list).toEqual(Object.fromEntries(Object.entries(expected).map(([id, sentences]) => [id, sentences.toSorted()])))
  })

  it('changes with the last day, and with the number of places', () => {
    const { desk: empty } = life.at('empty')
    expect(told(empty, at('02-14', '23:00'), MAUDE)).toEqual(['There are no applications at the moment. People can apply until 14 February.'])
    expect(told(empty, at('02-15'), MAUDE)).toEqual(['There are no applications. You can close the job.'])
    const { desk, now } = life.at('read')
    const promised = (interviews: number): string[] => told({ ...desk, job: { ...desk.job, pledge: { ...desk.job.pledge, interviews } } }, now, MAUDE)
    expect(promised(7)).toEqual(['Say whom you meet. 8 people are suitable, and there is room for 7.'])
    expect(promised(8)).toEqual(['Say whom you meet. There is room for everybody whose answers meet the job.'])
  })

  it('asks for the questions before the first interview, once there is a date', () => {
    const two = after(life.at('movedUp').desk, (d) => invite(d, idFor('awa'), { ...MEETING, on: at('02-25') }, MAUDE.name, at('02-19')), (d) => invite(d, idFor('hugo'), MEETING, MAUDE.name, at('02-19')))
    const [guide] = dueList(two, at('02-19'), MAUDE.name)
    expect(guide).toMatchObject({ what: 'guide', application: null, until: '2027-02-24', late: false })
    expect(guide?.text).toEqual({
      en: 'Go through the interview questions and lock them. The first interview is on 24 February.',
      fr: 'Parcourez les questions de l’entretien et verrouillez-les. Le premier entretien a lieu le 24 février.',
    })
    expect(told(after(life.at('invited').desk, (d) => writeGuide(d, d.guide.questions)), at('02-20'), MAUDE)).toContain('Go through the interview questions and lock them. The first interview is on 22 February.')
  })

  it('turns from the interview to its ratings at the minute it begins', () => {
    const { desk } = life.at('invited')
    const about = (now: string): string[] => dueList(desk, now, MAUDE.name).filter((d) => d.application === idFor('awa')).map((d) => d.text.en)
    expect(about(at('02-22', '08:59'))).toEqual([youMeet('awa')])
    expect(about(WHEN.awa)).toEqual(['Rate the interview with Awa Diallo. It was on 22 February.'])
  })

  it('is said to each reader as it concerns them', () => {
    expect(told(life.at('read').desk, at('02-16'), YVAN)).toEqual(['Say whom you meet. 8 people are suitable, and there is room for 6.', 'Read 10 answers to one question, without the names. You promised to answer by 5 March.'])
    expect(told(life.at('read').desk, at('02-16'), LINA)).toEqual(['Say whom you meet. 8 people are suitable, and there is room for 6.'])
    expect(told(life.at('asked').desk, at('03-11'), YVAN)).toEqual(['Élise Rochat asks for another look. Maude Corminboeuf decided the first time, so somebody else answers by 9 April.'])
    // Yvan listens to the first two interviews. The others are held by Maude.
    const { desk, now } = life.at('invited')
    const others = MET.slice(2).map((who) => `${nameFor(who)} has an interview with Maude Corminboeuf on ${moment(WHEN[who], 'en')}.`)
    expect(told(desk, now, YVAN).toSorted()).toEqual([...MET.slice(0, 2).map(youMeet), ...others, ...OPEN].toSorted())
    const begun = after(life.at('rated').desk, (d) => rate(d, idFor('lea'), { question: 'cause.past', value: 4 }, YVAN.name, at('02-25')))
    expect(told(begun, at('02-25'), YVAN)).toContain('Finish rating the interview with Léa Bonvin. Questions still open: 8.')
    expect(told(begun, at('02-25'), MAUDE)).toContain('Open the cards of Léa Bonvin, then decide by 5 March.')
  })

  it('is said in French as people say it', () => {
    const french = (id: StageId, by = MAUDE, now = life.at(id).now): string[] => told(life.at(id).desk, now, by, 'fr')
    expect(french('empty')).toEqual(['Il n’y a pas de candidature pour le moment. On peut postuler jusqu’au 14 février.'])
    expect(french('arriving')).toEqual(['5 personnes ont postulé jusqu’ici. Toutes les réponses se lisent ensemble à partir du 15 février.'])
    expect(french('reading')).toEqual(['Lisez 11 réponses à une question, sans les noms. Vous avez promis de répondre au plus tard le 5 mars.'])
    expect(french('read')).toEqual(['Dites qui vous rencontrez. 8 personnes conviennent, et il y a de la place pour 6.'])
    expect(french('calling')).toContain('Appelez Awa Diallo pendant dix minutes et notez les réponses.')
    expect(french('drawn')).toContain('Donnez à Awa Diallo une date d’entretien, au plus tard le 5 mars.')
    expect(french('invited')).toContain(`Vous rencontrez Awa Diallo le ${moment(WHEN.awa, 'fr')}.`)
    expect(french('invited', YVAN)).toContain(`Kim Tran a un entretien avec Maude Corminboeuf le ${moment(WHEN.kim, 'fr')}.`)
    expect(french('invited', MAUDE, at('02-22', '12:00'))).toContain('Notez l’entretien avec Awa Diallo. Il a eu lieu le 22 février.')
    expect(french('rated')).toContain('Ouvrez les cartes qui concernent Awa Diallo, puis décidez au plus tard le 5 mars.')
    expect(french('opened')).toContain('Décidez pour Awa Diallo au plus tard le 5 mars.')
    expect(french('decided')).toContain('Envoyez votre réponse à Awa Diallo au plus tard le 5 mars.')
    expect(french('asked', YVAN)).toEqual(['Élise Rochat demande un nouveau regard. Maude Corminboeuf a décidé la première fois : quelqu’un d’autre répond au plus tard le 9 avril.'])
    expect(french('answered')).toEqual(['Tout le monde a une réponse. Vous pouvez clore le poste.'])
    expect(french('drawn', MAUDE, at('03-06'))).toContain('Vous avez promis une réponse à Awa Diallo au plus tard le 5 mars. Proposez une date maintenant.')
  })

  it('begins with answers that are late', () => {
    const first = (id: StageId, by = MAUDE, now = at('03-06')): unknown => {
      const [d] = dueList(life.at(id).desk, now, by.name)
      return d && [d.what, d.until, d.late, d.text.en]
    }
    const promised = (name: string, next: string): string => `You promised ${name} an answer by 5 March. ${next}`
    expect(first('reading')).toEqual(['read', '2027-03-05', true, promised('everybody', 'Read the answers now.')])
    expect(first('called')).toEqual(['choose', '2027-03-05', true, promised('everybody', 'Say now whom you meet.')])
    expect(first('decided')).toEqual(['answer', '2027-03-05', true, expect.stringMatching(/^You promised [\p{L} ]+ an answer by 5 March\. It is written\. Send it now\.$/u)])
    expect(first('asked', YVAN, at('04-10'))).toEqual(['review', '2027-04-09', true, 'You promised Élise Rochat an answer by 9 April. Look at the decision again now.'])
    expect(first('asked', MAUDE, at('04-10'))).toEqual(['review', '2027-04-09', true, 'You promised Élise Rochat an answer by 9 April. Ask somebody else to look at your decision again now.'])

    // Until the promised day has passed, nothing is said about people who only wait for the other interviews.
    expect(dueList(life.at('interviews').desk, at('03-05', '23:59'), MAUDE.name).filter((d) => d.application === idFor('awa') || d.application === idFor('hugo'))).toEqual([])
    // Everything is late here. Whoever cannot be decided about yet waits for the interviews that are left.
    const waiting = told(life.at('interviews').desk, at('03-06'), MAUDE)
    expect(waiting.toSorted()).toEqual([...each(MET.slice(2), (name) => promised(name, 'Rate the interview now.')), ...each(MET.slice(0, 2), (name) => promised(name, 'First finish the interviews that are left.')), ...each(['bruno', 'carla', 'elise', 'jonas'], (name) => promised(name, 'Decide now.'))].toSorted())

    // On 10 April the answer to Léa is a day late. Hugo's is due the next day, and Dilan's on the 19th.
    const mixed = after(
      lookedAgain(life.at('answered').desk, 'hugo', { outcome: 'changed', reason: GOOD }),
      (d) => askReview(d, idFor('dilan'), '', at('03-20')),
      (d) => askReview(d, idFor('lea'), '', at('03-10', '20:00')),
    )
    expect(dueList(mixed, at('04-10'), YVAN.name).map((d) => [d.what, d.application, d.until, d.late])).toEqual([
      ['review', idFor('lea'), '2027-04-09', true],
      ['cards', idFor('hugo'), '2027-04-11', false],
      ['review', idFor('dilan'), '2027-04-19', false],
    ])
  })

  it('is in order at any time: late answers first, then what else is late, then day by day, and among people in the order of the reader', () => {
    const rng = createRng('any day of half a year')
    for (const { id, desk } of life.stages) {
      for (let i = 0; i < 12; i++) {
        const now = new Date(Date.parse(milkRound.publishedOn) + rng.int(0, 170 * 24 * 60) * 60_000).toISOString()
        for (const { name } of [MAUDE, YVAN, LINA]) {
          const list = dueList(desk, now, name)
          const place = list.map((d) => [d.text.en.startsWith('You promised ') ? 0 : d.late ? 1 : 2, d.until ?? '9999'].join())
          expect(place, `${id} on ${now}`).toEqual(place.toSorted())
          const order = readingOrder(desk, name)
          for (const [what, same] of Map.groupBy(list, (d) => `${d.what} ${d.until} ${d.late}`)) {
            const people = same.flatMap((d) => d.application ?? [])
            expect(people, what).toEqual(order.filter((a) => people.includes(a)))
          }
          for (const d of list) {
            expect(d.late).toBe(d.until !== null && now.slice(0, 10) > d.until)
            const person = d.application && personOf(desk, d.application)
            if (d.application) for (const text of [d.text.en, d.text.fr]) expect(text).toContain(person ? person.name : 'a name that may be seen')
            expect(faults(d.text)).toEqual([])
          }
        }
      }
    }
  })
})

/**
 * Nothing here can sort, filter or count people by what their cards say. The same job is lived
 * again with other cards for everybody: whatever a function tells about people, and whatever a
 * step does or refuses, has to come out the same, at each of the 22 moments.
 */
describe('what the cards say', () => {
  const everywhere = (change: (card: Card) => Card, tone: Moment['tone'] | null) => (who: Who): Notes => {
    const notes = notesBy(who)
    return { ...notes, cards: notes.cards.map(change), moments: tone ? notes.moments.map((m) => ({ ...m, tone })) : [] }
  }
  const full = (card: Card): Card => ({ ...card, status: 'measured', because: null, rung: RUNGS[RUNGS.length - 1] ?? 'E0', seen: milkRound.quest.stops.map(({ station }) => ({ station, edition: 1, lines: [{ text: { en: 'All eighteen', fr: 'Les dix-huit' }, count: { hits: 18, of: 18, low: 0.9, high: 1 } }] })) })
  const LIVES: Record<string, (who: Who) => Notes> = {
    'everybody has the cards of somebody else': (who) => notesBy(EVERYBODY[(EVERYBODY.indexOf(who) + 5) % 12] ?? who),
    'everybody has full counts everywhere': everywhere(full, 'strong'),
    'only one person has full counts': (who) => (who === 'kim' ? everywhere(full, 'strong')(who) : everywhere((card) => ({ ...card, status: 'not-measured', seen: [] }), 'open')(who)),
    'nobody has been anywhere': everywhere((card) => ({ ...card, status: 'not-measured', because: { en: 'Not visited', fr: 'Pas visité' }, seen: [] }), null),
    'two places do not come out the same when they are counted again': (who) => ({ ...notesBy(who), counted: milkRound.quest.stops.map(({ station }) => ({ station, agrees: station === 'caravan' })) }),
  }
  const { counted } = notesBy('anybody')
  type Ask<T> = (stage: Stage, by: Member, id: string) => T

  /** What is told about people, by the name of the function that tells it. */
  const TOLD: Record<string, Ask<unknown>> = {
    answersToRead: ({ desk, now }, by) => ['q1', 'q2'].map((question) => answersToRead(desk, by.name, question, now)),
    answersSettled: ({ desk }, _, id) => desk.applications.filter((a) => a.dossier.application === id).map((a) => state.answersSettled(desk, a)),
    applicationOn: ({ desk }, _, id) => state.applicationOn(desk, id).ok,
    awaitsRetake: ({ desk }, _, id) => desk.applications.filter((a) => a.dossier.application === id).map((a) => state.awaitsRetake(desk, a)),
    callQuestions: ({ desk }) => callQuestions(desk),
    callRated: ({ desk }, _, id) => desk.applications.filter((a) => a.dossier.application === id).map((a) => state.callRated(desk, a)),
    choiceOf: ({ desk }) => choiceOf(desk),
    dueList: ({ desk, now }, by) => [now, at('03-06'), at('04-20')].map((day) => dueList(desk, day, by.name)),
    hasOpened: ({ desk }, by, id) => state.hasOpened(desk, id, by.name),
    hasRead: ({ desk }, by, id) => desk.applications.filter((a) => a.dossier.application === id).map((a) => state.hasRead(desk, a, by.name)),
    hasty: ({ desk, now }, by) => hasty(desk, by.name, now),
    leftToRate: ({ desk }, by, id) => desk.applications.filter((a) => a.dossier.application === id).map((a) => leftToRate(desk, a, by.name)),
    leftToRead: ({ desk }, by) => leftToRead(desk, by.name),
    logLine: ({ desk }, _, id) => recordOf(desk, id).map((line) => logLine(desk, line)),
    notReadable: ({ desk, now }, by) => ['q1', 'q2'].map((question) => state.notReadable(desk, by.name, question, now)),
    owedBy: ({ desk }, _, id) => desk.applications.filter((a) => a.dossier.application === id).map((a) => state.owedBy(desk, a)),
    personOf: ({ desk }, _, id) => personOf(desk, id),
    present: ({ desk }) => state.present(desk).map((a) => a.dossier.application),
    ratedAll: ({ desk }, by, id) => desk.applications.filter((a) => a.dossier.application === id).map((a) => state.ratedAll(desk, a, by.name)),
    ratingsFor: ({ desk }, by, id) => ratingsFor(desk, id, by.name),
    readingOrder: ({ desk }, by) => ['', 'q1', 'q2'].map((question) => readingOrder(desk, by.name, question)),
    recordOf: ({ desk }, _, id) => recordOf(desk, id),
    stillToMeet: ({ desk }) => stillToMeet(desk),
    whomToMeet: ({ desk }) => whomToMeet(desk),
  }

  /** What is tried, by the name of the step: in every state, by two people, with every application. */
  const TRIED: Record<string, Ask<Result<Desk>>> = {
    answer: ({ desk, now }, by, id) => answer(desk, id, by.name, now),
    askReview: ({ desk, now }, _, id) => askReview(desk, id, 'Un nouveau regard, s’il vous plaît.', now),
    call: ({ desk, now }, by) => call(desk, by.name, now),
    closeJob: ({ desk, now }, by) => closeJob(desk, by.name, now),
    decide: ({ desk, now }, by, id) => decide(desk, id, declined, by, now),
    drawLots: ({ desk, now }, by) => drawLots(desk, 6, createRng('a hat'), by.name, now),
    invite: ({ desk, now }, by, id) => invite(desk, id, { ...MEETING, on: new Date(Date.parse(now) + 3 * 86_400_000).toISOString() }, by.name, now),
    lockGuide: ({ desk, now }, by) => lockGuide(desk, by.name, now),
    meetAll: ({ desk, now }, by) => meetAll(desk, by.name, now),
    openCards: ({ desk, now }, by, id) => openCards(desk, id, by, now),
    rate: ({ desk, now }, by, id) => rate(desk, id, { question: 'cause.past', value: 3 }, by.name, now),
    rateAnswer: ({ desk, now }, by, id) => rateAnswer(desk, id, { question: 'q1', value: 3 }, by.name, now),
    receive: ({ desk, now }, _, id) => receive(desk, dossierOf(whoIs(id), notesBy('again'), now), counted, now),
    review: ({ desk, now }, by, id) => review(desk, id, { outcome: 'changed', reason: GOOD }, by, now),
    setAside: ({ desk, now }, by, id) => setAside(desk, id, 'sequencing', 'Un marteau-piqueur sous la fenêtre.', by, now),
    stopPlace: ({ desk, now }, by) => stopPlace(desk, 'cistern', 'Le son manquait dans ce lieu.', by, now),
    withdraw: ({ desk, now }, _, id) => withdraw(desk, id, now),
    writeGuide: ({ desk }) => writeGuide(desk, desk.guide.questions),
  }

  /** What belongs to one person, and is read for that person alone. */
  const ONE = {
    cardsOf: (desk: Desk, id: string) => cardsOf(desk, id, MAUDE.name),
    letterTo: (desk: Desk, id: string) => letterTo(desk, id),
    momentsFor: (desk: Desk, id: string) => state.momentsFor(desk, one(desk, whoIs(id))),
    momentsOf: (desk: Desk, id: string) => momentsOf(desk, id, MAUDE.name),
  }

  /** Days, names and constants, and three that come before anybody has applied or are given no desk at all. */
  const PLAIN = ['REVIEW_DAYS', 'answerOf', 'dated', 'dayOf', 'drawnLine', 'idOf', 'nameKey', 'openDesk', 'ownRating', 'plusDays', 'refuse', 'reopened', 'theirs']

  const lived = ({ stages }: ReturnType<typeof liveThrough>): string[] =>
    stages.flatMap((stage) => {
      const { desk } = stage
      const people = desk.applications.map((a) => a.dossier.application)
      const done = (result: Result<Desk>): unknown => (result.ok ? [result.value.log.slice(desk.log.length), result.value.applications.map((a) => a.step), result.value.stopped.length] : result.why)
      // Where no application is asked for, once for each reader is enough.
      const asked = <T,>(table: Record<string, Ask<T>>, by: Member, write: (answer: T) => unknown): string[] =>
        Object.entries(table).flatMap(([name, ask]) => (ask.length < 3 ? ['everybody'] : people).map((id) => `${stage.id}, ${by.name}, ${name} for ${id}: ${JSON.stringify(write(ask(stage, by, id)))}`))
      return [MAUDE, YVAN].flatMap((by) => [...asked(TOLD, by, (answer) => answer), ...asked(TRIED, by, done)])
    })
  const asLived = lived(life)

  it.each(Object.keys(LIVES))('changes nothing about people: %s', (other) => {
    const again = lived(liveThrough(LIVES[other], quick))
    expect(again).toHaveLength(asLived.length)
    expect(again.filter((line, i) => line !== asLived[i])).toEqual([])
  })

  it.each(['everybody has full counts everywhere', 'nobody has been anywhere'])('is read for one person alone, also when of the others %s', (other) => {
    for (const who of PRESENT) {
      const others = liveThrough((somebody) => (somebody === who ? notesBy : (LIVES[other] ?? notesBy))(somebody), quick)
      for (const [i, { desk }] of others.stages.entries()) {
        const before = life.stages[i]?.desk
        if (!before?.applications.some((a) => a.dossier.application === idFor(who))) continue
        for (const [name, read] of Object.entries(ONE)) expect(read(desk, idFor(who)), `${name} of ${who}`).toEqual(read(before, idFor(who)))
      }
    }
  })

  it('and every function of the desk stands in one of these lists, so that a new one is looked at too', () => {
    const names = Object.keys({ ...entrance, ...state, ...letters, ...due })
    expect(names.toSorted()).toEqual([...Object.keys(TOLD), ...Object.keys(TRIED), ...Object.keys(ONE), ...PLAIN].toSorted())
  })

  it('cannot be handed over as a way to compare people either', () => {
    type Module = typeof entrance & typeof state & typeof letters & typeof due
    /** Functions like these would be found. */
    interface Found {
      sorted: (desk: Desk, by: (a: string, b: string) => number) => string[]
      like: (desk: Desk, one?: Card) => string[]
      best: (desk: Desk, skills: readonly FacetId[]) => string[]
      about: (desk: Desk, skill: FacetId | null) => string[]
      fine: (desk: Desk, reader?: string) => string[]
    }
    type Takes<F, Wanted> = F extends (...args: infer P) => unknown ? { [I in keyof P]-?: Extract<P[I], Wanted> extends never ? never : true }[number] : never
    type Which<From, Wanted> = { [K in keyof From]-?: Takes<From[K], Wanted> extends never ? never : K }[keyof From]
    type Comparison = (...args: never[]) => unknown
    type Shown = Card | Moment | readonly (Card | Moment | FacetId)[]
    // These lines are read by the type check: it fails as soon as a function of the desk takes one of them.
    expectTypeOf<Which<Module, Comparison>>().toBeNever()
    expectTypeOf<Which<Module, Shown>>().toBeNever()
    expectTypeOf<Which<Found, Comparison>>().toEqualTypeOf<'sorted'>()
    expectTypeOf<Which<Found, Shown>>().toEqualTypeOf<'like' | 'best'>()
    // One function takes a skill, together with one application: it puts a card of one person aside.
    expectTypeOf<Which<Module, FacetId>>().toEqualTypeOf<'setAside'>()
    expectTypeOf<Which<Found, FacetId>>().toEqualTypeOf<'about'>()
  })
})

describe('an application that comes in', () => {
  const { counted } = notesBy('anybody')
  const { desk } = life.at('arriving')
  const last = (d: Desk): Desk['applications'][number]['dossier'] => {
    const found = d.applications.at(-1)
    if (!found) throw new Error('nobody has applied')
    return found.dossier
  }

  it('is in time as long as it is the last day anywhere on earth', () => {
    const lands = (sentOn: string, found: string): unknown => refusal(receive(desk, nora(sentOn), counted, found))
    expect(lands('2027-02-15T11:59:59.999Z', at('02-15', '13:00'))).toBe('it was possible')
    expect(lands('2027-02-15T12:00:00.000Z', at('02-15', '13:00'))).toMatchObject({ en: expect.stringContaining('after 14 February, the last day') })
    // Ten at night in Bulle, written as people in Bulle write it.
    expect(lands('2027-02-14T22:00:00+01:00', at('02-20'))).toBe('it was possible')
    // A clock that runs two days ahead costs nobody the application.
    expect(lands(at('02-16'), at('02-14'))).toBe('it was possible')
  })

  it('shows only what comes out the same when the House counts again, and says what is missing', () => {
    const line = (en: string): Card['seen'][number]['lines'] => [{ text: { en, fr: en }, count: { hits: 9, of: 18, low: 0.3, high: 0.7 } }]
    const [cause, sequencing, briefing] = notesBy('awa').cards
    if (!cause || !sequencing || !briefing) throw new Error('three cards are needed')
    const seen = (...stations: Card['seen'][number]['station'][]): Card['seen'] => stations.map((station) => ({ station, edition: 1, lines: line(station) }))
    const cards: Card[] = [
      { ...cause, status: 'measured', because: null, seen: seen('cistern', 'caravan') },
      { ...sequencing, status: 'measured', because: null, seen: seen('cistern') },
      { ...briefing, status: 'measured', because: null, seen: seen('herald') },
    ]
    const moments: Moment[] = [{ facet: 'cause', station: 'cistern', tone: 'open', text: { en: 'A', fr: 'A' } }, { facet: 'cause', station: 'caravan', tone: 'strong', text: { en: 'B', fr: 'B' } }]
    // The cistern does not come out the same, and nobody here can count the herald.
    const back = last(after(desk, (d) => receive(d, { ...nora(), cards, moments }, [{ station: 'cistern', agrees: false }, { station: 'caravan', agrees: true }], at('02-14'))))
    const name = (station: 'cistern' | 'herald'): Text => built(station)?.name ?? NOTE.onePlace
    const added = (before: Text, more: Text): Text => ({ en: `${before.en} ${more.en}`, fr: `${before.fr} ${more.fr}` })
    expect(back.cards).toEqual([
      { ...cards[0], seen: seen('caravan'), silent: added(cause.silent, trBoth(NOTE.placeDiffers, { place: name('cistern') })) },
      { ...cards[1], status: 'set-aside', because: NOTE.countDiffers, seen: [], silent: NOTE.empty, otherwise: null },
      { ...cards[2], silent: added(briefing.silent, trBoth(NOTE.notCounted, { place: name('herald') })) },
    ])
    expect(back.moments.map((m) => m.text.en)).toEqual(['B'])
  })

  it('brings one card for each skill of the job, in its order, and none about anything else', () => {
    const [first] = notesBy('awa').cards
    if (!first) throw new Error('a card is needed')
    const cards = [...notesBy('awa').cards.toReversed().slice(0, 2), { ...first, facet: 'vigilance' as const }]
    const moments: Moment[] = [{ facet: 'vigilance', station: 'cistern', tone: 'strong', text: { en: 'A', fr: 'A' } }]
    const back = last(after(desk, (d) => receive(d, { ...nora(), cards, moments }, counted, at('02-14'))))
    expect(back.cards.map((c) => c.facet)).toEqual(['cause', 'sequencing', 'briefing'])
    expect(back.cards[0]).toEqual({ facet: 'cause', task: milkRound.needs[0]?.task, status: 'not-measured', because: NOTE.noCard, seen: [], silent: NOTE.empty, otherwise: null, rung: 'E0', remark: null })
    expect(back.moments).toEqual([])
  })

  it('from another quest than the one that was asked shows nothing, refuses nobody, and its proof is forgotten', () => {
    const easier = { station: 'cistern', edition: 1, deal: { seed: 1, band: 1, family: 0, free: false }, actions: [] } as const
    const back = last(after(desk, (d) => receive(d, { ...nora(), proof: [{ ...easier, actions: [] }] }, counted, at('02-14'))))
    expect(back.cards.filter((c) => c.seen.length > 0)).toEqual([])
    expect(back.moments).toEqual([])
    expect(back.proof).toEqual([])
    expect(back.answers).toEqual(nora().answers)
  })

  it('without any written words waits for no reader, and counts against nobody', () => {
    const silent = { ...nora(), answers: [{ question: 'q1', text: ' ' }, { question: 'q2', text: '' }] }
    const back = after(life.at('read').desk, (d) => receive(d, silent, counted, at('02-16', '12:00')))
    expect(back.applications.at(-1)?.step).toBe('read')
    expect(whomToMeet(back)).toMatchObject({ next: 'choose', suitable: [...whomToMeet(life.at('read').desk).suitable, 'a-nora001'] })
  })
})

describe('an application that is taken back', () => {
  it('leaves nothing of the person behind, whenever it is taken back, except that it happened', () => {
    let times = 0
    for (const { id, desk, now } of life.stages) {
      for (const { dossier, step: at, decision, answerRatings, interviewRatings } of desk.applications) {
        if (at === 'withdrawn' || at === 'answered') continue
        const gone = after(desk, (d) => withdraw(d, dossier.application, now))
        const { person, why, answers, dayOne, cards, moments } = dossier
        // Who it was and what they wrote or were told is nowhere on the desk any more.
        const words = [...Object.values(person), why, ...answers.map((a) => a.text.trim()), ...dayOne.map((d) => d.words), decision?.reason ?? ''].filter(Boolean)
        for (const trace of words) expect(JSON.stringify(gone).includes(JSON.stringify(trace).slice(1, -1)), `“${trace}” at ${id}`).toBe(false)
        // What was seen of them, and what was noted about them, is gone from what is left of the application.
        const left = JSON.stringify([gone.applications.find((a) => a.dossier.application === dossier.application), recordOf(gone, dossier.application)])
        const seen = [...cards.flatMap((c) => [c.remark ?? '', ...c.seen.flatMap((s) => s.lines.map((l) => l.text.en))]), ...moments.map((m) => m.text.en), ...[...answerRatings, ...interviewRatings].map((r) => r.note)].filter(Boolean)
        for (const trace of seen) expect(left.includes(trace), `“${trace}” at ${id}`).toBe(false)
        expect(recordOf(gone, dossier.application).map((e) => e.what)).toEqual([...recordOf(desk, dossier.application).map((e) => e.what), 'withdrawn'])
        times++
      }
    }
    // Everybody without an answer, at every moment: five people, then six times eleven, eight times ten, and Élise twice.
    expect(times).toBe(5 + 6 * 11 + 8 * 10 + 2)
  })
})

describe('a letter', () => {
  const kinds = (id: StageId): Partial<Record<Who, string>> => Object.fromEntries(PRESENT.filter((who) => life.at(id).desk.applications.some((a) => a.dossier.application === idFor(who) && a.step !== 'withdrawn')).map((who) => [who, allowed(letterTo(life.at(id).desk, idFor(who))).kind]))
  const all = (people: string, kind: string): Partial<Record<string, string>> => Object.fromEntries(people.split(' ').map((who) => [who, kind]))

  it('tells everybody where they stand, and can be posted as it is', () => {
    expect(kinds('arriving')).toEqual(all('awa hugo jonas lea', 'received'))
    expect(kinds('invited')).toEqual({ ...all('bruno carla elise jonas', 'received'), ...all('awa hugo lea dilan farid kim', 'invited') })
    expect(kinds('answered')).toEqual({ ...all('bruno carla elise jonas hugo lea dilan farid kim', 'declined'), awa: 'hired' })
    expect(kinds('reopened')).toEqual({ ...kinds('answered'), elise: 'received' })
    // She has been invited after the second look, so the invitation is the latest news.
    expect(kinds('metAgain')).toEqual({ ...kinds('answered'), elise: 'invited' })
    expect(kinds('answeredAgain')).toEqual({ ...kinds('answered'), elise: 'hired' })
    for (const { desk } of life.stages) {
      for (const { dossier } of desk.applications) {
        const letter = letterTo(desk, dossier.application)
        if (letter.ok) expect(Reply.parse(letter.value)).toEqual(letter.value)
        else expect(letter.why).toEqual(WHY.gone)
      }
    }
  })

  it('of invitation says when, where, with whom, how long and about what', () => {
    const letter = allowed(letterTo(life.at('invited').desk, idFor('awa')))
    expect(letter).toMatchObject({ kind: 'invited', on: at('02-19'), words: MEETING_PLACE, quest: null, reviewUntil: null })
    expect(letter.meeting).toMatchObject({ on: at('02-22'), minutes: 48, with: 'Maude Corminboeuf et Yvan Pasquier' })
    expect(letter.meeting?.topics.map((t) => t.fr)).toEqual([...(['cause', 'sequencing', 'briefing'] as const).map((id) => facet(id).name.fr), ...milkRound.unseen])
    // The two moments are the ones that the House sees after its last rating, unless a place has been stopped since.
    expect(letter.meeting?.moments).toHaveLength(2)
    expect(letter.meeting?.moments).toEqual(allowed(momentsOf(life.at('rated').desk, idFor('awa'), MAUDE.name)))
  })

  it('with a decision holds the words of the person who decided, signed, and until when somebody else can look again', () => {
    const { desk } = life.at('over')
    expect(letterTo(desk, idFor('carla'))).toEqual({
      ok: true,
      value: { application: idFor('carla'), house: dairy.id, job: milkRound.id, kind: 'declined', on: at('03-02'), words: `${REASONS.carla}\n\nMaude Corminboeuf, Cheffe d’exploitation`, meeting: null, quest: 'none', reviewUntil: '2027-04-01' },
    })
    expect(allowed(letterTo(desk, idFor('hugo')))).toMatchObject({ kind: 'declined', quest: 'one-of-several' })
    // Nobody asks for another look at a yes, and nobody can ask twice.
    expect(allowed(letterTo(desk, idFor('awa')))).toMatchObject({ kind: 'hired', reviewUntil: null })
    expect(allowed(letterTo(desk, idFor('elise')))).toMatchObject({ kind: 'hired', words: `${REASONS.hiredAgain}\n\nYvan Pasquier, Responsable du dépôt`, reviewUntil: null })
  })

  it('is signed in the language of the person, and leaves out the signature rather than a word', () => {
    const boss: Member = { ...MAUDE, role: { en: 'Head of the depot', fr: 'Cheffe du dépôt' } }
    const signed = (who: Who, reason = GOOD): string => allowed(letterTo(after(life.at('drawn').desk, (d) => decide(d, idFor(who), { ...declined, reason }, boss, at('02-19'))), idFor(who))).words
    expect(signed('jonas')).toBe(`${GOOD}\n\nMaude Corminboeuf, Head of the depot`)
    expect(signed('carla')).toBe(`${GOOD}\n\nMaude Corminboeuf, Cheffe du dépôt`)
    // A letter has room for 3000 characters.
    const signature = '\n\nMaude Corminboeuf, Cheffe du dépôt'
    const long = (n: number): string => `${GOOD} ${'Le plan de la semaine était clair. '.repeat(90)}`.slice(0, n - 1) + '.'
    expect(signed('carla', long(3000 - signature.length))).toBe(`${long(3000 - signature.length)}${signature}`)
    expect(signed('carla', long(3001 - signature.length))).toBe(long(3001 - signature.length))
  })
})

describe('another look', () => {
  const hugo = idFor('hugo')
  const answered = life.at('answered').desk

  it('can keep the decision: the answer goes out in the words of whoever looked, and that is the last one', () => {
    const kept = lookedAgain(answered, 'lea', { outcome: 'kept', reason: REASONS.changed })
    expect(one(kept, 'lea')).toMatchObject({ step: 'decided', decision: { by: { name: MAUDE.name } }, review: { by: YVAN.name, outcome: 'kept' } })
    expect(dueList(kept, at('03-13'), MAUDE.name).map((d) => d.text.en)).toEqual(['Send Léa Bonvin your answer by 9 April.'])
    const sent = after(kept, (d) => answer(d, idFor('lea'), YVAN.name, at('03-13')))
    expect(allowed(letterTo(sent, idFor('lea')))).toMatchObject({ kind: 'declined', on: at('03-13'), words: `${REASONS.changed}\n\nYvan Pasquier`, reviewUntil: null })
    expect(allowed(closeJob(sent, MAUDE.name, at('03-14'))).job.closedOn).toBe(at('03-14'))
  })

  it('can grant a second visit, which replaces the notes and nothing else', () => {
    const granted = lookedAgain(answered, 'hugo', { outcome: 'retake', reason: GOOD })
    expect(one(granted, 'hugo')).toMatchObject({ step: 'rated', decision: null })
    expect(allowed(letterTo(granted, hugo))).toMatchObject({ kind: 'received', on: at('03-12'), words: `${GOOD}\n\nYvan Pasquier` })
    expect(dueList(granted, at('03-13'), YVAN.name).map((d) => d.text)).toEqual([{ en: 'Hugo Perrin may play part of the quest again. Give them until 26 March.', fr: 'Hugo Perrin peut refaire une partie de la quête. Laissez-lui le temps jusqu’au 26 mars.' }])
    // Nobody waits longer than two weeks. Whoever decides then decides without a second visit.
    expect(dueList(granted, at('03-26', '23:59'), YVAN.name).map((d) => d.what)).toEqual(['retake'])
    expect(dueList(granted, at('03-27', '00:00'), YVAN.name).map((d) => d.text.en)).toEqual(['Open the cards of Hugo Perrin, then decide by 11 April.'])
    expect(refusal(openCards(granted, hugo, YVAN, at('03-27')))).toBe('it was possible')

    const { counted, ...brought } = notesBy('hugo, the second time')
    // The first file opened once more is no second visit.
    expect(refusal(receive(granted, one(granted, 'hugo').dossier, counted, at('03-13')))).toEqual(WHY.here)
    const sent = { ...dossierOf('hugo', brought, at('03-20')), why: 'Autre chose', answers: [{ question: 'q1', text: 'Autre chose' }], person: { name: 'Autre Chose', contact: 'autre@example.org' } }
    const back = after(granted, (d) => receive(d, sent, counted, at('03-20')))
    const [before, now] = [one(granted, 'hugo').dossier, one(back, 'hugo').dossier]
    expect(now).toEqual({ ...before, cards: brought.cards, moments: brought.moments, sentOn: at('03-20') })
    // Once is once, and the second decision comes from somebody else.
    expect(refusal(receive(back, { ...sent, sentOn: at('03-21') }, counted, at('03-21')))).toEqual(WHY.here)
    const open = after(back, (d) => openCards(d, hugo, YVAN, at('03-21')))
    expect(refusal(decide(open, hugo, declined, MAUDE, at('03-21')))).toEqual(WHY.somebodyElse)
    expect(one(after(open, (d) => decide(d, hugo, { ...declined, outcome: 'hired' }, YVAN, at('03-21'))), 'hugo').decision).toMatchObject({ outcome: 'hired', by: { name: YVAN.name } })
  })

  it('can take a card away, which leaves the others as they are and closes them all', () => {
    const removed = lookedAgain(answered, 'hugo', { outcome: 'card-removed', about: 'cause', reason: GOOD })
    expect(refusal(cardsOf(removed, hugo, MAUDE.name))).toEqual(WHY.cardsClosed)
    const open = after(removed, (d) => openCards(d, hugo, YVAN, at('03-13')))
    const [cause, ...others] = allowed(cardsOf(open, hugo, YVAN.name))
    expect(cause).toMatchObject({ facet: 'cause', status: 'set-aside', because: GOOD, seen: [] })
    expect(others).toEqual(allowed(cardsOf(answered, hugo, MAUDE.name)).slice(1))
  })

  it('opens a job again that was closed, until this person has an answer too', () => {
    const { desk } = life.at('over')
    const asked = after(desk, (d) => askReview(d, idFor('carla'), '', at('04-01', '23:00')))
    expect(asked.job.closedOn).not.toBeNull()
    expect(dueList(asked, at('04-02'), YVAN.name).map((d) => [d.what, d.until])).toEqual([['review', '2027-05-01']])
    const changed = after(asked, (d) => review(d, idFor('carla'), { outcome: 'changed', reason: GOOD }, YVAN, at('04-02')))
    expect(changed.job.closedOn).toBeNull()
    expect(refusal(closeJob(changed, MAUDE.name, at('04-02')))).toEqual(WHY.oneWaits)
    expect(whomToMeet(changed).invite).toEqual(ids('carla'))
    // A decision that is kept leaves the job closed, and the answer goes out all the same.
    const kept = after(asked, (d) => review(d, idFor('carla'), { outcome: 'kept', reason: GOOD }, YVAN, at('04-02')))
    expect(kept.job.closedOn).toBe(at('03-19'))
    expect(refusal(answer(kept, idFor('carla'), YVAN.name, at('04-02')))).toBe('it was possible')
  })
})

describe('whoever decides', () => {
  const now = at('02-26', '10:00')
  const { desk } = life.at('drawn')

  it('can correct a decision until it has gone out, and every version stays in the record', () => {
    const versions = [GOOD, REASONS.elise, REASONS.carla]
    const corrected = after(desk, ...versions.map((reason) => (d: Desk) => decide(d, idFor('carla'), { ...declined, reason }, MAUDE, now)))
    expect(one(corrected, 'carla').decision?.reason).toBe(REASONS.carla)
    expect(recordOf(corrected, idFor('carla')).slice(-3).map((e) => e.words)).toEqual(versions.map((reason) => `declined: ${reason}`))
  })

  it('needs forty characters to say why, not counting blanks around them', () => {
    const words = 'Le plan du matin oubliait deux des fermes'
    expect(words).toHaveLength(41)
    const say = (reason: string) => refusal(decide(desk, idFor('carla'), { ...declined, reason }, MAUDE, now))
    expect(say(words.slice(0, 40))).toBe('it was possible')
    expect(say(words.slice(0, 39))).toEqual(WHY.ownWords)
    expect(say(`  ${words.slice(0, 39)}  `)).toEqual(WHY.ownWords)
  })

  it('may use the same words again once three others have had words of their own', () => {
    const say = (who: Who, reason: string) => (d: Desk) => decide(d, idFor(who), { ...declined, reason }, MAUDE, now)
    const two = after(desk, say('carla', GOOD), say('elise', REASONS.elise), say('jonas', REASONS.jonas))
    expect(refusal(say('bruno', GOOD)(two))).toEqual(WHY.sameWords)
    expect(refusal(say('kim', GOOD)(after(two, say('bruno', REASONS.bruno))))).toBe('it was possible')
  })

  it('is told to take time after less than half a minute, and is not stopped', () => {
    const { desk: decided } = life.at('decided')
    expect(lastLine(decided, 'decided', 'kim').on).toBe(at('02-26', '16:30'))
    expect(hasty(decided, 'maude corminboeuf', '2027-02-26T16:30:29.999Z')).toEqual(NOTE.hasty)
    expect(hasty(decided, MAUDE.name, '2027-02-26T16:30:30.000Z')).toBeNull()
    expect(hasty(decided, YVAN.name, '2027-02-26T16:30:01.000Z')).toBeNull()
  })

  it('waits a day for somebody who has begun to rate the same interview, and no longer', () => {
    const begun = after(life.at('rated').desk, (d) => rate(d, idFor('lea'), { question: 'cause.past', value: 4 }, YVAN.name, at('02-25')))
    expect(refusal(openCards(begun, idFor('lea'), MAUDE, at('02-26', '08:59')))).toEqual(trBoth(WHY.othersRating, { name: YVAN.name }))
    expect(refusal(openCards(begun, idFor('lea'), MAUDE, at('02-26')))).toBe('it was possible')
    const done = rateWhole(begun, 'lea', YVAN, at('02-25', '09:10'))
    expect(refusal(openCards(done, idFor('lea'), MAUDE, at('02-25', '09:11')))).toBe('it was possible')
  })
})

describe('the record', () => {
  it('reads as sentences in both languages', () => {
    const { desk } = life.at('over')
    const herald = built('herald')?.name ?? { en: 'herald', fr: 'herald' }
    const { name } = facet('sequencing')
    const number = choiceOf(desk)?.number
    const expected: Array<[DeskEntry, string, string]> = [
      [lastLine(desk, 'published'), 'Maude Corminboeuf put the job online.', 'Maude Corminboeuf a mis le poste en ligne.'],
      [lastLine(desk, 'received', 'awa'), 'An application arrived.', 'Une candidature est arrivée.'],
      [recordOf(desk, idFor('awa'))[1] ?? lastLine(desk, 'published'), 'Maude Corminboeuf rated the answer to question 1.', 'Maude Corminboeuf a noté la réponse à la question 1.'],
      [lastLine(desk, 'called', 'awa'), 'Maude Corminboeuf chose a short call for Awa Diallo, as for everybody whose answers met the job.', 'Maude Corminboeuf a choisi un court appel pour Awa Diallo, comme pour toutes les personnes dont les réponses convenaient au poste.'],
      [lastLine(desk, 'answer-rated', 'awa'), 'Maude Corminboeuf rated question 2 of the call.', 'Maude Corminboeuf a noté la question 2 de l’appel.'],
      [lastLine(desk, 'drawn'), `Maude Corminboeuf drew lots among 7 people. Interviews: 6. The draw has the number ${number}.`, `Maude Corminboeuf a tiré au sort parmi 7 personnes. Entretiens : 6. Le tirage porte le numéro ${number}.`],
      [lastLine(desk, 'drawn', 'kim'), 'The draw put Kim Tran in place 7 of the line.', 'Le tirage a mis Kim Tran à la place 7 de la file.'],
      // Ines has taken her application back. Her place in the line stays, her name does not.
      [lastLine(desk, 'drawn', 'ines'), 'The draw put one person in place 2 of the line.', 'Le tirage a mis une personne à la place 2 de la file.'],
      [lastLine(desk, 'withdrawn', 'ines'), 'Somebody took an application back.', 'Quelqu’un a retiré sa candidature.'],
      [lastLine(desk, 'criteria-locked'), 'Maude Corminboeuf locked the interview questions. Number of questions: 9.', 'Maude Corminboeuf a verrouillé les questions de l’entretien. Nombre de questions : 9.'],
      [lastLine(desk, 'invited', 'awa'), `Maude Corminboeuf invited Awa Diallo to an interview on ${moment(at('02-22'), 'en')}.`, `Maude Corminboeuf a invité Awa Diallo à un entretien le ${moment(at('02-22'), 'fr')}.`],
      [lastLine(desk, 'rated', 'awa'), 'Yvan Pasquier rated question 9 of the interview.', 'Yvan Pasquier a noté la question 9 de l’entretien.'],
      [lastLine(desk, 'cards-opened', 'awa'), 'Maude Corminboeuf opened the cards of Awa Diallo.', 'Maude Corminboeuf a ouvert les cartes qui concernent Awa Diallo.'],
      [lastLine(desk, 'cards-closed', 'hugo'), 'The cards of Hugo Perrin were closed again.', 'Les cartes qui concernent Hugo Perrin ont été refermées.'],
      [lastLine(desk, 'card-set-aside', 'awa'), `Maude Corminboeuf set the card “${name.en}” of Awa Diallo aside: La personne nous a dit qu’un marteau-piqueur passait sous la fenêtre.`, `Pour Awa Diallo, Maude Corminboeuf a mis de côté la carte « ${name.fr} » : La personne nous a dit qu’un marteau-piqueur passait sous la fenêtre.`],
      [lastLine(desk, 'place-stopped'), `Yvan Pasquier stopped using “${herald.en}” for everybody: Le son manquait dans ce lieu sur certains téléphones.`, `Yvan Pasquier a cessé d’utiliser « ${herald.fr} » pour tout le monde : Le son manquait dans ce lieu sur certains téléphones.`],
      [lastLine(desk, 'decided', 'awa'), `Maude Corminboeuf decided to hire Awa Diallo: ${REASONS.round[0]}`, `Maude Corminboeuf a décidé d’engager Awa Diallo : ${REASONS.round[0]}`],
      [lastLine(desk, 'decided', 'jonas'), `Maude Corminboeuf decided not to hire Jonas Keller: ${REASONS.jonas}`, `Maude Corminboeuf a décidé de ne pas engager Jonas Keller : ${REASONS.jonas}`],
      [lastLine(desk, 'answered', 'elise'), 'Yvan Pasquier sent Élise Rochat the answer.', 'Yvan Pasquier a envoyé la réponse à Élise Rochat.'],
      [lastLine(desk, 'review-asked', 'elise'), 'Another look was asked for by Élise Rochat: “La question ne disait pas que les fermes attendaient sans le savoir.”', 'Un nouveau regard a été demandé par Élise Rochat : « La question ne disait pas que les fermes attendaient sans le savoir. »'],
      [lastLine(desk, 'reviewed', 'elise'), `Yvan Pasquier looked at Élise Rochat again and took the decision back: ${REASONS.changed}`, `Yvan Pasquier a revu la décision pour Élise Rochat et l’a retirée : ${REASONS.changed}`],
      [lastLine(desk, 'closed'), 'Maude Corminboeuf closed the job.', 'Maude Corminboeuf a clos le poste.'],
    ]
    for (const [line, en, fr] of expected) expect(logLine(desk, line)).toEqual({ en, fr })
    expect(new Set(expected.map(([line]) => line.what)).size).toBe(new Set(desk.log.map((e) => e.what)).size)
  })

  it('tells what a rating of a call was before once it is settled who is met', () => {
    const { desk } = life.at('called')
    const before = one(desk, 'awa').answerRatings.find((r) => r.question === 'call.q1' && r.by === MAUDE.name)?.value ?? null
    const value = before === 3 ? 4 : 3
    const changed = after(desk, (d) => rateAnswer(d, idFor('awa'), { question: 'call.q1', value }, MAUDE.name, at('02-17')))
    expect(logLine(changed, lastLine(changed, 'answer-rated', 'awa'))).toEqual({ en: 'Maude Corminboeuf changed the rating of question 1 of the call.', fr: 'Maude Corminboeuf a changé la note de la question 1 de l’appel.' })
    const settled = after(changed, (d) => drawLots(d, 6, createRng('a hat'), MAUDE.name, at('02-18')))
    expect(logLine(settled, lastLine(settled, 'answer-rated', 'awa'))).toEqual({ en: `Maude Corminboeuf changed the rating of question 1 of the call, from ${before} to ${value}.`, fr: `Maude Corminboeuf a changé la note de la question 1 de l’appel, de ${before} à ${value}.` })
  })

  it('names nobody before the names may be seen, and nobody who has taken the application back', () => {
    for (const { desk } of life.stages) {
      for (const line of desk.log) {
        const { en, fr } = logLine(desk, line)
        for (const who of EVERYBODY) {
          const named = en.includes(nameFor(who)) || fr.includes(nameFor(who))
          if (named) expect([line.application, personOf(desk, idFor(who))?.name]).toEqual([idFor(who), nameFor(who)])
        }
      }
    }
  })
})

describe('every sentence of the desk', () => {
  it('is typed with care in both languages, and keeps to the words we have promised', () => {
    const said = textsIn({ WHY, NOTE, LOG: life.stages.flatMap(({ desk }) => desk.log.map((line) => logLine(desk, line))) })
    expect(said.length).toBeGreaterThan(1000)
    expect(said.flatMap(({ at: where, text }) => [...faults(text), ...otherNumbers(text)].map((fault) => `${where}: ${fault}`))).toEqual([])
  })

  it('is also right where there is only one of everything', () => {
    const [need] = milkRound.needs
    const [question] = milkRound.questions
    const [unseen] = milkRound.unseen
    if (!need || !question || !unseen) throw new Error('the dairy needs one of each')
    const job: Job = { ...milkRound, needs: [need], questions: [question], unseen: [unseen], quest: { ...milkRound.quest, stops: milkRound.quest.stops.slice(0, 1), minutes: 14 }, pledge: { ...milkRound.pledge, interviews: 1 } }
    const heard: Text[] = []
    const hear = (desk: Desk, now: string): Desk => {
      heard.push(...dueList(desk, now, MAUDE.name).map((d) => d.text), ...desk.log.map((line) => logLine(desk, line)))
      return desk
    }
    const no = (result: Result<unknown>): void => {
      expect(result.ok).toBe(false)
      if (!result.ok) heard.push(result.why)
    }
    const apply = (who: Who) => (d: Desk) => {
      const { counted, ...notes } = notesBy(who)
      return receive(d, dossierOf(who, notes, at('02-10')), counted, at('02-10'))
    }
    const read = (who: Who) => (d: Desk) => rateAnswer(d, idFor(who), { question: question.id, value: 4 }, MAUDE.name, at('02-16'))
    const opened = hear(allowed(openDesk(dairy, job, 7, MAUDE.name, job.publishedOn)), at('02-01'))
    hear(opened, at('02-15'))
    const three = hear(after(hear(after(opened, apply('awa')), at('02-10')), apply('bruno'), apply('carla')), at('02-16'))
    const almost = hear(after(three, read('awa'), read('bruno')), at('02-16'))
    const all = hear(after(almost, read('carla')), at('02-16'))
    no(drawLots(all, 0, createRng('a hat'), MAUDE.name, at('02-16')))
    const drawn = hear(after(all, (d) => drawLots(d, 1, createRng('a hat'), MAUDE.name, at('02-16'))), at('02-17'))
    const [first = '', ...others] = choiceOf(drawn)?.line ?? []
    const [past] = drawn.guide.questions
    if (!past) throw new Error('the draft is empty')
    no(lockGuide(after(drawn, (d) => writeGuide(d, [past])), MAUDE.name, at('02-17')))
    const guide = drawn.guide.questions.filter((q) => q.kind !== 'situation')
    const locked = after(drawn, (d) => writeGuide(d, guide), (d) => lockGuide(d, MAUDE.name, at('02-17')))
    const met = hear(after(locked, (d) => invite(d, first, MEETING, MAUDE.name, at('02-18'))), at('02-19'))
    const begun = hear(after(met, (d) => rate(d, first, { question: 'cause.past', value: 4 }, MAUDE.name, at('02-24', '15:00'))), at('02-24', '15:01'))
    no(openCards(begun, first, MAUDE, at('02-24', '15:02')))
    const rated = hear(rateWhole(begun, whoIs(first), MAUDE, at('02-24', '15:03')), at('02-25'))
    const answered = others.reduce((d, id, i) => after(d, (e) => decide(e, id, { ...declined, reason: REASONS.round[i] ?? GOOD }, MAUDE, at('02-25')), (e) => answer(e, id, MAUDE.name, at('02-25'))), rated)
    no(closeJob(answered, MAUDE.name, at('02-25')))
    hear(after(answered, (d) => withdraw(d, first, at('02-26'))), at('02-26'))
    hear(opened, at('02-20'))

    expect(heard.length).toBeGreaterThan(80)
    expect(heard.filter(({ en, fr }) => [en, fr].some((sentence) => /\b1 \p{L}+s\b/u.test(sentence)))).toEqual([])
    expect(heard.flatMap(faults)).toEqual([])
    expect(heard.map((t) => t.en)).toEqual(expect.arrayContaining(['One person has applied so far. All answers are read together from 15 February.', 'Read one answer, without the name. You promised to answer by 5 March.', 'Say whom you meet. 3 people are suitable, and there is room for 1.', 'Interviews you promised: 1. You can hold more, not fewer.', 'One person is still waiting for an answer.', 'There are no applications. You can close the job.']))
  })
})
