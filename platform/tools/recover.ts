import { writeFileSync, existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createRng } from '@/core/rng'
import { recovered } from '@/science/checks/recovered'
import { resultsOf } from '@/science/checks/results'
import { drawPerson } from '@/science/people'
import { playOnce } from '@/science/simulate'
import type { Participant, Study } from '@/science/study'
import { STATIONS } from '@/stations'

/**
 * Do the rules of a place find a skill that was put in? Invented people play the real rules of every
 * place once, and what is noted is held against the skill they were given. The Observatory shows it,
 * and a place that does not pass stays on the lowest rung.
 *
 *   npm run recover    every finished place, 1500 people each
 */
const [count = '1500', ...only] = process.argv.slice(2)
const people = Number(count)
const file = resolve(import.meta.dirname, '../src/data/recovered.json')

const rows = Object.values(STATIONS)
  .filter((s) => Object.keys(s.claims).length > 0 && (only.length === 0 || only.includes(s.id)))
  .flatMap((station) => {
    const rng = createRng(`recover ${station.id}`)
    const invented = Array.from({ length: people }, (_, who): Participant => {
      const own = rng.fork(`p${who}`)
      const person = drawPerson(own.fork('person'))
      const band = ((who % 3) + 1) as 1 | 2 | 3
      const family = who % station.families.length
      const seed = own.int(1, 2 ** 31)
      const { reading } = playOnce(station, person, { seed, band, family })
      return {
        person: `p-recover-${String(who).padStart(5, '0')}`,
        visits: [{ station: station.id, edition: station.edition, deal: { seed, band, family, free: false }, day: 0, index: 0, familiar: 0, dose: 1, counted: true, evidence: reading.evidence, commitments: [], measures: {}, conditions: { frameTime: 1 / 60, device: 'keyboard', lang: 'en', away: 0 } }],
        background: {},
        outside: {},
        truth: { ...person.skill },
      }
    })
    const study: Study = { name: `Invented people at ${station.id}`, source: 'synthetic', madeOn: 'our assumptions', people: invented }
    const round = (v: number): number => Math.round(v * 1000) / 1000
    return recovered(study, resultsOf(study)).map((c) => ({ station: c.station, edition: c.edition, skill: c.skill, people, verdict: c.verdict, follows: c.numbers ? round(Math.min(1, c.numbers.follows.value)) : null, low: c.numbers ? round(Math.min(1, c.numbers.follows.low)) : null }))
  })

for (const r of rows) console.log(r.station.padEnd(11), r.skill.padEnd(13), r.verdict.padEnd(6), r.follows)
const kept = only.length > 0 && existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as typeof rows).filter((r) => !only.includes(r.station)) : []
writeFileSync(file, `${JSON.stringify([...kept, ...rows], null, 1)}\n`)
