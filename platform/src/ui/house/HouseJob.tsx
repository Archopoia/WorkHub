import { useState } from 'react'
import { createRng } from '@/core/rng'
import { said } from '@/core/schema'
import { EXAMPLE_LIVE, EXAMPLE_NOTICES } from '@/data/examples'
import { answersToRead, call, callQuestions, closeJob, drawLots, dueList, leftToRead, lockGuide, logLine, meetAll, personOf, rateAnswer, readingOrder, stopPlace, whomToMeet, writeGuide } from '@/hiring/desk'
import { INTERVIEW_TEXTS, slotsIn } from '@/hiring/guide'
import type { Desk, Member } from '@/hiring/model'
import { day, moment } from '@/i18n/format'
import { trBoth } from '@/i18n/text'
import { placeCard } from '@/quests/catalogue'
import type { StationId } from '@/science/evidence'
import { facet } from '@/science/taxonomy'
import { putOnline, takeOffline, type Online } from '@/store/post'
import { useLang } from '@/ui/hooks'
import { STEPS } from '@/ui/job/labels'
import { Trouble } from '@/ui/job/Trouble'
import { Button } from '@/ui/kit/Button'
import { href } from '@/ui/kit/address'
import { LongField, SelectField, TextField } from '@/ui/kit/Field'
import { Notice } from '@/ui/kit/Notice'
import { Page } from '@/ui/kit/Page'
import { Panel } from '@/ui/kit/Panel'
import { Table } from '@/ui/kit/Table'
import { Tabs } from '@/ui/kit/Tabs'
import { CopyButton } from '@/ui/kit/take'
import { useWords } from '@/ui/kit/words'
import { Marks } from './Marks'
import { Playing } from './Playing'
import { sitDown } from './me'
import { Training } from './Training'
import { useDesk, type AtDesk } from './useDesk'
import '@/ui/job/job.css'

const T = {
  gone: { en: 'This job is not in your House', fr: 'Cette offre n’est pas dans votre Maison' },
  goneSays: { en: 'It is not kept on this device.', fr: 'Elle n’est pas gardée sur cet appareil.' },
  back: { en: 'Back to your House', fr: 'Revenir à votre Maison' },
  who: { en: 'Who is reading?', fr: 'Qui lit ?' },
  whoHelp: { en: 'Everybody rates alone, and sees the ratings of others afterwards.', fr: 'Chacun note seul, et voit ensuite les notes des autres.' },
  desk: { en: 'The desk of this job', fr: 'Le bureau de ce poste' },
  next: { en: 'What comes next', fr: 'La suite' },
  nothing: { en: 'Nothing is waiting for you here.', fr: 'Rien ne vous attend ici.' },
  tabs: { read: { en: 'Read', fr: 'Lire' }, people: { en: 'People', fr: 'Personnes' }, guide: { en: 'The interview', fr: 'L’entretien' }, cards: { en: 'Reading the cards', fr: 'Lire les cartes' }, job: { en: 'The job', fr: 'Le poste' }, record: { en: 'The record', fr: 'Le registre' } },
  open: { en: 'Open', fr: 'Ouvrir' },
  readSays: { en: 'The answers come without names and in an order of your own. Whoever applied is not ranked, here or anywhere.', fr: 'Les réponses arrivent sans nom et dans un ordre propre à chacun. Personne n’est classé, ni ici ni ailleurs.' },
  readAll: { en: 'You have read everybody.', fr: 'Vous avez lu tout le monde.' },
  answer: { en: 'Answer {n}', fr: 'Réponse {n}' },
  rateIt: { en: 'Which description is closest?', fr: 'Quelle description est la plus proche ?' },
  choose: { en: 'Whom do you meet?', fr: 'Qui rencontrez-vous ?' },
  chooseSays: { en: '{n} people have answers that meet the job, and you promised {places} interviews.', fr: '{n} personnes ont des réponses qui conviennent au poste, et vous avez promis {places} entretiens.' },
  options: { 'meet-all': { en: 'Meet all of them', fr: 'Les rencontrer toutes' }, call: { en: 'Call them first', fr: 'Les appeler d’abord' }, draw: { en: 'Draw lots among them', fr: 'Tirer au sort' } },
  callThem: { en: 'Put everybody new on the list of calls', fr: 'Ajouter les nouvelles personnes aux appels' },
  calls: { en: 'Calls', fr: 'Appels' },
  nobody: { en: 'Nobody has sent an application yet. Whoever is playing for this job stands at the top of this page.', fr: 'Personne n’a encore envoyé de candidature. Les personnes qui jouent pour ce poste figurent en haut de cette page.' },
  step: { en: 'Where it stands', fr: 'Où cela en est' },
  meeting: { en: 'Interview', fr: 'Entretien' },
  guideSays: { en: 'Everybody is asked the same questions in the same order. Put an example from the job wherever there are square brackets, then lock the guide.', fr: 'On pose à tout le monde les mêmes questions, dans le même ordre. Mettez un exemple tiré du poste partout où il y a des crochets, puis verrouillez le guide.' },
  minutes: { en: 'About {n} minutes.', fr: 'Environ {n} minutes.' },
  question: { en: 'Question {n}', fr: 'Question {n}' },
  about: { en: 'About: {what}', fr: 'Sujet : {what}' },
  trade: { en: 'something no quest shows', fr: 'ce qu’aucune quête ne montre' },
  fill: { en: 'Still to be filled in: {slots}', fr: 'Encore à compléter : {slots}' },
  keep: { en: 'Keep these questions', fr: 'Garder ces questions' },
  lock: { en: 'Lock the guide', fr: 'Verrouiller le guide' },
  locked: { en: 'Locked on {day}. Everybody gets these questions.', fr: 'Verrouillé le {day}. Tout le monde aura ces questions.' },
  link: { en: 'Get the link again', fr: 'Obtenir le lien à nouveau' },
  copy: { en: 'Copy the link', fr: 'Copier le lien' },
  seeJob: { en: 'See it as applicants do', fr: 'La voir comme les personnes qui postulent' },
  close: { en: 'Close this job', fr: 'Clore ce poste' },
  place: { en: 'A place of the quest that did not work', fr: 'Un lieu de la quête qui n’a pas fonctionné' },
  placeSays: { en: 'If a place did not work, nobody should be read by it. Its notes disappear from all cards, with your reason.', fr: 'Si un lieu n’a pas fonctionné, personne ne doit être lu à travers lui. Ses notes disparaissent de toutes les cartes, avec votre raison.' },
  why: { en: 'What went wrong there', fr: 'Ce qui n’a pas marché' },
  stop: { en: 'Take this place out', fr: 'Retirer ce lieu' },
  record: { en: 'Everything done at this desk, with its day and its name', fr: 'Tout ce qui s’est fait à ce bureau, avec le jour et le nom' },
  day: { en: 'Day', fr: 'Jour' },
  what: { en: 'What happened', fr: 'Ce qui s’est passé' },
} as const

