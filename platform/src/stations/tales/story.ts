import type { Text } from '@/i18n/text'
import type { Kind } from './rules'

/**
 * Every sentence of the camp. While something counts, nobody says a word about a hand or a thing, and what
 * happens on the bench is the same whatever was done under the lamps.
 */

export const KETTLE: Text = { en: 'Kettle', fr: 'Bouilloire' }
export const SNUFFER: Text = { en: 'Snuffer', fr: 'Éteignoir' }
/** The two who live beside the road, left and right of the first lamp. */
export const NEIGHBOURS: readonly [Text, Text] = [
  { en: 'Straw', fr: 'Paille' },
  { en: 'Egg Cup', fr: 'Coquetier' },
]

/** Two for every lamp. */
export const PEOPLE: readonly Text[] = [
  { en: 'Padlock', fr: 'Cadenas' },
  { en: 'Nutcracker', fr: 'Casse-noix' },
  { en: 'Whisk', fr: 'Fouet' },
  { en: 'Grater', fr: 'Râpe' },
  { en: 'Parasol', fr: 'Parasol' },
  { en: 'Shoehorn', fr: 'Chausse-pied' },
  { en: 'Hairpin', fr: 'Épingle à cheveux' },
  { en: 'Bookmark', fr: 'Marque-page' },
  { en: 'Doorbell', fr: 'Sonnette' },
  { en: 'Funnel', fr: 'Entonnoir' },
  { en: 'Paperweight', fr: 'Presse-papiers' },
  { en: 'Teaspoon', fr: 'Petite Cuillère' },
  { en: 'Coat Hook', fr: 'Patère' },
  { en: 'Doormat', fr: 'Paillasson' },
  { en: 'Lampshade', fr: 'Abat-jour' },
  { en: 'Toothpick', fr: 'Cure-dent' },
]

export interface Load {
  /** What somebody holds up, or carries before their eyes. */
  held: Text
  /** The same in two words. */
  it: Text
  /** What becomes of it when they are asked: where they are stuck, and where they are not. */
  stuck: Text
  fine: Text
}

const HELD: readonly Load[] = [
  {
    held: { en: 'a washing line with one sock on it', fr: 'un fil à linge où pend une seule chaussette' },
    it: { en: 'the line', fr: 'le fil' },
    stuck: { en: 'The line comes down on their hat, and the sock with it.', fr: 'Le fil lui descend sur le chapeau, et la chaussette avec.' },
    fine: { en: 'The line stays where it is. The sock swings a little.', fr: 'Le fil reste où il est. La chaussette se balance un peu.' },
  },
  {
    held: { en: 'the side of a small boat, keel up, with two boots sticking out from under it', fr: 'le bord d’une petite barque retournée, d’où dépassent deux bottes' },
    it: { en: 'the boat', fr: 'la barque' },
    stuck: { en: 'The boat comes down on their hat.', fr: 'La barque lui descend sur le chapeau.' },
    fine: { en: 'The boat stays where it is, and so do the boots.', fr: 'La barque reste où elle est, les bottes aussi.' },
  },
  {
    held: { en: 'a bough with far too many oranges', fr: 'une branche chargée de beaucoup trop d’oranges' },
    it: { en: 'the bough', fr: 'la branche' },
    stuck: { en: 'The bough comes down on their hat, and an orange settles on the brim.', fr: 'La branche lui descend sur le chapeau, et une orange se pose sur le bord.' },
    fine: { en: 'The bough stays where it is. Not one orange falls.', fr: 'La branche reste où elle est. Pas une orange ne tombe.' },
  },
  {
    held: { en: 'the flap of a stall, above a pyramid of eggs', fr: 'le volet d’un étal, au-dessus d’une pyramide d’œufs' },
    it: { en: 'the flap', fr: 'le volet' },
    stuck: { en: 'The flap comes down on their hat, a hand above the eggs.', fr: 'Le volet lui descend sur le chapeau, à une main des œufs.' },
    fine: { en: 'The flap stays where it is, and so do the eggs.', fr: 'Le volet reste où il est, les œufs aussi.' },
  },
  {
    held: { en: 'the front of a tent in which somebody is snoring', fr: 'le devant d’une tente où quelqu’un ronfle' },
    it: { en: 'the canvas', fr: 'la toile' },
    stuck: { en: 'The canvas comes down on their hat. The snoring goes on.', fr: 'La toile lui descend sur le chapeau. Le ronflement continue.' },
    fine: { en: 'The canvas stays where it is. The snoring goes on.', fr: 'La toile reste où elle est. Le ronflement continue.' },
  },
  {
    held: { en: 'the lid of a nest box, from which a small bird looks up', fr: 'le couvercle d’un nichoir, d’où un petit oiseau lève les yeux' },
    it: { en: 'the lid', fr: 'le couvercle' },
    stuck: { en: 'The lid comes down on their hat, and the bird ducks.', fr: 'Le couvercle lui descend sur le chapeau, et l’oiseau baisse la tête.' },
    fine: { en: 'The lid stays where it is. The bird goes on looking up.', fr: 'Le couvercle reste où il est. L’oiseau regarde toujours en l’air.' },
  },
  {
    held: { en: 'a plank with twelve loaves on it', fr: 'une planche avec douze pains' },
    it: { en: 'the plank', fr: 'la planche' },
    stuck: { en: 'The plank comes down on their hat, with all twelve loaves.', fr: 'La planche lui descend sur le chapeau, avec les douze pains.' },
    fine: { en: 'The plank stays where it is, with all twelve loaves.', fr: 'La planche reste où elle est, avec les douze pains.' },
  },
  {
    held: { en: 'a pole hung with pans, which ring at every breath', fr: 'une perche chargée de casseroles, qui tintent à chaque respiration' },
    it: { en: 'the pole', fr: 'la perche' },
    stuck: { en: 'The pole comes down on their hat, and all the pans ring.', fr: 'La perche lui descend sur le chapeau, et toutes les casseroles tintent.' },
    fine: { en: 'The pole stays where it is, and the pans keep quiet.', fr: 'La perche reste où elle est, et les casseroles se taisent.' },
  },
]

