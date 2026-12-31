import type { Echo } from '../contract'
import type { Action } from './rules'
import { FIRES } from './story'

/** Which of the two fires got the log at midnight, if the traveller laid it there. */
export const echo: Echo<Action> = {
  line: { en: 'At the pass you fed {x} at midnight. The other one has not forgiven you.', fr: 'Au Défilé, à minuit, vous avez nourri {x}. L’autre ne vous l’a pas pardonné.' },
  values: FIRES,
  plain: { en: 'At the pass both fires were hungry at midnight. Somebody else fed them, a log each.', fr: 'Au Défilé, à minuit, les deux feux avaient faim. Quelqu’un d’autre leur a donné une bûche.' },
  seen: {
    en: 'A stream comes out from under a long stone and runs through a cut in the cliff. Jars stand in the stone, and something green grows in each.',
    fr: 'Un ruisseau sort de sous une longue pierre et passe par une fente de la falaise. Des jarres sont posées dans la pierre, et dans chacune pousse quelque chose de vert.',
  },
  of: (actions) => {
    for (const a of actions) if (a.do === 'feed') return a.fire
    return null
  },
}
