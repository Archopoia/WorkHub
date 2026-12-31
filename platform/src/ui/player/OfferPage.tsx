import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import { said } from '@/core/schema'
import { EXAMPLE_NOTICES } from '@/data/examples'
import { trBoth, type Text } from '@/i18n/text'
import { newJourney } from '@/journey/journey'
import { mayApply } from '@/journey/ledger'
import { noticeFor, type NoticePart } from '@/journey/notice'
import type { Offer } from '@/store/examples'
import { journeyStore } from '@/store/journey'
import { startApplication } from '@/store/post'
import { useLang } from '@/ui/hooks'
import { JobView } from '@/ui/job/JobView'
import { Trouble } from '@/ui/job/Trouble'
import { useRun } from '@/ui/job/useRun'
import { Actions, Button } from '@/ui/kit/Button'
import { go, href } from '@/ui/kit/address'
import { TextField } from '@/ui/kit/Field'
import { Notice } from '@/ui/kit/Notice'
import { Page } from '@/ui/kit/Page'
import { useWords } from '@/ui/kit/words'

const T = {
  apply: { en: 'Apply', fr: 'Postuler' },
  goOn: { en: 'Go on with my application', fr: 'Continuer ma candidature' },
  back: { en: 'Back to the job', fr: 'Revenir à l’offre' },
  first: { en: 'Write your name and tick the line above first.', fr: 'Indiquez d’abord votre nom et cochez la ligne ci-dessus.' },
  name: { en: 'Your name', fr: 'Votre nom' },
  nameSays: { en: '{house} sees it while you play. You can still change it before you send.', fr: '{house} le voit pendant que vous jouez. Vous pourrez encore le changer avant l’envoi.' },
  otherWay: { en: 'Write to {name}, {email}, and say that you would like to apply without the quest. It counts as much.', fr: 'Écrivez à {name}, {email}, et dites que vous souhaitez postuler sans la quête. Cela compte autant.' },
} satisfies Record<string, Text>

/** One open job with the way into its quest: first the job, then what somebody has to know, then the road. */
export function OfferPage({ offer, above }: { offer: Offer; /** Said above everything else, for example where the job came from. */ above?: Text }): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const { house, job } = offer
  const journey = useStore(journeyStore, (s) => s.journey)
  const [reading, setReading] = useState(false)
  useEffect(() => void journeyStore.load(), [])
  const outlook = mayApply(journey ?? newJourney(new Date().toISOString()), job, new Date().toISOString())
  const mine = journey?.candidacies.find((c) => c.job.id === job.id && c.state !== 'withdrawn')
  if (reading) return <Read offer={offer} onBack={() => setReading(false)} />
  return (
    <Page title={said(job.title, lang)} lead={`${house.name}, ${said(job.place, lang)}`}>
      {above && (
        <Notice>
          <p>{words(above)}</p>
        </Notice>
      )}
      <JobView house={house} job={job} />
      {mine ? (
        <Actions main={<Button main label={T.goOn} to={href('/apply/:application', { application: mine.id })} />} />
      ) : (
        <Actions main={<Button main label={T.apply} disabled={!outlook.open} onClick={() => setReading(true)} />} note={outlook.says} />
      )}
    </Page>
  )
}

/** What everybody reads before the first step that counts. */
function Read({ offer: { house, job }, onBack }: { offer: Offer; onBack: () => void }): React.ReactElement {
  const words = useWords()
  const lang = useLang()
  const { run, busy, trouble } = useRun()
  const [seen, setSeen] = useState(false)
  const [other, setOther] = useState(false)
  // Nobody should have to type their name twice.
  const before = useStore(journeyStore, (s) => s.journey?.candidacies.at(-1)?.person.name ?? '')
  const [typed, setTyped] = useState<string | null>(null)
  const name = typed ?? before
  const mayStart = seen && name.trim().length >= 2
  const notice = noticeFor(house, job)
  const start = (): void => run(async () => {
    const id = await startApplication({ house, job }, { edition: notice.edition, on: new Date().toISOString(), lang }, name.trim())
    go(href('/apply/:application', { application: id }))
  })
  useEffect(() => void window.scrollTo(0, 0), [])
  return (
    <Page title={notice.title} lead={`${said(job.title, lang)}, ${house.name}`} picture={null}>
      {house.example && (
        <Notice kind="care">
          <p>{words(EXAMPLE_NOTICES.begin)}</p>
        </Notice>
      )}
      <Lines parts={notice.short} />
      <details className="j-more">
        <summary>{words(notice.more)}</summary>
        <Lines parts={notice.full} />
      </details>
      <TextField label={T.name} help={trBoth(T.nameSays, { house: house.name })} complete="name" most={80} value={name} onChange={setTyped} />
      <label className="j-row">
        <input type="checkbox" checked={seen} onChange={(e) => setSeen(e.target.checked)} />
        <span>{words(notice.read)}</span>
      </label>
      {other && (
        <Notice>
          <p>{words(T.otherWay).replace('{name}', house.contact.name).replace('{email}', house.contact.email)}</p>
        </Notice>
      )}
      <Trouble says={trouble} />
      <Actions main={<Button main label={notice.start} disabled={!mayStart || busy} onClick={start} />} note={mayStart ? undefined : T.first}>
        <Button label={notice.later} onClick={onBack} />
        <Button label={notice.plain} onClick={() => setOther(true)} />
      </Actions>
    </Page>
  )
}

function Lines({ parts }: { parts: readonly NoticePart[] }): React.ReactElement {
  const words = useWords()
  return (
    <div className="j-notice">
      {parts.map((part) => (
        <section key={part.id}>
          <h2>{words(part.name)}</h2>
          {part.says.map((line) => (
            <p key={line.en}>{words(line)}</p>
          ))}
        </section>
      ))}
    </div>
  )
}
