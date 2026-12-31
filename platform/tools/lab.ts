import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { z } from 'zod'
import { declareObservables } from '@/science/calibration'
import { STATION_IDS, type StationId } from '@/science/evidence'
import { headlines, LabReport, PART_IDS, PARTS } from '@/science/lab/report'
import { run, type Order } from '@/science/lab/run'
import { STATIONS } from '@/stations'
import type { Station } from '@/stations/contract'

/**
 * Tries everything the platform believes about itself on invented people, and writes what came of it
 * for the Observatory. It reads with the numbers the platform has in use, whatever they are worth.
 *   npm run lab                    about ten minutes with one place, a quarter of an hour with thirteen
 *   npm run lab -- 400 --dry       fewer people, and nothing is written
 *   npm run lab -- herald 400      this place alone, on the list of finished places or not: every finding is told, and nothing is written
 */
const args = process.argv.slice(2)
const named = STATION_IDS.filter((id) => args.includes(id))
const odd = args.filter((a) => a !== '--dry' && !/^\d+$/.test(a) && !named.some((id) => id === a))
if (odd.length > 0) throw new Error(`no such place: ${odd.join(', ')}`)
const dry = named.length > 0 || args.includes('--dry')
const people = Number(args.find((a) => /^\d+$/.test(a)) ?? 1600)
const stations = named.length > 0 ? await Promise.all(named.map(place)) : Object.values(STATIONS)
const order: Order = {
  seed: 'laboratory',
  // The more places there are, the fewer people each of them gets, or every new one would make the next run longer by as much as the first.
  people: Math.round(people / Math.sqrt(stations.length)),
  // The questions we registered ask for this many visitors before they say anything.
  crowd: Math.round(2.5 * people),
}
/** The page loads this file whole. */
const LIMIT = 200_000

const from = performance.now()
const trial = run(stations, order)
let step = trial.next()
let doing = ''
while (!step.done) {
  if (step.value.doing.en !== doing) {
    doing = step.value.doing.en
    console.log(`${String(Math.round(100 * step.value.done)).padStart(3)}%  ${doing}`)
  }
  step = trial.next()
}
const report = step.value

if (named.length > 0) {
  for (const part of PART_IDS) {
    console.log(`\n${PARTS[part].asks.en}`)
    for (const row of report[part]) console.log(`  ${row.outcome.padEnd(7)}${'station' in row && row.station ? `${row.station}: ` : ''}${row.says.en}`)
  }
  console.log('\nskills read in each thing and skills needed for it, in shares')
  for (const { each } of report.things) for (const { observable, asks, chances, worth } of each) console.log(`  ${observable.padEnd(22)}${asks.map((a) => `${a.skill} ${a.read} read, ${a.needed.value} needed (${a.needed.low} to ${a.needed.high})`).join('; ')}; ${chances} chances worth ${worth}`)
}
for (const heading of ['breaks', 'holds'] as const) {
  console.log(`\n${heading}`)
  for (const { says } of headlines(report, heading)) console.log(`  ${says.en}`)
}
const guessed = report.places.filter((p) => p.numbers === 'assumed').map((p) => p.station)
if (guessed.length > 0) console.log(`\nread with guessed numbers: ${guessed.join(', ')}`)

/** One finding to a line, so that a new run shows what has changed. */
const lines = Object.entries(z.encode(LabReport, report)).map(([key, value]) => `${JSON.stringify(key)}: ${Array.isArray(value) ? `[\n${value.map((row) => JSON.stringify(row)).join(',\n')}\n]` : JSON.stringify(value)}`)
const text = `{\n${lines.join(',\n')}\n}\n`
const size = Buffer.byteLength(text)
console.log(`\n${report.people} people, ${report.visits} visits, ${Math.round((performance.now() - from) / 1000)} s, ${Math.round(size / 1000)} KB`)
if (!dry) {
  const file = resolve(import.meta.dirname, '../src/data/lab.json')
  writeFileSync(file, text)
  console.log(`wrote ${file}`)
}
// After writing, so that nobody waits a quarter of an hour for nothing.
if (size > LIMIT) throw new Error('the report is too large for a page')

/** A place by its name, even if it is not on the list of finished places yet. */
async function place(id: StationId): Promise<Station> {
  const found: Record<string, Station | undefined> = await import(`../src/stations/${id}/index.ts`)
  const station = found[id]
  if (!station) throw new Error(`src/stations/${id}/index.ts has no place called ${id}`)
  declareObservables(station.observables)
  return station
}
