import { Suspense, useEffect, useState } from 'react'
import type { AnchorLayer } from '@/game/AnchorLayer'
import { emblemById, type EmblemId } from '@/data/emblems'
import type { BalloonView, ConsoleView, ControlView, PromptView, SheetView, SpotView, TagView } from '@/game/hud'
import type { Input } from '@/engine/input/Input'
import type { Text } from '@/i18n/text'
import { useCover, useHud, usePin, useSmall, useText } from '../hooks'
import { CompassStrip } from './CompassStrip'
import { Icon, type IconName } from './icons'
import './hud.css'

const T = {
  next: { en: 'Next', fr: 'Suite' },
  road: { en: 'Follow the road', fr: 'Suivre la route' },
  stop: { en: 'Stop', fr: 'Arrêter' },
  map: { en: 'Map', fr: 'Carte' },
  journal: { en: 'Journal', fr: 'Journal' },
  menu: { en: 'Menu', fr: 'Menu' },
  close: { en: 'Close', fr: 'Fermer' },
  fold: { en: 'Fold this page away', fr: 'Replier cette page' },
  unfold: { en: 'Open this page', fr: 'Ouvrir cette page' },
  less: { en: 'Less', fr: 'Moins' },
  more: { en: 'More', fr: 'Plus' },
  carrying: { en: 'In your arms:', fr: 'Dans vos bras :' },
  walk: { en: 'Walk', fr: 'Marcher' },
  run: { en: 'Run', fr: 'Courir' },
  use: { en: 'Use, talk', fr: 'Utiliser, parler' },
  skiff: { en: 'Sand-skiff', fr: 'Voile des sables' },
  jump: { en: 'Jump, hold to glide', fr: 'Sauter, tenir pour planer' },
  lens: { en: 'Look closely', fr: 'Observer de près' },
} satisfies Record<string, Text>

const SURE: Text[] = [
  { en: 'a guess', fr: 'au hasard' },
  { en: 'a doubt', fr: 'un doute' },
  { en: 'maybe', fr: 'peut-être' },
  { en: 'likely', fr: 'probable' },
  { en: 'almost sure', fr: 'presque sûr' },
  { en: 'certain', fr: 'certain' },
]

export type SheetKinds = Record<string, React.ComponentType<never>>

export interface PlayHudProps {
  anchors: AnchorLayer
  input: Input
  onPage(page: 'map' | 'journal' | 'pause'): void
  onFollow(): void
  sheets?: SheetKinds
  /** A plain typeface instead of hand lettering. */
  plain?: boolean
  showKeys?: boolean
}

/** Everything drawn over the world while playing. */
export function PlayHud(props: PlayHudProps): React.ReactElement {
  const { anchors } = props
  const mode = useHud((s) => s.mode)
  const prompts = useHud((s) => s.prompts)
  const balloons = useHud((s) => s.balloons)
  const device = useHud((s) => s.device)
  const desk = useHud((s) => s.console)
  const lens = useHud((s) => s.lens)
  const tags = useHud((s) => s.tags)
  const beside = useHud((s) => s.sheet?.dock === 'side')
  return (
    <div className="hud" data-plain={props.plain ?? false} data-mode={mode} data-beside={beside}>
      {lens && <Glass />}
      {tags.map((g) => (
        <Tag key={g.id} anchors={anchors} view={g} />
      ))}
      {mode === 'roam' && prompts.map((p) => <Prompt key={p.id} anchors={anchors} view={p} device={device} />)}
      {desk && <Console anchors={anchors} view={desk} device={device} />}
      {balloons.map((b) => (
        <Balloon key={b.id} anchors={anchors} view={b} device={device} />
      ))}
      <Top {...props} />
      <Captions />
      <Toasts />
      <Choices device={device} />
      <Seals />
      <Carrying />
      {mode === 'roam' && !lens && device === 'touch' && <TouchPad input={props.input} />}
      {mode === 'roam' && !lens && device !== 'touch' && (props.showKeys ?? true) && <Keys />}
      <SheetHost kinds={props.sheets ?? {}} />
      <Curtain />
    </div>
  )
}

function Prompt({ anchors, view, device }: { anchors: AnchorLayer; view: PromptView; device: string }): React.ReactElement {
  const t = useText()
  const ref = usePin<HTMLDivElement>(anchors, view.at)
  return (
    <div ref={ref} className="pin">
      <button type="button" className="prompt" data-near={view.focused} onClick={view.use} aria-label={t(view.label)}>
        <span className="dot">{view.focused && <Icon name={view.kind as IconName} size={23} />}</span>
        {view.focused && (
          <span className="tag">
            {device === 'keyboard' && <span className="key">E</span>} {t(view.label)}
          </span>
        )}
      </button>
    </div>
  )
}

