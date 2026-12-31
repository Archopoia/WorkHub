import { useEffect, useEffectEvent, useRef, useState, type FocusEvent, type KeyboardEvent, type ReactElement, type ReactNode } from 'react'
import { trBoth, type Text } from '@/i18n/text'
import { useSmall, useText } from '@/ui/hooks'
import { Act } from '@/ui/plain/parts'
import { LampSign, Light, type Look } from './Drawing'
import { needsLamp, type Load } from './loads'
import type { Piece } from './scene'
import { oddWords, wordsOf } from './story'

/** Seconds from taking the strap to the first load in the light: a hand gets back to the lamp, and a voice gets to its end. */
const LEAD = 1.5
/** A press in the first moment of a load was meant for the one before, which has gone by. It must not light this one. */
const EARLY = 0.15
/** How often the page looks at its clock, in milliseconds. */
const LOOK = 40
/** The most that one look adds to the light, in seconds. If the page stands still for a while, no load goes by unseen. */
const MOST = 0.25
/** The clock of a paused page stands still; after so many looks nobody can be holding a strap any more. */
const STILL = 10

const T = {
  lamp: { en: 'Lamp', fr: 'Lampe' },
  take: { en: 'Take the strap', fr: 'Prendre la longe' },
  drop: { en: 'Let go of the strap', fr: 'Lâcher la longe' },
  lit: { en: 'Lit.', fr: 'Allumée.' },
  out: { en: 'Out.', fr: 'Éteinte.' },
  waits: { en: 'Everything stands still. The row is dark and waits.', fr: 'Tout est arrêté. Le rang est dans le noir et attend.' },
  points: { en: '{who} points at this lamp.', fr: '{who} montre cette lampe du doigt.' },
} satisfies Record<string, Text>

/** How somebody goes through the night. */
export interface How {
  /** Loads are told in words, not drawn. */
  words: boolean
  /** How much longer than usual a load stays in the light. */
  pace: number
}

/** A load in words: what this row is judged by first, anything odd last. */
export function InWords({ pieces, extra, points = null }: { pieces: readonly Piece[]; extra: number | null; points?: Text | null }): ReactElement {
  const say = useText()
  const odd = oddWords(extra)
  return (
    <span className="told">
      {points && <span className="odd">{say(points)}</span>}
      {pieces.map((piece) => (
        <span key={piece.rule}>{say(wordsOf(piece))} </span>
      ))}
      {odd && <span className="odd">{say(odd)}</span>}
    </span>
  )
}

interface Walk {
  loads: readonly Load[]
  /** The lamps of everybody who has been passed; the next one is in the light. */
  passed: readonly boolean[]
  piecesOf: (load: Load) => Piece[]
  how: How
  clock: () => number
  onPass: (lit: boolean) => void
  onRest?: () => void
  /** Who points at every lamp that is wanted, if the practice did not make it clear. */
  helper: Text | null
}

interface Night {
  held: boolean
  /** Whether there is a load in the light: the strap is held, and the beast has got there. */
  seen: boolean
  lit: boolean
  told: Text | null
  take: () => void
  drop: () => void
  press: () => void
}

/**
 * The pace of the beast. Every load gets its own seconds of light, counted in small steps, so that neither a slow page
 * nor a pause takes any of them away. Whatever takes the hand off the strap stops everything: the button,
 * another window, the pause of the page. Whoever takes it again finds the same load, its lamp as it was.
 */
