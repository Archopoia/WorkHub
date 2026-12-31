import { plural, type Text } from '@/i18n/text'

/**
 * What the people of the camp say, and what things are called. In the world nothing of this has to be read:
 * everything the task needs is shown by hand. The page without a world tells it in words.
 */

/** What the camp lives on. Which of it stands under which hat is dealt. */
export const GOODS: readonly Text[] = [
  { en: 'noodles', fr: 'les nouilles' },
  { en: 'seeds', fr: 'les graines' },
  { en: 'washing', fr: 'le linge' },
  { en: 'letters', fr: 'les lettres' },
  { en: 'feathers', fr: 'les plumes' },
  { en: 'onions', fr: 'les oignons' },
  { en: 'tea', fr: 'le thé' },
  { en: 'flour', fr: 'la farine' },
  { en: 'buttons', fr: 'les boutons' },
  { en: 'spoons', fr: 'les cuillères' },
]

/** Without its article: « nouilles ». */
export const bare = ({ en, fr }: Text): Text => ({ en, fr: fr.replace(/^(les|le|la) /, '') })

export const capital = ({ en, fr }: Text): Text => ({ en: en.charAt(0).toUpperCase() + en.slice(1), fr: fr.charAt(0).toUpperCase() + fr.slice(1) })

/** As the name of a hat: « Nouilles ». */
export const named = (goods: Text): Text => capital(bare(goods))

/** What a bowl is full of: « de nouilles », « d’oignons ». */
export function full(goods: Text): Text {
  const { en, fr } = bare(goods)
  return { en, fr: /^[aeiouéh]/.test(fr) ? `d’${fr}` : `de ${fr}` }
}

/** With its article after « de »: « des nouilles », « du thé ». */
export function ofThe({ en, fr }: Text): Text {
  return { en: `the ${en}`, fr: fr.replace(/^les /, 'des ').replace(/^le /, 'du ').replace(/^la /, 'de la ') }
}

/** A thing that can be counted. */
export type Noun = readonly [one: Text, many: Text]
export const numbered = (n: number, [one, many]: Noun): Text => ({ en: `${n} ${plural(n, one.en, many.en)}`, fr: `${n} ${plural(n, one.fr, many.fr, 'fr')}` })
export const PULLS: Noun = [{ en: 'pull', fr: 'cran' }, { en: 'pulls', fr: 'crans' }]
export const BASKETS: Noun = [{ en: 'basket', fr: 'panier' }, { en: 'baskets', fr: 'paniers' }]
export const BOWLS: Noun = [{ en: 'bowl', fr: 'bol' }, { en: 'bowls', fr: 'bols' }]

/** Where a hat stands for somebody who comes up the stairs. */
export const SIDES: readonly [right: Text, behind: Text, left: Text] = [
  { en: 'to the right of the stairs', fr: 'à droite de l’escalier' },
  { en: 'behind the well', fr: 'derrière le puits' },
  { en: 'to the left of the stairs', fr: 'à gauche de l’escalier' },
]

/** The nine on the edge of the cloth, from the stairs to the right. The tenth place is free. */
export const PEOPLE = {
  sponge: { en: 'Sponge', fr: 'Éponge' },
  kite: { en: 'Kite', fr: 'Cerf-volant' },
  pillow: { en: 'Pillow', fr: 'Oreiller' },
  sock: { en: 'Sock', fr: 'Chaussette' },
  trivet: { en: 'Trivet', fr: 'Trépied' },
  skein: { en: 'Skein', fr: 'Écheveau' },
  tinder: { en: 'Tinder', fr: 'Amadou' },
  slipper: { en: 'Slipper', fr: 'Pantoufle' },
  pencil: { en: 'Pencil', fr: 'Crayon' },
} satisfies Record<string, Text>

/** Said between two bowls while people pick the hedge clean, the same whatever is left in the baskets. */
export const BETWEEN: ReadonlyArray<{ who: Text; line: Text }> = [
  { who: PEOPLE.kite, line: { en: 'A letter in the hedge. It says the soup was good. It does not say which soup.', fr: 'Une lettre, dans la haie. Elle dit que la soupe était bonne. Elle ne dit pas laquelle.' } },
  { who: PEOPLE.sock, line: { en: 'I have found the other one. It has been up there since spring.', fr: 'J’ai retrouvé l’autre. Elle était là-haut depuis le printemps.' } },
  { who: PEOPLE.trivet, line: { en: 'Buttons in the flour again. One chews with care up here.', fr: 'Encore des boutons dans la farine. Ici, on mâche avec prudence.' } },
  { who: PEOPLE.pillow, line: { en: 'My bed gets lighter every year. These days I mostly sleep on the memory of it.', fr: 'Mon lit s’allège d’année en année. Maintenant, je dors surtout sur son souvenir.' } },
  { who: PEOPLE.slipper, line: { en: 'The little one is asleep. Walk softly, it wakes up in a mood.', fr: 'Le petit dort. Marchez doucement, il a le réveil difficile.' } },
]

