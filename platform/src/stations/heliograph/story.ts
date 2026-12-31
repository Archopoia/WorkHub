import type { Text } from '@/i18n/text'
import type { PerBed, PerLookout } from './evening'

/**
 * What people at the bottom of the sea mean when they shrug, hop on one foot and point with their chins. In
 * the world none of this has to be read: everything the task needs is shown by hand. The page without a
 * world tells it in words, and the scenes a recruiter reads borrow the names of things.
 */

/** The five beds, from the left. That the first and the last belong to one ship is told by the last picture only. */
export const BED_NAMES: PerBed<Text> = [
  { en: 'the wooden lady', fr: 'la dame en bois' },
  { en: 'the boat', fr: 'la barque' },
  { en: 'the shell', fr: 'la coquille' },
  { en: 'the anchor', fr: 'l’ancre' },
  { en: 'the window', fr: 'la fenêtre' },
]

/** Something a bed holds, and people cannot bear or cannot do without. */
export interface Thing {
  name: Text
  /** What a lookout does while they hold it up. */
  does: Text
  /** What a guest holds up: the thing itself, or what is left of it. */
  held: Text
}

const troubles: ReadonlyArray<Omit<Thing, 'held'>> = [
  { name: { en: 'a thorn branch', fr: 'une branche d’épines' }, does: { en: 'hops on one foot', fr: 'sautille sur un pied' } },
  { name: { en: 'a crab', fr: 'un crabe' }, does: { en: 'draws back a toe', fr: 'retire un orteil' } },
  { name: { en: 'an old fish', fr: 'un vieux poisson' }, does: { en: 'holds their nose', fr: 'se bouche le nez' } },
  { name: { en: 'a leaking bucket', fr: 'un seau qui fuit' }, does: { en: 'wipes their forehead', fr: 's’essuie le front' } },
  { name: { en: 'a stone', fr: 'une pierre' }, does: { en: 'puts a hand to the small of their back', fr: 'se tient les reins' } },
  { name: { en: 'a cockerel', fr: 'un coq' }, does: { en: 'covers both ears', fr: 'se bouche les oreilles' } },
  { name: { en: 'a seal', fr: 'un phoque' }, does: { en: 'clings to the edge of the nest', fr: 'se cramponne au bord du nid' } },
  { name: { en: 'a smoking pot', fr: 'une marmite qui fume' }, does: { en: 'coughs', fr: 'tousse' } },
]

const comforts: readonly Thing[] = [
  { name: { en: 'a pillow', fr: 'un oreiller' }, does: { en: 'lays their head on it', fr: 'pose la tête dessus' }, held: { en: 'a pillow as flat as a pancake', fr: 'un oreiller plat comme une galette' } },
  { name: { en: 'a blanket', fr: 'une couverture' }, does: { en: 'pulls it up to their chin', fr: 'la remonte jusqu’au menton' }, held: { en: 'a blanket with more hole than blanket', fr: 'une couverture où il reste surtout des trous' } },
  { name: { en: 'a jar of water', fr: 'une jarre d’eau' }, does: { en: 'takes a sip', fr: 'boit une gorgée' }, held: { en: 'the two halves of a jar', fr: 'les deux moitiés d’une jarre' } },
  { name: { en: 'a parasol against the moon', fr: 'un parasol contre la lune' }, does: { en: 'stands in its shade', fr: 'se met à son ombre' }, held: { en: 'the ribs of a parasol', fr: 'les baleines d’un parasol' } },
  { name: { en: 'a palm fan', fr: 'un éventail de palme' }, does: { en: 'makes some wind with it', fr: 'se fait un peu de vent' }, held: { en: 'the stalk of a palm fan', fr: 'le manche d’un éventail' } },
  { name: { en: 'a chamber pot', fr: 'un pot de chambre' }, does: { en: 'looks relieved', fr: 'pousse un soupir d’aise' }, held: { en: 'a chamber pot without a bottom', fr: 'un pot de chambre sans fond' } },
  { name: { en: 'a rag camel', fr: 'un chameau de chiffon' }, does: { en: 'hugs it', fr: 'le serre dans ses bras' }, held: { en: 'the empty skin of a rag camel', fr: 'la peau vide d’un chameau de chiffon' } },
  { name: { en: 'a loaf of bread', fr: 'une miche de pain' }, does: { en: 'smells it with both eyes shut', fr: 'la respire, les yeux fermés' }, held: { en: 'the crust of a loaf', fr: 'la croûte d’une miche' } },
]

