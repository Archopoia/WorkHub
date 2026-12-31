import type { Station } from '../contract'
import { echo } from './echo'
import { observables } from './observables'
import { policy } from './policy'
import type { Action, Form, State } from './pull'
import { RUNG, SPEAKS } from './reading'
import { programme, rules } from './rules'
import { SONG } from './song'

export const mast: Station<Form, State, Action> = {
  id: 'mast',
  edition: 1,
  name: { en: 'The Mast', fr: 'Le Mât' },
  pitch: { en: 'Put up a mast with four people, each of them at the right rope.', fr: 'Dresser un mât avec quatre personnes, chacune à la bonne corde.' },
  notice: {
    en: 'Here I note where you place people before each pull, and which rope gets help while they haul. Also noted: whom you fetch, where help comes from the crew. The people here are simulated. Not how long you take, nor whether you are kind to them.',
    fr: 'Ici, je note où vous placez les gens avant chaque levée, et quelle corde reçoit de l’aide pendant qu’ils tirent. Noté aussi : qui vous allez chercher, quand l’aide vient de l’équipe. Les personnes d’ici sont simulées. Pas le temps que vous prenez, ni si vous êtes aimable avec elles.',
  },
  shows: {
    en: 'How somebody spreads people over the work so that the whole crew gains most, and whom they help once it is running: whoever needs it, or whoever waves.',
    fr: 'Comment une personne répartit le travail pour que toute l’équipe y gagne le plus, et qui elle aide une fois que c’est lancé : qui en a besoin, ou qui fait signe.',
  },
  silent: {
    en: 'Nothing about strength or speed, nothing about warmth towards real people, and nothing about leading a team over months.',
    fr: 'Rien sur la force ni sur la vitesse, rien sur la chaleur envers de vraies personnes, et rien sur la conduite d’une équipe pendant des mois.',
  },
  claims: { leading: 1, judgement: 0.5, support: 0.5, empathy: 0.5, learning: 0.5 },
  onlyIf: null,
  memory: 'mind',
  families: [
    { en: 'All together', fr: 'Tous ensemble' },
    { en: 'All level', fr: 'Tous de niveau' },
  ],
  rule: [
    {
      en: 'Four people haul, one at each work: the long rope, the winch, the cart, the crane. How many knots of rope somebody brings in depends on the work and stays the same; what they have brought in hangs on the rope for all to see. Take somebody by the arm and touch them again at another work, and the two change places, as often as you like. When you beckon Hinge, she sings three lines. In each of them rope runs out somewhere, and some people wave. When the crew hauls, everybody brings in their knots, less what has run out of their rope, unless you are holding it at that moment. You can hold one rope at a time. The mast goes up by all the knots together. After every pull somebody sits down, somebody else gets up, and they all go back to the work they like best.',
      fr: 'Quatre personnes tirent, une à chaque poste : la longue corde, le treuil, le chariot, la grue. Combien de nœuds de corde quelqu’un ramène, cela dépend du poste et ne change pas ; ce qui est venu reste accroché à la corde, à la vue de tous. Prenez quelqu’un par le bras et touchez-le de nouveau à un autre poste : les deux échangent leurs places, autant de fois que vous voulez. Quand vous faites signe à Charnière, elle chante trois vers. À chacun, de la corde file quelque part, et certains font signe. Quand l’équipe tire, chacun ramène ses nœuds, moins ce qui a filé de sa corde, sauf si vous la retenez à ce moment-là. Vous ne pouvez retenir qu’une corde à la fois. Le mât monte de tous les nœuds ensemble. Après chaque levée, quelqu’un s’assied, quelqu’un d’autre se lève, et tous retournent au poste qui leur plaît le plus.',
    },
    {
      en: 'Four people haul, one at each work: the long rope, the winch, the cart, the crane. How many knots of rope somebody brings in depends on the work and stays the same; what they have brought in hangs on the rope for all to see. Take somebody by the arm and touch them again at another work, and the two change places, as often as you like. When you beckon Hinge, she sings three lines. In each of them rope runs out somewhere, and some people wave. When the crew hauls, everybody brings in their knots, less what has run out of their rope, unless somebody from another rope helps to hold it: touch their arm, then touch it again at that rope. The rope they have left brings in nothing, unless it is wound round its post. The ring goes up by the knots of the side that brings in least. After every pull somebody sits down, somebody else gets up, and they all go back to the work they like best.',
      fr: 'Quatre personnes tirent, une à chaque poste : la longue corde, le treuil, le chariot, la grue. Combien de nœuds de corde quelqu’un ramène, cela dépend du poste et ne change pas ; ce qui est venu reste accroché à la corde, à la vue de tous. Prenez quelqu’un par le bras et touchez-le de nouveau à un autre poste : les deux échangent leurs places, autant de fois que vous voulez. Quand vous faites signe à Charnière, elle chante trois vers. À chacun, de la corde file quelque part, et certains font signe. Quand l’équipe tire, chacun ramène ses nœuds, moins ce qui a filé de sa corde, sauf si quelqu’un d’une autre corde aide à la retenir : touchez son bras, puis touchez-le de nouveau à cette corde. La corde qu’il a quittée ne ramène rien, sauf si elle est enroulée autour du poteau. L’anneau monte d’autant de nœuds que le côté qui en ramène le moins. Après chaque levée, quelqu’un s’assied, quelqu’un d’autre se lève, et tous retournent au poste qui leur plaît le plus.',
    },
  ],
  echo,
  minutes: [13, 13, 13],
  observables,
  // The helper of the second set is left out: here nobody knows yet which set will be dealt.
  yields: (band) => [
    ...programme({ band, free: false }).map((kind) => ({ observable: 'mast.plan', level: RUNG[kind], of: 2 })),
    ...[...SONG[band].first, ...SONG[band].rest].map((kind) => ({ ...SPEAKS[kind], of: 1 })),
  ],
  rules,
  policy,
  stage: () => import('./stage').then((m) => m.build),
  plain: () => import('./Plain').then((m) => m.Plain),
  pilot: () => import('./pilot').then((m) => m.pilot),
}
