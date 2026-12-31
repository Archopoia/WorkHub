import { mix } from '@/ui/kit/landscape/hours'

/** The paint box of the world, name for name: `--paint-…` in src/ui/base.css. A canvas cannot read names, so the numbers stand here once more. */
export const PAINT = {
  bone: '#f4ead6', cream: '#f1dcb6', sand: '#e9c79c', ochre: '#dba65f', clay: '#d98f74', terracotta: '#c56f56',
  coral: '#ec8d7a', rose: '#eebfb4', crimson: '#c4343f', gold: '#f0c04f', lemon: '#f7e08a', olive: '#a9a865',
  moss: '#7fa56f', leaf: '#9cc08a', jade: '#5f9f92', turquoise: '#4fb7b9', sky: '#9bd3d6', azure: '#4a8fb5',
  navy: '#2f4a6d', plum: '#7a4b78', lavender: '#b9a5cf', mauve: '#b9727a', wood: '#c08a5b', bark: '#8c6350',
  iron: '#6b7486', slate: '#4b5469', night: '#2a2740',
} as const

/** Where nothing is painted: `--paper` in the same file. */
export const WHITE = '#fffaf0'

/** Water in the open, and the same where it is deep or lies in shade. */
export const WATER = PAINT.turquoise
export const DEEP_WATER = '#3d8f9d'

/** Light on water: a few level strokes. */
export const SHINE = '#e6f6ec'

/** The floor of a basin that has run dry. */
export const DRY_FLOOR = '#c79a76'

/** What is particular about the ground in one of the eight directions. Clockwise from north, as the compass of skills. */
export interface Region {
  /** The stone of its landmark, a second stone next to it, and the tone of its light layers. */
  rock: string
  second: string
  pale: string
  grass: string
  deep: string
  /** Crowns of the umbrella trees, leaves of the palms. */
  crown: string
  palm: string
  flower: string
}

const p = PAINT
const region = (rock: string, second: string, grass: string, crown: string, palm: string, flower: string): Region => ({ rock, second, pale: mix(rock, p.bone, 0.62), grass, deep: mix(grass, p.jade, 0.4), crown, palm, flower })

/** The colours of the world's own regions (src/engine/nature/regions.ts), mixed from the same paints. */
export const REGIONS: readonly Region[] = [
  region(mix(p.lavender, p.rose, 0.35), mix(p.lavender, p.sky, 0.3), mix(p.leaf, p.sky, 0.35), p.lavender, mix(p.jade, p.sky, 0.35), p.lavender),
  region(mix(p.ochre, p.sand, 0.45), p.ochre, mix(p.leaf, p.lemon, 0.4), mix(p.leaf, p.lemon, 0.6), p.moss, p.lemon),
  region(mix(p.clay, p.coral, 0.3), mix(p.clay, p.rose, 0.6), mix(p.moss, p.leaf, 0.55), p.moss, p.jade, p.coral),
  region(mix(p.terracotta, p.clay, 0.45), mix(p.coral, p.rose, 0.5), p.leaf, mix(p.coral, p.rose, 0.5), p.moss, p.rose),
  region(mix(p.clay, p.ochre, 0.5), mix(p.ochre, p.terracotta, 0.35), mix(p.olive, p.lemon, 0.35), p.olive, mix(p.olive, p.leaf, 0.4), p.gold),
  region(mix(p.turquoise, p.bone, 0.58), mix(p.jade, p.lemon, 0.48), mix(p.leaf, p.jade, 0.25), mix(p.turquoise, p.leaf, 0.5), mix(p.turquoise, p.leaf, 0.4), p.crimson),
  region(mix(p.rose, p.mauve, 0.36), mix(p.lavender, p.rose, 0.55), mix(p.leaf, p.rose, 0.25), mix(p.lavender, p.rose, 0.45), p.jade, p.coral),
  region(mix(p.iron, p.lavender, 0.72), mix(p.azure, p.sky, 0.62), mix(p.leaf, p.sky, 0.45), mix(p.sky, p.azure, 0.3), mix(p.azure, p.leaf, 0.55), p.gold),
]
