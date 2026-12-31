import type { Observable } from '@/science/evidence'
import { FIRST } from '../common'

/** Before anybody climbs into a trench, every gate is barred by its beam. Agreed on in the practice, never mentioned again. */
export const agreed: Observable = {
  id: 'cistern.agreed',
  name: { en: 'Agreed step kept', fr: 'Geste convenu respecté' },
  counts: { en: 'Bars every gate before the diggers climb into the trench, as agreed at the start.', fr: 'Barre chaque vanne avant que les terrassiers descendent dans la tranchée, comme convenu au départ.' },
  loads: { reliability: 1 },
  kind: 'behaviour',
  use: 'scored',
  guess: 0,
  start: { slope: 0.6, difficulty: [-2.2] },
  sources: ['westbrook2021doublecheck'],
}

/**
 * Starting difficulties follow the published rates of success on MicroDYN-like systems:
 * most people map plain systems, few map systems that move by themselves, and control lies between.
 */
export const observables: readonly Observable[] = [
  {
    id: 'cistern.pipes',
    name: { en: 'Hidden pipes mapped', fr: 'Conduites cachées retrouvées' },
    counts: { en: 'Leads ropes where pipes run under the sand and leaves out those that do not exist.', fr: 'Tend des cordes là où des conduites passent sous le sable et laisse de côté celles qui n’existent pas.' },
    loads: { cause: 1 },
    moments: { first: { learning: FIRST } },
    kind: 'ability',
    use: 'scored',
    guess: 0.06,
    start: { slope: 1.3, difficulty: [-1.4, -0.9, -0.7, -0.3, -0.3, 0.1] },
    sources: ['wuestenberg2012cps', 'krieger2021short', 'stadler2015cps'],
  },
  {
    id: 'cistern.drift',
    name: { en: 'What the water does by itself', fr: 'Ce que l’eau fait toute seule' },
    counts: { en: 'Notices a pool that seeps away, wells up or runs into another, which no gate explains.', fr: 'Remarque un bassin qui s’infiltre, qui jaillit ou qui coule dans un autre, ce qu’aucune vanne n’explique.' },
    loads: { cause: 0.55, systems: 0.6 },
    moments: { first: { learning: FIRST } },
    kind: 'ability',
    use: 'scored',
    guess: 0.03,
    start: { slope: 1.3, difficulty: [0, 0, 0, 0.6, 0.9, 1.1] },
    sources: ['krieger2021short', 'lotz2022helpers'],
  },
  {
    id: 'cistern.steer',
    name: { en: 'Water brought to the turtles', fr: 'Eau amenée aux tortues' },
    counts: { en: 'Brings every pool to the step where its turtles wait, in a few strokes, with the pipes laid bare.', fr: 'Amène chaque bassin à la marche où attendent ses tortues, en quelques coups de pompe, conduites à découvert.' },
    loads: { systems: 1 },
    moments: { first: { learning: FIRST } },
    kind: 'ability',
    use: 'scored',
    guess: 0.12,
    start: { slope: 1.2, difficulty: [-0.6, -0.1, -0.2, 0.2, 0.3, 0.6] },
    sources: ['wuestenberg2012cps', 'krieger2021short'],
  },
  agreed,
  {
    id: 'cistern.isolate',
    name: { en: 'Gates tried one at a time', fr: 'Vannes essayées une par une' },
    counts: { en: 'Opens one gate and leaves the others shut.', fr: 'Ouvre une vanne et laisse les autres fermées.' },
    loads: { cause: 1 },
    kind: 'knowledge',
    use: 'logged',
    guess: 0,
    start: { slope: 1, difficulty: [-1.2] },
    sources: ['schwichow2016cvs', 'greiff2015logfile'],
  },
  {
    id: 'cistern.wait',
    name: { en: 'Watching without touching', fr: 'Regarder sans toucher' },
    counts: { en: 'Works the pump once with every gate shut.', fr: 'Actionne la pompe une fois, toutes les vannes fermées.' },
    loads: { systems: 0.6, cause: 0.5 },
    kind: 'knowledge',
    use: 'logged',
    guess: 0,
    start: { slope: 1, difficulty: [0] },
    sources: ['lotz2022helpers'],
  },
]
