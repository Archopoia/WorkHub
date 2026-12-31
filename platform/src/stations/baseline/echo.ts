import type { Echo } from '../contract'
import type { Action } from './rules'

/** The rope the traveller's own hands hauled first. The second set of rules has no ropes, so its visitors get the plain line. */
export const echo: Echo<Action> = {
  line: { en: 'At the Rose you pulled the rope of {x} first. I would have started with the tea, but nobody asked me.', fr: 'À la Rose, vous avez d’abord tiré la corde de {x}. J’aurais commencé par le thé, mais on ne m’a rien demandé.' },
  values: [{ en: 'the stone frog', fr: 'la grenouille de pierre' }, { en: 'the great kettle', fr: 'la grande bouilloire' }],
  plain: { en: 'At the Rose there were six bowls for six animals, and one cup too many. I drew the cup as well, to keep them company.', fr: 'À la Rose, il y avait six bols pour six bêtes, et une tasse de trop. J’ai dessiné la tasse aussi, pour leur tenir compagnie.' },
  seen: { en: 'A round floor of pale stone with a star full of water, small boats on its arms, and behind it a kettle as tall as a house, tipped.', fr: 'Un grand rond de pierre claire, une étoile pleine d’eau, de petites barques sur ses branches et, derrière, une bouilloire haute comme une maison, penchée.' },
  of: (actions) => {
    const first = actions.find((a) => a.do === 'reach' && (a.thing === 'frog' || a.thing === 'great'))
    return first ? (first.thing === 'frog' ? 0 : 1) : null
  },
}
