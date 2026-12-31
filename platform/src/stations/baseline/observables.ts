import type { Observable } from '@/science/evidence'

/**
 * The only three things anybody's hands are looked at for, anywhere. They carry no skill: what they show
 * is ease with the controls, noted here once so that it can be taken off again at every other place.
 */

/** What all three have in common. The first minutes of a game ask nothing, which makes them a fair baseline for the rest of it. */
const ease = { loads: {}, kind: 'control', use: 'scored', guess: 0, sources: ['coutrot2018navigation', 'peters2021minecraft'] } as const

export const straight: Observable = {
  ...ease,
  id: 'baseline.straight',
  name: { en: 'Goes straight to a thing', fr: 'Va droit à une chose' },
  counts: { en: 'Walks the last metres to a thing without a detour.', fr: 'Fait les derniers mètres vers une chose sans détour.' },
  start: { slope: 1.3, difficulty: [-1.1] },
}

/** Easy on purpose: there is something to look at, so one halt is nobody's fault. It tells very unsure hands from all others. */
export const steady: Observable = {
  ...ease,
  id: 'baseline.steady',
  name: { en: 'Keeps going', fr: 'Marche d’une traite' },
  counts: { en: 'Walks the last metres to a thing with one halt at most.', fr: 'Fait les derniers mètres vers une chose avec un arrêt au plus.' },
  start: { slope: 1.3, difficulty: [-2.3] },
}

/** Level 1 takes a thing or hands it over, level 2 takes hold of something heavy and hauls. */
export const grip: Observable = {
  ...ease,
  id: 'baseline.grip',
  name: { en: 'Takes hold at the first go', fr: 'Saisit du premier coup' },
  counts: { en: 'Takes a thing or hands it over at the first press.', fr: 'Prend ou donne une chose à la première pression.' },
  start: { slope: 1, difficulty: [-1.3, -0.9] },
}

export const observables: readonly Observable[] = [straight, steady, grip]