/** The eight things of each set of rules, by `Matter`. */
export const THINGS: readonly [readonly Thing[], readonly Thing[]] = [troubles.map((t) => ({ ...t, held: t.name })), comforts]

export const MATCH: Text = { en: 'Match', fr: 'Allumette' }

/** Who stands in the nests in the practice, where the third is empty. */
export const TEACHERS: readonly Text[] = [
  { en: 'Domino', fr: 'Domino' },
  { en: 'Thermos', fr: 'Thermos' },
]

/** Three other lookouts for every evening, from the left. */
export const LOOKOUT_NAMES: ReadonlyArray<PerLookout<Text>> = [
  [{ en: 'Walnut', fr: 'Noix' }, { en: 'Marble', fr: 'Bille' }, { en: 'Stamp', fr: 'Timbre' }],
  [{ en: 'Inkwell', fr: 'Encrier' }, { en: 'Eraser', fr: 'Gomme' }, { en: 'Radish', fr: 'Radis' }],
  [{ en: 'Doorknob', fr: 'Poignée' }, { en: 'Trowel', fr: 'Truelle' }, { en: 'Mustard', fr: 'Moutarde' }],
]

/** What drops out of a nest, and what its owner does without it, or with another. */
export interface Dropping {
  thing: Text
  lacks: Text
  has: Text
}

/** By `Errand.scene`. None of them is anything a bed could hold, so nobody takes them for an answer. The last is the hat of the practice. */
export const DROPPINGS: readonly Dropping[] = [
  { thing: { en: 'a spoon', fr: 'une cuillère' }, lacks: { en: '{who} stirs the soup with a finger and blows on it.', fr: '{who} remue la soupe avec un doigt, puis souffle dessus.' }, has: { en: '{who} takes a ladle and goes on stirring the soup.', fr: '{who} prend une louche et continue de remuer la soupe.' } },
  { thing: { en: 'a boot', fr: 'une botte' }, lacks: { en: '{who} stands on one leg, the other foot bare.', fr: '{who} se tient sur une jambe, l’autre pied nu.' }, has: { en: '{who} is wearing new boots, one on each foot.', fr: '{who} porte des bottes neuves, une à chaque pied.' } },
  { thing: { en: 'a cup', fr: 'une tasse' }, lacks: { en: '{who} drinks out of one hand, and most of it runs down the sleeve.', fr: '{who} boit dans le creux de la main, et presque tout coule dans la manche.' }, has: { en: '{who} drinks from another cup.', fr: '{who} boit dans une autre tasse.' } },
  { thing: { en: 'a shawl', fr: 'un châle' }, lacks: { en: '{who} rubs both arms.', fr: '{who} se frotte les bras.' }, has: { en: '{who} is wrapped in a thicker shawl.', fr: '{who} est au chaud dans un châle plus épais.' } },
  { thing: { en: 'a broom', fr: 'un balai' }, lacks: { en: '{who} sweeps the nest with a hat.', fr: '{who} balaie le nid avec un chapeau.' }, has: { en: '{who} sweeps the nest with a new broom.', fr: '{who} balaie le nid avec un balai neuf.' } },
  { thing: { en: 'a stool', fr: 'un tabouret' }, lacks: { en: '{who} sits down on the bare rail, gets up again and rubs.', fr: '{who} s’assoit sur la rambarde, se relève et se frotte.' }, has: { en: '{who} is sitting on another stool.', fr: '{who} est sur un autre tabouret.' } },
  { thing: { en: 'a comb', fr: 'un peigne' }, lacks: { en: '{who} goes on combing with a fork.', fr: '{who} continue de se coiffer avec une fourchette.' }, has: { en: '{who} goes on combing with another comb.', fr: '{who} continue de se coiffer avec un autre peigne.' } },
  { thing: { en: 'a belt', fr: 'une ceinture' }, lacks: { en: '{who} holds up both trouser legs by hand.', fr: '{who} retient son pantalon à deux mains.' }, has: { en: '{who} is wearing braces.', fr: '{who} porte des bretelles.' } },
  { thing: { en: 'a hat', fr: 'un chapeau' }, lacks: { en: '{who} holds up a hand against the low sun.', fr: '{who} met une main en visière, face au soleil.' }, has: { en: '{who} has a new hat on.', fr: '{who} a un chapeau neuf sur la tête.' } },
]

