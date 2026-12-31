import type { ReactElement } from 'react'
import { FAMILY, ROW, type Row } from './loads'
import { MEASURES, type Piece } from './scene'

/**
 * A sleeper in the lantern's light, in centimetres, with the measures of the world. The animal lies aslant, its nose
 * towards us, so that a pole across its back runs from left to right and one that lies lengthwise runs away from us.
 * The middle of the saddle is the origin.
 */

/** A point `across` to the right and `back` towards the tail. */
const at = (across: number, back: number): readonly [number, number] => [0.93 * across + 0.6 * back, 0.13 * across - 0.36 * back]
const cm = (metres: number): number => metres * 100

const FLEECE = 'M69 11a9.6 9.6 0 0 1-4.1 15.9a9.6 9.6 0 0 1-11.2 12a9.6 9.6 0 0 1-15.5 5.4a9.6 9.6 0 0 1-16.2 3.5a9.6 9.6 0 0 1-16.2 3.5a9.6 9.6 0 0 1-16.2 3.5a9.6 9.6 0 0 1-16.3 2.1a9.6 9.6 0 0 1-15-6.5a9.6 9.6 0 0 1-8.5-13.9a9.6 9.6 0 0 1 1.1-16.3a9.6 9.6 0 0 1 10.3-12.7a9.6 9.6 0 0 1 15.1-6.9a9.6 9.6 0 0 1 15.3-6.5a9.6 9.6 0 0 1 15.3-6.5a9.6 9.6 0 0 1 15.3-6.5a9.6 9.6 0 0 1 16.1-3a9.6 9.6 0 0 1 15.6 5.1a9.6 9.6 0 0 1 11.2 12a9.6 9.6 0 0 1 4.1 15.9z'
const COATS = ['cream', 'rose', 'sky', 'lemon', 'lavender', 'leaf'] as const

/** Five sorts of horns, on a head that lies on the ground. */
const HORNS: readonly string[] = [
  'M-68 14l-4-9M-56 11l1-10',
  'M-69 14c-12-2-15 8-9 12 4 2 7-2 5-5M-55 11c10-6 17 2 13 8-3 4-8 1-7-3',
  'M-68 13c-9-8-5-16 1-21M-56 11c8-9 3-17-4-20',
  'M-62 11c-4-6 2-9-1-14 -3-4 2-7 0-11',
  'M-68 13l-5-12M-71 6l-8-1M-56 11l3-13M-54 3l8-4',
]

/** The eight odd things, on a horn or an ear. */
const ODD: readonly ReactElement[] = [
  <g key="hat"><path className="straw" d="M-84 8c8 6 34 1 44-7-10-3-34 0-44 7z" /><path className="straw" d="M-73 4c0-13 17-17 21-5z" /><path className="thin" d="M-73 3c7 1 15-1 21-4" /></g>,
  <path key="sock" className="red" d="M-59 0h10v15c5 2 11 4 9 9-4 3-14 1-19-4z" />,
  <g key="towel"><path className="white" d="M-61 2c6-3 13-3 18-1l2 25c-6-2-13-1-19 1z" /><path className="thin" d="M-60 19c6-2 12-3 18-2M-60 23c6-2 12-3 18-2" /></g>,
  <path key="scarf" className="blue" d="M-78 34c12 6 26 4 35-5l5 6c-3 5-7 7-11 9l3 13-8 2-4-12c-8 1-16-1-22-5z" />,
  <g key="nightcap"><path className="blue" d="M-74 10c0-10 14-18 24-13 10 4 15 12 14 20-6-7-11-9-17-8-6 2-14 3-21 1z" /><circle className="white" cx={-36} cy={18} r={4.5} /></g>,
  <path key="spoon" className="metal" d="M-54 1c-1 6-1 12 0 17-5 2-6 14 1 15 7-1 6-13 2-15 0-5 0-11-1-17z" />,
  <g key="daisy"><path className="thin" d="M-52 6c4 2 6 6 5 12" /><path className="white" d="M-54-8c4-2 6 3 3 6 5-1 7 5 2 7-1 4-7 5-8 0-5 0-6-6-2-7-2-4 2-8 5-6z" /><circle className="straw" cx={-53} cy={0} r={3} /></g>,
  <path key="ribbon" className="red" d="M-56 6c-9-8-15-4-12 4 3 4 8 1 12-4 5-8 14-6 12 3-2 5-8 2-12-3l-6 16 6-3 3 5z" />,
]

