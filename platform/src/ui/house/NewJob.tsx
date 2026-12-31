import { useEffect, useMemo, useState } from 'react'
import { useStore } from 'zustand'
import { newId, said } from '@/core/schema'
import { Job as JobShape, CONTRACT_IDS, WORK_FACT_IDS, type House, type Job, type JobQuestion, type Pledge } from '@/hiring/model'
import { checkJob, type Finding } from '@/hiring/guards'
import { understand } from '@/hiring/brief'
import { openDesk } from '@/hiring/desk'
import { trBoth, type Text } from '@/i18n/text'
import { duration, durationFirst } from '@/i18n/format'
import { longest } from '@/quests/assemble'
import { catalogue } from '@/quests/catalogue'
import { STORIES } from '@/quests/stories'
import { STORY_IDS } from '@/quests/model'
import { facet } from '@/science/taxonomy'
import { houseStore } from '@/store/house'
import { putOnline, type Online } from '@/store/post'
import { useLang } from '@/ui/hooks'
import { JobView } from '@/ui/job/JobView'
import { CONTRACTS, LEVELS, WORK_FACTS } from '@/ui/job/labels'
import { Trouble } from '@/ui/job/Trouble'
import { useRun } from '@/ui/job/useRun'
import { Actions, Button } from '@/ui/kit/Button'
import { href } from '@/ui/kit/address'
import { LongField, SelectField, TextField } from '@/ui/kit/Field'
import { Notice } from '@/ui/kit/Notice'
import { Page } from '@/ui/kit/Page'
import { Panel, Strip } from '@/ui/kit/Panel'
import { PlacePicture } from '@/ui/kit/PlacePicture'
import { Steps } from '@/ui/kit/Steps'
import { CopyButton, SaveButton } from '@/ui/kit/take'
import { useWords } from '@/ui/kit/words'
import { Brief } from './Brief'
import { keepDraft, layQuest, newDraft, openDraft, settle, type Draft } from './draft'
import { HouseForm } from './HouseForm'
import { useReader } from './me'

