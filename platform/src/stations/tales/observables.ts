import type { Observable } from '@/science/evidence'

/**
 * Help by need: the same scene comes with a need and without, so that a hand for everybody is worth no more
 * than a hand for nobody. The levels say how it shows, from the rope, from behind or only when asked.
 */
export const hand: Observable = {
  id: 'tales.hand',
  name: { en: 'A hand where somebody is stuck', fr: 'Un coup de main à qui est coincé' },
  counts: { en: 'Helps whoever is stuck and lets the others be.', fr: 'Aide qui est coincé et laisse faire les autres.' },
  loads: { support: 1 },
  kind: 'behaviour',
  use: 'scored',
  guess: 0.5,
  start: { slope: 1, difficulty: [-0.8, -0.2, 0.4] },
  sources: ['porter2003backup', 'lepine2002'],
}

/** One thing beside every rope, out of order or meant that way. Shown in the practice, never mentioned again. */
export const unasked: Observable = {
  id: 'tales.unasked',
  name: { en: 'Put right unasked', fr: 'Remis en ordre sans qu’on le demande' },
  counts: { en: 'Puts right what is out of order and leaves alone what only looks odd.', fr: 'Remet en ordre ce qui ne va pas et laisse ce qui paraît seulement étrange.' },
  loads: { initiative: 1 },
  kind: 'behaviour',
  use: 'scored',
  guess: 0.5,
  start: { slope: 1, difficulty: [0.2] },
  sources: ['tornau2013proactivity', 'lepine2002'],
}

export const observables: readonly Observable[] = [hand, unasked]
