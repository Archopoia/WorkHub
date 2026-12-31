import { said } from '@/core/schema'
import { EXAMPLE_DESK, EXAMPLE_LIVE } from '@/data/examples'
import { APPLICANTS, PLAYERS, type ExampleApplicant, type Reader } from '@/data/examples/applicants'
import { lift } from '@/data/examples/cables'
import { CALLS, DECISIONS, INTERVIEWS, RETOS_ROLE, SECOND_LOOK, SITUATIONS, WHERE, type Asked, type Heard } from '@/data/examples/liftDesk'
import { answer, askReview, call, decide, follow, invite, lockGuide, meetAll, openDesk, rate, rateAnswer, readingOrder, receive, withdraw, writeGuide } from '@/hiring/desk'
import type { Result } from '@/hiring/desk-state'
import { composeProgress, recount } from '@/hiring/dossier'
import type { Desk, GuideQuestion, Job, Member, Progress } from '@/hiring/model'
import type { Lang } from '@/i18n/text'
import type { PlaceCard } from '@/quests/catalogue'
import { applyAs, playAs } from './examplePlay'
import { asUnseen, exampleOffers } from './examples'
import type { Household } from './houseShape'

/**
 * A desk in the middle of its work, for somebody who wants to see how people are hired here before
 * writing a job of their own.
 *
 * Nobody wrote down how it looks. Nine invented people have played the quest, and two people of the
 * House have done one thing after the other with the same functions a real desk uses. So whatever
 * holds at a real desk holds here: who can be opened, what is late, what comes next. When the rules
 * change, this desk changes with them, or its test says which step is no longer allowed.
 */

type Who = keyof typeof APPLICANTS

const SOLANGE: Reader = 'Solange Loquet'
const RETO: Reader = 'Reto Boulon'
/** Any number. It makes the order in which each of the two reads. */
const SEED = 41

/** When somebody pressed the button, and when the House got it. Three files lay among the advertisements for weeks. They were sent in time, so nobody loses by that. */
const ARRIVALS: Record<Who, { sent: Moment; found?: Moment }> = {
  loic: { sent: [-47, '18:52'] },
  bastien: { sent: [-41, '20:14'] },
  ilaria: { sent: [-36, '06:33'] },
  aurelie: { sent: [-33, '12:07'] },
  arben: { sent: [-27, '19:41'] },
  joao: { sent: [-18, '16:26'] },
  kilian: { sent: [-22, '10:09'], found: [-4, '10:12'] },
  mireille: { sent: [-19, '21:03'], found: [-4, '15:38'] },
  tsering: { sent: [-17, '17:55'], found: [-3, '16:47'] },
}

const EVENTS = {
  published: [-56, '08:00'],
  tookBack: [-15, '09:20'],
  solangeReads: [-14, '08:05'],
  retoReads: [-13, '14:10'],
  calls: [-12, '08:30'],
  chosen: [-12, '15:10'],
  guide: [-11, '08:40'],
  loic: [-11, '09:30'],
  invited: [-11, '13:15'],
  bastien: [-4, '08:45'],
  kilianRead: [-4, '10:30'],
  kilianInvited: [-4, '12:50'],
  mireilleRead: [-3, '08:15'],
  loicAsks: [-2, '18:05'],
} as const satisfies Record<string, Moment>

const MEETINGS: ReadonlyArray<readonly [keyof typeof INTERVIEWS, Moment]> = [
  ['bastien', [-7, '12:30']],
  ['arben', [-6, '08:00']],
  ['ilaria', [-5, '13:00']],
]
/** Next Tuesday, whatever day of the week it is today. */
const KILIAN: Moment = [8, '09:00']

/** Days from the Monday of this week, and the time in Greenwich. */
type Moment = readonly [day: number, time: `${number}:${number}`]

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