/** A jar with a belly and a rim, standing at `x`, `y`. */
function jar(x: number, y: number, w: number, h: number): string {
  const r = (v: number): string => v.toFixed(1)
  return `M${r(x - w * 0.24)} ${r(y)}C${r(x - w * 0.58)} ${r(y - h * 0.2)} ${r(x - w * 0.6)} ${r(y - h * 0.72)} ${r(x - w * 0.2)} ${r(y - h * 0.86)}v${r(-h * 0.06)}h${r(-w * 0.06)}v${r(-h * 0.08)}h${r(w * 0.52)}v${r(h * 0.08)}h${r(-w * 0.06)}v${r(h * 0.06)}C${r(x + w * 0.6)} ${r(y - h * 0.72)} ${r(x + w * 0.58)} ${r(y - h * 0.2)} ${r(x + w * 0.24)} ${r(y)}z`
}

/** Three jars one above the other, and the cord that lies crosswise over them. */
function Pile({ signs: [top, bare], faint }: Piece): ReactElement {
  const { high, faint: small, plain } = MEASURES.cords
  const widths = faint ? small : plain
  const all = widths.reduce((sum, w) => sum + w, 0)
  const up = (top ? [...widths].reverse() : [...widths]).map((w) => ({ w: cm(w), h: (cm(high) * w) / all }))
  let y = 0
  const jars = up.map(({ w, h }, i) => {
    const d = jar(0, y, w, h)
    y -= h
    return <path key={i} className="jar" d={d} />
  })
  const [low = 0, , upper = 0] = up.map(({ w }) => w / 2)
  const [first = 0, , last = 0] = up.map(({ h }) => h)
  const cord = [1, -1].map((side) => `M${side * 24} 5C${side * (low + 4)} ${-first * 0.1} ${side * low} ${-first * 0.7} ${side * low * 0.5} ${-first}L${-side * upper * 0.6} ${y + last}C${-side * upper * 1.25} ${y + last * 0.6} ${-side * upper * 0.9} ${y + 1} 0 ${y - 2}`)
  return (
    <>
      {jars}
      {!bare && cord.map((d) => <path key={d} className="cord-edge" d={d} />)}
      {!bare && cord.map((d) => <path key={d} className="cord" d={d} />)}
    </>
  )
}

/** One jar, round or with a flat foot, on the saddle or in its nest of straw. */
function Round({ signs: [round, bare], faint }: Piece): ReactElement {
  const w = cm(faint ? MEASURES.nests.faint : MEASURES.nests.plain)
  const nest = cm(MEASURES.nests.nest)
  const r = w / 2
  const n = (v: number): string => v.toFixed(1)
  return (
    <>
      {round ? (
        <path className="jar" d={`M${n(-r * 0.26)} ${n(-w * 0.97)}v-6h-3v-5h${n(r * 0.52 + 6)}v5h-3v6A${n(r)} ${n(r)} 0 1 1 ${n(-r * 0.26)} ${n(-w * 0.97)}z`} />
      ) : (
        <path className="jar" d={`M${n(-r * 0.86)} 0v-6h${n(r * 0.1)}C${n(-r * 1.08)} ${n(-w * 0.36)} ${n(-r * 1.04)} ${n(-w * 0.72)} ${n(-r * 0.4)} ${n(-w * 0.9)}v-5h-4v-5h${n(r * 0.8 + 8)}v5h-4v5C${n(r * 1.04)} ${n(-w * 0.72)} ${n(r * 1.08)} ${n(-w * 0.36)} ${n(r * 0.76)} -6h${n(r * 0.1)}v6z`} />
      )}
      {!bare && (
        <>
          <path className="straw" d={`M${n(-r - 9)} 5C${n(-r - 14)} ${n(-nest)} ${n(-r)} ${n(-nest - 3)} ${n(-r + 4)} ${n(-nest + 2)}c${n(r * 0.5)} 7 ${n(r * 1.5)} 7 ${n(2 * r - 8)} 0C${n(r)} ${n(-nest - 3)} ${n(r + 14)} ${n(-nest)} ${n(r + 9)} 5c${n(-r)} 7 ${n(-r * 1.4)} 7 ${n(-2 * r - 18)} 0z`} />
          <path className="thin" d={`M${n(-r - 5)} -3l9-9M${n(-r * 0.6)} 4l7-11M${n(-r * 0.1)} 6l-7-10M${n(r * 0.3)} 5l8-10M${n(r + 4)} -3l-9-8M${n(-r - 12)} -10l-7-5M${n(r + 11)} -9l8-4`} />
        </>
      )}
    </>
  )
}

