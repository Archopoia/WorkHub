import { z } from 'zod'
import { Both } from '@/core/schema'
import wardrobe from '@/data/wardrobe.json'
import type { FigureLook } from '@/engine/figure/look'
import type { Text } from '@/i18n/text'
import { DOMAIN_IDS, type DomainId } from '@/science/taxonomy'
import type { Belongings, Outfit } from './model'
import { holds, HUES, pay, type Pinches } from './purse'
import { Refusal } from './refusal'

/**
 * The character's sheet: what the traveller wears. It is looks and nothing else. These functions
 * are only ever given the clothes and the belongings, so they cannot see a visit, and nothing that
 * moves, deals or counts can see them (tests/wardrobe.test.ts).
 *
 * Shapes are not bought, and none is worth more than another: each lies somewhere in one of the
 * eight regions, and whoever goes there has it. What belongs to a body, skin and hair, was there from the start.
 */
const Hue = z.enum(DOMAIN_IDS)
const Data = z.object({
  paints: z.array(z.object({ id: z.string(), hex: z.string().regex(/^#[0-9a-f]{6}$/), name: Both })),
  undyed: z.array(z.string()),
  blends: z.array(z.tuple([Hue, Hue, z.string()])),
  skins: z.record(z.string(), z.string()),
  hairs: z.array(z.string()),
  parts: z.array(z.object({ id: z.string(), kind: z.enum(['shape', 'paint']), of: z.string().nullable(), name: Both })),
  shapes: z.array(z.object({ id: z.string(), part: z.string(), name: Both, region: Hue.nullable(), lies: Both.nullable() })),
  start: z.record(z.string(), z.string().nullable()),
})
const data = Data.parse(wardrobe)

/** Something about a traveller that can be chosen: a shape, or the colour of one. */
export interface Part {
  id: string
  kind: 'shape' | 'paint'
  /** The part whose colour it is; null for a part that stands on its own. */
  of: string | null
  name: Text
}

export interface Shape {
  id: string
  part: string
  name: Text
  /** The region it lies in; null for what everybody has from the start. */
  region: DomainId | null
  /** What is seen where it lies. */
  lies: Text | null
}

export interface Paint {
  id: string
  hex: string
  name: Text
}

export const PARTS: readonly Part[] = data.parts
export const SHAPES: readonly Shape[] = data.shapes
export const PAINTS: readonly Paint[] = data.paints

/** How everybody sets out: a short ochre coat, a bare head, a satchel across the chest. */
export const FIRST_OUTFIT: Outfit = data.start

/** The clothes of a journey and what they are paid with. */
export interface Clothes {
  outfit: Outfit
  belongings: Belongings
}

const HAIR = ['short', 'none', 'bun', 'braid', 'mane', 'curls'] as const satisfies readonly FigureLook['hair'][]
const HEADWEAR = ['none', 'cone', 'brim', 'turban', 'hood', 'helm', 'crest', 'cap', 'veilhat'] as const satisfies readonly FigureLook['headwear'][]
const FACE = ['bare', 'beard', 'moustache', 'goggles', 'veil', 'mask'] as const satisfies readonly FigureLook['faceWear'][]
const GARMENT = ['coat', 'tunic', 'robe', 'poncho'] as const satisfies readonly FigureLook['garment'][]
const PACK = ['satchel', 'none', 'tank', 'bedroll', 'quiver'] as const satisfies readonly FigureLook['pack'][]

const hexOf = new Map([...data.paints.map((p) => [p.id, p.hex] as const), ...Object.entries(data.skins)])

/**
 * An outfit as the figure needs it, always complete: a name the wardrobe does not know gives what
 * everybody starts with. Every body is the same size, because the size of a body moves differently.
 */
export function outfitLook(outfit: Outfit): FigureLook {
  const worn = (part: string): string | null => outfit[part] ?? null
  const shape = <T extends string>(part: string, all: readonly [T, ...T[]]): T => all.find((s) => s === worn(part)) ?? all[0]
  const ink = (part: string): string => {
    const hex = hexOf.get(worn(part) ?? '') ?? hexOf.get(data.start[part] ?? '')
    if (!hex) throw new Error(`wardrobe.json gives ${part} no colour to start with`)
    return hex
  }
  const headwear = shape('headwear', HEADWEAR)
  const faceWear = shape('faceWear', FACE)
  return {
    size: 1,
    build: 1,
    skin: ink('skin'),
    hair: shape('hair', HAIR),
    hairColor: ink('hairColor'),
    headwear,
    headColor: ink('headColor'),
    headTrim: ink('headTrim'),
    faceWear,
    faceColor: ink(faceWear === 'beard' || faceWear === 'moustache' ? 'hairColor' : 'faceColor'),
    garment: shape('garment', GARMENT),
    garmentColor: ink('garmentColor'),
    garmentTrim: ink('garmentTrim'),
    sash: ink('sash'),
    trousers: ink('trousers'),
    boots: ink('boots'),
    cape: worn('cape') && !borrowed({ ...outfit, headwear }) ? ink('capeColor') : null,
    scarf: worn('scarf') ? ink('scarfColor') : null,
    pack: shape('pack', PACK),
    packColor: ink('packColor'),
  }
}

/** The tall pointed hat over a cape is the figure of a well-known album. Ours keeps to its own clothes. */
function borrowed(outfit: Outfit): boolean {
  return outfit.headwear === 'cone' && Boolean(outfit.cape)
}

/** Whether somebody can put a shape on: from the start, or since they went where it lies. */
export function owns(belongings: Belongings, shape: Shape): boolean {
  return shape.region === null || belongings.shapes.includes(shape.id)
}

/** Picks up a piece of clothing where it lies. It stays for good. */
export function pickUp(belongings: Belongings, id: string): Belongings {
  const shape = SHAPES.find((s) => s.id === id && s.region !== null)
  if (!shape) throw new Refusal({ en: 'There is nothing like that to be found.', fr: 'Il n’y a rien de tel à trouver.' })
  return owns(belongings, shape) ? belongings : { ...belongings, shapes: [...belongings.shapes, id] }
}

/** Puts on a shape, or takes off a cape or a scarf with null. Changing clothes costs nothing. */
export function wear<C extends Clothes>(clothes: C, part: string, id: string | null): C {
  const shape = SHAPES.find((s) => s.part === part && s.id === id)
  const comesOff = id === null && FIRST_OUTFIT[part] === null
  if (!shape && !comesOff) throw new Refusal({ en: 'The wardrobe does not know this piece.', fr: 'La garde-robe ne connaît pas cette pièce.' })
  if (shape && !owns(clothes.belongings, shape)) {
    const region = HUES.find((h) => h.id === shape.region)?.region
    throw new Refusal({ en: `You have not found this yet. It lies here: ${region?.en}.`, fr: `Vous ne l’avez pas encore trouvé. L’endroit où chercher : ${region?.fr}.` })
  }
  const outfit = { ...clothes.outfit, [part]: id }
  if (borrowed(outfit))
    throw new Refusal({ en: 'The tall hat and a cape together belong to a hero from another album. Take one of them off first.', fr: 'Le grand chapeau pointu et la cape ensemble appartiennent au héros d’un autre album. Retirez d’abord l’un des deux.' })
  return { ...clothes, outfit }
}

/**
 * What a colour costs on a part, one entry for each way to make it: three pinches of a pigment, or
 * two and two of a pair that mixes to it. An empty price is a gift: undyed cloth, leather, the
 * colour a piece came in, and hair as it grows.
 */
export function pricesOf(part: string, paint: string): Pinches[] {
  if (!PARTS.some((p) => p.id === part && p.kind === 'paint') || !PAINTS.some((p) => p.id === paint)) return []
  if (FIRST_OUTFIT[part] === paint || (part === 'hairColor' ? data.hairs : data.undyed).includes(paint)) return [{}]
  const pigment = HUES.find((h) => h.paint === paint)
  if (pigment) return [{ [pigment.id]: 3 }]
  return data.blends.filter(([, , mixed]) => mixed === paint).map(([a, b]) => ({ [a]: 2, [b]: 2 }))
}

/** The colour two pigments give. */
export function mix(a: DomainId, b: DomainId): string | null {
  return data.blends.find(([x, y]) => (x === a && y === b) || (x === b && y === a))?.[2] ?? null
}

/** Dyes one part. Without a price in mind it takes the first way the pouch can pay for. */
export function dye<C extends Clothes>(clothes: C, part: string, paint: string, way?: Pinches): C {
  const ways = pricesOf(part, paint)
  const [first] = ways
  if (!first) throw new Refusal({ en: 'This part cannot take that colour.', fr: 'Cette partie ne prend pas cette couleur.' })
  if (clothes.outfit[part] === paint) return clothes
  const { purse, dyes } = clothes.belongings
  const price = ways.find((w) => (way ? DOMAIN_IDS.every((id) => w[id] === way[id]) : holds(purse, w))) ?? first
  const mixed = Object.keys(price).length === 2 && !dyes.includes(paint)
  return { ...clothes, outfit: { ...clothes.outfit, [part]: paint }, belongings: { ...pay(clothes.belongings, price), dyes: mixed ? [...dyes, paint] : dyes } }
}
