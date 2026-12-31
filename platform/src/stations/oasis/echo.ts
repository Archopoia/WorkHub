import type { Echo } from '../contract'
import type { Action } from './rules'
import { RESTS } from './story'

/** Where the small hard melon nobody wants was sent last. */
export const echo: Echo<Action> = {
  line: { en: 'In the garden you rolled the small hard melon down to the tree, and it stayed {x}. I drew it there.', fr: 'Au jardin, vous avez fait rouler le petit melon dur vers l’arbre, et il est resté {x}. Je l’ai dessiné là.' },
  values: RESTS,
  plain: { en: 'In the garden the small hard melon lay on the wall all day, and nobody wanted it. I drew it as it was, on the wall.', fr: 'Au jardin, le petit melon dur est resté toute la journée sur le muret, et personne n’en voulait. Je l’ai dessiné sur son muret.' },
  seen: { en: 'Four rows of melons in a ring round an old tree, a plait of them hanging where a hand can reach it, and water in the old spring underneath.', fr: 'Quatre rangs de melons en cercle autour d’un vieil arbre, une tresse de melons à portée de main, et de l’eau dans la vieille source, dessous.' },
  of: (actions) => actions.reduce<number | null>((last, a) => (a.do === 'roll' ? a.row : last), null),
}
