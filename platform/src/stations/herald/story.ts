import type { Text } from '@/i18n/text'
import type { Doubt, Kind, Lost, Which } from './road'

/**
 * What people on the ledges say, and the words for what lies about there. In the world none of this has to be
 * read: a slab tips, a hat has a bite in it. The page without a world tells it in words.
 */

/** Everything there is to say about one of the five things that stop people. {one} is one of the three that look alike. */
export interface Words {
  /** Heading of its bay. */
  bay: Text
  /** What one sees before anybody has said anything, and whom one of the three will stop. */
  sight: Text
  /** The same with what helps, in few words, for whoever has met it on the ledge below. */
  brief: Text
  one: Text
  /** What such people have with them. */
  carried: Text
  /** What helps: how it waits there, as somebody sees it for the first time, as one speaks of it afterwards. */
  leans: Text
  thing: Text
  theThing: Text
  /** Where it is while nobody has laid it down, and where it is then. */
  away: Text
  lies: Text
  /** It happens again: to whoever still has on them what was caught, or under the hand of whoever lost something. */
  moves: Text
  stirs: Text
  /** What can be seen from then on. */
  trace: Text
  /** What is on those it was caught by. */
  mark: Text
  /** A family that sits looks as if it had this; and when it gets up, the thing was something else, or belongs to the house. */
  seated: Text
  revealed: Text
  stays: Text
  /** The same for what helps: it belongs to the camp. */
  camp: Text
  /** What the road does to a family. */
  helped: Text
  caught: Text
  delayed: Text
}

