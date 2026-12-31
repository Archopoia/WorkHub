import type { Text } from '@/i18n/text'
import type { Doubt, Kind } from './road'

/** The sentences from which telling.ts puts a small scene together, for somebody who has never seen the place. */

/** Something about a family that is not what it seems: as it is while they sit, and what becomes of it when they get up. */
export interface Turn {
  sat: Text
  rose: Text
}

export interface Scenery {
  /** What stops people on that path, as the middle of a sentence. */
  road: Text
  /** How a family comes along: with what can be caught, or without. */
  having: Text
  without: Text
  /** The same in the second set of rules, where everybody has it, and some also have what helps. */
  lacking: Text
  owning: Text
  /** What can be caught comes to light, or stays behind. */
  hidden: Turn
  seeming: Turn
  /** What helps turns out to belong to the house. */
  stays: Text
  /** The thing laid down where it is needed, or left out. */
  lay: Text
  keep: Text
  /** Laid at one of the three, whichever, and what that means to a family that does not need it. */
  put: Text
  idle: Text
  /** What the story is about. */
  which: Text
  /** What the player has seen with their own eyes, and where the thing went if it did not go there. */
  moved: Text
  another: Text
}

export const SCENES: Record<Kind, Scenery> = {
  slab: {
    road: { en: 'one of several slabs tips under every wheel', fr: 'une dalle parmi d’autres bascule sous toutes les roues' },
    having: { en: 'with a cart', fr: 'avec une charrette' },
    without: { en: 'without a cart', fr: 'sans charrette' },
    lacking: { en: 'with a cart and nothing to lay under its wheels', fr: 'avec une charrette, et rien à mettre sous les roues' },
    owning: { en: 'with a cart and a door of their own to lay under its wheels', fr: 'avec une charrette, et sa propre porte à mettre sous les roues' },
    hidden: {
      sat: { en: 'A family sits round a small table beside a cliff path.', fr: 'Une famille est assise autour d’une petite table, au bord d’un chemin de falaise.' },
      rose: { en: 'When everybody gets up to leave, the table has wheels: it is a cart, and it comes along.', fr: 'Quand tout le monde se lève pour partir, la table a des roues : c’est une charrette, et elle vient aussi.' },
    },
    seeming: {
      sat: { en: 'A family sits beside a cliff path, and next to them stands a cart.', fr: 'Une famille est assise au bord d’un chemin de falaise, et à côté d’elle il y a une charrette.' },
      rose: { en: 'When everybody gets up to leave, the cart stays behind: it belongs to the house.', fr: 'Quand tout le monde se lève pour partir, la charrette reste là : elle appartient à la maison.' },
    },
    stays: { en: 'the door beside them stays behind: it is the table of the house', fr: 'la porte qu’on voyait reste là : c’est la table de la maison' },
    lay: { en: 'You lay an old door over that slab.', fr: 'Vous posez une vieille porte sur cette dalle.' },
    keep: { en: 'An old door could cover it. You leave it leaning against the wall.', fr: 'Une vieille porte pourrait la couvrir. Vous laissez la porte contre le mur.' },
    put: { en: 'You lay an old door over one of the slabs.', fr: 'Vous posez une vieille porte sur l’une des dalles.' },
    idle: { en: 'This family will stop at your door, knock, and wait.', fr: 'Cette famille s’arrêtera devant votre porte, frappera, et attendra.' },
    which: { en: 'which slab tipped under a cart', fr: 'quelle dalle a basculé sous une charrette' },
    moved: { en: 'In front of you, one of several slabs tips, and swings back.', fr: 'Devant vous, une dalle parmi d’autres bascule, et se remet en place.' },
    another: { en: 'A little later you lay an old door over another one.', fr: 'Un peu plus tard, vous posez une vieille porte sur une autre.' },
  },
  thorns: {
    road: { en: 'thorns under one of several drifts of sand hold on to everything that trails', fr: 'des épines cachées sous une langue de sable parmi d’autres retiennent tout ce qui traîne' },
    having: { en: 'with a dress that trails far behind', fr: 'avec une robe à longue traîne' },
    without: { en: 'without anything that trails on the ground', fr: 'sans rien qui traîne par terre' },
    lacking: { en: 'with a dress that trails far behind, and without a rug to roll out under it', fr: 'avec une robe à longue traîne, et sans tapis à dérouler dessous' },
    owning: { en: 'with a dress that trails far behind, and with a rug of their own to roll out under it', fr: 'avec une robe à longue traîne, et son propre tapis à dérouler dessous' },
    hidden: {
      sat: { en: 'A family sits beside a cliff path, one of them on a thick cushion.', fr: 'Une famille est assise au bord d’un chemin de falaise, dont une personne sur un gros coussin.' },
      rose: { en: 'When everybody gets up to leave, the cushion unrolls: it is the long train of a dress.', fr: 'Quand tout le monde se lève pour partir, le coussin se déroule : c’est la longue traîne d’une robe.' },
    },
    seeming: {
      sat: { en: 'A family sits beside a cliff path, and next to them a long cloth trails on the ground.', fr: 'Une famille est assise au bord d’un chemin de falaise, et à côté d’elle une longue étoffe traîne par terre.' },
      rose: { en: 'When everybody gets up to leave, the cloth stays behind: it is the tablecloth.', fr: 'Quand tout le monde se lève pour partir, l’étoffe reste là : c’est la nappe.' },
    },
    stays: { en: 'the rug beside them stays behind: it is the doormat of the house', fr: 'le tapis qu’on voyait reste là : c’est le paillasson de la maison' },
    lay: { en: 'You roll out a rug over them.', fr: 'Vous déroulez un tapis par-dessus.' },
    keep: { en: 'A rug could cover them. You leave it rolled up against the wall.', fr: 'Un tapis pourrait les couvrir. Vous le laissez roulé contre le mur.' },
    put: { en: 'You roll out a rug over one of the drifts.', fr: 'Vous déroulez un tapis sur l’une des langues de sable.' },
    idle: { en: 'This family will stop at your rug to take off their boots, and again to put them back on.', fr: 'Cette famille s’arrêtera devant votre tapis pour retirer ses bottes, puis pour les remettre.' },
    which: { en: 'under which drift of sand thorns caught a dress', fr: 'sous quelle langue de sable des épines ont retenu une robe' },
    moved: { en: 'In front of you, thorns come to light under one of several drifts of sand.', fr: 'Devant vous, des épines apparaissent sous une langue de sable parmi d’autres.' },
    another: { en: 'A little later you roll out a rug over another one.', fr: 'Un peu plus tard, vous déroulez un tapis sur une autre.' },
  },
  donkey: {
    road: { en: 'a donkey looks out of one of several holes in the wall and eats straw hats', fr: 'un âne passe la tête par un trou du mur parmi d’autres et mange les chapeaux de paille' },
    having: { en: 'with a straw hat as wide as a table', fr: 'avec un chapeau de paille large comme une table' },
    without: { en: 'without a straw hat', fr: 'sans chapeau de paille' },
    lacking: { en: 'with a straw hat as wide as a table, and without any carrots', fr: 'avec un chapeau de paille large comme une table, et sans carottes' },
    owning: { en: 'with a straw hat as wide as a table, and with carrots of their own', fr: 'avec un chapeau de paille large comme une table, et ses propres carottes' },
    hidden: {
      sat: { en: 'A family sits beside a cliff path, round an oven with a lid of straw.', fr: 'Une famille est assise au bord d’un chemin de falaise, autour d’un four à couvercle de paille.' },
      rose: { en: 'When everybody gets up to leave, the lid goes on somebody’s head: it is a hat.', fr: 'Quand tout le monde se lève pour partir, le couvercle va sur une tête : c’est un chapeau.' },
    },
    seeming: {
      sat: { en: 'A family sits beside a cliff path, and next to them one sees a wide straw hat.', fr: 'Une famille est assise au bord d’un chemin de falaise, et à côté d’elle on voit un large chapeau de paille.' },
      rose: { en: 'When everybody gets up to leave, the hat stays behind, on the scarecrow.', fr: 'Quand tout le monde se lève pour partir, le chapeau reste là, sur l’épouvantail.' },
    },
    stays: { en: 'the carrots beside them stay behind, in a vase', fr: 'les carottes qu’on voyait restent là, dans un vase' },
    lay: { en: 'You put a bunch of carrots into that hole.', fr: 'Vous mettez une botte de carottes dans ce trou.' },
    keep: { en: 'A bunch of carrots could keep him busy. You leave it on the bench.', fr: 'Une botte de carottes pourrait l’occuper. Vous la laissez sur le banc.' },
    put: { en: 'You put a bunch of carrots into one of the holes.', fr: 'Vous mettez une botte de carottes dans l’un des trous.' },
    idle: { en: 'This family will have to wait until the donkey has eaten your carrots.', fr: 'Cette famille devra attendre que l’âne ait mangé vos carottes.' },
    which: { en: 'out of which hole in the wall a donkey bit into a hat', fr: 'par quel trou du mur un âne a mordu dans un chapeau' },
    moved: { en: 'In front of you, the head of a donkey comes out of one of several holes in the wall.', fr: 'Devant vous, la tête d’un âne sort par un trou du mur parmi d’autres.' },
    another: { en: 'A little later you put a bunch of carrots into another one.', fr: 'Un peu plus tard, vous mettez une botte de carottes dans un autre.' },
  },
  awning: {
    road: { en: 'one of several awnings hangs so low that it empties its sand on everything tall', fr: 'une toile parmi d’autres pend si bas qu’elle verse son sable sur tout ce qui est haut' },
    having: { en: 'with a tall stack of dishes', fr: 'avec une haute pile de plats' },
    without: { en: 'without anything tall to carry', fr: 'sans rien porter de haut' },
    lacking: { en: 'with a tall stack of dishes, and without a pole to lift what hangs in its way', fr: 'avec une haute pile de plats, et sans perche pour relever ce qui pend' },
    owning: { en: 'with a tall stack of dishes, and with a pole of their own to lift what hangs in its way', fr: 'avec une haute pile de plats, et sa propre perche pour relever ce qui pend' },
    hidden: {
      sat: { en: 'A family sits beside a cliff path, on cushions and upturned dishes.', fr: 'Une famille est assise au bord d’un chemin de falaise, sur des coussins et des plats retournés.' },
      rose: { en: 'When everybody gets up to leave, the dishes make a tall stack, and it goes on somebody’s back.', fr: 'Quand tout le monde se lève pour partir, les plats font une haute pile, qui va sur un dos.' },
    },
    seeming: {
      sat: { en: 'A family sits beside a cliff path, and next to them stands a tall stack of dishes.', fr: 'Une famille est assise au bord d’un chemin de falaise, et à côté d’elle il y a une haute pile de plats.' },
      rose: { en: 'When everybody gets up to leave, the stack goes back on its shelf.', fr: 'Quand tout le monde se lève pour partir, la pile retourne sur son étagère.' },
    },
    stays: { en: 'the pole beside them stays behind, under the washing line', fr: 'la perche qu’on voyait reste là, sous la corde à linge' },
    lay: { en: 'You lift that awning with a pole.', fr: 'Vous relevez cette toile avec une perche.' },
    keep: { en: 'A pole could lift it. You leave the pole at the wall.', fr: 'Une perche pourrait la relever. Vous laissez la perche contre le mur.' },
    put: { en: 'You set up a pole under one of the awnings.', fr: 'Vous dressez une perche sous l’une des toiles.' },
    idle: { en: 'This family will walk into your pole.', fr: 'Cette famille se cognera à votre perche.' },
    which: { en: 'which awning emptied its sand on a stack of dishes', fr: 'quelle toile a versé son sable sur une pile de plats' },
    moved: { en: 'In front of you, one of several awnings lets down its sand.', fr: 'Devant vous, une toile parmi d’autres lâche tout son sable.' },
    another: { en: 'A little later you set up a pole under another one.', fr: 'Un peu plus tard, vous dressez une perche sous une autre.' },
  },
  moths: {
    road: { en: 'moths come out of one of several cracks in the wall and put out every lamp', fr: 'des papillons de nuit sortent par une fente du mur parmi d’autres et éteignent toutes les lampes' },
    having: { en: 'with a burning lamp', fr: 'avec une lampe allumée' },
    without: { en: 'without a lamp', fr: 'sans lampe' },
    lacking: { en: 'with a burning lamp, and without a lantern to spare', fr: 'avec une lampe allumée, et sans lanterne de rechange' },
    owning: { en: 'with a burning lamp, and with a lantern to spare', fr: 'avec une lampe allumée, et une lanterne de rechange' },
    hidden: {
      sat: { en: 'A family sits beside a cliff path, a blanket over their knees.', fr: 'Une famille est assise au bord d’un chemin de falaise, une couverture sur les genoux.' },
      rose: { en: 'When everybody gets up to leave, a lamp comes out from under the blanket, already burning.', fr: 'Quand tout le monde se lève pour partir, une lampe sort de sous la couverture, déjà allumée.' },
    },
    seeming: {
      sat: { en: 'A family sits beside a cliff path, and next to them burns a lamp.', fr: 'Une famille est assise au bord d’un chemin de falaise, et à côté d’elle brûle une lampe.' },
      rose: { en: 'When everybody gets up to leave, the lamp goes back over the door of the house.', fr: 'Quand tout le monde se lève pour partir, la lampe retourne au-dessus de la porte de la maison.' },
    },
    stays: { en: 'the lantern beside them stays behind, over the door of the house', fr: 'la lanterne qu’on voyait reste là, au-dessus de la porte de la maison' },
    lay: { en: 'You hang an old lantern beside that crack, to draw them away.', fr: 'Vous accrochez une vieille lanterne près de cette fente, pour les attirer.' },
    keep: { en: 'An old lantern could draw them away. You leave it on the bench.', fr: 'Une vieille lanterne pourrait les attirer. Vous la laissez sur le banc.' },
    put: { en: 'You hang an old lantern beside one of the cracks.', fr: 'Vous accrochez une vieille lanterne près de l’une des fentes.' },
    idle: { en: 'This family will stop at your lantern and look for a light.', fr: 'Cette famille s’arrêtera devant votre lanterne et cherchera de quoi l’allumer.' },
    which: { en: 'out of which crack in the wall moths came and put out a lamp', fr: 'par quelle fente du mur des papillons de nuit sont sortis éteindre une lampe' },
    moved: { en: 'In front of you, moths pour out of one of several cracks in the wall.', fr: 'Devant vous, des papillons de nuit sortent par une fente du mur parmi d’autres.' },
    another: { en: 'A little later you hang an old lantern beside another one.', fr: 'Un peu plus tard, vous accrochez une vieille lanterne près d’une autre.' },
  },
}

