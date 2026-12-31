import type { Observable } from '@/science/evidence'
import { FIRST } from '../common'
import type { Band } from '../contract'
import { LAPSES, OWNERS, type Errand, type Lapse } from './evening'

/**
 * Starting difficulties come from play by synthetic people whose every insight is a matter of chance, set so
 * that the two ends agree with what teams with simulated partners have shown: people one deviation above the
 * average solve half of the full evenings, people one below about one in seven. Each `guess` is what handing up
 * ropes by lot earns (tests/heliograph.test.ts).
 */
export const draw: Observable = {
  id: 'heliograph.draw',
  name: { en: 'The right bed beyond doubt', fr: 'Le bon lit, sans plus de doute' },
  counts: { en: 'Gets enough out of three lookouts to know the right bed.', fr: 'Apprend assez de trois guetteurs pour savoir quel est le bon lit.' },
  loads: { sharing: 1 },
  moments: { first: { learning: FIRST } },
  kind: 'ability',
  use: 'scored',
  guess: 0.1,
  start: { slope: 1.1, difficulty: [0.2, 0.7, 0.9, 0.9, 1.5, 1.8] },
  sources: ['weidmann2025leadership', 'graesser2017agents', 'lu2012hiddenprofile', 'mesmermagnus2009sharing'],
}

/** By misunderstanding, in the order of `LAPSES`. */
export const mend: Observable = {
  id: 'heliograph.mend',
  name: { en: 'Misunderstandings cleared up', fr: 'Malentendus levés' },
  counts: { en: 'Asks again where an answer was unsure, contradicted or misheard.', fr: 'Redemande quand une réponse était incertaine, contredite ou mal entendue.' },
  loads: { sharing: 1 },
  moments: { first: { learning: FIRST } },
  kind: 'ability',
  use: 'scored',
  guess: 0.35,
  start: { slope: 1, difficulty: [-0.7, 0.3, 0.2, 0.3, 0.3] },
  sources: ['oecd2017cps', 'herborn2020agents', 'stadler2020validity', 'globerson2026vantage'],
}

export const tell: Observable = {
  id: 'heliograph.tell',
  name: { en: 'Says what others need to know', fr: 'Dit ce que les autres doivent savoir' },
  counts: { en: 'Shows a lookout who wants to sleep before asking for an answer.', fr: 'Montre au guetteur qui veut dormir avant de lui demander une réponse.' },
  loads: { sharing: 1 },
  kind: 'behaviour',
  use: 'scored',
  guess: 0.25,
  start: { slope: 1.7, difficulty: [0.1] },
  sources: ['mesmermagnus2009sharing', 'managereffectlab2026'],
}

/** By owner, in the order of `OWNERS`. */
export const hand: Observable = {
  id: 'heliograph.hand',
  name: { en: 'Handed up where it is lacking', fr: 'Tendu là où ça manque' },
  counts: { en: 'Hands a thing to whoever lacks it and leaves it where there is one already.', fr: 'Tend la chose à qui n’en a pas et la laisse là où il y en a déjà une.' },
  loads: { support: 1 },
  kind: 'behaviour',
  use: 'scored',
  guess: 0.5,
  start: { slope: 1, difficulty: [-1.2, 0, -1.5, -0.3] },
  sources: ['porter2003backup', 'karpus2021exploit'],
}

export const weigh: Observable = {
  id: 'heliograph.weigh',
  name: { en: 'Herd spread by what is known', fr: 'Troupeau réparti selon ce que l’on sait' },
  counts: { en: 'Spreads the animals over the beds by how sure one can be.', fr: 'Répartit les bêtes entre les lits selon ce dont on peut être sûr.' },
  loads: { judgement: 1 },
  moments: { first: { learning: FIRST } },
  kind: 'ability',
  use: 'scored',
  guess: 0.1,
  start: { slope: 1.1, difficulty: [-0.3] },
  sources: ['gneiting2007scoring', 'chang2016training'],
}

export const observables: readonly Observable[] = [draw, mend, tell, hand, weigh]

/** Full evenings by band, then the late ones. */
export const drawLevel = (band: Band, late: boolean): number => band + (late ? 3 : 0)
export const mendLevel = (lapse: Lapse): number => LAPSES.indexOf(lapse) + 1
export const handLevel = ({ lacks, calls }: Pick<Errand, 'lacks' | 'calls'>): number => OWNERS.findIndex((o) => o.lacks === lacks && o.calls === calls) + 1