export const WORDS: Record<Kind, Words> = {
  slab: {
    bay: { en: 'Slabs', fr: 'Dalles' },
    sight: { en: 'Three slabs lie across the path, all alike. One of them tips as soon as a cart rolls over it.', fr: 'Trois dalles en travers du chemin, toutes pareilles. L’une d’elles bascule dès qu’une charrette passe dessus.' },
    brief: { en: 'Three slabs, all alike. One of them tips under every cart. Against the wall, an old door.', fr: 'Trois dalles toutes pareilles, dont une qui bascule sous les charrettes. Contre le mur, une vieille porte.' },
    one: { en: 'slab', fr: 'la dalle' },
    carried: { en: 'a cart', fr: 'une charrette' },
    leans: { en: 'An old door leans against the wall. It would cover one slab.', fr: 'Contre le mur, une vieille porte : de quoi couvrir une dalle.' },
    thing: { en: 'an old door', fr: 'une vieille porte' },
    theThing: { en: 'the door', fr: 'la porte' },
    away: { en: 'at the wall', fr: 'contre le mur' },
    lies: { en: 'the door over {one}', fr: 'la porte sur {one}' },
    moves: { en: 'The cart rolls over all three, and {one} tips. Sand puffs up, and it swings back.', fr: 'La charrette passe sur les trois, et {one} bascule. Un nuage de sable, et tout se remet en place.' },
    stirs: { en: 'Under the hand, {one} tips.', fr: 'Sous la main, {one} bascule.' },
    trace: { en: 'Since then, {one} lies crooked.', fr: 'Depuis, {one} est de travers.' },
    mark: { en: 'a cart tied up with string', fr: 'une charrette rafistolée à la ficelle' },
    seated: { en: 'a cart', fr: 'une charrette' },
    revealed: { en: 'The table has wheels: it is a cart, and it comes along.', fr: 'La table a des roues : c’est une charrette, et elle vient aussi.' },
    stays: { en: 'The cart stays where it is. It belongs to the house.', fr: 'La charrette reste là. Elle appartient à la maison.' },
    camp: { en: 'The door stays where it is. It is the table of the house.', fr: 'La porte reste là. C’est la table de la maison.' },
    helped: { en: 'The cart rolls over the door as if it had always been there.', fr: 'La charrette roule sur la porte comme si elle avait toujours été là.' },
    caught: { en: 'A slab tips under the cart.', fr: 'Une dalle bascule sous la charrette.' },
    delayed: { en: 'A door lies on the road. They knock, and wait.', fr: 'Une porte est posée sur le chemin. On frappe, on attend.' },
  },
  thorns: {
    bay: { en: 'Drifts', fr: 'Langues de sable' },
    sight: { en: 'Three low drifts of sand lie across the path, all alike. Under one of them are thorns, and they hold on to a long train.', fr: 'Trois langues de sable en travers du chemin, toutes pareilles. Sous l’une d’elles, il y a des épines, et elles retiennent les longues traînes.' },
    brief: { en: 'Three drifts of sand, all alike. The thorns under one of them hold on to every long train. Against the wall, a rolled-up rug.', fr: 'Trois langues de sable toutes pareilles, dont une pleine d’épines qui retiennent les longues traînes. Contre le mur, un tapis roulé.' },
    one: { en: 'drift', fr: 'la langue de sable' },
    carried: { en: 'a dress with a long train', fr: 'une robe à longue traîne' },
    leans: { en: 'A rolled-up rug leans against the wall. It would cover one drift.', fr: 'Contre le mur, un tapis roulé : de quoi couvrir une langue de sable.' },
    thing: { en: 'a rug', fr: 'un tapis' },
    theThing: { en: 'the rug', fr: 'le tapis' },
    away: { en: 'at the wall', fr: 'contre le mur' },
    lies: { en: 'the rug over {one}', fr: 'le tapis sur {one}' },
    moves: { en: 'The train drags over all three, and {one} holds on to it. A pull, and a strip stays behind.', fr: 'La traîne passe sur les trois, et {one} la retient. On tire, et un morceau y reste.' },
    stirs: { en: 'In {one} the hand finds thorns.', fr: 'Dans {one}, la main trouve des épines.' },
    trace: { en: 'Since then, thorns stick out of {one}.', fr: 'Depuis, des épines dépassent de {one}.' },
    mark: { en: 'a long train full of thorns', fr: 'une longue traîne pleine d’épines' },
    seated: { en: 'a long cloth that trails on the ground', fr: 'une longue étoffe qui traîne par terre' },
    revealed: { en: 'A cushion unrolls: it is the long train of a dress, and it comes along.', fr: 'Un coussin se déroule : c’est la longue traîne d’une robe, et elle vient aussi.' },
    stays: { en: 'The long cloth stays where it is. It is the tablecloth.', fr: 'La longue étoffe reste là. C’est la nappe.' },
    camp: { en: 'The rug stays where it is. It lies before the door of the house.', fr: 'Le tapis reste là. C’est le paillasson de la maison.' },
    helped: { en: 'The train slides over the rug without a rustle.', fr: 'La traîne glisse sur le tapis sans un froissement.' },
    caught: { en: 'The train hangs in the thorns.', fr: 'La traîne reste prise dans les épines.' },
    delayed: { en: 'A rug lies on the road. They take off their boots, cross it, and put them on again.', fr: 'Un tapis est déroulé sur le chemin. On retire ses bottes, on traverse, on les remet.' },
  },
  donkey: {
    bay: { en: 'Holes in the wall', fr: 'Trous dans le mur' },
    sight: { en: 'Three dark holes in the wall, straw before each. In one of them lives a donkey who eats straw hats.', fr: 'Trois trous noirs dans le mur, de la paille devant chacun. Dans l’un d’eux habite un âne qui mange les chapeaux de paille.' },
    brief: { en: 'Three dark holes in the wall, and a donkey in one of them who eats every straw hat. On the bench, a bunch of carrots.', fr: 'Trois trous noirs dans le mur, et dans l’un d’eux un âne qui mange les chapeaux de paille. Sur le banc, une botte de carottes.' },
    one: { en: 'hole', fr: 'le trou' },
    carried: { en: 'a straw hat as wide as a table', fr: 'un chapeau de paille large comme une table' },
    leans: { en: 'A bunch of carrots lies on the bench. It would keep a donkey busy.', fr: 'Sur le banc, une botte de carottes : de quoi occuper un âne.' },
    thing: { en: 'a bunch of carrots', fr: 'une botte de carottes' },
    theThing: { en: 'the carrots', fr: 'les carottes' },
    away: { en: 'on the bench', fr: 'sur le banc' },
    lies: { en: 'the carrots in {one}', fr: 'les carottes dans {one}' },
    moves: { en: 'The hat goes past all three. Out of {one} comes a head, takes a bite, and is gone.', fr: 'Le chapeau passe devant les trois. Une tête sort par {one}, prend une bouchée, et disparaît.' },
    stirs: { en: 'Out of {one} comes a nose and sniffs at the hand.', fr: 'Un museau sort par {one} et flaire la main.' },
    trace: { en: 'Since then, straw hangs out of {one}.', fr: 'Depuis, de la paille pend par {one}.' },
    mark: { en: 'a bitten straw hat', fr: 'un chapeau de paille mordu' },
    seated: { en: 'a straw hat as wide as a table', fr: 'un chapeau de paille large comme une table' },
    revealed: { en: 'The straw lid of the oven goes on somebody’s head: it is a hat.', fr: 'Le couvercle de paille du four va sur une tête : c’est un chapeau.' },
    stays: { en: 'The straw hat stays where it is, on the scarecrow.', fr: 'Le chapeau de paille reste là, sur l’épouvantail.' },
    camp: { en: 'The carrots stay where they are, in a vase.', fr: 'Les carottes restent là, dans un vase.' },
    helped: { en: 'The donkey has carrots, and does not look at the hat.', fr: 'L’âne a des carottes, et ne regarde pas le chapeau.' },
    caught: { en: 'The donkey takes a bite of the hat.', fr: 'L’âne prend une bouchée du chapeau.' },
    delayed: { en: 'The donkey eats the carrots one after the other, in front of everybody.', fr: 'L’âne mange les carottes l’une après l’autre, devant tout le monde.' },
  },
  awning: {
    bay: { en: 'Awnings', fr: 'Toiles tendues' },
    sight: { en: 'Three awnings hang over the path, a little sand trickling from each. One of them empties itself as soon as a tall stack of dishes touches it.', fr: 'Trois toiles tendues au-dessus du chemin, un filet de sable sous chacune. L’une d’elles se vide dès qu’une haute pile de plats la touche.' },
    brief: { en: 'Three awnings, all alike. One of them empties its sand into every tall stack of dishes. Against the wall, a forked pole.', fr: 'Trois toiles toutes pareilles, dont une qui vide son sable dans les hautes piles de plats. Contre le mur, une perche fourchue.' },
    one: { en: 'awning', fr: 'la toile' },
    carried: { en: 'a stack of dishes taller than anybody', fr: 'une pile de plats plus haute que tout le monde' },
    leans: { en: 'A forked pole leans against the wall. It would hold up one awning.', fr: 'Contre le mur, une perche fourchue : de quoi relever une toile.' },
    thing: { en: 'a forked pole', fr: 'une perche fourchue' },
    theThing: { en: 'the pole', fr: 'la perche' },
    away: { en: 'at the wall', fr: 'contre le mur' },
    lies: { en: 'the pole under {one}', fr: 'la perche sous {one}' },
    moves: { en: 'The dishes pass under all three and bump into {one}. A bucketful of sand comes down.', fr: 'Les plats passent sous les trois et touchent {one}. Il en tombe un plein seau de sable.' },
    stirs: { en: 'At a touch, {one} lets down a bucketful of sand.', fr: 'Dès qu’on y touche, {one} lâche un plein seau de sable.' },
    trace: { en: 'Since then, {one} hangs askew over a heap of sand.', fr: 'Depuis, {one} pend de travers au-dessus d’un tas de sable.' },
    mark: { en: 'a stack of dishes full of sand', fr: 'une pile de plats pleins de sable' },
    seated: { en: 'a stack of dishes taller than anybody', fr: 'une pile de plats plus haute que tout le monde' },
    revealed: { en: 'What some of them sat on is a stack of dishes, and goes on somebody’s back.', fr: 'Ce qui servait de siège, c’est une pile de plats, et elle va sur un dos.' },
    stays: { en: 'The stack of dishes goes back on its shelf.', fr: 'La pile de plats retourne sur son étagère.' },
    camp: { en: 'The pole stays where it is, under the washing line.', fr: 'La perche reste là, sous la corde à linge.' },
    helped: { en: 'The dishes pass under the awning, and nothing touches them.', fr: 'Les plats passent sous la toile, et rien ne les touche.' },
    caught: { en: 'The awning empties itself into the dishes.', fr: 'La toile se vide dans les plats.' },
    delayed: { en: 'The first one walks into the pole, and they go on under the cloth like one animal.', fr: 'Quelqu’un se cogne à la perche, et tous continuent sous la toile comme un seul animal.' },
  },
  moths: {
    bay: { en: 'Cracks in the wall', fr: 'Fentes dans le mur' },
    sight: { en: 'Three cracks in the wall, a few moths on each. In one of them sits a whole swarm, and it puts out every lamp.', fr: 'Trois fentes dans le mur, quelques papillons de nuit sur chacune. Dans l’une d’elles, il y en a tout un nuage, qui éteint les lampes.' },
    brief: { en: 'Three cracks in the wall, and a whole swarm of moths in one of them that puts out every lamp. On the bench, an old lantern without a light.', fr: 'Trois fentes dans le mur, et dans l’une d’elles tout un nuage de papillons de nuit qui éteint les lampes. Sur le banc, une vieille lanterne éteinte.' },
    one: { en: 'crack', fr: 'la fente' },
    carried: { en: 'a lamp burning on a stick', fr: 'une lampe allumée au bout d’un bâton' },
    leans: { en: 'An old lantern stands on the bench, unlit. Moths would like it better than a lamp.', fr: 'Sur le banc, une vieille lanterne éteinte : de quoi attirer des papillons de nuit.' },
    thing: { en: 'an old lantern', fr: 'une vieille lanterne' },
    theThing: { en: 'the lantern', fr: 'la lanterne' },
    away: { en: 'on the bench', fr: 'sur le banc' },
    lies: { en: 'the lantern beside {one}', fr: 'la lanterne près de {one}' },
    moves: { en: 'The lamp is lit and goes past all three. A brown cloud comes out of {one}, and the lamp is dark.', fr: 'On rallume la lampe, et elle passe devant les trois. Un nuage brun sort par {one}, et il fait noir.' },
    stirs: { en: 'Out of {one} come moths, all over the hand.', fr: 'Des papillons de nuit sortent par {one} et lui couvrent la main.' },
    trace: { en: 'Since then, moths sit thick along {one}.', fr: 'Depuis, les papillons de nuit se serrent le long de {one}.' },
    mark: { en: 'a dead lamp and a coat full of holes', fr: 'une lampe éteinte et un manteau troué' },
    seated: { en: 'a lamp burning on a stick', fr: 'une lampe allumée au bout d’un bâton' },
    revealed: { en: 'From under the blanket comes a lamp, already burning.', fr: 'De sous la couverture sort une lampe, déjà allumée.' },
    stays: { en: 'The lamp goes back over the door of the house.', fr: 'La lampe retourne au-dessus de la porte de la maison.' },
    camp: { en: 'The lantern stays where it is, over the door of the house.', fr: 'La lanterne reste là, au-dessus de la porte de la maison.' },
    helped: { en: 'The moths go to the lantern, and the lamp burns on.', fr: 'Les papillons de nuit vont à la lanterne, et la lampe continue de brûler.' },
    caught: { en: 'The moths put out the lamp.', fr: 'Les papillons de nuit éteignent la lampe.' },
    delayed: { en: 'They would like to light the lantern, and go through all their pockets.', fr: 'On voudrait allumer la lanterne, et on fouille toutes les poches.' },
  },
}

