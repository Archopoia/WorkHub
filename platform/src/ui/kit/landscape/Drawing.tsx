import { useWords, type Words } from '../words'
import { WIDTH } from './draw'
import type { Shape } from './ink'
import { Shapes } from './Shapes'

/** Shows a drawn picture, filling whatever it is put into. `turned` shows it as in a mirror. With a `label` screen readers describe it; without one it is decoration. */
export function Drawing({ shapes, top, bottom, turned = false, label }: { shapes: readonly Shape[]; top: number; bottom: number; turned?: boolean; label?: Words }): React.ReactElement {
  const words = useWords()
  return (
    <svg viewBox={`0 ${top} ${WIDTH} ${bottom - top}`} width="100%" height="100%" preserveAspectRatio="xMidYMid slice" {...(label === undefined ? { 'aria-hidden': true } : { role: 'img', 'aria-label': words(label) })}>
      <g transform={turned ? `translate(${WIDTH}) scale(-1 1)` : undefined}>
        <Shapes shapes={shapes} />
      </g>
    </svg>
  )
}
