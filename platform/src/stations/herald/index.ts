import { notBuilt } from '../common'
import type { Station } from '../contract'
import { programme } from './dealing'
import { echo } from './echo'
import { DOUBT_RUNG, FAMILY_RUNG, observables } from './observables'
import { policy } from './policy'
import type { Action, Form, State } from './road'
import { rules } from './rules'

export const herald: Station<Form, State, Action> = {
  id: 'herald',
  edition: 1,
  name: { en: 'The Three Ledges', fr: 'Les Trois Corniches' },
  pitch: { en: 'Get a road ready for three families who come after you.', fr: 'Préparer une route pour trois familles qui passeront après vous.' },
  notice: {
    en: 'Here I note what you leave on the road for people who come after you, what you leave out, at which spot you lay it down, and whom you ask before you believe a story. Not how long you take. The people here are simulated, and most of them tell what happened to somebody else.',
    fr: 'Ici, je note ce que vous laissez sur la route pour des gens qui passeront après vous, ce que vous n’y mettez pas, à quel endroit vous le posez, et à qui vous demandez avant de croire une histoire. Pas le temps que vous prenez. Les personnes d’ici sont simulées, et la plupart racontent ce qui est arrivé à quelqu’un d’autre.',
  },
  shows: {
    en: 'Whether somebody leaves for the next person what that person will need, and nothing that is only in the way. And whether they ask whoever was there, when others merely tell it.',
    fr: 'Si une personne laisse à la suivante ce dont celle-ci aura besoin, et rien qui ne ferait que gêner. Et si elle interroge qui y était, quand d’autres ne font que raconter.',
  },
  silent: {
    en: 'Nothing about how somebody speaks, writes or presents, and nothing about memory, speed or kindness.',
    fr: 'Rien sur la façon dont une personne parle, écrit ou présente, ni sur sa mémoire, sa rapidité ou sa gentillesse.',
  },
  claims: { briefing: 1, sharing: 0.5, precision: 0.5, learning: 0.5 },
  onlyIf: null,
  memory: 'mind',
  families: [
    { en: 'What they bring', fr: 'Ce qu’elles apportent' },
    { en: 'What they lack', fr: 'Ce qui leur manque' },
  ],
  rule: [
    {
      en: 'Three families will come along three ledges, each with a soufflé that sinks whenever somebody has to stop. In each bay of a ledge, one of three things that look alike stops people: a loose slab stops a cart, thorns a long train, a donkey a straw hat, a low awning a tall stack of dishes, moths a burning lamp. One thing leans there that helps. Lay it at the right one of the three where this family needs it. Where they do not need it, it stops them too. The people on the benches tell where it happened, but most of them only heard about it. Whoever was there still has on them what was caught; take them along, and beside the place it happens again. Touch the family at the end of the ledge, and they get up and stand there as they will go. Everything can be taken up again until you haul the rope.',
      fr: 'Trois familles passeront par trois corniches, chacune avec un soufflé qui retombe dès que quelqu’un doit s’arrêter. Dans chaque niche, une chose sur trois, toutes pareilles, arrête les gens : une dalle qui bascule arrête une charrette, des épines une longue traîne, un âne un chapeau de paille, une toile trop basse une haute pile de plats, des papillons de nuit une lampe allumée. Il y a là aussi une chose qui aide. Posez-la au bon endroit parmi les trois, si cette famille en a besoin. Si elle n’en a pas besoin, la chose l’arrête aussi. Les gens assis sur les bancs racontent où c’est arrivé, mais la plupart l’ont seulement entendu dire. Qui y était porte encore ce qui a été pris ; emmenez cette personne, et devant l’endroit, cela recommence. Touchez la famille au bout de la corniche : elle se lève et se tient prête, comme elle partira. Tout peut être repris jusqu’au moment où vous tirez la corde.',
    },
    {
      en: 'Three families will come along three ledges, each with a soufflé that sinks whenever somebody has to stop. In each bay of a ledge, one of three things that look alike would stop them, for they have everything with them that can be caught: a cart, a long train, a straw hat, a tall stack of dishes, a burning lamp. One thing leans there that helps. Some of these things they carry themselves, on strings on their cart, and use them in passing. Lay down what they have not got, at the right one of the three. What they have, they do not need twice, and it stops them. The people on the benches tell where it happened, but most of them only heard about it. Whoever was there lost something, which lies on the bench in that bay; take them along, and beside the place it happens again. Touch the family at the end of the ledge, and they get up and stand there as they will go. Everything can be taken up again until you haul the rope.',
      fr: 'Trois familles passeront par trois corniches, chacune avec un soufflé qui retombe dès que quelqu’un doit s’arrêter. Dans chaque niche, une chose sur trois, toutes pareilles, les arrêterait, car elles ont avec elles tout ce qui peut être pris : une charrette, une longue traîne, un chapeau de paille, une haute pile de plats, une lampe allumée. Il y a là aussi une chose qui aide. Certaines de ces choses, elles les ont déjà, attachées à leur charrette, et s’en servent en passant. Posez ce qu’elles n’ont pas, au bon endroit parmi les trois. Ce qu’elles ont, il ne le faut pas deux fois : cela les arrête. Les gens assis sur les bancs racontent où c’est arrivé, mais la plupart l’ont seulement entendu dire. Qui y était a perdu quelque chose, qui se trouve sur le banc de cette niche ; emmenez cette personne, et devant l’endroit, cela recommence. Touchez la famille au bout de la corniche : elle se lève et se tient prête, comme elle partira. Tout peut être repris jusqu’au moment où vous tirez la corde.',
    },
  ],
  echo,
  minutes: [12, 12, 12],
  hour: 'dusk',
  observables,
  yields: (band) =>
    programme({ band, free: false }).flatMap(({ family, doubts }, k) => [
      { observable: 'herald.matters', level: FAMILY_RUNG[family], of: 5 },
      ...doubts.map((doubt) => ({ observable: 'herald.source', level: DOUBT_RUNG[doubt], of: 1 })),
      { observable: 'herald.exact', level: 1, of: k === 0 ? 3 : 2 },
    ]),
  rules,
  policy,
  stage: notBuilt,
  plain: () => import('./Plain').then((m) => m.Plain),
  pilot: notBuilt,
}