/** Several sentences in one breath. */
export const sentences = (...parts: readonly Text[]): Text => ({ en: parts.map((x) => x.en).join(' '), fr: parts.map((x) => x.fr).join(' ') })

const upper = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

/** The beginning of a sentence or of a label. */
export const capital = ({ en, fr }: Text): Text => ({ en: upper(en), fr: upper(fr) })

const SIDES: Record<Which, Text> = {
  0: { en: 'left-hand', fr: 'de gauche' },
  1: { en: 'middle', fr: 'du milieu' },
  2: { en: 'right-hand', fr: 'de droite' },
}

/** One of the three that look alike: the left-hand slab, « la dalle de gauche ». Never the right slab, which could be the correct one. */
export function oneOf(kind: Kind, which: Which): Text {
  const { one } = WORDS[kind]
  return { en: `the ${SIDES[which].en} ${one.en}`, fr: `${one.fr} ${SIDES[which].fr}` }
}

/** Where somebody stands who tells about it: beside the left-hand slab, « à côté de la dalle de gauche », « à côté du trou de gauche ». */
export function beside(kind: Kind, which: Which): Text {
  const { en, fr } = oneOf(kind, which)
  return { en: `beside ${en}`, fr: `à côté de ${fr}`.replace(' de le ', ' du ') }
}

