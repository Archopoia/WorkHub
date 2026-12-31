import { createRng, hashString } from '@/core/rng'
import type { Station } from '@/stations/contract'
import type { Calibration } from './calibration'
import type { Evidence } from './evidence'
import { fitObservable, type Sample } from './fit'
import { drawPerson, present, type Person } from './people'

/** Lets a synthetic person play a station once. */
export function playOnce<F, S, A>(station: Station<F, S, A>, person: Person, options: { seed: number; band: 1 | 2 | 3; family?: number; familiar?: number }): { evidence: Evidence[]; behind: Map<string, number>; reading: ReturnType<Station<F, S, A>['rules']['read']> } {
  const rng = createRng(options.seed).fork('play')
  const who = present(person, station.id, options.familiar ?? 0, rng.fork('day'))
  const form = station.rules.deal({ seed: options.seed, band: options.band, family: options.family ?? 0, free: false })
  const reading = station.rules.read(form, station.policy(form, who, rng.fork('hands')))
  return { evidence: reading.evidence, reading, behind: new Map(station.observables.map((o) => [o.id, who.behind(o)])) }
}

/** Finds the numbers that describe how synthetic people fare at a station. */
export function calibrateStation(station: Station, people: number, label = 'calibration'): Calibration[] {
  const samples = new Map<string, Sample[]>(station.observables.map((o) => [o.id, []]))
  const rng = createRng(hashString(`${label}:${station.id}`))
  for (let i = 0; i < people; i++) {
    const person = drawPerson(rng.fork(`p${i}`))
    const band = ((i % 3) + 1) as 1 | 2 | 3
    const { evidence, behind } = playOnce(station, person, { seed: rng.int(1, 2 ** 31), band, family: i % station.families.length })
    for (const e of evidence) samples.get(e.observable)?.push({ level: e.level, u: behind.get(e.observable) as number, hits: e.hits, of: e.of })
  }
  return station.observables.map((o) => fitObservable(o, samples.get(o.id) ?? [], 'simulated', people))
}