type Tab = keyof typeof T.tabs

/** '/house/job/:id': one job on the House's side, with everybody who applied. */
export default function HouseJob({ id }: { id: string }): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const at = useDesk(id)
  const { desk, house, me, members, ready, run } = at
  const [tab, setTab] = useState<Tab | null>(null)
  if (!desk || !house || !me) {
    if (!ready && !run.trouble) return <p role="status">{words({ en: 'One moment.', fr: 'Un instant.' })}</p>
    return (
      <Page title={T.gone} lead={T.goneSays}>
        <div>
          <Button label={T.back} to={href('/house')} />
        </div>
      </Page>
    )
  }
  const now = new Date().toISOString()
  const due = dueList(desk, now, me.name)
  const open: Tab = tab ?? (leftToRead(desk, me.name) || whomToMeet(desk).next !== 'invite' ? 'read' : 'people')
  return (
    <Page title={said(desk.job.title, lang)} lead={T.desk} picture={null}>
      {house.example && (
        <Notice>
          <p>{words(id === EXAMPLE_LIVE ? EXAMPLE_NOTICES.live : EXAMPLE_NOTICES.desk)}</p>
        </Notice>
      )}
      {members.length > 1 && <SelectField label={T.who} help={T.whoHelp} value={me.name} onChange={sitDown} choices={members.map((m) => ({ value: m.name, name: `${m.name}, ${said(m.role, lang)}` }))} />}
      <Playing job={desk.job} players={desk.playing} />
      <section className="j-part">
        <h2>{words(T.next)}</h2>
        {due.length === 0 && <p>{words(T.nothing)}</p>}
        <ul className="j-list">
          {due.slice(0, 6).map((d, i) => (
            <li key={i} className="j-row">
              <span className={d.late ? 'j-example' : undefined}>{words(d.text)}</span>
              {d.application && <Button label={T.open} to={href('/house/job/:id/:application', { id, application: d.application })} />}
              {d.what === 'guide' && <Button label={T.open} onClick={() => setTab('guide')} />}
              {(d.what === 'read' || d.what === 'choose' || (d.what === 'call' && !d.application)) && <Button label={T.open} onClick={() => setTab('read')} />}
              {d.what === 'close' && <Button label={T.close} onClick={() => setTab('job')} />}
            </li>
          ))}
        </ul>
      </section>
      <Trouble says={run.trouble} />
      <Tabs label={T.desk} tabs={(Object.keys(T.tabs) as Tab[]).map((value) => ({ value, name: T.tabs[value] }))} open={open} onOpen={setTab}>
        {open === 'read' ? <Reading at={at} desk={desk} me={me} /> : open === 'people' ? <People desk={desk} me={me} /> : open === 'guide' ? <GuideRoom at={at} desk={desk} me={me} /> : open === 'cards' ? <Training store={at.store} member={me} /> : open === 'job' ? <JobRoom at={at} desk={desk} me={me} /> : <Record desk={desk} />}
      </Tabs>
    </Page>
  )
}

