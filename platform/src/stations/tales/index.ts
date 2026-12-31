import type { Station } from '../contract'
import { echo } from './echo'
import { observables } from './observables'
import { policy } from './policy'
import { LAMPS, LEVEL, rules, SHOWN, VIEWS, type Action, type Form, type State } from './rules'

/** What the practice shows about the things beside the ropes, in both sets of rules alike. */
const JARS = {
  en: 'Beside every rope lies one more thing: Snuffer stands up the jar that is running out into the sand, and walks round the one from which birds are drinking.',
  fr: 'Près de chaque corde se trouve encore une chose : Éteignoir redresse la jarre qui se vide dans le sable et contourne celle où boivent des oiseaux.',
}

export const tales: Station<Form, State, Action> = {
  id: 'tales',
  edition: 1,
  name: { en: 'The Evening Fire', fr: 'Le Feu du soir' },
  pitch: { en: 'Hoist the lamps of a camp, and there will be a place for you on the bench.', fr: 'Hissez les lampes d’un campement, et il y aura une place pour vous sur le banc.' },
  notice: {
    en: 'Here I note to whom you lend a hand and whom you leave in peace. Also noted: what you put right without being asked. Not how long you take. The people here are simulated.',
    fr: 'Ici, je note à qui vous donnez un coup de main et qui vous laissez tranquille. Noté aussi : ce que vous remettez en ordre sans qu’on vous le demande. Pas le temps que vous prenez. Les personnes d’ici sont simulées.',
  },
  shows: {
    en: 'Whether somebody finds out who needs a hand, gives it, and leaves the others in peace. And whether they put right what nobody mentions.',
    fr: 'Si une personne cherche à savoir qui a besoin d’un coup de main, le donne, et laisse les autres tranquilles. Et si elle remet en ordre ce dont personne ne parle.',
  },
  silent: {
    en: 'Nothing about how kind somebody is, or how they treat the people they work with.',
    fr: 'Rien sur la gentillesse d’une personne, ni sur sa façon de traiter les gens avec qui elle travaille.',
  },
  claims: { support: 1, initiative: 0.5 },
  onlyIf: null,
  memory: 'mind',
  families: [
    { en: 'Both hands full', fr: 'Les deux mains prises' },
    { en: 'After you', fr: 'Après vous' },
  ],
  rule: [
    {
      en: `Under every lamp two people hold something up with both hands. Some of it stands on a stick already, some does not. Touch somebody’s sleeve with empty hands, and they let go for a moment: it stays, or it comes down. A stick lies near everybody. Give it to those who have none, leave the others in peace, and hoist the next lamp. ${JARS.en}`,
      fr: `Sous chaque lampe, deux personnes tiennent quelque chose en l’air, les deux mains prises. Parfois un bâton le soutient déjà, parfois non. Touchez une manche, les mains vides : la personne lâche un instant, et cela tient ou descend. Un bâton est posé près de chacune. Donnez-le à celles qui n’en ont pas, laissez les autres tranquilles, puis hissez la lampe suivante. ${JARS.fr}`,
    },
    {
      en: `Under every lamp two people carry something they cannot see over. For some a trunk stands in the way, for others beside it. Touch somebody’s sleeve, and they set off once more: they get through, or they bump into it. Haul the trunk away for those who are stuck, leave the others in peace, and hoist the next lamp. ${JARS.en}`,
      fr: `Sous chaque lampe, deux personnes portent quelque chose qui leur cache la vue. Pour certaines, une malle barre le chemin ; pour d’autres, elle est à côté. Touchez une manche : la personne repart, et elle passe ou se cogne. Tirez la malle pour celles qui sont coincées, laissez les autres tranquilles, puis hissez la lampe suivante. ${JARS.fr}`,
    },
  ],
  echo,
  minutes: [6, 7, 7],
  hour: 'night',
  observables,
  yields: (band) => [...VIEWS.flatMap((view, i) => (SHOWN[band][i] ? [{ observable: 'tales.hand', level: LEVEL[view], of: 2 * (SHOWN[band][i] ?? 0) }] : [])), { observable: 'tales.unasked', level: 1, of: LAMPS }],
  rules,
  policy,
  stage: () => import('./stage').then((m) => m.build),
  plain: () => import('./Plain').then((m) => m.Plain),
  pilot: () => import('./pilot').then((m) => m.pilot),
}
