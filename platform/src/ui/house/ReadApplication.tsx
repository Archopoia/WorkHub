import { useState } from 'react'
import { said } from '@/core/schema'
import { EXPLORATORY } from '@/hiring/cards'
import { answer, askReview, cardsOf, decide, hasty, invite, letterTo, logLine, momentsOf, openCards, personOf, rate, ratingsFor, recordOf, review, setAside, type SecondLook, type Verdict } from '@/hiring/desk'
import { answerOf, hasOpened, type Result } from '@/hiring/desk-state'
import { averageOf, INTERVIEW_TEXTS } from '@/hiring/guide'
import type { Application, Card, Desk, Member } from '@/hiring/model'
import { moment, number } from '@/i18n/format'
import { placeCard } from '@/quests/catalogue'
import { facet, type FacetId } from '@/science/taxonomy'
import { answerFile, sendAnswer, type Delivery } from '@/store/post'
import { useLang } from '@/ui/hooks'
import { QUEST_PART, STEPS } from '@/ui/job/labels'
import { Trouble } from '@/ui/job/Trouble'
import { Button } from '@/ui/kit/Button'
import { href } from '@/ui/kit/address'
import { CountedLine, LuckNote } from '@/ui/kit/CountedLine'
import { Facts } from '@/ui/kit/Facts'
import { LongField, SelectField, TextField } from '@/ui/kit/Field'
import { Notice } from '@/ui/kit/Notice'
import { Page } from '@/ui/kit/Page'
import { Panel } from '@/ui/kit/Panel'
import { SaveButton } from '@/ui/kit/take'
import { TickCards } from '@/ui/kit/TickCards'
import { useWords } from '@/ui/kit/words'
import { Marks } from './Marks'
import { useDesk, type AtDesk } from './useDesk'
import '@/ui/job/job.css'

