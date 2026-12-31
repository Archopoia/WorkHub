import { z } from 'zod'
import { Both } from '@/core/schema'
import wardrobe from '@/data/wardrobe.json'
import type { Text } from '@/i18n/text'
import type { StationId } from '@/science/evidence'
import { StationSchema } from '@/science/schema'
import { DOMAIN_IDS, type DomainId } from '@/science/taxonomy'
import type { Belongings } from './model'
import { Refusal } from './refusal'

/**
 * Pigment. Every region of the land has a hue of its own, and there is some in the basin where
 * people wash their hands after a place.
 *
 * It is found by going somewhere, never earned: nothing in this file is told how a visit went,
 * who asked for it or how long it took, and an application gives what a free visit gives. Two
 * pinches of any hue can be exchanged for one of any other, so that no colour can be read as a skill.
 */
const Hues = z.record(z.enum(DOMAIN_IDS), z.object({ paint: z.string(), region: Both }))
const hues = Hues.parse(wardrobe.hues)
const hueOfPlace = new Map(Object.entries(z.partialRecord(StationSchema, z.enum(DOMAIN_IDS)).parse(wardrobe.places)))
const pigmentName = new Map(wardrobe.paints.map((p) => [p.id, p.name]))

export interface Hue {
  id: DomainId
  /** Its pot in the paint box. */
  paint: string
  /** Name of the pigment. */
  name: Text
  /** The region where it lies in the ground. */
  region: Text
}

/** The eight pigments, in the order of the compass. */
export const HUES: readonly Hue[] = DOMAIN_IDS.map((id) => {
  const { paint, region } = hues[id]
  const name = pigmentName.get(paint)
  if (!name) throw new Error(`wardrobe.json gives ${id} a paint without a name`)
  return { id, paint, region, name }
})

/** Pinches of pigment by hue: what a pouch holds, what a change costs. */
export type Pinches = Belongings['purse']

/** Things that lie about in the open land. A clue lies there once, the others come back with every season. */
export interface Find {
  kind: 'work' | 'clue' | 'seam' | 'wind'
  /** Its name in the land, up to 40 characters. */
  id: string
  hue: DomainId
}

const PLACE = 6
const PINCHES: Record<Find['kind'], number> = { work: 2, clue: 1, seam: 1, wind: 1 }
/** How many of a kind one season holds, so that nobody has a reason to comb the sand. */
const MOST: Record<Exclude<Find['kind'], 'clue'>, number> = { work: 24, seam: 96, wind: 24 }

/** The land changes four times a year. Nothing is lost when a season ends, and nothing says that one is ending. */
export function seasonOf(iso: string): string {
  const date = new Date(iso)
  return `${date.getUTCFullYear()}-${Math.floor(date.getUTCMonth() / 3) + 1}`
}

/**
 * After a place, whichever way it was left: finished or stopped early, in the world or on the plain
 * page, for a job or for nobody. Six pinches, once per place and season.
 */
export function washHands(belongings: Belongings, station: StationId, now: string): Belongings {
  const hue = hueOfPlace.get(station)
  return hue ? take(belongings, `place:${station}`, hue, PLACE, now, Number.POSITIVE_INFINITY) : belongings
}

/** Picks up something small in the open land. What was taken already is not there any more, and nothing is said about it. */
export function gather(belongings: Belongings, { kind, id, hue }: Find, now: string): Belongings {
  if (kind !== 'clue') return take(belongings, `${kind}:${id}`, hue, PINCHES[kind], now, MOST[kind])
  const mark = `clue:${id}`
  return belongings.finds.includes(mark) ? belongings : { ...belongings, finds: [...belongings.finds, mark], purse: plus(belongings.purse, { [hue]: PINCHES.clue }) }
}

/** The dyer gives one pinch of any hue for two of any other. */
export function exchange(belongings: Belongings, give: DomainId, get: DomainId): Belongings {
  if (give === get) throw new Refusal({ en: 'That would be the same pigment again.', fr: 'Ce serait de nouveau le même pigment.' })
  const { purse } = pay(belongings, { [give]: 2 })
  return { ...belongings, purse: plus(purse, { [get]: 1 }) }
}

/** Whether a pouch holds enough. */
export function holds(purse: Pinches, price: Pinches): boolean {
  return DOMAIN_IDS.every((id) => (purse[id] ?? 0) >= (price[id] ?? 0))
}

/** Takes a price out of the pouch, or says what is missing. */
export function pay(belongings: Belongings, price: Pinches): Belongings {
  if (!holds(belongings.purse, price)) {
    const what = pinches(price)
    throw new Refusal({ en: `This takes ${what.en}. Pigment is found by going to places, however they go.`, fr: `Il faut ${what.fr}. On trouve du pigment en allant dans les lieux, quoi qu’il s’y passe.` })
  }
  return { ...belongings, purse: Object.fromEntries(DOMAIN_IDS.map((id) => [id, (belongings.purse[id] ?? 0) - (price[id] ?? 0)] as const).filter(([, n]) => n > 0)) }
}

/** An amount in words: "2 pinches of azurite and 2 of saffron". */
export function pinches(amount: Pinches): Text {
  const parts = HUES.flatMap(({ id, name }) => {
    const n = amount[id] ?? 0
    return n > 0 ? [{ n, name }] : []
  })
  const list = (unit: (n: number) => string, of: (name: Text) => string, and: string, none: string): string => parts.map(({ n, name }, i) => `${n} ${i === 0 ? `${unit(n)} ` : ''}${of(name)}`).join(and) || none
  return {
    en: list((n) => (n === 1 ? 'pinch' : 'pinches'), (name) => `of ${name.en}`, ' and ', 'no pigment'),
    fr: list((n) => (n === 1 ? 'pincée' : 'pincées'), (name) => (/^[aeiou]/.test(name.fr) ? `d’${name.fr}` : `de ${name.fr}`), ' et ', 'aucun pigment'),
  }
}

/** One find per season. Marks of seasons that are over are forgotten, or the list would grow for ever. */
function take(belongings: Belongings, thing: string, hue: DomainId, amount: number, now: string, most: number): Belongings {
  const season = seasonOf(now)
  const finds = belongings.finds.filter((f) => f.startsWith('clue:') || f.endsWith(`:${season}`))
  const mark = `${thing}:${season}`
  const kind = `${thing.split(':')[0]}:`
  if (finds.includes(mark) || finds.filter((f) => f.startsWith(kind)).length >= most) return belongings
  return { ...belongings, finds: [...finds, mark], purse: plus(belongings.purse, { [hue]: amount }) }
}

function plus(purse: Pinches, more: Pinches): Pinches {
  return Object.fromEntries(DOMAIN_IDS.map((id) => [id, (purse[id] ?? 0) + (more[id] ?? 0)] as const).filter(([, n]) => n > 0))
}