const T = {
  title: { en: 'A new job', fr: 'Un nouveau poste' },
  steps: [
    { en: 'The work', fr: 'Le travail' },
    { en: 'The quest', fr: 'La quête' },
    { en: 'The facts', fr: 'Les faits' },
    { en: 'The interview and the promise', fr: 'L’entretien et la promesse' },
    { en: 'Read it once more', fr: 'Relire' },
  ],
  next: { en: 'Go on', fr: 'Continuer' },
  back: { en: 'Back', fr: 'Revenir' },
  choose: { en: 'Choose at least one skill first.', fr: 'Choisissez d’abord une compétence au moins.' },
  order: { en: 'What you have chosen', fr: 'Ce que vous avez choisi' },
  orderSays: { en: 'The first one matters most and is looked at in two places when there is time.', fr: 'La première compte le plus et se regarde dans deux lieux quand le temps le permet.' },
  first: { en: 'Put first', fr: 'Mettre en premier' },
  away: { en: 'Take away', fr: 'Enlever' },
  task: { en: 'The task that needs “{skill}”', fr: 'La tâche qui demande « {skill} »' },
  reason: { en: 'Why this job needs “{skill}”', fr: 'Pourquoi ce poste demande « {skill} »' },
  level: { en: 'How much experience does the job need?', fr: 'Combien d’expérience le poste demande-t-il ?' },
  length: { en: 'How long may the quest be?', fr: 'Combien de temps la quête peut-elle durer ?' },
  full: { en: 'As long as the skills need', fr: 'Le temps que les compétences demandent' },
  upTo: { en: 'Up to {time}', fr: 'Au plus {time}' },
  story: { en: 'The story that ties the places together', fr: 'L’histoire qui relie les lieux' },
  shows: { en: 'It looks at: {skills}', fr: 'On y regarde : {skills}' },
  silent: { en: 'It does not show', fr: 'Ce que ce lieu ne montre pas' },
  left: { en: 'No place of this quest looks at “{skill}”. Ask about it in the interview.', fr: 'Aucun lieu de cette quête ne regarde « {skill} ». Abordez-la pendant l’entretien.' },
  noQuest: { en: 'No place fits these skills in this time. Allow more time or choose another skill.', fr: 'Aucun lieu ne convient à ces compétences dans ce temps. Accordez plus de temps ou choisissez une autre compétence.' },
  total: { en: '{time} altogether, first tries and the way between the places included.', fr: '{time} en tout, premiers essais et trajets entre les lieux compris.' },
  name: { en: 'Name of the job', fr: 'Nom du poste' },
  contract: { en: 'Contract', fr: 'Contrat' },
  pick: { en: 'Choose', fr: 'Choisir' },
  place: { en: 'Where the work is', fr: 'Où se trouve le travail' },
  start: { en: 'First day of work', fr: 'Premier jour de travail' },
  startHelp: { en: 'Leave it empty for “as soon as possible”.', fr: 'Laissez vide pour « dès que possible ».' },
  from: { en: 'Pay, from', fr: 'Salaire, de' },
  to: { en: 'to', fr: 'à' },
  currency: { en: 'Currency', fr: 'Monnaie' },
  per: { en: 'per', fr: 'par' },
  units: { year: { en: 'year', fr: 'an' }, month: { en: 'month', fr: 'mois' }, day: { en: 'day', fr: 'jour' }, hour: { en: 'hour', fr: 'heure' } },
  day: [
    { en: 'How an ordinary day begins', fr: 'Comment commence une journée ordinaire' },
    { en: 'What is dull in it', fr: 'Ce qui y est monotone' },
    { en: 'What goes wrong most often', fr: 'Ce qui va le plus souvent de travers' },
  ],
  dayOne: { en: 'What has to be true on the first day, one thing per line', fr: 'Ce qui doit être vrai le premier jour, une chose par ligne' },
  dayOneHelp: { en: 'A licence, a language, a certificate. Leave it empty if there is nothing.', fr: 'Un permis, une langue, un certificat. Laissez vide s’il n’y a rien.' },
  unseen: { en: 'What the job needs and no quest can show, one thing per line', fr: 'Ce que le poste demande et qu’aucune quête ne montre, une chose par ligne' },
  unseenHelp: { en: 'Each becomes a question in the interview.', fr: 'Chacune devient une question de l’entretien.' },
  ask: { en: 'A question people answer in writing', fr: 'Une question à laquelle on répond par écrit' },
  askHelp: { en: 'About the work itself. You read the answers without the names.', fr: 'Sur le travail lui-même. Vous lisez les réponses sans les noms.' },
  low: { en: 'An answer rated 1 says', fr: 'Une réponse notée 1 dit' },
  middle: { en: 'An answer rated 3 says', fr: 'Une réponse notée 3 dit' },
  high: { en: 'An answer rated 5 says', fr: 'Une réponse notée 5 dit' },
  second: { en: 'Add a second question', fr: 'Ajouter une seconde question' },
  drop: { en: 'Take this question away', fr: 'Enlever cette question' },
  closes: { en: 'Last day to apply', fr: 'Dernier jour pour postuler' },
  reads: { en: 'First day of reading', fr: 'Premier jour de lecture' },
  answers: { en: 'Everybody has an answer by', fr: 'Tout le monde a une réponse le' },
  meets: { en: 'People you will meet', fr: 'Personnes que vous rencontrerez' },
  decider: { en: 'Who decides', fr: 'Qui décide' },
  role: { en: 'What this person does in the House', fr: 'Sa fonction dans la Maison' },
  fix: { en: 'Before it can go online', fr: 'Avant la mise en ligne' },
  advice: { en: 'Worth another look', fr: 'À regarder encore une fois' },
  yours: { en: 'First, who are you?', fr: 'D’abord, qui êtes-vous ?' },
  publish: { en: 'Open this job', fr: 'Ouvrir ce poste' },
  open: { en: 'Your job is open', fr: 'Votre poste est ouvert' },
  copy: { en: 'Copy the link', fr: 'Copier le lien' },
  file: { en: 'Save the job as a file', fr: 'Enregistrer le poste dans un fichier' },
  desk: { en: 'Go to its desk', fr: 'Aller à son bureau' },
} as const

