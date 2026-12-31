import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useStore } from 'zustand'
import { trBoth, type Text } from '@/i18n/text'
import { newJourney } from '@/journey/journey'
import { playerSheet } from '@/journey/sheet'
import type { VisitRecord } from '@/journey/model'
import { placeCard } from '@/quests/catalogue'
import { facet } from '@/science/taxonomy'
import { journeyStore } from '@/store/journey'
import { Compass } from '../kit/compass/Compass'
import { useWords } from '../kit/words'
import { Key } from './Controls'
import './self.css'

const T = {
  title: { en: 'What your visits have shown', fr: 'Ce que vos visites ont montré' },
  last: { en: '{place}: what we noticed', fr: '{place} : ce que nous avons remarqué' },
  practice: { en: 'This visit is not part of your results.', fr: 'Cette visite ne fait pas partie de vos résultats.' },
  close: { en: 'Back to the world', fr: 'Retour au monde' },
} satisfies Record<string, Text>

/** Keys that lead back to the world. */
const BACK = new Set(['KeyE', 'Enter', 'Space', 'Escape'])

/** The person's own skills on the water of the pool: the compass and what it is based on. The world stands still behind it. */
export function SelfSheet({ onClose }: { onClose(): void }): React.ReactElement {
  const words = useWords()
  const journey = useStore(journeyStore, (s) => s.journey)
  const sheet = useMemo(() => playerSheet(journey ?? newJourney(new Date().toISOString())), [journey])
  const last = journey?.visits.at(-1)
  const box = useRef<HTMLDialogElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useLayoutEffect(() => {
    const page = box.current
    page?.showModal()
    return () => page?.close()
  }, [])
  useEffect(() => {
    const heard = (e: KeyboardEvent): void => {
      // A skill that has the focus is chosen with these keys.
      const chooses = e.code !== 'KeyE' && e.code !== 'Escape' && e.target !== box.current
      if (e.repeat || chooses || !BACK.has(e.code)) return
      e.preventDefault()
      close.current()
    }
    window.addEventListener('keydown', heard)
    return () => window.removeEventListener('keydown', heard)
  }, [])
  return (
    <dialog ref={box} className="self" tabIndex={-1} aria-label={words(T.title)} onCancel={(e) => e.preventDefault()}>
      <div className="self-in">
        {/* First, so that it has the focus: a skill that has it looks as if somebody had chosen it. */}
        <button type="button" aria-label={words(T.close)} onClick={onClose}>
          <Key code="KeyE" />
        </button>
        <Compass skills={sheet.facets} />
        {last ? <LastVisit visit={last} /> : <p>{words(sheet.says)}</p>}
      </div>
    </dialog>
  )
}

/** What was counted on the newest visit, skill by skill. If it does not speak for the person, it says why. */
function LastVisit({ visit }: { visit: VisitRecord }): React.ReactElement {
  const words = useWords()
  const { facts, flags } = visit.reading
  const slow = flags.find((f) => f.id === 'slow-machine')
  return (
    <section className="self-last">
      <h2>{words(trBoth(T.last, { place: placeCard(visit.station).name }))}</h2>
      {!visit.counted && <p>{words(slow?.text ?? T.practice)}</p>}
      <dl>
        {[...new Set(facts.map((f) => f.facet))].map((id) => (
          <div key={id}>
            <dt>{words(facet(id).name)}</dt>
            {facts.filter((f) => f.facet === id).map((f) => (
              <dd key={f.text.en}>{words(f.text)}</dd>
            ))}
          </div>
        ))}
      </dl>
    </section>
  )
}
