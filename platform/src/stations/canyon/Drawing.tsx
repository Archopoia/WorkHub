import type { ReactElement } from 'react'
import type { Text } from '@/i18n/text'
import { useText } from '@/ui/hooks'
import type { Form } from './dealing'
import { FLOOR, FRONT, middleLine, SPOTS, WIDTH, type Point, type Slit } from './rock'
import type { Course } from './run'
import type { Thing } from './story'
import './rock.css'

/** The rock as a drawing, in metres and from straight above. Whatever it shows is also said in words. */

const MIDDLE: Point = [0, -6]
/** From the middle to each of the six sides, and how far from a corner the rock begins to turn. */
const SIDE = 48
const CORNER = 10

type Place = (p: Point) => Point

const RAD = Math.PI / 180
const at = ([x, z]: Point): string => `${x.toFixed(1)} ${z.toFixed(1)}`
const between = ([ax, az]: Point, [bx, bz]: Point, share: number): Point => [ax + (bx - ax) * share, az + (bz - az) * share]
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i)

/** Puts a point where it lies when `middle` is in the middle of the picture and the heading `up` at its top. */
function turned(middle: Point, up: number): Place {
  const cos = Math.cos(up * RAD)
  const sin = Math.sin(up * RAD)
  return ([x, z]) => {
    const [dx, dz] = [x - middle[0], z - middle[1]]
    return [dx * cos + dz * sin, dz * cos - dx * sin]
  }
}

/** The outer wall, fold beside fold, like the hem of a curtain. */
const HEM: readonly Point[] = (() => {
  const corners = range(6).map((i): Point => [MIDDLE[0] + (SIDE / Math.cos(30 * RAD)) * Math.sin((30 + 60 * i) * RAD), MIDDLE[1] - (SIDE / Math.cos(30 * RAD)) * Math.cos((30 + 60 * i) * RAD)])
  const long = Math.hypot((corners[1] as Point)[0] - (corners[0] as Point)[0], (corners[1] as Point)[1] - (corners[0] as Point)[1])
  return corners.flatMap((corner, i) => {
    const [before, after] = [corners[(i + 5) % 6] as Point, corners[(i + 1) % 6] as Point]
    const [a, b] = [between(corner, before, CORNER / long), between(corner, after, CORNER / long)]
    const c = between(corner, after, 1 - CORNER / long)
    return [...range(4).map((k) => between(between(a, corner, k / 4), between(corner, b, k / 4), k / 4)), ...range(10).map((k) => between(b, c, k / 10))]
  })
})()

function hem(place: Place): string {
  const points = HEM.map(place)
  return `M${at(points.at(-1) as Point)}${points.map((p) => `A2.4 2.4 0 0 1 ${at(p)}`).join('')}Z`
}

function line(slit: Slit, place: Place): string {
  const [a, from, round, to, b] = middleLine(slit).map(place)
  return to && b ? `M${at(a as Point)}L${at(from as Point)}Q${at(round as Point)} ${at(to)}L${at(b)}` : `M${at(a as Point)}L${at(from as Point)}`
}

/** The edge at the mouth of the high hall, with teeth that point the way one drops. */
function ledge(slit: Slit, place: Place): string {
  const [hall, on] = middleLine(slit).map(place) as [Point, Point]
  const long = Math.hypot(on[0] - hall[0], on[1] - hall[1])
  const [ux, uz] = [(on[0] - hall[0]) / long, (on[1] - hall[1]) / long]
  const spot = (out: number, across: number): Point => [hall[0] + ux * out - uz * across, hall[1] + uz * out + ux * across]
  const half = WIDTH / 2 + 0.3
  return `M${at(spot(FLOOR, -half))}L${at(spot(FLOOR, half))}${[-1.6, 0, 1.6].map((x) => `M${at(spot(FLOOR, x - 0.75))}L${at(spot(FLOOR + 1.9, x))}L${at(spot(FLOOR, x + 0.75))}Z`).join('')}`
}

/** The way of the river out of the rock: through the wall of a hall, round the foot of the rock by the shorter side, and down along the road. */
function outlet(hall: number): Point[] {
  const [x, z] = SPOTS[hall] as Point
  const [dx, dz] = [x - MIDDLE[0], z - MIDDLE[1]]
  /** Degrees from the road, to either side. */
  const away = Math.atan2(dx, dz) / RAD
  const around = (turn: number): Point => {
    const off = Math.abs(((Math.abs(turn) + 30) % 60) - 30)
    const far = Math.min((SIDE + 6) / Math.cos(off * RAD), SIDE + 12)
    return [MIDDLE[0] + far * Math.sin(turn * RAD), MIDDLE[1] + far * Math.cos(turn * RAD)]
  }
  const steps = Math.ceil(Math.abs(away) / 5)
  return [[x, z], ...range(steps + 1).map((k) => around(steps === 0 ? 0 : away * (1 - k / steps))), [0, 66]]
}