interface Room {
  at: AtDesk
  desk: Desk
  me: Member
}

/** Written answers without names, then the choice of whom to meet. */
function Reading({ at, desk, me }: Room): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const now = new Date().toISOString()
  const left = leftToRead(desk, me.name)
  const question = left?.question
  const list = question ? answersToRead(desk, me.name, question.id, now) : null
  const choice = whomToMeet(desk)
  if (question && list && !list.ok)
    return (
      <Notice>
        <p>{words(list.why)}</p>
      </Notice>
    )
  const unread = list?.ok ? list.value.map((a, i) => ({ ...a, n: i + 1 })).filter((a) => a.rating === null) : []
  const [first] = unread
  return (
    <>
      <p>{words(first ? T.readSays : T.readAll)}</p>
      {first && question && (
        <article className="j-answer" key={`${question.id}/${first.application}`}>
          <h2>{said(question.ask, lang)}</h2>
          <h3>{words(T.answer).replace('{n}', String(first.n))}</h3>
          <blockquote lang={first.lang}>{first.text}</blockquote>
          <Marks legend={T.rateIt} anchors={question.anchors} rating={null} busy={at.run.busy} onRate={(value, note) => at.step((d, t) => rateAnswer(d, first.application, { question: question.id, value, note }, me.name, t))} />
        </article>
      )}
      {!first && choice.next === 'choose' && (
        <Panel tone="lemon">
          <h2>{words(T.choose)}</h2>
          <p>{words(trBoth(T.chooseSays, { n: choice.suitable.length, places: choice.places }))}</p>
          <div className="j-row">
            {choice.options.map((option) => (
              <Button
                key={option}
                label={T.options[option]}
                disabled={at.run.busy}
                onClick={() => at.step((d, t) => (option === 'meet-all' ? meetAll(d, me.name, t) : option === 'call' ? call(d, me.name, t) : drawLots(d, choice.places, createRng(crypto.getRandomValues(new Uint32Array(1))[0] ?? 1), me.name, t)))}
              />
            ))}
          </div>
        </Panel>
      )}
      {!first && choice.next === 'call' && <Button label={T.callThem} onClick={() => at.step((d, t) => call(d, me.name, t))} />}
      {choice.next === 'rate-calls' && <Calls at={at} desk={desk} me={me} />}
    </>
  )
}

/** Short calls: the questions of the job once more, rated against the same descriptions. */
function Calls({ at, desk, me }: Room): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const called = new Map(desk.applications.filter((a) => a.step === 'called').map((a) => [a.dossier.application, a]))
  return (
    <section className="j-part">
      <h2>{words(T.calls)}</h2>
      {readingOrder(desk, me.name).flatMap((id) => {
        const application = called.get(id)
        const person = personOf(desk, id)
        if (!application || !person) return []
        return (
          <article className="j-answer" key={id}>
            <h3>
              {person.name}, {person.contact}
            </h3>
            {callQuestions(desk).map((q) => (
              <Marks key={q.id} legend={said(q.ask, lang)} anchors={q.anchors} rating={application.answerRatings.find((r) => r.question === q.id && r.by === me.name) ?? null} busy={at.run.busy} onRate={(value, note) => at.step((d, t) => rateAnswer(d, id, { question: q.id, value, note }, me.name, t))} />
            ))}
          </article>
        )
      })}
    </section>
  )
}

function People({ desk, me }: Omit<Room, 'at'>): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const order = readingOrder(desk, me.name)
  if (order.length === 0) return <p>{words(T.nobody)}</p>
  return (
    <div className="j-panels">
      {order.map((id) => {
        const application = desk.applications.find((a) => a.dossier.application === id)
        const person = personOf(desk, id)
        return (
          application && person && (
            <Panel key={id}>
              <h2>{person.name}</h2>
              <p>{words(STEPS[application.step])}</p>
              {application.invitation && (
                <p>
                  {words(T.meeting)}: {moment(application.invitation.on, lang)}
                </p>
              )}
              <Button label={T.open} to={href('/house/job/:id/:application', { id: desk.job.id, application: id })} />
            </Panel>
          )
        )
      })}
    </div>
  )
}

