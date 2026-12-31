import type { Echo } from '../contract'
import type { Action } from './rules'

/** The first gate anybody opened, when it can be told which one that was. */
export const echo: Echo<Action> = {
  line: { en: 'In the cistern the first gate you opened was {x}. I drew that one first, so the order is right.', fr: 'Dans la citerne, la première vanne que vous avez ouverte, c’était {x}. Je l’ai dessinée en premier, pour respecter l’ordre.' },
  values: [{ en: 'the left one', fr: 'celle de gauche' }, { en: 'the middle one', fr: 'celle du milieu' }, { en: 'the right one', fr: 'celle de droite' }],
  plain: { en: 'In the cistern you stood between three gates for a while. I drew all three of them, so that none is missing.', fr: 'Dans la citerne, il y a trois vannes, et vous au milieu. Je les ai dessinées toutes les trois, pour n’en oublier aucune.' },
  seen: { en: 'A garden that climbs a slope, terrace above terrace, with water standing on the steps of every pool.', fr: 'Un jardin qui grimpe sur une pente, terrasse après terrasse, avec de l’eau sur les marches de chaque bassin.' },
  of: (actions) => {
    // A stroke with every gate shut opens nothing yet, and with two open at once nobody can say which was first.
    const first = actions.map((a) => (a.do === 'stroke' ? a.gates.flatMap((notches, i) => (notches > 0 ? [i] : [])) : [])).find((open) => open.length > 0)
    return first?.length === 1 ? (first[0] ?? null) : null
  },
}
