import type { ReactElement } from 'react'
import { footOf, placeOf, printOf, sleeperOf, STONE, type Outline } from './shapes'
import { amiss, type Family, type Odd, type Shift, type Stone } from './stones'

/** One stone of the wall as a drawing, in centimetres, with the same outlines as out in the open. */

const HALF = (STONE.width * 100) / 2 - 2
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i)

/** An outline set down at `x` metres from the middle and `y` centimetres from the top. */
function path(outline: Outline, x: number, y: number, up = false): string {
  return `M${outline.map(([px, py]) => `${((x + px) * 100).toFixed(1)} ${(y + (up ? -100 : 100) * py).toFixed(1)}`).join('L')}Z`
}

/** Heights of the parts of a stone on feet, from the crest down. */
const FEET = { top: 18, sole: 64, shoe: 64 + STONE.joint * 100, foot: 64 + (STONE.joint + STONE.shoe) * 100, end: 164 }
/** Heights of the parts of a board with doors. */
const DOORS = { top: 18, step: 92, under: 98, sill: 162, end: 176 }

function Feet({ stone: { top, bed } }: { stone: Stone }): ReactElement {
  const n = top.length
  const wide = placeOf(1, n) * 100 - placeOf(0, n) * 100 - 1.5
  return (
    <>
      <rect className="air" x={-HALF} y={FEET.sole} width={2 * HALF} height={FEET.shoe - FEET.sole} />
      <rect className="lower" x={-HALF} y={FEET.shoe} width={2 * HALF} height={FEET.end - FEET.shoe} />
      {bed.map((kind, i) => {
        const x = placeOf(i, n)
        return (
          <g key={i}>
            <rect className={kind === null ? 'brick' : 'shoe'} x={x * 100 - wide / 2} y={FEET.shoe} width={wide} height={STONE.shoe * 100} />
            {kind !== null && <path className="hollow" d={path(printOf(kind), x, FEET.shoe)} />}
          </g>
        )
      })}
      {top.map((kind, i) => (
        <path key={i} className="foot" d={path(footOf(kind), placeOf(i, n), FEET.sole)} />
      ))}
    </>
  )
}

function Doors({ stone: { top, bed } }: { stone: Stone }): ReactElement {
  const n = top.length
  return (
    <>
      <rect className="air" x={-HALF} y={DOORS.under} width={2 * HALF} height={DOORS.sill - DOORS.under} />
      <rect className="lower" x={-HALF} y={DOORS.sill} width={2 * HALF} height={DOORS.end - DOORS.sill} />
      {top.map((kind, i) => (
        <path key={i} className="hollow" d={path(sleeperOf(kind), placeOf(i, n), DOORS.step, true)} />
      ))}
      {bed.map((kind, i) => kind !== null && <path key={i} className="foot" d={path(sleeperOf(kind), placeOf(i, n), DOORS.sill, true)} />)}
    </>
  )
}

/** What Buckle forgot on the crest. */
const FORGOTTEN: Record<Shift, ReactElement> = {
  day: <path className="tin" d="M-112 15a9 5 0 1 0 18 0 9 5 0 1 0-18 0M-94 14h30v3h-30z" />,
  dusk: (
    <>
      <path className="cloth" d="M-122 13h44v32l-7-5-8 6-7-6-8 6-7-5-7 4z" />
      <path className="stripe" d="M-121 24h42M-121 30h42" />
    </>
  ),
  night: <path className="wax" d="M-108 17v-10h9v10zM-104-1c5 5 3 8 .5 8s-5-3-.5-8z" />,
}

/** Lichen on the face of a stone, a snail on its crest, and what Buckle forgot there. A chipped corner is missing from the stone itself. */
const ODD: Record<Odd, (shift: Shift) => ReactElement | null> = {
  0: () => <path className="lichen" d="M-138 38a7 7 0 1 1 9-8 6 6 0 1 1 6 9 6 6 0 1 1-8 6 6 6 0 0 1-7-7zM-122 56a3 3 0 1 1 3-3z" />,
  1: () => null,
  2: () => (
    <g className="snail">
      <path d="M-136 17.5c7 0 9-4 14-4h18c5 0 5-5 4-10l4 .5c1 6 2 13.5-6 13.5z" />
      <path className="shell" d="M-107 13.5a9.5 9.5 0 1 0-15 0z" />
      <path className="line" d="M-114.5 9a2.5 2.5 0 1 1 2.5-3 5 5 0 0 1-8 4.5M-100 3.5l-2-5M-97 4l2-5" />
    </g>
  ),
  3: (shift) => FORGOTTEN[shift],
}

/** The upper half, down to `under`, and whatever is odd about it. */
function Upper({ odd, shift, turned, under }: { odd: Odd | null; shift: Shift; turned: boolean; under: number }): ReactElement {
  const corner = odd === 1 ? `v${FEET.top + 24 - under}l13-6 4-10 10-8` : `V${FEET.top}`
  return (
    <g transform={turned ? 'scale(-1 1)' : undefined}>
      <path className="upper" d={`M${HALF} ${FEET.top}V${under}H${-HALF}${corner}z`} />
      {odd !== null && ODD[odd](shift)}
    </g>
  )
}

