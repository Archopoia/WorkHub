import type { Echo } from '../contract'
import type { Action } from './rules'
import { PLACES } from './valley'

/** Farther from the middle than this is one side or the other. */
const ASIDE = 8

/** Where Noon lay down on the last evening. */
export const echo: Echo<Action> = {
  line: {
    en: 'In the valley you slept one night out of doors, {x}, with your back against Noon. I drew the two of you, and the stars.',
    fr: 'Dans la vallée, vous avez dormi une nuit dehors, {x}, le dos contre Midi. Je vous ai dessinés tous les deux, avec les étoiles.',
  },
  values: [
    { en: 'on the left-hand side', fr: 'du côté gauche' },
    { en: 'right in the middle', fr: 'en plein milieu' },
    { en: 'on the right-hand side', fr: 'du côté droit' },
  ],
  plain: {
    en: 'In the valley a whole lake waited behind a gate, and nobody had a hand free. I drew the gate, and then the hands, one after the other.',
    fr: 'Dans la vallée, tout un lac attendait derrière une vanne, et personne n’avait une main libre. J’ai dessiné la vanne, puis les mains.',
  },
  seen: {
    en: 'A wide valley with water in every channel, green along the kerbs, and a jar like a hat on every heap of stones.',
    fr: 'Une large vallée, de l’eau dans chaque canal, du vert le long des bords, et une jarre en guise de chapeau sur chaque tas de pierres.',
  },
  of: (actions) => {
    const last = actions.findLast((a) => a.do === 'step')
    const x = last?.do === 'step' ? PLACES[last.to]?.[0] : undefined
    if (x === undefined) return null
    return x < -ASIDE ? 0 : x > ASIDE ? 2 : 1
  },
}
