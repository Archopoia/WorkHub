import type { Observable } from '@/science/evidence'

/**
 * Levels 1 to 3 are the lines shod by day, at dusk and by night. Levels 4 to 6 are the same lines with their feet
 * told in words, for people who listen to the paper page. They start from the same numbers and are calibrated
 * apart, because nobody knows yet whether words are easier to tell from one another than bronze.
 */
export const observables: readonly Observable[] = [
  {
    id: 'aqueduct.joints',
    name: { en: 'Faults found', fr: 'Défauts trouvés' },
    counts: { en: 'Lays clay where the top and the bottom of a wall do not fit together, and nowhere else.', fr: 'Pose de l’argile là où le haut et le bas d’un mur ne vont pas ensemble, et nulle part ailleurs.' },
    loads: { precision: 1 },
    kind: 'ability',
    use: 'scored',
    guess: 0.33,
    start: { slope: 0.45, difficulty: [-3.2, -1.2, -0.8, -3.2, -1.2, -0.8] },
    sources: ['see2012inspection', 'stevenor2022adt', 'hoover1987clerical', 'mount2008clerical', 'wolfe2005prevalence', 'adamo2021ssm', 'kadlec2024reliability'],
  },
]