/** An emblem as an inked stamp. */
export function EmblemIcon({ id, size = 22, color = 'currentColor' }: { id: EmblemId; size?: number; color?: string }): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d={emblemById(id).path} fill={color} />
    </svg>
  )
}

function Tag({ anchors, view }: { anchors: AnchorLayer; view: TagView }): React.ReactElement {
  const t = useText()
  const ref = usePin<HTMLDivElement>(anchors, view.at)
  return (
    <div ref={ref} className="pin">
      <span className="tagnote" data-tone={view.tone}>
        {t(view.text)}
      </span>
    </div>
  )
}

function Balloon({ anchors, view, device }: { anchors: AnchorLayer; view: BalloonView; device: string }): React.ReactElement {
  const t = useText()
  const ref = usePin<HTMLDivElement>(anchors, view.at, { clamp: true })
  return (
    <div ref={ref} className="pin">
      <div className="balloon" data-tone={view.tone} onClick={view.next ?? undefined} role={view.next ? 'dialog' : undefined} aria-live="polite">
        {view.speaker && <span className="who">{t(view.speaker)}</span>}
        {t(view.text)}
        {view.next && (
          <button
            type="button"
            className="turn"
            onClick={(e) => {
              e.stopPropagation()
              view.next?.()
            }}
          >
            {device === 'keyboard' ? <span className="key">E</span> : null}
            {t(T.next)}
          </button>
        )}
        {view.tone === 'thought' ? (
          <svg className="tail" width="30" height="24" viewBox="0 0 30 24" aria-hidden="true">
            <circle cx="12" cy="8" r="5" fill="#fffaf0" stroke="#1d1826" strokeWidth="2.4" />
            <circle cx="19" cy="18" r="3" fill="#fffaf0" stroke="#1d1826" strokeWidth="2.2" />
          </svg>
        ) : (
          <svg className="tail" width="30" height="22" viewBox="0 0 30 22" aria-hidden="true">
            <path d="M3 0C5 9 6 14 2 21 14 17 22 9 25 0" fill="#fffaf0" stroke="#1d1826" strokeWidth="2.6" strokeLinejoin="round" />
          </svg>
        )}
      </div>
    </div>
  )
}

/** Buttons along the bottom edge; the camera makes room for them. */
function Dock({ children }: { children: React.ReactNode }): React.ReactElement {
  const ref = useCover<HTMLDivElement>()
  return (
    <div ref={ref} className="dock" role="group">
      {children}
    </div>
  )
}

