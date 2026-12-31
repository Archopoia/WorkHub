import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import type { StationRecord } from '@/game/StageRunner'
import type { Tale } from '@/game/stage'
import { lang } from '@/i18n/text'
import type { Reading } from '@/science/evidence'
import { graspOf, withGrasp } from '@/stations/common'
import type { Deal, PlainProps, Station, Timed } from '@/stations/contract'
import { useText } from '@/ui/hooks'
import './plain.css'

const T = {
  pause: { en: 'Pause', fr: 'Pause' },
  resume: { en: 'Resume', fr: 'Reprendre' },
  paused: { en: 'Paused. Take the time you need.', fr: 'En pause. Prenez le temps qu’il vous faut.' },
  leave: { en: 'Stop here', fr: 'S’arrêter là' },
  leaving: { en: 'What you did so far counts, with less certainty. Stop here?', fr: 'Ce que vous avez fait compte, avec moins de certitude. S’arrêter là ?' },
  yes: { en: 'Yes, stop here', fr: 'Oui, m’arrêter' },
  no: { en: 'No, go on', fr: 'Non, continuer' },
  progress: { en: 'Progress', fr: 'Avancement' },
  loading: { en: 'One moment…', fr: 'Un instant…' },
}

/**
 * One visit to one station as a page. Same deal, same rules, same record as in the world,
 * so that nobody has to play a game to be seen fairly.
 */
export function PlainVisit({ station, deal, tale, familiar, counts, known = false, watch, onDone }: { station: Station; deal: Deal; tale: Tale; familiar: number; counts: boolean; /** The person has proven on an earlier visit that they know this set of rules. */ known?: boolean; /** Has the visit confirmed by somebody else while it is being played. */ watch?: (actions: () => readonly unknown[]) => () => void; onDone: (record: StationRecord, reading: Reading) => void }): React.ReactElement {
  const t = useText()
  const form = useMemo(() => station.rules.deal(deal), [station, deal])
  const [state, setState] = useState(() => station.rules.begin(form))
  const [Page, setPage] = useState<ComponentType<PlainProps<unknown, unknown, unknown>> | null>(null)
  const [paused, setPaused] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const now = useRef(state)
  const record = useRef<Timed<unknown>[]>([])
  const time = useRef({ at: new Date().toISOString(), spent: 0, since: performance.now(), began: performance.now() })
  const finished = useRef(false)
  const proven = useRef<boolean | null>(null)

  useEffect(() => {
    let mounted = true
    void station.plain().then((c) => mounted && setPage(() => c))
    return () => {
      mounted = false
    }
  }, [station])

  const watching = useRef(watch)
  useEffect(() => watching.current?.(() => record.current), [])

  const clock = (): number => time.current.spent + (paused ? 0 : (performance.now() - time.current.since) / 1000)
  const pause = (on: boolean): void => {
    if (on) time.current.spent += (performance.now() - time.current.since) / 1000
    else time.current.since = performance.now()
    setPaused(on)
  }
  const end = (): void => {
    if (finished.current) return
    finished.current = true
    const { rules } = station
    const grasp = graspOf(known, proven.current)
    onDone(
      {
        station: station.id, edition: station.edition, deal, familiar, counts: counts && grasp !== 'missed', way: 'plain', at: time.current.at,
        seconds: Math.round(clock() * 10) / 10,
        finished: rules.over(form, now.current),
        dose: rules.progress(form, now.current),
        actions: record.current,
        conditions: { frameTime: 0, device: 'keyboard', lang: lang(), away: Math.max(0, Math.round((performance.now() - time.current.began) / 1000 - clock())), ...(grasp ? { grasp } : {}) },
      },
      withGrasp(rules.read(form, record.current), grasp),
    )
  }
  const act = (action: unknown): unknown => {
    const at = Math.round(clock() * 1000) / 1000
    const next = station.rules.act(form, now.current, action, at)
    if (next !== now.current) record.current.push({ t: at, a: action })
    now.current = next
    setState(next)
    return next
  }
  const over = station.rules.over(form, state)

  return (
    <section className="plain">
      <div className="bar">
        <label>
          {t(T.progress)} <progress max={1} value={station.rules.progress(form, state)} />
        </label>
        <span>
          <button type="button" className="act" onClick={() => pause(!paused)}>
            {t(paused ? T.resume : T.pause)}
          </button>
          <button type="button" className="act" onClick={() => setLeaving(true)}>
            {t(T.leave)}
          </button>
        </span>
      </div>
      {leaving && !over && (
        <div className="notice" role="alertdialog" aria-label={t(T.leave)}>
          <p>{t(T.leaving)}</p>
          <button type="button" className="act" onClick={end}>
            {t(T.yes)}
          </button>
          <button type="button" className="act primary" onClick={() => setLeaving(false)}>
            {t(T.no)}
          </button>
        </div>
      )}
      <h1>{t(station.name)}</h1>
      <p>{t(station.pitch)}</p>
      <p className="notice">{t(station.notice)}</p>
      {paused && <p>{t(T.paused)}</p>}
      {!Page && <p>{t(T.loading)}</p>}
      {Page && (
        <div data-plain="open" hidden={paused}>
          <Page form={form} state={state} act={act} clock={clock} tale={tale} known={known} proven={(ok) => (proven.current ??= ok)} />
        </div>
      )}
      {over && (
        <button type="button" className="act primary" onClick={end}>
          {t({ en: 'Finish', fr: 'Terminer' })}
        </button>
      )}
    </section>
  )
}