const T = {
  gone: { en: 'This application cannot be opened here', fr: 'Cette candidature ne s’ouvre pas ici' },
  goneSays: { en: 'It is not on this device, or its name is still hidden because you have not settled whom you meet.', fr: 'Elle n’est pas sur cet appareil, ou son nom est encore caché parce que vous n’avez pas décidé qui vous rencontrez.' },
  back: { en: 'Back to the desk', fr: 'Revenir au bureau' },
  contact: { en: 'Contact', fr: 'Contact' },
  step: { en: 'Where it stands', fr: 'Où cela en est' },
  why: { en: 'What draws them to this work', fr: 'Ce qui attire cette personne dans ce travail' },
  whySays: { en: 'It opens the conversation and is never rated.', fr: 'Cela ouvre la conversation et n’est jamais noté.' },
  dayOne: { en: 'On the first day', fr: 'Le premier jour' },
  yes: { en: 'Yes', fr: 'Oui' },
  talk: { en: 'Would like to talk about it', fr: 'Aimerait en parler' },
  answers: { en: 'What they wrote', fr: 'Ce que cette personne a écrit' },
  invite: { en: 'Invite to an interview', fr: 'Inviter à un entretien' },
  when: { en: 'Day', fr: 'Jour' },
  hour: { en: 'Time, for example 14:30', fr: 'Heure, par exemple 14:30' },
  with: { en: 'Who holds it', fr: 'Qui le mène' },
  where: { en: 'Where it takes place, and what to bring', fr: 'Où il a lieu, et ce qu’il faut apporter' },
  sendInvite: { en: 'Send the invitation', fr: 'Envoyer l’invitation' },
  interview: { en: 'The interview', fr: 'L’entretien' },
  moments: { en: 'Two moments from the quest to talk about', fr: 'Deux moments de la quête dont parler' },
  ratings: { en: 'Ratings', fr: 'Notes' },
  average: { en: 'Average of your ratings: {n}', fr: 'Moyenne de vos notes : {n}' },
  none: { en: 'not answered', fr: 'sans réponse' },
  cards: { en: 'The cards of the quest', fr: 'Les cartes de la quête' },
  cardsSays: { en: 'They open after the last interview of the round, so that nobody hears a result in what somebody says.', fr: 'Elles s’ouvrent après le dernier entretien de la série, pour que personne n’entende un résultat dans ce que dit quelqu’un.' },
  openCards: { en: 'Open the cards', fr: 'Ouvrir les cartes' },
  learn: { en: 'Learn to read them first', fr: 'Apprendre d’abord à les lire' },
  notMeasured: { en: 'Not measured', fr: 'Non mesuré' },
  aside: { en: 'Set aside', fr: 'Mise de côté' },
  theirs: { en: 'Their own word: {words}', fr: 'Son mot : {words}' },
  otherwise: { en: 'What else could explain it', fr: 'Ce qui pourrait aussi l’expliquer' },
  setAside: { en: 'Set this card aside', fr: 'Mettre cette carte de côté' },
  reason: { en: 'Your reason', fr: 'Votre raison' },
  decide: { en: 'Decide', fr: 'Décider' },
  decideSays: { en: 'Write to the person, in your own words. They read exactly this.', fr: 'Écrivez à la personne, avec vos propres mots. Elle lira exactement ceci.' },
  outcome: { en: 'Your decision', fr: 'Votre décision' },
  hired: { en: 'They get the job', fr: 'Cette personne a le poste' },
  declined: { en: 'Not this time', fr: 'Pas cette fois' },
  part: { en: 'What part did the quest play?', fr: 'Quel rôle la quête a-t-elle joué ?' },
  keep: { en: 'Keep this decision', fr: 'Garder cette décision' },
  answer: { en: 'Send the answer', fr: 'Envoyer la réponse' },
  again: { en: 'Send the last letter again', fr: 'Renvoyer la dernière lettre' },
  asFile: { en: 'Get the letter as a file', fr: 'Obtenir la lettre en fichier' },
  file: { en: 'Save the file', fr: 'Enregistrer le fichier' },
  asked: { en: 'They ask for another look', fr: 'Cette personne demande un nouvel examen' },
  askSays: { en: 'If the person has written to you and disagrees, put their words here. Somebody other than the decider then looks again.', fr: 'Si la personne vous a écrit et n’est pas d’accord, notez ses mots ici. Quelqu’un d’autre que la personne qui a décidé reprend alors le dossier.' },
  theirWords: { en: 'What they wrote', fr: 'Ce qu’elle a écrit' },
  note: { en: 'Write it down', fr: 'Le noter' },
  look: { en: 'What came of the second look?', fr: 'Qu’a donné le nouvel examen ?' },
  looks: { kept: { en: 'The decision stands', fr: 'La décision est maintenue' }, changed: { en: 'The decision is taken back', fr: 'La décision est retirée' }, retake: { en: 'Part of the quest can be played again', fr: 'Une partie de la quête peut être rejouée' }, 'card-removed': { en: 'One card was wrong and goes', fr: 'Une carte était fausse et disparaît' } },
  which: { en: 'Which card?', fr: 'Quelle carte ?' },
  finish: { en: 'Finish the second look', fr: 'Terminer le nouvel examen' },
  record: { en: 'Everything on record about this person', fr: 'Tout ce que le registre dit de cette personne' },
} as const