/** A carrying pole in front of the first load, a jar hanging from each end. */
function Pole({ signs: [long, across], faint }: Piece): ReactElement {
  const { short, plain, faint: less } = MEASURES.gap
  const half = cm(long ? (faint ? less : plain) : short) / 2
  const ends = across ? [at(-half, -30), at(half, -30)] : [at(37, half - 8), at(37, -half - 8)]
  return (
    <>
      <path className="pole-edge" d={`M${ends.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}`} />
      <path className="pole" d={`M${ends.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}`} />
      {ends.map(([x, y]) => (
        <g key={`${x}`}>
          <path className="line" d={`M${x.toFixed(1)} ${y.toFixed(1)}l-6 9M${x.toFixed(1)} ${y.toFixed(1)}l6 9`} />
          <path className="hung" d={jar(x, y + 29, 19, 21)} />
        </g>
      ))}
    </>
  )
}

/** A jar with a neck, beside the first load: upright, or lying with its mouth towards us. */
function Neck({ signs: [long, upright], faint }: Piece): ReactElement {
  const { short, plain, faint: less } = MEASURES.arch
  const high = cm(long ? (faint ? less : plain) : short)
  const [x, y] = upright ? at(43, -4) : at(43, 40)
  const d = `M-8 0C-19-7-18-30-4-38V${-high + 8}h-4v-8h16v8h-4V-38C18-30 19-7 8 0z`
  return <path className="hung" transform={upright ? `translate(${x} ${y})` : `matrix(.51 .86 .6 -.36 ${x} ${y})`} d={d} />
}

const SHAPES: Record<Piece['rule'], (piece: Piece) => ReactElement> = { cords: Pile, nests: Round, gap: Pole, arch: Neck }

/** What the light shows of one sleeper. The two signs are shapes with an outline; no colour means anything. */
export interface Look {
  pieces: readonly Piece[]
  /** Size of the animal, which never changes what it carries. */
  size: number
  extra: number | null
  lit: boolean
  /** Its place in the row, from which coat and horns are taken. */
  n: number
}

/** How far the back of an animal is above the ground. */
const BACK = 52

/** The small lamp on the saddle, burning or not. */
function Lamp({ lit }: { lit: boolean }): ReactElement {
  return (
    <g transform="translate(-45 -9)">
      {lit && <circle className="glow" cx={0} cy={-24} r={19} />}
      <path className="line" d="M0-12v-4M0 0c1 5 4 7 9 7" />
      <path className="metal" d="M-7-12h14l-3 9h2v4h-12v-4h2z" />
      {lit && <path className="flame" d="M0-37c8 9 8 17 0 21-8-4-8-12 0-21z" />}
    </g>
  )
}