/** The example desk as it lies there today, in one language. Without a place for any skill of its job there is none, and the House comes with an empty table. */
export async function exampleHousehold(now: string, lang: Lang, places: readonly PlaceCard[]): Promise<Household> {
  const offer = exampleOffers(places, now).find((o) => o.job.id === lift.id)
  if (!offer) return { house: null, members: [], desks: [] }
  const { house } = offer

  // The first Monday of 1970 was the fifth of January.
  const monday = 4 + 7 * Math.floor((Math.floor(Date.parse(now) / DAY) - 4) / 7)
  const at = ([day, time]: Moment, minutes = 0): string => new Date(Date.parse(`1970-01-01T${time}:00.000Z`) + (monday + day) * DAY + minutes * MINUTE).toISOString()
  const dayAt = (day: number): string => at([day, '12:00']).slice(0, 10)

  const job: Job = {
    ...offer.job,
    id: EXAMPLE_DESK,
    publishedOn: at(EVENTS.published),
    pledge: { ...offer.job.pledge, closesOn: dayAt(-17), readingOn: dayAt(-14), answersBy: dayAt(11) },
    start: dayAt(56),
  }
  const trainedOn = at([-60, '09:00'])
  const solange: Member = { name: SOLANGE, role: lift.decider.role, trainedOn }
  const reto: Member = { name: RETO, role: RETOS_ROLE, trainedOn }

  let desk = allowed(openDesk(house, job, SEED, SOLANGE, at(EVENTS.published)))
  const go = (step: (desk: Desk) => Result<Desk>): void => {
    desk = allowed(step(desk))
  }
  const arrive = async (who: Who): Promise<void> => {
    const { sent, found } = ARRIVALS[who]
    const dossier = await applyAs(APPLICANTS[who], { house, job }, at(sent), lang, places)
    const counted = await recount(dossier)
    go((d) => receive(d, dossier, counted, at(found ?? sent, found ? 0 : 1)))
  }
  const note = ([, words]: Heard): string => words?.[lang] ?? ''

  /** Reads whatever this person has not read yet: everybody's first answer, then everybody's second, in an order of their own. */
  const read = (by: Reader, from: Moment): void => {
    let minutes = 0
    for (const { id: question } of job.questions) {
      for (const application of readingOrder(desk, by, question)) {
        const person: ExampleApplicant | undefined = Object.values(APPLICANTS).find((a) => a.id === application)
        const heard = person?.read.find((r) => r.by === by)?.[question === 'stops' ? 'stops' : 'tooLong']
        const rated = desk.applications.some((a) => a.dossier.application === application && a.answerRatings.some((r) => r.by === by && r.question === question))
        if (!heard || rated) continue
        go((d) => rateAnswer(d, application, { question, value: heard[0], note: note(heard) }, by, at(from, minutes)))
        minutes += 4
      }
    }
  }

  for (const who of ['loic', 'bastien', 'ilaria', 'aurelie', 'arben', 'joao'] as const) await arrive(who)
  go((d) => withdraw(d, APPLICANTS.aurelie.id, at(EVENTS.tookBack)))
  read(SOLANGE, EVENTS.solangeReads)
  read(RETO, EVENTS.retoReads)

  // Four people for three interviews: one call to each of them, before anybody is chosen.
  go((d) => call(d, SOLANGE, at(EVENTS.calls)))
  for (const [i, who] of (['joao', 'ilaria', 'arben', 'bastien'] as const).entries()) {
    const { stops, tooLong } = CALLS[who]
    go((d) => rateAnswer(d, APPLICANTS[who].id, { question: 'call.stops', value: stops[0], note: note(stops) }, SOLANGE, at(EVENTS.calls, 25 * i + 5)))
    go((d) => rateAnswer(d, APPLICANTS[who].id, { question: 'call.too-long', value: tooLong[0], note: note(tooLong) }, SOLANGE, at(EVENTS.calls, 25 * i + 10)))
  }
  go((d) => meetAll(d, SOLANGE, at(EVENTS.chosen)))

  go((d) => writeGuide(d, d.guide.questions.map((q) => (q.kind === 'situation' && q.about !== 'unseen' ? { ...q, ask: SITUATIONS[q.about] ?? q.ask } : q))))
  go((d) => lockGuide(d, SOLANGE, at(EVENTS.guide)))
  go((d) => decide(d, APPLICANTS.loic.id, { outcome: 'declined', reason: DECISIONS.loic[lang], quest: 'none' }, solange, at(EVENTS.loic)))
  go((d) => answer(d, APPLICANTS.loic.id, SOLANGE, at(EVENTS.loic, 12)))
  const meeting = (on: Moment) => ({ on: at(on), with: lang === 'fr' ? `${SOLANGE} et ${RETO}` : `${SOLANGE} and ${RETO}`, words: WHERE[lang] })
  for (const [i, [who, on]] of MEETINGS.entries()) go((d) => invite(d, APPLICANTS[who].id, meeting(on), SOLANGE, at(EVENTS.invited, 3 * i)))

  for (const [who, on] of MEETINGS) {
    for (const [i, question] of desk.guide.questions.entries()) {
      const asked = askedAs(question, job)
      for (const [n, by] of [SOLANGE, RETO].entries()) {
        const heard = asked && INTERVIEWS[who][asked][by]
        go((d) => rate(d, APPLICANTS[who].id, { question: question.id, value: heard?.[0] ?? null, note: heard ? note(heard) : '' }, by, at(on, 5 * (i + 1) + n)))
      }
    }
  }
  go((d) => decide(d, APPLICANTS.bastien.id, { outcome: 'declined', reason: DECISIONS.bastien[lang], quest: 'none' }, solange, at(EVENTS.bastien)))

  // From here on people come in who were found late. Every one of them is read, and whoever suits the job is met too.
  await arrive('kilian')
  read(RETO, EVENTS.kilianRead)
  go((d) => invite(d, APPLICANTS.kilian.id, meeting(KILIAN), RETO, at(EVENTS.kilianInvited)))
  await arrive('mireille')
  read(SOLANGE, EVENTS.mireilleRead)
  await arrive('tsering')
  go((d) => askReview(d, APPLICANTS.loic.id, SECOND_LOOK[lang], at(EVENTS.loicAsks)))

  return { house, members: [solange, reto], desks: [desk] }
}