export const PASSES: Text = { en: 'A family will come along a cliff path {how}.', fr: 'Une famille passera par un chemin de falaise {how}.' }
export const ON_THAT_PATH: Text = { en: 'On that path, {road}.', fr: 'Sur ce chemin, {road}.' }
export const ON_A_PATH: Text = { en: 'On a cliff path, {road}.', fr: 'Sur un chemin de falaise, {road}.' }

/** Second set of rules: what helps seems to be theirs and is not, or comes to light only when they get up. */
export const HOUSE: Turn = {
  sat: { en: 'A family {having} sits beside a cliff path, and next to them one sees {thing}.', fr: 'Une famille {having} est assise au bord d’un chemin de falaise, et à côté d’elle on voit {thing}.' },
  rose: { en: 'When everybody gets up to leave, {stays}.', fr: 'Quand tout le monde se lève pour partir, {stays}.' },
}
export const BLANKET: Turn = {
  sat: { en: 'A family {having} sits beside a cliff path, a blanket over their knees.', fr: 'Une famille {having} est assise au bord d’un chemin de falaise, une couverture sur les genoux.' },
  rose: { en: 'When everybody gets up to leave, {thing} comes out from under the blanket, and goes on the cart.', fr: 'Quand tout le monde se lève pour partir, {thing} sort de sous la couverture et va sur la charrette.' },
}

