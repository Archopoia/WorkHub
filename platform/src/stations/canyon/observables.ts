import type { Observable } from '@/science/evidence'

/**
 * Two counts about ways, kept for research and only from people who have agreed to it. They speak of no skill:
 * how well somebody finds their way goes with age, with gender and with hours of gaming, and what jobs ask of
 * spatial sense is something else. Level 1 is a near leg, 2 one that bends, 3 one that begins by leading away.
 */

/** Slits, never metres: a cut corner or a step in the wrong direction costs nothing. */
export const way: Observable = {
  id: 'canyon.way',
  name: { en: 'Length of the way', fr: 'Longueur du trajet' },
  counts: { en: 'Reaches the kite through no more slits than the shortest way has.', fr: 'Rejoint le cerf-volant sans emprunter plus de passages que n’en compte le trajet le plus court.' },
  loads: {},
  kind: 'ability',
  use: 'logged',
  guess: 0.2,
  start: { slope: 1, difficulty: [-1.8, -1, -0.7] },
  sources: ['coutrot2019virtual', 'coutrot2022entropy', 'coughlan2020retest', 'yavuz2024gaming'],
}

export const forks: Observable = {
  id: 'canyon.forks',
  name: { en: 'First choice at a fork', fr: 'Premier choix à un embranchement' },
  counts: { en: 'Takes a way that leads nearer to the kite, the first time a hall leaves the choice.', fr: 'Prend un passage qui rapproche du cerf-volant, la première fois qu’une salle laisse le choix.' },
  loads: {},
  kind: 'ability',
  use: 'logged',
  guess: 0.39,
  start: { slope: 1, difficulty: [-1.8, -1.1, -0.9] },
  sources: ['coutrot2019virtual', 'coutrot2022entropy', 'coughlan2020retest', 'yavuz2024gaming'],
}

export const observables: readonly Observable[] = [way, forks]
