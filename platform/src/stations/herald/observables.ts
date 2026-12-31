import type { Observable } from '@/science/evidence'
import { FIRST } from '../common'
import type { Doubt, Ledge } from './road'

/** Rungs of difficulty: how a family sits there, and how a story is told. */
export const FAMILY_RUNG: Record<Ledge['family'], number> = { open: 1, covered: 2 }
export const DOUBT_RUNG: Record<Doubt, number> = { heard: 1, quarrel: 2, sure: 3 }

/** Per place of a ledge: something lies there exactly when this family needs it. Level 1 stands there openly, level 2 shows only when they get up. */
export const matters: Observable = {
  id: 'herald.matters',
  name: { en: 'What this family needs, no more', fr: 'Ce qu’il faut à cette famille, sans plus' },
  counts: { en: 'Leaves something exactly where this family will need it.', fr: 'Laisse quelque chose là où cette famille en aura besoin, et seulement là.' },
  loads: { briefing: 1 },
  moments: { first: { learning: FIRST } },
  kind: 'ability',
  use: 'scored',
  guess: 0.5,
  start: { slope: 1.1, difficulty: [-1.3, -0.4] },
  sources: ['starmer2014ipass', 'lievens2007forms'],
}

/** Per thing left at a place known from hearsay: the first person taken there is the one it happened to. Levels: pointed at, two who disagree, one who is sure. */
export const source: Observable = {
  id: 'herald.source',
  name: { en: 'Asks whoever was there', fr: 'Demande à qui y était' },
  counts: { en: 'Has the place shown by the one it happened to, not by the one who tells it.', fr: 'Fait montrer l’endroit par la personne à qui c’est arrivé, pas par celle qui le raconte.' },
  loads: { sharing: 0.8, briefing: 0.5 },
  kind: 'behaviour',
  use: 'scored',
  guess: 0.25,
  start: { slope: 1.2, difficulty: [-1.2, -0.3, 0] },
  sources: ['mesmermagnus2009sharing', 'lu2012hiddenprofile', 'graesser2017agents'],
}

/** Per thing left at a place that was shown: it lies at the bad one of the three. */
export const exact: Observable = {
  id: 'herald.exact',
  name: { en: 'At the spot that was shown', fr: 'À l’endroit montré' },
  counts: { en: 'Lays the thing exactly where it was shown.', fr: 'Pose la chose exactement là où on l’a montré.' },
  loads: { precision: 0.8, briefing: 0.4 },
  moments: { first: { learning: FIRST } },
  kind: 'ability',
  use: 'scored',
  guess: 0.33,
  start: { slope: 1, difficulty: [-2] },
  sources: ['starmer2014ipass', 'kluger2024listening'],
}

export const observables: readonly Observable[] = [matters, source, exact]