/** An animal asleep with all it carries. The ground is at 0. */
export function Sleeper({ pieces, size, extra, lit, n }: Look): ReactElement {
  const up = -BACK * size
  return (
    <>
      <g transform={`scale(${size}) translate(0 ${-BACK})`}>
        <path className="hoof" d="M-34 50h11v7h-12zM-9 51h11v7h-12z" />
        <path className={`coat ${COATS[(n * 5 + 1) % COATS.length]}`} d={FLEECE} />
        <path className="thin" d="M20 38c4 4 9 4 12 0M42 24c4 4 9 3 11-1M-8 42c4 3 8 3 11-1M46-6c3-3 8-3 10 1" />
        <path className="horn" d={HORNS[(n * 7 + 2) % HORNS.length]} />
        <path className="skin" d="M-72 16c-15-3-19 5-17 10 7 3 13 1 18-4zM-52 14c9-8 19-5 21 1-4 7-12 8-19 5z" />
        <path className="skin" d="M-75 20c4-9 19-13 25-5 5 7 0 17-5 24-4 6-3 14-9 17-8 3-15-2-14-10 1-9-1-17 3-26z" />
        <path className="thin" d="M-71 27c2 2 5 2 7 0M-57 25c2 2 5 1 6-1M-72 50l2 2M-63 50l2 1" />
        <path className="saddle" d="M-37-10L-4-24C14-26 30-18 37-8L39 9C22 12 8 18-4 24-16 22-28 12-40 6z" />
        {extra !== null && ODD[extra]}
      </g>
      <g transform={`translate(0 ${up})`}>
        <Lamp lit={lit} />
        {pieces.toReversed().map((piece) => {
          const Shape = SHAPES[piece.rule]
          return <Shape key={piece.rule} {...piece} />
        })}
      </g>
    </>
  )
}

/** How much room a saddle needs above it: more where a long neck may stand up. */
const headroom = (pieces: readonly Piece[]): number => (pieces.some(({ rule }) => rule === 'arch') ? 206 : 150)

/** One sleeper by itself, for what is shown and told outside the row. */
export function Figure({ look, label }: { look: Look; label: string }): ReactElement {
  const high = headroom(look.pieces)
  return (
    <svg className="yard" viewBox={`-108 ${-high} 216 ${high + 20}`} role="img" aria-label={label}>
      <ellipse className="ground" cx={0} cy={0} rx={96} ry={15} />
      <Sleeper {...look} />
    </svg>
  )
}

/** Stars, always the same ones: the night is as dark at the last sleeper as at the first. */
const STARS = 'M-158-128h.1M-131-141h.1M-97-133h.1M-149-96h.1M-164-70h.1M-60-145h.1M-20-138h.1M22-146h.1M61-134h.1M96-143h.1M128-101h.1M160-124h.1M163-78h.1M141-66h.1'

/** The window of the lantern sends its light down to the left; `x` and `y` are where it hangs. */
function lightFrom(x: number, y: number, half: number, high: number): string {
  return `M${x - 5} ${y - 6}L${x - 58} ${-high - 4}H${-half * 0.5}C${-half * 0.94} ${-high * 0.62} ${-half * 0.98} -22 ${-half * 0.84} 5C${-half * 0.5} 29 ${half * 0.5} 29 ${half * 0.8} 3C${half * 0.96} -26 ${x + 12} -70 ${x + 3} ${y + 12}z`
}

/**
 * The lantern at the tail of the tall beast and whoever lies in its light. The one before lies in the dark again
 * on the right, under its own small lamp if that one burns. Without a hand on the strap there is no light at all.
 */