/** What somebody sees at a nest while an answer is on its way. */
export const ANSWERS = {
  hangs: { en: '{who} looks down at the carpet and hangs out {things}, so as not to forget.', fr: '{who} regarde le tapis et accroche à la rambarde {things}, pour ne rien oublier.' },
  changes: { en: '{who} looks down again, slaps their forehead, takes {wrong} off the rail and hangs out {thing} in its place.', fr: '{who} regarde encore, se frappe le front, décroche {wrong} et accroche {thing} à la place.' },
  unchanged: { en: '{who} looks down and nods. The rail stays as it is.', fr: '{who} regarde et hoche la tête. Rien ne change sur la rambarde.' },
  slackens: { en: 'A rope that was straight sags again.', fr: 'Une corde qui était tendue reprend du mou.' },
  brings: { en: '{who} holds up {thing} and {does}.', fr: '{who} montre {thing} et {does}.' },
  rides: { en: 'It rides down the rope to {bed}.', fr: 'La chose descend le long de la corde jusqu’à {bed}.' },
  shrugs: { en: '{who} shrugs, and it stays dangling half way down.', fr: '{who} hausse les épaules, et la chose reste suspendue à mi-chemin.' },
  contradicts: { en: '{other}, who has slept there too, shakes their head, and it stays dangling half way down.', fr: '{other}, qui y a dormi aussi, secoue la tête, et la chose reste suspendue à mi-chemin.' },
  whispered: { en: '{who} has it from the pelican, and there is a white feather in it.', fr: '{who} le tient du pélican, et une plume blanche y est plantée.' },
  nods: { en: '{who} looks along the rope through a long telescope and nods. Now {thing} lies by {bed} for certain.', fr: '{who} regarde le long de la corde dans une grande longue-vue et hoche la tête. Il y a bien {thing} près de {bed}.' },
  slaps: { en: '{who} looks along the rope through a long telescope and slaps their forehead. Back it goes into the sack: {thing}.', fr: '{who} regarde le long de la corde dans une grande longue-vue et se frappe le front. Retour dans le sac : {thing}.' },
  nothing: { en: '{who} looks through the sack and holds up nothing.', fr: '{who} fouille dans le sac et ne montre rien.' },
  noMore: { en: '{who} shrugs and shows empty hands.', fr: '{who} hausse les épaules et montre ses mains vides.' },
  sags: { en: 'The rope sags. There is something left in the sack.', fr: 'La corde garde du mou. Il reste quelque chose dans le sac.' },
  straight: { en: 'The rope is drawn straight, and the sack is tied shut.', fr: 'La corde se tend, et le sac est refermé.' },
  noLamp: { en: '{who} has no lamp left and pulls on a nightcap.', fr: '{who} n’a plus de lampe et enfile un bonnet de nuit.' },
  waves: { en: '{who} leans out and waves.', fr: '{who} se penche et fait de grands signes.' },
  uses: { en: '{who} takes it and uses it at once.', fr: '{who} reprend l’objet et s’en sert aussitôt.' },
  throws: { en: '{who} takes it and throws it out on the other side.', fr: '{who} reprend l’objet et le jette de l’autre côté.' },
} satisfies Record<string, Text>

/** What Match points at with her chin, and what is meant by it. */
export const HINTS = {
  bare: { en: 'Match clears her throat, and the guests sit down again. She points with her chin at {who}, whose rail is still bare.', fr: 'Allumette se racle la gorge, et tout le monde se rassoit. Du menton, elle montre {who} : rien ne pend encore à sa rambarde.' },
  unasked: { en: 'Match clears her throat, and the guests sit down again. She points with her chin at {who}, who has slept by {bed} too.', fr: 'Allumette se racle la gorge, et tout le monde se rassoit. Du menton, elle montre {who}, qui a dormi aussi près de {bed}.' },
  sags: { en: 'Match clears her throat, and the guests sit down again. She points with her chin at the rope between {who} and {bed}, which still sags.', fr: 'Allumette se racle la gorge, et tout le monde se rassoit. Du menton, elle montre la corde entre {who} et {bed} : elle a encore du mou.' },
} satisfies Record<string, Text>