/** '/house/job/:id/:application': one application, read by one person. */
export default function ReadApplication({ id, application }: { id: string; application: string }): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const at = useDesk(id)
  const { desk, me, ready, run } = at
  const [delivery, setDelivery] = useState<Delivery | null>(null)
  const found = desk?.applications.find((a) => a.dossier.application === application)
  const person = desk && personOf(desk, application)
  if (!desk || !me || !found || !person) {
    if (!ready && !run.trouble) return <p role="status">{words({ en: 'One moment.', fr: 'Un instant.' })}</p>
    return (
      <Page title={T.gone} lead={T.goneSays}>
        <div>
          <Button label={T.back} to={href('/house/job/:id', { id })} />
        </div>
      </Page>
    )
  }
  /** Does a step and sends the letter that follows from it, or only sends the latest letter again. */
  const post: Room['post'] = (act, by) =>
    run.run(async () => {
      if (act) {
        const done = await at.store.step(id, (d) => act(d, new Date().toISOString()))
        if (!done.ok) return done
      }
      const letter = letterTo(at.store.getState().desks.find((d) => d.job.id === id) ?? desk, application)
      if (!letter.ok) return letter
      setDelivery(await by(letter.value, found.dossier))
      return
    })
  const room: Room = { at, desk, me, found, id: application, post }
  const { step } = found
  return (
    <Page title={person.name} lead={said(desk.job.title, lang)} picture={null}>
      <div>
        <Button label={T.back} to={href('/house/job/:id', { id })} />
      </div>
      <Facts facts={[{ name: T.contact, is: person.contact }, { name: T.step, is: words(STEPS[step]) }]} />
      <Trouble says={run.trouble} />
      {person.why && (
        <section className="j-answer">
          <h2>{words(T.why)}</h2>
          <p>{words(T.whySays)}</p>
          <blockquote lang={person.lang}>{person.why}</blockquote>
        </section>
      )}
      {person.dayOne.length > 0 && <Facts facts={person.dayOne.map((f) => ({ name: said(f.fact, lang), is: f.answer === 'yes' ? words(T.yes) : `${words(T.talk)}. ${f.words}` }))} />}
      <section className="j-answer">
        <h2>{words(T.answers)}</h2>
        {desk.job.questions.map((q) => (
          <div key={q.id}>
            <h3>{said(q.ask, lang)}</h3>
            <blockquote lang={person.lang}>{answerOf(found, q.id) || words(T.none)}</blockquote>
          </div>
        ))}
      </section>
      {(step === 'read' || step === 'called') && <Invite {...room} />}
      {found.invitation && <Interview {...room} />}
      {(step === 'rated' || step === 'opened' || step === 'decided' || step === 'answered') && <Cards {...room} />}
      {step !== 'invited' && step !== 'answered' && <Decide {...room} />}
      <Letters {...room} delivery={delivery} />
      {step === 'answered' && <SecondLookRoom {...room} />}
      <details className="j-more">
        <summary>{words(T.record)}</summary>
        <ul>
          {recordOf(desk, application).map((entry, i) => (
            <li key={i}>
              {moment(entry.on, lang)}: {words(logLine(desk, entry))}
            </li>
          ))}
        </ul>
      </details>
    </Page>
  )
}

interface Room {
  at: AtDesk
  desk: Desk
  me: Member
  found: Application
  id: string
  post: (act: ((desk: Desk, now: string) => Result<Desk>) | null, by: typeof sendAnswer | typeof answerFile) => void
}

function Invite({ at, me, id, post }: Room): React.ReactElement {
  const words = useWords()
  const [form, setForm] = useState({ day: '', hour: '14:00', with: me.name, words: '' })
  const put = (part: Partial<typeof form>): void => setForm((f) => ({ ...f, ...part }))
  const send = (): void => {
    const on = new Date(`${form.day}T${form.hour}`)
    post((d, t) => invite(d, id, { on: Number.isNaN(on.getTime()) ? '' : on.toISOString(), with: form.with, words: form.words }, me.name, t), sendAnswer)
  }
  return (
    <Panel tone="sky">
      <h2>{words(T.invite)}</h2>
      <div className="j-pair">
        <TextField label={T.when} kind="date" value={form.day} onChange={(day) => put({ day })} />
        <TextField label={T.hour} value={form.hour} onChange={(hour) => put({ hour })} />
        <TextField label={T.with} value={form.with} onChange={(w) => put({ with: w })} />
      </div>
      <LongField label={T.where} value={form.words} onChange={(w) => put({ words: w })} />
      <Button label={T.sendInvite} disabled={at.run.busy} onClick={send} />
    </Panel>
  )
}

