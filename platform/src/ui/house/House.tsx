import { lazy, Suspense, useEffect, useMemo, useState } from 'react'
import { useStore } from 'zustand'
import { said } from '@/core/schema'
import { EXAMPLE_DESK, EXAMPLE_LIVE, EXAMPLE_NOTICES } from '@/data/examples'
import { dueList } from '@/hiring/desk'
import type { Desk, Member } from '@/hiring/model'
import { day } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import { drawAtlas } from '@/quests/atlas'
import { collectApplications } from '@/store/arrivals'
import { houseFile } from '@/store/backup'
import { boardStore } from '@/store/board'
import { thisDevice } from '@/store/device'
import { houseStore } from '@/store/house'
import { useLang } from '@/ui/hooks'
import { KeepingNotice } from '@/ui/job/Keeping'
import { OpenFile } from '@/ui/job/OpenFile'
import { Trouble } from '@/ui/job/Trouble'
import { useRun } from '@/ui/job/useRun'
import { Actions, Button } from '@/ui/kit/Button'
import { go, href, useHere } from '@/ui/kit/address'
import { Empty } from '@/ui/kit/Empty'
import { TextField } from '@/ui/kit/Field'
import { Notice } from '@/ui/kit/Notice'
import { Page } from '@/ui/kit/Page'
import { Panel, Strip } from '@/ui/kit/Panel'
import { Table } from '@/ui/kit/Table'
import { Parts } from '@/ui/kit/Tabs'
import { CopyButton, saveFile } from '@/ui/kit/take'
import { useWords } from '@/ui/kit/words'
import { HouseForm } from './HouseForm'
import { useReader } from './me'
import { Training } from './Training'
import '@/ui/job/job.css'

/** The globe and the chat bring much along that a House rarely needs, so they come when they are opened. */
const Globe = lazy(() => import('@/ui/globe/Globe').then((m) => ({ default: m.Globe })))
const NewJob = lazy(() => import('./NewJob').then((m) => ({ default: m.NewJob })))

const T = {
  title: { en: 'Your House', fr: 'Votre Maison' },
  lead: { en: 'Say in a few sentences what the work is like. It becomes a quest, and people apply by playing it.', fr: 'Dites en quelques phrases à quoi ressemble le travail. Cela devient une quête, et l’on postule en la jouant.' },
  parts: { en: 'Rooms of your House', fr: 'Pièces de votre Maison' },
  jobs: { en: 'Jobs', fr: 'Postes' },
  land: { en: 'Seen from above', fr: 'Vue d’en haut' },
  people: { en: 'Who reads and decides', fr: 'Qui lit et décide' },
  about: { en: 'About your House', fr: 'À propos de votre Maison' },
  data: { en: 'Data', fr: 'Données' },
  new: { en: 'Open a new job', fr: 'Ouvrir un nouveau poste' },
  none: { en: 'No job is open in your House', fr: 'Aucune offre n’est ouverte dans votre Maison' },
  noneSays: { en: 'A job begins with three sentences about an ordinary day. They are enough to choose what people will play.', fr: 'Une offre commence par trois phrases sur une journée ordinaire. Elles suffisent pour choisir ce que les gens vont jouer.' },
  applied: { en: '{n} applications', fr: '{n} candidatures' },
  playingOne: { en: 'One person is on the road', fr: 'Une personne est en route' },
  playing: { en: '{n} people are on the road', fr: '{n} personnes sont en route' },
  live: { en: 'See people play', fr: 'Voir des personnes jouer' },
  appliedOne: { en: 'One application', fr: 'Une candidature' },
  until: { en: 'Open until {day}', fr: 'Ouvert jusqu’au {day}' },
  closed: { en: 'Closed', fr: 'Clos' },
  desk: { en: 'Go to the desk', fr: 'Aller au bureau' },
  example: { en: 'Try an example desk', fr: 'Essayer un bureau d’exemple' },
  landSays: { en: 'Every open job is a village where water rises. Its direction follows from the skills it asks for, and the land grows green around it. Turn the globe, or pick a village.', fr: 'Chaque poste ouvert est un village où l’eau remonte. Sa direction vient des compétences demandées, et la terre verdit autour de lui. Tournez le globe, ou choisissez un village.' },
  see: { en: 'See this job', fr: 'Voir ce poste' },
  name: { en: 'Name', fr: 'Nom' },
  role: { en: 'What they do', fr: 'Fonction' },
  trained: { en: 'Has learned to read the cards', fr: 'A appris à lire les cartes' },
  notYet: { en: 'Not yet', fr: 'Pas encore' },
  add: { en: 'Add somebody', fr: 'Ajouter quelqu’un' },
  needHouse: { en: 'Fill in the page about your House first. The first member comes from there.', fr: 'Remplissez d’abord la page sur votre Maison. Le premier membre vient de là.' },
  learn: { en: 'Learn to read the cards', fr: 'Apprendre à lire les cartes' },
  dataSays: { en: 'Your jobs, the applications and the key that opens them lie in this browser and nowhere else. Save them as a file, and keep the file as safe as the paper files of your House.', fr: 'Vos postes, les candidatures et la clé qui les ouvre se trouvent dans ce navigateur et nulle part ailleurs. Enregistrez-les dans un fichier, et gardez-le aussi bien que les dossiers papier de votre Maison.' },
  save: { en: 'Save everything as a file', fr: 'Tout enregistrer dans un fichier' },
  key: { en: 'The public key of your House', fr: 'La clé publique de votre Maison' },
  keySays: { en: 'Applications are sealed with it. You can print it on your own website, so that people can compare.', fr: 'Elle scelle les candidatures. Vous pouvez la publier sur votre propre site, pour que les gens comparent.' },
  copy: { en: 'Copy the key', fr: 'Copier la clé' },
} satisfies Record<string, Text>

