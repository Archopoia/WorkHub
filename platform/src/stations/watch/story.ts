import type { Text } from '@/i18n/text'
import type { Fate, Piece, Rule, Slip } from './scene'

/** Every sentence of the pass. The landscape shows most of it by hand; the page without a world tells it in words. */

/** Who is awake tonight. */
export const PEOPLE = {
  nail: { en: 'Nail', fr: 'Clou' },
  wick: { en: 'Wick', fr: 'Mèche' },
  shelf: { en: 'Shelf', fr: 'Étagère' },
  strainer: { en: 'Strainer', fr: 'Passoire' },
  whistle: { en: 'Whistle', fr: 'Sifflet' },
} satisfies Record<string, Text>

/** What they say when nothing counts. While a row is walked nobody says a word. */
export const SAID = {
  hands: { en: 'I have two hands, and both are for tying. I can only tie where there is light.', fr: 'J’ai deux mains, et les deux servent à nouer. Je ne peux nouer que là où il y a de la lumière.' },
  strap: { en: 'If the rule changes, someone will run up and say so. Rules arrive out of breath here.', fr: 'Si la consigne change, on viendra vous le dire en courant. Ici, les consignes arrivent essoufflées.' },
  morning: { en: 'There is the sun. My turn to look at the road.', fr: 'Voilà le soleil. À moi de regarder la route.' },
  shards: { en: 'We had a hundred and sixty on it once. Then we counted the shards.', fr: 'On en a eu cent soixante dessus, une fois. Après, on a compté les tessons.' },
  spring: { en: 'Do not look. It gets shy.', fr: 'Ne regardez pas. Ça l’intimide.' },
  draw: { en: 'One house takes the stone, the other the gap. We draw for it. Nobody has ever won.', fr: 'Une maison prend la pierre, l’autre la fente. On tire au sort. Personne n’a jamais gagné.' },
} satisfies Record<string, Text>

/** How Nail explains the loads of the first row, one remark for each of the two signs. */
export const WHY: Record<'cords' | 'nests', readonly [Text, Text]> = {
  cords: [
    { en: 'The big one goes on top, so that it is at hand. After the stone it is underfoot.', fr: 'La grosse va en haut, pour l’avoir sous la main. Après la pierre, on l’a sous les pieds.' },
    { en: 'They eat the cord. We do not know why. We do not know either why only the good one.', fr: 'Elles mangent la ficelle. On ne sait pas pourquoi. On ne sait pas non plus pourquoi elles ne mangent que la bonne.' },
  ],
  nests: [
    { en: 'A round one holds more. After the stone it holds less.', fr: 'Une ronde contient davantage. Après la pierre, elle contient moins.' },
    { en: 'They eat the straw. We do not know why. We do not know either why only their neighbour’s.', fr: 'Elles mangent la paille. On ne sait pas pourquoi. On ne sait pas non plus pourquoi elles préfèrent celle du voisin.' },
  ],
}

/** The eight odd things that hang on horns and tails and mean nothing. */
export const ODD: readonly Text[] = [
  { en: 'straw hat', fr: 'chapeau de paille' },
  { en: 'sock', fr: 'chaussette' },
  { en: 'towel', fr: 'serviette' },
  { en: 'scarf', fr: 'écharpe' },
  { en: 'nightcap', fr: 'bonnet de nuit' },
  { en: 'spoon', fr: 'cuillère' },
  { en: 'daisy', fr: 'pâquerette' },
  { en: 'ribbon', fr: 'ruban' },
]

/** One end of a sign and the other: what is said when a load shows it, and when it does not. */
type Pair = readonly [shown: Text, absent: Text]

/**
 * What stands for each sign in words. A faint load is told by the other end of the same thing: with the small one at
 * the bottom the biggest is on top. So a word alone gives nothing away, just as size alone gives nothing away in the lantern's light.
 */
