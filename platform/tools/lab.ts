import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { LabReport } from '@/science/lab/report'
import { run, type Order } from '@/science/lab/run'
import { STATIONS } from '@/stations'

/**
 * Tries everything the platform believes about itself on invented people, and writes what came of it
 * for the Observatory. It reads with the numbers the platform has in use, whatever they are worth.
 *   npm run lab                  about ten minutes with one place, a quarter of an hour with thirteen
 *   npm run lab -- 400 --dry     fewer people, and nothing is written
 */
const args = process.argv.slice(2)
const dry = args.includes('--dry')
const people = Number(args.find((a) => /^\d+$/.test(a)) ?? 1600)
const stations = Object.values(STATIONS)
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
const report = LabReport.parse(step.value)

for (const heading of ['breaks', 'holds'] as const) {
  console.log(`\n${heading}`)
  for (const { says } of report[heading]) console.log(`  ${says.en}`)
}
const guessed = report.places.filter((p) => p.numbers === 'assumed').map((p) => p.station)
if (guessed.length > 0) console.log(`\nread with guessed numbers: ${guessed.join(', ')}`)

/** One finding to a line, so that a new run shows what has changed. */
const lines = Object.entries(report).map(([key, value]) => `${JSON.stringify(key)}: ${Array.isArray(value) ? `[\n${value.map((row) => JSON.stringify(row)).join(',\n')}\n]` : JSON.stringify(value)}`)
const text = `{\n${lines.join(',\n')}\n}\n`
console.log(`\n${report.people} people, ${report.visits} visits, ${Math.round((performance.now() - from) / 1000)} s, ${Math.round(text.length / 1000)} KB`)
if (Buffer.byteLength(text) > LIMIT) throw new Error('the report is too large for a page')
if (!dry) {
  const file = resolve(import.meta.dirname, '../src/data/lab.json')
  writeFileSync(file, text)
  console.log(`wrote ${file}`)
}
