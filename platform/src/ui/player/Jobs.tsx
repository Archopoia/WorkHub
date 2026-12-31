import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { said } from '@/core/schema'
import { EXAMPLE_NOTICES } from '@/data/examples'
import { day, durationFirst, money } from '@/i18n/format'
import type { Text } from '@/i18n/text'
import { facet } from '@/science/taxonomy'
import { boardStore, type OpenJob } from '@/store/board'
import { useLang } from '@/ui/hooks'
import { KeepingNotice } from '@/ui/job/Keeping'
import { CONTRACTS } from '@/ui/job/labels'
import { OpenFile } from '@/ui/job/OpenFile'
import { Actions, Button } from '@/ui/kit/Button'
import { href } from '@/ui/kit/address'
import { Empty } from '@/ui/kit/Empty'
import { TextField } from '@/ui/kit/Field'
import { Landscape } from '@/ui/kit/landscape/Landscape'
import { Notice } from '@/ui/kit/Notice'
import { Page } from '@/ui/kit/Page'
import { Panel } from '@/ui/kit/Panel'
import { useWords } from '@/ui/kit/words'
import '@/ui/job/job.css'

const T = {
  title: { en: 'Open jobs', fr: 'Offres d’emploi' },
  lead: { en: 'Each job is a spring in the desert. Its quest is your application: you play the places, answer a question or two, and send it.', fr: 'Chaque offre est une source dans le désert. Sa quête est votre candidature : vous jouez les lieux, vous répondez à une ou deux questions, et vous envoyez.' },
  find: { en: 'Find a job', fr: 'Chercher une offre' },
  findHelp: { en: 'A trade, a town, a House or a skill.', fr: 'Un métier, une ville, une Maison ou une compétence.' },
  examples: { en: 'All these Houses are invented, so that you can try everything. Nobody receives what you send to them.', fr: 'Toutes ces Maisons sont inventées, pour que vous puissiez tout essayer. Personne ne reçoit ce que vous leur envoyez.' },
  see: { en: 'See the job', fr: 'Voir l’offre' },
  until: { en: 'until {day}', fr: 'jusqu’au {day}' },
  walk: { en: 'Walk into the desert', fr: 'Entrer dans le désert' },
  none: { en: 'No job is open here yet', fr: 'Aucune offre n’est encore ouverte ici' },
  noneSays: { en: 'A job appears as soon as a House opens one, or when you open the link of a job that somebody sent you.', fr: 'Une offre apparaît dès qu’une Maison en ouvre une, ou quand vous ouvrez le lien qu’on vous a envoyé.' },
  nothing: { en: 'No open job has these words', fr: 'Aucune offre ne contient ces mots' },
  nothingSays: { en: 'Try a single word, or take the words away to see every job.', fr: 'Essayez un seul mot, ou effacez-les pour voir toutes les offres.' },
} satisfies Record<string, Text>

const bare = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Whether every word somebody typed stands somewhere in a job, in either language. */
function holds({ house, job }: OpenJob, wanted: string): boolean {
  const both = [job.title, job.place, ...job.needs.map((n) => facet(n.facet).name)].flatMap((p) => (typeof p === 'string' ? [p] : [p.en, p.fr]))
  const text = bare([house.name, house.place, ...both].join(' '))
  return bare(wanted).split(/\s+/).every((word) => text.includes(word))
}

/** '/jobs': every open job in a plain list. */
export default function Jobs(): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const { open, source, trouble, ready } = useStore(boardStore)
  const [wanted, setWanted] = useState('')
  useEffect(() => void boardStore.load(), [])
  const found = open.filter((o) => holds(o, wanted.trim()))
  return (
    <Page title={T.title} lead={T.lead}>
      <KeepingNotice />
      {source === 'examples' && open.length > 0 && (
        <Notice>
          <p>{words(T.examples)}</p>
        </Notice>
      )}
      {trouble && (
        <Notice kind="care">
          <p>{words(trouble)}</p>
        </Notice>
      )}
      {open.length > 0 && <TextField label={T.find} help={T.findHelp} kind="search" value={wanted} onChange={setWanted} />}
      {ready && open.length === 0 && <Empty title={T.none} says={T.noneSays} />}
      {open.length > 0 && found.length === 0 && <Empty title={T.nothing} says={T.nothingSays} />}
      <div className="j-panels">
        {found.map(({ house, job }) => (
          <Panel key={job.id} picture={<Landscape seed={house.id} hour="noon" lush={0.5} />}>
            <h2>{said(job.title, lang)}</h2>
            <p>
              <strong>{house.name}</strong>, {said(job.place, lang)}
            </p>
            {house.example && source !== 'examples' && <p>{words(EXAMPLE_NOTICES.house)}</p>}
            <p>
              {money(job.pay, lang)}. {words(CONTRACTS[job.contract])}, {words(T.until).replace('{day}', day(job.pledge.closesOn, {}, lang))}.
            </p>
            <p>
              {job.needs.map((n) => words(facet(n.facet).name)).join(', ')}. {durationFirst(job.quest.minutes, lang)}.
            </p>
            <Button label={T.see} to={href('/job/:id', { id: job.id })} />
          </Panel>
        ))}
      </div>
      <OpenFile />
      <Actions main={<Button main label={T.walk} to={href('/play')} />} />
    </Page>
  )
}
