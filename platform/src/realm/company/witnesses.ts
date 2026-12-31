import { bookStack, bucket, chest, lantern, rug, sack } from '@/engine/kit/furnishing'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import type { FigureLook } from '@/engine/figure/look'
import type { Text } from '@/i18n/text'
import type { StoryId } from '@/quests/model'

/** Who comes along on a road, and what travels with them. */
export interface Company {
  name: Text
  look: FigureLook
  /** The thing the story is about, small enough for the deck of a skiff. */
  thread(): Prop
}

const PLAIN: Omit<FigureLook, 'garment' | 'garmentColor' | 'garmentTrim' | 'headwear' | 'headColor'> = {
  size: 1, build: 1, skin: PAINT.skinB, hair: 'short', hairColor: PAINT.bark, headTrim: PAINT.gold, faceWear: 'bare', faceColor: PAINT.bark,
  sash: PAINT.wood, trousers: PAINT.slate, boots: PAINT.bark, cape: null, scarf: null, pack: 'none', packColor: PAINT.wood,
}

/** The eight witnesses. Each is named after a small useful thing. */
export const COMPANY: Record<StoryId, Company> = {
  'first-water': {
    name: { en: 'Bucket', fr: 'Seau' },
    look: { ...PLAIN, size: 0.97, build: 1.12, garment: 'poncho', garmentColor: PAINT.turquoise, garmentTrim: PAINT.bone, headwear: 'brim', headColor: PAINT.sand, faceWear: 'moustache', faceColor: PAINT.bone, hairColor: PAINT.bone },
    thread: () => bucket({ full: false }),
  },
  bell: {
    name: { en: 'Felt', fr: 'Feutre' },
    look: { ...PLAIN, build: 1.2, skin: PAINT.skinC, garment: 'coat', garmentColor: PAINT.moss, garmentTrim: PAINT.lemon, headwear: 'cap', headColor: PAINT.terracotta, faceWear: 'beard', faceColor: PAINT.iron, hairColor: PAINT.iron },
    thread: () => sack({ color: PAINT.moss, trim: PAINT.gold }),
  },
  'missing-hour': {
    name: { en: 'Abacus', fr: 'Boulier' },
    look: { ...PLAIN, size: 1.05, build: 0.9, garment: 'robe', garmentColor: PAINT.lavender, garmentTrim: PAINT.navy, headwear: 'crest', headColor: PAINT.navy, faceWear: 'goggles', faceColor: PAINT.gold },
    thread: () => bookStack(),
  },
  'long-table': {
    name: { en: 'Cloth', fr: 'Nappe' },
    look: { ...PLAIN, build: 1.1, skin: PAINT.skinA, hair: 'bun', hairColor: PAINT.terracotta, garment: 'tunic', garmentColor: PAINT.crimson, garmentTrim: PAINT.cream, headwear: 'none', headColor: PAINT.cream, scarf: PAINT.cream },
    thread: () => rug({ width: 1.1, depth: 0.7 }),
  },
  'before-wind': {
    name: { en: 'Shutter', fr: 'Volet' },
    look: { ...PLAIN, size: 1.04, garment: 'coat', garmentColor: PAINT.ochre, garmentTrim: PAINT.plum, headwear: 'hood', headColor: PAINT.plum, faceWear: 'veil', faceColor: PAINT.sand },
    thread: () => lantern({ on: true }),
  },
  handover: {
    name: { en: 'Latch', fr: 'Loquet' },
    look: { ...PLAIN, size: 0.95, garment: 'robe', garmentColor: PAINT.jade, garmentTrim: PAINT.gold, headwear: 'turban', headColor: PAINT.bone, faceWear: 'beard', faceColor: PAINT.bone, hairColor: PAINT.bone },
    thread: () => chest(),
  },
  barge: {
    name: { en: 'Pulley', fr: 'Poulie' },
    look: { ...PLAIN, size: 1.06, build: 1.22, skin: PAINT.skinD, garment: 'tunic', garmentColor: PAINT.azure, garmentTrim: PAINT.lemon, headwear: 'cap', headColor: PAINT.lemon, hairColor: PAINT.night },
    thread: () => sack({ color: PAINT.azure, trim: PAINT.lemon }),
  },
  'blank-map': {
    name: { en: 'Pocket', fr: 'Poche' },
    look: { ...PLAIN, size: 0.94, garment: 'coat', garmentColor: PAINT.rose, garmentTrim: PAINT.plum, headwear: 'cone', headColor: PAINT.bone, pack: 'satchel', hair: 'curls', hairColor: PAINT.night },
    thread: () => rug({ width: 0.9, depth: 0.9 }),
  },
}
