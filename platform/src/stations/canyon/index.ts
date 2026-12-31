import { notBuilt } from '../common'
import type { Station } from '../contract'
import type { Form } from './dealing'
import { echo } from './echo'
import { observables } from './observables'
import { policy } from './policy'
import { rules } from './rules'
import type { Action, State } from './run'

export const canyon: Station<Form, State, Action> = {
  id: 'canyon',
  edition: 1,
  name: { en: 'The Canyon', fr: 'Le Canyon' },
  pitch: { en: 'Run after a kite through a canyon nobody has a map of, with a river at your heels.', fr: 'Courir après un cerf-volant dans un canyon dont personne n’a la carte, une rivière sur les talons.' },
  notice: {
    en: 'Nothing here is looked at for a job, and no House learns that you came. If you have agreed to help research, the slits you run through are kept, without your name. If not, Plume puts its head under its wing, and nothing stays but what can be seen here: the river where you ran, and your print in the clay.',
    fr: 'Ici, rien n’est observé pour un emploi, et aucune Maison n’apprend votre venue. Si vous avez accepté d’aider la recherche, les passages que vous prenez sont gardés, sans votre nom. Sinon, Plume met la tête sous l’aile, et il ne reste que ce qui se voit ici : la rivière là où vous avez couru, et votre empreinte dans l’argile.',
  },
  shows: { en: 'Nothing. This place is there to play in.', fr: 'Rien. Ce lieu est là pour jouer.' },
  silent: { en: 'Whether somebody has been here, and how they found their way.', fr: 'Si quelqu’un est passé par ici, et comment cette personne a trouvé son chemin.' },
  // A place for free play only: whoever looks for an application never finds it.
  claims: {},
  onlyIf: null,
  memory: 'mind',
  families: [
    { en: 'On the ground', fr: 'Au fond' },
    { en: 'Above and below', fr: 'Dessus, dessous' },
  ],
  rule: [
    {
      en: 'A kite full of washing sits on a pole somewhere in the rock. Climb up to it, take the lowest piece and step back twice: it comes off, and the kite flies to another pole. From up there you see the whole canyon, from below only walls. You can climb up again and look as often as you like. It goes on until the last piece.',
      fr: 'Un cerf-volant chargé de linge est posé sur un mât, quelque part dans la roche. Montez jusqu’à lui, prenez la pièce la plus basse et reculez de deux pas : elle se détache, et le cerf-volant s’envole vers un autre mât. De là-haut, on voit tout le canyon ; d’en bas, seulement des parois. Vous pouvez remonter regarder aussi souvent que vous voulez. Cela continue jusqu’à la dernière pièce.',
    },
    {
      en: 'A kite full of washing sits on a pole somewhere in the rock. Climb up to it, take the lowest piece and step back twice: it comes off, and the kite flies to another pole. From up there you see the whole canyon, from below only walls. You can climb up again and look as often as you like. It goes on until the last piece. Some halls lie one storey higher. A stair goes both ways, a ledge only down.',
      fr: 'Un cerf-volant chargé de linge est posé sur un mât, quelque part dans la roche. Montez jusqu’à lui, prenez la pièce la plus basse et reculez de deux pas : elle se détache, et le cerf-volant s’envole vers un autre mât. De là-haut, on voit tout le canyon ; d’en bas, seulement des parois. Vous pouvez remonter regarder aussi souvent que vous voulez. Cela continue jusqu’à la dernière pièce. Certaines salles sont un étage plus haut. Un escalier se prend dans les deux sens, un ressaut seulement vers le bas.',
    },
  ],
  echo,
  minutes: [8, 9, 10],
  observables,
  yields: () => [],
  rules,
  policy,
  stage: notBuilt,
  plain: () => import('./Plain').then((m) => m.Plain),
  pilot: notBuilt,
}
