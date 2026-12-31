import type { Text } from '@/i18n/text'
import type { StationId } from '@/science/evidence'
import { ARMS, SPOTS } from '@/world/land'
import { clamp, smoothstep } from '@/world/noise'

/** One of the eight great shapes on the horizon that people find their way by. */
interface Landmark {
  x: number
  z: number
  /** Radius of the ground it takes, metres. */
  reach: number
  name: Text
  says: Text
}

const mark = (bearing: number, distance: number, reach: number, name: Text, says: Text): Landmark => {
  const a = (bearing * Math.PI) / 180
  return { x: Math.sin(a) * distance, z: -Math.cos(a) * distance, reach, name, says }
}

/**
 * Where the landmarks stand, one in each direction of the compass, clockwise from north. The numbers
 * are those of src/engine/nature/landmarks.ts. They are written down once more because that file
 * brings the whole 3D engine with it.
 */
export const LANDMARKS: readonly Landmark[] = [
  mark(0, 520, 125, { en: 'The Moon Cradle', fr: 'Le Berceau de la lune' }, { en: 'Two horns of stone that seem to hold the great moon.', fr: 'Deux cornes de pierre qui semblent porter la grande lune.' }),
  mark(56, 540, 62, { en: 'The Cairn', fr: 'Le Cairn' }, { en: 'Six giant stones, one on top of the other, and nobody knows who laid them.', fr: 'Six pierres géantes posées l’une sur l’autre, et personne ne sait par qui.' }),
  mark(101, 560, 118, { en: 'The Window', fr: 'La Fenêtre' }, { en: 'A wall of rock with a perfectly round hole full of sky.', fr: 'Un mur de roche percé d’un rond parfait, plein de ciel.' }),
  mark(147, 500, 120, { en: 'The Old Swimmer', fr: 'Le Vieux Nageur' }, { en: 'The bones of a sea creature, from when there was a sea.', fr: 'Les os d’une bête marine, du temps où il y avait la mer.' }),
  mark(190, 520, 84, { en: 'The Stone Choir', fr: 'Le Chœur de pierre' }, { en: 'Tall pillars with tilted hats, all listening the same way.', fr: 'De hauts piliers aux chapeaux penchés, qui écoutent du même côté.' }),
  mark(236, 540, 122, { en: 'The Breaker', fr: 'La Déferlante' }, { en: 'A wave that turned to stone the moment before it fell.', fr: 'Une vague changée en pierre juste avant de retomber.' }),
  mark(281, 560, 122, { en: 'The Giant’s Stairs', fr: 'L’Escalier du géant' }, { en: 'Seven steps up to a gate that opens on nothing.', fr: 'Sept marches jusqu’à une porte qui ne donne sur rien.' }),
  mark(325, 540, 52, { en: 'The Auger', fr: 'La Vrille' }, { en: 'A spire twisted like a screw, as if someone had meant to drill the sky.', fr: 'Une flèche torsadée comme une vis, comme si l’on avait voulu percer le ciel.' }),
]

/** Where every quest begins and all water ends. It lies in no direction, so it is not one of the eight. */
export const HUB: Landmark = {
  x: 0,
  z: 0,
  reach: 78,
  name: { en: 'The Parting', fr: 'Le Partage' },
  says: { en: 'Every quest starts at this square, and all rivers end here. Its eight petals stand for the eight kinds of skills.', fr: 'Chaque quête part de cette place, et toutes les rivières y arrivent. Ses huit pétales sont les huit familles de compétences.' },
}

/** A landmark by the name it has in a `Target`: its number, or `hub`. */
export function landmark(id: string): Landmark {
  return LANDMARKS[Number(id)] ?? HUB
}

/**
 * What the places are called. A map has names even where nobody has built yet; where a place is
 * finished, a test makes sure that it calls itself the same.
 */
export const PLACE_NAMES: Record<Exclude<StationId, 'baseline'>, Text> = {
  cistern: { en: 'The Cistern', fr: 'La Citerne' },
  caravan: { en: 'One Day of Water', fr: 'Une journée d’eau' },
  watch: { en: 'The Narrow Pass', fr: 'Le Défilé' },
  aqueduct: { en: 'The Upper Aqueduct', fr: 'L’Aqueduc d’en haut' },
  treaty: { en: 'The Carpet', fr: 'Le Tapis' },
  storm: { en: 'The Ten Hats', fr: 'Les Dix Chapeaux' },
  heliograph: { en: 'The Last Light', fr: 'La Dernière Lumière' },
  mast: { en: 'The Mast', fr: 'Le Mât' },
  canyon: { en: 'The Canyon', fr: 'Le Canyon' },
  oasis: { en: 'The Melon Tree', fr: 'L’Arbre aux melons' },
  herald: { en: 'The Three Ledges', fr: 'Les Trois Corniches' },
  crossing: { en: 'The Crossing', fr: 'Le Passage' },
  spans: { en: 'The High Spans', fr: 'Les Hautes Travées' },
  tales: { en: 'The Evening Fire', fr: 'Le Feu du soir' },
}

/** Which of the eight directions a place lies in, 0 for north, counted clockwise. */
export function directionOf(x: number, z: number): number {
  return Math.round(((Math.atan2(x, -z) / Math.PI) * 4 + 8) % 8) % 8
}

const CELL = 12

/**
 * How much of the dunes is left at a place: 0 where people live, water runs or a landmark stands,
 * 1 in the open. Every dune asks this many times, so the answer is laid out on a grid first.
 */
export function openness(within: number): (x: number, z: number) => number {
  const half = Math.ceil(within / CELL) + 2
  const wide = 2 * half + 1
  const grid = new Float32Array(wide * wide).fill(1)
  const press = (x0: number, z0: number, x1: number, z1: number, near: number, far: number): void => {
    const [dx, dz] = [x1 - x0, z1 - z0]
    const long2 = dx * dx + dz * dz || 1
    const cell = (v: number): number => clamp(Math.round(v / CELL) + half, 0, wide - 1)
    for (let j = cell(Math.min(z0, z1) - far); j <= cell(Math.max(z0, z1) + far); j++)
      for (let i = cell(Math.min(x0, x1) - far); i <= cell(Math.max(x0, x1) + far); i++) {
        const [px, pz] = [(i - half) * CELL - x0, (j - half) * CELL - z0]
        const t = clamp((px * dx + pz * dz) / long2, 0, 1)
        const at = j * wide + i
        grid[at] = Math.min(grid[at] ?? 1, smoothstep(near, far, Math.hypot(px - dx * t, pz - dz * t)))
      }
  }
  for (const s of SPOTS) if (s.kind !== 'fork') press(s.x, s.z, s.x, s.z, s.room * 0.8, s.room * 0.8 + 45)
  for (const l of LANDMARKS) press(l.x, l.z, l.x, l.z, l.reach * 0.5, l.reach * 0.5 + 40)
  for (const { points } of ARMS)
    for (const [i, [x, z]] of points.entries()) {
      const before = points[i - 1]
      if (before) press(before[0], before[1], x, z, 12, 42)
    }
  return (x, z) => {
    const [u, v] = [clamp(x / CELL + half, 0, wide - 1.001), clamp(z / CELL + half, 0, wide - 1.001)]
    const [i, j] = [Math.floor(u), Math.floor(v)]
    const [fu, fv, at] = [u - i, v - j, j * wide + i]
    return ((grid[at] ?? 1) * (1 - fu) + (grid[at + 1] ?? 1) * fu) * (1 - fv) + ((grid[at + wide] ?? 1) * (1 - fu) + (grid[at + wide + 1] ?? 1) * fu) * fv
  }
}