const plus = (days: number): string => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
const lines = (text: string): string[] => text.split('\n').map((l) => l.trim()).filter(Boolean)
const STAND_IN: House = { id: 'h-stand-in-0000', name: '…', front: 'hall', color: 'azure', place: '…', about: '…', contact: { name: '…', email: 'a@example.org' }, privacy: null, key: null, example: false }

/** '/house/new': from three sentences about the work to an open job. */
export function NewJob(): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const { house, members } = useStore(houseStore)
  const me = useReader(members)
  const { run, busy, trouble } = useRun()
  const [draft, setDraft] = useState<Draft>(() => openDraft(house))
  const [at, setAt] = useState(0)
  const [online, setOnline] = useState<{ job: string; online: Online } | null>(null)
  useEffect(() => keepDraft(online ? null : draft), [draft, online])
  useEffect(() => void window.scrollTo(0, 0), [at, online])

  const whole = settle(draft, house)
  const { job } = whole
  const findings = useMemo(() => checkJob({ ...job, publishedOn: new Date().toISOString() }, house ?? STAND_IN), [job, house]) // eslint-disable-line react-hooks/exhaustive-deps
  const put = (part: Partial<Job>): void => setDraft((d) => ({ ...d, job: { ...d.job, ...part } }))
  const problem = (where: string): Text | undefined => findings.find((f) => f.where === where && f.stops && f.words !== null)?.why

  const parcel = online?.online.file
  if (online)
    return (
      <Page title={T.open} lead={online.online.say} picture={null}>
        <p className="n-link">{online.online.link}</p>
        <Actions main={<CopyButton main label={T.copy} text={online.online.link} />}>
          {parcel && <SaveButton label={T.file} file={() => parcel} />}
          <Button label={T.desk} to={href('/house/job/:id', { id: online.job })} />
        </Actions>
      </Page>
    )

  const publish = (): void =>
    run(async () => {
      if (!house || !me) return
      const now = new Date().toISOString()
      const made = JobShape.safeParse({ ...job, house: house.id, publishedOn: now, closedOn: null })
      if (!made.success) return { ok: false, why: findings.find((f) => f.stops)?.why ?? trBoth({ en: 'Something is still missing.', fr: 'Il manque encore quelque chose.' }, {}) }
      const desk = openDesk(house, made.data, crypto.getRandomValues(new Uint32Array(1))[0] ?? 1, me.name, now)
      if (!desk.ok) return desk
      await houseStore.change((h) => ({ ...h, desks: [...h.desks, desk.value] }))
      setOnline({ job: made.data.id, online: await putOnline(made.data.id, location.href) })
      return
    })

  const go = (step: number): void => {
    // What the text said about the first day and about the trade is carried over once, as a proposal.
    if (at === 0 && step === 1) {
      const u = understand(draft.brief, lang)
      setDraft((d) => {
        const fresh = d.job.unseen?.length === 0 && d.job.dayOne?.length === 0
        const of = (when: 'interview' | 'first-day'): string[] => u.unseen.filter((n) => n.when === when).map((n) => said(n.topic, lang))
        return {
          ...d,
          job: {
            ...d.job,
            level: d.job.level ?? 1,
            ...(fresh ? { unseen: of('interview').slice(0, 8), dayOne: of('first-day').slice(0, 4) } : {}),
            title: d.job.title ?? (u.role ? words(u.role.role.title) : ''),
            pledge: d.job.pledge ?? { closesOn: plus(21), readingOn: plus(22), answersBy: plus(50), interviews: 5, decider: { name: me?.name ?? '', role: me ? said(me.role, lang) : '' } },
          },
        }
      })
    }
    setAt(step)
  }

  return (
    <Page title={T.title} picture={null}>
      <Steps at={at} steps={T.steps.map((name) => ({ name }))} />
      {at === 0 && (
        <>
          <Brief draft={draft} onChange={setDraft} onAgain={() => setDraft(newDraft(house))} />
          {draft.settled.needs.length > 0 && <Chosen draft={draft} onChange={setDraft} problem={problem} />}
        </>
      )}
      {at === 1 && <QuestStep whole={whole} onChange={setDraft} onStory={(story) => job.quest && put({ quest: { ...job.quest, story } })} />}
      {at === 2 && <Facts job={job} put={put} problem={problem} />}
      {at === 3 && <PromiseStep job={job} put={put} problem={problem} />}
      {at === 4 && (
        <>
          {!house && (
            <Panel>
              <h2>{words(T.yours)}</h2>
              <HouseForm />
            </Panel>
          )}
          <Findings findings={findings.filter((f) => house !== null || !f.where.startsWith('house'))} />
          {JobShape.safeParse({ ...job, publishedOn: new Date().toISOString(), house: house?.id ?? job.house }).success && <JobView house={house ?? STAND_IN} job={{ ...job, publishedOn: new Date().toISOString() } as Job} />}
        </>
      )}
      <Trouble says={trouble} />
      {at < 4 ? (
        <Actions main={<Button main={at > 0 || draft.brief !== ''} label={T.next} disabled={(at === 0 && (job.needs?.length ?? 0) === 0) || (at === 1 && !job.quest)} onClick={() => go(at + 1)} />} note={at === 0 && draft.settled.needs.length === 0 && draft.brief ? T.choose : undefined}>
          {at > 0 && <Button label={T.back} onClick={() => go(at - 1)} />}
        </Actions>
      ) : (
        <Actions main={<Button main label={T.publish} disabled={busy || !house || findings.some((f) => f.stops)} onClick={publish} />}>
          <Button label={T.back} onClick={() => go(3)} />
        </Actions>
      )}
    </Page>
  )
}

