import type { Observable } from '@/science/evidence'
import { FIRST } from '../common'

/** How many stops one has to look ahead sets the level of the first two; the band sets that of the third. */

export const next: Observable = {
  id: 'caravan.next',
  name: { en: 'Next stop well chosen', fr: 'Prochaine étape bien choisie' },
  counts: {
    en: 'Goes next to a stop from which as many people as possible can still be reached with the water left.',
    fr: 'Va ensuite là d’où l’on peut encore atteindre le plus de monde avec l’eau qui reste.',
  },
  loads: { sequencing: 1, prioritising: 0.3 },
  moments: { first: { learning: FIRST } },
  kind: 'ability',
  use: 'scored',
  guess: 0.2,
  start: { slope: 0.7, difficulty: [-0.4, 1.3, 4.4] },
  sources: ['holt2011planaday', 'holt2013planaday', 'logie2011evet', 'rotenberg2020met', 'macgregor2011tsp'],
}

export const turn: Observable = {
  id: 'caravan.turn',
  name: { en: 'A new way after a change', fr: 'Un autre chemin après un changement' },
  counts: {
    en: 'Finds a right next stop again when a channel is blocked, a door opens or rain falls on a circle.',
    fr: 'Retrouve une bonne étape quand un canal est barré, qu’une porte s’ouvre ou que la pluie tombe sur un cercle.',
  },
  loads: { flexibility: 0.7, sequencing: 0.5 },
  kind: 'ability',
  use: 'scored',
  guess: 0.3,
  start: { slope: 0.7, difficulty: [-0.6, 1.7, 5] },
  sources: ['lang2009taskchange', 'stasielowicz2020adaptive', 'hedge2018paradox'],
}

export const call: Observable = {
  id: 'caravan.call',
  name: { en: 'Whom to serve, whom to leave', fr: 'Qui servir, qui laisser' },
  counts: {
    en: 'Of the groups that call, serves those that are worth the way and leaves the others for tomorrow.',
    fr: 'Parmi les groupes qui appellent, sert ceux qui valent le détour et laisse les autres pour demain.',
  },
  loads: { prioritising: 1, resources: 0.3 },
  kind: 'behaviour',
  use: 'scored',
  guess: 0.5,
  start: { slope: 0.8, difficulty: [0.3, 0.6, 0.7] },
  sources: ['zhu2018urgency', 'mills2026urgency', 'kc2020easytasks'],
}

/** An empty jar is stood on its head before Noon sets off, or somebody moves in. Agreed on in the practice, never mentioned again. */
export const agreed: Observable = {
  id: 'caravan.agreed',
  name: { en: 'Agreed step kept', fr: 'Geste convenu respecté' },
  counts: {
    en: 'Turns the empty jar over before going on, as agreed at the start.',
    fr: 'Retourne la jarre vide avant de repartir, comme convenu au départ.',
  },
  loads: { reliability: 1 },
  kind: 'behaviour',
  use: 'scored',
  guess: 0,
  start: { slope: 0.6, difficulty: [-2.2] },
  sources: ['westbrook2021doublecheck'],
}

/** Something trails behind Noon on two of the days: once a strap that belongs on the rack, once a toy that is meant to trail. */
export const need: Observable = {
  id: 'caravan.need',
  name: { en: 'Put right unasked', fr: 'Remis en ordre sans qu’on le demande' },
  counts: {
    en: 'Puts right what is out of order and leaves alone what only looks odd.',
    fr: 'Remet en ordre ce qui ne va pas et laisse ce qui paraît seulement étrange.',
  },
  loads: { initiative: 1 },
  kind: 'behaviour',
  use: 'scored',
  guess: 0.5,
  start: { slope: 1, difficulty: [0.2] },
  sources: ['tornau2013proactivity', 'lepine2002'],
}

export const observables: readonly Observable[] = [next, turn, call, agreed, need]