const SIGNS: Record<Rule, { first: Pair; faint: Pair; second: Pair; faintly: Pair }> = {
  cords: {
    first: [{ en: 'big on top', fr: 'grosse en haut' }, { en: 'big below', fr: 'grosse en bas' }],
    faint: [{ en: 'small below', fr: 'petite en bas' }, { en: 'small on top', fr: 'petite en haut' }],
    second: [{ en: 'no cord', fr: 'sans ficelle' }, { en: 'tied', fr: 'attachée' }],
    faintly: [{ en: 'no cord', fr: 'sans ficelle' }, { en: 'tied', fr: 'attachée' }],
  },
  nests: {
    first: [{ en: 'round', fr: 'ronde' }, { en: 'flat', fr: 'plate' }],
    faint: [{ en: 'no foot', fr: 'pas de pied' }, { en: 'a foot', fr: 'un pied' }],
    second: [{ en: 'no nest', fr: 'pas de nid' }, { en: 'in a nest', fr: 'dans un nid' }],
    faintly: [{ en: 'no nest', fr: 'pas de nid' }, { en: 'in a nest', fr: 'dans un nid' }],
  },
  gap: {
    first: [{ en: 'long pole', fr: 'perche longue' }, { en: 'short pole', fr: 'perche courte' }],
    faint: [{ en: 'jars far apart', fr: 'jarres écartées' }, { en: 'jars close together', fr: 'jarres rapprochées' }],
    second: [{ en: 'across', fr: 'en travers' }, { en: 'lengthwise', fr: 'en long' }],
    faintly: [{ en: 'across', fr: 'en travers' }, { en: 'lengthwise', fr: 'en long' }],
  },
  arch: {
    first: [{ en: 'long neck', fr: 'long col' }, { en: 'short neck', fr: 'col court' }],
    faint: [{ en: 'long neck', fr: 'long col' }, { en: 'short neck', fr: 'col court' }],
    second: [{ en: 'upright', fr: 'dressé' }, { en: 'lying', fr: 'couché' }],
    faintly: [{ en: 'mouth up', fr: 'goulot en l’air' }, { en: 'mouth forward', fr: 'goulot en avant' }],
  },
}

const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

/** One thing on a saddle in as few words as it takes: "Big on top, no cord." */
export function wordsOf({ rule, signs, faint }: Piece): Text {
  const own = SIGNS[rule]
  const first = (faint ? own.faint : own.first)[signs[0] ? 0 : 1]
  const second = (faint ? own.faintly : own.second)[signs[1] ? 0 : 1]
  return { en: `${capital(first.en)}, ${second.en}.`, fr: `${capital(first.fr)}, ${second.fr}.` }
}

/** Said once, before anybody has to go by words alone: how a faint load is told. */
export const OTHER_END: Record<Rule, Text> = {
  cords: { en: 'Some piles are told by their other end. A small one below means that the biggest is on top.', fr: 'Certaines piles sont décrites par l’autre bout. Une petite en bas veut dire que la plus grosse est en haut.' },
  nests: { en: 'Some jars are told by their foot. A jar without a foot is round.', fr: 'Certaines jarres sont décrites par leur pied. Une jarre sans pied est ronde.' },
  gap: { en: 'Some poles are told by the jars at their ends. Far apart means that the pole is long.', fr: 'Certaines perches sont décrites par les jarres de leurs bouts. Écartées, elles veulent dire que la perche est longue.' },
  arch: { en: 'Some jars are told by their mouth. With the mouth up a jar is upright.', fr: 'Certaines jarres sont décrites par leur goulot. Le goulot en l’air, une jarre est dressée.' },
}

/** Something odd, always said last: whoever listens may miss it. */
export function oddWords(extra: number | null): Text | null {
  const thing = extra === null ? undefined : ODD[extra]
  return thing ? { en: `${capital(thing.en)}.`, fr: `${capital(thing.fr)}.` } : null
}