const CARRIED: readonly Load[] = [
  {
    held: { en: 'a tower of hat boxes', fr: 'une tour de cartons à chapeaux' },
    it: { en: 'the boxes', fr: 'les cartons' },
    stuck: { en: 'The top box lifts its lid.', fr: 'Le carton du haut soulève son couvercle.' },
    fine: { en: 'The boxes sway a little.', fr: 'Les cartons se balancent un peu.' },
  },
  {
    held: { en: 'a mattress', fr: 'un matelas' },
    it: { en: 'the mattress', fr: 'le matelas' },
    stuck: { en: 'The mattress makes no sound at all.', fr: 'Le matelas ne fait aucun bruit.' },
    fine: { en: 'The mattress nods at every step.', fr: 'Le matelas ondule à chaque pas.' },
  },
  {
    held: { en: 'four birdcages, one on top of the other', fr: 'quatre cages à oiseaux, l’une sur l’autre' },
    it: { en: 'the cages', fr: 'les cages' },
    stuck: { en: 'All the birds talk at once.', fr: 'Tous les oiseaux parlent en même temps.' },
    fine: { en: 'The birds say nothing.', fr: 'Les oiseaux ne disent rien.' },
  },
  {
    held: { en: 'a door with a knocker', fr: 'une porte avec son heurtoir' },
    it: { en: 'the door', fr: 'la porte' },
    stuck: { en: 'The knocker knocks.', fr: 'Le heurtoir frappe.' },
    fine: { en: 'The knocker keeps quiet.', fr: 'Le heurtoir se tait.' },
  },
  {
    held: { en: 'a palm in a tub', fr: 'un palmier en pot' },
    it: { en: 'the palm', fr: 'le palmier' },
    stuck: { en: 'The palm bows as well.', fr: 'Le palmier s’incline aussi.' },
    fine: { en: 'The palm sways a little.', fr: 'Le palmier se balance un peu.' },
  },
  {
    held: { en: 'a big drum', fr: 'un gros tambour' },
    it: { en: 'the drum', fr: 'le tambour' },
    stuck: { en: 'The drum booms.', fr: 'Le tambour gronde.' },
    fine: { en: 'The drum hums a little.', fr: 'Le tambour bourdonne un peu.' },
  },
  {
    held: { en: 'a rolled-up carpet, standing on end', fr: 'un tapis roulé, dressé tout droit' },
    it: { en: 'the carpet', fr: 'le tapis' },
    stuck: { en: 'The carpet bends in the middle.', fr: 'Le tapis se plie au milieu.' },
    fine: { en: 'The carpet stays upright.', fr: 'Le tapis reste droit.' },
  },
  {
    held: { en: 'an armchair, upside down on their head', fr: 'un fauteuil, à l’envers sur la tête' },
    it: { en: 'the armchair', fr: 'le fauteuil' },
    stuck: { en: 'One of its castors spins for a while.', fr: 'Une de ses roulettes tourne un moment.' },
    fine: { en: 'Its castors squeak a little.', fr: 'Ses roulettes grincent un peu.' },
  },
]

