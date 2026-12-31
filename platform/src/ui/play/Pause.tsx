import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { hud } from '@/game/hud'
import type { Text } from '@/i18n/text'
import type { Notice } from '@/journey/notice'
import type { Station } from '@/stations/contract'
import { useText } from '../hooks'
import { Actions, Button } from '../kit/Button'
import { Caption } from '../kit/Caption'
import { Dialog } from '../kit/Dialog'
import { Panel, Strip } from '../kit/Panel'
import { useWords } from '../kit/words'
import { HandsTable } from './HandsTable'
import { useHud } from './hooks'
import { usePadOnPage } from './padOnPage'
import { SettingsCards } from './SettingsCards'
import './pause.css'

export const PAUSE = {
  title: { en: 'Paused', fr: 'En pause' },
  lead: { en: 'The world stands still, and its clock with it. Take the time you need.', fr: 'Le monde s’est arrêté, et son horloge avec lui. Prenez le temps qu’il vous faut.' },
  resume: { en: 'Go on', fr: 'Continuer' },
  key: { en: 'The Esc key goes on as well.', fr: 'La touche Échap continue aussi.' },
  noted: { en: 'What is noted here', fr: 'Ce qui est noté ici' },
  writing: { en: 'Plume is writing. What your hands do in this place is being noted now.', fr: 'Plume écrit. Ce que vos mains font dans ce lieu est noté en ce moment.' },
  resting: { en: 'Plume is not writing. Nothing you do now is noted. When Plume sits down here, it is about this:', fr: 'Plume n’écrit pas. Rien de ce que vous faites maintenant n’est noté. Quand Plume se pose ici, il s’agit de ceci :' },
  open: { en: 'Out here nothing is noted. Plume sits down and writes in the places of your quest, for as long as something counts there.', fr: 'Ici, dehors, rien n’est noté. Plume se pose et écrit dans les lieux de votre quête, tant que quelque chose y compte.' },
  plume: { en: 'Plume:', fr: 'Plume :' },
  task: { en: 'Read the task in writing', fr: 'Lire la tâche par écrit' },
  said: { en: 'Said a moment ago', fr: 'Ce qui vient d’être dit' },
  who: { en: '{who}:', fr: '{who} :' },
  silent: { en: 'Nobody has said anything yet.', fr: 'Personne n’a encore rien dit.' },
  earlier: { en: 'What was said before that', fr: 'Ce qui a été dit avant' },
  plainTitle: { en: 'This place as a plain page', fr: 'Ce lieu en page simple' },
  plain: { en: 'The same tasks with text, tables and buttons, without the game. They count the same, and no House is told.', fr: 'Les mêmes tâches avec du texte, des tableaux et des boutons, sans le jeu. Elles comptent autant, et aucune Maison n’en sait rien.' },
  toPlain: { en: 'Change to the plain page', fr: 'Passer à la page simple' },
  mirror: { en: 'What I can do', fr: 'Ce que je sais faire' },
  stop: { en: 'Stop here', fr: 'S’arrêter là' },
  stopping: { en: 'Stop here?', fr: 'S’arrêter là ?' },
  yes: { en: 'Yes, stop here', fr: 'Oui, m’arrêter' },
  no: { en: 'No, go on', fr: 'Non, continuer' },
  staysCounted: { en: 'What you did so far stays and counts, with less certainty; how far you have got in this place does not stay.', fr: 'Ce que vous avez fait reste et compte, avec moins de certitude ; l’état où vous laissez ce lieu, lui, ne reste pas.' },
  staysFree: { en: 'Nothing is being noted now, so no result changes; how far you have got in this place does not stay.', fr: 'Rien n’est noté en ce moment, donc aucun résultat ne change ; l’état où vous laissez ce lieu, lui, ne reste pas.' },
  staysOpen: { en: 'All you did and found stays on this device; only the spot where you stand is not kept.', fr: 'Tout ce que vous avez fait et trouvé reste sur cet appareil ; seul l’endroit où vous êtes n’est pas gardé.' },
} satisfies Record<string, Text>

/** Said before somebody leaves: what stays and what does not. */
export function whatStays(inPlace: boolean, counted: boolean): Text {
  if (!inPlace) return PAUSE.staysOpen
  return counted ? PAUSE.staysCounted : PAUSE.staysFree
}

/** Lines of a conversation that are read at once; the ones before wait behind a press. */
const LAST = 4

export interface PausePageProps {
  /** The place somebody is in; null in the open land. */
  station: Station | null
  /** The set of rules the place was dealt with. */
  family: number
  /** What is done here is noted right now. */
  counted: boolean
  /** What was said about the application one is travelling for, whole and in writing. */
  notice?: Notice | null
  onResume(): void
  /** Goes on with this place on the page without a world; null where there is no such page. */
  onPlain: (() => void) | null
  onLeave(): void
  /** Shows the person their own skills. */
  onMirror(): void
}

/**
 * The page behind Escape. The world stands still behind it and is seen through a window in the
 * paper. It says what is noted, has the task in writing, what was said, what the hands can do and
 * every setting; whoever opened it finds the way on at the lower right, always at the same spot.
 */
