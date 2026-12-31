import { notBuilt } from '../common'
import type { Station } from '../contract'
import { programme, RUNG, type Form } from './dealing'
import { echo } from './echo'
import { observables } from './observables'
import { policy } from './policy'
import { rules, type Action, type State } from './rules'

/** What both sets of rules have in common, in writing. The second begins with a sentence more. */
const TASK = {
  want: { en: 'Two elders want four things, each at their own end.', fr: 'Deux anciens veulent quatre choses, et chacun les veut à son bout.' },
  walker: {
    en: 'Somebody who walks all day from one thing to another wants the first in line with the second, wherever that is.',
    fr: 'Quand quelqu’un va toute la journée d’une chose à une autre, c’est que ce camp veut la première en ligne avec la seconde, où qu’elle soit.',
  },
  rest: {
    en: 'Set a cup on the left end of a thing for the potter, on the right end for the weaver. They come, compare it with the one they were at, and stay with the one that matters more to them, with both arms round it if it matters at least twice as much. They always tell the truth. Haul the four things to where both can live with them, and set a cup before either cushion. Whoever can live with it sits down. Whoever cannot goes to the thing that costs them most as it stands, and pulls at it. A question costs one cup, a meeting two, and there are ten. When both sit, or fewer than two cups are left, Spout sets down your own. Once you have drunk it, what stands, stands. They will live with it for years, so give each of them as much as you can of what matters to them.',
    fr: 'Posez une tasse au bout gauche d’une chose pour le camp des potiers, au bout droit pour celui des tisserands. On vient, on compare avec la chose qu’on tenait, et on reste auprès de celle qui compte le plus, à deux bras si elle compte au moins deux fois plus. La réponse est toujours vraie. Tirez les quatre choses là où les deux camps peuvent s’en accommoder, puis posez une tasse devant chaque coussin. Qui peut s’en accommoder s’assoit. Qui ne le peut pas va tirer sur la chose qui lui coûte le plus à cette place. Une question coûte une tasse, une rencontre deux, et il y en a dix. Quand les deux sont assis, ou qu’il reste moins de deux tasses, Goulot pose la vôtre. Une fois que vous l’avez bue, ce qui est là reste là. Les deux camps vivront des années avec : donnez à chacun le plus possible de ce qui compte pour lui.',
  },
}
const written = (language: 'en' | 'fr', linked: boolean): string => [TASK.want, ...(linked ? [TASK.walker] : []), TASK.rest].map((x) => x[language]).join(' ')

export const treaty: Station<Form, State, Action> = {
  id: 'treaty',
  edition: 1,
  name: { en: 'The Carpet', fr: 'Le Tapis' },
  pitch: { en: 'Learn what matters to two camps, and set four things where both can live with them.', fr: 'Comprendre ce qui compte pour deux camps, puis placer quatre choses de façon que chacun s’y retrouve.' },
  notice: {
    en: 'Here I note where you set the cups, and how the four things stand when you call both elders to the carpet and when you drink the last cup. Not how long you take, and not which camp you like better. The people here are simulated.',
    fr: 'Ici, je note où vous posez les tasses, et comment les quatre choses sont placées quand vous réunissez les deux anciens sur le tapis, puis quand vous buvez la dernière tasse. Pas le temps que vous prenez, ni le camp que vous préférez. Les personnes d’ici sont simulées.',
  },
  shows: {
    en: 'Whether somebody who stands between two sides learns what matters to each before proposing anything, takes seriously what was shown and never said, and finds an agreement that gives both more than meeting halfway would.',
    fr: 'Si une personne placée entre deux camps cherche ce qui compte pour chacun avant de proposer, tient compte de ce qui a été montré sans être dit, et trouve un accord qui donne aux deux plus que couper la poire en deux.',
  },
  silent: {
    en: 'Nothing about how somebody stands up for a share of their own, about charm, haggling or dealing with anger. Nobody here gets angry, and the traveller wants nothing but the water.',
    fr: 'Rien sur la façon de défendre sa propre part, ni sur le charme, le marchandage ou la manière de faire face à la colère. Personne ne se fâche ici, et la personne qui voyage ne veut rien d’autre que l’eau.',
  },
  claims: { negotiation: 1, briefing: 0.5, empathy: 0.5, judgement: 0.5, learning: 0.5 },
  onlyIf: null,
  memory: 'mind',
  families: [
    { en: 'Everything at our end', fr: 'Tout de notre côté' },
    { en: 'One beside the other', fr: 'L’une à côté de l’autre' },
  ],
  rule: [false, true].map((linked) => ({ en: written('en', linked), fr: written('fr', linked) })),
  echo,
  minutes: [14, 14, 14],
  observables,
  yields: (band) =>
    programme({ band, family: 0, free: false }).flatMap((kind) => [
      { observable: 'treaty.share', level: RUNG[kind], of: 4 },
      { observable: 'treaty.ask', level: RUNG[kind], of: 3 },
      { observable: 'treaty.weigh', level: RUNG[kind], of: 3 },
    ]),
  rules,
  policy,
  stage: notBuilt,
  plain: () => import('./Plain').then((m) => m.Plain),
  pilot: notBuilt,
}