/** What people lost on the way in the second set of rules: as it lies on the bench, on whom it is missing, and how it finds its way back. */
export const LOSSES: Record<Lost, { bench: Text; mark: Text; back: Text }> = {
  boot: { bench: { en: 'a high boot', fr: 'une botte haute' }, mark: { en: 'only one boot', fr: 'une seule botte' }, back: { en: 'The boot goes back on its foot.', fr: 'La botte retrouve son pied.' } },
  sleeve: { bench: { en: 'a sleeve', fr: 'une manche' }, mark: { en: 'only one sleeve', fr: 'une seule manche' }, back: { en: 'The sleeve goes back on its arm.', fr: 'La manche retrouve son bras.' } },
  cape: { bench: { en: 'one half of a cape', fr: 'une moitié de cape' }, mark: { en: 'only half a cape', fr: 'une cape coupée en deux' }, back: { en: 'The two halves of the cape are one again.', fr: 'Les deux moitiés de la cape n’en font plus qu’une.' } },
  ear: { bench: { en: 'a long ear made of cloth', fr: 'une longue oreille en tissu' }, mark: { en: 'a cap that has only one ear', fr: 'un bonnet à une seule oreille' }, back: { en: 'The cap has two ears again.', fr: 'Le bonnet a de nouveau ses deux oreilles.' } },
  bag: { bench: { en: 'a travelling bag', fr: 'un sac de voyage' }, mark: { en: 'a bag on one side only', fr: 'un sac d’un seul côté' }, back: { en: 'The bags hang on both sides again.', fr: 'Il y a de nouveau un sac de chaque côté.' } },
}