/** By set of rules: what the guests hold up when they sit down on the carpet. */
export const HOLDING: readonly [Text, Text] = [
  { en: 'Each of them holds at arm’s length what kept them awake last night: {things}.', fr: 'À bout de bras, ils tiennent ce qui les a empêchés de dormir la nuit dernière : {things}.' },
  { en: 'Each of them holds up what is left of the thing they cannot sleep without: {things}.', fr: 'Ils montrent ce qu’il reste des choses sans lesquelles ils ne dorment pas : {things}.' },
]

/** How the three camps come. */
export const ARRIVALS: readonly Text[] = [
  { en: 'A camp comes down the stairs, roped together so that nobody gets lost, and sits down on the carpet.', fr: 'Un campement descend l’escalier, encordé pour que personne ne se perde, et s’assoit sur le tapis.' },
  { en: 'The second camp comes late. In every nest one lamp has stayed dark.', fr: 'Le deuxième campement arrive tard. Dans chaque nid, une lampe est restée éteinte.' },
  { en: 'The last convoy comes down the stairs. They have been walking since yesterday, and one of them is still asleep while doing it.', fr: 'Le dernier convoi descend l’escalier. Il marche depuis hier, et quelqu’un y dort encore, tout en marchant.' },
]

/** For somebody who has been here for another job. */
export const DRY_AGAIN: Text = {
  en: 'The sea is dry again, and the ship is asleep up to its nests. Somebody had dropped an umbrella, and the water was let out to look for it.',
  fr: 'La mer est de nouveau à sec, et le navire dort, enfoui jusqu’aux nids. Quelqu’un avait laissé tomber un parapluie, et on a vidé l’eau pour le chercher.',
}

/** The nights after the first and the second camp, by set of rules: always the same, whatever was decided. */
export const NIGHTS: readonly [readonly Text[], readonly Text[]] = [
  [
    {
      en: 'They sleep by {bed}, each with a rope round one toe. In the night a removal comes past all five beds: a thorn branch, rolling, then the crab with the bucket, the fish, the stone, the cockerel on the pot, and last of all the seal with a mattress. By morning everybody lives somewhere else.',
      fr: 'Ils dorment près de {bed}, une corde autour de l’orteil. Dans la nuit, un déménagement passe devant les cinq lits : une branche d’épines qui roule, puis le crabe avec le seau, le poisson, la pierre, le coq sur la marmite et, tout à la fin, le phoque avec un matelas. Au matin, chacun habite ailleurs.',
    },
    {
      en: 'They sleep by {bed}. In the night the same removal comes past the five beds in the same order, and the seal is last again.',
      fr: 'Ils dorment près de {bed}. Dans la nuit, le même déménagement passe devant les cinq lits, dans le même ordre, et le phoque est encore le dernier.',
    },
  ],
  [
    {
      en: 'They sleep by {bed}, each with a rope round one toe. In the night the pelican goes round with its beak full, puts something down at each of the five beds, comes back and changes its mind. By morning nothing lies where it lay.',
      fr: 'Ils dorment près de {bed}, une corde autour de l’orteil. Dans la nuit, le pélican fait sa tournée, le bec plein, dépose quelque chose à chacun des cinq lits, revient et change d’avis. Au matin, plus rien n’est à sa place.',
    },
    {
      en: 'They sleep by {bed}. In the night the pelican goes round again, bed after bed, and is not happy with anything.',
      fr: 'Ils dorment près de {bed}. Dans la nuit, le pélican refait sa tournée, lit après lit, et rien ne lui convient.',
    },
  ],
]