/** What is held up under the first set of rules, and carried under the second: one row for each `what`. */
export const LOADS: readonly [readonly Load[], readonly Load[]] = [HELD, CARRIED]

/** The same for Straw and Egg Cup. */
export const LESSON_LOADS: readonly [Load, Load] = [
  {
    held: { en: 'the front of an awning', fr: 'le devant d’un auvent' },
    it: { en: 'the awning', fr: 'l’auvent' },
    stuck: { en: 'The awning comes down on their hat.', fr: 'L’auvent lui descend sur le chapeau.' },
    fine: { en: 'The awning stays where it is.', fr: 'L’auvent reste où il est.' },
  },
  {
    held: { en: 'a tower of empty jars', fr: 'une tour de jarres vides' },
    it: { en: 'the jars', fr: 'les jarres' },
    stuck: { en: 'The jars clink.', fr: 'Les jarres s’entrechoquent.' },
    fine: { en: 'The jars sway a little.', fr: 'Les jarres se balancent un peu.' },
  },
]

/** What one sees of somebody, and what follows when one does something for them. {after} is what becomes of the thing they hold. */
export interface Ways {
  /** From the rope, where it is plain to see. */
  open: { stuck: Text; fine: Text }
  /** From the rope, where something hides it. The two may look alike, stuck or not they always do. */
  turned: Text
  covered: Text
  /** From behind. */
  behind: { stuck: Text; fine: Text; covered: Text }
  asked: { stuck: Text; fine: Text }
  /** The same whether it was needed or not. */
  helped: Text
}

const CLOTH: Text = {
  en: '{name} is holding up {held}. A cloth hangs from it to the ground. From here one cannot see whether there is a stick behind it.',
  fr: '{name} tient en l’air {held}. Un drap en pend jusqu’au sol. D’ici, on ne voit pas s’il y a un bâton derrière.',
}
const LETS_GO: Text = { en: 'You touch {whose} sleeve. {name} lets go for a moment. {after}', fr: 'Vous touchez la manche {whose}. {name} lâche un instant. {after}' }

export const WAYS: readonly [Ways, Ways] = [
  {
    open: {
      stuck: { en: '{name} is holding up {held}. There is no stick under it.', fr: '{name} tient en l’air {held}. Dessous, il n’y a pas de bâton.' },
      fine: { en: '{name} is holding up {held}. A stick is standing under it.', fr: '{name} tient en l’air {held}. Dessous, il y a un bâton planté.' },
    },
    turned: CLOTH,
    covered: CLOTH,
    behind: {
      stuck: { en: 'From behind one can see it: there is no stick under {it}.', fr: 'De derrière, on voit bien : il n’y a pas de bâton sous {it}.' },
      fine: { en: 'From behind one can see it: a stick is standing under {it}.', fr: 'De derrière, on voit bien : un bâton est planté sous {it}.' },
      covered: { en: 'On this side too a cloth hangs down to the ground.', fr: 'De ce côté aussi, un drap pend jusqu’au sol.' },
    },
    asked: { stuck: LETS_GO, fine: LETS_GO },
    helped: { en: 'You hold out the stick. {name} sets it up under {it}. Two arms come down, and there is a nod for the stick.', fr: 'Vous tendez le bâton. {name} le plante sous {it}. Deux bras redescendent, et le bâton a droit à un signe de tête.' },
  },
  {
    open: {
      stuck: { en: '{name} walks to and fro with {held}. A trunk stands in the way, and {name} bumps into it each time.', fr: '{name} va et vient avec {held}. Une malle barre le chemin, et {name} s’y cogne à chaque fois.' },
      fine: { en: '{name} walks to and fro with {held}. A trunk stands beside the path, and {name} gets past it each time.', fr: '{name} va et vient avec {held}. Une malle se trouve à côté du chemin, et {name} passe à chaque fois.' },
    },
    turned: {
      en: '{name} is resting behind {held}. A sheet on a line hides the path. From here one cannot see whether a trunk stands in the way or beside it.',
      fr: '{name} se repose derrière {held}. Un drap tendu cache le chemin. D’ici, on ne voit pas si une malle le barre ou se trouve à côté.',
    },
    covered: {
      en: '{name} is resting behind {held}. A trunk stands close to the path. From here it could be in the way or beside it.',
      fr: '{name} se repose derrière {held}. Une malle se trouve tout près du chemin. D’ici, elle pourrait le barrer ou être à côté.',
    },
    behind: {
      stuck: { en: 'From behind one can see it: the trunk stands in the way.', fr: 'De derrière, on voit bien : la malle barre le chemin.' },
      fine: { en: 'From behind one can see it: the trunk stands beside the path.', fr: 'De derrière, on voit bien : la malle est à côté du chemin.' },
      covered: { en: 'From this side too it could be either.', fr: 'De ce côté aussi, les deux sont possibles.' },
    },
    asked: {
      stuck: { en: 'You touch {whose} sleeve. {name} sets off once more, bumps into the trunk, bows and lets it go first. {after}', fr: 'Vous touchez la manche {whose}. {name} repart, se cogne à la malle, s’incline et lui cède le passage. {after}' },
      fine: { en: 'You touch {whose} sleeve. {name} sets off once more, gets past the trunk and comes back. {after}', fr: 'Vous touchez la manche {whose}. {name} repart, passe à côté de la malle et revient. {after}' },
    },
    helped: { en: 'You haul the trunk away by its strap. {name} walks through and puts {it} down, and there is a nod for the trunk.', fr: 'Vous tirez la malle plus loin par sa sangle. {name} passe et pose {it}, et la malle a droit à un signe de tête.' },
  },
]

