import type { Echo } from '../contract'
import type { Action } from './rules'

/** The nest that was handed the first rope. */
export const echo: Echo<Action> = {
  line: {
    en: 'On the bottom of the sea, the first rope you handed up went to {x}. It is the first one I drew.',
    fr: 'Au fond de la mer, la première corde que vous avez tendue est allée {x}. C’est aussi la première que j’ai dessinée.',
  },
  values: [
    { en: 'the nest on the left', fr: 'au nid de gauche' },
    { en: 'the nest in the middle', fr: 'au nid du milieu' },
    { en: 'the nest on the right', fr: 'au nid de droite' },
  ],
  plain: {
    en: 'On the bottom of the sea there are three nests on three masts, and you between them. I drew them from left to right.',
    fr: 'Au fond de la mer, il y a trois nids en haut de trois mâts, et vous au milieu. Je les ai dessinés de gauche à droite, sans en oublier.',
  },
  seen: {
    en: 'A ship in water up to the ankles, hung with ropes and lamps from the wooden lady to the window, and a pelican that has noticed nothing.',
    fr: 'Un navire dans l’eau jusqu’aux chevilles, couvert de cordes et de lampes de la dame en bois à la fenêtre, et un pélican qui n’a rien remarqué.',
  },
  of: (actions) => actions.flatMap((a) => (a.do === 'show' || a.do === 'ask' ? [a.who] : []))[0] ?? null,
}
