import { beforeAll, describe, expect, it } from 'vitest'
import { EXAMPLE_DESK, EXAMPLE_HOUSES, EXAMPLE_LIVE, EXAMPLE_NOTICES } from '@/data/examples'
import { APPLICANTS } from '@/data/examples/applicants'
import { CALLS, DECISIONS, INTERVIEWS, RETOS_ROLE, SECOND_LOOK, SITUATIONS, WHERE } from '@/data/examples/liftDesk'
import { answer, cardsOf, closeJob, decide, dueList, invite, letterTo, rate, rateAnswer, review, whomToMeet, type Result } from '@/hiring/desk'
import { checkJob, checkReason, checkWords } from '@/hiring/guards'
import { Desk, House, Job, Member, STEP_IDS, WORK_FACT_IDS } from '@/hiring/model'
import { langStore, type Lang, type Text } from '@/i18n/text'
import { closed } from '@/journey/ledger'
import { assemble, bearing } from '@/quests/assemble'
import { drawAtlas } from '@/quests/atlas'
import { catalogue, type PlaceCard } from '@/quests/catalogue'
import { facet } from '@/science/taxonomy'
import { exampleHousehold } from '@/store/exampleDesk'
import { exampleOffers } from '@/store/examples'
import { deskStoreFor, exampleStore } from '@/store/exampleStore'
import { houseStore } from '@/store/house'
import type { Household } from '@/store/houseShape'
import { PLACES } from './fixtures/places'

const NOW = '2027-01-12T09:30:00.000Z'
const planned: readonly PlaceCard[] = PLACES
const offers = exampleOffers(planned, NOW)
const jobs = EXAMPLE_HOUSES.flatMap((h) => h.jobs)

/** Every pair of sentences somewhere in a value, with the way to it. */
function texts(value: unknown, at = ''): Array<{ at: string; text: Text }> {
  if (typeof value !== 'object' || value === null) return []
  const { en, fr } = value as Partial<Text>
  if (typeof en === 'string' && typeof fr === 'string') return [{ at, text: { en, fr } }]
  return Object.entries(value).flatMap(([key, v]) => texts(v, `${at}/${key}`))
}
const WRITTEN = texts({ houses: EXAMPLE_HOUSES, notices: EXAMPLE_NOTICES, applicants: APPLICANTS, desk: { CALLS, DECISIONS, INTERVIEWS, RETOS_ROLE, SECOND_LOOK, SITUATIONS, WHERE } })

describe('the example Houses', () => {
  it('are ten with fourteen open jobs, in two countries, small and large', () => {
    expect(EXAMPLE_HOUSES).toHaveLength(10)
    expect(jobs).toHaveLength(14)
    expect(new Set(jobs.map((j) => j.id)).size).toBe(14)
    expect(new Set(EXAMPLE_HOUSES.map((h) => h.id)).size).toBe(10)
    expect(new Set(EXAMPLE_HOUSES.map((h) => h.name)).size).toBe(10)
    for (const land of ['(CH)', '(FR)']) expect(EXAMPLE_HOUSES.filter((h) => h.place.endsWith(land)).length).toBeGreaterThanOrEqual(4)
    // Nobody can mistake one House for another in the desert.
    expect(new Set(EXAMPLE_HOUSES.map((h) => h.color)).size).toBe(10)
    expect(new Set(EXAMPLE_HOUSES.map((h) => h.front)).size).toBe(10)
    expect(new Set(jobs.map((j) => j.contract)).size).toBeGreaterThanOrEqual(4)
    expect(new Set(jobs.map((j) => j.level))).toEqual(new Set([1, 2, 3]))
  })

  it('lie in all eight directions once the land is built', () => {
    expect(offers).toHaveLength(14)
    const directions = offers.map(({ job }) => Math.round(bearing(job.needs) / 45) % 8)
    expect([...new Set(directions)].toSorted()).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
    const atlas = drawAtlas(offers.map(({ job }) => ({ id: job.id, needs: job.needs, stops: job.quest.stops })))
    expect(new Set([...atlas.quests.values()].map((q) => q.spring)).size).toBe(14)
  })

  it('say about themselves that they are examples and that nobody receives an application', () => {
    for (const { house } of offers) {
      expect(house.example).toBe(true)
      expect(house.key).toBeNull()
      const about = house.about as Text
      expect(about.en).toContain('example: nobody receives your application')
      expect(about.fr).toContain('exemple : personne ne reçoit votre candidature')
      expect(house.contact.email).toMatch(/\.example$/)
    }
    for (const notice of [EXAMPLE_NOTICES.begin, EXAMPLE_NOTICES.send]) {
      expect(notice.en).toContain('Nobody receives your application')
      expect(notice.fr).toContain('Personne ne reçoit votre candidature')
    }
  })

  it('tell everything somebody is owed before they apply', () => {
    for (const job of jobs) {
      expect(Object.keys(job.work).toSorted(), job.id).toEqual([...WORK_FACT_IDS].toSorted())
      expect(job.ordinaryDay, job.id).toHaveLength(3)
      expect(job.unseen.length, job.id).toBeGreaterThanOrEqual(1)
      expect(job.dayOne.length, job.id).toBeGreaterThanOrEqual(1)
      expect(job.questions.length, job.id).toBeGreaterThanOrEqual(1)
      expect(job.needs.filter((n) => n.main), job.id).toHaveLength(1)
      // A skill that few jobs consist of needs a reason before a House may ask for it.
      for (const need of job.needs) if (facet(need.facet).offer === 'conditional') expect(need.reason, `${job.id} ${need.facet}`).toBeTruthy()
    }
  })
})

