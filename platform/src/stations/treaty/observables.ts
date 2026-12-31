import type { Observable } from '@/science/evidence'
import { FIRST } from '../common'

/**
 * Counted at every ford, by the kind of quarrel: swap, rivals, narrow, one, both, clash. The starting numbers
 * follow what synthetic people do; that half of the possible gain is usually left on the table by untrained
 * pairs is well known, how far a go-between gets is not.
 */
export const observables: readonly Observable[] = [
  {
    id: 'treaty.share',
    name: { en: 'An agreement good for both', fr: 'Un accord bon pour les deux' },
    counts: { en: 'Reaches much of what both sides could have together.', fr: 'Obtient une bonne part de ce que les deux camps peuvent avoir ensemble.' },
    loads: { negotiation: 1 },
    moments: { first: { learning: FIRST } },
    kind: 'ability',
    use: 'scored',
    guess: 0.08,
    start: { slope: 1.2, difficulty: [0.5, 1.1, 1.5, 1, 1.1, 1.3] },
    sources: ['thompson1991information', 'tripp1992pareto', 'gratch2021agents', 'elfenbein2018dyadic'],
  },
  {
    id: 'treaty.ask',
    name: { en: 'Both sides heard', fr: 'Les deux camps entendus' },
    counts: { en: 'Has the side that was heard less show what matters to it as well, before proposing anything.', fr: 'Fait aussi montrer au camp le moins entendu ce qui compte pour lui, avant de proposer.' },
    loads: { briefing: 1 },
    kind: 'behaviour',
    use: 'scored',
    guess: 0,
    start: { slope: 1, difficulty: [-0.6, -0.6, -0.6, -0.6, -0.6, -0.6] },
    sources: ['thompson1991information', 'graesser2017agents'],
  },
  {
    id: 'treaty.weigh',
    name: { en: 'A proposal that fits what is known', fr: 'Une proposition conforme à ce que l’on sait' },
    counts: { en: 'Proposes what is best for both, given what they have shown so far.', fr: 'Propose ce qu’il y a de mieux pour les deux, d’après ce qu’ils ont montré jusque-là.' },
    loads: { empathy: 0.6, judgement: 0.6, negotiation: 0.3 },
    moments: { first: { learning: FIRST } },
    kind: 'ability',
    use: 'scored',
    guess: 0.12,
    start: { slope: 1.2, difficulty: [0, 0.5, 0.4, 0.7, 1.1, 1.1] },
    sources: ['thompson1991information', 'sharma2013negotiation', 'schlegel2018negotiation'],
  },
]