export function PausePage({ station, family, counted, notice = null, onResume, onPlain, onLeave, onMirror }: PausePageProps): React.ReactElement {
  const words = useWords()
  const id = useId()
  const box = useRef<HTMLDialogElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const stop = useRef<HTMLSpanElement>(null)
  const [leaving, setLeaving] = useState(false)
  const device = useHud((s) => s.device)
  // Closed while it still stands in the document, it gives the focus back.
  useLayoutEffect(() => {
    const page = box.current
    page?.showModal()
    // The title takes the focus, so that it is read out and no key that is still down presses anything.
    // Somebody with a gamepad starts on the main button: the lower button goes on, the cross goes from there.
    const main = page?.querySelector<HTMLElement>('.k-main')
    ;(hud.getState().device === 'gamepad' && main ? main : title.current)?.focus({ preventScroll: true })
    // The question on top may be closed by the browser itself, with the way back of a phone.
    const answered = (e: Event): void => {
      if (e.target !== page) setLeaving(false)
    }
    page?.addEventListener('close', answered, true)
    return () => {
      page?.removeEventListener('close', answered, true)
      page?.close()
    }
  }, [])
  // Whoever does not stop after all is back on the button that asked.
  const asked = useRef(false)
  useEffect(() => {
    if (asked.current && !leaving) stop.current?.querySelector('button')?.focus({ preventScroll: true })
    asked.current = leaving
  }, [leaving])
  const close = (): void => box.current?.close()
  const stay = (): void => setLeaving(false)
  usePadOnPage(box, leaving ? stay : close)
  const rule = station?.rule[family]
  return (
    <dialog
      ref={box}
      className="pause"
      aria-labelledby={`${id}-title`}
      aria-describedby={`${id}-lead`}
      onClose={() => {
        // The browser reports it a moment later, when it may be open anew.
        if (box.current && !box.current.open) onResume()
      }}
    >
      <header className="pause-paper">
        <div className="pause-in">
          <h1 ref={title} id={`${id}-title`} tabIndex={-1}>
            {words(PAUSE.title)}
          </h1>
          <p id={`${id}-lead`}>{words(PAUSE.lead)}</p>
        </div>
      </header>
      <div className="pause-window" aria-hidden="true">
        <div className="k-frame" />
      </div>
      <div className="pause-paper pause-rest">
        <div className="pause-in">
          <Strip split="1 1">
            <Panel tone={counted ? 'lemon' : 'bone'}>
              <h2>{words(PAUSE.noted)}</h2>
              <p>{words(station ? (counted ? PAUSE.writing : PAUSE.resting) : PAUSE.open)}</p>
              {station && <Caption who={PAUSE.plume}>{station.notice}</Caption>}
              {rule && (
                <details className="pause-more">
                  <summary>{words(PAUSE.task)}</summary>
                  <p>{words(rule)}</p>
                </details>
              )}
            </Panel>
            <Said />
          </Strip>
          <HandsTable device={device} />
          <SettingsCards device={device} />
          {notice && (
            <details className="pause-more">
              <summary>{words(notice.title)}</summary>
              {[...notice.short, ...notice.full].map((part) => (
                <section key={part.id}>
                  <h3>{words(part.name)}</h3>
                  {part.says.map((line) => (
                    <p key={line.en}>{words(line)}</p>
                  ))}
                </section>
              ))}
            </details>
          )}
          {onPlain && (
            <section className="pause-plain">
              <h2>{words(PAUSE.plainTitle)}</h2>
              <p>{words(PAUSE.plain)}</p>
              <div>
                <Button label={PAUSE.toPlain} onClick={onPlain} />
              </div>
            </section>
          )}
          <Actions main={<Button main label={PAUSE.resume} onClick={close} />} {...(device === 'keyboard' ? { note: PAUSE.key } : {})}>
            <Button label={PAUSE.mirror} onClick={onMirror} />
            <span ref={stop}>
              <Button label={PAUSE.stop} onClick={() => setLeaving(true)} />
            </span>
          </Actions>
        </div>
      </div>
      {leaving && (
        <Dialog title={PAUSE.stopping} back={PAUSE.no} onClose={stay} main={<Button main label={PAUSE.yes} onClick={onLeave} />}>
          <p>{words(whatStays(station !== null, counted))}</p>
        </Dialog>
      )}
    </dialog>
  )
}

/** What people said, for reading it again in the order in which it was said. */
function Said(): React.ReactElement {
  const words = useWords()
  const t = useText()
  const said = useHud((s) => s.said)
  const lines = (from: number, to?: number): React.ReactElement[] =>
    said.slice(from, to).map((line, i) => (
      <Caption key={i} who={t(PAUSE.who, { who: line.speaker })}>
        {line.text}
      </Caption>
    ))
  return (
    <Panel>
      <h2>{words(PAUSE.said)}</h2>
      {said.length === 0 && <p>{words(PAUSE.silent)}</p>}
      {said.length > LAST && (
        <details className="pause-more">
          <summary>{words(PAUSE.earlier)}</summary>
          {lines(0, -LAST)}
        </details>
      )}
      {lines(-LAST)}
    </Panel>
  )
}