describe('their quests', () => {
  it('fit the models of House and job', () => {
    for (const { house, job } of offers) {
      expect(House.parse(house)).toEqual(house)
      expect(Job.parse(job)).toEqual(job)
      expect(job.house).toBe(house.id)
    }
  })

  it('are what the assembler makes of their needs, and look at every skill they list', () => {
    for (const { job } of offers) {
      const again = assemble(job.needs, job.level, { places: planned.filter((p) => job.quest.stops.some((s) => s.station === p.station)), minutes: 120 })
      expect(again.left, job.id).toEqual([])
      const lookedAt = new Set(job.quest.stops.flatMap((s) => s.about))
      expect(lookedAt, job.id).toEqual(new Set(job.needs.map((n) => n.facet)))
      expect(new Set(job.needs.map((n) => n.facet)).size, job.id).toBe(job.needs.length)
    }
    // From a first job of half an hour to a department with a night on the way.
    expect(offers.some(({ job }) => job.quest.nightAfter === 0)).toBe(true)
    expect(offers.some(({ job }) => job.quest.nightAfter > 0)).toBe(true)
  })

  it('come out the same every time, on every day of the same four weeks', () => {
    expect(exampleOffers(planned, NOW)).toEqual(offers)
    expect(exampleOffers([...planned].reverse(), NOW)).toEqual(offers)
    expect(exampleOffers(planned, '2027-01-12T23:59:59.000Z')).toEqual(offers)
  })

  it('grow with the land: a new place never takes a job away', () => {
    let before = new Set<string>()
    let edition = 0
    for (let n = 0; n <= planned.length; n++) {
      const some = exampleOffers(planned.slice(0, n), NOW)
      const now = new Set(some.map(({ job }) => job.id))
      for (const id of before) expect(now, `${n} places`).toContain(id)
      for (const { job } of some) {
        Job.parse(job)
        // Whoever has started with fewer places is never compared with somebody who had more.
        expect(job.edition).toBeGreaterThan(edition)
        // What no place looks at yet is told as something for the interview, and nothing is dropped.
        const written = jobs.find((j) => j.id === job.id)
        expect(job.needs.length + job.unseen.length).toBe((written?.needs.length ?? 0) + (written?.unseen.length ?? 0))
        for (const { text } of texts(job.unseen)) for (const words of [text.en, text.fr]) expect(words).not.toMatch(/\.$/)
      }
      before = now
      edition = some[0]?.job.edition ?? edition
    }
    expect(before.size).toBe(14)
  })

  it('can be made of the places that are finished today, and only of those', () => {
    const today = catalogue()
    const open = exampleOffers(today, NOW)
    expect(open.length).toBeGreaterThan(0)
    for (const { job } of open) for (const stop of job.quest.stops) expect(today.map((p) => p.station)).toContain(stop.station)
  })
})

