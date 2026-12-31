import { useEffect, useRef } from 'react'
import type { Input, InputDevice } from '@/engine/input/Input'
import type { AnchorLayer } from '@/game/AnchorLayer'
import type { HintView, HudState, WordsView } from '@/game/hud'
import type { Text } from '@/i18n/text'
import { useText } from '../hooks'
import { Key, Mouse, Pad, type MousePart } from './Controls'
import { useHud, usePin, useSettings } from './hooks'
import { Icon } from './icons'
import './hud.css'

/** What the buttons are called, and what the world is to somebody who cannot see it. */
export const OVER = {
  world: { en: 'The world. The Escape key opens a page that says in writing what is going on here.', fr: 'Le monde. La touche Échap ouvre une page qui dit par écrit ce qui se passe ici.' },
  pause: { en: 'Pause', fr: 'Pause' },
  use: { en: 'Hands', fr: 'Mains' },
  call: { en: 'Leave an animal here, hold to whistle for all', fr: 'Laisser un animal ici, tenir pour siffler tout le troupeau' },
  whistle: { en: 'Whistle for all the animals', fr: 'Siffler tout le troupeau' },
  skiff: { en: 'Sand-skiff', fr: 'Voile des sables' },
  jump: { en: 'Jump, hold to glide', fr: 'Sauter, tenir pour planer' },
  lens: { en: 'Spyglass', fr: 'Longue-vue' },
  said: { en: '{who}: {what}', fr: '{who} : {what}' },
} satisfies Record<string, Text>

const CODES: Record<HintView['key'], string> = { use: 'KeyE', call: 'KeyQ', lens: 'KeyC', skiff: 'KeyF', jump: 'Space' }
/** The same for a mouse alone. */
const BUTTONS: Record<HintView['key'], MousePart> = { use: 'right', call: 'wheel', lens: 'left', skiff: 'forth', jump: 'back' }
/** Which of the four round buttons of a gamepad: right, down, left, up. The spyglass lies under the left shoulder. */
const PAD_BUTTON: Record<Exclude<HintView['key'], 'lens'>, number> = { use: 2, call: 0, skiff: 3, jump: 1 }
/** The buttons for a thumb. The hands come last and are the biggest. */
const ROUND = ['lens', 'skiff', 'call', 'whistle', 'jump', 'use'] as const

export interface PlayHudProps {
  anchors: AnchorLayer
  input: Input
  onPause(): void
}

/** The little that is drawn over the world: a key beside something new, buttons on touch screens, words for those who asked for them. */
export function PlayHud({ anchors, input, onPause }: PlayHudProps): React.ReactElement {
  const t = useText()
  const mode = useHud((s) => s.mode)
  const device = useHud((s) => s.device)
  const hint = useHud((s) => s.hint)
  const words = useHud((s) => s.words)
  const lens = useHud((s) => s.lens)
  const last = useHud((s) => s.said[s.said.length - 1])
  const { latch, buttons } = useSettings()
  const playing = mode === 'play'
  const pad = device === 'touch' || buttons
  const world = t(OVER.world)
  useEffect(() => {
    input.latch = latch
  }, [input, latch])
  useEffect(() => input.describe(world), [input, world])
  useBreaks(input, playing, onPause)
  useWayBack(mode, onPause)
  return (
    <div className="hud" data-mode={mode} onContextMenu={(e) => e.preventDefault()}>
      {lens && <div className="glass" />}
      {playing && hint && !pad && <Hint anchors={anchors} hint={hint} device={device} mouse={input.mouseAlone} />}
      {playing && pad && <TouchPad input={input} wanted={hint?.key ?? null} whistle={latch} />}
      {mode !== 'title' && (
        <button type="button" className="round corner" data-always={pad} aria-label={t(OVER.pause)} onMouseDown={keepFocus} onTouchEnd={(e) => lifted(e) && onPause()} onClick={onPause}>
          <Icon name="pause" size={24} />
        </button>
      )}
      {playing && words.map((w) => <Words key={w.id} anchors={anchors} view={w} />)}
      <div className="visually-hidden" aria-live="polite">
        {last && t(OVER.said, { who: last.speaker, what: last.text })}
      </div>
      <Curtain />
    </div>
  )
}

/** Keys go on belonging to the world after a button was pressed with a mouse or a finger. */
const keepFocus = (e: React.MouseEvent): void => e.preventDefault()

/**
 * Whether a finger was lifted from the button it had touched. Browsers make no click of that as long
 * as another finger is down, on the stick for example; where they would make one it is spared, or it
 * would meet the page that has just opened under the finger.
 */