/** What happens to a load on its way out, for each rule. */
export const FATES: Record<Rule, Record<Fate, Text>> = {
  cords: {
    lost: { en: 'falls, shards', fr: 'tombe, des tessons' },
    mended: { en: 'gets tied, gets over', fr: 'attachée, elle passe' },
    delayed: { en: 'a knot over the knot, everybody waits', fr: 'un nœud sur le nœud, tout le monde attend' },
    through: { en: 'gets over', fr: 'elle passe' },
  },
  nests: {
    lost: { en: 'rolls off, shards', fr: 'roule et tombe, des tessons' },
    mended: { en: 'gets a nest, gets over', fr: 'on lui met un nid, elle passe' },
    delayed: { en: 'a nest under the nest, everybody waits', fr: 'un nid sous le nid, tout le monde attend' },
    through: { en: 'gets over', fr: 'elle passe' },
  },
  gap: {
    lost: { en: 'knocks against both sides, stuck', fr: 'cogne des deux côtés, coincée' },
    mended: { en: 'gets turned, gets through', fr: 'on la tourne, elle passe' },
    delayed: { en: 'turned once round for nothing, everybody waits', fr: 'un tour complet pour rien, tout le monde attend' },
    through: { en: 'gets through', fr: 'elle passe' },
  },
  arch: {
    lost: { en: 'knocks against the boulder, stuck', fr: 'cogne contre le bloc, coincée' },
    mended: { en: 'gets laid down, gets through', fr: 'on la couche, elle passe' },
    delayed: { en: 'turned once round for nothing, everybody waits', fr: 'un tour complet pour rien, tout le monde attend' },
    through: { en: 'gets through', fr: 'elle passe' },
  },
}

