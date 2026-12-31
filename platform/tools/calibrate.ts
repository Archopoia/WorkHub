import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { STATION_IDS } from '@/science/evidence'
import { calibrateStation } from '@/science/simulate'
import { STATIONS } from '@/stations'
import type { Station } from '@/stations/contract'

/**
 * Lets synthetic people play every station and writes what the model needs to know about each observable.
 *   npm run calibrate            all stations, 1200 people each
 *   npm run calibrate -- cistern 300 --dry
 * With --dry nothing is written, and a place need not be on the list of finished places yet.
 */
const args = process.argv.slice(2)
const dry = args.includes('--dry')
const people = Number(args.find((a) => /^\d+$/.test(a)) ?? 1200)
const wanted = STATION_IDS.filter((id) => args.includes(id))
const list: Station[] = dry
  ? await Promise.all(wanted.map(async (id) => ((await import(`../src/stations/${id}/index.ts`)) as Record<string, Station>)[id] as Station))
  : Object.values(STATIONS).filter((s) => wanted.length === 0 || wanted.includes(s.id))

const calibrations = list.flatMap((s) => {
  const from = performance.now()
  const c = calibrateStation(s, people)
  console.log(`${s.id}: ${Math.round((performance.now() - from) / 1000)} s`)
  for (const x of c) console.log(`  ${x.observable.padEnd(26)} slope ${x.slope.toFixed(2)}  difficulty ${x.difficulty.map((d) => d.toFixed(2)).join(' ')}`)
  return c
})
if (!dry) {
  const file = resolve(import.meta.dirname, '../src/data/calibration.json')
  writeFileSync(file, `${JSON.stringify(calibrations, null, 1)}\n`)
  console.log(`wrote ${file}`)
}
