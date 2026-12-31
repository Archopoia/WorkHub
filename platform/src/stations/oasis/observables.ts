import type { Observable } from '@/science/evidence'
import { FIRST } from '../common'

/** What is out of order beside the path is put right, and what only looks odd is left alone. Nobody ever mentions either. */
export const need: Observable = {
  id: 'oasis.need',
  name: { en: 'Put right unasked', fr: 'Remis en ordre sans qu’on le demande' },
  counts: { en: 'Puts right what is out of order and leaves alone what only looks odd.', fr: 'Remet en ordre ce qui ne va pas et laisse ce qui paraît seulement étrange.' },
  loads: { initiative: 1 },
  kind: 'behaviour',
  use: 'scored',
  guess: 0.5,
  start: { slope: 1, difficulty: [0.2] },
  sources: ['tornau2013proactivity', 'lepine2002'],
}

/**
 * Two views of the same plantings, never two confirmations; that is why the second enters with half its
 * chances. Levels 1 to 5 belong to the first set of rules, 6 to 10 to the second. The guesses are what pure
 * chance earns, and the starting numbers are what synthetic people make of the garden.
 */
export const observables: readonly Observable[] = [
  {
    id: 'oasis.underway',
    name: { en: 'Counting what is already growing', fr: 'Compter ce qui pousse déjà' },
    counts: { en: 'Plants for four moons ahead and minds what is on its way.', fr: 'Plante pour dans quatre lunes en tenant compte de ce qui arrive déjà.' },
    loads: { systems: 1 },
    moments: { first: { learning: FIRST }, after: { flexibility: 0.4 } },
    kind: 'ability',
    use: 'scored',
    guess: 0.3,
    start: { slope: 1.4, difficulty: [1.55, 1.85, 1.35, 1.6, 1.7, 1, 1.2, 1.35, 1.2, 1.4] },
    sources: ['sterman1989beergame', 'brehmer1992ddm', 'gonzalez2003ibl', 'lang2009taskchange', 'danner2011beyondiq', 'dorner2017cps'],
  },
  {
    id: 'oasis.reach',
    name: { en: 'A store within reach', fr: 'Une réserve à portée' },
    counts: { en: 'Keeps the plait long enough for people and too short for goats.', fr: 'Garde la tresse assez longue pour les gens et trop courte pour les chèvres.' },
    loads: { resources: 1, systems: 0.4 },
    moments: { first: { learning: FIRST } },
    kind: 'ability',
    use: 'scored',
    share: 0.5,
    guess: 0.25,
    start: { slope: 1, difficulty: [1.15, 2, 1.85, 1.35, 2.25, 1.05, 1.25, 1.45, 1.1, 1.8] },
    sources: ['sterman1989beergame', 'danner2011tailorshop', 'stadler2015cps', 'strohschneider1999moro'],
  },
  need,
]