/** What there is to see at every load that is shown first; the order is that of `SHOWN`. */
export const TOLD: Record<Rule, readonly Text[]> = {
  cords: [
    { en: 'The stone tips, tock, and water jumps out at its other end. The load gets over, the stone falls back, the water is gone. The hat had nothing to do with it.', fr: 'La pierre bascule, toc, et l’eau jaillit à l’autre bout. La charge passe, la pierre retombe, l’eau a disparu. Le chapeau n’y est pour rien.' },
    { en: 'Tock. The big jar goes first and takes the others with it. Shards.', fr: 'Toc. La grosse jarre part la première et emporte les autres. Des tessons.' },
    { en: 'The big jar leans out, and the cord holds it. It gets over.', fr: 'La grosse jarre se penche, la ficelle la retient. Elle passe.' },
    { en: 'The pile wobbles and stays up, because the big jar is at the bottom. It gets over.', fr: 'La pile vacille et tient, parce que la grosse jarre est en bas. Elle passe.' },
    { en: 'This one is still waiting, in the dark. Nail feels about and ties his own sleeve to it. He lights the small lamp on the saddle, winds the cord round three times, and the load gets over.', fr: 'Celle-ci attend encore, dans le noir. Clou tâtonne et y attache sa propre manche. Il allume la petite lampe de la selle, fait trois tours de ficelle, et la charge passe.' },
    { en: 'The same again, only harder to see: the jar on top is not much bigger. With a lamp on the saddle Nail ties it, and it gets over.', fr: 'La même chose, en moins visible : la jarre du haut n’est guère plus grosse. Avec une lampe sur la selle, Clou l’attache, et elle passe.' },
    { en: 'Nothing is wrong here, and its lamp burns all the same. Nail ties a knot over the knot. Everybody behind has to wait, and one of them sits down and snores.', fr: 'Ici, tout va bien, et sa lampe brûle quand même. Clou fait un nœud sur le nœud. Derrière, tout le monde attend, et une bête s’assoit et ronfle.' },
  ],
  nests: [
    { en: 'The stone tips, tock, and water jumps out at its other end. The load gets over, the stone falls back, the water is gone. The hat had nothing to do with it.', fr: 'La pierre bascule, toc, et l’eau jaillit à l’autre bout. La charge passe, la pierre retombe, l’eau a disparu. Le chapeau n’y est pour rien.' },
    { en: 'Tock. The jar turns once round itself and rolls off. Shards.', fr: 'Toc. La jarre fait un tour sur elle-même et roule par terre. Des tessons.' },
    { en: 'The jar would like to roll, and the straw holds it. It gets over.', fr: 'La jarre roulerait bien, la paille la retient. Elle passe.' },
    { en: 'There is no straw, and the jar stands on its flat foot. It slides a little and stays. It gets over.', fr: 'Il n’y a pas de paille, et la jarre tient sur son pied plat. Elle glisse un peu et s’arrête. Elle passe.' },
    { en: 'This one is still waiting, in the dark. Nail feels about and stuffs the straw into his own sleeve. He lights the small lamp on the saddle, pushes a nest under the jar, and the load gets over.', fr: 'Celle-ci attend encore, dans le noir. Clou tâtonne et fourre la paille dans sa propre manche. Il allume la petite lampe de la selle, glisse un nid sous la jarre, et la charge passe.' },
    { en: 'The same again, only harder to see, because the jar is small. With a lamp on the saddle Nail pushes a nest under it, and it gets over.', fr: 'La même chose, en moins visible, parce que la jarre est petite. Avec une lampe sur la selle, Clou glisse un nid dessous, et elle passe.' },
    { en: 'Nothing is wrong here, and its lamp burns all the same. Nail pushes a nest under the nest. Everybody behind has to wait, and one of them sits down and snores.', fr: 'Ici, tout va bien, et sa lampe brûle quand même. Clou glisse un nid sous le nid. Derrière, tout le monde attend, et une bête s’assoit et ronfle.' },
  ],
  gap: [
    { en: 'This load would not get over the stone. Nail reaches for it, Whistle holds up a flat hand, and it walks into the gap on level ground. Nothing falls.', fr: 'Cette charge ne passerait pas la pierre. Clou tend la main, Sifflet lève la sienne, bien à plat, et elle entre dans la fente en terrain plat. Rien ne tombe.' },
    { en: 'The pole knocks against the rock on both sides, tock, tock. The animal is stuck, and everybody behind has to wait. Whistle pushes it back and turns the pole lengthwise.', fr: 'La perche cogne contre la roche des deux côtés, toc, toc. La bête est coincée, et derrière, tout le monde attend. Sifflet la fait reculer et tourne la perche dans le sens de la longueur.' },
    { en: 'The pole is long, and it lies lengthwise. It gets through.', fr: 'La perche est longue, et elle est posée en long. Elle passe.' },
    { en: 'The pole lies across, and it is short. It gets through.', fr: 'La perche est en travers, et elle est courte. Elle passe.' },
    { en: 'This one is asleep at the end of the line, and it is harder to see: the pole sticks out only a little on each side. Its lamp is lit, and Nail turns the pole without waking anybody. It gets through.', fr: 'Celle-ci dort au bout de la file, et c’est moins visible : la perche ne dépasse qu’un peu de chaque côté. On allume sa lampe, et Clou tourne la perche sans réveiller personne. Elle passe.' },
  ],
  arch: [
    { en: 'This load would not get over the stone. Nail reaches for it, Whistle holds up a flat hand, and it walks in under the boulder on level ground. Nothing falls.', fr: 'Cette charge ne passerait pas la pierre. Clou tend la main, Sifflet lève la sienne, bien à plat, et elle passe sous le bloc en terrain plat. Rien ne tombe.' },
    { en: 'The neck knocks against the boulder, tock. The animal is stuck, and everybody behind has to wait. Whistle pushes it back and lays the jar down.', fr: 'Le col cogne contre le bloc, toc. La bête est coincée, et derrière, tout le monde attend. Sifflet la fait reculer et couche la jarre.' },
    { en: 'The neck is long, and the jar is lying down. It gets through.', fr: 'Le col est long, et la jarre est couchée. Elle passe.' },
    { en: 'The jar is upright, and its neck is short. It gets through.', fr: 'La jarre est dressée, et son col est court. Elle passe.' },
    { en: 'This one is asleep at the end of the line, and it is harder to see: the neck is a little shorter. Its lamp is lit, and Nail lays the jar down without waking anybody. It gets through.', fr: 'Celle-ci dort au bout de la file, et c’est moins visible : le col est un peu moins long. On allume sa lampe, et Clou couche la jarre sans réveiller personne. Elle passe.' },
  ],
}

