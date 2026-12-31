import { useKeyName } from './hooks'
import './controls.css'

/**
 * Drawings of what lies under the hands of whoever plays, with the part marked that is meant.
 * A drawing with `hold` shows that it has to stay down. They are decoration: words stand beside them.
 */

/** A key as it lies on the keyboard. `blank` leaves its name out, for the one that everybody finds. */
export function Key({ code, hold, blank = false }: { code: string; hold?: boolean; blank?: boolean }): React.ReactElement {
  const name = useKeyName(code)
  return (
    <kbd className="key" data-hold={hold} data-wide={code === 'Space' || undefined}>
      {blank ? '' : name}
    </kbd>
  )
}

const MOUSE = {
  left: 'M20 4C13 4 8 9 8 20v3h12V4Z',
  right: 'M20 4c7 0 12 5 12 16v3H20V4Z',
  wheel: 'M20 9c1.400 0 2.500 1.100 2.500 2.500v5c0 1.400-1.100 2.500-2.500 2.500s-2.500-1.100-2.500-2.500v-5C17.500 10.100 18.600 9 20 9Z',
  forth: 'M8 26H5.500C4.700 26 4 26.700 4 27.500v4c0 .8.700 1.500 1.500 1.500H8Z',
  back: 'M8 34H5.500c-.8 0-1.500.700-1.500 1.500v4c0 .8.700 1.500 1.500 1.500H8Z',
} satisfies Record<string, string>
export type MousePart = keyof typeof MOUSE

/** A mouse from above. */
export function Mouse({ part, hold }: { part: MousePart | 'none'; hold?: boolean }): React.ReactElement {
  return (
    <svg className="control" data-hold={hold} width="34" height="48" viewBox="0 0 40 56" aria-hidden="true">
      <path d="M8 20C8 9 13 4 20 4s12 5 12 16v16c0 10-5 16-12 16S8 46 8 36Z" />
      {(['left', 'right', 'back', 'forth', 'wheel'] as const).map((name) => (
        <path key={name} d={MOUSE[name]} data-on={name === part} />
      ))}
    </svg>
  )
}

const disc = (x: number, y: number, r: number): string => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`
const PAD = {
  leftTrigger: 'M20 9V6c0-2.500 2-4 5-4h5c2.500 0 4 1.500 4 4v3Z',
  rightTrigger: 'M76 9V6c0-2.500-2-4-5-4h-5c-2.500 0-4 1.500-4 4v3Z',
  leftShoulder: 'M15 18c2-5 6-7.500 11-7.500h9V17H26c-4 0-7 .3-11 1Z',
  rightShoulder: 'M81 18c-2-5-6-7.500-11-7.500h-9V17h9c4 0 7 .3 11 1Z',
  leftStick: disc(28, 30, 7.5),
  rightStick: disc(59, 43, 7.5),
  cross: 'M34.500 37h5v3.500H43v5h-3.500V49h-5v-3.500H31v-5h3.500Z',
  down: disc(70, 37, 4),
  right: disc(77.5, 29.5, 4),
  left: disc(62.5, 29.5, 4),
  up: disc(70, 22, 4),
  back: 'M39 24.500h5v4h-5Z',
  start: 'M51 24.500h5v4h-5Z',
} satisfies Record<string, string>
export type PadPart = keyof typeof PAD

/** A gamepad from above. */
export function Pad({ parts }: { parts: readonly PadPart[] }): React.ReactElement {
  return (
    <svg className="control" width="88" height="60" viewBox="0 0 96 66" aria-hidden="true">
      <path d="M26 17h44c13 0 19 11 22 28 1.800 11-1.500 18-8 18-6 0-9.500-6-14.500-13h-43C21.500 57 18 63 12 63c-6.500 0-9.800-7-8-18C7 28 13 17 26 17Z" />
      {(Object.keys(PAD) as PadPart[]).map((name) => (
        <path key={name} d={PAD[name]} data-on={parts.includes(name)} />
      ))}
    </svg>
  )
}

/** A touch screen with a thumb on one of its halves: the left one is pushed about, the right one drawn across. */
export function Thumb({ side }: { side: 'left' | 'right' }): React.ReactElement {
  const left = side === 'left'
  return (
    <svg className="control" width="84" height="48" viewBox="0 0 84 48" aria-hidden="true">
      <path d="M8 3h68c3 0 5 2 5 5v32c0 3-2 5-5 5H8c-3 0-5-2-5-5V8c0-3 2-5 5-5Z" />
      <path className="control-side" d={left ? 'M8 3h29v42H8c-3 0-5-2-5-5V8c0-3 2-5 5-5Z' : 'M37 3h39c3 0 5 2 5 5v32c0 3-2 5-5 5H37Z'} />
      {left ? <path d={disc(20, 28, 12)} /> : <path d="M46 31c8-7 17-9 25-7" />}
      <path d={left ? disc(24, 24, 6) : disc(70, 24, 6)} data-on="true" />
    </svg>
  )
}
