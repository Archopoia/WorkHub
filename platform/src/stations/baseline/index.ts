import { notBuilt } from '../common'
import type { Station } from '../contract'
import { echo } from './echo'
import { observables } from './observables'
import { policy } from './policy'
import { rules, type Action, type Form, type State } from './rules'

export const baseline: Station<Form, State, Action> = {
  id: 'baseline',
  edition: 1,
  name: { en: 'The Rose', fr: 'La Rose' },
  pitch: { en: 'Lend two hands until there is tea for six.', fr: 'Prêter main-forte jusqu’à ce qu’il y ait du thé pour six.' },
  notice: {
    en: 'Here I note how easily you walk and take hold of things. Not how long you take. It is only used to take that ease off again everywhere else. Nobody who hires sees it.',
    fr: 'Ici, je note avec quelle aisance vous marchez et saisissez les choses. Pas le temps que vous prenez. Cela sert seulement à retirer cette aisance du compte partout ailleurs. Aucun recruteur ne le voit.',
  },
  shows: { en: 'Nothing about anybody.', fr: 'Rien sur personne.' },
  silent: { en: 'These are first steps, and what is noted there is never passed on.', fr: 'Ce sont des premiers pas, et ce qui s’y note n’est jamais transmis.' },
  claims: {},
  onlyIf: null,
  memory: 'hand',
  families: [
    { en: 'Tea for six', fr: 'Thé pour six' },
    { en: 'Is there any left?', fr: 'Il en reste ?' },
  ],
  rule: [
    {
      en: 'Pull the small kettle off the nose and give it to Saucer. Haul the stone frog open and tip the great kettle, in either order. When the small kettle runs over, carry it to Saucer at the fire. When it whistles, there is tea, and one cup is yours.',
      fr: 'Retirez la petite bouilloire du museau et donnez-la à Soucoupe. Ouvrez la grenouille de pierre et faites basculer la grande bouilloire, dans l’ordre que vous voulez. Quand la petite déborde, portez-la à Soucoupe, près du feu. Quand elle siffle, le thé est prêt, et une tasse est pour vous.',
    },
    {
      en: 'Pull the jars off the noses and bring them to Saucer, in any order. She puts them back in their row.',
      fr: 'Retirez les pots des museaux et apportez-les à Soucoupe, dans l’ordre que vous voulez. Elle les remet dans leur rangée.',
    },
  ],
  echo,
  minutes: [2, 2.5, 3.5],
  observables,
  // Both sets of rules offer the same: as many things to haul as to hand over, and a walk to each of them.
  yields: (band) => {
    const of = band === 3 ? 4 : 2
    return [
      { observable: 'baseline.straight', level: 1, of: 2 * of },
      { observable: 'baseline.steady', level: 1, of: 2 * of },
      { observable: 'baseline.grip', level: 1, of },
      { observable: 'baseline.grip', level: 2, of },
    ]
  },
  rules,
  policy,
  stage: notBuilt,
  plain: () => import('./Plain').then((m) => m.Plain),
  pilot: notBuilt,
}
