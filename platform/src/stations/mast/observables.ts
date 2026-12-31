import type { Observable } from '@/science/evidence'
import { FIRST } from '../common'

/**
 * Placing people is the Assignment Game: some trials, one arrangement, and a result that counts the crew and
 * never the single person. Helping is the research on backing up: a need shows whether or not anybody calls,
 * and there are calls without a need.
 */
export const plan: Observable = {
  id: 'mast.plan',
  name: { en: 'Everybody at the right rope', fr: 'Chacun à la bonne corde' },
  counts: { en: 'Places four people so that the whole crew brings in as much as it can.', fr: 'Place quatre personnes pour que toute l’équipe ramène le plus possible.' },
  loads: { leading: 1, judgement: 0.5 },
  moments: { first: { learning: FIRST } },
  kind: 'ability',
  use: 'scored',
  guess: 0.07,
  // Plain crews, tempting ones, knotted ones.
  start: { slope: 0.9, difficulty: [-0.6, 0, 0.6] },
  sources: ['caplin2023assignment', 'weidmann2026manager', 'weidmann2025leadership'],
}

export const need: Observable = {
  id: 'mast.need',
  name: { en: 'A hand where most is lost', fr: 'Un coup de main là où ça glisse le plus' },
  counts: { en: 'Helps at the rope that has lost most, whoever may be waving.', fr: 'Aide à la corde qui a le plus glissé, quel que soit celui qui fait signe.' },
  loads: { support: 0.8, empathy: 0.5 },
  kind: 'behaviour',
  use: 'scored',
  guess: 0.25,
  // One rope that nobody waves for, one that somebody does wave for, two at a time.
  start: { slope: 1.2, difficulty: [-1.6, -1.2, -0.2] },
  sources: ['porter2003backup', 'karpus2021exploit'],
}

export const watch: Observable = {
  id: 'mast.watch',
  name: { en: 'Keeps an eye on all ropes', fr: 'Garde un œil sur toutes les cordes' },
  counts: { en: 'Changes to another rope when it has slipped farther, and stays when it has not.', fr: 'Change de corde quand une autre a glissé davantage, et reste quand ce n’est pas le cas.' },
  loads: { leading: 0.9, support: 0.3 },
  moments: { first: { learning: FIRST } },
  kind: 'ability',
  use: 'scored',
  guess: 0.25,
  // The one that slips later has lost less, or more.
  start: { slope: 1.2, difficulty: [-0.4, 0.2] },
  sources: ['porter2003backup', 'weidmann2025leadership'],
}

export const spare: Observable = {
  id: 'mast.spare',
  name: { en: 'Help from where it can be spared', fr: 'Du renfort pris là où l’on peut s’en passer' },
  counts: { en: 'Sends the one to help whose own rope holds without them.', fr: 'Envoie en renfort la personne dont la corde tient sans elle.' },
  loads: { leading: 0.8, support: 0.3 },
  moments: { first: { learning: FIRST } },
  kind: 'ability',
  use: 'scored',
  guess: 0.33,
  start: { slope: 1.2, difficulty: [-0.8] },
  sources: ['porter2003backup', 'weidmann2026manager'],
}

export const observables: readonly Observable[] = [plan, need, watch, spare]
