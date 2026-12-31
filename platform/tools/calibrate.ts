import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { STATION_IDS, type StationId } from '@/science/evidence'
import { calibrateStation } from '@/science/simulate'
import { STATIONS } from '@/stations'
import type { Station } from '@/stations/contract'

/**
 * Lets synthetic people play every station and writes what the model needs to know about each observable.
 *   npm run calibrate                       all stations, 1200 people each
 *   npm run calibrate -- 300 --dry          fewer people, and nothing is written
 *   npm run calibrate -- cistern 300 --dry  this one alone, on the list of finished places or not
 * The file always speaks about all stations at once, so nothing is written either when some are named.
 */

/**
 * What so few people show is of no use to anybody, but it is found again in a moment. It stands beside
 * the numbers as `probe`, and a test sees by it whether a station still plays by the same rules.
 */
const FEW = 60
const args = process.argv.slice(2)
const named = STATION_IDS.filter((id) => args.includes(id))
const odd = args.filter((a) => a !== '--dry' && !/^\d+$/.test(a) && !named.some((id) => id === a))
if (odd.length > 0) throw new Error(`no such place: ${odd.join(', ')}`)
const people = Number(args.find((a) => /^\d+$/.test(a)) ?? 1200)
const stations = named.length > 0 ? await Promise.all(named.map(place)) : Object.values(STATIONS)

const calibrations = stations.flatMap((s) => {
  const from = performance.now()
  const learned = calibrateStation(s, people)
  const probe = new Map(calibrateStation(s, FEW).map(({ observable, n, slope, difficulty }) => [observable, { n, slope, difficulty }]))
  console.log(`${s.id}: ${Math.round((performance.now() - from) / 1000)} s`)
  for (const x of learned) console.log(`  ${x.observable.padEnd(26)} slope ${x.slope.toFixed(2)}  difficulty ${x.difficulty.map((d) => d.toFixed(2)).join(' ')}`)
  return learned.map((x) => ({ ...x, probe: probe.get(x.observable) }))
})
if (named.length === 0 && !args.includes('--dry')) {
  const file = resolve(import.meta.dirname, '../src/data/calibration.json')
  writeFileSync(file, `${JSON.stringify(calibrations, null, 1)}\n`)
  console.log(`wrote ${file}`)
}

/** A place by its name, even if it is not on the list of finished places yet. */
async function place(id: StationId): Promise<Station> {
  const found: Record<string, Station | undefined> = await import(`../src/stations/${id}/index.ts`)
  const station = found[id]
  if (!station) throw new Error(`src/stations/${id}/index.ts has no place called ${id}`)
  return station
}