/** '/house' and '/house/:part': the rooms of a House that hires. */
export default function House(): React.ReactElement {
  const { params } = useHere()
  const words = useWords()
  const { house, members, desks, ready } = useStore(houseStore)
  useEffect(() => void houseStore.load(), [])
  const part = params.part ?? 'jobs'
  if (!ready) return <p role="status">{words({ en: 'One moment.', fr: 'Un instant.' })}</p>
  if (part === 'new') return <Suspense fallback={null}><NewJob /></Suspense>
  return (
    <Page title={house?.name ?? T.title} lead={house ? undefined : T.lead} picture={null}>
      <KeepingNotice />
      <Parts
        label={T.parts}
        parts={[
          { name: T.jobs, to: href('/house') },
          { name: T.land, to: href('/house/:part', { part: 'land' }) },
          { name: T.people, to: href('/house/:part', { part: 'people' }) },
          { name: T.about, to: href('/house/:part', { part: 'about' }) },
          { name: T.data, to: href('/house/:part', { part: 'data' }) },
        ]}
      />
      {part === 'land' ? <Land /> : part === 'people' ? <People members={members} /> : part === 'about' ? <HouseForm key={house?.id} /> : part === 'data' ? <Data /> : <Jobs desks={desks} members={members} />}
    </Page>
  )
}

function Jobs({ desks, members }: { desks: readonly Desk[]; members: readonly Member[] }): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const me = useReader(members)
  const { run, trouble } = useRun()
  const [news, setNews] = useState<readonly Text[]>([])
  const now = new Date().toISOString()
  useEffect(() => run(async () => setNews((await collectApplications()).troubles)), [run])
  return (
    <>
      <Trouble says={trouble} />
      {news.map((line) => (
        <Notice key={line.en} kind="care">
          <p>{words(line)}</p>
        </Notice>
      ))}
      {desks.length === 0 && <Empty title={T.none} says={T.noneSays} />}
      <div className="j-panels">
        {desks.toReversed().map((desk) => {
          const due = me && dueList(desk, now, me.name)[0]
          return (
            <Panel key={desk.job.id}>
              <h2>{said(desk.job.title, lang)}</h2>
              <p>
                {desk.job.closedOn ? words(T.closed) : words(T.until).replace('{day}', day(desk.job.pledge.closesOn, {}, lang))}. {words(desk.applications.length === 1 ? T.appliedOne : trBoth(T.applied, { n: desk.applications.length }))}.
                {desk.playing.length > 0 && ` ${words(desk.playing.length === 1 ? T.playingOne : trBoth(T.playing, { n: desk.playing.length }))}.`}
              </p>
              {due && <p>{words(due.text)}</p>}
              <Button label={T.desk} to={href('/house/job/:id', { id: desk.job.id })} />
            </Panel>
          )
        })}
        <Panel tone="sky">
          <h2>{words(T.example)}</h2>
          <p>{words(EXAMPLE_NOTICES.desk)}</p>
          <div className="j-row">
            <Button label={T.example} to={href('/house/job/:id', { id: EXAMPLE_DESK })} />
            <Button label={T.live} to={href('/house/job/:id', { id: EXAMPLE_LIVE })} />
          </div>
        </Panel>
      </div>
      <OpenFile />
      <Actions main={<Button main label={T.new} to={href('/house/:part', { part: 'new' })} />} />
    </>
  )
}