/** People who are stuck call as often as people who are not, and in the same words. */
export const CALLS: Text = { en: '{name} waves a foot and calls, two notes.', fr: '{name} agite un pied et appelle, deux notes.' }

export interface Beside {
  /** Really out of order, and only odd. Both go on after “beside a rope”, and can stand alone. */
  wrong: Text
  odd: Text
  /** What hands can do with it, and undo. */
  mend: Text
  mended: Text
  back: Text
  asItWas: Text
}

/** One thing beside every rope: jar, lantern, sunshade, rug. */
export const BESIDE: Record<Kind, Beside> = {
  0: {
    wrong: { en: 'a jar lies on its side and runs out into the sand', fr: 'une jarre couchée se vide dans le sable' },
    odd: { en: 'a jar lies on two wedges, and small birds drink from it', fr: 'une jarre est couchée sur deux cales, et de petits oiseaux y boivent' },
    mend: { en: 'Stand the jar up', fr: 'Redresser la jarre' },
    mended: { en: 'You stand the jar up.', fr: 'Vous redressez la jarre.' },
    back: { en: 'Lay the jar down again', fr: 'Recoucher la jarre' },
    asItWas: { en: 'You lay the jar down again as it was.', fr: 'Vous recouchez la jarre comme elle était.' },
  },
  1: {
    wrong: { en: 'a lantern lies on its side in the straw, and the straw smokes', fr: 'une lanterne est renversée dans la paille, et la paille fume' },
    odd: { en: 'a lantern stands on a plate, turned low, by a bed from which two feet stick out', fr: 'une lanterne en veilleuse est posée sur une assiette, près d’un lit d’où dépassent deux pieds' },
    mend: { en: 'Hang the lantern on its hook', fr: 'Accrocher la lanterne à son crochet' },
    mended: { en: 'You hang the lantern on its hook.', fr: 'Vous accrochez la lanterne à son crochet.' },
    back: { en: 'Put the lantern back', fr: 'Remettre la lanterne où elle était' },
    asItWas: { en: 'You put the lantern back as it was.', fr: 'Vous remettez la lanterne comme elle était.' },
  },
  2: {
    wrong: { en: 'an open sunshade rolls to and fro in the night wind and knocks one bowl after another off a box', fr: 'une ombrelle ouverte roule au vent de la nuit et fait tomber les bols d’une caisse, l’un après l’autre' },
    odd: { en: 'an open sunshade is pegged down on its side, and behind it burns a row of candles', fr: 'une ombrelle ouverte est fixée au sol par des piquets, et derrière brûle une rangée de bougies' },
    mend: { en: 'Fold up the sunshade', fr: 'Refermer l’ombrelle' },
    mended: { en: 'You fold up the sunshade.', fr: 'Vous refermez l’ombrelle.' },
    back: { en: 'Open the sunshade again', fr: 'Rouvrir l’ombrelle' },
    asItWas: { en: 'You open the sunshade again and put it back as it was.', fr: 'Vous rouvrez l’ombrelle et la remettez comme elle était.' },
  },
  3: {
    wrong: { en: 'a rug lies with one corner in the embers', fr: 'un tapis traîne, un coin dans les braises' },
    odd: { en: 'a rug is pegged over the smoke of a small fire, and moths leave it one by one', fr: 'un tapis est tendu sur des piquets dans la fumée d’un petit feu, et les mites en sortent une à une' },
    mend: { en: 'Pull the rug away', fr: 'Tirer le tapis à l’écart' },
    mended: { en: 'You pull the rug away.', fr: 'Vous tirez le tapis à l’écart.' },
    back: { en: 'Put the rug back', fr: 'Remettre le tapis où il était' },
    asItWas: { en: 'You put the rug back as it was.', fr: 'Vous remettez le tapis comme il était.' },
  },
}