export const SAY = {
  daylight: { en: 'Daylight first. I show you where things are.', fr: 'On commence au grand jour. Je vous montre où sont les choses.' },
  hands: { en: 'You have two hands, like everyone. Nobody has ever kept them all on.', fr: 'Vous avez deux mains, comme tout le monde. Personne n’a jamais réussi à garder tous les chapeaux en place.' },
  yours: { en: 'This one is yours. Take its rope and pull until the hat sits.', fr: 'Celui-ci est pour vous. Saisissez sa corde et tirez jusqu’à ce que le chapeau soit posé.' },
  several: { en: 'And now several, with one pair of hands.', fr: 'Et maintenant plusieurs, avec une seule paire de mains.' },
  back: { en: 'I am going back to my edge before the little one gets under it.', fr: 'Je retourne à ma place avant que le petit ne se glisse sous la toile.' },
  enough: { en: 'We leave it at that. There is a bowl waiting for you.', fr: 'Restons-en là. Un bol vous attend.' },
  asAlways: { en: 'You know how it goes. Your bowl is over there.', fr: 'Vous connaissez la maison. Votre bol est là-bas.' },
  listen: { en: 'Listen. No, there is nothing. That is what I mean.', fr: 'Écoutez. Non, il n’y a rien. C’est bien ce que je veux dire.' },
  liked: { en: 'It liked it here.', fr: 'Il se plaisait, ici.' },
} satisfies Record<string, Text>

/** What differs between the two sets of rules on the page without a world. */
export interface Words {
  /** How the table is read, and what hats do. */
  table: Text
  /** What Sponge does first, in her own words. {a} is under her hat, {b} under the one beside it. */
  shows: readonly Text[]
  /** Head of the column that says how much work a hat is, or how long it still has, and the same after a number. */
  need: Text
  needs: Noun
  /** What every pull costs. */
  jolt: Text
  /** What has just gone. */
  gone: Text
  /** Sponge does the first or the second round of the practice herself. {a}, {b} and {c} come down in this order. */
  again: readonly [Text, Text]
}

export const RAISED: Words = {
  table: {
    en: 'The table shows the hats that have come up, the newest at the bottom: how many baskets stand bare under each, and how many pulls its rope is away from its peg. At every jump each bare basket loses one bowl, also under the hat whose rope you hold. Only when the rope is on its peg does the hat sit, and then its baskets are safe. What is pulled stays pulled, even if you leave it for another rope.',
    fr: 'Le tableau montre les chapeaux qui se sont levés, les derniers en bas : combien de paniers sont à découvert sous chacun, et à combien de crans du piquet se trouve sa corde. À chaque saut, chaque panier découvert perd un bol, même sous le chapeau dont vous tenez la corde. Le chapeau n’est posé, et ses paniers à l’abri, que lorsque la corde est sur le piquet. Ce qui est tiré reste tiré, même si vous passez à une autre corde.',
  },
  shows: [
    { en: 'My rope belongs to one basket of {a}, three pulls from the peg. Next to it three baskets of {b} stand bare, one pull from the peg.', fr: 'Ma corde, c’est celle d’un panier {a}, à trois crans du piquet. À côté, trois paniers {b} sont à découvert, à un cran du piquet.' },
    { en: 'I pull, and I pull again. Each time the little one jumps, and over the wall go one bowl of {a} and three of {b}.', fr: 'Je tire, je tire encore. Chaque fois le petit saute, et par-dessus le mur partent un bol {a} et trois {b}.' },
    { en: 'So I let go and pull next door, once, and that hat sits. Then I come back. My rope lies where I left it, one pull from the peg.', fr: 'Alors je lâche et je tire à côté, un seul cran, et ce chapeau est posé. Puis je reviens. Ma corde est là où je l’ai laissée, à un cran du piquet.' },
  ],
  need: { en: 'Pulls to go', fr: 'Crans à tirer' },
  needs: PULLS,
  jolt: { en: 'At every pull each bare basket loses one bowl.', fr: 'À chaque cran, chaque panier découvert perd un bol.' },
  gone: { en: 'Over the wall: {what}.', fr: 'Par-dessus le mur : {what}.' },
  again: [
    { en: 'Look at the sand: {yours} bowls. Let me do the same round. First {a}, five baskets, then {b}, three, then {c}, one. That makes {least} bowls.', fr: 'Regardez le sable : {yours} bols. Je refais le même tour. D’abord {a}, cinq paniers, puis {b}, trois, puis {c}, un seul. Cela fait {least} bols.' },
    { en: 'Look at the sand: {yours} bowls. Let me do the same round. First {a}, one pull, then {b}, two pulls, then {c}, four. That makes {least} bowls.', fr: 'Regardez le sable : {yours} bols. Je refais le même tour. D’abord {a}, un cran, puis {b}, deux crans, puis {c}, quatre. Cela fait {least} bols.' },
  ],
}

