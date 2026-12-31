import type { Station } from '../contract'
import { observables } from './observables'
import { policy } from './policy'
import { programme, rules, RUNG, type Action, type Form, type State } from './rules'

export const cistern: Station<Form, State, Action> = {
  id: 'cistern',
  edition: 2,
  name: { en: 'The Cistern', fr: 'La Citerne' },
  pitch: { en: 'Find the buried pipes of a dry hanging garden, then bring its water back.', fr: 'Retrouver les conduites enfouies d’un jardin suspendu à sec, puis y ramener l’eau.' },
  notice: {
    en: 'Here I note which gates you try, where you lead the ropes, and how high you bring the water. Not how long you take.',
    fr: 'Ici, je note les vannes que vous essayez, où vous tendez les cordes et jusqu’où vous amenez l’eau. Pas le temps que vous prenez.',
  },
  shows: {
    en: 'How somebody works out what causes what in a system they have never seen, and then steers it.',
    fr: 'Comment une personne trouve ce qui agit sur quoi dans un système qu’elle n’a jamais vu, puis le pilote.',
  },
  silent: {
    en: 'Nothing about technical knowledge, about speed, or about finding causes in a field the person knows well.',
    fr: 'Rien sur les connaissances techniques, ni sur la vitesse, ni sur la recherche de causes dans un domaine que la personne connaît bien.',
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
