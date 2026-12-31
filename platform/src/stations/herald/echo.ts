import type { Echo } from '../contract'
import type { Action } from './road'

/** Where on a ledge somebody laid down the very first thing: near the stairs, halfway, or near the oven. */
export const echo: Echo<Action> = {
  line: { en: 'On the three ledges, the first thing you put down lay {x}. That is where I began my drawing.', fr: 'Sur les trois corniches, la première chose que vous avez posée était {x}. C’est par là que j’ai commencé mon dessin.' },
  values: [{ en: 'close to the stairs', fr: 'près de l’escalier' }, { en: 'halfway along', fr: 'à mi-chemin' }, { en: 'close to the oven', fr: 'près du four' }],
  plain: { en: 'On the three ledges, everybody had something to tell. I began my drawing at the left and went on from there.', fr: 'Sur les trois corniches, tout le monde avait quelque chose à raconter. J’ai commencé mon dessin par la gauche, et j’ai continué.' },
  seen: { en: 'Three ledges one above the other, with washing lines between them, and water running past fifteen green bays in a zigzag.', fr: 'Trois corniches les unes au-dessus des autres, des cordes à linge entre elles, et de l’eau qui passe en zigzag devant quinze niches vertes.' },
  of: (actions) => {
    const first = actions.find((a) => a.do === 'leave')
    if (!first) return null
    return first.place < 2 ? 0 : first.place > 2 ? 2 : 1
  },
}