export const CLIMBING: Words = {
  table: {
    en: 'The table shows the hats that have come up, the newest at the bottom: how many baskets hang from each, and how many joints of its reed are left above it. At every jump each hat that nobody holds climbs one joint, and at the last one it flies off with all its baskets: a hat with one joint left is gone at the next jump. Every pull brings a hat down by one joint, and at the third its rope is on the peg and it stays. What is pulled stays pulled, even if you leave it for another rope; under the name you then read how many pulls are still to go.',
    fr: 'Le tableau montre les chapeaux qui se sont levés, les derniers en bas : combien de paniers pendent à chacun, et combien de nœuds de roseau sont encore libres au-dessus de lui. À chaque saut, tout chapeau que personne ne tient monte d’un nœud ; au dernier, il s’envole avec tous ses paniers : un chapeau qui n’a plus qu’un nœud libre part au prochain saut. Chaque cran le fait descendre d’un nœud, et au troisième sa corde est sur le piquet et il ne bouge plus. Ce qui est tiré reste tiré, même si vous passez à une autre corde ; sous le nom du chapeau, vous lisez alors combien de crans il reste.',
  },
  shows: [
    { en: 'My rope belongs to four baskets of {a}. Next to it two baskets of {b} hang from a hat with three joints of reed above it.', fr: 'Ma corde, c’est celle de quatre paniers {a}. À côté, deux paniers {b} pendent à un chapeau qui a encore trois nœuds au-dessus de lui.' },
    { en: 'I pull three times. Each time the little one jumps, my hat comes down a joint, and the other climbs one.', fr: 'Je tire trois fois. Chaque fois le petit saute, mon chapeau descend d’un nœud, et l’autre monte d’un nœud.' },
    { en: 'At the third pull mine sits, and the other sails off over the stairs. There it hangs, in the hedge.', fr: 'Au troisième cran, le mien est posé, et l’autre s’en va par-dessus l’escalier. Le voilà dans la haie.' },
  ],
  need: { en: 'Joints left', fr: 'Nœuds libres' },
  needs: [{ en: 'joint left', fr: 'nœud libre' }, { en: 'joints left', fr: 'nœuds libres' }],
  jolt: { en: 'At every pull each hat that nobody holds climbs one joint. Three pulls bring a hat to its peg.', fr: 'À chaque cran, tout chapeau que personne ne tient monte d’un nœud. En trois crans, un chapeau est posé.' },
  gone: { en: 'Off into the hedge: {what}.', fr: 'Dans la haie : {what}.' },
  again: [
    { en: 'Look at the hedge: {yours} baskets. Let me do the same round. First {a}, five baskets, then {b}, four. The two with one basket fly off in the meantime. That makes {least} baskets.', fr: 'Regardez la haie : {yours} paniers. Je refais le même tour. D’abord {a}, cinq paniers, puis {b}, quatre. Pendant ce temps, les deux chapeaux à un panier s’envolent. Cela fait {least} paniers.' },
    { en: 'Look at the hedge: {yours} baskets. Let me do the same round. First {a}, two joints from the end, then {b}, five, then {c}, eight. This time the hedge stays empty.', fr: 'Regardez la haie : {yours} paniers. Je refais le même tour. D’abord {a}, à deux nœuds du bout, puis {b}, à cinq, puis {c}, à huit. Cette fois, la haie reste vide.' },
  ],
}
