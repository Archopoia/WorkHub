import { PAINT } from '../kit/paint'
import type { Rng } from '@/core/rng'

/**
 * What a person wears. Looks are cosmetic by construction: the movement code never sees them
 * (tests/invariance.test.ts checks that no import path leads from Mover to here).
 */

export type Headwear = 'none' | 'cone' | 'brim' | 'turban' | 'hood' | 'helm' | 'crest' | 'cap' | 'veilhat'
export type FaceWear = 'bare' | 'goggles' | 'veil' | 'beard' | 'mask' | 'moustache'
export type Garment = 'tunic' | 'robe' | 'poncho' | 'coat'
export type Pack = 'none' | 'satchel' | 'tank' | 'bedroll' | 'quiver'
export type HairStyle = 'none' | 'short' | 'bun' | 'braid' | 'mane' | 'curls'

export interface FigureLook {
  /** Overall size, 1 = 1.78 m. The player's own body always uses 1. */
  size: number
  /** Width of the body, 1 = average. */
  build: number
  skin: string
  hair: HairStyle
  hairColor: string
  headwear: Headwear
  headColor: string
  headTrim: string
  faceWear: FaceWear
  faceColor: string
  garment: Garment
  garmentColor: string
  garmentTrim: string
  sash: string
  trousers: string
  boots: string
  cape: string | null
  scarf: string | null
  pack: Pack
  packColor: string
}

export const TRAVELLER: FigureLook = {
  size: 1,
  build: 1,
  skin: PAINT.skinB,
  hair: 'short',
  hairColor: PAINT.night,
  headwear: 'cone',
  headColor: PAINT.azure,
  headTrim: PAINT.gold,
  faceWear: 'goggles',
  faceColor: PAINT.gold,
  garment: 'tunic',
  garmentColor: PAINT.cream,
  garmentTrim: PAINT.crimson,
  sash: PAINT.crimson,
  trousers: PAINT.navy,
  boots: PAINT.bark,
  cape: PAINT.crimson,
  scarf: PAINT.gold,
  pack: 'satchel',
  packColor: PAINT.wood,
}

const SKINS = [PAINT.skinA, PAINT.skinB, PAINT.skinC, PAINT.skinD]
const CLOTH = [PAINT.cream, PAINT.bone, PAINT.turquoise, PAINT.jade, PAINT.lavender, PAINT.coral, PAINT.ochre, PAINT.azure, PAINT.rose, PAINT.plum, PAINT.moss, PAINT.lemon, PAINT.terracotta, PAINT.sky]
const DARK = [PAINT.navy, PAINT.slate, PAINT.bark, PAINT.plum, PAINT.iron, PAINT.night]
const HAIR = [PAINT.night, PAINT.bark, PAINT.wood, PAINT.bone, PAINT.iron, PAINT.terracotta]

/** A coherent stranger: random, but dressed by somebody with taste. */
export function strangerLook(rng: Rng): FigureLook {
  const main = rng.pick(CLOTH)
  const other = rng.pick(CLOTH.filter((c) => c !== main))
  const third = rng.pick(CLOTH.filter((c) => c !== main && c !== other))
  const headwear = rng.pick<Headwear>(['cone', 'brim', 'turban', 'hood', 'helm', 'crest', 'cap', 'none', 'veilhat', 'turban', 'none'])
  return {
    size: rng.range(0.92, 1.08),
    build: rng.range(0.9, 1.22),
    skin: rng.pick(SKINS),
    hair: headwear === 'none' ? rng.pick<HairStyle>(['short', 'bun', 'braid', 'mane', 'curls']) : 'short',
    hairColor: rng.pick(HAIR),
    headwear,
    headColor: rng.chance(0.5) ? other : third,
    headTrim: rng.pick([PAINT.gold, PAINT.crimson, main, PAINT.bone]),
    faceWear: rng.pick<FaceWear>(['bare', 'bare', 'beard', 'veil', 'goggles', 'moustache', 'bare', 'mask']),
    faceColor: rng.pick(HAIR),
    garment: rng.pick<Garment>(['tunic', 'robe', 'poncho', 'coat', 'robe']),
    garmentColor: main,
    garmentTrim: other,
    sash: third,
    trousers: rng.pick(DARK),
    boots: rng.pick([PAINT.bark, PAINT.slate, PAINT.wood, PAINT.night]),
    cape: rng.chance(0.4) ? other : null,
    scarf: rng.chance(0.4) ? third : null,
    pack: rng.pick<Pack>(['none', 'satchel', 'none', 'bedroll', 'tank', 'none']),
    packColor: rng.pick([PAINT.wood, PAINT.ochre, PAINT.iron, PAINT.clay]),
  }
}
