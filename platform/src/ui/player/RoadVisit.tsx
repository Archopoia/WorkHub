import { useState } from 'react'
import { said } from '@/core/schema'
import { trBoth, type Text } from '@/i18n/text'
import { choose, reusable, reuse, settleStop, type NextStop } from '@/journey/candidacy'
import { NIGHTS } from '@/journey/keepsakes'
import { keepVisit, termsFor } from '@/journey/ledger'
import type { Candidacy, Journey } from '@/journey/model'
import { placeCard } from '@/quests/catalogue'
import { STORIES } from '@/quests/stories'
import { station } from '@/stations'
import { journeyStore } from '@/store/journey'
import { mailbox } from '@/store/mailbox'
import { Trouble } from '@/ui/job/Trouble'
import { useRun } from '@/ui/job/useRun'
import { Actions, Button } from '@/ui/kit/Button'
import { Caption } from '@/ui/kit/Caption'
import { Notice } from '@/ui/kit/Notice'
import { Panel } from '@/ui/kit/Panel'
import { PlacePicture } from '@/ui/kit/PlacePicture'
import { useWords } from '@/ui/kit/words'
import { PlainVisit } from '@/ui/plain/PlainVisit'

const T = {
  night: { en: 'Night has fallen, and the camp is up. Which way shall the water take tomorrow? There is no right answer.', fr: 'La nuit est tombée, et le camp est monté. Par où passera l’eau demain ? Il n’y a pas de bonne réponse.' },
  again: { en: 'You have been here before', fr: 'Vous connaissez déjà ce lieu' },
  open: { en: 'Let that visit answer', fr: 'Laisser cette visite répondre' },
  play: { en: 'Play it again', fr: 'Rejouer ce lieu' },
  enter: { en: 'Enter on paper', fr: 'Entrer sur papier' },
  notCounted: { en: 'Nothing could be counted on this visit. You can play the place again with the same tasks, or go on: the House then reads that nothing was measured here, and nothing else.', fr: 'Rien n’a pu être compté pendant cette visite. Vous pouvez rejouer ce lieu avec les mêmes tâches, ou continuer : la Maison lira alors que rien n’a été mesuré ici, et rien d’autre.' },
  goOn: { en: 'Go on without it', fr: 'Continuer sans' },
} satisfies Record<string, Text>

const now = (): string => new Date().toISOString()

/**
 * The next place of a road, crossed on paper: the same tasks, the same rules and the same record as
 * in the world. The night before it and an earlier visit that could answer are settled first.
 * `beside` is shown next to the way in, for example the door to the world.
 */
export function RoadVisit({ journey, candidacy, next, beside }: { journey: Journey; candidacy: Candidacy; next: NextStop; beside?: React.ReactNode }): React.ReactElement {
  const words = useWords()
  const { run, busy, trouble } = useRun()
  const [inside, setInside] = useState(false)
  const [closedGate, setClosedGate] = useState(false)
  const [uncounted, setUncounted] = useState<string | null>(null)
  const { id, job, house, road, choice } = candidacy
  const { index, stop, leg } = next
  const place = placeCard(stop.station)
  const story = STORIES[road.story]

  if (inside) {
    const terms = termsFor(journey, stop.station, leg.deal, now())
    const act = index === 0 ? 'first' : index === job.quest.stops.length - 1 ? 'last' : 'middle'
    return (
      <PlainVisit
        station={station(stop.station)}
        deal={leg.deal}
        tale={{ house: { en: house.name, fr: house.name }, role: { en: said(job.title, 'en'), fr: said(job.title, 'fr') }, act, seed: leg.deal.seed }}
        familiar={terms.familiar}
        counts={terms.counts}
        known={terms.known}
        watch={(actions) => mailbox.watch(candidacy, leg, actions)}
        onDone={(record, reading) => {
          setInside(false)
          window.scrollTo(0, 0)
          run(async () => {
            let left: string | null = null
            await journeyStore.change((j) => {
              const kept = keepVisit(j, record, reading, 'apply', id)
              const made = kept.visits.find((v) => v.startedOn === record.at && v.station === record.station)
              left = made && !made.counted ? made.id : null
              return made?.counted ? settleStop(kept, id, made.id) : kept
            })
            setUncounted(left)
          })
        }}
      />
    )
  }

  if (next.night && !choice && road.nightAfter > 0)
    return (
      <Panel tone="lavender">
        <Caption who={story.witness}>{story.night}</Caption>
        <p>{words(T.night)}</p>
        <div className="j-row">
          {NIGHTS[road.story].ways.map((way) => (
            <Button key={way.id} label={way.say} disabled={busy} onClick={() => run(() => journeyStore.change((j) => choose(j, id, way.id)))} />
          ))}
        </div>
        <Trouble says={trouble} />
      </Panel>
    )

  const offer = uncounted || closedGate ? null : reusable(journey, id, now())
  return (
    <>
      <Panel picture={<PlacePicture station={stop.station} />} caption={index === 0 ? story.opening : undefined}>
        <h2>{words(place.name)}</h2>
        <p>{words(place.pitch)}</p>
        <p>{words(place.notice)}</p>
      </Panel>
      {uncounted && (
        <Notice kind="care">
          <p>{words(T.notCounted)}</p>
          <Button label={T.goOn} disabled={busy} onClick={() => run(() => journeyStore.change((j) => settleStop(j, id, uncounted)))} />
        </Notice>
      )}
      <Trouble says={trouble} />
      {offer ? (
        <>
          <Notice title={T.again}>
            <p>{words(offer.says)}</p>
          </Notice>
          <Actions main={<Button main label={T.open} disabled={busy} onClick={() => run(() => journeyStore.change((j) => reuse(j, id, offer.visit.id, now())))} />}>
            <Button label={T.play} onClick={() => setClosedGate(true)} />
          </Actions>
        </>
      ) : (
        <Actions main={<Button main label={uncounted ? T.play : T.enter} disabled={busy} onClick={() => setInside(true)} />} note={termsFor(journey, stop.station, leg.deal, now()).why ?? trBoth({ en: 'Place {n} of {all}', fr: 'Lieu {n} sur {all}' }, { n: index + 1, all: job.quest.stops.length })}>
          {beside}
        </Actions>
      )}
    </>
  )
}
