import { PAINT } from '@/engine/kit/paint'
import { noise2 } from '@/world/noise'
import { blend } from './Sculpt'

/** What a compass region grows and what its rock looks like. Region k lies around the direction k * 45 degrees. */
export interface RegionNature {
  /** Relative frequency of the tall trees. */
  trees: { palm: number; umbrella: number; bottle: number }
  /** Relative frequency of the plants at the edge of the green. */
  hardy: { agave: number; column: number; thorn: number }
  palm: readonly [string, string]
  umbrella: readonly [string, string]
  bottle: readonly [string, string]
  leaf: readonly [string, string]
  grass: readonly [string, string]
  disc: readonly [string, string]
  globe: readonly [string, string]
  /** Main and second colour of the rocks. */
  rock: readonly [string, string]
}

const P = PAINT
/** Greens light enough that bark and stone keep their own colour under them. */
const JADE = blend(P.jade, P.sky, 0.45)
const MOSS = blend(P.moss, P.leaf, 0.55)
const OLIVE = blend(P.olive, P.leaf, 0.4)
const LIME = blend(P.leaf, P.lemon, 0.45)
const AQUA = blend(P.turquoise, P.leaf, 0.5)
const STEEL = blend(P.azure, P.leaf, 0.55)

/** North, north-east, east ... north-west. */
export const REGION_NATURE: readonly RegionNature[] = [
  {
    trees: { palm: 0.75, umbrella: 0.25, bottle: 0 },
    hardy: { agave: 0.6, column: 0, thorn: 0.4 },
    palm: [JADE, blend(P.leaf, P.sky, 0.6)],
    umbrella: [P.lavender, blend(P.lavender, P.sky, 0.5)],
    bottle: [JADE, P.sky],
    leaf: [JADE, blend(P.leaf, P.sky, 0.5)],
    grass: [blend(P.leaf, P.sky, 0.45), P.leaf],
    disc: [P.bone, P.lavender],
    globe: [P.lavender, blend(P.azure, P.sky, 0.4)],
    rock: [blend(P.lavender, P.rose, 0.35), blend(P.lavender, P.sky, 0.3)],
  },
  {
    trees: { palm: 0.2, umbrella: 0.8, bottle: 0 },
    hardy: { agave: 0.75, column: 0.25, thorn: 0 },
    palm: [LIME, P.leaf],
    umbrella: [blend(P.leaf, P.lemon, 0.7), LIME],
    bottle: [LIME, P.lemon],
    leaf: [P.leaf, LIME],
    grass: [LIME, P.leaf],
    disc: [P.gold, P.coral],
    globe: [P.coral, P.lemon],
    rock: [blend(P.ochre, P.sand, 0.45), P.ochre],
  },
  {
    trees: { palm: 0, umbrella: 0.35, bottle: 0.65 },
    hardy: { agave: 0.25, column: 0.75, thorn: 0 },
    palm: [MOSS, P.leaf],
    umbrella: [MOSS, P.leaf],
    bottle: [MOSS, blend(P.coral, P.rose, 0.4)],
    leaf: [MOSS, JADE],
    grass: [MOSS, P.leaf],
    disc: [P.coral, P.gold],
    globe: [P.gold, P.coral],
    rock: [blend(P.clay, P.coral, 0.3), blend(P.clay, P.rose, 0.6)],
  },
  {
    trees: { palm: 0, umbrella: 0.85, bottle: 0.15 },
    hardy: { agave: 0, column: 0.25, thorn: 0.75 },
    palm: [MOSS, JADE],
    umbrella: [blend(P.coral, P.rose, 0.5), P.coral],
    bottle: [blend(P.coral, P.rose, 0.5), MOSS],
    leaf: [MOSS, blend(P.coral, P.rose, 0.6)],
    grass: [P.leaf, blend(P.leaf, P.rose, 0.4)],
    disc: [blend(P.crimson, P.coral, 0.62), P.bone],
    globe: [P.bone, P.rose],
    rock: [blend(P.terracotta, P.clay, 0.45), blend(P.coral, P.rose, 0.5)],
  },
  {
    trees: { palm: 0.6, umbrella: 0, bottle: 0.4 },
    hardy: { agave: 0.45, column: 0.55, thorn: 0 },
    palm: [OLIVE, blend(P.olive, P.gold, 0.45)],
    umbrella: [OLIVE, P.leaf],
    bottle: [OLIVE, P.gold],
    leaf: [OLIVE, MOSS],
    grass: [blend(P.olive, P.lemon, 0.5), P.leaf],
    disc: [P.gold, P.coral],
    globe: [blend(P.terracotta, P.coral, 0.5), P.gold],
    rock: [blend(P.clay, P.ochre, 0.5), blend(P.ochre, P.terracotta, 0.35)],
  },
  {
    trees: { palm: 0.7, umbrella: 0.3, bottle: 0 },
    hardy: { agave: 0.8, column: 0.2, thorn: 0 },
    palm: [AQUA, JADE],
    umbrella: [JADE, AQUA],
    bottle: [JADE, AQUA],
    leaf: [JADE, AQUA],
    grass: [blend(P.leaf, P.jade, 0.25), AQUA],
    disc: [P.rose, P.bone],
    globe: [P.turquoise, P.rose],
    rock: [blend(P.turquoise, P.bone, 0.58), blend(P.jade, P.lemon, 0.48)],
  },
  {
    trees: { palm: 0, umbrella: 0.65, bottle: 0.35 },
    hardy: { agave: 0, column: 0.45, thorn: 0.55 },
    palm: [MOSS, P.leaf],
    umbrella: [blend(P.lavender, P.rose, 0.45), blend(P.lavender, P.mauve, 0.3)],
    bottle: [blend(P.lavender, P.rose, 0.7), JADE],
    leaf: [blend(P.jade, P.leaf, 0.5), blend(P.lavender, P.rose, 0.4)],
    grass: [blend(P.leaf, P.rose, 0.35), P.leaf],
    disc: [blend(P.crimson, P.coral, 0.62), P.rose],
    globe: [blend(P.plum, P.lavender, 0.6), P.rose],
    rock: [blend(P.rose, P.mauve, 0.36), blend(P.lavender, P.rose, 0.55)],
  },
  {
    trees: { palm: 0.45, umbrella: 0.55, bottle: 0 },
    hardy: { agave: 0.5, column: 0, thorn: 0.5 },
    palm: [STEEL, JADE],
    umbrella: [blend(P.sky, P.azure, 0.3), P.sky],
    bottle: [STEEL, P.sky],
    leaf: [STEEL, JADE],
    grass: [blend(P.leaf, P.sky, 0.5), P.leaf],
    disc: [P.bone, P.gold],
    globe: [blend(P.azure, P.sky, 0.35), P.lavender],
    rock: [blend(P.iron, P.lavender, 0.72), blend(P.azure, P.sky, 0.62)],
  },
]

/** Where on the compass a point lies: 0 north, 1 north-east ... up to 8; borders wander a little. */
export function compass(x: number, z: number): number {
  const a = (Math.atan2(x, -z) / (Math.PI * 2)) * 8 + noise2(x / 110, z / 110, 4711) * 0.4
  return a - Math.floor(a / 8) * 8
}

/** Index of the region a point belongs to; `dither` in 0..1 mixes neighbours along the border. */
export function regionAt(x: number, z: number, dither = 0.5): number {
  return Math.floor(compass(x, z) + 0.5 + (dither - 0.5) * 0.7 + 8) % 8
}

/** Direction of the middle of a region, a unit vector in x and z. */
export function regionDirection(k: number): readonly [number, number] {
  const a = (k * Math.PI) / 4
  return [Math.sin(a), -Math.cos(a)]
}