/** Before the first lamp. The bird sits there from the beginning, for everybody to see. */
export const OPENING = {
  cart: {
    en: 'A water cart has tipped over backwards, and its barrel sits in the mouth of the spring like a cork in a bottle. The pole of the cart is the bench on which the whole camp spends its evenings. Tonight it points at the stars, with twenty cushions on it and nobody on them. On the barrel sits a wagtail as big as a goose.',
    fr: 'Un chariot à eau a basculé en arrière, et son tonneau bouche la source comme un bouchon une bouteille. Son timon, c’est le banc où tout le campement passe ses soirées. Ce soir, il pointe vers les étoiles, avec vingt coussins et personne dessus. Sur le tonneau est perchée une bergeronnette grosse comme une oie.',
  },
  swing: {
    en: 'At the tip of the bench, in a loop of rope, hangs Kettle, the cook. Whenever she comes down, the barrel lifts by a finger and water squirts. Then up she goes again.',
    fr: 'Au bout du banc, dans une boucle de corde, pend Bouilloire, qui fait la cuisine. Dès qu’elle descend, le tonneau se soulève d’un doigt et l’eau jaillit. Puis la voilà qui remonte.',
  },
  kettle: { en: 'One person is not enough for this. I have tried being two.', fr: 'Une seule personne, cela ne suffit pas. J’ai essayé d’être deux.' },
  /** Why nobody sits there, for each set of rules. */
  why: [
    {
      en: 'Nobody else sits down, because nobody has a hand free. Crumb, the tall beast that drew the cart, has itching shins, and she has rubbed them on everything in the camp that stood upright. Out there in the dark people are holding up what nearly came down.',
      fr: 'Personne d’autre ne s’assied, car personne n’a les mains libres. Miette, la grande bête qui tirait le chariot, a les tibias qui la démangent, et elle s’est frottée contre tout ce qui tenait debout. Là-bas, dans le noir, des gens retiennent ce qui a failli tomber.',
    },
    {
      en: 'Nobody else sits down, because nobody has a hand free. Crumb, the tall beast that drew the cart, has itching shins, and she has rubbed them on every trunk in the camp, until none stood where it belonged. Out there in the dark people are carrying things they cannot see over.',
      fr: 'Personne d’autre ne s’assied, car personne n’a les mains libres. Miette, la grande bête qui tirait le chariot, a les tibias qui la démangent, et elle s’est frottée contre toutes les malles du campement : aucune n’est restée à sa place. Là-bas, dans le noir, des gens portent des choses qui leur cachent la vue.',
    },
  ],
  rope: {
    en: 'Snuffer, who is eight, has put a lantern at the foot of the first post. She cannot reach the rope that would pull it up.',
    fr: 'Éteignoir, huit ans, a posé une lanterne au pied du premier poteau. La corde qui la ferait monter est trop haute pour elle.',
  },
  snuffer: { en: 'I light, you pull. We tried it the other way round.', fr: 'J’allume, vous tirez. On a essayé dans l’autre sens.' },
} as const satisfies Record<string, Text | readonly Text[]>

export interface LessonWords {
  /** Snuffer goes first. {fine} has what is needed and calls, {stuck} has not. */
  shown: readonly Text[]
  /** The beast comes, for the first time and again. */
  first: Text
  again: Text
  /** Put right by Snuffer after a round: a hand that was missing, and one too many. */
  missing: Text
  needless: Text
  /** After the third go they do it together. */
  together: Text
}

const JARS: Text = {
  en: 'Beside the rope lie two jars. One is running out into the sand, and Snuffer stands it up. The other lies on two wedges, and small birds are drinking from it. She walks round that one. Then she sits down on a stone and waits.',
  fr: 'Près de la corde, il y a deux jarres. L’une se vide dans le sable : Éteignoir la redresse. L’autre est couchée sur deux cales, et de petits oiseaux y boivent : elle la contourne. Puis elle s’assied sur une pierre et attend.',
}