export function Light({ look, before, wide, tall, points }: {
  look: Look | null
  before: Pick<Look, 'size' | 'lit' | 'n'> | null
  /** Shows a piece of the yard on both sides; a small screen has no room for it. */
  wide: boolean
  /** Leaves room for long necks. */
  tall: boolean
  /** Somebody's finger at the lamp. */
  points: boolean
}): ReactElement {
  const high = tall ? 206 : 152
  const half = wide ? 170 : 118
  const x = half - 24
  const y = 32 - high
  return (
    <svg className="yard night" viewBox={`${-half} ${-high} ${2 * half} ${high + 30}`} aria-hidden="true">
      <rect className="dark" x={-480} y={-high - 2} width={960} height={high + 40} />
      <path className="stars" d={STARS} transform={`translate(0 ${152 - high})`} />
      <path className="cliff" d="M-480-60l36-8 41 13 52-17 60 9 47-14 38 12 30-9v16l14-9 9 5 17-14 12 8 18-4 14-13 21 9 13-5 20 11 18-9 11 6 22-10 15 12 24-6 13-8 16 11 20-4 14 9 18-5 13 7 14-6 16 4 43-13 52 8 60-15 45 12 58-9 46 11V38H-480z" />
      <path className="floor" d="M-480-10c200-14 760-14 960 0V38H-480z" />
      {before && wide && (
        <g transform="translate(184 8) scale(.8)">
          <path className="lump" d={FLEECE} transform={`scale(${before.size}) translate(0 ${-BACK})`} />
          <g transform={`translate(0 ${-BACK * before.size})`}>
            <Lamp lit={before.lit} />
          </g>
        </g>
      )}
      {look && (
        <>
          <path className="light" d={lightFrom(x, y, half, high)} />
          <ellipse className="ground" cx={0} cy={0} rx={96} ry={15} />
          <path className="tail" d={`M${half + 6} ${y - 34}c-22 2-31 9-30 22`} />
          <path className="metal" d={`M${x - 4} ${y - 12}h8l5 6v19h-18v-19z`} />
          <path className="flame" d={`M${x - 5} ${y - 4}h9v13h-9z`} />
        </>
      )}
      {look ? (
        <g key={look.n} className="glides">
          <Sleeper {...look} />
          {points && <path className="finger" transform={`translate(-60 ${-BACK * look.size - 26})`} d="M0 0c-5-3-13-4-19-4 0-4-7-5-10-2-9 1-15 4-19 8l-18 1v14l19-1c6 4 17 4 20-1 3 0 5-4 3-6 3-1 3-4 2-5 8 1 17 0 22-4z" />}
        </g>
      ) : (
        <path className="lump" d={FLEECE} transform={`translate(0 ${-BACK})`} />
      )}
    </svg>
  )
}

/** The small lamp by itself, for the button that lights it. */
export function LampSign({ lit }: { lit: boolean }): ReactElement {
  return (
    <svg className="yard sign" viewBox={`-66 ${lit ? -54 : -41} 42 50`} aria-hidden="true">
      <Lamp lit={lit} />
    </svg>
  )
}

/** Where a sleeper lies in the yard, seen from above: the outer ring first, one gap for the pass at the bottom, a little more room between two families. */
function placeInRing(row: Row, i: number): readonly [number, number] {
  const [r, open] = row === 0 ? [92, 0.36] : [70, 0.42]
  const along = (i + 0.35 * Math.floor(i / FAMILY)) / (ROW - 1 + 0.35 * (ROW / FAMILY - 1))
  const turn = Math.PI / 2 + open + (row === 0 ? along : 1 - along) * 2 * (Math.PI - open)
  return [r * Math.cos(turn), r * Math.sin(turn)]
}

/** The whole yard from above: everybody who has been passed, and the small lamps one has lit. It shows how far one has come, and nothing of what they were worth. */
export function Ring({ lit }: { lit: readonly [readonly boolean[], readonly boolean[]] }): ReactElement {
  return (
    <svg className="yard ring" viewBox="-112 -108 224 216" aria-hidden="true">
      <path className="cliff" d="M-15 112l-2-14-14 3-19-8-19-14-16-17-13-22-7-26 3-28 7-27 15-23 16-19 23-13 23-8 26 2 25-1 22 12 21 15 14 23 10 25 4 27-5 27-9 24-18 22-19 15-21 9-8-2 1 13h-5l-2-13-13-1-3 15z" />
      <circle className="fire" cx={-25} cy={88} r={4} />
      <circle className="fire" cx={25} cy={88} r={4} />
      {([0, 1] as const).map((row) =>
        Array.from({ length: ROW }, (_, i) => {
          const [x, y] = placeInRing(row, i)
          const lamp = lit[row][i]
          return <circle key={`${row}${i}`} className={lamp ? 'bead' : lamp === undefined ? 'ahead' : 'passed'} cx={x.toFixed(1)} cy={y.toFixed(1)} r={lamp ? 2.7 : 1.7} />
        }),
      )}
    </svg>
  )
}