/** Somebody on a bench. What was caught, age and size are dealt independently of one another. */
export interface Someone {
  id: string
  a: Text
  the: Text
}

export const PEOPLE: readonly Someone[] = [
  { id: 'old-man', a: { en: 'an old man', fr: 'un vieil homme' }, the: { en: 'the old man', fr: 'le vieil homme' } },
  { id: 'girl', a: { en: 'a little girl', fr: 'une petite fille' }, the: { en: 'the little girl', fr: 'la petite fille' } },
  { id: 'tall-woman', a: { en: 'a tall woman', fr: 'une grande femme' }, the: { en: 'the tall woman', fr: 'la grande femme' } },
  { id: 'boy', a: { en: 'a little boy', fr: 'un petit garçon' }, the: { en: 'the little boy', fr: 'le petit garçon' } },
  { id: 'bald-man', a: { en: 'a bald man', fr: 'un homme chauve' }, the: { en: 'the bald man', fr: 'l’homme chauve' } },
  { id: 'old-woman', a: { en: 'an old woman', fr: 'une vieille dame' }, the: { en: 'the old woman', fr: 'la vieille dame' } },
  { id: 'young-man', a: { en: 'a young man', fr: 'un jeune homme' }, the: { en: 'the young man', fr: 'le jeune homme' } },
  { id: 'young-woman', a: { en: 'a young woman', fr: 'une jeune femme' }, the: { en: 'the young woman', fr: 'la jeune femme' } },
  { id: 'short-man', a: { en: 'a short man', fr: 'un petit monsieur' }, the: { en: 'the short man', fr: 'le petit monsieur' } },
  { id: 'red-haired-woman', a: { en: 'a red-haired woman', fr: 'une femme rousse' }, the: { en: 'the red-haired woman', fr: 'la femme rousse' } },
  { id: 'bearded-man', a: { en: 'a bearded man', fr: 'un homme barbu' }, the: { en: 'the bearded man', fr: 'l’homme barbu' } },
  { id: 'short-woman', a: { en: 'a short woman', fr: 'une petite dame' }, the: { en: 'the short woman', fr: 'la petite dame' } },
  { id: 'tall-man', a: { en: 'a tall man', fr: 'un grand monsieur' }, the: { en: 'the tall man', fr: 'le grand monsieur' } },
  { id: 'red-haired-boy', a: { en: 'a red-haired boy', fr: 'un garçon roux' }, the: { en: 'the red-haired boy', fr: 'le garçon roux' } },
  { id: 'curly-girl', a: { en: 'a curly-haired girl', fr: 'une fille aux cheveux frisés' }, the: { en: 'the curly-haired girl', fr: 'la fille aux cheveux frisés' } },
]

