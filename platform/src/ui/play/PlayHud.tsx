import type { Input, InputDevice, Verb } from '@/engine/input/Input'
import type { AnchorLayer } from '@/game/AnchorLayer'
import type { HintView, WordsView } from '@/game/hud'
import type { Text } from '@/i18n/text'
import { useText } from '../hooks'
import { useHud, useKeyName, usePin } from './hooks'
import { Icon } from './icons'
import './hud.css'

const T = {
  pause: { en: 'Pause', fr: 'Pause' },
  use: { en: 'Hands', fr: 'Mains' },
  call: { en: 'Herd', fr: 'Troupeau' },
  skiff: { en: 'Sand-skiff', fr: 'Voile des sables' },
  jump: { en: 'Jump, hold to glide', fr: 'Sauter, tenir pour planer' },
  lens: { en: 'Spyglass', fr: 'Longue-vue' },
} satisfies Record<string, Text>

const CODES: Record<HintView['key'], string> = { use: 'KeyE', call: 'KeyQ', lens: 'KeyC', skiff: 'KeyF', jump: 'Space' }
/** Which of the four round buttons of a gamepad: right, down, left, up. */
const PAD_BUTTON: Record<HintView['key'], number> = { use: 2, call: 0, skiff: 3, jump: 1, lens: -1 }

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
  const playing = mode === 'play'
  return (
    <div className="hud" data-mode={mode}>
      {lens && <div className="glass" />}
      {playing && hint && device !== 'touch' && <Hint anchors={anchors} hint={hint} device={device} />}
      {playing && words.map((w) => <Words key={w.id} anchors={anchors} view={w} />)}
      {playing && device === 'touch' && <TouchPad input={input} wanted={hint?.key ?? null} />}
      {playing && (
        <button type="button" className="round corner" data-always={device === 'touch'} aria-label={t(T.pause)} onClick={onPause}>
          <Icon name="pause" size={22} />
        </button>
      )}
      <div className="visually-hidden" aria-live="polite">
        {last && `${t(last.speaker)}: ${t(last.text)}`}
      </div>
      <Curtain />
    </div>
  )
}

function Hint({ anchors, hint, device }: { anchors: AnchorLayer; hint: HintView; device: InputDevice }): React.ReactElement {
  const ref = usePin<HTMLDivElement>(anchors, hint.at, { clamp: true, margin: 28 })
  const name = useKeyName(CODES[hint.key])
  const button = PAD_BUTTON[hint.key]
  return (
    <div ref={ref} className="pin" aria-hidden="true">
      {device === 'gamepad' && button >= 0 ? (
        <svg className="padkey" data-hold={hint.hold} width="44" height="44" viewBox="0 0 44 44">
          {[
            [36, 22],
            [22, 36],
            [8, 22],
            [22, 8],
          ].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i === button ? 7 : 5} data-on={i === button} />
          ))}
        </svg>
      ) : (
        <span className="key" data-hold={hint.hold} data-wide={name.length > 1}>
          {hint.key === 'jump' ? '' : name}
        </span>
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

function TouchPad({ input, wanted }: { input: Input; wanted: HintView['key'] | null }): React.ReactElement {
  const t = useText()
  const ready = useHud((s) => s.ready)
  const hold = (verb: Verb): React.HTMLAttributes<HTMLButtonElement> => ({
    onPointerDown: (e) => {
      e.currentTarget.setPointerCapture(e.pointerId)
      input.press(verb)
    },
    onPointerUp: () => input.press(verb, false),
    onPointerCancel: () => input.press(verb, false),
  })
  return (
    <div className="pad">
      {(['lens', 'skiff', 'call', 'jump'] as const).map((verb) => (
        <button key={verb} type="button" className="round" data-verb={verb} data-wanted={wanted === verb} aria-label={t(T[verb])} {...hold(verb)}>
          <Icon name={verb} size={28} />
        </button>
      ))}
      <button type="button" className="round" data-verb="use" data-ready={ready} data-wanted={wanted === 'use'} aria-label={t(T.use)} {...hold('use')}>
        <Icon name="use" size={36} />
      </button>
    </div>
  )
}
