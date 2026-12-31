import type { Observable } from '@/science/evidence'

/**
 * All three are read off the same lamps, but every load counts in one of them only: loads where both signs are
 * plain to see against loads that show neither, faint ones against those with a single sign, and what the
 * second rule stops against what only the first one would have.
 *
 * Levels 1 and 2 are the two rows, as they are seen. Levels 3 and 4 are the same rows told in words, for people who
 * listen to the paper page. They start from the same numbers and are calibrated apart, because nobody knows yet whether
 * a voice is easier to follow than a lantern.
 */
export const observables: readonly Observable[] = [
  {
    id: 'watch.steady',
    name: { en: 'Steady watch', fr: 'Veille régulière' },
    counts: {
      en: 'Lights the loads that would not get through and leaves the others dark, for minutes on end.',
      fr: 'Éclaire les charges qui ne passeraient pas et laisse les autres dans le noir, plusieurs minutes de suite.',
    },
    loads: { vigilance: 1 },
    kind: 'ability',
    use: 'scored',
    guess: 0.09,
    start: { slope: 0.4, difficulty: [-2.9, -2.9, -2.9, -2.9] },
    sources: ['see1995decrement', 'temple2000vigil', 'szalma2014vigilance', 'fortenbaugh2015sustained', 'seli2013sart', 'hautus1995loglinear', 'kadlec2024reliability', 'hedge2018paradox', 'pievsky2018adhd', 'lumsden2016gamelike'],
  },
  {
    id: 'watch.close',
    name: { en: 'Telling look-alikes apart', fr: 'Distinguer les sosies' },
    counts: {
      en: 'Lights only what shows both signs together.',
      fr: 'N’éclaire que ce qui porte les deux signes à la fois.',
    },
    loads: { precision: 0.5, vigilance: 0.5 },
    kind: 'ability',
    use: 'scored',
    guess: 0.08,
    start: { slope: 0.75, difficulty: [0.8, 0.8, 0.8, 0.8] },
    sources: ['see2012inspection', 'wolfe2005prevalence', 'kadlec2024reliability'],
  },
  {
    id: 'watch.turn',
    name: { en: 'Taking up the new rule', fr: 'Passer à la nouvelle règle' },
    counts: {
      en: 'Lights what the new way stops, and no longer what the old one broke.',
      fr: 'Éclaire ce que le nouveau chemin arrête, et plus ce que l’ancien cassait.',
    },
    loads: { flexibility: 0.5, vigilance: 0.5 },
    kind: 'ability',
    use: 'scored',
    guess: 0.07,
    start: { slope: 0.7, difficulty: [-0.4, -0.4, -0.4, -0.4] },
    sources: ['lang2009taskchange', 'vallesi2021age', 'hedge2018paradox'],
  },
]
