import { useMemo } from 'react'
import { hashString } from '@/core/rng'
import type { Words } from '../words'
import type { Landmark } from './buildings'
import { CUT, drawLand, type Cut } from './draw'
import { Drawing } from './Drawing'
import type { Hour } from './hours'

/**
 * The header picture of every section: a wide low panel of desert drawn from a seed, with somebody
 * and six animals crossing it. `lush` runs from 0, dry, to 1, everything grows; with a `landmark` the
 * travellers are on their way to it. It fills whatever it is put into. With a `label` screen readers
 * describe it; without one it is decoration. In every second land they walk the other way.
 */
export function Landscape({ seed, hour, lush, cut = 'low', landmark, label }: { seed: string; hour: Hour; lush: number; cut?: Cut; landmark?: Landmark; label?: Words }): React.ReactElement {
  const shapes = useMemo(() => drawLand(seed, hour, lush, cut, landmark), [seed, hour, lush, cut, landmark])
  return <Drawing shapes={shapes} {...CUT[cut]} turned={hashString(seed) % 2 === 1} label={label} />
}