/** The questions of the guide one after the other, each rated right after its answer. */
function Interview({ at, desk, me, found, id }: Room): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const { guide } = desk
  const { step } = found
  const seen = ratingsFor(desk, id, me.name)
  const ratings = seen.ok ? seen.value.interview : []
  const mine = ratings.filter((r) => r.by === me.name)
  const next = guide.questions.find((q) => !mine.some((r) => r.question === q.id))
  const moments = momentsOf(desk, id, me.name)
  const average = averageOf(guide, mine)
  const rating = step === 'invited' || (step === 'rated' && next !== undefined && mine.length > 0)
  return (
    <section className="j-part">
      <h2>{words(T.interview)}</h2>
      {found.invitation && (
        <p>
          {moment(found.invitation.on, lang)}, {found.invitation.with}
        </p>
      )}
      {rating && <p>{words(INTERVIEW_TEXTS.opening)}</p>}
      {rating && next && (
        <article className="j-answer" key={next.id}>
          {next.probe && <p>{said(next.probe, lang)}</p>}
          <Marks legend={said(next.ask, lang)} anchors={next.anchors} rating={null} busy={at.run.busy} onRate={(value, note) => at.step((d, t) => rate(d, id, { question: next.id, value, note }, me.name, t))} />
        </article>
      )}
      {mine.length > 0 && (
        <>
          <h3>{words(T.ratings)}</h3>
          <ul>
            {guide.questions.flatMap((q) =>
              ratings
                .filter((r) => r.question === q.id)
                .map((r) => (
                  <li key={`${q.id}/${r.by}`}>
                    {said(q.ask, lang)} <strong>{r.value ?? words(T.none)}</strong> ({r.by}) {r.note}
                  </li>
                )),
            )}
          </ul>
          {!next && average !== null && (
            <p>
              {words(T.average).replace('{n}', number(average, 1, lang))} {words(INTERVIEW_TEXTS.humility)}
            </p>
          )}
        </>
      )}
      {moments.ok && moments.value.length > 0 && (
        <Panel tone="lavender">
          <h3>{words(T.moments)}</h3>
          <p>{words(INTERVIEW_TEXTS.momentIntro)}</p>
          <ul>
            {moments.value.map((m) => (
              <li key={m.en}>{words(m)}</li>
            ))}
          </ul>
        </Panel>
      )}
    </section>
  )
}

/** What the quest showed: counted facts with their range, never a score and never beside those of somebody else. */
function Cards({ at, desk, me, id, found }: Room): React.ReactElement | null {
  const words = useWords()
  const cards = cardsOf(desk, id, me.name)
  if (!cards.ok) {
    if (!found.invitation) return null
    return (
      <Panel tone="bone">
        <h2>{words(T.cards)}</h2>
        <p>{words(T.cardsSays)}</p>
        <div className="j-row">
          <Button label={T.openCards} disabled={at.run.busy} onClick={() => at.step((d, t) => openCards(d, id, me, t))} />
          {!me.trainedOn && <Button label={T.learn} to={href('/house/job/:id', { id: desk.job.id })} />}
        </div>
      </Panel>
    )
  }
  return (
    <section className="j-part">
      <h2>{words(T.cards)}</h2>
      <Notice>
        <p>{words(EXPLORATORY)}</p>
      </Notice>
      <div className="j-panels">
        {cards.value.map((card) => (
          <CardView key={card.facet} card={card} busy={at.run.busy} closed={found.decision !== null} onAside={(reason) => at.step((d, t) => setAside(d, id, card.facet, reason, me, t))} />
        ))}
      </div>
      <LuckNote />
    </section>
  )
}

function CardView({ card, busy, closed, onAside }: { card: Card; busy: boolean; closed: boolean; onAside: (reason: string) => void }): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const [reason, setReason] = useState('')
  return (
    <Panel tone={card.status === 'measured' ? 'paper' : 'bone'}>
      <h3>{words(facet(card.facet).name)}</h3>
      <p>{said(card.task, lang)}</p>
      {card.status !== 'measured' && (
        <p>
          <strong>{words(card.status === 'set-aside' ? T.aside : T.notMeasured)}</strong> {card.because && said(card.because, lang)}
        </p>
      )}
      {card.seen.map((s) => (
        <div key={s.station}>
          <h4>{words(placeCard(s.station).name)}</h4>
          {s.lines.map((line, i) => (
            <CountedLine key={i} line={line} />
          ))}
        </div>
      ))}
      <p>{words(card.silent)}</p>
      {card.otherwise && (
        <p>
          <strong>{words(T.otherwise)}</strong> {words(card.otherwise)}
        </p>
      )}
      {card.remark && <p>{words(T.theirs).replace('{words}', card.remark)}</p>}
      {!closed && card.status !== 'set-aside' && (
        <details className="j-more">
          <summary>{words(T.setAside)}</summary>
          <TextField label={T.reason} value={reason} onChange={setReason} />
          <Button label={T.setAside} disabled={busy} onClick={() => onAside(reason)} />
        </details>
      )}
    </Panel>
  )
}