describe('their days', () => {
  it('always lie ahead, on working days and in the right order', () => {
    const seen = new Set<string>()
    // Steps of five days meet every day of the four weeks, and every month of a year.
    for (let d = 0; d < 400; d += 5) {
      const now = new Date(Date.UTC(2026, 11, 1, 12) + d * 86_400_000).toISOString()
      // The calendar knows nothing of places, so most of the time the few jobs of one place are enough.
      for (const { job } of exampleOffers(d % 100 === 0 ? planned : planned.slice(0, 1), now)) {
        const { closesOn, readingOn, answersBy } = job.pledge
        expect(closed(job, now), `${job.id} on ${now}`).toBeNull()
        expect((Date.parse(closesOn) - Date.parse(now)) / 86_400_000).toBeGreaterThan(14)
        expect(job.publishedOn < now).toBe(true)
        expect(new Date(closesOn).getUTCDay()).toBe(5)
        expect(new Date(readingOn).getUTCDay()).toBe(1)
        expect(new Date(answersBy).getUTCDay()).toBe(5)
        if (job.start) expect(job.start > answersBy).toBe(true)
        seen.add(closesOn)
      }
    }
    expect(seen.size).toBeGreaterThan(10)
  })
})

describe('the example desk', () => {
  const lay = (lang: Lang, now = NOW, places: readonly PlaceCard[] = catalogue()): Promise<Household> => exampleHousehold(now, lang, places)
  const only = ({ desks }: Pick<Household, 'desks'>): Desk => {
    const [desk] = desks
    if (!desk) throw new Error('there is no example desk')
    return desk
  }
  const stepOf = (desk: Desk, who: keyof typeof APPLICANTS): string | undefined => desk.applications.find((a) => a.dossier.application === APPLICANTS[who].id)?.step

  let household: Household
  let took = 0
  beforeAll(async () => {
    // Time on the processor: on a busy machine any desk would look slow by the clock on the wall.
    const began = process.cpuUsage()
    household = await lay('fr')
    took = process.cpuUsage(began).user / 1000
  })

  it('is there in under two seconds, with nine applications at every step', () => {
    expect(took).toBeLessThan(2000)
    const { house, members } = household
    const desk = only(household)
    expect(House.parse(house)).toEqual(house)
    expect(members.map((m) => Member.parse(m).name)).toEqual(['Solange Loquet', 'Reto Boulon'])
    expect(Desk.parse(desk)).toEqual(desk)
    expect(new Set(desk.applications.map((a) => a.step))).toEqual(new Set(STEP_IDS))
    expect(new Set(desk.applications.map((a) => a.dossier.application)).size).toBe(9)
  })

  it('shows what the platform makes of nine games, and nothing that was written for show', () => {
    const { applications } = only(household)
    const cards = applications.flatMap(({ step, dossier }) => (step === 'withdrawn' ? [] : [dossier.cards]))
    // Every record was counted again when it came in, came out the same, and was forgotten.
    for (const { dossier } of applications) expect(dossier.proof).toEqual([])
    for (const card of cards.flat()) expect(card.status, card.task.toString()).not.toBe('set-aside')
    expect(new Set(cards.map((c) => JSON.stringify(c.map((one) => one.seen)))).size).toBeGreaterThan(4)
    // The cards of everybody are there to be read, except for the person who has taken the application back.
    expect(applications.filter(({ dossier }) => !cardsOf(only(household), dossier.application).ok).map((a) => a.step)).toEqual(['withdrawn'])
  })

  it('is the same on every day of a week, and has nothing late on any day of the year', async () => {
    expect(await lay('fr', '2027-01-17T23:59:00.000Z')).toEqual(household)
    for (const [i, now] of ['2026-12-31T23:30:00.000Z', '2027-02-28T05:00:00.000Z', '2027-03-28T01:30:00.000Z', '2028-02-29T12:00:00.000Z', '2027-10-31T22:59:00.000Z', '2027-08-02T00:00:30.000Z'].entries()) {
      const desk = only(await lay(i % 2 === 0 ? 'en' : 'fr', now))
      expect(desk.log.every((e) => e.on <= now), now).toBe(true)
      for (const by of ['Solange Loquet', 'Reto Boulon']) {
        const due = dueList(desk, now, by)
        expect(due.length, now).toBeGreaterThan(2)
        expect(due.filter((d) => d.late), now).toEqual([])
      }
    }
  })

  it('has every question of its interviews answered, today and when other places are finished', async () => {
    const places = catalogue().map((p) => ({ ...p, claims: { ...p.claims, sharing: p.claims.cause ?? 1, reliability: p.claims.cause ?? 1 } }))
    for (const [desk, questions] of [[only(household), 9], [only(await lay('en', NOW, places)), 9]] as const) {
      expect(desk.guide.questions).toHaveLength(questions)
      const met = desk.applications.filter((a) => a.interviewRatings.length > 0)
      expect(met).toHaveLength(3)
      for (const { interviewRatings } of met) {
        expect(interviewRatings).toHaveLength(2 * questions)
        expect(interviewRatings.filter((r) => r.value === null)).toEqual([])
      }
    }
    // Without a place for any of its skills the job is not open, and its desk is empty.
    expect(await lay('en', NOW, [])).toEqual({ house: null, members: [], desks: [] })
  })

  it('can be taken to its end: everybody gets an answer, and only then does the job close', async () => {
    const { members, desks } = await lay('en')
    const [solange, reto] = members
    if (!solange || !reto) throw new Error('two people belong to this desk')
    let desk = only({ desks })
    const go = (result: Result<Desk>): void => {
      if (!result.ok) throw new Error(result.why.en)
      desk = result.value
    }
    // The Monday of that week was the eleventh.
    const on = (day: number, time = '10:00'): string => `2027-01-${11 + day}T${time}:00.000Z`
    const { loic, bastien, ilaria, joao, tsering } = APPLICANTS
    expect(closeJob(desk, solange.name, on(1))).toMatchObject({ ok: false, why: { en: expect.stringContaining('still wait') } })

    const seenAgain = 'I have read both of your answers again, without the first decision beside them. A lift that has stopped three times would run again before anybody knows why, and that is where we part.'
    expect(review(desk, loic.id, { outcome: 'kept', reason: seenAgain }, solange, on(1)).ok).toBe(false)
    go(review(desk, loic.id, { outcome: 'kept', reason: seenAgain }, reto, on(1)))
    for (const { id } of [loic, bastien]) go(answer(desk, id, reto.name, on(1)))
    for (const { id: question } of desk.job.questions) go(rateAnswer(desk, tsering.id, { question, value: 4 }, solange.name, on(1)))
    expect(whomToMeet(desk).invite.toSorted()).toEqual([APPLICANTS.mireille.id, tsering.id].toSorted())
    for (const id of whomToMeet(desk).invite) go(invite(desk, id, { on: on(9), with: solange.name, words: WHERE.en }, solange.name, on(1)))
    for (const { dossier, step } of desk.applications) {
      if (step === 'invited') for (const { id: question } of desk.guide.questions) go(rate(desk, dossier.application, { question, value: 3 }, solange.name, on(9, '15:00')))
    }

    const words = [
      'You told us on the telephone that people may ride again before the cause is known. With us they may not.',
      'You splice cables better than anybody we met. For the winter we need somebody who has worked with hydraulics.',
      'We liked every one of your answers, and we have one place. Please write to us again before next summer.',
      'You asked for a year at sixty per cent, and this winter we cannot do without the other forty.',
      'You would have to pass the exam in electrical safety first. The next one here is in April, ask me about it then.',
    ]
    for (const { dossier } of desk.applications.filter((a) => a.decision === null && a.step !== 'withdrawn')) {
      const id = dossier.application
      const hired = id === ilaria.id
      go(decide(desk, id, { outcome: hired ? 'hired' : 'declined', reason: hired ? 'You found the fault as you would find it on a mountain, and you say no when it has to be said. Come and work with us.' : (words.pop() ?? ''), quest: 'none' }, solange, on(10)))
    }
    expect(stepOf(desk, 'joao')).toBe('decided')
    for (const { step, dossier } of desk.applications) if (step === 'decided') go(answer(desk, dossier.application, solange.name, on(10)))
    expect(letterTo(desk, ilaria.id)).toMatchObject({ ok: true, value: { kind: 'hired' } })
    expect(letterTo(desk, joao.id)).toMatchObject({ ok: true, value: { kind: 'declined' } })
    go(closeJob(desk, solange.name, on(10)))
    expect(desk.job.closedOn).toBe(on(10))
  })

  it('has a second desk on which invented people play while somebody watches', async () => {
    const live = (): Desk => {
      const desk = exampleStore.getState().desks.find((d) => d.job.id === EXAMPLE_LIVE)
      if (!desk) throw new Error('nobody is on the road')
      return desk
    }
    expect(deskStoreFor(EXAMPLE_LIVE)).toBe(exampleStore)
    await exampleStore.load()
    const behind = (): number => live().playing.flatMap((p) => p.done).filter(Boolean).length
    const before = behind()
    expect(live().playing).toHaveLength(3)
    expect(Desk.parse(live())).toEqual(live())
    await exampleStore.playOn()
    expect(behind()).toBe(before + 1)
    for (let i = 0; i < 12; i++) await exampleStore.playOn()
    // In the end everybody has something in their profile, and nobody has sent anything.
    for (const p of live().playing) expect([p.done.includes(false), p.cards.length > 0]).toEqual([false, true])
    expect(live().applications).toEqual([])
  })

  it('lies in a store like that of a real House, which forgets what was tried on it', async () => {
    expect(deskStoreFor(EXAMPLE_DESK)).toBe(exampleStore)
    expect(deskStoreFor('j-of-a-real-house')).toBe(houseStore)
    langStore.setState({ lang: 'fr' })
    // Changing something before it is there waits until it is there.
    const sent = await exampleStore.step(EXAMPLE_DESK, (d) => answer(d, APPLICANTS.bastien.id, 'Solange Loquet', new Date().toISOString()))
    expect(sent.ok).toBe(true)
    expect(exampleStore.getState().ready).toBe(true)
    expect(stepOf(only(exampleStore.getState()), 'bastien')).toBe('answered')
    const before = exampleStore.getState()
    expect(await exampleStore.step(EXAMPLE_DESK, (d) => closeJob(d, 'Solange Loquet', new Date().toISOString()))).toMatchObject({ ok: false })
    expect(exampleStore.getState()).toEqual(before)
    expect(houseStore.getState().desks).toEqual([])

    langStore.setState({ lang: 'en' })
    await exampleStore.load()
    const desk = only(exampleStore.getState())
    expect(stepOf(desk, 'bastien')).toBe('decided')
    expect(desk.applications.find((a) => a.dossier.application === APPLICANTS.bastien.id)?.decision?.reason).toBe(DECISIONS.bastien.en)
  })
})

