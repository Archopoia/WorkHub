import type { Rng } from '@/core/rng'
import type { Play } from '@/science/practice'
import type { Band, Deal } from '@/stations/contract'
import type { PlaceCard } from './catalogue'
import type { Leg, Quest, Road } from './model'

/**
 * A quest dealt to one person.
 *
 * Every form is drawn here, before the first step, and sealed. Nothing that happens afterwards is
 * known to this file: not how a visit went, not what was bought or worn, not how far somebody got.
 */

/**
 * Deals the road of one application. `entropy` comes from outside, from the mailbox or the device,
 * and is fresh for every application: without it nobody can work out the forms beforehand.
 */
export async function dealRoad(job: { id: string; edition: number; quest: Quest }, application: string, entropy: Uint8Array, met: readonly Play[], places: readonly PlaceCard[]): Promise<Road> {
  // Everything is read before the first wait, so nobody can change the road while it is being dealt.
  const salt = hex(entropy)
  const { id, edition, quest } = job
  const { story, nightAfter } = quest
  const drawing = quest.stops.map(async ({ station, band, about }, i): Promise<Leg> => {
    const place = places.find((p) => p.station === station)
    if (!place) throw new Error(`${station} is not open: this road cannot be dealt`)
    const families = leastMet(place, met)
    const [seed, turn] = await numbers(`${salt}/${application}/${i}`)
    return { station, deal: { seed, band, family: families[turn % families.length] ?? 0, free: false, about: [...about] } }
  })
  const road = { job: id, edition, application, story, legs: await Promise.all(drawing), nightAfter }
  return { ...road, seal: await fingerprint(road) }
}

/** Whether a road is still the one that was dealt. A visit to a road that is not does not count. */
export async function sealHolds({ seal, ...road }: Road): Promise<boolean> {
  return seal === (await fingerprint(road))
}

/** A form for somebody who only wants to look at a place. Tasks that are kept for applications stay out of it. */
export function exploreDeal(place: PlaceCard, met: readonly Play[], band: Band, rng: Rng): Deal {
  return { seed: rng.int(0, 2 ** 32 - 1), band, family: rng.pick(leastMet(place, met)), free: true }
}

/**
 * The sets of rules somebody has met least at a place, whether or not it counted. Knowing a set of rules
 * helps with it, so those who come back get another one; among equals the draw is even for everybody.
 */
function leastMet(place: PlaceCard, met: readonly Play[]): number[] {
  const doses = place.families.map((_, family) => met.filter((p) => p.station === place.station && p.family === family).reduce((sum, p) => sum + p.dose, 0))
  const least = Math.min(...doses)
  return doses.flatMap((dose, family) => (dose === least ? [family] : []))
}

/** Two numbers nobody can foresee without the words they come from: 32 bits each, as many as `createRng` can use. */
async function numbers(words: string): Promise<[number, number]> {
  const view = new DataView(await digest(words))
  return [view.getUint32(0), view.getUint32(4)]
}

/** The same content always gives the same fingerprint, however its fields are ordered. */
async function fingerprint(content: unknown): Promise<string> {
  return hex(new Uint8Array(await digest(JSON.stringify(canonical(content)))))
}

function digest(words: string): Promise<ArrayBuffer> {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(words))
}

function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical)
  if (value === null || typeof value !== 'object') return value
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, v]) => [key, canonical(v)]))
}

function hex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}