/** How the player heard of it. Whoever points shows the person too; otherwise one has to look for them. */
export const TOLD: Record<Doubt, Text> = {
  heard: { en: 'Somebody tells you {which}, and points at the person it happened to, who sits further along, with {mark}.', fr: 'Quelqu’un vous raconte {which}, et montre du doigt la personne à qui c’est arrivé, assise plus loin, avec {mark}.' },
  quarrel: { en: 'Somebody tells you {which}, and a neighbour says that it was another one.', fr: 'Quelqu’un vous raconte {which}, et quelqu’un d’autre affirme que ce n’était pas là.' },
  sure: { en: 'Somebody tells you {which}, and is quite certain of it.', fr: 'Quelqu’un vous raconte {which}, sans le moindre doute.' },
}
export const NOT_TOLD: Text = { en: 'Nobody has told you yet {which}.', fr: 'Personne ne vous a encore raconté {which}.' }
export const BENCH: Text = { en: 'On the bench lies {lost}.', fr: 'Sur le banc, il y a {lost}.' }

/** Whom the player had it shown by. */
export const ASKED = {
  that: { en: 'You take that person by the arm, walk back together, and have the place shown to you.', fr: 'Vous prenez cette personne par le bras, vous revenez ensemble, et vous vous faites montrer l’endroit.' },
  found: { en: 'You go to a person with {mark}, take them by the arm, and have the place shown to you.', fr: 'Vous allez voir une personne avec {mark}, vous la prenez par le bras, et vous vous faites montrer l’endroit.' },
  another: { en: 'You take somebody else by the arm and lead them there, and nothing moves.', fr: 'Vous prenez quelqu’un d’autre par le bras, vous l’amenez là, et rien ne bouge.' },
  anybody: { en: 'You take somebody by the arm and lead them there, and nothing moves.', fr: 'Vous prenez quelqu’un par le bras, vous l’amenez là, et rien ne bouge.' },
  thenThat: { en: 'Then you fetch the one it happened to, and have the place shown to you.', fr: 'Ensuite, vous allez chercher la personne à qui c’est arrivé, et vous vous faites montrer l’endroit.' },
  thenFound: { en: 'Then you fetch the one it happened to, who has {mark}, and have the place shown to you.', fr: 'Ensuite, vous allez chercher la personne à qui c’est arrivé, celle qui a {mark}, et vous vous faites montrer l’endroit.' },
  elsewhere: { en: 'The person it happened to sits further along, with {mark}.', fr: 'La personne à qui c’est arrivé est assise plus loin, avec {mark}.' },
} satisfies Record<string, Text>