function GuideRoom({ at, desk, me }: Room): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const { guide } = desk
  const [questions, setQuestions] = useState(guide.questions)
  const changed = questions.some((q, i) => q !== guide.questions[i])
  return (
    <div className="j-form">
      <p>{words(guide.lockedOn ? trBoth(T.locked, { day: { en: day(guide.lockedOn, {}, 'en'), fr: day(guide.lockedOn, {}, 'fr') } }) : T.guideSays)}</p>
      <p>{words(T.minutes).replace('{n}', String(guide.minutes))}</p>
      <Panel tone="bone">
        <p>{words(INTERVIEW_TEXTS.opening)}</p>
        <p>{words(INTERVIEW_TEXTS.ratingRule)}</p>
        <p>{words(INTERVIEW_TEXTS.noAnswer)}</p>
      </Panel>
      {questions.map((q, i) => {
        const slots = slotsIn({ ask: said(q.ask, lang) })
        return (
          <article key={q.id} className="j-answer">
            <p>{words(T.about).replace('{what}', words(q.about === 'unseen' ? T.trade : facet(q.about).name))}</p>
            {guide.lockedOn ? <h3>{said(q.ask, lang)}</h3> : <LongField label={trBoth(T.question, { n: i + 1 })} rows={2} problem={slots.length > 0 ? trBoth(T.fill, { slots: slots.join(' ') }) : undefined} value={said(q.ask, lang)} onChange={(ask) => setQuestions(questions.map((o, k) => (k === i ? { ...o, ask } : o)))} />}
            {q.probe && <p>{said(q.probe, lang)}</p>}
            <ul>
              <li>1: {said(q.anchors.low, lang)}</li>
              <li>3: {said(q.anchors.middle, lang)}</li>
              <li>5: {said(q.anchors.high, lang)}</li>
            </ul>
          </article>
        )
      })}
      {!guide.lockedOn && (
        <div className="j-row">
          <Button label={T.keep} disabled={!changed || at.run.busy} onClick={() => at.step((d) => writeGuide(d, questions))} />
          <Button
            label={T.lock}
            disabled={at.run.busy}
            onClick={() =>
              at.step((d, t) => {
                const written = changed ? writeGuide(d, questions) : { ok: true as const, value: d }
                return written.ok ? lockGuide(written.value, me.name, t) : written
              })
            }
          />
        </div>
      )}
      <Trouble says={at.run.trouble} />
    </div>
  )
}

function JobRoom({ at, desk, me }: Room): React.ReactElement {
  const words = useWords()
  const { job, stopped } = desk
  const [online, setOnline] = useState<Online | null>(null)
  const [station, setStation] = useState<StationId | null>(null)
  const [why, setWhy] = useState('')
  const example = at.house?.example ?? false
  return (
    <div className="j-form">
      <div className="j-row">
        <Button label={T.seeJob} to={href('/job/:id', { id: job.id })} />
        {!example && !job.closedOn && <Button label={T.link} disabled={at.run.busy} onClick={() => at.run.run(async () => setOnline(await putOnline(job.id, location.href)))} />}
      </div>
      {online && (
        <Notice kind="done">
          <p>{words(online.say)}</p>
          <p className="n-link">{online.link}</p>
          <CopyButton label={T.copy} text={online.link} />
        </Notice>
      )}
      <Panel tone="sand">
        <h2>{words(T.place)}</h2>
        <p>{words(T.placeSays)}</p>
        {stopped.map((s) => (
          <p key={s.station}>
            {words(placeCard(s.station).name)}: {s.reason}
          </p>
        ))}
        <SelectField label={T.place} value={station} empty={T.open} onChange={setStation} choices={[...new Set(job.quest.stops.map((s) => s.station))].filter((s) => !stopped.some((p) => p.station === s)).map((value) => ({ value, name: placeCard(value).name }))} />
        <TextField label={T.why} value={why} onChange={setWhy} />
        <Button label={T.stop} disabled={!station || at.run.busy} onClick={() => station && at.step((d, t) => stopPlace(d, station, why, me, t))} />
      </Panel>
      {!job.closedOn && (
        <div>
          <Button
            label={T.close}
            disabled={at.run.busy}
            onClick={() =>
              at.run.run(async () => {
                const closed = await at.store.step(job.id, (d) => closeJob(d, me.name, new Date().toISOString()))
                if (closed.ok && !example) await takeOffline(job.id)
                return closed
              })
            }
          />
        </div>
      )}
      <Trouble says={at.run.trouble} />
    </div>
  )
}

function Record({ desk }: { desk: Desk }): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  return <Table caption={T.record} columns={[T.day, T.what]} rows={desk.log.toReversed().map((entry, i) => ({ key: String(desk.log.length - i), cells: [moment(entry.on, lang), words(logLine(desk, entry))] }))} />
}