function useNight({ loads, passed, how, clock, onPass, onRest }: Walk): Night {
  const at = passed.length
  const load = loads[at]
  const [held, setHeld] = useState(false)
  const [seen, setSeen] = useState(false)
  const [lit, setLit] = useState(false)
  const [told, setTold] = useState<Text | null>(null)
  /** Seconds the load has been in the light, the last look at the clock, looks without any time gone, and the last load answered for. */
  const watch = useRef({ light: 0, last: 0, still: 0, sent: -1 })

  const take = (): void => {
    watch.current = { light: -LEAD, last: clock(), still: 0, sent: -1 }
    setHeld(true)
  }
  const drop = (): void => {
    if (!held) return
    setHeld(false)
    setSeen(false)
    setTold(null)
    onRest?.()
  }
  const press = (): void => {
    if (!seen || watch.current.light < EARLY) return
    setLit(!lit)
    setTold(lit ? T.out : T.lit)
  }

  const look = useEffectEvent(() => {
    const w = watch.current
    const now = clock()
    const gone = now - w.last
    w.last = now
    w.still = gone > 0 ? 0 : w.still + 1
    if (w.still > STILL) return drop()
    // One load, one answer, even if the page is slow to draw the next.
    if (!load || w.sent === at) return
    w.light += Math.min(gone, MOST)
    if (!seen && w.light >= 0) setSeen(true)
    const whole = load.after * how.pace
    if (w.light < whole) return
    w.light -= whole
    w.sent = at
    setLit(false)
    setTold(null)
    onPass(lit)
  })
  const away = useEffectEvent(drop)
  useEffect(() => {
    if (!held) return
    const hidden = (): void => {
      if (document.hidden) away()
    }
    const blurred = (): void => away()
    const timer = window.setInterval(() => look(), LOOK)
    window.addEventListener('blur', blurred)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('blur', blurred)
      document.removeEventListener('visibilitychange', hidden)
    }
  }, [held])

  return { held, seen, lit, told, take, drop, press }
}

/**
 * The walk itself: one load after the other in the light, each for as long as the beast needs to the next one, and a
 * lamp that can be lit and put out while it lies there. Nobody can hurry it or hold it. The whole picture is one button.
 */
export function Lantern({ children, ...walk }: Walk & { /** What stands beside the picture. */ children?: ReactNode }): ReactElement {
  const { loads, passed, piecesOf, how, helper } = walk
  const say = useText()
  const small = useSmall()
  const { held, seen, lit, told, take, drop, press } = useNight(walk)
  const box = useRef<HTMLDivElement>(null)
  const main = useRef<HTMLButtonElement>(null)
  const at = passed.length
  const load = seen ? loads[at] : undefined

  const pressed = (): void => {
    if (held) press()
    else {
      take()
      box.current?.scrollIntoView({ block: 'nearest' })
    }
    // Some browsers do not give the focus to a button that is clicked, and the space bar has to find it.
    main.current?.focus({ preventScroll: true })
  }
  const letGo = (): void => {
    drop()
    main.current?.focus()
  }
  const keys = (e: KeyboardEvent): void => {
    if (e.key === 'Escape' && held) letGo()
    // A key that is held down is one press.
    if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault()
  }
  const leave = (e: FocusEvent): void => {
    if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) drop()
  }

  const pieces = load ? piecesOf(load) : []
  const now: Look | null = load ? { pieces, size: load.size, extra: load.extra, lit, n: at } : null
  const before = at > 0 ? { size: loads[at - 1]?.size ?? 1, lit: passed[at - 1] === true, n: at - 1 } : null
  const points = helper && load && needsLamp(load) ? trBoth(T.points, { who: helper }) : null
  const words = how.words && load ? [...pieces.map(wordsOf), oddWords(load.extra)] : []
  const voice = [points, ...words].flatMap((x) => (x ? [say(x)] : []))
  return (
    <div ref={box} className="lantern" onKeyDown={keys} onBlur={leave}>
      <button ref={main} type="button" className="scene" data-held={held} onClick={pressed}>
        {how.words ? (
          <span className="patch" aria-hidden="true">
            {load && <InWords key={at} pieces={pieces} extra={load.extra} points={points} />}
          </span>
        ) : (
          <Light look={now} before={before} wide={!small} tall={loads.some((x) => piecesOf(x).some(({ rule }) => rule === 'arch'))} points={points !== null} />
        )}
        <span className="bar-of-lamp" data-lit={lit}>
          {held && <LampSign lit={lit} />}
          {say(held ? T.lamp : T.take)}
        </span>
      </button>
      <div className="beside">
        {children}
        <Act label={T.drop} disabled={!held} onClick={letGo} />
        {!held && at > 0 && <p>{say(T.waits)}</p>}
      </div>
      <p className="visually-hidden" aria-live="assertive" aria-atomic="true">
        <span key={at}>{voice.join(' ') + (at % 2 ? '\u00a0' : '')}</span>
      </p>
      <p className="visually-hidden" aria-live="assertive">
        {told && say(told)}
      </p>
    </div>
  )
}