function Choices({ device }: { device: string }): React.ReactElement | null {
  const t = useText()
  const choice = useHud((s) => s.choice)
  useEffect(() => {
    if (!choice) return
    const onKey = (e: KeyboardEvent): void => {
      const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)
      const option = n ? choice.options[Number(n[1]) - 1] : undefined
      if (option && !option.disabled) choice.pick(option.id)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [choice])
  if (!choice) return null
  const items = choice.options.map((o, i) => (
    <button key={o.id} type="button" className={choice.look === 'cards' ? 'card' : 'line'} data-on={i === choice.index} disabled={o.disabled ?? false} onClick={() => choice.pick(o.id)}>
      {device === 'keyboard' && <span className="key">{i + 1}</span>}
      <span>
        {t(o.label)}
        {o.note && <small>{t(o.note)}</small>}
      </span>
    </button>
  ))
  return (
    <Dock>
      {choice.prompt && <div className="ask">{t(choice.prompt)}</div>}
      {choice.look === 'cards' ? <div className="cards">{items}</div> : items}
    </Dock>
  )
}

function Seals(): React.ReactElement | null {
  const t = useText()
  const seal = useHud((s) => s.seal)
  useEffect(() => {
    if (!seal) return
    const onKey = (e: KeyboardEvent): void => {
      const n = /^(?:Digit|Numpad)([0-5])$/.exec(e.code)
      if (n) seal.answer(Number(n[1]))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [seal])
  if (!seal) return null
  return (
    <Dock>
      <div className="ask">{t(seal.question)}</div>
      <div className="seals">
        {SURE.map((label, n) => (
          <button key={n} type="button" className="sealbtn" data-on={n === seal.index} onClick={() => seal.answer(n)}>
            <svg width="58" height="22" viewBox="0 0 58 22" aria-hidden="true">
              {Array.from({ length: 5 }, (_, i) => (
                <circle key={i} cx={7 + i * 11} cy="11" r="4.600" fill={i < n ? '#c41e3a' : 'none'} stroke="#1d1826" strokeWidth="1.800" />
              ))}
            </svg>
            <small>{t(label)}</small>
          </button>
        ))}
      </div>
    </Dock>
  )
}

function Console({ anchors, view, device }: { anchors: AnchorLayer; view: ConsoleView; device: string }): React.ReactElement {
  const t = useText()
  const small = useSmall()
  const busy = useHud((s) => s.choice !== null || s.seal !== null)
  return (
    <>
      {!small && view.controls.map((c) => <PinnedDial key={c.id} anchors={anchors} view={c} />)}
      {view.spots.map((s) => (
        <SpotMark key={s.id} anchors={anchors} view={s} />
      ))}
      {!busy && (
        <Dock>
          {small && view.controls.length > 0 && (
            <div className="dials">
              {view.controls.map((c) => (
                <Dial key={c.id} view={c} />
              ))}
            </div>
          )}
          <div className="actions">
            {view.actions.map((a) => (
              <button key={a.id} type="button" className="act" data-primary={a.primary} disabled={a.disabled} onClick={a.run}>
                {device === 'keyboard' && a.key && <span className="key">{a.key === 'use' ? 'E' : a.key === 'mark' ? 'G' : 'Esc'}</span>}
                {t(a.label)}
              </button>
            ))}
          </div>
        </Dock>
      )}
    </>
  )
}

/** A dial hanging under the thing it moves. */
function PinnedDial({ anchors, view }: { anchors: AnchorLayer; view: ControlView }): React.ReactElement {
  const ref = usePin<HTMLDivElement>(anchors, view.at, { clamp: true, below: true, margin: 10 })
  return (
    <div ref={ref} className="pin">
      <Dial view={view} />
    </div>
  )
}

function Dial({ view }: { view: ControlView }): React.ReactElement {
  const t = useText()
  const steps = (view.max - view.min) / view.step
  const shown = view.show ? t(view.show(view.value)) : String(view.value)
  return (
    <div className="dial" data-on={view.selected} onPointerDown={view.select}>
      <span className="name">
        {view.emblem && <EmblemIcon id={view.emblem} size={19} />}
        <span>{t(view.label)}</span>
      </span>
      <span className="turnbox">
        <button type="button" className="round" aria-label={`${t(view.label)}: ${t(T.less)}`} disabled={view.value <= view.min} onClick={() => view.change(view.value - view.step)}>
          −
        </button>
        <output>{shown}</output>
        <button type="button" className="round" aria-label={`${t(view.label)}: ${t(T.more)}`} disabled={view.value >= view.max} onClick={() => view.change(view.value + view.step)}>
          +
        </button>
      </span>
      {steps > 12 && (
        <input type="range" aria-label={t(view.label)} min={view.min} max={view.max} step={view.step} value={view.value} onChange={(e) => view.change(Number(e.target.value))} />
      )}
    </div>
  )
}

function SpotMark({ anchors, view }: { anchors: AnchorLayer; view: SpotView }): React.ReactElement {
  const t = useText()
  const ref = usePin<HTMLDivElement>(anchors, view.at)
  return (
    <div ref={ref} className="pin">
      <button type="button" className="spot" data-state={view.state} data-on={view.selected} disabled={view.state === 'locked'} onClick={view.pick} aria-label={t(view.label)}>
        {view.emblem ? <EmblemIcon id={view.emblem} size={19} /> : null}
        {view.badge ?? ''}
        <span className="spot-name">{t(view.label)}</span>
      </button>
    </div>
  )
}

function Top({ onPage, onFollow }: PlayHudProps): React.ReactElement {
  const t = useText()
  const goal = useHud((s) => s.objective)
  const clock = useHud((s) => s.clock)
  const autoWalk = useHud((s) => s.autoWalk)
  const mode = useHud((s) => s.mode)
  const device = useHud((s) => s.device)
  const hint = useHud((s) => s.console?.hint ?? null)
  return (
    <div className="top">
      <div>
        {goal && (
          <div className="goal">
            <p>{t(goal.text)}</p>
            {goal.detail && <small>{t(goal.detail)}</small>}
            {goal.target && mode === 'roam' && (
              <button type="button" className="far" data-on={autoWalk} onClick={onFollow}>
                {device === 'keyboard' ? <span className="key">R</span> : <Icon name="road" size={16} />}
                {autoWalk ? t(T.stop) : t(T.road)} · {goal.distance} m
              </button>
            )}
          </div>
        )}
        {clock && (
          <div className="clock" style={{ '--left': `${Math.round(clock.left * 100)}%` } as React.CSSProperties}>
            {t(clock.label)}
            <i />
          </div>
        )}
      </div>
      {mode === 'roam' ? <CompassStrip /> : hint ? <Hint text={t(hint)} /> : <span />}
      <div className="tools" hidden={mode === 'scene'}>
        <button type="button" className="round" aria-label={t(T.map)} title={t(T.map)} onClick={() => onPage('map')}>
          <Icon name="map" />
        </button>
        <button type="button" className="round" aria-label={t(T.journal)} title={t(T.journal)} onClick={() => onPage('journal')}>
          <Icon name="book" />
        </button>
        <button type="button" className="round" aria-label={t(T.menu)} title={t(T.menu)} onClick={() => onPage('pause')}>
          <Icon name="gear" />
        </button>
      </div>
    </div>
  )
}

function Hint({ text }: { text: string }): React.ReactElement {
  const ref = useCover<HTMLDivElement>()
  return (
    <div ref={ref} className="caption">
      {text}
    </div>
  )
}

function Captions(): React.ReactElement {
  const t = useText()
  const captions = useHud((s) => s.captions)
  return (
    <div className="captions" aria-live="polite">
      {captions.map((c) => (
        <div key={c.id} className="caption">
          {t(c.text)}
        </div>
      ))}
    </div>
  )
}

function Toasts(): React.ReactElement {
  const t = useText()
  const toasts = useHud((s) => s.toasts)
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((c) => (
        <div key={c.id} className="toast">
          <Icon name={c.icon} color={c.color ?? '#1d1826'} />
          {t(c.text)}
        </div>
      ))}
    </div>
  )
}

function Glass(): React.ReactElement {
  const t = useText()
  const note = useHud((s) => s.lensNote)
  return <div className="glass">{note && <p>{t(note)}</p>}</div>
}

function Carrying(): React.ReactElement | null {
  const t = useText()
  const what = useHud((s) => s.carrying)
  if (!what) return null
  return (
    <div className="carrying">
      {t(T.carrying)} {t(what)}
    </div>
  )
}

function Curtain(): React.ReactElement | null {
  const closed = useHud((s) => s.curtain)
  return closed > 0 ? <div className="curtain" style={{ opacity: closed }} /> : null
}

function Keys(): React.ReactElement {
  const t = useText()
  const rows: Array<[string, Text]> = [
    ['W A S D', T.walk],
    ['Shift', T.run],
    ['E', T.use],
    ['F', T.skiff],
    ['Space', T.jump],
    ['C', T.lens],
  ]
  return (
    <div className="keys">
      {rows.map(([k, label]) => (
        <span key={k}>
          <span className="key">{k}</span>
          {t(label)}
        </span>
      ))}
    </div>
  )
}

function TouchPad({ input }: { input: Input }): React.ReactElement {
  const t = useText()
  const hold = (verb: 'jump' | 'lens' | 'skiff' | 'use'): React.HTMLAttributes<HTMLButtonElement> => ({
    onPointerDown: (e) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      input.press(verb)
    },
    onPointerUp: () => input.press(verb, false),
    onPointerCancel: () => input.press(verb, false),
  })
  return (
    <div className="pad">
      <button type="button" className="round" aria-label={t(T.lens)} {...hold('lens')}>
        <Icon name="lens" size={28} />
      </button>
      <button type="button" className="round" aria-label={t(T.skiff)} {...hold('skiff')}>
        <Icon name="skiff" size={28} />
      </button>
      <button type="button" className="round" aria-label={t(T.jump)} {...hold('jump')}>
        <Icon name="jump" size={28} />
      </button>
      <button type="button" className="round" data-main="true" aria-label={t(T.use)} {...hold('use')}>
        <Icon name="hand" size={28} />
      </button>
    </div>
  )
}