/** Where the thing went if nobody was fetched. */
export const TRUSTED = {
  story: { en: 'You leave {thing} where the story was told, and ask nobody else.', fr: 'Vous laissez {thing} là où on vous l’a raconté, sans demander à personne d’autre.' },
  teller: { en: 'You leave {thing} where the first of the two stands, and ask nobody else.', fr: 'Vous laissez {thing} là où se tient la première personne, sans demander à personne d’autre.' },
  rival: { en: 'You leave {thing} where the neighbour stands, and ask nobody else.', fr: 'Vous laissez {thing} là où se tient la seconde personne, sans demander à personne d’autre.' },
  neither: { en: 'You leave {thing} at a different spot, and ask nobody else.', fr: 'Vous laissez {thing} à un autre endroit, sans demander à personne d’autre.' },
} satisfies Record<string, Text>

/** Something lay there already when the place was shown. */
export const SHOWN_AFTER = {
  there: { en: 'Then somebody shows you {which}, and it is that one. You leave things as they are.', fr: 'Ensuite, quelqu’un vous montre {which}, et c’est bien là. Vous n’y touchez plus.' },
  beside: { en: 'Then somebody shows you {which}, and it is another one. You leave things as they are.', fr: 'Ensuite, quelqu’un vous montre {which}, et ce n’est pas là. Vous n’y touchez plus.' },
} satisfies Record<string, Text>