type Put = (part: Partial<Job>) => void
type Problem = (where: string) => Text | undefined

/** What was settled in the conversation, open for changes. */
function Chosen({ draft, onChange, problem }: { draft: Draft; onChange: (d: Draft) => void; problem: Problem }): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const { settled } = draft
  const needs = (list: Draft['settled']['needs']): void => onChange({ ...draft, settled: { ...settled, needs: list } })
  return (
    <section className="j-part">
      <h2>{words(T.order)}</h2>
      <p>{words(T.orderSays)}</p>
      <ol className="j-list">
        {settled.needs.map((need, i) => (
          <li key={need.facet} className="j-form">
            <h3>{words(facet(need.facet).name)}</h3>
            <p>{words(facet(need.facet).definition)}</p>
            <TextField label={trBoth(T.task, { skill: facet(need.facet).name })} problem={problem(`needs.${i}.task`)} value={need.task === null ? '' : said(need.task, lang)} onChange={(task) => needs(settled.needs.map((n, k) => (k === i ? { ...n, task: task || null } : n)))} />
            {(need.reason !== null || facet(need.facet).offer === 'conditional') && (
              <TextField label={trBoth(T.reason, { skill: facet(need.facet).name })} value={need.reason === null ? '' : said(need.reason, lang)} onChange={(reason) => needs(settled.needs.map((n, k) => (k === i ? { ...n, reason: reason || null } : n)))} />
            )}
            <div className="j-row">
              {i > 0 && <Button label={T.first} onClick={() => needs([need, ...settled.needs.filter((_, k) => k !== i)])} />}
              <Button label={T.away} onClick={() => needs(settled.needs.filter((_, k) => k !== i))} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  )
}

/** The places that were chosen for these skills, and what can be changed about them. */
function QuestStep({ whole, onChange, onStory }: { whole: Draft; onChange: (change: (d: Draft) => Draft) => void; onStory: (story: Job['quest']['story']) => void }): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const { job, minutes, settled } = whole
  const level = job.level ?? 1
  const laid = layQuest(settled.needs, level, minutes)
  const most = longest(settled.needs.length)
  const lengths = [...new Set([10, 15, 20, 25, 30, 35, 40, 45].filter((m) => m < most).flatMap((m) => (layQuest(settled.needs, level, m).stops.length > 0 ? [m] : [])))]
  const places = catalogue()
  return (
    <>
      <div className="j-form">
        <div className="j-pair">
          <SelectField label={T.level} value={String(level)} onChange={(l) => onChange((d) => ({ ...d, job: { ...d.job, level: Number(l) as 1 | 2 | 3 } }))} choices={([1, 2, 3] as const).map((l) => ({ value: String(l), name: LEVELS[l] }))} />
          <SelectField label={T.length} value={minutes === null ? 'full' : String(minutes)} onChange={(m) => onChange((d) => ({ ...d, minutes: m === 'full' ? null : Number(m) }))} choices={[{ value: 'full', name: T.full }, ...lengths.map((m) => ({ value: String(m), name: words(T.upTo).replace('{time}', duration(m, lang)) }))]} />
        </div>
      </div>
      {laid.stops.length === 0 ? (
        <Notice kind="care">
          <p>{words(T.noQuest)}</p>
        </Notice>
      ) : (
        <>
          <p>{words(T.total).replace('{time}', durationFirst(laid.minutes, lang))}</p>
          <Strip>
            {laid.stops.map((stop) => {
              const place = places.find((p) => p.station === stop.station)
              return (
                place && (
                  <Panel key={stop.station} picture={<PlacePicture station={stop.station} />}>
                    <h2>{words(place.name)}</h2>
                    <p>{words(place.pitch)}</p>
                    <p>{words(T.shows).replace('{skills}', stop.about.map((id) => words(facet(id).name)).join(', '))}</p>
                    <h3>{words(T.silent)}</h3>
                    <p>{words(place.silent)}</p>
                  </Panel>
                )
              )
            })}
          </Strip>
        </>
      )}
      {laid.left.map(({ facet: id }) => (
        <Notice key={id} kind="care">
          <p>{words(trBoth(T.left, { skill: facet(id).name }))}</p>
        </Notice>
      ))}
      {job.quest && (
        <div className="j-form">
          <SelectField label={T.story} value={job.quest.story} onChange={onStory} choices={STORY_IDS.map((id) => ({ value: id, name: STORIES[id].name }))} />
          <p>{words(STORIES[job.quest.story].opening)}</p>
        </div>
      )}
    </>
  )
}

function Facts({ job, put, problem }: { job: Partial<Job>; put: Put; problem: Problem }): React.ReactElement {
  const lang = useLang()
  const text = (phrase: Job['title'] | undefined | null): string => (phrase ? said(phrase, lang) : '')
  const pay = job.pay ?? { from: 0, to: 0, currency: 'CHF', per: 'month' }
  const day = job.ordinaryDay ?? ['', '', '']
  // Kept as typed, so that a new line can be begun.
  const [dayOne, setDayOne] = useState(() => (job.dayOne ?? []).map(text).join('\n'))
  return (
    <div className="j-form">
      <TextField label={T.name} problem={problem('title')} value={text(job.title)} onChange={(title) => put({ title })} />
      <div className="j-pair">
        <SelectField label={T.contract} value={job.contract ?? null} empty={T.pick} onChange={(contract) => put({ contract })} choices={CONTRACT_IDS.map((value) => ({ value, name: CONTRACTS[value] }))} />
        <TextField label={T.place} problem={problem('place')} value={text(job.place)} onChange={(place) => put({ place })} />
        <TextField label={T.start} help={T.startHelp} kind="date" value={job.start ?? ''} onChange={(start) => put({ start: start || null })} />
      </div>
      <div className="j-pair">
        <TextField label={T.from} kind="number" value={pay.from ? String(pay.from) : ''} onChange={(v) => put({ pay: { ...pay, from: Number(v) || 0 } })} />
        <TextField label={T.to} kind="number" value={pay.to ? String(pay.to) : ''} onChange={(v) => put({ pay: { ...pay, to: Number(v) || 0 } })} />
        <SelectField label={T.currency} value={pay.currency} onChange={(currency) => put({ pay: { ...pay, currency } })} choices={(['CHF', 'EUR', 'GBP', 'USD', 'CAD'] as const).map((value) => ({ value, name: value }))} />
        <SelectField label={T.per} value={pay.per} onChange={(per) => put({ pay: { ...pay, per } })} choices={(['year', 'month', 'day', 'hour'] as const).map((value) => ({ value, name: T.units[value] }))} />
      </div>
      {WORK_FACT_IDS.map((id) => (
        <TextField key={id} label={WORK_FACTS[id]} problem={problem(`work.${id}`)} value={text(job.work?.[id])} onChange={(v) => put({ work: { ...job.work, [id]: v } as Job['work'] })} />
      ))}
      {T.day.map((label, i) => (
        <LongField key={i} label={label} rows={2} problem={problem(`ordinaryDay.${i}`)} value={text(day[i])} onChange={(v) => put({ ordinaryDay: day.map((d, k) => (k === i ? v : d)) as Job['ordinaryDay'] })} />
      ))}
      <LongField
        label={T.dayOne}
        help={T.dayOneHelp}
        rows={3}
        value={dayOne}
        onChange={(v) => {
          setDayOne(v)
          put({ dayOne: lines(v) })
        }}
      />
    </div>
  )
}

function PromiseStep({ job, put, problem }: { job: Partial<Job>; put: Put; problem: Problem }): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const text = (phrase: Job['title'] | undefined | null): string => (phrase ? said(phrase, lang) : '')
  const questions = job.questions ?? []
  const pledge: Pledge = job.pledge ?? { closesOn: '', readingOn: '', answersBy: '', interviews: 5, decider: { name: '', role: '' } }
  const promise = (part: Partial<Pledge>): void => put({ pledge: { ...pledge, ...part } })
  const change = (i: number, q: Partial<JobQuestion>): void => put({ questions: questions.map((old, k) => (k === i ? { ...old, ...q } : old)) })
  const [unseen, setUnseen] = useState(() => (job.unseen ?? []).map(text).join('\n'))
  return (
    <div className="j-form">
      <LongField
        label={T.unseen}
        help={T.unseenHelp}
        rows={4}
        problem={problem('unseen')}
        value={unseen}
        onChange={(v) => {
          setUnseen(v)
          put({ unseen: lines(v) })
        }}
      />
      {questions.map((q, i) => (
        <fieldset key={q.id} className="j-answer">
          <LongField label={T.ask} help={T.askHelp} rows={2} problem={problem(`questions.${i}.ask`)} value={text(q.ask)} onChange={(ask) => change(i, { ask })} />
          {(['low', 'middle', 'high'] as const).map((end) => (
            <TextField key={end} label={T[end]} problem={problem(`questions.${i}.anchors.${end}`)} value={text(q.anchors[end])} onChange={(v) => change(i, { anchors: { ...q.anchors, [end]: v } })} />
          ))}
          {i > 0 && <Button label={T.drop} onClick={() => put({ questions: questions.filter((_, k) => k !== i) })} />}
        </fieldset>
      ))}
      {questions.length < 2 && (
        <div>
          <Button label={T.second} onClick={() => put({ questions: [...questions, { id: newId('job').slice(-8), ask: '', anchors: { low: '', middle: '', high: '' } }] })} />
        </div>
      )}
      <div className="j-pair">
        <TextField label={T.closes} kind="date" value={pledge.closesOn} onChange={(closesOn) => promise({ closesOn })} />
        <TextField label={T.reads} kind="date" value={pledge.readingOn} onChange={(readingOn) => promise({ readingOn })} />
        <TextField label={T.answers} kind="date" value={pledge.answersBy} onChange={(answersBy) => promise({ answersBy })} />
        <TextField label={T.meets} kind="number" value={pledge.interviews ? String(pledge.interviews) : ''} onChange={(n) => promise({ interviews: Number(n) || 0 })} />
      </div>
      <div className="j-pair">
        <TextField label={T.decider} value={pledge.decider.name} onChange={(name) => promise({ decider: { ...pledge.decider, name } })} />
        <TextField label={T.role} value={text(pledge.decider.role)} onChange={(role) => promise({ decider: { ...pledge.decider, role } })} />
      </div>
      <p>{words(STORIES[job.quest?.story ?? STORY_IDS[0]].ending)}</p>
    </div>
  )
}

function Findings({ findings }: { findings: readonly Finding[] }): React.ReactElement {
  const words = useWords()
  const group = (stops: boolean, title: Text): React.ReactNode => {
    const list = findings.filter((f) => f.stops === stops)
    return (
      list.length > 0 && (
        <Notice kind={stops ? 'problem' : 'care'} title={title}>
          <ul>
            {list.map((f, i) => (
              <li key={i}>{words(f.why)}</li>
            ))}
          </ul>
        </Notice>
      )
    )
  }
  return (
    <>
      {group(true, T.fix)}
      {group(false, T.advice)}
    </>
  )
}