export const LESSON: readonly [LessonWords, LessonWords] = [
  {
    shown: [
      {
        en: 'In the light stand Straw and Egg Cup, holding up the fronts of their awnings with both hands. There is a stick under {whoseFine} awning, and {fine} waves a foot and calls, two notes. There is none under {whoseStuck}.',
        fr: 'Dans la lumière, Paille et Coquetier tiennent à deux mains le devant de leurs auvents. Sous celui {whoseFine}, il y a un bâton planté ; {fine} agite un pied et appelle, deux notes. Sous celui {whoseStuck}, il n’y en a pas.',
      },
      {
        en: 'Snuffer goes in with empty hands. She waves back and touches {whoseFine} sleeve: {fine} lets go for a moment, and the awning stays where it is. She touches {whoseStuck} sleeve: {stuck} lets go, and the awning comes down on a hat. She fetches a loose stick and holds it out. {stuck} sets it up, and two arms come down.',
        fr: 'Éteignoir y va les mains vides. Elle répond d’un signe et touche la manche {whoseFine} : {fine} lâche un instant, et l’auvent reste où il est. Elle touche la manche {whoseStuck} : {stuck} lâche, et l’auvent descend sur un chapeau. Elle va chercher un bâton et le tend. {stuck} le plante, et deux bras redescendent.',
      },
      JARS,
    ],
    first: {
      en: 'Now Crumb comes along. She walks right over both awnings, two legs before them and two behind, and rubs a shin on one stick, then on the other. Both fall. Straw and Egg Cup hold up their roofs again and fish for the sticks with one foot.',
      fr: 'Voilà Miette. Elle enjambe les deux auvents, deux pattes devant, deux derrière, et se frotte un tibia contre un bâton, puis contre l’autre. Les deux tombent. Paille et Coquetier retiennent de nouveau leur toit et cherchent les bâtons du bout du pied.',
    },
    again: { en: 'Crumb walks over both awnings once more. Snuffer ducks, the sticks fall, and two feet go fishing for them.', fr: 'Miette repasse par-dessus les auvents. Éteignoir baisse la tête, les bâtons tombent, et deux pieds repartent à leur recherche.' },
    missing: { en: 'Snuffer comes back and touches {whose} sleeve. The awning comes down on a hat. She holds out the stick that was missing.', fr: 'Éteignoir revient et touche la manche {whose}. L’auvent descend sur un chapeau. Elle tend le bâton qui manquait.' },
    needless: { en: 'Snuffer comes back and takes the second stick out from under {whose} roof. The awning stays where it is. She lays the stick back where it came from.', fr: 'Éteignoir revient et retire le deuxième bâton {whose}. L’auvent reste où il est. Elle repose le bâton là où il était.' },
    together: { en: 'This time Snuffer takes you along. You go to both together and touch their sleeves. Where an awning comes down, she holds out a stick. Where none does, she waves and walks on.', fr: 'Cette fois, Éteignoir vous emmène. Vous passez ensemble chez Paille et chez Coquetier et vous touchez les deux manches. Là où un auvent descend, elle tend un bâton. Là où rien ne bouge, elle fait un signe et continue.' },
  },
  {
    shown: [
      {
        en: 'In the light Straw and Egg Cup walk to and fro, each with a tower of empty jars that hides the way. A trunk stands beside {whoseFine} path; {fine} gets past it, waves a foot and calls, two notes. Another trunk stands in {whoseStuck} way.',
        fr: 'Dans la lumière, Paille et Coquetier vont et viennent avec des tours de jarres vides qui leur cachent la vue. Une malle se trouve à côté du chemin {whoseFine} ; {fine} passe, agite un pied et appelle, deux notes. Une autre malle barre le chemin {whoseStuck}.',
      },
      {
        en: 'Snuffer goes in with empty hands. She waves back and touches {whoseFine} sleeve: {fine} sets off once more and gets past the trunk. She touches {whoseStuck} sleeve: {stuck} sets off, bumps into the trunk, bows and lets it go first. Snuffer hauls the trunk away by its strap. {stuck} walks through and puts the jars down.',
        fr: 'Éteignoir y va les mains vides. Elle répond d’un signe et touche la manche {whoseFine} : {fine} repart et passe à côté de la malle. Elle touche la manche {whoseStuck} : {stuck} repart, se cogne à la malle, s’incline et lui cède le passage. Éteignoir tire la malle plus loin par sa sangle. {stuck} passe et pose les jarres.',
      },
      JARS,
    ],
    first: {
      en: 'Now Crumb comes along. She walks right over the two of them, two legs before them and two behind, and rubs a shin on one trunk, then on the other. Both trunks slide. Straw and Egg Cup pick up their jars again.',
      fr: 'Voilà Miette. Elle enjambe Paille et Coquetier, deux pattes devant, deux derrière, et se frotte un tibia contre une malle, puis contre l’autre. Les deux malles glissent. Paille et Coquetier reprennent leurs jarres.',
    },
    again: { en: 'Crumb walks over the two of them once more. Snuffer ducks, and the trunks slide.', fr: 'Miette repasse par-dessus tout le monde. Éteignoir baisse la tête, et les malles glissent.' },
    missing: { en: 'Snuffer comes back and touches {whose} sleeve. There is a bump and a bow. She hauls the trunk out of the way.', fr: 'Éteignoir revient et touche la manche {whose}. Un choc, une révérence. Elle tire la malle hors du chemin.' },
    needless: { en: 'Snuffer comes back, pushes {whose} trunk to where it stood and touches a sleeve. There is no bump. She leaves the trunk there.', fr: 'Éteignoir revient, repousse la malle {whose} là où elle était et touche une manche. Aucun choc. Elle laisse la malle là.' },
    together: { en: 'This time Snuffer takes you along. You go to both together and touch their sleeves. Where there is a bump, she hauls the trunk away. Where there is none, she waves and walks on.', fr: 'Cette fois, Éteignoir vous emmène. Vous passez ensemble près de Paille et près de Coquetier et vous touchez les deux manches. Là où il y a un choc, elle tire la malle plus loin. Là où il n’y en a pas, elle fait un signe et continue.' },
  },
]

