import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { said } from '@/core/schema'
import { cardsFor, EXPLORATORY, visitsOf } from '@/hiring/cards'
import { day, moment } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import { missing, nextStop, ROOM, takeUp, write, type Words } from '@/journey/candidacy'
import type { Candidacy, Journey } from '@/journey/model'
import { facet } from '@/science/taxonomy'
import { fetchAnswers } from '@/store/arrivals'
import { journeyStore } from '@/store/journey'
import { applicationFile, sendApplication, takeBack, type Delivery } from '@/store/post'
import { useLang } from '@/ui/hooks'
import { KeepingNotice } from '@/ui/job/Keeping'
import { QUEST_PART, STATES } from '@/ui/job/labels'
import { OpenFile } from '@/ui/job/OpenFile'
import { Trouble } from '@/ui/job/Trouble'
import { useRun } from '@/ui/job/useRun'
import { href } from '@/ui/kit/address'
import { Actions, Button } from '@/ui/kit/Button'
import { CountedLine, LuckNote } from '@/ui/kit/CountedLine'
import { Dialog } from '@/ui/kit/Dialog'
import { Facts } from '@/ui/kit/Facts'
import { LongField, TextField } from '@/ui/kit/Field'
import { Notice } from '@/ui/kit/Notice'
import { Page } from '@/ui/kit/Page'
import { Panel } from '@/ui/kit/Panel'
import { Steps } from '@/ui/kit/Steps'
import { SaveButton } from '@/ui/kit/take'
import { TickCards } from '@/ui/kit/TickCards'
import { useWords } from '@/ui/kit/words'
import { LetterView } from './LetterView'
import { RoadVisit } from './RoadVisit'
import { useShared } from './useShared'
import '@/ui/job/job.css'

const T = {
  steps: { road: { en: 'The road', fr: 'La route' }, words: { en: 'Your words', fr: 'Vos mots' }, sent: { en: 'The answer', fr: 'La réponse' } },
  world: { en: 'Play it in the world', fr: 'Le jouer dans le monde' },
  notHere: { en: 'This application is not on this device', fr: 'Cette candidature n’est pas sur cet appareil' },
  notHereSays: { en: 'Applications stay on the device they were made on.', fr: 'Une candidature reste sur l’appareil où elle a été faite.' },
  jobs: { en: 'See the open jobs', fr: 'Voir les offres d’emploi' },
  why: { en: 'What draws you to this work?', fr: 'Qu’est-ce qui vous attire dans ce travail ?' },
  whyHelp: { en: 'You can leave this empty. Nobody rates it, it opens the conversation.', fr: 'Vous pouvez laisser ce champ vide. Personne ne le note, il ouvre la conversation.' },
  answerHelp: { en: 'It is read without your name.', fr: 'Votre réponse est lue sans votre nom.' },
  fact: { en: 'On the first day: {fact}', fr: 'Le premier jour : {fact}' },
  yes: { en: 'That is true of me', fr: 'C’est le cas' },
  talk: { en: 'I would like to talk about it', fr: 'J’aimerais en parler' },
  talkWords: { en: 'What would you like to say about it?', fr: 'Que voulez-vous en dire ?' },
  name: { en: 'Your name', fr: 'Votre nom' },
  contact: { en: 'An e-mail address or a telephone number', fr: 'Une adresse électronique ou un numéro de téléphone' },
  cards: { en: 'What the House will read about your visits', fr: 'Ce que la Maison lira de vos visites' },
  cardsSays: { en: 'This is all of it. The House has seen it grow while you played.', fr: 'C’est tout. La Maison l’a vu se remplir pendant que vous jouiez.' },
  remark: { en: 'Your own word about it', fr: 'Votre mot à ce sujet' },
  remarkHelp: { en: 'A noise, a bad screen, an interruption. The House reads it beside the notes.', fr: 'Un bruit, un mauvais écran, une interruption. La Maison le lit à côté des notes.' },
  send: { en: 'Send my application', fr: 'Envoyer ma candidature' },
  still: { en: 'Still missing:', fr: 'Il manque encore :' },
  save: { en: 'Save the file', fr: 'Enregistrer le fichier' },
  again: { en: 'Send it once more', fr: 'Renvoyer la candidature' },
  asFile: { en: 'Get it as a file', fr: 'L’obtenir en fichier' },
  back: { en: 'Withdraw this application', fr: 'Retirer cette candidature' },
  backTitle: { en: 'Take this application back?', fr: 'Retirer cette candidature ?' },
  backSays: { en: '{house} will read nothing of it. What you did in the places stays yours, and it can answer for another job.', fr: '{house} n’en lira rien. Ce que vous avez fait dans les lieux reste à vous et peut répondre pour un autre poste.' },
  waiting: { en: 'You have an answer by {day}, whatever it is.', fr: 'Vous avez une réponse le {day} au plus tard, quelle qu’elle soit.' },
  sentOn: { en: 'Sent on', fr: 'Envoyée le' },
  state: { en: 'Where it stands', fr: 'Où elle en est' },
  meeting: { en: 'Interview', fr: 'Entretien' },
  with: { en: '{on}, {minutes} minutes, with {name}', fr: '{on}, {minutes} minutes, avec {name}' },
  topics: { en: 'You will talk about', fr: 'Vous parlerez de' },
  moments: { en: 'And about two moments from your quest', fr: 'Et de deux moments de votre quête' },
  part: { en: 'What part the quest played', fr: 'Le rôle de la quête' },
  review: { en: 'If you think it is wrong, write to {email} by {day}. Somebody else will look at it again.', fr: 'Si vous n’êtes pas d’accord, écrivez à {email} avant le {day}. Une autre personne reprendra le dossier.' },
  from: { en: '{house}, on {day}', fr: '{house}, le {day}' },
} as const

