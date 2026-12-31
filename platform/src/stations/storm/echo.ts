import type { Echo } from '../contract'
import type { Action } from './camp'
import { sideOf } from './layout'
import { SIDES } from './story'

/** On which side the first rope lay that anybody took. */
export const echo: Echo<Action> = {
  line: {
    en: 'In the camp of hats the first rope you took lay {x}. There were nine more, but one has to begin somewhere.',
    fr: 'Au camp des chapeaux, la première corde que vous avez prise était {x}. Il en restait neuf, mais il faut bien commencer quelque part.',
  },
  values: SIDES,
  plain: {
    en: 'In the camp of hats ten ropes lay in the sand, each longer than it looked. I have drawn all ten, to be fair to every one of them.',
    fr: 'Au camp des chapeaux, dix cordes traînaient dans le sable, toutes plus longues qu’elles n’en avaient l’air. Pour être juste, je les ai dessinées toutes les dix.',
  },
  seen: {
    en: 'A round well at sunrise, running over, and ten striped hats that turn upside down on a ring of water.',
    fr: 'Un puits rond au lever du jour, qui déborde, et dix chapeaux rayés qui tournent à l’envers sur un anneau d’eau.',
  },
  of: (actions) => {
    const first = actions.find((a) => a.do === 'take')
    return first ? sideOf(first.hat) : null
  },
}