/** The desk of the same job in the desert, and for each invented player how they stand after no place, after one, and so on to the last. */
export async function exampleRoad(now: string, lang: Lang, places: readonly PlaceCard[]): Promise<{ desk: Desk; roads: Progress[][] } | null> {
  const offer = exampleOffers(places, now).find((o) => o.job.id === EXAMPLE_LIVE)
  if (!offer) return null
  const roads = await Promise.all(
    PLAYERS.map(async (who) => {
      const { candidacy, visits } = await playAs(who, offer, now, lang, places)
      return Array.from({ length: candidacy.visits.length + 1 }, (_, n) => composeProgress({ ...candidacy, visits: candidacy.visits.map((v, i) => (i < n ? v : null)) }, visits)).filter((p) => p !== null)
    }),
  )
  // One has just begun, one has a place behind them, one has two.
  const desk = roads.reduce((d, road, i) => {
    const progress = road[Math.min(i, road.length - 1)]
    return progress ? allowed(follow(d, progress, now)) : d
  }, allowed(openDesk(offer.house, offer.job, SEED, SOLANGE, offer.job.publishedOn)))
  return { desk, roads }
}

/**
 * Which notes belong to a question of the guide. A skill that no place looks at yet is asked about
 * like something a quest cannot show, so the same question has one name today and another tomorrow.
 */
function askedAs({ id, about }: GuideQuestion, job: Job): Asked | null {
  const told = about === 'unseen' ? said(job.unseen[Number(id.split('.')[1]) - 1] ?? '', 'en') : ''
  const need = lift.needs.find((n) => asUnseen(n.task).en === told)?.facet
  const other = lift.unseen.findIndex((u) => u.en === told)
  const name = need ? `${need}.past` : other >= 0 ? `unseen.${other + 1}` : id
  return ASKED.find((a) => a === name) ?? null
}

const ASKED: readonly Asked[] = ['cause.past', 'cause.situation', 'sharing.past', 'sharing.situation', 'reliability.past', 'reliability.situation', 'unseen.1', 'unseen.2', 'unseen.3']

/** A step that the desk refuses here is a mistake in this story, and nothing anybody could do about it while looking around. */
function allowed(result: Result<Desk>): Desk {
  if (!result.ok) throw new Error(`the example desk may not do this any more: ${result.why.en}`)
  return result.value
}