function SheetHost({ kinds }: { kinds: SheetKinds }): React.ReactElement | null {
  const sheet = useHud((s) => s.sheet)
  if (!sheet) return null
  return <Sheet sheet={sheet} kinds={kinds} />
}

function Sheet({ sheet, kinds }: { sheet: SheetView; kinds: SheetKinds }): React.ReactElement {
  const t = useText()
  const [folded, setFolded] = useState(false)
  const Body = kinds[sheet.kind] as React.ComponentType<Record<string, unknown>> | undefined
  const side = sheet.dock === 'side'
  return (
    <div className="sheet-wrap" data-dock={sheet.dock} data-folded={side && folded}>
      {side && (
        <button type="button" className="round fold" aria-expanded={!folded} aria-label={t(folded ? T.unfold : T.fold)} title={t(folded ? T.unfold : T.fold)} onClick={() => setFolded(!folded)}>
          <Icon name="book" size={21} />
        </button>
      )}
      <Leaf title={t(sheet.title)} hidden={side && folded} beside={side}>
        <Suspense>{Body ? <Body {...sheet.props} /> : null}</Suspense>
        {sheet.close && (
          <button type="button" className="round close" aria-label={t(T.close)} onClick={sheet.close}>
            ×
          </button>
        )}
      </Leaf>
    </div>
  )
}

function Leaf({ title, hidden, beside, children }: { title: string; hidden: boolean; beside: boolean; children: React.ReactNode }): React.ReactElement {
  const cover = useCover<HTMLDivElement>()
  return (
    <div ref={beside ? cover : undefined} className="sheet" role="dialog" aria-label={title} hidden={hidden}>
      <h2>{title}</h2>
      {children}
    </div>
  )
}
