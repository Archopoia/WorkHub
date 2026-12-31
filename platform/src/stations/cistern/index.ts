import type { Station } from '../contract'
import { echo } from './echo'
import { observables } from './observables'
import { policy } from './policy'
import { programme, rules, RUNG, type Action, type Form, type State } from './rules'

export const cistern: Station<Form, State, Action> = {
  id: 'cistern',
  edition: 3,
  name: { en: 'The Cistern', fr: 'La Citerne' },
  pitch: { en: 'Find the buried pipes of a dry hanging garden, then bring its water back.', fr: 'Retrouver les conduites enfouies d’un jardin suspendu à sec, puis y ramener l’eau.' },
  notice: {
    en: 'Here I note which gates you try, where you lead the ropes, and how high you bring the water. Also noted: whether every gate is barred before the diggers climb down. Not how long you take.',
    fr: 'Ici, je note les vannes que vous essayez, où vous tendez les cordes et jusqu’où vous amenez l’eau. Noté aussi : si chaque vanne est barrée avant que les terrassiers descendent. Pas le temps que vous prenez.',
  },
  shows: {
    en: 'How somebody works out what causes what in a system they have never seen, and then steers it. And whether they keep to a small step that was agreed on, when nobody reminds them.',
    fr: 'Comment une personne trouve ce qui agit sur quoi dans un système qu’elle n’a jamais vu, puis le pilote. Et si elle s’en tient à un petit geste convenu, quand personne ne le lui rappelle.',
  },
  silent: {
    en: 'Nothing about technical knowledge, about speed, or about finding causes in a field the person knows well.',
    fr: 'Rien sur les connaissances techniques, ni sur la vitesse, ni sur la recherche de causes dans un domaine que la personne connaît bien.',
  },
  claims: { cause: 1, systems: 0.5, reliability: 0.5, learning: 0.5 },
  onlyIf: null,
  memory: 'mind',
  families: [
    { en: 'Leaks and springs', fr: 'Fuites et sources' },
    { en: 'Siphons', fr: 'Siphons' },
  ],
  rule: [
    {
      en: 'Every gate sends water into some of the pools, through pipes nobody sees. Haul gates open, work the pump and watch which pools rise; the tower holds water for fourteen strokes. Then tie the rope of each gate to the pools it feeds. The young tree goes to a pool that loses water by itself, the jar to one that gains water by itself. Lay the beam across every gate, so that none can open while people are in the trench. When you beckon to the diggers, they lay the true pipes bare. After that, bring every pool to the step where the turtles wait, in four strokes at most.',
      fr: 'Chaque vanne envoie de l’eau dans certains bassins, par des conduites que personne ne voit. Ouvrez des vannes, actionnez la pompe et regardez quels bassins montent ; la tour contient de l’eau pour quatorze coups. Attachez ensuite la corde de chaque vanne aux bassins qu’elle alimente. Le jeune arbre va au bassin qui perd de l’eau tout seul, la jarre à celui qui en gagne tout seul. Rabattez la traverse de chaque vanne, pour qu’aucune ne puisse s’ouvrir pendant que des gens sont dans la tranchée. Quand vous faites signe aux terrassiers, ils mettent au jour les vraies conduites. Amenez alors chaque bassin à la marche où attendent les tortues, en quatre coups au plus.',
    },
    {
      en: 'Every gate sends water into some of the pools, through pipes nobody sees, and at every stroke water may also run from one pool into another. Haul gates open, work the pump and watch which pools rise and fall; the tower holds water for fourteen strokes. Then tie the rope of each gate to the pools it feeds, and a rope from a pool to the one it runs into. Lay the beam across every gate, so that none can open while people are in the trench. When you beckon to the diggers, they lay the true pipes bare. After that, bring every pool to the step where the turtles wait, in four strokes at most.',
      fr: 'Chaque vanne envoie de l’eau dans certains bassins, par des conduites que personne ne voit ; à chaque coup de pompe, l’eau peut aussi couler d’un bassin dans un autre. Ouvrez des vannes, actionnez la pompe et regardez quels bassins montent ou baissent ; la tour contient de l’eau pour quatorze coups. Attachez ensuite la corde de chaque vanne aux bassins qu’elle alimente, et tendez une corde d’un bassin à celui dans lequel il coule. Rabattez la traverse de chaque vanne, pour qu’aucune ne puisse s’ouvrir pendant que des gens sont dans la tranchée. Quand vous faites signe aux terrassiers, ils mettent au jour les vraies conduites. Amenez alors chaque bassin à la marche où attendent les tortues, en quatre coups au plus.',
    },
  ],
  echo,
  minutes: [9, 12, 13],
  observables,
  yields: (band) =>
    programme({ band, family: 0, free: false }).flatMap((kind) => [
      { observable: 'cistern.pipes', level: RUNG[kind], of: 3 },
      ...(kind === 'plain' || kind === 'dense' ? [] : [{ observable: 'cistern.drift', level: RUNG[kind], of: 1 }]),
      { observable: 'cistern.steer', level: RUNG[kind], of: 2 },
      { observable: 'cistern.agreed', level: 1, of: 3 },
    ]),
  rules,
  policy,
  stage: () => import('./stage').then((m) => m.build),
  plain: () => import('./Plain').then((m) => m.Plain),
  pilot: () => import('./pilot').then((m) => m.pilot),
}