/** What stands in the halls, each in a box of 24 by 24 around its middle. */
const ART: Record<Thing['id'], ReactElement> = {
  boat: (
    <>
      <path className="thin" d="M0 4v-15M-5-8h10M0-11l-10 14M0-11l10 14" />
      <path className="wood" d="M-11 3h22c-1 4-3 7-5 7h-12c-2 0-4-3-5-7z" />
    </>
  ),
  lamp: (
    <>
      <path className="iron" d="M-1 10v-15h2v15z" />
      <path className="iron" d="M-4.5 10.5h9v-2h-9z" />
      <path className="light" d="M-4-11h8l-1.5 7h-5z" />
      <path className="iron" d="M-5-10.5h10l-3-2.5h-4z" />
    </>
  ),
  crane: (
    <>
      <path className="thin" d="M-3-11l-7 4.5M-3-11l13 4.5M7-6v8a1.8 1.8 0 1 1-1.8 1.8" />
      <path className="gold" d="M-4.5 10v-21h3v21zM-10-7h20v2.5h-20z" />
      <path className="iron" d="M-8 10.5h10v-2.5h-10z" />
    </>
  ),
  bell: (
    <>
      <path className="wood" d="M-11 10.5v-21h22v21h-2.5v-18h-17v18z" />
      <circle className="iron" cx={0} cy={6.5} r={1.7} />
      <path className="gold" d="M-6.5 6c2-1.5 2-4 2-6.5 0-4 1.5-6 4.5-6s4.5 2 4.5 6c0 2.5 0 5 2 6.5z" />
    </>
  ),
  tree: <path className="bough" d="M0 11v-10M0 3l-6-5v-6M-6-2l-4-1M0 1l5-6v-6M5-5l5-2M0 1l-1-11" />,
  tower: (
    <>
      <path className="stone" d="M-5 10.5v-16h10v16z" />
      <path className="stone" d="M-7-5v-6h3v2.5h2.5v-2.5h3v2.5h2.5v-2.5h3v6z" />
      <path className="dark" d="M-1.7 10.5v-4a1.7 1.7 0 0 1 3.4 0v4z" />
    </>
  ),
  wheel: (
    <>
      <circle className="paddles" cx={0} cy={0} r={10} />
      <circle className="rim" cx={0} cy={0} r={8} />
      <path className="thin" d="M-8 0h16M0-8v16M-5.7-5.7l11.4 11.4M5.7-5.7l-11.4 11.4" />
      <circle className="wood" cx={0} cy={0} r={2.2} />
    </>
  ),
  chair: <path className="wood" d="M-6-11h2.5v10h9.5v11.5h-2.5v-8.5h-7v8.5h-2.5z" />,
  jar: <path className="clay" d="M-3.5-11h7v2.5c0 2 5.5 3 5.5 9.5 0 5-2.5 8-4.5 9.5h-9c-2-1.5-4.5-4.5-4.5-9.5 0-6.5 5.5-7.5 5.5-9.5z" />,
  bowls: (
    <>
      <path className="clay" d="M-9.5 3h19c0 5-4 7.5-9.5 7.5s-9.5-2.5-9.5-7.5z" />
      <path className="light" d="M-8.5-3h17c0 3-1 4.5-2.5 6h-12c-1.5-1.5-2.5-3-2.5-6z" />
      <path className="clay" d="M-7.5-9h15c0 3-1 4.5-2.2 6h-10.6c-1.2-1.5-2.2-3-2.2-6z" />
    </>
  ),
  cage: (
    <>
      <path className="light" d="M-7.5 8.5v-9a7.5 7.5 0 0 1 15 0v9z" />
      <path className="thin" d="M-3.7 8.5v-15.5M0 8.5v-16.5M3.7 8.5v-15.5M-7.5 1h15" />
      <circle className="ring" cx={0} cy={-10} r={1.8} />
      <path className="iron" d="M-9 11h18v-2.5h-18z" />
    </>
  ),
  cart: (
    <>
      <path className="thin" d="M-3.5-1v-11M3.5-1v-11" />
      <path className="wood" d="M-5.5 10.5v-13h11v13z" />
      <circle className="rim" cx={0} cy={5} r={5} />
      <path className="thin" d="M-5 5h10M0 0v10" />
    </>
  ),
  glass: (
    <>
      <path className="light" d="M-5.5-8.5h11c0 5-4 6-4 8.5s4 3.5 4 8.5h-11c0-5 4-6 4-8.5s-4-3.5-4-8.5z" />
      <path className="sand" d="M-5.2 8.5c.3-3 3-4 5.2-4s4.9 1 5.2 4z" />
      <path className="wood" d="M-7.5-8.5v-2.5h15v2.5zM-7.5 11v-2.5h15v2.5z" />
    </>
  ),
  horn: (
    <>
      <path className="iron" d="M-3 10.5l1.5-10h2l1.5 10z" />
      <path className="gold" d="M-10.5-1.5l11-3c4-1 7-3 8.5-6 2 4 2 12 0 16-1.5-3-4.5-5-8.5-6l-11-3z" transform="translate(0 1)" />
    </>
  ),
  cactus: (
    <>
      <path className="limbs" d="M0 11v-19M0 4h-7v-6M0 1h7v-7" />
      <path className="flesh" d="M0 11v-19M0 4h-7v-6M0 1h7v-7" />
    </>
  ),
}

