import { notBuilt } from '../common'
import type { Band, Station } from '../contract'
import { echo } from './echo'
import { observables } from './observables'
import { policy } from './policy'
import { rules, type Action, type Form, type State } from './rules'

/** Chances to go back in a usual visit, by level. Somebody quick has a few more, and the clock stays the same. */
const OFTEN: Record<Band, readonly number[]> = { 1: [5, 4, 1], 2: [4, 6, 1], 3: [4, 6, 2] }

export const spans: Station<Form, State, Action> = {
  id: 'spans',
  edition: 1,
  name: { en: 'The High Spans', fr: 'Les Hautes Travées' },
  pitch: { en: 'Lay gutters over old piles to a spring, or water the willows by the pot.', fr: 'Poser des rigoles sur de vieux pieux jusqu’à une source, ou arroser les saules pot par pot.' },
  notice: {
    en: 'Here I note what you turn to after a fall, or after a span that stayed open: the piles or the willows. Also noted: at which end of a crack you begin, the wide one or the narrow one. Not how long you take, how far you get or how many willows you water. These spans are hard on purpose, and they get finished either way.',
    fr: 'Ici, je note vers quoi vous vous tournez après une chute, ou après une travée restée ouverte : les pieux ou les saules. Noté aussi : par quel bout d’une fissure vous commencez, le large ou l’étroit. Pas le temps que vous prenez, ni jusqu’où vous allez, ni combien de saules vous arrosez. Ces travées sont difficiles exprès, et elles seront achevées de toute façon.',
  },
  shows: {
    en: 'Whether somebody goes back to work that has just given way under them, when something just as useful lies just as near. And which of two ways over they take, the longer or the shorter, when nothing depends on it.',
    fr: 'Si une personne retourne à un ouvrage qui vient de céder sous ses pieds, quand un autre travail, aussi utile, est tout aussi près. Et lequel de deux passages elle choisit, le plus long ou le plus court, quand rien n’en dépend.',
  },
  silent: {
    en: 'Nothing about ability, courage or a steady hand. How far somebody gets says nothing either: which pile bears is luck, and the spans are hard on purpose. Nor does it tell how long somebody would keep at something for a year.',
    fr: 'Rien sur les capacités, le courage ou la sûreté du geste. Jusqu’où la personne arrive ne dit rien non plus : le pieu qui tient, c’est de la chance, et les travées sont difficiles exprès. Rien non plus sur ce qu’elle poursuivrait pendant un an.',
  },
  claims: { persistence: 1, challenge: 0.5 },
  onlyIf: null,
  memory: 'hand',
  families: [
    { en: 'Old piles', fr: 'Vieux pieux' },
    { en: 'Leaning piles', fr: 'Pieux penchés' },
  ],
  rule: [
    {
      en: 'Rows of old piles lead from the rim to a spring. Lay gutters from pile to pile and walk out over them; once the last one lies in the trough at the rock, water runs to the whole grove. Some piles bear, others break, and nobody can tell which. Whoever comes down lands softly in the cloud and walks up a stair, halfway between the gutters and the pots. The pots are the other way to help: with three of them a willow stands. The cloud climbs the stair step by step, at the same pace for everybody. When the last step is gone it comes over the rim, and the night crew finishes what is missing. Behind each grove the path is split. At one end the gap is wide and has two rows of piles, at the other it is narrow and has one, and gutters lie ready at both.',
      fr: 'Des rangées de vieux pieux mènent du bord à une source. Posez des rigoles de pieu en pieu et avancez dessus ; quand la dernière repose dans l’auge du rocher, l’eau coule vers tout le bosquet. Certains pieux tiennent, d’autres cassent, et personne ne peut dire lesquels. Quand on tombe, on atterrit en douceur dans le nuage et on remonte par un escalier, à mi-chemin entre les rigoles et les pots. Les pots sont l’autre façon d’aider : avec trois pots, un saule est debout. Le nuage monte l’escalier marche après marche, au même rythme pour tout le monde. Quand la dernière a disparu, il passe par-dessus le bord, et l’équipe de nuit achève ce qui manque. Derrière chaque bosquet, le chemin est fendu. À un bout, l’écart est large, avec deux rangées de pieux ; à l’autre, il est étroit, avec une seule, et des rigoles attendent aux deux.',
    },
    {
      en: 'Big old piles lead from the rim to a spring, one behind the other. Lay gutters from pile to pile and walk out over them; once the last one lies in the trough at the rock, water runs to the whole grove. Some piles stand, others lean over under you, and nobody can tell which. A rope from the side a pile leans away from draws it up again, and some take two; on the other side a rope hangs slack. Whoever comes down lands softly in the cloud and walks up a stair, halfway between the span and the pots. The pots are the other way to help: with three of them a willow stands. The cloud climbs the stair step by step, at the same pace for everybody. When the last step is gone it comes over the rim, and the night crew finishes what is missing. Behind each grove the path is split. At one end the gap is wide and has two piles, at the other it is narrow and has one, and gutters lie ready at both.',
      fr: 'De gros pieux mènent du bord à une source, l’un derrière l’autre. Posez des rigoles de pieu en pieu et avancez dessus ; quand la dernière repose dans l’auge du rocher, l’eau coule vers tout le bosquet. Certains pieux restent droits, d’autres penchent sous vos pieds, et personne ne peut dire lesquels. Une corde tendue du côté opposé redresse le pieu, et parfois il en faut deux ; de l’autre côté, une corde pend sans tirer. Quand on tombe, on atterrit en douceur dans le nuage et on remonte par un escalier, à mi-chemin entre la travée et les pots. Les pots sont l’autre façon d’aider : avec trois pots, un saule est debout. Le nuage monte l’escalier marche après marche, au même rythme pour tout le monde. Quand la dernière a disparu, il passe par-dessus le bord, et l’équipe de nuit achève ce qui manque. Derrière chaque bosquet, le chemin est fendu. À un bout, l’écart est large, avec deux pieux ; à l’autre, il est étroit, avec un seul, et des rigoles attendent aux deux.',
    },
  ],
  echo,
  minutes: [12, 13, 13],
  hour: 'dusk',
  observables,
  yields: (band) => [
    ...OFTEN[band].map((of, i) => ({ observable: 'spans.back', level: i + 1, of })),
    { observable: 'spans.harder', level: 1, of: 1 },
    { observable: 'spans.harder', level: 2, of: 2 },
  ],
  rules,
  policy,
  stage: notBuilt,
  plain: () => import('./Plain').then((m) => m.Plain),
  pilot: notBuilt,
}
