import type { Echo } from '../contract'
import type { Action } from './pull'
import { WORKS } from './story'

/** The work the first person was led to. */
export const echo: Echo<Action> = {
  line: { en: 'At the mast, the first person you took by the arm went to {x}. My drawing shows the two of you from behind.', fr: 'Au mât, la première personne que vous avez prise par le bras est allée {x}. Mon dessin montre vos deux dos.' },
  values: WORKS.map((work) => ({ en: work.name.en, fr: work.to.fr })),
  plain: { en: 'At the mast, there is a queue that sits in the only shade far and wide. I drew every one of them, asleep.', fr: 'Au mât, il y a une file d’attente assise dans la seule ombre des environs. Je l’ai dessinée au complet, endormie.' },
  seen: { en: 'A mast with a wheel, upright in white salt. Pots and pans hang on its ropes, and people lie in its round shade.', fr: 'Un mât avec sa roue, debout dans le sel blanc. Des casseroles pendent à ses cordes, et des gens dorment dans son ombre ronde.' },
  of: (actions) => actions.find((a) => a.do === 'lead')?.work ?? null,
}
