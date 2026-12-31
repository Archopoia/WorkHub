import type { Echo } from '../contract'
import { LAMPS, type Action } from './rules'

/** When somebody first sat down on the bench: early, among the others, or only when a cushion was kept for them. */
export const echo: Echo<Action> = {
  line: { en: 'At the evening fire you first tried the bench {x}. It dipped a little, as it does for everybody.', fr: 'Au Feu du soir, vous avez essayé le banc {x}. Il s’est abaissé un peu, comme pour tout le monde.' },
  values: [
    { en: 'while it was almost empty', fr: 'quand il était presque vide' },
    { en: 'when many were sitting there', fr: 'quand il y avait déjà du monde' },
    { en: 'when all the others sat there', fr: 'une fois tout le monde en place' },
  ],
  plain: { en: 'At the evening fire there was a cushion for everybody. On the barrel sat a bird as big as a goose, so I drew it as one.', fr: 'Au Feu du soir, il y avait un coussin pour tout le monde. L’oiseau du tonneau était gros comme une oie, et je l’ai dessiné ainsi.' },
  seen: { en: 'A round pool with nine lamps around it, a long bench on its stick, and in the middle a tall animal, up to her ankles in water.', fr: 'Un bassin rond entouré de neuf lampes, un long banc posé sur son bâton et, au milieu, une grande bête, de l’eau jusqu’aux chevilles.' },
  of: (actions) => {
    const first = actions.findIndex((a) => a.do === 'sit' || a.do === 'come')
    if (first < 0) return null
    if (actions[first]?.do === 'come') return 2
    // With every lamp two more people sit there.
    return actions.slice(0, first).filter((a) => a.do === 'light' || a.do === 'wait').length < LAMPS / 2 ? 0 : 1
  },
}