/** A thing by itself, for beside a heading. */
export function Emblem({ id }: { id: Thing['id'] }): ReactElement {
  return (
    <svg className="canyon emblem" viewBox="-13 -13.5 26 26" aria-hidden="true">
      <g className="thing">{ART[id]}</g>
    </svg>
  )
}

/** Its lower tip is where the pole holds it. */
const Kite = (): ReactElement => (
  <g className="kite">
    <path className="tail" d="M0 0c5 0 4 5 8 4s3 5 7 4" />
    <path className="cloth" d="M0-20l7.5 8L0 0l-7.5-12z" />
    <path className="thin" d="M0-20V0M-7.5-12h15" />
  </g>
)

const Traveller = (): ReactElement => (
  <g className="traveller">
    <path d="M0-3c3 1 5 7 5.5 13h-11C-5-0-3-2 0-3z" />
    <circle cx={0} cy={-6} r={3.4} />
  </g>
)

/** A name under its thing, on two lines where it is long. */
function Name({ x, y, name }: { x: number; y: number; name: string }): ReactElement {
  const words = name.split(' ')
  const cut = name.length > 9 && words.length > 1 ? Math.ceil(words.length / 2) : words.length
  return (
    <text x={x.toFixed(1)} y={y.toFixed(1)}>
      {[words.slice(0, cut), words.slice(cut)].map((part, i) =>
        part.length > 0 ? (
          <tspan key={i} x={x.toFixed(1)} dy={i ? '1.05em' : 0}>
            {part.join(' ')}
          </tspan>
        ) : null,
      )}
    </text>
  )
}

/** The name of a thing without its article. */
const bare = ({ en, fr }: Text): Text => ({ en: en.replace(/^the /, ''), fr: fr.replace(/^(?:l[ae] |l’)/, '') })

const storey = (high: boolean, wet: boolean): string => `${high ? ' high' : ''}${wet ? ' wet' : ''}`

/** Where the rock is open to the outside: the front slit, and the hole through which a river has got out. */
interface Opening {
  walls: string
  floor: string
  wet: boolean
}
/** The front slit as far as the road, in the picture a little farther than its walls. */
const front = (place: Place, walls: number, floor = walls): Opening => {
  const to = (z: number): string => `M${at(place(SPOTS[FRONT] as Point))}L${at(place([0, z]))}`
  return { walls: to(walls), floor: to(floor), wet: false }
}

