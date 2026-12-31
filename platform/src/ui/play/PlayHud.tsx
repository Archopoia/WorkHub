import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import * as THREE from 'three'
import type { Input, InputDevice } from '@/engine/input/Input'
import type { AnchorLayer } from '@/game/AnchorLayer'
import type { Game } from '@/game/Game'
import type { GoalView, HintView, HudState, SignView, WordsView } from '@/game/hud'
import type { TalkView } from '@/game/Talk'
import type { Text } from '@/i18n/text'
import type { Chart } from '@/realm/chart'
import { useText } from '../hooks'
import { Key, Mouse } from './Controls'
import { useHud, usePin, useSettings } from './hooks'
import { Icon } from './icons'
import { MapSheet } from './MapSheet'
import './hud.css'
import { useDrying } from './useDrying'
import { Wash } from './Wash'

/** What the buttons are called, and what the world is to somebody who cannot see it. */
export const OVER = {
  world: { en: 'The world. The Escape key opens a page that says in writing what is going on here.', fr: 'Le monde. La touche Échap ouvre une page qui dit par écrit ce qui se passe ici.' },
  pause: { en: 'Pause', fr: 'Pause' },
  use: { en: 'Hands', fr: 'Mains' },
  grab: { en: 'Click once, then look around with the mouse', fr: 'Cliquez une fois, puis regardez avec la souris' },
  hold: { en: 'Hold:', fr: 'Maintenir :' },
  walk: { en: 'Walk', fr: 'Marcher' },
  look: { en: 'Look around', fr: 'Regarder' },
  act: { en: 'Do what it says', fr: 'Faire ce qui est écrit' },
  run: { en: 'Run, then ride', fr: 'Courir, puis glisser' },
  map: { en: 'Map', fr: 'Carte' },
  metres: { en: '{n} m', fr: '{n} m' },
  jump: { en: 'Jump, hold to glide', fr: 'Sauter, tenir pour planer' },
  lens: { en: 'Spyglass', fr: 'Longue-vue' },
  said: { en: '{who}: {what}', fr: '{who} : {what}' },
} satisfies Record<string, Text>

/** Which of the four round buttons of a gamepad is the hands: right, down, left, up. */
const PAD_USE = 2
/** The buttons for a thumb. The hands come last and are the biggest. */
const ROUND = ['lens', 'jump', 'use'] as const

export interface PlayHudProps {
  game: Game
  /** The land for the map; null where there is none. */
  chart: Chart | null
  onPause(): void
}

const heardLock = (heard: () => void): (() => void) => {
  document.addEventListener('pointerlockchange', heard)
  return () => document.removeEventListener('pointerlockchange', heard)
}

/** What is drawn over the world: the goal, the key beside whatever is in reach, what people say, names above those who hire, and the map for whoever opens it. */
export function PlayHud({ game, chart, onPause }: PlayHudProps): React.ReactElement {
  const { anchors, input } = game
  const t = useText()
  const mode = useHud((s) => s.mode)
  const device = useHud((s) => s.device)
  const hint = useHud((s) => s.hint)
  const goal = useHud((s) => s.goal)
  const signs = useHud((s) => s.signs)
  const talk = useHud((s) => s.talk)
  const words = useHud((s) => s.words)
  const lens = useHud((s) => s.lens)
  const last = useHud((s) => s.said[s.said.length - 1])
  const { latch, buttons } = useSettings()
  const [map, setMap] = useState(false)
  const captured = useSyncExternalStore(heardLock, () => document.pointerLockElement !== null, () => false)
  const playing = mode === 'play'
  const pad = device === 'touch' || buttons
  const drySigns = useDrying(playing && !talk ? signs : NONE, (s) => s.id)
  const dryHints = useDrying(playing && hint ? [hint] : NONE, (h) => `${h.key} ${h.says.en}`)
  const dryWords = useDrying(playing && !talk ? words : NONE, (w) => String(w.id))
  const world = t(OVER.world)
  useEffect(() => {
    input.latch = latch
    input.capture = !buttons
  }, [input, latch, buttons])
  useEffect(() => input.describe(world), [input, world])
  useEffect(() => input.onVerb((verb) => verb === 'map' && setMap((on) => !on)), [input])
  useBreaks(input, playing, () => (map ? setMap(false) : onPause()), onPause)
  useWayBack(mode, onPause)
  return (
    <div className="hud" data-mode={mode} onContextMenu={(e) => e.preventDefault()}>
      {lens && <div className="glass" />}
      <Wash />
      {drySigns.map((d) => <Sign key={d.key} anchors={anchors} view={d.item} leaving={d.leaving} />)}
      {playing && goal?.at && <Marker key={`${goal.says.en}`} game={game} goal={goal} />}
      {playing && goal && !map && <Goal game={game} goal={goal} />}
      {dryHints.map((d) => <Hint key={d.key} anchors={anchors} hint={d.item} device={pad ? 'touch' : device} leaving={d.leaving} />)}
      {playing && !talk && !pad && device === 'keyboard' && !captured && <p className="grab">{t(OVER.grab)}</p>}
      {playing && !map && !talk && <KeyBar device={pad ? 'touch' : device} />}
      {playing && pad && !talk && <TouchPad input={input} wanted={hint?.key === 'use'} />}
      {playing && map && chart && <MapSheet chart={chart} game={game} onClose={() => setMap(false)} />}
      {mode !== 'title' && (
        <button type="button" className="round corner" data-always={pad} aria-label={t(OVER.pause)} onMouseDown={keepFocus} onTouchEnd={(e) => lifted(e) && onPause()} onClick={onPause}>
          <Icon name="pause" size={24} />
        </button>
      )}
      {mode !== 'title' && pad && (
        <button type="button" className="round corner corner-map" data-always aria-label={t(OVER.map)} onMouseDown={keepFocus} onClick={() => setMap((on) => !on)}>
          <Icon name="map" size={24} />
        </button>
      )}
      {dryWords.map((d) => <Words key={d.key} anchors={anchors} view={d.item} leaving={d.leaving} />)}
      {playing && talk && <TalkBox key={talk.text.en} talk={talk} input={input} />}
      <div className="visually-hidden" aria-live="polite">
        {last && t(OVER.said, { who: last.speaker, what: last.text })}
      </div>
      <Curtain />
    </div>
  )
}

