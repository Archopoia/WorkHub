import type { Observable } from '@/science/evidence'

/**
 * Starting difficulties follow the published rates of success on MicroDYN-like systems:
 * most people map plain systems, few map systems that move by themselves, and control lies between.
 */
export const observables: readonly Observable[] = [
  {
    id: 'cistern.pipes',
    name: { en: 'Hidden pipes mapped', fr: 'Conduites cachées retrouvées' },
    counts: { en: 'Draws the pipes that exist and leaves out those that do not.', fr: 'Dessine les conduites qui existent et laisse de côté celles qui n’existent pas.' },
    loads: { cause: 1 },
    kind: 'ability',
    use: 'scored',
    guess: 0.06,
    start: { slope: 1.3, difficulty: [-1.4, -0.9, -0.7, -0.3, -0.3, 0.1] },
    sources: ['wuestenberg2012cps', 'krieger2021short', 'stadler2015cps'],
  },
  {
    id: 'cistern.drift',
    name: { en: 'What the water does by itself', fr: 'Ce que l’eau fait toute seule' },
    counts: { en: 'Notices a leak, a spring or a siphon that no lever explains.', fr: 'Remarque une fuite, une source ou un siphon qu’aucun levier n’explique.' },
    loads: { cause: 0.55, systems: 0.6 },
    kind: 'ability',
    use: 'scored',
    guess: 0.03,
    start: { slope: 1.3, difficulty: [0, 0, 0, 0.6, 0.9, 1.1] },
    sources: ['krieger2021short', 'lotz2022helpers'],
  },
  {
    id: 'cistern.steer',
    name: { en: 'Water brought to the marks', fr: 'Eau amenée aux repères' },
    counts: { en: 'Brings every basin between its ribbons in a few rounds, with the plan in hand.', fr: 'Amène chaque bassin entre ses rubans en quelques coups, plan en main.' },
    loads: { systems: 1 },
    kind: 'ability',
    use: 'scored',
    guess: 0.12,
    start: { slope: 1.2, difficulty: [-0.6, -0.1, -0.2, 0.2, 0.3, 0.6] },
    sources: ['wuestenberg2012cps', 'krieger2021short'],
  },
  {
    id: 'cistern.isolate',
    name: { en: 'Levers tried one at a time', fr: 'Leviers essayés un par un' },
    counts: { en: 'Moves one lever and leaves the others alone.', fr: 'Bouge un levier et laisse les autres en place.' },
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
    counts: { en: 'Lets one round pass with every lever at rest.', fr: 'Laisse passer un coup, tous les leviers au repos.' },
    loads: { systems: 0.6, cause: 0.5 },
    kind: 'knowledge',
    use: 'logged',
    guess: 0,
    start: { slope: 1, difficulty: [0] },
    sources: ['lotz2022helpers'],
  },
]
