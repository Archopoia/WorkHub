import { useEffect, useState } from 'react'
import type { Game } from '@/game/Game'
import type { Text } from '@/i18n/text'
import type { Chart, Road } from '@/realm/chart'
import { station } from '@/stations'
import { ARMS, bed, LAND, spot } from '@/world/land'
import { useText } from '../hooks'
import { said } from '@/core/schema'
import { useLang } from '../hooks'

const T = {
  title: { en: 'The land', fr: 'Le pays' },
  hub: { en: 'The square', fr: 'La place' },
  you: { en: 'You', fr: 'Vous' },
  close: { en: 'Close the map', fr: 'Fermer la carte' },
  road: { en: 'Your road, for {job}', fr: 'Votre route, pour {job}' },
  none: { en: 'Everybody on the square with a name above their head has work to offer.', fr: 'Sur la place, toutes les personnes dont le nom est écrit ont du travail à proposer.' },
} satisfies Record<string, Text>

const line = (points: ReadonlyArray<readonly [number, number]>): string => points.map(([x, z], i) => `${i ? 'L' : 'M'}${x.toFixed(0)} ${z.toFixed(0)}`).join('')

/** The map: the dry river, what stands along it, one's own road, and where one is. */
export function MapSheet({ chart, game, onClose }: { chart: Chart; game: Game; onClose(): void }): React.ReactElement {
  const t = useText()
  const lang = useLang()
  const [me, setMe] = useState(() => where(game))
  useEffect(() => {
    const timer = setInterval(() => setMe(where(game)), 150)
    return () => clearInterval(timer)
  }, [game])
  const { travelled, camps, places } = chart
  const mine = new Set(travelled?.spots)
  const r = LAND.radius * 1.02
  const size = r / 34
  const label = (x: number, z: number, text: string, strong: boolean, below = 1): React.ReactElement => (
    <text x={x} y={z + below * size * 2.1} fontSize={size * (strong ? 1.5 : 1.2)} fontWeight={strong ? 700 : 500} textAnchor="middle">
      {text}
    </text>
  )
  const houses = (roads: readonly Road[]): string => [...new Set(roads.map((x) => x.house.name))].slice(0, 2).join(', ')
  return (
    <div className="map" role="dialog" aria-label={t(T.title)}>
      <svg viewBox={`${-r} ${-r} ${2 * r} ${2 * r}`}>
        <circle className="map-land" r={r * 0.99} />
        {ARMS.map((arm) => (
          <path key={`${arm.from}${arm.to}`} className="map-bed" d={line(bed(arm))} strokeWidth={size * 0.35} />
        ))}
        {travelled && <path className="map-road" d={line(travelled.course.points)} strokeWidth={size * 0.7} />}
        <circle className="map-hub" r={size * 1.3} />
        {label(0, 0, t(T.hub), false)}
        {[...places.values()].map((p) => {
          const { x, z } = spot(p.spot)
          const on = mine.has(p.spot)
          return (
            <g key={p.spot} className="map-place" data-mine={on} data-awake={p.awake !== null}>
              <circle cx={x} cy={z} r={size * (on ? 1 : 0.65)} />
              {(on || !travelled) && label(x, z, t(station(p.station).name), on)}
            </g>
          )
        })}
        {[...camps].map(([id, roads]) => {
          const { x, z } = spot(id)
          const on = travelled?.spring === id
          return (
            <g key={id} className="map-house" data-mine={on}>
              <path d={`M${x - size} ${z + size * 0.8}V${z - size * 0.2}L${x} ${z - size * 1.3}L${x + size} ${z - size * 0.2}V${z + size * 0.8}Z`} />
              {label(x, z, houses(on && travelled ? [travelled] : roads), on, z > r * 0.8 ? -1 : 1)}
            </g>
          )
        })}
        <g className="map-me" transform={`translate(${me.x} ${me.z}) rotate(${me.turn})`}>
          <path d={`M0 ${-size * 1.8}L${size * 1.1} ${size * 1.2}L0 ${size * 0.6}L${-size * 1.1} ${size * 1.2}Z`} />
        </g>
      </svg>
      <p className="map-words">{travelled ? t(T.road, { job: said(travelled.job.title, lang) }) : t(T.none)}</p>
      <button type="button" className="visually-hidden" onClick={onClose}>
        {t(T.close)}
      </button>
    </div>
  )
}

function where({ player }: Game): { x: number; z: number; turn: number } {
  return { x: player.position.x, z: player.position.z, turn: (player.yaw * 180) / Math.PI }
}
