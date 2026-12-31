import type { Echo } from '../contract'
import type { Action } from './rules'
import { SOUP } from './story'

/** What somebody put into the soup on the platform. It has nothing to do with the wall, and nobody can get it wrong. */
export const echo: Echo<Action> = {
  line: {
    en: 'At the aqueduct you put {x} into the soup before the wall came down. Needle calls it the recipe now.',
    fr: 'À l’aqueduc, vous avez mis {x} dans la soupe avant que le mur descende. Depuis, Aiguille appelle cela la recette.',
  },
  values: SOUP,
  plain: {
    en: 'At the aqueduct the soup was ready before the wall came down. Needle ate two bowls and slept in the shade.',
    fr: 'À l’aqueduc, la soupe était prête avant que le mur descende. Aiguille en a mangé deux bols, puis elle a dormi à l’ombre.',
  },
  seen: {
    en: 'A row of arches so high that the soup is cooked up there, because nobody wants to carry it.',
    fr: 'Une rangée d’arches si hautes que la soupe se fait là-haut, parce que personne ne veut l’y monter.',
  },
  of: (actions) => actions.find((a) => a.do === 'soup')?.gets ?? null,
}