/** The practice is over. */
export const ENOUGH: Text = {
  en: 'Crumb has had enough. She goes back to her milestone by the road, and tonight she will not rub against anything any more. Snuffer runs on and lights the next lantern.',
  fr: 'Miette en a assez. Elle retourne à sa borne, au bord de la route, et ce soir elle ne se frottera plus à rien. Éteignoir court allumer la lanterne suivante.',
}

/** For whoever has been here before. */
export const AGAIN: Text = {
  en: 'The barrel is stuck in the spring again, because the wool has grown back, and the itch with it. The lamp on the road is burning already, and Straw and Egg Cup are on their way to the bench. Snuffer runs on and lights the next lantern.',
  fr: 'Le tonneau bouche de nouveau la source, car la laine a repoussé, et la démangeaison avec. La lampe de la route brûle déjà, et Paille et Coquetier sont en chemin vers le banc. Éteignoir court allumer la lanterne suivante.',
}

/** What happens on the bench as each lamp goes up: {a} and {b} stood under the one before. The same whatever became of them there. */
export const BENCH: readonly Text[] = [
  { en: 'Behind you {a} and {b} climb onto the bench. It dips, the barrel jumps, and water squirts higher than their hats. Then it comes to rest, one notch lower.', fr: 'Derrière vous, {a} et {b} grimpent sur le banc. Il s’abaisse, le tonneau tressaute, et l’eau jaillit plus haut que les chapeaux. Puis tout se calme, un cran plus bas.' },
  { en: '{a} and {b} come along and sit down back to back. The bench comes down a notch. Water drips from under the barrel.', fr: '{a} et {b} viennent s’asseoir dos à dos. Le banc descend d’un cran. L’eau goutte sous le tonneau.' },
  { en: '{a} and {b} come along and sit down. Six people hum the same tune and swing their legs to it.', fr: '{a} et {b} viennent s’asseoir. Six personnes fredonnent le même air et balancent les jambes en mesure.' },
  { en: '{a} and {b} come along and hop up, and all the hats hop with them. The drip has become a trickle.', fr: '{a} et {b} arrivent et sautent sur le banc, et tous les chapeaux sautent avec. Les gouttes sont devenues un filet d’eau.' },
  { en: '{a} and {b} come along and sit down. The bench is half full. On the barrel the wagtail turns round once and goes on wagging.', fr: '{a} et {b} viennent s’asseoir. Le banc est à moitié plein. Sur le tonneau, la bergeronnette fait un tour sur elle-même et recommence à hocher la queue.' },
  { en: '{a} and {b} come along and sit down, and Kettle, in her loop, feels the ground under her feet. She climbs out and puts the pot on.', fr: '{a} et {b} viennent s’asseoir, et Bouilloire, dans sa boucle, sent le sol sous ses pieds. Elle en sort et met la marmite sur le feu.' },
  { en: '{a} and {b} come along and sit down. The water runs now, and the pot smells of lentils.', fr: '{a} et {b} viennent s’asseoir. L’eau coule, à présent, et la marmite sent les lentilles.' },
  { en: '{a} and {b} come along and sit down. Four cushions are left. The tip of the bench is hardly higher than a table now.', fr: '{a} et {b} viennent s’asseoir. Il reste quatre coussins. Le bout du banc n’est plus guère plus haut qu’une table.' },
]