/** '/apply/:application': one application, from the first place to the answer. */
export default function Apply({ application }: { application: string }): React.ReactElement {
  const { journey, ready } = useStore(journeyStore)
  const words = useWords()
  useEffect(() => void journeyStore.load(), [])
  const candidacy = journey?.candidacies.find((c) => c.id === application)
  useShared(application)
  if (!ready) return <p role="status">{words({ en: 'One moment.', fr: 'Un instant.' })}</p>
  if (!journey || !candidacy)
    return (
      <Page title={T.notHere} lead={T.notHereSays}>
        <div>
          <Button label={T.jobs} to={href('/jobs')} />
        </div>
      </Page>
    )
  if (candidacy.sentOn || candidacy.state === 'withdrawn') return <Sent candidacy={candidacy} />
  return nextStop(candidacy) ? <OnTheRoad journey={journey} candidacy={candidacy} /> : <Writing journey={journey} candidacy={candidacy} />
}

/** What stands over every step of an application. */
function Around({ candidacy, at, children }: { candidacy: Candidacy; at: number; children: React.ReactNode }): React.ReactElement {
  const lang = useLang()
  const { job, house } = candidacy
  return (
    <Page title={said(job.title, lang)} lead={`${house.name}, ${said(job.place, lang)}`} picture={null}>
      <KeepingNotice />
      <Steps at={at} steps={[{ name: T.steps.road }, { name: T.steps.words }, { name: T.steps.sent }]} />
      {children}
    </Page>
  )
}

function OnTheRoad({ journey, candidacy }: { journey: Journey; candidacy: Candidacy }): React.ReactElement {
  const { run, trouble } = useRun()
  const { road } = candidacy
  // A road that is no longer the one that was dealt has to say so before anybody spends an hour on it.
  useEffect(() => run(() => takeUp(candidacy)), [run, road]) // eslint-disable-line react-hooks/exhaustive-deps
  const next = nextStop(candidacy)
  return (
    <Around candidacy={candidacy} at={0}>
      <Trouble says={trouble} />
      {next && !trouble && <RoadVisit key={next.index} journey={journey} candidacy={candidacy} next={next} beside={<Button label={T.world} to={href('/play')} />} />}
      <TakeBack candidacy={candidacy} />
    </Around>
  )
}

