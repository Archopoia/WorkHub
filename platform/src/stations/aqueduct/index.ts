import { notBuilt } from '../common'
import type { Station } from '../contract'
import { echo } from './echo'
import { observables } from './observables'
import { policy } from './policy'
import { levelOf, programme, rules, type Action, type Form, type State } from './rules'
import { LOAVES } from './stones'
import { RULE } from './story'

export const aqueduct: Station<Form, State, Action> = {
  id: 'aqueduct',
  edition: 1,
  name: { en: 'The Upper Aqueduct', fr: 'L’Aqueduc d’en haut' },
  pitch: {
    en: 'Compare the top and the bottom of a long wall, and lay clay where the two do not fit together.',
    fr: 'Comparer le haut et le bas d’un long mur, et poser de l’argile là où les deux ne vont pas ensemble.',
  },
  notice: {
    en: 'Here I note where you lay clay. You will be told how many places need it. How long you look, how fast you walk and how often you change your mind do not count.',
    fr: 'Ici, je note où vous posez de l’argile. On vous dira combien d’endroits en ont besoin. Le temps que vous prenez pour regarder, votre allure et le nombre de fois où vous changez d’avis ne comptent pas.',
  },
  shows: {
    en: 'How somebody compares what should be with what is, finds the few places where the two differ, and leaves the others alone.',
    fr: 'Comment une personne compare ce qui devrait être et ce qui est, trouve les quelques endroits où les deux diffèrent, et laisse les autres tranquilles.',
  },
  silent: {
    en: 'Nothing about knowledge of building or of animals, about speed, about keeping to a procedure, or about whether somebody is a careful person.',
    fr: 'Rien sur les connaissances en bâtiment ou sur les animaux, ni sur la vitesse, ni sur le respect d’une procédure, et rien qui permette de dire de quelqu’un que c’est une personne soigneuse.',
  },
  claims: { precision: 1 },
  onlyIf: null,
  memory: 'mind',
  families: [
    { en: 'Feet and shoes', fr: 'Pieds et souliers' },
    { en: 'Doors and sleepers', fr: 'Portes et dormeurs' },
  ],
  rule: RULE,
  echo,
  minutes: [11, 11, 11],
  observables,
  yields: (band) => programme({ band, free: false }).map((kind) => ({ observable: 'aqueduct.joints', level: levelOf(kind), of: LOAVES })),
  rules,
  policy,
  stage: notBuilt,
  plain: () => import('./Plain').then((m) => m.Plain),
  pilot: notBuilt,
}