const NONE: readonly never[] = []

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
function useBreaks(input: Input, playing: boolean, onBack: () => void, onPause: () => void): void {
  const pause = useRef(onPause)
  pause.current = onPause
  const back = useRef(onBack)
  back.current = onBack
  useEffect(
    () =>
      input.onVerb((verb) => {
        if (verb === 'back') back.current()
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

function Hint({ anchors, hint, device, leaving }: { anchors: AnchorLayer; hint: HintView; device: InputDevice; leaving: boolean }): React.ReactElement {
  const t = useText()
  const ref = usePin<HTMLDivElement>(anchors, hint.at, { clamp: true, margin: 40 })
  const { key, hold, says } = hint
  return (
    <div ref={ref} className="pin" data-leaving={leaving}>
      <p className="prompt">
        {key === 'steer' ? (
          device === 'keyboard' ? (
            <>
              <Key code="KeyW" />
              <Key code="KeyS" />
            </>
          ) : null
        ) : device === 'gamepad' ? (
          <svg className="control" data-hold={hold} width="30" height="30" viewBox="0 0 44 44" aria-hidden="true">
            {[
              [36, 22],
              [22, 36],
              [8, 22],
              [22, 8],
            ].map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r={i === PAD_USE ? 7 : 5} data-on={i === PAD_USE} />
            ))}
          </svg>
        ) : device === 'keyboard' ? (
          <Key code="KeyE" hold={hold} />
        ) : null}
        <span>
          {hold && <em>{t(OVER.hold)} </em>}
          {t(says)}
        </span>
      </p>
    </div>
  )
}

/** The line at the top: what the player is after, and how far it is. */
function Goal({ game, goal }: { game: Game; goal: GoalView }): React.ReactElement {
  const t = useText()
  const metres = useMetres(game, goal)
  return (
    <p className="goal">
      <span>{t(goal.says)}</span>
      {metres !== null && <b>{t(OVER.metres, { n: metres })}</b>}
    </p>
  )
}

/** Metres to the goal, told a few times a second. */
function useMetres(game: Game, goal: GoalView): number | null {
  const far = (): number | null => {
    if (goal.far) return goal.far()
    return goal.at ? goal.at().distanceTo(game.player.position) : null
  }
  const [now, setNow] = useState<number | null>(far)
  const read = useRef(far)
  read.current = far
  useEffect(() => {
    const timer = setInterval(() => setNow(read.current()), 250)
    return () => clearInterval(timer)
  }, [])
  return now === null || now < 4 ? null : now > 60 ? Math.round(now / 10) * 10 : Math.round(now)
}

/** A mark that hangs over the next thing to do, and waits at the edge of the picture while that is out of sight. */
function Marker({ game, goal }: { game: Game; goal: GoalView }): React.ReactElement {
  const ref = usePin<HTMLDivElement>(game.anchors, () => LIFTED.copy(goal.at?.() ?? game.player.position).add(LIFT), { clamp: true, margin: 34 })
  return (
    <div ref={ref} className="pin" aria-hidden="true">
      <svg className="marker" width="26" height="34" viewBox="0 0 26 34">
        <path d="M13 32 3 14a10.500 10.500 0 1 1 20 0Z" />
        <circle cx="13" cy="11" r="4" />
      </svg>
    </div>
  )
}
const LIFTED = new THREE.Vector3()
const LIFT = new THREE.Vector3(0, 0.7, 0)

/** Who hires, and for what, above whoever stands for a House. */
function Sign({ anchors, view, leaving }: { anchors: AnchorLayer; view: SignView; leaving: boolean }): React.ReactElement {
  const t = useText()
  const ref = usePin<HTMLDivElement>(anchors, view.at, { within: 17 })
  return (
    <div ref={ref} className="pin" data-leaving={leaving}>
      <p className="sign">
        <strong>{t(view.name)}</strong>
        <span>{t(view.says)}</span>
      </p>
    </div>
  )
}

/** The few keys there are. All of them stand there at first; later only the two nobody could guess. */
function KeyBar({ device }: { device: InputDevice }): React.ReactElement | null {
  const t = useText()
  const [all, setAll] = useState(true)
  useEffect(() => {
    const timer = setTimeout(() => setAll(false), 45_000)
    return () => clearTimeout(timer)
  }, [])
  if (device !== 'keyboard') return null
  return (
    <ul className="keybar">
      {all && (
        <>
          <li>
            <Key code="KeyW" />
            <Key code="KeyA" />
            <Key code="KeyS" />
            <Key code="KeyD" />
            {t(OVER.walk)}
          </li>
          <li>
            <Mouse part="none" />
            {t(OVER.look)}
          </li>
          <li>
            <Key code="KeyE" />
            {t(OVER.act)}
          </li>
          <li>
            <Key code="ShiftLeft" />
            {t(OVER.run)}
          </li>
          <li>
            <Key code="Space" />
            {t(OVER.jump)}
          </li>
        </>
      )}
      <li>
        <Key code="KeyM" />
        {t(OVER.map)}
      </li>
      <li>
        <Key code="Escape" />
        {t(OVER.pause)}
      </li>
    </ul>
  )
}

/** Somebody has spoken and waits. One key goes on; where there is a choice, a second key takes the other way; where words are asked for, they are typed right here. */
function TalkBox({ talk, input }: { talk: TalkView; input: Input }): React.ReactElement {
  const t = useText()
  const { field } = talk
  const [value, setValue] = useState(field?.value ?? '')
  const ready = !field || field.free || value.trim().length >= 2
  const answer = (yes: boolean): void => {
    if (yes && !ready) return
    talk.answer(field ? value : yes)
    // A box one has typed in had the keyboard.
    input.focus()
  }
  const typed = {
    value,
    maxLength: field?.most,
    autoFocus: true,
    'aria-label': t(talk.text),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setValue(e.target.value),
    onKeyDown: (e: React.KeyboardEvent) => {
      e.stopPropagation()
      if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
      e.preventDefault()
      answer(true)
    },
  }
  return (
    <div className="talk" role="group" aria-live="polite">
      <strong>{t(talk.speaker)}</strong>
      <p>{t(talk.text)}</p>
      {field && (field.long ? <textarea rows={3} {...typed} /> : <input type={field.kind === 'email' ? 'text' : 'text'} autoComplete={field.kind ?? 'off'} {...typed} />)}
      <div className="talk-ways">
        <button type="button" disabled={!ready} onMouseDown={keepFocus} onClick={() => answer(true)}>
          <Key code={field ? 'Enter' : 'KeyE'} />
          {t(talk.yes)}
        </button>
        {talk.no && (
          <button type="button" onMouseDown={keepFocus} onClick={() => answer(false)}>
            <Key code="KeyQ" />
            {t(talk.no)}
          </button>
        )}
      </div>
    </div>
  )
}

function Words({ anchors, view, leaving }: { anchors: AnchorLayer; view: WordsView; leaving: boolean }): React.ReactElement {
  const t = useText()
  const ref = usePin<HTMLDivElement>(anchors, view.at, { clamp: true, margin: 18 })
  return (
    <div ref={ref} className="pin" data-leaving={leaving}>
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
function TouchPad({ input, wanted }: { input: Input; wanted: boolean }): React.ReactElement {
  const t = useText()
  const ready = useHud((s) => s.ready)
  return (
    <div className="pad">
      {ROUND.map((verb) => (
        <button
          key={verb}
          type="button"
          className="round"
          data-verb={verb}
          data-ready={verb === 'use' && ready}
          data-wanted={wanted && verb === 'use'}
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
