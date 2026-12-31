import type { Text } from '@/i18n/text'
import type { Law } from './crews'

/**
 * What is sung, said and called at the mast. In the world none of it has to be read: everything the task
 * needs is shown by hand. The page without a world tells it in words.
 */

/** A way of bringing in rope, along the arc from one end to the other. */
export interface Work {
  id: 'rope' | 'winch' | 'cart' | 'crane'
  name: Text
  /** For the head of a table. */
  short: Text
  at: Text
  to: Text
  /** What becomes of whoever stands there when {n}, as in "two knots run out". */
  runs: Text
}

export const WORKS: readonly Work[] = [
  {
    id: 'rope',
    name: { en: 'the long rope', fr: 'la longue corde' },
    short: { en: 'Rope', fr: 'Corde' },
    at: { en: 'at the long rope', fr: 'à la longue corde' },
    to: { en: 'to the long rope', fr: 'à la longue corde' },
    runs: { en: 'At the long rope {n}, and {who} slides along on both heels.', fr: 'À la longue corde, {n}, et {who} glisse sur les talons.' },
  },
  {
    id: 'winch',
    name: { en: 'the winch', fr: 'le treuil' },
    short: { en: 'Winch', fr: 'Treuil' },
    at: { en: 'at the winch', fr: 'au treuil' },
    to: { en: 'to the winch', fr: 'au treuil' },
    runs: { en: 'At the winch {n}, and {who} spins round like a top.', fr: 'Au treuil, {n}, et {who} tourne comme une toupie.' },
  },
  {
    id: 'cart',
    name: { en: 'the cart', fr: 'le chariot' },
    short: { en: 'Cart', fr: 'Chariot' },
    at: { en: 'at the cart', fr: 'au chariot' },
    to: { en: 'to the cart', fr: 'au chariot' },
    runs: { en: 'At the cart {n}, and {who} walks backwards in front of it.', fr: 'Au chariot, {n}, et {who} repart à reculons.' },
  },
  {
    id: 'crane',
    name: { en: 'the crane', fr: 'la grue' },
    short: { en: 'Crane', fr: 'Grue' },
    at: { en: 'at the crane', fr: 'à la grue' },
    to: { en: 'to the crane', fr: 'à la grue' },
    runs: { en: 'At the crane {n}, and {who} goes up into the air.', fr: 'À la grue, {n}, et {who} s’élève dans les airs.' },
  },
]

/** Somebody who sells one thing and is called after it. */
export interface Pedlar {
  id: string
  name: Text
  /** What they tie to the last knot they have brought in. */
  ware: Text
}

const pedlar = (en: string, fr: string, feminine: boolean): Pedlar => ({ id: en.toLowerCase(), name: { en, fr }, ware: { en: `a ${en.toLowerCase()}`, fr: `${feminine ? 'une' : 'un'} ${fr.toLowerCase()}` } })

/** Those who wait at the mast. Which of them is which person of the form is dealt by the tale. */
export const PEDLARS: readonly Pedlar[] = [
  pedlar('Teapot', 'Théière', true),
  pedlar('Pan', 'Casserole', true),
  pedlar('Mop', 'Serpillière', true),
  pedlar('Stool', 'Tabouret', false),
  pedlar('Clog', 'Sabot', false),
  pedlar('Blanket', 'Couverture', true),
  pedlar('Birdcage', 'Volière', true),
]

/** Those who practise at the small pole, always the same three. */
export const PRACTISING: readonly [Pedlar, Pedlar, Pedlar] = [pedlar('Ladle', 'Louche', true), pedlar('Colander', 'Faisselle', true), pedlar('Tray', 'Plateau', false)]

/** She joins what does not want to be joined. */
export const HINGE: Text = { en: 'Hinge', fr: 'Charnière' }

/** Hinge's words, and what is called across the salt. */
export const SAY = {
  hail: {
    all: { en: 'There you are. It is long, it is heavy, and it is lying down.', fr: 'Vous voilà. C’est long, c’est lourd, et c’est couché.' },
    least: { en: 'There you are. It is round, it is heavy, and it is down there.', fr: 'Vous voilà. C’est rond, c’est lourd, et c’est tout en bas.' },
  },
  small: { en: 'We practise on the small one.', fr: 'On s’exerce sur le petit.' },
  always: { en: 'We have always done it like this. It has never worked.', fr: 'On a toujours fait comme ça. Ça n’a jamais marché.' },
  hands: { en: 'I can sing, or I can run. You have your hands free.', fr: 'Je peux chanter, ou je peux courir. Vous, vous avez les mains libres.' },
  /** After the third go that fell short. */
  letMe: { en: 'Tray, you sing for once. I will run.', fr: 'Plateau, pour une fois, c’est toi qui chantes. Moi, je cours.' },
  up: { en: 'Look at that, shade. Now the same again, only bigger.', fr: 'Regardez-moi ça, de l’ombre. Maintenant, pareil, en plus grand.' },
  /** For whoever has raised the small pole on an earlier visit. */
  again: {
    all: { en: 'It is lying down again. The wheel wanted grease. You know how it goes.', fr: 'Il est de nouveau couché. La roue voulait de la graisse. Vous savez comment ça marche.' },
    least: { en: 'It has slid down again. The ring wanted grease, and got too much of it. You know how it goes.', fr: 'Elle a encore glissé. L’anneau voulait de la graisse, et il en a eu trop. Vous savez comment ça marche.' },
  },
  /** Colander, about the small awning. */
  myself: { en: 'I put that one up myself.', fr: 'Celui-là, je l’ai monté tout seul.' },
  stands: {
    all: { en: 'It is up. Nobody move. You, yes, you may. It is the mast that may not.', fr: 'Il est debout. Plus personne ne bouge. Vous, si, vous pouvez. C’est le mât qui ne doit pas.' },
    least: { en: 'It is up. Nobody move. You, yes, you may. It is the wheel that may not.', fr: 'Elle est en haut. Plus personne ne bouge. Vous, si, vous pouvez. C’est la roue qui ne doit pas.' },
  },
} satisfies Record<string, Text | Record<Law, Text>>