describe('the words of the examples', () => {
  it('stand in both languages everywhere', () => {
    expect(WRITTEN.length).toBeGreaterThan(400)
    for (const { at, text } of WRITTEN) {
      expect(text.en.trim().length, at).toBeGreaterThan(0)
      expect(text.fr.trim().length, at).toBeGreaterThan(0)
      // Only the name of a town may be the same twice.
      if (!/jobs\/\d+\/place$/.test(at)) expect(text.en === text.fr && text.en.includes(' '), `${at} is the same in both languages: ${text.en}`).toBe(false)
    }
  })

  it('pass every check that a real House has to pass', () => {
    // Not even a piece of advice: people will write their own jobs with these beside them.
    for (const { house, job } of [...offers, ...exampleOffers(catalogue(), NOW)]) expect(checkJob(job, house), job.id).toEqual([])
    for (const { at, text } of WRITTEN.filter((w) => !w.at.startsWith('/houses'))) {
      for (const lang of ['en', 'fr'] as const) expect([...checkWords(text[lang], lang), ...checkReason(text[lang])], at).toEqual([])
    }
  })

  it('never use a word this platform has promised not to use', () => {
    const EN = /\b(emotion\w*|stress\w*|anxi\w*|frustrat\w*|moods?|calm\w*|composure|honest\w*|integrity|personalit\w*|potentials?|talent\w*|culture fit|fit score|match\w*|rank\w*|top candidate|intelligen\w*|IQ|resilien\w*|agil\w*|weak\w*|poor\w*|fail\w*|cheat\w*|suspicious\w*|scientifically validated|unbiased|predict\w*|native speaker|digital native|dynamic)\b/i
    const FR = /(?<!\p{L})(émotion\p{L}*|stress\p{L}*|anxi\p{L}*|frustr\p{L}*|humeurs?|calmes?|sang-froid|honnête\p{L}*|intégrité|personnalités?|potentiels?|talent\p{L}*|compatibilité culturelle|classements?|meilleur candidat|intelligen\p{L}*|QI|résilien\p{L}*|agil\p{L}*|faibles?|faiblesse\p{L}*|échecs?|échou\p{L}*|trich\p{L}*|suspect\p{L}*|scientifiquement|sans biais|prédi\p{L}*|langue maternelle|dynamiques?)(?!\p{L})/iu
    for (const { at, text } of WRITTEN) {
      expect(text.en.match(EN)?.[0] ?? null, `${at}: ${text.en}`).toBeNull()
      expect(text.fr.match(FR)?.[0] ?? null, `${at}: ${text.fr}`).toBeNull()
    }
  })

  it('are typed the way the platform types them', () => {
    for (const { at, text } of WRITTEN) {
      for (const words of [text.en, text.fr]) expect(words, at).not.toMatch(/['"!—]|\u00a0|\u202f| {2}|\.\.\./)
      // An ordinary space stands before the signs that French sets apart; the page makes it one that never breaks.
      expect(text.fr, at).not.toMatch(/[^ ][;:?»%](?!\d)|«[^ ]/)
      expect(text.en, at).not.toMatch(/ [;:?%]|[«»]/)
    }
  })
})