function Writing({ journey, candidacy }: { journey: Journey; candidacy: Candidacy }): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const { run, busy, trouble } = useRun()
  const { id, job, answers, dayOne, person, why, remarks } = candidacy
  const put = (given: Words): void => run(() => journeyStore.change((j) => write(j, id, given)))
  const gaps = missing(candidacy)
  const cards = cardsFor(job, visitsOf(candidacy, journey.visits), remarks)
  // Facts are answered in their order; one that was skipped is not answered yet.
  const facts = job.dayOne.map((_, i) => dayOne[i] ?? null)
  const answerFact = (i: number, answer: 'yes' | 'talk', said: string): void => {
    const whole = facts.map((f, k) => (k === i ? { answer, words: said } : f))
    const upTo = whole.findIndex((f) => f === null)
    put({ dayOne: whole.slice(0, upTo < 0 ? undefined : upTo).flatMap((f) => f ?? []) })
  }
  return (
    <Around candidacy={candidacy} at={1}>
      <LetterView candidacy={candidacy} />
      <div className="j-form">
        {job.questions.map((q) => (
          <LongField key={q.id} label={said(q.ask, lang)} help={T.answerHelp} most={ROOM.answer} rows={6} value={answers.find((a) => a.question === q.id)?.text ?? ''} onChange={(text) => put({ answers: { [q.id]: text } })} />
        ))}
        {facts.map((fact, i) => {
          const before = facts.slice(0, i).includes(null)
          return before ? null : (
            <div key={i}>
              <TickCards
                one
                legend={trBoth(T.fact, { fact: { en: said(job.dayOne[i] ?? '', 'en'), fr: said(job.dayOne[i] ?? '', 'fr') } })}
                cards={[
                  { value: 'yes', name: T.yes },
                  { value: 'talk', name: T.talk },
                ]}
                value={fact?.answer ?? null}
                onChange={(answer) => answerFact(i, answer, fact?.words ?? '')}
              />
              {fact?.answer === 'talk' && <TextField label={T.talkWords} most={ROOM.dayOne} value={fact.words} onChange={(text) => answerFact(i, 'talk', text)} />}
            </div>
          )
        })}
        <LongField label={T.why} help={T.whyHelp} most={ROOM.why} value={why} onChange={(text) => put({ why: text })} />
        <TextField label={T.name} most={ROOM.name} complete="name" value={person.name} onChange={(name) => put({ person: { name } })} />
        <TextField label={T.contact} most={ROOM.contact} complete="email" value={person.contact} onChange={(contact) => put({ person: { contact } })} />
      </div>
      <section className="j-part">
        <h2>{words(T.cards)}</h2>
        <p>{words(T.cardsSays)}</p>
        <div className="j-panels">
          {cards.map((card) => (
            <Panel key={card.facet}>
              <h3>{words(facet(card.facet).name)}</h3>
              {card.because && <p>{said(card.because, lang)}</p>}
              {card.seen.flatMap((s) => s.lines).map((line, i) => (
                <CountedLine key={i} line={line} />
              ))}
              <p>{words(card.silent)}</p>
              <TextField label={T.remark} help={T.remarkHelp} most={ROOM.remark} value={remarks[card.facet] ?? ''} onChange={(text) => put({ remarks: { [card.facet]: text } })} />
            </Panel>
          ))}
        </div>
        <LuckNote />
        <p>{words(EXPLORATORY)}</p>
      </section>
      {gaps.length > 0 && (
        <Notice title={T.still}>
          <ul>
            {gaps.map((gap) => (
              <li key={gap.en}>{words(gap)}</li>
            ))}
          </ul>
        </Notice>
      )}
      <Trouble says={trouble} />
      <Actions
        main={
          <Button
            main
            label={T.send}
            disabled={gaps.length > 0 || busy}
            onClick={() =>
              run(async () => {
                delivered.set(id, await sendApplication(id))
              })
            }
          />
        }
      >
        <TakeBack candidacy={candidacy} />
      </Actions>
    </Around>
  )
}

/** What became of applications that were sent while this page was open. The page itself changes at that moment. */
const delivered = new Map<string, Delivery>()