/** The globe: all open jobs, with the land as green as they make it. */
function Land(): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const { open, ready } = useStore(boardStore)
  const [focus, setFocus] = useState<string | null>(null)
  useEffect(() => void boardStore.load(), [])
  const atlas = useMemo(() => drawAtlas(open.map(({ job }) => ({ id: job.id, needs: job.needs, stops: job.quest.stops }))), [open])
  const picked = open.find((o) => o.job.id === focus)
  return (
    <>
      <p className="m-says">{words(T.landSays)}</p>
      <div className="j-globe">
        {ready && (
          <Suspense fallback={null}><Globe
            atlas={atlas}
            jobs={open}
            focus={focus}
            wake={null}
            onPick={setFocus}
          /></Suspense>
        )}
      </div>
      {picked && (
        <Strip>
          <Panel>
            <h2>{said(picked.job.title, lang)}</h2>
            <p>
              {picked.house.name}, {said(picked.job.place, lang)}
            </p>
            {picked.house.example && <p>{words(EXAMPLE_NOTICES.house)}</p>}
            <Button label={T.see} to={href('/job/:id', { id: picked.job.id })} />
          </Panel>
        </Strip>
      )}
    </>
  )
}

function People({ members }: { members: readonly Member[] }): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const { run, busy, trouble } = useRun()
  const [name, setName] = useState('')
  const [role, setRole] = useState('')
  const me = useReader(members)
  if (!me) return <Empty title={T.people} says={T.needHouse} action={<Button label={T.about} to={href('/house/:part', { part: 'about' })} />} />
  return (
    <>
      <Table caption={T.people} columns={[T.name, T.role, T.trained]} rows={members.map((m) => ({ key: m.name, cells: [m.name, said(m.role, lang), m.trainedOn ? day(m.trainedOn, {}, lang) : words(T.notYet)] }))} />
      <form
        className="j-form"
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim().length < 2 || !role.trim() || members.some((m) => m.name === name.trim())) return
          run(async () => {
            await houseStore.change((h) => ({ ...h, members: [...h.members, { name: name.trim(), role: role.trim(), trainedOn: null }] }))
            setName('')
            setRole('')
          })
        }}
      >
        <div className="j-pair">
          <TextField label={T.name} value={name} onChange={setName} />
          <TextField label={T.role} value={role} onChange={setRole} />
        </div>
        <Trouble says={trouble} />
        <Button submit label={T.add} disabled={busy} />
      </form>
      <Training store={houseStore} member={me} />
    </>
  )
}

function Data(): React.ReactElement {
  const words = useWords()
  const { run, busy, trouble } = useRun()
  const { house } = useStore(houseStore)
  return (
    <>
      <p className="m-says">{words(T.dataSays)}</p>
      {house?.key && (
        <Panel tone="bone">
          <h2>{words(T.key)}</h2>
          <p>{words(T.keySays)}</p>
          <p className="n-link">{house.key}</p>
          <CopyButton label={T.copy} text={house.key} />
        </Panel>
      )}
      <OpenFile />
      <Trouble says={trouble} />
      <Actions
        main={
          <Button
            main
            label={T.save}
            disabled={busy || !house}
            onClick={() =>
              run(async () => {
                const { name, type, content } = await houseFile(thisDevice, new Date().toISOString())
                saveFile(name, type, content)
              })
            }
          />
        }
      >
        <Button label={T.new} onClick={() => go(href('/house/:part', { part: 'new' }))} />
      </Actions>
    </>
  )
}