function lifted(e: React.TouchEvent): boolean {
  const { left, right, top, bottom } = e.currentTarget.getBoundingClientRect()
  const finger = e.changedTouches[0]
  if (!finger) return false
  if (e.cancelable) e.preventDefault()
  const { clientX: x, clientY: y } = finger
  return x > left - 8 && x < right + 8 && y > top - 8 && y < bottom + 8
}

/**
 * Opens the pause page for the key that is made for it, and for somebody who turns to another window
 * or another tab: nothing goes on without them, and nobody comes back into the middle of something.
 */
function useBreaks(input: Input, playing: boolean, onPause: () => void): void {
  const pause = useRef(onPause)
  pause.current = onPause
  useEffect(
    () =>
      input.onVerb((verb) => {
        if (verb === 'back') pause.current()
      }),
    [input],
  )
  useEffect(() => {
    if (!playing) return
    const away = (): void => pause.current()
    const look = (): void => {
      if (document.hidden) away()
    }
    window.addEventListener('blur', away)
    document.addEventListener('visibilitychange', look)
    return () => {
      window.removeEventListener('blur', away)
      document.removeEventListener('visibilitychange', look)
    }
  }, [playing])
}

/** Marks the step of the browser's history that lies between the world and the page before it. */
const MARK = 'playing'
const marked = (): boolean => (window.history.state as Record<string, unknown> | null)?.[MARK] === true

/**
 * The way back of the browser is easily taken by accident: a thumb that steers swipes in from the
 * edge of a phone. It opens the pause page first. From there it leads out.
 */
function useWayBack(mode: HudState['mode'], onPause: () => void): void {
  const now = useRef({ mode, onPause })
  now.current = { mode, onPause }
  useEffect(() => {
    if (mode === 'play' && !marked()) window.history.pushState({ ...window.history.state, [MARK]: true }, '')
  }, [mode])
  useEffect(() => {
    const { hash } = window.location
    const back = (): void => {
      if (window.location.hash !== hash || marked()) return
      if (now.current.mode === 'play') now.current.onPause()
      else window.history.back()
    }
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])
}

function Hint({ anchors, hint, device, mouse }: { anchors: AnchorLayer; hint: HintView; device: InputDevice; mouse: boolean }): React.ReactElement {
  const ref = usePin<HTMLDivElement>(anchors, hint.at, { clamp: true, margin: 28 })
  const { key, hold } = hint
  return (
    <div ref={ref} className="pin" aria-hidden="true">
      {device === 'gamepad' ? (
        key === 'lens' ? (
          <Pad parts={['leftShoulder']} />
        ) : (
          <svg className="control" data-hold={hold} width="44" height="44" viewBox="0 0 44 44">
            {[
              [36, 22],
              [22, 36],
              [8, 22],
              [22, 8],
            ].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={i === PAD_BUTTON[key] ? 7 : 5} data-on={i === PAD_BUTTON[key]} />
            ))}
          </svg>
        )
      ) : mouse ? (
        <Mouse part={BUTTONS[key]} hold={hold} />
      ) : (
        <Key code={CODES[key]} hold={hold} blank={key === 'jump'} />
      )}
    </div>
  )
}

function Words({ anchors, view }: { anchors: AnchorLayer; view: WordsView }): React.ReactElement {
  const t = useText()
  const ref = usePin<HTMLDivElement>(anchors, view.at, { clamp: true, margin: 18 })
  return (
    <div ref={ref} className="pin">
      <p className="words">
        <strong>{t(view.speaker)}</strong> {t(view.text)}
      </p>
    </div>
  )
}

function Curtain(): React.ReactElement | null {
  const curtain = useHud((s) => s.curtain)
  return curtain > 0 ? <div className="curtain" style={{ opacity: curtain }} /> : null
}

/** Round buttons under the right thumb. */
function TouchPad({ input, wanted, whistle }: { input: Input; wanted: HintView['key'] | null; whistle: boolean }): React.ReactElement {
  const t = useText()
  const ready = useHud((s) => s.ready)
  return (
    <div className="pad">
      {ROUND.filter((verb) => whistle || verb !== 'whistle').map((verb) => (
        <button
          key={verb}
          type="button"
          className="round"
          data-verb={verb}
          data-ready={verb === 'use' && ready}
          data-wanted={wanted === verb}
          aria-label={t(OVER[verb])}
          onPointerDown={(e) => {
            if (e.button > 0) return
            // So that a pointer that leaves the window still tells when it comes up.
            e.currentTarget.setPointerCapture(e.pointerId)
            input.touch(verb, e.nativeEvent)
          }}
          onMouseDown={keepFocus}
          // A keyboard, a switch or a voice presses without a pointer, and lets go at once.
          onClick={(e) => {
            if (e.detail > 0) return
            input.press(verb)
            input.press(verb, false)
          }}
        >
          <Icon name={verb} size={verb === 'use' ? 38 : 28} />
        </button>
      ))}
    </div>
  )
}