function Sent({ candidacy }: { candidacy: Candidacy }): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const { run, busy, trouble } = useRun()
  const { id, house, job, state, replies, sentOn, visits } = candidacy
  const [delivery, setDelivery] = useState<Delivery | null>(() => delivered.get(id) ?? null)
  const [news, setNews] = useState<readonly Text[]>([])
  useEffect(() => {
    run(async () => setNews((await fetchAnswers()).troubles))
  }, [run])
  useEffect(() => {
    // The way a parcel went is known a moment after the page has changed.
    const timer = setInterval(() => setDelivery((d) => d ?? delivered.get(id) ?? null), 300)
    return () => clearInterval(timer)
  }, [id])
  const open = state === 'sent' || state === 'invited'
  const file = delivery?.file
  return (
    <Around candidacy={candidacy} at={2}>
      {delivery && (
        <Notice kind="done">
          <p>{words(delivery.say)}</p>
          {file && <SaveButton label={T.save} file={() => file} />}
        </Notice>
      )}
      {news.map((line) => (
        <Notice key={line.en} kind="care">
          <p>{words(line)}</p>
        </Notice>
      ))}
      <Facts facts={[{ name: T.state, is: words(STATES[state]) }, ...(sentOn ? [{ name: T.sentOn, is: day(sentOn, {}, lang) }] : [])]} />
      {state === 'sent' && !house.example && <p>{words(trBoth(T.waiting, { day: { en: day(job.pledge.answersBy, {}, 'en'), fr: day(job.pledge.answersBy, {}, 'fr') } }))}</p>}
      {replies.toReversed().map((reply) => (
        <Panel key={reply.on + reply.kind} tone="paper">
          <h2>{words(trBoth(T.from, { house: house.name, day: { en: day(reply.on, {}, 'en'), fr: day(reply.on, {}, 'fr') } }))}</h2>
          {reply.words.split('\n').filter(Boolean).map((line, i) => (
            <p key={i}>{line}</p>
          ))}
          {reply.meeting && (
            <>
              <Facts facts={[{ name: T.meeting, is: words(T.with).replace('{on}', moment(reply.meeting.on, lang)).replace('{minutes}', String(reply.meeting.minutes)).replace('{name}', reply.meeting.with) }]} />
              <h3>{words(T.topics)}</h3>
              <ul>{reply.meeting.topics.map((t) => <li key={t.en}>{words(t)}</li>)}</ul>
              {reply.meeting.moments.length > 0 && (
                <>
                  <h3>{words(T.moments)}</h3>
                  <ul>{reply.meeting.moments.map((t) => <li key={t.en}>{words(t)}</li>)}</ul>
                </>
              )}
            </>
          )}
          {reply.quest && <Facts facts={[{ name: T.part, is: words(QUEST_PART[reply.quest]) }]} />}
          {reply.kind === 'declined' && reply.reviewUntil && <p>{words(T.review).replace('{email}', house.contact.email).replace('{day}', day(reply.reviewUntil, {}, lang))}</p>}
        </Panel>
      ))}
      {!visits.includes(null) && <LetterView candidacy={candidacy} />}
      <Trouble says={trouble} />
      <OpenFile />
      <Actions main={<Button main label={T.jobs} to={href('/jobs')} />}>
        {open && (
          <>
            <Button label={T.again} disabled={busy} onClick={() => run(async () => setDelivery(await sendApplication(id)))} />
            {!house.example && <Button label={T.asFile} disabled={busy} onClick={() => run(async () => setDelivery(await applicationFile(id)))} />}
            <TakeBack candidacy={candidacy} />
          </>
        )}
      </Actions>
    </Around>
  )
}

/** The way out, open until a House has decided. */
function TakeBack({ candidacy: { id, house } }: { candidacy: Candidacy }): React.ReactElement {
  const words = useWords()
  const { run, busy, trouble } = useRun()
  const [asked, setAsked] = useState(false)
  return (
    <span>
      <Button label={T.back} onClick={() => setAsked(true)} />
      {asked && (
        <Dialog
          title={T.backTitle}
          onClose={() => setAsked(false)}
          main={
            <Button
              main
              label={T.back}
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await takeBack(id)
                  setAsked(false)
                })
              }
            />
          }
        >
          <p>{words(trBoth(T.backSays, { house: house.name }))}</p>
          <Trouble says={trouble} />
        </Dialog>
      )}
    </span>
  )
}
