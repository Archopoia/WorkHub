import { createRng } from '@/core/rng'
import type { Text } from '@/i18n/text'
import type { StationId } from '@/science/evidence'
import { drawPerson } from '@/science/people'
import { playOnce } from '@/science/simulate'
import { isFacetId, type FacetId } from '@/science/taxonomy'
import { STATIONS } from '@/stations'

/** Share of hits of those with least and with most of a skill, for one thing that is counted. */
export interface Tried {
  observable: string
  name: Text
  skill: FacetId
  low: number
  high: number
}

/** How long the page may stand still at a time, in milliseconds. */
const BREATH = 30

/** Lets newly invented people play a place in this browser, and compares the third with least of the skill with the third with most. */
export async function tryOut(id: StationId, people: number, tell: (played: number) => void): Promise<Tried[]> {
  const station = STATIONS[id]
  if (!station) return []
  const rng = createRng(crypto.getRandomValues(new Uint32Array(1))[0] ?? 1)
  const lived: Array<{ skill: Record<FacetId, number>; share: Map<string, number> }> = []
  let since = performance.now()
  for (let i = 0; i < people; i++) {
    const person = drawPerson(rng.fork(`p${i}`))
    const { evidence } = playOnce(station, person, { seed: rng.int(1, 2 ** 31), band: ((i % 3) + 1) as 1 | 2 | 3, family: i % station.families.length })
    const sums = new Map<string, { hits: number; of: number }>()
    for (const e of evidence) {
      const s = sums.get(e.observable) ?? { hits: 0, of: 0 }
      sums.set(e.observable, { hits: s.hits + e.hits, of: s.of + e.of })
    }
    lived.push({ skill: person.skill, share: new Map([...sums].map(([o, s]) => [o, s.hits / s.of])) })
    if (performance.now() - since < BREATH) continue
    tell(i + 1)
    await new Promise((done) => setTimeout(done, 0))
    since = performance.now()
  }
  return station.observables.flatMap((o): Tried[] => {
    const [main] = Object.entries(o.loads).toSorted(([, a], [, b]) => b - a)
    const skill = main?.[0]
    if (o.use !== 'scored' || !skill || !isFacetId(skill)) return []
    const rows = lived.flatMap((p) => (p.share.has(o.id) ? [{ z: p.skill[skill], share: p.share.get(o.id) ?? 0 }] : [])).sort((a, b) => a.z - b.z)
    const third = Math.floor(rows.length / 3)
    if (third === 0) return []
    const mean = (part: typeof rows): number => part.reduce((sum, r) => sum + r.share, 0) / part.length
    return [{ observable: o.id, name: o.name, skill, low: mean(rows.slice(0, third)), high: mean(rows.slice(-third)) }]
  })
}
