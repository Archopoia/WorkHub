import type { Echo } from '../contract'
import type { Action } from './rules'

/** The first pile anybody stood on. Where there is only one pile at a time, there was nothing to choose. */
export const echo: Echo<Action> = {
  line: {
    en: 'On the High Spans the first pile you stood on was {x}. I drew it as it looked before, with its crust on.',
    fr: 'Aux Hautes Travées, le premier pieu que vous avez essayé, c’était {x}. Je l’ai dessiné comme avant, avec sa croûte.',
  },
  values: [
    { en: 'the one farthest left', fr: 'celui qui est tout à gauche' },
    { en: 'the second from the left', fr: 'le deuxième à partir de la gauche' },
    { en: 'the third from the left', fr: 'le troisième à partir de la gauche' },
    { en: 'the fourth from the left', fr: 'le quatrième à partir de la gauche' },
  ],
  plain: {
    en: 'On the High Spans the old piles stand in rows all the way to the rock. I drew every one of them, each with its crust of lime.',
    fr: 'Aux Hautes Travées, de vieux pieux se dressent en rangées jusqu’au rocher. Je les ai dessinés un par un, chacun avec sa croûte de calcaire.',
  },
  seen: {
    en: 'Three spans with water running over them to a rock in the middle, willows standing straight along the rim, and a very small cloud asleep on the floor of a wide basin.',
    fr: 'Trois travées où l’eau court jusqu’au bord depuis un rocher, des saules bien droits tout autour, et un tout petit nuage endormi au fond d’un grand bassin.',
  },
  of: (actions) => {
    const first = actions.find((a) => a.do === 'stand')
    return first?.do === 'stand' ? first.pile : null
  },
}