function Decide({ at, desk, me, found, id }: Room): React.ReactElement {
  const words = useWords()
  const { decision, invitation } = found
  const [form, setForm] = useState<{ outcome: Verdict['outcome'] | null; reason: string; quest: Verdict['quest'] | null }>({ outcome: decision?.outcome ?? null, reason: decision?.reason ?? '', quest: decision?.quest ?? (invitation ? null : 'none') })
  const put = (part: Partial<typeof form>): void => setForm((f) => ({ ...f, ...part }))
  const { outcome, reason, quest } = form
  const slow = hasty(desk, me.name, new Date().toISOString())
  const opened = hasOpened(desk, id, me.name)
  return (
    <section className="j-answer">
      <h2>{words(T.decide)}</h2>
      <TickCards
        one
        legend={T.outcome}
        value={outcome}
        onChange={(o) => put({ outcome: o })}
        cards={[
          { value: 'hired', name: T.hired },
          { value: 'declined', name: T.declined },
        ]}
      />
      {invitation && <TickCards one legend={T.part} value={quest} onChange={(q) => put({ quest: q })} cards={(['none', 'questions', ...(opened ? (['one-of-several'] as const) : [])] as const).map((value) => ({ value, name: QUEST_PART[value] }))} />}
      <LongField label={T.reason} help={T.decideSays} most={3000} value={reason} onChange={(r) => put({ reason: r })} />
      {slow && (
        <Notice kind="care">
          <p>{words(slow)}</p>
        </Notice>
      )}
      <Trouble says={at.run.trouble} />
      <div>
        <Button label={T.keep} disabled={!outcome || !quest || at.run.busy} onClick={() => outcome && quest && at.step((d, t) => decide(d, id, { outcome, reason, quest }, me, t))} />
      </div>
    </section>
  )
}

/** The post: a decision goes out, and any letter can be sent once more. */
function Letters({ at, me, found, id, post, delivery }: Room & { delivery: Delivery | null }): React.ReactElement {
  const words = useWords()
  const { busy } = at.run
  const decided = found.step === 'decided'
  const file = delivery?.file
  return (
    <>
      {delivery && (
        <Notice kind="done">
          <p>{words(delivery.say)}</p>
          {file && <SaveButton label={T.file} file={() => file} />}
        </Notice>
      )}
      <div className="j-row">
        <Button main={decided} label={decided ? T.answer : T.again} disabled={busy} onClick={() => post(decided ? (d, t) => answer(d, id, me.name, t) : null, sendAnswer)} />
        {!decided && <Button label={T.asFile} disabled={busy} onClick={() => post(null, answerFile)} />}
      </div>
    </>
  )
}

/** Somebody disagrees, and somebody else looks again. */
function SecondLookRoom({ at, me, found, id }: Room): React.ReactElement | null {
  const words = useWords()
  const [text, setText] = useState('')
  const [outcome, setOutcome] = useState<SecondLook['outcome'] | null>(null)
  const [about, setAbout] = useState<FacetId | null>(null)
  const { decision, dossier } = found
  if (decision?.outcome !== 'declined' || found.review?.outcome) return null
  if (!found.review)
    return (
      <Panel tone="rose">
        <h2>{words(T.asked)}</h2>
        <p>{words(T.askSays)}</p>
        <LongField label={T.theirWords} value={text} onChange={setText} most={2000} />
        <Button label={T.note} disabled={!text.trim() || at.run.busy} onClick={() => at.step((d, t) => askReview(d, id, text, t))} />
      </Panel>
    )
  const finish = (): void => {
    if (!outcome) return
    if (outcome === 'card-removed') {
      if (about) at.step((d, t) => review(d, id, { outcome, about, reason: text }, me, t))
    } else at.step((d, t) => review(d, id, { outcome, reason: text }, me, t))
  }
  return (
    <Panel tone="rose">
      <h2>{words(T.asked)}</h2>
      <blockquote>{found.review.words}</blockquote>
      <TickCards one legend={T.look} value={outcome} onChange={setOutcome} cards={(Object.keys(T.looks) as SecondLook['outcome'][]).map((value) => ({ value, name: T.looks[value] }))} />
      {outcome === 'card-removed' && <SelectField label={T.which} value={about} empty={T.which} onChange={setAbout} choices={dossier.cards.map((c) => ({ value: c.facet, name: facet(c.facet).name }))} />}
      <LongField label={T.reason} value={text} onChange={setText} />
      <Button label={T.finish} disabled={!outcome || at.run.busy} onClick={finish} />
    </Panel>
  )
}
