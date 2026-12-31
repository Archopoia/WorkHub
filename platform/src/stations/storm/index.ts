import { notBuilt } from '../common'
import type { Station } from '../contract'
import { programme } from './dealing'
import { echo } from './echo'
import { levelOf, observables } from './observables'
import { policy } from './policy'
import { rules, type Action, type Form, type State } from './rules'

export const storm: Station<Form, State, Action> = {
  id: 'storm',
  edition: 1,
  name: { en: 'The Ten Hats', fr: 'Les Dix Chapeaux' },
  pitch: { en: 'Keep the hats of a camp on while the red wind goes over it.', fr: 'Garder les chapeaux d’un campement en place pendant que le vent rouge passe.' },
  notice: {
    en: 'Here I note which hat you go to next, and what it would have cost to leave each of the others. Not how fast you walk or how long you think. First nothing moves unless you pull; later a gust comes every five seconds. If you do not want to be hurried, tell me, and the wind goes round the camp. No House is told that you asked.',
    fr: 'Ici, je note vers quel chapeau vous allez ensuite, et ce qu’il aurait coûté de laisser chacun des autres. Pas votre allure, ni le temps que vous prenez pour réfléchir. Au début, rien ne bouge tant que vous ne tirez pas ; ensuite, une rafale passe toutes les cinq secondes. Si vous ne voulez pas qu’on vous presse, dites-le-moi : le vent contournera le campement. Aucune Maison ne saura que vous l’avez demandé.',
  },
  shows: {
    en: 'How somebody decides what comes first when several things go wrong at once and there is not time for all of them: first while nothing moves until they do, then with a gust every five seconds.',
    fr: 'Comment une personne décide de ce qui passe en premier quand plusieurs choses vont de travers en même temps et qu’elle ne peut pas s’occuper de toutes : d’abord quand rien ne bouge sans elle, puis avec une rafale toutes les cinq secondes.',
  },
  silent: {
    en: 'Nothing about speed, quick fingers or courage, nor about how somebody bears a hard year. The still air always comes first, so a difference between the two counts says nothing either.',
    fr: 'Rien sur la vitesse, l’adresse ou le courage, ni sur la façon dont une personne traverse une année difficile. L’air calme vient toujours en premier : un écart entre les deux comptes ne dit donc rien non plus.',
  },
  claims: { prioritising: 1, pressure: 0.5, learning: 0.5 },
  onlyIf: { en: 'Does the job really bring several urgent things at once?', fr: 'Ce poste amène-t-il vraiment plusieurs urgences à la fois ?' },
  memory: 'hand',
  families: [
    { en: 'Raised hats', fr: 'Chapeaux levés' },
    { en: 'Climbing hats', fr: 'Chapeaux grimpeurs' },
  ],
  rule: [
    {
      en: 'Under every hat stands a pile of baskets. A hat whose rope has slipped off its peg stands up on its reed, and at every jolt each basket under it loses a bowl. Pull the rope out to its peg: every pull brings the hat down by one joint of the reed, and only when it sits are its baskets safe. What is pulled stays pulled, so you can let go of a rope and take it up again later. At first a jolt comes with every pull, and never otherwise. Later the wind brings one every five seconds, whether anybody pulls or not. New hats come up all the time. Keep as much in the baskets as you can.',
      fr: 'Sous chaque chapeau, il y a une pile de paniers. Quand sa corde a sauté du piquet, le chapeau se dresse sur son roseau, et à chaque secousse chaque panier découvert perd un bol. Tirez la corde jusqu’à son piquet : à chaque cran, le chapeau descend d’un nœud, et ses paniers ne sont à l’abri que lorsqu’il est posé. Ce qui est tiré reste tiré : vous pouvez lâcher une corde et la reprendre plus tard. Au début, chaque cran donne une secousse, et rien d’autre n’en donne. Ensuite, c’est le vent qui en donne une toutes les cinq secondes, que l’on tire ou non. De nouveaux chapeaux se lèvent sans cesse. Gardez dans les paniers tout ce que vous pouvez.',
    },
    {
      en: 'From every hat hangs a bunch of baskets. A hat whose rope has slipped off its peg climbs its reed, one joint at every jolt, and past the last joint it flies away with all its baskets. While you hold its rope it does not climb. Pull the rope out to its peg: every pull brings the hat down by one joint, and at the third it stays where it is. What is pulled stays pulled, so you can let go of a rope and take it up again later. At first a jolt comes with every pull, and never otherwise. Later the wind brings one every five seconds, whether anybody pulls or not. New hats come up all the time. Keep as many baskets as you can.',
      fr: 'À chaque chapeau pend une grappe de paniers. Quand sa corde a sauté du piquet, le chapeau monte le long de son roseau, d’un nœud à chaque secousse ; passé le dernier nœud, il s’envole avec tous ses paniers. Tant que vous tenez sa corde, il ne monte pas. Tirez-la jusqu’à son piquet : à chaque cran, le chapeau descend d’un nœud, et au troisième il ne bouge plus. Ce qui est tiré reste tiré : vous pouvez lâcher une corde et la reprendre plus tard. Au début, chaque cran donne une secousse, et rien d’autre n’en donne. Ensuite, c’est le vent qui en donne une toutes les cinq secondes, que l’on tire ou non. De nouveaux chapeaux se lèvent sans cesse. Gardez autant de paniers que vous pouvez.',
    },
  ],
  echo,
  minutes: [13, 13, 13],
  observables,
  yields: (band) => programme({ band, family: 0, free: false }).map(({ kind, wind }) => ({ observable: wind ? 'storm.wind' : 'storm.before', level: levelOf(false, kind), of: 4 })),
  rules,
  policy,
  stage: notBuilt,
  plain: () => import('./Plain').then((m) => m.Plain),
  pilot: notBuilt,
}