/** Said of a load that went wrong in a line of twelve, when it is shown once more. */
export const AGAIN: Record<Rule, Record<Slip, Text>> = {
  cords: {
    dark: { en: 'The biggest is on top, and there is no cord. Both at once: that one wants a lamp.', fr: 'La plus grosse est en haut, et il n’y a pas de ficelle. Les deux à la fois : à celle-là, il faut une lampe.' },
    first: { en: 'The biggest is on top, yes. But it is tied, and the cord holds. Let it sleep in the dark.', fr: 'La plus grosse est en haut, oui. Mais elle est attachée, et la ficelle tient. Laissez-la dormir dans le noir.' },
    second: { en: 'There is no cord, true. But the biggest is at the bottom, and the pile stays up. Let it sleep in the dark.', fr: 'Il n’y a pas de ficelle, c’est vrai. Mais la plus grosse est en bas, et la pile tient. Laissez-la dormir dans le noir.' },
    old: { en: 'This one holds. Let it sleep in the dark.', fr: 'Celle-là tient. Laissez-la dormir dans le noir.' },
    good: { en: 'The biggest is at the bottom, and it is tied. Nothing to do. Let it sleep in the dark.', fr: 'La plus grosse est en bas, et tout est attaché. Rien à faire. Laissez-la dormir dans le noir.' },
  },
  nests: {
    dark: { en: 'It is round, and there is no nest under it. Both at once: that one wants a lamp.', fr: 'Elle est ronde, et il n’y a pas de nid dessous. Les deux à la fois : à celle-là, il faut une lampe.' },
    first: { en: 'It is round, yes. But it has its nest, and the straw holds it. Let it sleep in the dark.', fr: 'Elle est ronde, oui. Mais elle a son nid, et la paille la retient. Laissez-la dormir dans le noir.' },
    second: { en: 'There is no nest, true. But it has a flat foot, and that is enough. Let it sleep in the dark.', fr: 'Il n’y a pas de nid, c’est vrai. Mais elle a un pied plat, et cela suffit. Laissez-la dormir dans le noir.' },
    old: { en: 'This one holds. Let it sleep in the dark.', fr: 'Celle-là tient. Laissez-la dormir dans le noir.' },
    good: { en: 'A flat foot, and a nest as well. Nothing to do. Let it sleep in the dark.', fr: 'Un pied plat, et un nid en plus. Rien à faire. Laissez-la dormir dans le noir.' },
  },
  gap: {
    dark: { en: 'The pole is long, and it lies across. Both at once: that one gets stuck, it wants a lamp.', fr: 'La perche est longue, et elle est en travers. Les deux à la fois : elle se coince, il lui faut une lampe.' },
    first: { en: 'The pole is long, yes. But it lies lengthwise, and it gets through. Let it sleep in the dark.', fr: 'La perche est longue, oui. Mais elle est posée en long, et elle passe. Laissez-la dormir dans le noir.' },
    second: { en: 'The pole lies across, true. But it is short, and it gets through. Let it sleep in the dark.', fr: 'La perche est en travers, c’est vrai. Mais elle est courte, et elle passe. Laissez-la dormir dans le noir.' },
    old: { en: 'On the stone, yes. This row does not go near the stone. In the gap the ground is level, and what does not tip does not fall.', fr: 'Sur la pierre, oui. Ce rang ne va pas du côté de la pierre. Dans la fente, le sol est plat, et ce qui ne bascule pas ne tombe pas.' },
    good: { en: 'A short pole, lengthwise. Nothing to do. Let it sleep in the dark.', fr: 'Une perche courte, posée en long. Rien à faire. Laissez-la dormir dans le noir.' },
  },
  arch: {
    dark: { en: 'The neck is long, and the jar is upright. Both at once: that one gets stuck, it wants a lamp.', fr: 'Le col est long, et la jarre est dressée. Les deux à la fois : elle se coince, il lui faut une lampe.' },
    first: { en: 'The neck is long, yes. But the jar is lying down, and it gets through. Let it sleep in the dark.', fr: 'Le col est long, oui. Mais la jarre est couchée, et elle passe. Laissez-la dormir dans le noir.' },
    second: { en: 'The jar is upright, true. But its neck is short, and it gets through. Let it sleep in the dark.', fr: 'La jarre est dressée, c’est vrai. Mais son col est court, et elle passe. Laissez-la dormir dans le noir.' },
    old: { en: 'On the stone, yes. This row does not go near the stone. Under the boulder the ground is level, and what does not tip does not fall.', fr: 'Sur la pierre, oui. Ce rang ne va pas du côté de la pierre. Sous le bloc, le sol est plat, et ce qui ne bascule pas ne tombe pas.' },
    good: { en: 'A short neck, lying down. Nothing to do. Let it sleep in the dark.', fr: 'Un col court, couché. Rien à faire. Laissez-la dormir dans le noir.' },
  },
}