/** How things stand before anybody has touched anything. */
export const LIES: Record<Law, Text> = {
  all: {
    en: 'A mast lies on its back in white salt, its wheel folded up like a wet umbrella. Upright, the wheel would drive the pump, and the pump would lift the water up a stair of seven basins. The only shade far and wide is the one the mast throws, half a metre wide, and everybody who waits sits in it, single file.',
    fr: 'Un mât est couché dans le sel blanc, sa roue repliée comme un parapluie mouillé. Debout, la roue ferait marcher la pompe, et la pompe ferait monter l’eau par un escalier de sept bassins. La seule ombre des environs est celle du mât, large d’un demi-mètre, et tous ceux qui attendent y sont assis en file.',
  },
  least: {
    en: 'A mast stands in white salt, and its wheel has slipped down to its foot on a ring, like a stocking. At the top the wheel would drive the pump, and the pump would lift the water up a stair of seven basins. The only shade far and wide is the one the mast throws, half a metre wide, and everybody who waits sits in it, single file.',
    fr: 'Un mât est debout dans le sel blanc, et sa roue a glissé avec son anneau jusqu’au pied, comme une chaussette. Tout en haut, la roue ferait marcher la pompe, et la pompe ferait monter l’eau par un escalier de sept bassins. La seule ombre des environs est celle du mât, large d’un demi-mètre, et tous ceux qui attendent y sont assis en file.',
  },
}

/** Between two pulls the queue makes up for what is missing, for everybody and without a word about it. */
export const PUSHED: Record<Law, Text> = {
  all: {
    en: 'The mast stops {left} short of its next prop, and nobody can let go of a mast in the air. So the queue gets up, puts its shoulders to it and pushes until it lies there. The animals stay, and have the shade to themselves.',
    fr: 'Le mât s’arrête à {left} de son prochain étai, et personne ne peut lâcher un mât en l’air. Alors la file se lève, y met les épaules et pousse jusqu’à ce qu’il y repose. Les animaux restent, et ont l’ombre pour eux.',
  },
  least: {
    en: 'The ring stops {left} short of its next peg, and nobody can let go of a wheel in the air. So the queue gets up and hoists it there on a spare line. The animals stay, and have the shade to themselves.',
    fr: 'L’anneau s’arrête à {left} de sa prochaine cheville, et personne ne peut lâcher une roue en l’air. Alors la file se lève et la hisse jusque-là avec une corde de réserve. Les animaux restent, et ont l’ombre pour eux.',
  },
}

/** Somebody sits down, somebody gets up: one for each of the three times. */
export const SWAPPED: readonly Text[] = [
  {
    en: '{old} has had enough, ties {ware} to a stay, “where more people will see it”, and sits down at the end of the queue. {fresh}, first in the queue, gets up and yawns.',
    fr: '{old} en a assez, accroche {ware} à un hauban, « là où ça se voit de plus loin », et va s’asseoir au bout de la file. {fresh}, en tête de la file, se lève et bâille.',
  },
  {
    en: '{old} ties {ware} to a stay, sits down in the shade, only for a moment, and is asleep. {fresh} gets up instead.',
    fr: '{old} accroche {ware} à un hauban, s’assied à l’ombre, juste un instant, et dort déjà. {fresh} se lève à sa place.',
  },
  {
    en: '{old} ties {ware} to a stay and joins the queue. {fresh} has run out of reasons to stay seated.',
    fr: '{old} accroche {ware} à un hauban et rejoint la file. {fresh} n’a plus de raison de rester par terre.',
  },
]

/** Then everybody goes back to where they like to be. */
export const HOME: Text = {
  en: 'There is a fig for everybody. Then they all run back to the work they like best, and {fresh} takes the one that is left and hauls once. What has been seen still hangs on the ropes.',
  fr: 'Il y a une figue pour chacun. Puis ils courent tous au poste qui leur plaît le plus, et {fresh} prend celui qui reste et tire une fois. Ce qu’on a vu pend toujours aux cordes.',
}