export const MORNING: Text = {
  en: 'They come out with their blankets over their heads, so nobody sees how they slept, and pull at the chain with the others. The stopper moves one halt nearer.',
  fr: 'Ils sortent la couverture sur la tête, si bien que personne ne voit comment ils ont dormi, et tirent sur la chaîne avec les autres. La bonde avance d’un cran.',
}

/** The last morning, by set of rules, the same for everybody. */
export const ENDING: readonly Text[] = [
  {
    en: 'On the last morning the blankets come off. One head is combed, one is ruffled, one has a crab in its hair, and the welcome is the same for all three. You take the end of the chain together.',
    fr: 'Le dernier matin, les couvertures tombent. Une tête est bien coiffée, une autre ébouriffée, une troisième a un crabe dans les cheveux, et toutes les trois reçoivent le même accueil. Vous prenez ensemble le bout de la chaîne.',
  },
  {
    en: 'Two halts, and the stopper tips into its ring. Plop. The gurgling stops, and only now does one notice that it has been there all the time.',
    fr: 'Deux crans, et la bonde bascule dans son anneau. Ploc. Le gargouillis s’arrête, et c’est là seulement qu’on remarque qu’il durait depuis le début.',
  },
  {
    en: 'The water comes without a sound, at a walking pace, from the quay to the far bank. It lifts the pelican by a hand, and the pelican does not notice. The boat rights itself. Then the three masts straighten up, and the wooden lady, the masts and the window begin to sway together, slowly, with all their lamps. It has been one ship all along.',
    fr: 'L’eau arrive sans un bruit, au pas, du quai jusqu’à l’autre rive. Elle soulève le pélican d’une main, et le pélican ne remarque rien. La barque se redresse. Puis les trois mâts se relèvent, et la dame en bois, les mâts et la fenêtre se mettent à se balancer ensemble, lentement, avec toutes leurs lampes. Depuis le début, c’était un seul navire.',
  },
]

/** The last words, one each. */
export const GOODBYE: readonly { who: Text; line: Text }[] = [
  { who: { en: 'Domino', fr: 'Domino' }, line: { en: 'I live at the front.', fr: 'Moi, j’habite à l’avant.' } },
  { who: { en: 'Thermos', fr: 'Thermos' }, line: { en: 'This is the sea. It has no front.', fr: 'C’est la mer. Elle n’a pas d’avant.' } },
  { who: MATCH, line: { en: 'The stopper is in. Mirror down. The stars are free of charge.', fr: 'La bonde est en place. On couche le miroir. Les étoiles sont gratuites.' } },
]

/** What Match says while she shows how it goes, and after. During the evenings that count she says nothing. */
export const SAY = {
  lamps: { en: 'Every answer takes a lamp. There are enough. There are not more than enough.', fr: 'Chaque réponse prend une lampe. Il y en a assez. Il n’y en a pas plus qu’assez.' },
  two: { en: 'Two of them have slept in each bed. Nobody has slept in all five.', fr: 'Pour chaque lit, il y en a deux qui y ont dormi. Personne n’a dormi dans les cinq.' },
  mistaken: { en: 'People here say what they believe, and they can be mistaken. Me too.', fr: 'Ici, les gens disent ce qu’ils croient, et ils peuvent se tromper. Moi aussi.' },
  wrongBed: { en: 'That is also a way to find out. Once more tomorrow.', fr: 'C’est aussi une façon de le savoir. Demain, on recommence.' },
  chin: { en: 'Once more tomorrow. This time I would like to keep my chin still.', fr: 'Demain, on recommence. Cette fois, j’aimerais ne rien faire du menton.' },
  there: { en: 'Two more at the chain. Tomorrow a whole camp comes down, and I sit up there with my back to you.', fr: 'Deux de plus à la chaîne. Demain, c’est tout un campement qui descend, et moi, je serai assise là-haut, le dos tourné.' },
  letMe: { en: 'Let me. You beckon, that is the nicest part anyway.', fr: 'Laissez-moi faire. Vous leur ferez signe, c’est de toute façon le plus agréable.' },
  asAlways: { en: 'Two of them have slept in each bed, as always. I am up there with my back to you.', fr: 'Pour chaque lit, il y en a deux qui y ont dormi, comme toujours. Moi, je suis là-haut, le dos tourné.' },
} satisfies Record<string, Text>