/** Told by whoever was not there, and told very well. It grows from ledge to ledge. */
export const TALES: Record<Kind, readonly [Text, Text, Text]> = {
  slab: [
    { en: 'It went up like the lid of a pot. A whole cart, standing on one wheel.', fr: 'Elle s’est levée comme le couvercle d’une marmite. Toute une charrette, debout sur une roue.' },
    { en: 'The cart went up higher than my head. One spoon came down a ledge further on.', fr: 'La charrette est montée plus haut que ma tête. Une cuillère est retombée une corniche plus loin.' },
    { en: 'The cart turned over in the air. There was time to wave.', fr: 'La charrette a fait un tour en l’air. On a eu le temps de se faire signe.' },
  ],
  thorns: [
    { en: 'They had the train by its hem and would not let go. Down in the yard one could hear it tear.', fr: 'Elles tenaient la traîne par l’ourlet, et ne lâchaient plus. On l’a entendue craquer jusque dans la cour.' },
    { en: 'Everybody pulled. The train got longer, and the thorns stayed where they were.', fr: 'Tout le monde tirait. La traîne s’allongeait, et les épines ne bougeaient pas.' },
    { en: 'The dress went in as silk and came out as lace.', fr: 'La robe y est entrée en soie, elle en est ressortie en dentelle.' },
  ],
  donkey: [
    { en: 'A head as big as a bucket. One bite, and the hat had a window.', fr: 'Une tête grosse comme un seau. Une bouchée, et le chapeau avait une fenêtre.' },
    { en: 'A head as big as a wardrobe. He took the hat for a biscuit.', fr: 'Une tête grosse comme une armoire. Il a pris le chapeau pour un biscuit.' },
    { en: 'A head as big as the house. He looked at the oven too, and thought it over.', fr: 'Une tête grosse comme la maison. Il a regardé le four aussi, et il a réfléchi.' },
  ],
  awning: [
    { en: 'A bucketful, straight into the dishes. They had sand with everything, for days.', fr: 'Un plein seau, droit dans les plats. Il y a eu du sable à tous les repas, pendant des jours.' },
    { en: 'Half a dune came down. The dishes were dug out with a soup spoon.', fr: 'Une demi-dune est tombée. On a déterré les plats à la cuillère à soupe.' },
    { en: 'The whole desert was in it. They still have not found the top dish.', fr: 'Tout le désert était dedans. Le plat du dessus, on le cherche encore.' },
  ],
  moths: [
    { en: 'A brown cloud, and then it was night. The rest of the way they felt along the wall.', fr: 'Un nuage brun, et il a fait nuit. Le reste du chemin s’est fait à tâtons.' },
    { en: 'So many that the lamp went out from sheer surprise. Then they began on the coat.', fr: 'Il y en avait tant que la lampe s’est éteinte de surprise. Ensuite, ils se sont mis au manteau.' },
    { en: 'They put out the lamp, ate the coat, and sat down on the buttons.', fr: 'Ils ont éteint la lampe, mangé le manteau, et se sont posés sur les boutons.' },
  ],
}

/** Whoever was there says little, and then shows it. */
export const THERE: Record<Kind, Text> = {
  slab: { en: 'Here. It says nothing at all, until you stand on it.', fr: 'Ici. Elle ne dit rien du tout, tant qu’on n’est pas dessus.' },
  thorns: { en: 'Here. From above it is only sand.', fr: 'Ici. Vu d’en haut, ce n’est que du sable.' },
  donkey: { en: 'Here. He is asleep. He is always asleep, until he is not.', fr: 'Ici. Il dort. Il dort toujours, jusqu’au moment où il ne dort plus.' },
  awning: { en: 'Here. It holds more than one would think.', fr: 'Ici. Elle en contient plus qu’on ne croit.' },
  moths: { en: 'Here. They are very polite, as long as it is dark.', fr: 'Ici. Ils sont très polis, tant qu’il fait noir.' },
}

