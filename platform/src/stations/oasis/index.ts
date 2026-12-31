import type { Text } from '@/i18n/text'
import { notBuilt } from '../common'
import type { Station } from '../contract'
import { echo } from './echo'
import { observables } from './observables'
import { policy } from './policy'
import { programme, rules, SKETCHES, type Action, type Form, type State } from './rules'
import { GUEST_RULE, RULE } from './story'

const inOne = (list: readonly Text[]): Text => ({ en: list.map((x) => x.en).join(' '), fr: list.map((x) => x.fr).join(' ') })

export const oasis: Station<Form, State, Action> = {
  id: 'oasis',
  edition: 1,
  name: { en: 'The Melon Tree', fr: 'L’Arbre aux melons' },
  pitch: { en: 'Plant melons so that a village can always reach them and its goats never can.', fr: 'Planter des melons pour que tout un village puisse les atteindre, et les chèvres jamais.' },
  notice: {
    en: 'Here I note how many melons you plant each time, and how long the plait is after every moon. Also noted: whether you put right what is out of order, and where you send the small hard melon nobody wants. Not how long you take. The people here are simulated.',
    fr: 'Ici, je note combien de melons vous plantez à chaque fois, et la longueur de la tresse après chaque lune. Noté aussi : si vous remettez en ordre ce qui ne va pas, et où vous envoyez le petit melon dur dont personne ne veut. Pas le temps que vous prenez. Les personnes d’ici sont simulées.',
  },
  shows: {
    en: 'How somebody keeps a slow system where it should be while its answer is still on the way, and makes a store last while the number of mouths changes. And whether they put right what is out of order when nobody mentions it.',
    fr: 'Comment une personne maintient un système lent là où il doit être, alors que sa réponse est encore en route, et fait durer une réserve quand le nombre de bouches change. Et si elle remet en ordre ce qui ne va pas, quand personne n’en parle.',
  },
  silent: {
    en: 'Nothing about quick sums, gardening, accounts or supply chains, nothing about being good with a budget, and nothing about patience as a trait.',
    fr: 'Rien sur le calcul mental, le jardinage, la comptabilité ou la logistique, rien sur l’art de tenir un budget, et rien sur la patience comme trait de caractère.',
  },
  claims: { systems: 1, resources: 1, initiative: 0.5, flexibility: 0.5, learning: 0.5 },
  onlyIf: null,
  memory: 'mind',
  families: [
    { en: 'People come and go', fr: 'On arrive, on repart' },
    { en: 'Guests on the road', fr: 'Des hôtes en chemin' },
  ],
  rule: [inOne(RULE), inOne([...RULE, GUEST_RULE])],
  echo,
  minutes: [11, 11, 12],
  observables,
  yields: (band) => [
    ...programme({ band, family: 0, free: false }).flatMap((kind) => ['oasis.underway', 'oasis.reach'].map((observable) => ({ observable, level: SKETCHES[kind].level, of: 4 }))),
    { observable: 'oasis.need', level: 1, of: 2 },
  ],
  rules,
  policy,
  stage: notBuilt,
  plain: () => import('./Plain').then((m) => m.Plain),
  pilot: notBuilt,
}