/** Trying the bench, for its own sake. {name} is whoever sat down last. */
export const TOY: readonly Text[] = [
  { en: 'You hop up beside {name}. The bench dips, and water squirts from under the barrel. You get up, and the bench rises again.', fr: 'Vous sautez sur le banc, à côté {whose}. Il s’abaisse, et l’eau jaillit sous le tonneau. Vous vous levez, et il remonte.' },
  { en: 'This time you take a run. The water squirts as high as the lamps, and all the hats hop.', fr: 'Cette fois, vous prenez de l’élan. L’eau jaillit à hauteur des lampes, et tous les chapeaux sautent.' },
]

/** After the eighth lamp. */
export const LAST: Text = {
  en: 'No other lantern is waiting. Snuffer has climbed up beside the tip of the bench and pats the cushion on the other side.',
  fr: 'Il n’y a plus d’autre lanterne. Éteignoir a grimpé au bout du banc et tapote le coussin d’en face.',
}

/** The end. Nothing counts any more. */
export const ENDING = {
  level: { en: '{a} and {b} are the last to come. All twenty cushions are taken, and the bench is level, as it was this morning. The humming stops. Nothing happens.', fr: '{a} et {b} arrivent en dernier. Les vingt coussins sont pris, et le banc est droit, comme ce matin. On cesse de fredonner. Il ne se passe rien.' },
  bird: { en: 'All heads turn to the barrel. There sits the wagtail. She has been sitting there all evening, on the wrong side. She thinks about it. Then she flies the whole length of the bench, over all the hats, and settles on the tip.', fr: 'Toutes les têtes se tournent vers le tonneau. La bergeronnette est dessus. Elle y est depuis le début de la soirée, du mauvais côté. Elle réfléchit. Puis elle vole tout le long du banc, au-dessus des chapeaux, et se pose au bout.' },
  water: { en: 'A gurgle, and the barrel comes out like a cork. The water rises as high as the lamps, falls back and fills the basin up to its rim. Twenty pairs of feet are in it.', fr: 'Un gargouillis, et le tonneau saute comme un bouchon. L’eau monte à hauteur des lampes, retombe et remplit le bassin jusqu’au bord. Vingt paires de pieds trempent dedans.' },
  bath: { en: 'Crumb comes walking between the lamps, steps over everybody, folds her legs and sits down in a pool that is much too small for her. It runs over all the way round, down to the trough by the road. She shuts her eyes.', fr: 'Miette arrive entre les lampes, enjambe tout le monde, plie les pattes et s’installe dans un bassin bien trop petit pour elle. Il déborde de tous les côtés, jusqu’à l’abreuvoir au bord de la route. Elle ferme les yeux.' },
  /** They sit back to back, so half of them see it. */
  talk: [
    { en: 'What is she doing?', fr: 'Qu’est-ce qu’elle fait ?' },
    { en: 'Sitting.', fr: 'Elle est assise.' },
    { en: 'And now?', fr: 'Et maintenant ?' },
  ],
  custom: { en: 'Then those who stood under the lamps act out what happened to them tonight, hat and all, and stop at the difficult moment. That is the custom here.', fr: 'Puis les gens des lampes rejouent ce qui leur est arrivé ce soir, chapeau compris, et s’arrêtent au moment difficile. C’est la coutume ici.' },
  /** What one of them says, for each set of rules: whoever held the washing line, or met a trunk. */
  tale: [
    { en: 'The sock is dry by now.', fr: 'Depuis le temps, la chaussette est sèche.' },
    { en: 'I met somebody very polite tonight. For two hours they let me go first.', fr: 'Ce soir, j’ai rencontré quelqu’un de très poli. Pendant deux heures, il m’a cédé le passage.' },
  ],
  kettle: { en: 'The fire is low. Whoever spoke last puts the wood on. I believe that is you.', fr: 'Le feu baisse. Qui a parlé en dernier remet du bois. Je crois que c’est vous.' },
} as const satisfies Record<string, Text | readonly Text[]>