/** How a story from hearsay ends. A ledge may hold four of a kind, so there are four of each. */
export const ENDS: Record<Doubt, readonly [Text, Text, Text, Text]> = {
  heard: [
    { en: 'It did not happen to me, mind. It happened to somebody over there.', fr: 'Ce n’est pas à moi que c’est arrivé, remarquez. C’est à quelqu’un, là-bas.' },
    { en: 'I was asleep, to tell the truth. I have it from over there.', fr: 'Moi, je dormais, à vrai dire. Je le tiens de quelqu’un, là-bas.' },
    { en: 'I tell it better than the one it happened to, who sits over there, you see.', fr: 'Je le raconte mieux que la personne à qui c’est arrivé. Elle est assise là-bas, vous voyez.' },
    { en: 'Word for word as I heard it, from somebody over there.', fr: 'Mot pour mot comme on me l’a dit, là-bas.' },
  ],
  sure: [
    { en: 'It was here. Everybody knows that.', fr: 'C’était ici. Tout le monde le sait.' },
    { en: 'Here, and nowhere else.', fr: 'Ici, et nulle part ailleurs.' },
    { en: 'It was here. I would stake my soufflé on it.', fr: 'C’était ici. J’en mettrais mon soufflé au feu.' },
    { en: 'Here. It could not have been anywhere else.', fr: 'Ici. Ça ne pouvait pas être ailleurs.' },
  ],
  quarrel: [
    { en: 'It was here, and I will say it again.', fr: 'C’était ici, et je le redirai.' },
    { en: 'Here. Whatever anybody else may tell you.', fr: 'Ici. Quoi qu’on puisse vous raconter d’autre.' },
    { en: 'It was here. Some people never listen.', fr: 'C’était ici. Il y a des gens qui n’écoutent jamais.' },
    { en: 'Here, as I have been saying all week.', fr: 'Ici, comme je le dis depuis une semaine.' },
  ],
}

/** What a neighbour says to that, beside another of the three. */
export const RIVALS: readonly [Text, Text, Text, Text] = [
  { en: 'Certainly not. It was here.', fr: 'Certainement pas. C’était ici.' },
  { en: 'With all due respect, here.', fr: 'Sauf votre respect, c’était ici.' },
  { en: 'Here. I have it from somebody who knows.', fr: 'Ici. Je le tiens de quelqu’un qui sait.' },
  { en: 'Here, and I am not even raising my voice.', fr: 'Ici, et je n’élève même pas la voix.' },
]

/** They run the lane before the cliff. */
export const ENVELOPE: Text = { en: 'Envelope', fr: 'Enveloppe' }

export const SAY = {
  welcome: { en: 'Come in, leave the wind outside. Nothing here will stop you. It stops the others.', fr: 'Entrez, laissez le vent dehors. Ici, rien ne vous arrêtera. Les autres, si.' },
  souffle: { en: 'After so many years one does not come with empty hands. A soufflé can do anything but wait.', fr: 'Après tant d’années, on ne vient pas les mains vides. Un soufflé sait tout faire, sauf attendre.' },
  yours: { en: 'Now you. Napkin comes next, and she will not walk like Corkscrew.', fr: 'À vous. La prochaine, c’est Serviette, et elle ne passera pas comme Tire-bouchon.' },
  /** The man who was not there, at the practice. */
  thorns: { en: 'Thorns as long as my arm. They had the train, and they would have had me too.', fr: 'Des épines longues comme le bras. Elles tenaient la traîne, et pour un peu elles me tenaient aussi.' },
  /** After a go that did not show it. */
  look: { en: 'Look at what goes with her once she stands. And find whoever was there: one can see it on them.', fr: 'Regardez ce qui part avec elle quand elle est debout. Et cherchez la personne qui y était : cela se voit sur elle.' },
  lucky: { en: 'She came through. But nobody had shown you the drift, and luck does not last three ledges. Once more.', fr: 'Elle est passée. Mais personne ne vous avait montré l’endroit, et la chance ne tient pas sur trois corniches. Encore une fois.' },
  letMe: { en: 'Let me. I ask whoever was there, I lay the rug where it was shown, and the door goes to the wall. There.', fr: 'Laissez-moi faire. Je demande à la personne qui y était, je déroule le tapis là où elle me le montre, et la porte retourne au mur. Voilà.' },
  nod: { en: 'You could simply tell them. They would nod. Nobody can walk over a nod.', fr: 'Vous pourriez simplement le leur dire. Ils hocheraient la tête. Personne ne marche sur un hochement de tête.' },
  wheel: { en: 'Three families shut the water off together, and each took home a third of the wheel. It has worked very well.', fr: 'Trois familles ont fermé l’eau ensemble, et chacune a emporté un tiers de la roue. Ça a très bien marché.' },
  asAlways: { en: 'You know how it goes. Five who tell, one family that comes, and a rope at the end.', fr: 'Vous connaissez. Cinq personnes qui racontent, une famille qui passe, et une corde pour finir.' },
  asleep: { en: 'People who have told their story sleep well. Look at them.', fr: 'Les gens qui ont raconté leur histoire dorment bien. Regardez-les.' },
} satisfies Record<string, Text>