/** The one composed picture. */
export const MENDED: Record<Law, Text> = {
  all: {
    en: 'The queue pushes one last time, the mast drops into its seat, and everybody lets go. For a moment nobody moves and there is no wind. Then a pan turns on its string and touches a teapot. The wheel opens, the pump coughs twice, and the water climbs the stairs. A round shade falls on the salt, and the whole queue walks over in no order at all and lies down in it, the animals too, feet towards the water.',
    fr: 'La file pousse une dernière fois, le mât tombe dans son logement, et tout le monde lâche. Un instant, personne ne bouge et il n’y a pas de vent. Puis une casserole tourne sur sa ficelle et touche une théière. La roue s’ouvre, la pompe tousse deux fois, et l’eau monte les marches. Une ombre ronde tombe sur le sel, et toute la file s’y rend, sans aucun ordre, et s’y couche, les animaux aussi, les pieds vers l’eau.',
  },
  least: {
    en: 'The queue hoists one last time, the ring clicks in at the top, and everybody lets go. For a moment nobody moves and there is no wind. Then a pan turns on its string and touches a teapot. The wheel opens, the pump coughs twice, and the water climbs the stairs. A round shade falls on the salt, and the whole queue walks over in no order at all and lies down in it, the animals too, feet towards the water.',
    fr: 'La file hisse une dernière fois, l’anneau s’enclenche tout en haut, et tout le monde lâche. Un instant, personne ne bouge et il n’y a pas de vent. Puis une casserole tourne sur sa ficelle et touche une théière. La roue s’ouvre, la pompe tousse deux fois, et l’eau monte les marches. Une ombre ronde tombe sur le sel, et toute la file s’y rend, sans aucun ordre, et s’y couche, les animaux aussi, les pieds vers l’eau.',
  },
}

/** What Hinge shows at the small pole before she steps aside, told for whoever reads. */
export const SHOWN: Record<Law, readonly Text[]> = {
  all: [
    {
      en: 'Hinge takes Ladle by the arm and leads her to the winch, because Ladle is fond of the winch. Three knots come in there. Colander, who had the winch before, now has the long rope, and there nothing comes in. He pats the post and hangs a colander on it.',
      fr: 'Charnière prend Louche par le bras et la mène au treuil, parce que Louche aime le treuil. Il en vient trois nœuds. Faisselle, qui avait le treuil, a maintenant la longue corde, et là, rien ne vient. Il tapote le poteau et y accroche une faisselle.',
    },
    {
      en: 'She sings. Two knots run out at the cart, and Tray, who is busy with it, says nothing. Colander waves beside a rope that is tight. Hinge jumps down, runs past him, and holds the rope that hangs. The crew hauls: nothing at the long rope, three at the winch, two at the cart. The pole goes up by five.',
      fr: 'Elle chante. Au chariot, deux nœuds filent, et Plateau, qui a fort à faire, ne dit rien. Faisselle fait signe à côté d’une corde bien tendue. Charnière saute à terre, passe devant lui en courant et retient la corde qui pend. L’équipe tire : rien à la longue corde, trois au treuil, deux au chariot. La perche monte de cinq.',
    },
    {
      en: 'For the second line she has no breath left, and the pole comes down softly on everybody.',
      fr: 'Pour le deuxième vers, elle n’a plus de souffle, et la perche redescend tout doucement sur tout le monde.',
    },
  ],
  least: [
    {
      en: 'Hinge takes Ladle by the arm and leads her to the winch, because Ladle is fond of the winch. Three knots come in there. Colander, who had the winch before, now has the long rope, and there nothing comes in. He pats the post and hangs a colander on it.',
      fr: 'Charnière prend Louche par le bras et la mène au treuil, parce que Louche aime le treuil. Il en vient trois nœuds. Faisselle, qui avait le treuil, a maintenant la longue corde, et là, rien ne vient. Il tapote le poteau et y accroche une faisselle.',
    },
    {
      en: 'She sings. Two knots run out at the winch. Hinge hauls at the rope, and her feet slide: it takes one of the crew. She fetches Colander, who is waving, and his own rope runs out behind him. She puts him back and fetches Tray, whose rope is wound round its post. That one does not move.',
      fr: 'Elle chante. Au treuil, deux nœuds filent. Charnière tire sur la corde, et ses pieds glissent : il faut quelqu’un de l’équipe. Elle va chercher Faisselle, qui fait signe, et derrière lui sa propre corde se met à filer. Elle le remet en place et va chercher Plateau, dont la corde est enroulée autour du poteau. Celle-là ne bouge pas.',
    },
    {
      en: 'The crew hauls: nothing at the long rope, three at the winch, two at the cart. The awning hangs in a ring round the pole, and a ring that is pulled on one side jams like a drawer. It goes up by as many knots as the side that brings in least, so it does not move at all.',
      fr: 'L’équipe tire : rien à la longue corde, trois au treuil, deux au chariot. L’auvent pend à un anneau autour de la perche, et un anneau qu’on tire de travers se coince comme un tiroir. Il monte d’autant de nœuds que le côté qui en ramène le moins, et ne bouge donc pas du tout.',
    },
  ],
}
