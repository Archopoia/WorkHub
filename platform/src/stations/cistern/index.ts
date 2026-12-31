import type { Station } from '../contract'
import { observables } from './observables'
import { policy } from './policy'
import { programme, rules, RUNG, type Action, type Form, type State } from './rules'

export const cistern: Station<Form, State, Action> = {
  id: 'cistern',
  edition: 1,
  name: { en: 'The Cistern', fr: 'La Citerne' },
  pitch: { en: 'Work out what an old water engine does, then make it obey.', fr: 'Comprendre ce que fait une vieille machine à eau, puis la faire obéir.' },
  notice: {
    en: 'Here I note which levers you try, what you draw, and where you bring the water. Not how long you take.',
    fr: 'Ici, je note les leviers que vous essayez, ce que vous dessinez et où vous amenez l’eau. Pas le temps que vous prenez.',
  },
  shows: {
    en: 'How someone works out an unfamiliar system and then steers it. It does not measure technical knowledge.',
    fr: 'Comment une personne comprend un système inconnu, puis le pilote. Ne mesure pas des connaissances techniques.',
  },
  claims: { cause: 1, systems: 0.5 },
  onlyIf: null,
  memory: 'mind',
  families: [
    { en: 'Leaks and springs', fr: 'Fuites et sources' },
    { en: 'Siphons', fr: 'Siphons' },
  ],
  minutes: [9, 12, 13],
  observables,
  yields: (band) =>
    programme({ band, family: 0, free: false }).flatMap((kind) => [
      { observable: 'cistern.pipes', level: RUNG[kind], of: 3 },
      ...(kind === 'plain' || kind === 'dense' ? [] : [{ observable: 'cistern.drift', level: RUNG[kind], of: 1 }]),
      { observable: 'cistern.steer', level: RUNG[kind], of: 2 },
    ]),
  rules,
  policy,
  stage: () => import('./stage').then((m) => m.build),
  plain: () => import('./Plain').then((m) => m.Plain),
  pilot: () => import('./pilot').then((m) => m.pilot),
}