/** The task in writing, one text for each set of rules. */
export const RULE: readonly [Text, Text] = [
  {
    en: 'Two hundred loads sleep in a yard. In the morning the first hundred go over a stone that rocks. A pile of three jars falls there if the biggest is on top and no cord holds them. Light the lamp of those, so that somebody ties them. One of the two alone does no harm: with the biggest on top a pile holds if it is tied, and without a cord it holds if the biggest is at the bottom. Later another hundred leave by another way, and you are shown what does not get through there.',
    fr: 'Deux cents charges dorment dans une cour. Au matin, les cent premières passent sur une pierre qui bascule. Une pile de trois jarres y tombe si la plus grosse est en haut et si aucune ficelle ne les tient. Allumez la lampe de celles-là, pour que quelqu’un les attache. Un seul des deux ne fait pas de mal : avec la plus grosse en haut, la pile tient si elle est attachée ; sans ficelle, elle tient si la plus grosse est en bas. Plus tard, cent autres sortent par un autre chemin, et on vous montre ce qui n’y passe pas.',
  },
  {
    en: 'Two hundred loads sleep in a yard. In the morning the first hundred go over a stone that rocks. A round jar rolls off there if no nest of straw lies under it. Light the lamp of those, so that somebody pushes a nest under them. One of the two alone does no harm: a round jar holds in its nest, and one with a flat foot holds without. Later another hundred leave by another way, and you are shown what does not get through there.',
    fr: 'Deux cents charges dorment dans une cour. Au matin, les cent premières passent sur une pierre qui bascule. Une jarre ronde y roule et tombe si elle n’a pas de nid de paille dessous. Allumez la lampe de celles-là, pour que quelqu’un leur glisse un nid. Un seul des deux ne fait pas de mal : une jarre ronde tient dans son nid, une jarre à fond plat tient sans nid. Plus tard, cent autres sortent par un autre chemin, et on vous montre ce qui n’y passe pas.',
  },
]

/** What Whistle shows at midnight, in writing, for whoever would rather read it once more. */
export const SECOND_RULE: Record<'gap' | 'arch', Text> = {
  gap: {
    en: 'The second hundred leave through a gap as wide as one animal, on level ground. A long carrying pole gets stuck there if it lies across. Light the lamp of those, so that somebody turns it. One of the two alone does no harm: a long pole that lies lengthwise gets through, and so does a short one across. What only the stone would have broken gets through as well.',
    fr: 'Les cent autres sortent par une fente large comme une seule bête, en terrain plat. Une longue perche s’y coince si elle est en travers. Allumez la lampe de celles-là, pour que quelqu’un la tourne. Un seul des deux ne fait pas de mal : une longue perche posée en long passe, une perche courte en travers passe aussi. Ce que seule la pierre aurait cassé passe également.',
  },
  arch: {
    en: 'The second hundred leave under a boulder that is stuck low in the gap, on level ground. A jar with a long neck gets stuck there if it is upright. Light the lamp of those, so that somebody lays it down. One of the two alone does no harm: a long neck that lies down gets through, and so does a short one upright. What only the stone would have broken gets through as well.',
    fr: 'Les cent autres sortent sous un bloc coincé assez bas dans la fente, en terrain plat. Une jarre à long col s’y coince si elle est dressée. Allumez la lampe de celles-là, pour que quelqu’un la couche. Un seul des deux ne fait pas de mal : un long col couché passe, un col court dressé passe aussi. Ce que seule la pierre aurait cassé passe également.',
  },
}

/** The way out of the second row, as Whistle calls it. */
export const WAYS: Record<'gap' | 'arch', Text> = {
  gap: { en: 'the gap, which is as wide as one animal', fr: 'la fente, large comme une seule bête' },
  arch: { en: 'the gap, where a boulder has got stuck overhead', fr: 'la fente, où un bloc s’est coincé au-dessus des têtes' },
}

/** The two bowls of fire, named the same way by everybody. */
export const FIRES: readonly [Text, Text] = [
  { en: 'the left fire', fr: 'le feu de gauche' },
  { en: 'the right fire', fr: 'le feu de droite' },
]
