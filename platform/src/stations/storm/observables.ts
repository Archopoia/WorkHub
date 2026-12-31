import type { Observable } from '@/science/evidence'
import { FIRST } from '../common'
import type { Kind } from './camp'

const RUNG: Record<Kind, number> = { plain: 1, crossed: 2, flurry: 3 }

/**
 * Rungs of difficulty: 1 to 3 for raised hats, 4 to 6 for climbing ones. Both sets begin with the same numbers,
 * and each has its own, so that somebody who comes back to the other set is not measured with the wrong one.
 */
export function levelOf(climbing: boolean, kind: Kind): number {
  return RUNG[kind] + (climbing ? 3 : 0)
}

const STILL = { slope: 1, difficulty: [-0.9, -0.5, -0.3, -0.9, -0.5, -0.3] }

export const observables: readonly Observable[] = [
  {
    id: 'storm.before',
    name: { en: 'Most urgent first, in still air', fr: 'Le plus urgent d’abord, sans vent' },
    counts: { en: 'Takes the hat next whose waiting would cost most.', fr: 'Prend ensuite le chapeau dont l’attente coûterait le plus.' },
    loads: { prioritising: 1 },
    moments: { first: { learning: FIRST } },
    kind: 'ability',
    use: 'scored',
    guess: 0.12,
    start: STILL,
    sources: ['mohan2026triage', 'kc2020easytasks', 'zhu2018urgency', 'mills2026urgency', 'gonzalez2003ibl'],
  },
  {
    id: 'storm.wind',
    name: { en: 'Most urgent first, in the gusts', fr: 'Le plus urgent d’abord, sous les rafales' },
    // Written out, because a card about pressure shows it without the one above.
    counts: { en: 'Takes the hat next whose waiting would cost most, with a gust every five seconds.', fr: 'Prend ensuite le chapeau dont l’attente coûterait le plus, avec une rafale toutes les cinq secondes.' },
    loads: { prioritising: 0.8, pressure: 0.5 },
    kind: 'ability',
    use: 'scored',
    guess: 0.12,
    start: { slope: 1, difficulty: [-0.7, -0.3, -0.1, -0.7, -0.3, -0.1] },
    sources: ['trent2021uav', 'redick2016multitasking', 'wickens2015stom', 'brehmer1992ddm'],
  },
  {
    id: 'storm.turn',
    name: { en: 'Stays or goes, whichever loses less', fr: 'Reste ou s’en va, selon ce qui coûte le moins' },
    counts: { en: 'When a hat comes up beside the one in hand, does whichever of staying and leaving loses less.', fr: 'Quand un chapeau se soulève pendant qu’on en tire un autre, choisit entre rester et partir ce qui coûte le moins.' },
    loads: { prioritising: 0.5 },
    kind: 'ability',
    use: 'logged',
    guess: 0.5,
    start: STILL,
    sources: ['wickens2015stom'],
  },
  {
    id: 'storm.kept',
    name: { en: 'Kept in the baskets', fr: 'Resté dans les paniers' },
    counts: { en: 'Loses less over a whole part than somebody who draws lots.', fr: 'Perd moins, sur toute une partie, que quelqu’un qui tire au sort.' },
    loads: { prioritising: 0.5 },
    kind: 'ability',
    use: 'logged',
    guess: 0,
    start: STILL,
    sources: ['brehmer1992ddm'],
  },
]