/** The slits and floors in the rock, dry or wet, and how one gets from one storey to the other. */
function Floors({ form: { high, slits }, halls, shown, openings, course, place, ink }: {
  form: Pick<Form, 'high' | 'slits'>
  halls: readonly number[]
  /** Slits to draw, by their numbers. */
  shown: readonly number[]
  openings: readonly Opening[]
  course: Course
  place: Place
  /** Width of the line around it all. */
  ink: number
}): ReactElement {
  const lines = shown.map((k) => {
    const slit = slits[k] as Slit
    return { k, slit, d: line(slit, place), wet: course.slits.has(k), up: slit.ends.every((h) => high.includes(h)) }
  })
  const spots = halls.map((hall) => ({ hall, spot: place(SPOTS[hall] as Point) }))
  return (
    <>
      {lines.map(({ k, d }) => (
        <path key={k} className="cut" strokeWidth={WIDTH + 2 * ink} d={d} />
      ))}
      {openings.map(({ walls }) => (
        <path key={walls} className="cut open" strokeWidth={WIDTH + 2 * ink} d={walls} />
      ))}
      {spots.map(({ hall, spot: [x, y] }) => (
        <circle key={hall} className="pit" cx={x} cy={y} r={FLOOR} />
      ))}
      {openings.map(({ floor, wet }) => (
        <g key={floor}>
          <path className={`slit${storey(false, wet)}`} d={floor} />
          {wet && <path className="ripples" d={floor} />}
        </g>
      ))}
      {lines.map(({ k, d, wet, up, slit }) => (
        <g key={k}>
          <path className={`slit${storey(up, wet)}`} d={d} />
          {/* A stair is pale down to its last step. */}
          {slit.way === 'stair' && <path className={`slit${storey(true, wet)}`} d={d} pathLength={100} strokeDasharray="50 100" />}
          {wet && <path className="ripples" d={d} />}
          {slit.way === 'stair' && <path className="steps" d={d} pathLength={100} strokeDasharray={`0 36 ${'1.2 2.8 '.repeat(8)}0 200`} />}
        </g>
      ))}
      {spots.map(({ hall, spot: [x, y] }) => (
        <circle key={hall} className={`hall${storey(high.includes(hall), course.halls.has(hall))}`} cx={x} cy={y} r={FLOOR - ink} />
      ))}
      {lines.map(({ k, slit }) => slit.way === 'ledge' && <path key={k} className="ledge" d={ledge(slit, place)} />)}
    </>
  )
}

/** The whole rock, turned as the view from up on a thing turns it: the kite at the top, oneself below. */
export function Rock({ form, things, course, up, here, kite, out }: {
  form: Pick<Form, 'halls' | 'high' | 'slits'>
  things: ReadonlyMap<number, Thing>
  course: Course
  /** The heading at the top of the picture. */
  up: number
  here?: number
  kite?: number
  /** The hall out of whose bung the river has found its way. */
  out?: number
}): ReactElement {
  const say = useText()
  const place = turned(MIDDLE, up)
  const spot = (hall: number): Point => place(SPOTS[hall] as Point)
  const openings = out === FRONT ? [] : [front(place, 42.6, 43.4)]
  if (out !== undefined) {
    const run = `M${outlet(out).map((p) => at(place(p))).join('L')}`
    openings.push({ walls: run, floor: run, wet: true })
  }
  return (
    <svg className="canyon rock" viewBox={out === undefined ? '-56 -56 112 112' : '-63 -63 126 132'} aria-hidden="true">
      <path className="top" d={hem(place)} />
      <Floors form={form} halls={form.halls} shown={range(form.slits.length)} openings={openings} course={course} place={place} ink={0.45} />
      {form.halls.map((hall) => {
        const [x, y] = spot(hall)
        const thing = things.get(hall) as Thing
        return (
          <g key={hall}>
            <g className="thing" transform={`translate(${at([x, y])}) scale(.36)`}>
              {ART[thing.id]}
            </g>
            {out === undefined && <Name x={x} y={y + 7} name={say(bare(thing.name))} />}
          </g>
        )
      })}
      {here !== undefined && (
        <g transform={`translate(${at([spot(here)[0] + 5, spot(here)[1] + 1])}) scale(.36)`}>
          <Traveller />
        </g>
      )}
      {kite !== undefined && (
        <g transform={`translate(${at([spot(kite)[0], spot(kite)[1] - 3.6])}) scale(.4)`}>
          <Kite />
        </g>
      )}
    </svg>
  )
}

/** One hall and the ways out of it, turned the way somebody on its floor looks. What lies behind the bends is not to be seen from there. */
export function Below({ form, thing, course, at: hall, up, ways }: { form: Pick<Form, 'halls' | 'high' | 'slits'>; thing: Thing; course: Course; at: number; up: number; ways: readonly number[] }): ReactElement {
  const place = turned(SPOTS[hall] as Point, up)
  return (
    <svg className="canyon below" viewBox="-12.5 -12.5 25 25" aria-hidden="true">
      <rect className="top" x={-20} y={-20} width={40} height={40} />
      <Floors form={form} halls={[hall]} shown={ways} openings={hall === FRONT ? [front(place, 48)] : []} course={course} place={place} ink={0.2} />
      <g className="thing" transform="translate(0 -1.2) scale(.26)">
        {ART[thing.id]}
      </g>
      <g transform="translate(0 3.4) scale(.2)">
        <Traveller />
      </g>
    </svg>
  )
}
