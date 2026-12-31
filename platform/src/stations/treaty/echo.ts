import type { Echo } from '../contract'
import type { Action } from './rules'
import { CAMP_NAMES } from './story'

/** For which camp the first cup was set down. Neither camp is the right one, and both have noticed. */
export const echo: Echo<Action> = {
  line: { en: 'By the carpet the first cup you set down was for {x}. The other camp has kept count as well.', fr: 'Au bord du tapis, la première tasse que vous avez posée était pour {x}. L’autre camp a compté aussi.' },
  values: CAMP_NAMES,
  plain: { en: 'By the carpet both camps drank tea until the kettle was empty, and each has counted the other’s cups.', fr: 'Au bord du tapis, les deux camps ont bu du thé jusqu’au bout, et chacun a compté les tasses de l’autre.' },
  seen: { en: 'A wide, shallow river between two tents, and six elders side by side on a wall with their feet in the water.', fr: 'Une rivière large et peu profonde entre deux tentes, et six anciens assis côte à côte sur un mur, les pieds dans l’eau.' },
  of: (actions) => {
    // Whoever begins with a meeting or a ford without any question has set down cups for both.
    const first = actions.find(({ do: what }) => what !== 'set')
    return first?.do === 'cup' ? first.camp : null
  },
}