/** Where Ruler's finger would go: around the feet and shoes, or the door and the place on the sill, that do not belong together. */
function Pointed({ stone, family }: { stone: Stone; family: Family }): ReactElement | null {
  const wrong = amiss(stone, family)
  if (!wrong) return null
  const n = stone.top.length
  const half = (placeOf(1, n) - placeOf(0, n)) * 50 + 1
  const frame = (at: readonly number[], from: number, to: number): ReactElement => {
    const left = placeOf(Math.min(...at), n) * 100 - half
    return <rect key={from} className="pointed" x={left} y={from} width={placeOf(Math.max(...at), n) * 100 + half - left} height={to - from} rx={6} />
  }
  return <>{family === 0 ? frame(wrong.tops, FEET.sole - 3, FEET.foot + 3) : [frame(wrong.tops, 28, DOORS.step + 3), frame(wrong.beds, DOORS.under + 1, DOORS.sill + 3)]}</>
}

export function Drawing({ stone, family, shift, clay, pointed, turned, label }: {
  stone: Stone
  family: Family
  shift: Shift
  /** A loaf lies there. */
  clay: boolean
  /** Shows what does not fit. Only ever in the practice. */
  pointed: boolean
  /** Odd things sit on the other side, so that no two stones look copied. */
  turned: boolean
  label: string
}): ReactElement {
  const end = family === 0 ? FEET.end : DOORS.end
  const loaf = family === 0 ? FEET.shoe + 1 : DOORS.sill + 10
  return (
    <svg className="wall" viewBox={`-150 -2 300 ${end + 3}`} role="img" aria-label={label}>
      <Upper odd={stone.odd} shift={shift} turned={turned} under={family === 0 ? FEET.sole : DOORS.under} />
      {family === 0 ? <Feet stone={stone} /> : <Doors stone={stone} />}
      {range(2).map((i) => (
        <rect key={i} className="prop" x={i ? HALF - 7 : -HALF} y={family === 0 ? FEET.sole : DOORS.under} width={7} height={family === 0 ? FEET.shoe - FEET.sole : DOORS.sill - DOORS.under} />
      ))}
      {clay && <path className="loaf" d={`M-56 ${loaf}c-6-9 14-10 26-9 18-2 44-2 62 0 14-1 28 1 24 9z`} />}
      {pointed && <Pointed stone={stone} family={family} />}
    </svg>
  )
}

/** Heights in the picture of the whole wall: from one line to the next, of the stones, and down to the ground. */
const FAR = { step: 56, stones: 9, ground: 38 }

/**
 * Seen from the road once the wall is down: three lines above one another, the highest behind, and the water that
 * crosses the plain three times on its way to the jars. Where a joint is open it jumps out.
 */
export function Aqueduct({ loaves, open }: { loaves: readonly (readonly boolean[])[]; open: readonly (readonly number[])[] }): ReactElement {
  const lines = loaves.length
  const height = (line: number): number => 22 + (lines - 1 - line) * FAR.step
  const joint = (i: number): number => -150 + 20 * i
  const stream = `M170 ${height(lines - 1) - 2}${range(lines - 1).map((i) => `H${i % 2 ? 158 : -158}v${FAR.step}`).join('')}H-158V${height(0) + FAR.ground + 8}`
  const ground = height(0) + FAR.ground
  return (
    <svg className="wall far" viewBox={`-172 0 344 ${ground + 26}`} aria-hidden="true">
      {loaves.map((under, line) => {
        const y = height(line)
        return (
          <g key={line}>
            <path className="lower" d={`M-150 ${y + FAR.ground}V${y}H150v${FAR.ground}${'h-8v-12a17 13 0 0 0-34 0v12h-8'.repeat(6)}z`} />
            {under.map((clay, i) => (
              <rect key={i} className={clay ? 'loaf' : 'upper'} x={joint(i)} y={y} width={20} height={FAR.stones} />
            ))}
            <path className="garden" d={`M-153 ${y + FAR.ground + 1}${'q3-8 6 0'.repeat(51)}z`} />
          </g>
        )
      })}
      <path className="bed" d={stream} />
      <path className="stream" d={stream} />
      <ellipse className="pool" cx={-150} cy={ground + 11} rx={17} ry={5} />
      {range(6).map((i) => (
        <path key={i} className="jar" d={`M${-118 + i * 17} ${ground + 18}c-7-5-6-11-1-14v-3h6v3c5 3 6 9-1 14z`} />
      ))}
      {open.map((stones, line) =>
        stones.map((i) => {
          const from = `M${joint(i) + 10} ${height(line) + 4}`
          return <path key={`${line}:${i}`} className="spout" d={`${from}c-3-7-9-5-10 9${from}c3-7 9-5 10 9${from}v11`} />
        }),
      )}
    </svg>
  )
}
