import { DOMAINS } from '@/science/taxonomy'
import { useHud, useText } from '../hooks'

const WIDTH = 330
const SPAN = Math.PI * 0.95

function offset(bearing: number, heading: number): number {
  let d = (bearing - heading) % (Math.PI * 2)
  if (d > Math.PI) d -= Math.PI * 2
  if (d < -Math.PI) d += Math.PI * 2
  return d
}

const LETTERS = { en: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], fr: ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'] }

/** The eight directions as a ruler: what lies ahead, and where the goal is. */
export function CompassStrip(): React.ReactElement {
  const heading = useHud((s) => s.heading)
  const marks = useHud((s) => s.marks)
  const t = useText()
  const at = (bearing: number): number | null => {
    const d = offset(bearing, heading)
    return Math.abs(d) > SPAN / 2 ? null : WIDTH / 2 + (d / SPAN) * WIDTH
  }
  const letters = { en: t({ en: 'en', fr: 'fr' }) as 'en' | 'fr' }.en
  return (
    <svg className="strip" width={WIDTH} height="46" viewBox={`0 0 ${WIDTH} 46`} aria-hidden="true">
      <rect x="2" y="6" width={WIDTH - 4} height="27" rx="4" fill="#fffaf0" stroke="#1d1826" strokeWidth="2.4" />
      {Array.from({ length: 48 }, (_, i) => {
        const x = at((i / 48) * Math.PI * 2)
        return x === null || i % 6 === 0 ? null : <path key={i} d={`M${x} 32v${i % 3 === 0 ? -8 : -5}`} stroke="#1d1826" strokeWidth="1.300" />
      })}
      {DOMAINS.map((d, i) => {
        const x = at((d.angle * Math.PI) / 180)
        if (x === null || x < 16 || x > WIDTH - 16) return null
        return (
          <g key={d.id}>
            <rect x={x - 14} y="9" width="28" height="21" rx="3" fill={d.color} />
            <text x={x} y="25" textAnchor="middle" fontFamily="var(--body)" fontWeight="700" fontSize="13" fill="#fff">
              {LETTERS[letters][i]}
            </text>
          </g>
        )
      })}
      {marks.map((m) => {
        const d = offset(m.bearing, heading)
        const x = WIDTH / 2 + (Math.max(-SPAN / 2 + 0.06, Math.min(SPAN / 2 - 0.06, d)) / SPAN) * WIDTH
        return <path key={m.id} d={`M${x} 27l-8 15h16z`} fill={m.color} stroke="#1d1826" strokeWidth="2.200" strokeLinejoin="round" />
      })}
    </svg>
  )
}
