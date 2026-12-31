import type { Text } from '@/i18n/text'

/**
 * What people on the rim say, and what happens there in words. In the world nothing of this has to be read or
 * heard; the page without a world tells it. While something counts nobody says a word about the spans or the
 * willows, and whatever is told of an act names what the piles, the ropes and the cloud do and nothing else.
 */

export const PEOPLE = {
  hook: { en: 'Hook', fr: 'Crochet' },
  thimble: { en: 'Thimble', fr: 'Dé à coudre' },
  both: { en: 'Hook and Thimble', fr: 'Crochet et Dé à coudre' },
} satisfies Record<string, Text>

export const SAY = {
  /** At the top of the first stairs, the same to everybody. */
  hush: { en: 'Not so loud. It has only just dropped off. That was in my grandmother’s time.', fr: 'Pas si fort. Il vient de s’endormir. C’était du temps de ma grand-mère.' },
  drink: { en: 'It came in for one drink.', fr: 'Il était juste entré boire un coup.' },
  small: { en: 'First a small one, to get your hand in. Then the high ones. Few people finish those.', fr: 'D’abord une petite, pour vous faire la main. Ensuite les hautes. Peu de gens les finissent.' },
  either: { en: 'The willows are good company. Go over whenever you like. It breathes the same on both sides.', fr: 'Les saules sont de bonne compagnie. Allez-y quand vous voulez. Il respire pareil des deux côtés.' },
  /** To whoever has been here before. */
  again: { en: 'Still asleep. You know your way about.', fr: 'Il dort toujours. Vous connaissez la maison.' },
  /** With a finger on their lips, whenever the cloud has closed a bay or sunk back from one. */
  turned: { en: 'It has turned over. That is all for up here.', fr: 'Il s’est retourné. Par ici, c’est fini.' },
} satisfies Record<string, Text>

/** What the page tells before anything is tried, for either set of rules. */
export const PLACE = {
  cloud: {
    en: 'A hundred years ago a small cloud came into this stone basin to drink from the spring. It has been asleep in there ever since, it has grown, and by now it is too fat for the gate. On the rim above it stand three groves of willows that get no water any more. They hang like wet hair.',
    fr: 'Il y a cent ans, un petit nuage est entré dans ce bassin de pierre pour boire à la source. Il y dort depuis, il a grossi, et maintenant il ne passe plus la porte. Au-dessus de lui, sur le bord, trois bosquets de saules ne reçoivent plus d’eau. Ils pendent comme des cheveux mouillés.',
  },
  help: {
    en: 'There are two ways to help them. Gutters, laid from pile to pile as far as the spring, bring water to a whole grove. A pot brings one willow up by a third, and after three pots it stands.',
    fr: 'Il y a deux façons de les aider. Des rigoles, posées de pieu en pieu jusqu’à la source, amènent l’eau à tout un bosquet. Un pot redresse un saule d’un tiers ; au troisième, il est debout.',
  },
  breath: {
    en: 'All this time the cloud is breathing in. At every grove seven steps of the stair stand out of it, and one after the other goes under, at the same pace for everybody. When the last one is gone, the cloud comes over the rim, and behind it the night crew finishes the span and waters what still hangs, whatever you have done there. On this page time passes with what you do, never while you read.',
    fr: 'Pendant tout ce temps, le nuage inspire. À chaque bosquet, sept marches de l’escalier en dépassent, et elles disparaissent l’une après l’autre, au même rythme pour tout le monde. Quand il n’en reste plus, le nuage passe par-dessus le bord ; derrière lui, l’équipe de nuit achève la travée et arrose ce qui pend encore, quoi que vous ayez fait. Sur cette page, le temps passe quand vous agissez, jamais pendant que vous lisez.',
  },
} satisfies Record<string, Text>

/** How the piles are, and what Hook does before he steps aside: once for old piles, once for leaning ones. */
export const PILES: ReadonlyArray<{ how: Text; hook: Text }> = [
  {
    how: {
      en: 'The piles are old. Some bear, and go on bearing. Others give way, and nobody can tell which: all of them wear the same thick crust of lime. Whoever stands on one that breaks drops into the cloud, lands softly, wades to the stair and comes up halfway between the gutters and the pots.',
      fr: 'Les pieux sont vieux. Certains tiennent, une fois pour toutes. D’autres cèdent, et personne ne peut dire lesquels : tous portent la même croûte de calcaire. Quand un pieu casse, on tombe dans le nuage, sur du mou, on patauge jusqu’à l’escalier et on remonte à mi-chemin entre les rigoles et les pots.',
    },
    hook: {
      en: 'Behind the willow a crack runs across the path. There are two ways over it, each with three old piles. Hook lays a gutter to the pile in the middle and walks onto it. It breaks, and he is gone. He wades out of the cloud, comes up the stair, pours a little of it out of his hat and takes the next gutter. The pile on the left bears: under the crust it is slim golden wood. He looks at what is still missing, leaves it, and goes over to the pots. The other way across is yours.',
      fr: 'Derrière le saule, une fissure coupe le chemin. On peut la passer à deux endroits, et à chacun se dressent trois vieux pieux. Crochet pose une rigole jusqu’au pieu du milieu et marche dessus. Le pieu casse, et Crochet disparaît. Il sort du nuage en pataugeant, remonte l’escalier, vide son chapeau plein de nuage et prend la rigole suivante. Le pieu de gauche tient : sous la croûte, du bois doré, tout mince. Crochet regarde ce qui manque encore, le laisse là et passe du côté des pots. L’autre passage est pour vous.',
    },
  },
  {
    how: {
      en: 'The piles are old. Some stand, and go on standing. Others lean over as soon as anybody walks onto them, and nobody can tell which: down one goes into the cloud, lands softly, wades to the stair and comes up halfway between the span and the pots. A rope from the other side draws such a pile up again. Some take a second one.',
      fr: 'Les pieux sont vieux. Certains restent droits, une fois pour toutes. D’autres penchent dès qu’on marche dessus, et personne ne peut dire lesquels : on glisse dans le nuage, on tombe sur du mou, on patauge jusqu’à l’escalier et on remonte à mi-chemin entre la travée et les pots. Une corde tendue de l’autre côté redresse le pieu. Parfois, il en faut une deuxième.',
    },
    hook: {
      en: 'Behind the willow a crack runs across the path. There are two ways over it, each with one big old pile. Hook lays a gutter to his and walks onto it. The crust falls and bares two iron rings, the pile leans over to the left, and he is gone. He wades out of the cloud, comes up the stair, pours a little of it out of his hat, fetches a rope and ties it on the right. The pile comes up, and the gutter with it. Under his weight it leans again, less far. With a second rope on the right it stands. He looks at what is still missing, leaves it, and goes over to the pots. The other way across is yours.',
      fr: 'Derrière le saule, une fissure coupe le chemin. On peut la passer à deux endroits, et à chacun se dresse un gros pieu. Crochet pose une rigole jusqu’au sien et marche dessus. La croûte tombe et découvre deux anneaux de fer, le pieu penche vers la gauche, et Crochet disparaît. Il sort du nuage en pataugeant, remonte l’escalier, vide son chapeau plein de nuage, va chercher une corde et l’attache à droite. Le pieu se redresse, et la rigole avec. Sous son poids, il penche encore, moins loin. Avec une deuxième corde à droite, il reste droit. Crochet regarde ce qui manque encore, le laisse là et passe du côté des pots. L’autre passage est pour vous.',
    },
  },
]

/** The practice, step by step. */
export const FIRST_BLOCK = {
  curtain: {
    en: 'Thimble, the tallest person on the rim, empties a last pot at the foot of a willow. It comes up, shakes itself like a wet dog and stands. The next one hangs right across the path. It is one pot away from standing, and there is a full one beside it.',
    fr: 'Dé à coudre, dont la tête dépasse toutes les autres, vide un dernier pot au pied d’un saule. L’arbre se redresse, s’ébroue comme un chien mouillé et tient debout. Le suivant pend en travers du chemin. Il ne lui manque qu’un pot, et il y en a un, plein, juste à côté.',
  },
  risen: { en: 'The willow goes up like a curtain, and the way is clear.', fr: 'Le saule se lève comme un rideau, et le passage est libre.' },
  tub: {
    en: 'Bench, who sees to the cracks with Hammock, pulls the plug of a tub. Water runs over your gutters, and at the end of them a willow stands up by itself.',
    fr: 'Banc, qui s’occupe des fissures avec Hamac, retire la bonde d’une cuve. L’eau court dans vos rigoles, et au bout, un saule se relève tout seul.',
  },
  breath: {
    en: 'Then the cloud comes over the rim. For a moment there is no sound at all. Hats and lanterns, a knocking, and it sinks back. What Hook left undone is finished.',
    fr: 'Puis le nuage passe par-dessus le bord. Pendant un moment, plus un bruit. Des chapeaux et des lanternes, des coups de marteau, et il redescend. Ce que Crochet avait laissé est achevé.',
  },
} satisfies Record<string, Text>

/** The three groves as one comes to them. */
export const GROVES: readonly Text[] = [
  {
    en: 'The first grove. The light is golden, and a tortoise sits at the edge of the piles as if a ferry were due.',
    fr: 'Le premier bosquet. La lumière est dorée, et une tortue attend au bord des pieux comme à l’embarcadère.',
  },
  {
    en: 'The second grove. The light has turned to copper. The tortoise is here already, and nobody saw it walk.',
    fr: 'Le deuxième bosquet. La lumière a viré au cuivre. La tortue est déjà là, et personne ne l’a vue marcher.',
  },
  {
    en: 'The third grove. The first star is out, and the tortoise is waiting for its ferry again.',
    fr: 'Le troisième bosquet. La première étoile est là, et la tortue attend de nouveau son bac.',
  },
]

/** What an act does. {which} is one of the piles in reach, {side} is the left or the right. */
export const TOLD = {
  bears: { en: '{which} bears: the crust falls away from golden wood.', fr: '{which} tient : la croûte tombe et découvre du bois doré.' },
  breaks: { en: '{which} breaks, and you drop into the cloud.', fr: '{which} casse, et vous tombez dans le nuage.' },
  straight: { en: 'The crust falls away from two iron rings. This pile stands.', fr: 'La croûte tombe et découvre deux anneaux de fer. Ce pieu reste droit.' },
  held: { en: 'This time the pile stays up, with you on it.', fr: 'Cette fois, le pieu reste droit, avec vous dessus.' },
  leans: { en: 'The crust falls away from two iron rings. The pile leans over to the {side}, and you drop into the cloud.', fr: 'La croûte tombe et découvre deux anneaux de fer. Le pieu penche vers la {side}, et vous tombez dans le nuage.' },
  leansAgain: { en: 'The pile leans to the {side} again, less far, and you drop into the cloud.', fr: 'Le pieu penche encore vers la {side}, moins loin, et vous tombez dans le nuage.' },
  drawn: { en: 'You tie the rope on the {side}. It draws the pile up, and the gutter with it.', fr: 'Vous attachez la corde à {side}. Elle redresse le pieu, et la rigole avec.' },
  slack: { en: 'You tie the rope on the {side}. It hangs slack, and the pile leans as before.', fr: 'Vous attachez la corde à {side}. Elle pend, toute molle, et le pieu penche comme avant.' },
  /** After a fall in a bay, and after one in a crack. */
  up: { en: 'You wade to the stair and come up between the span and the pots.', fr: 'Vous pataugez jusqu’à l’escalier et vous remontez entre la travée et les pots.' },
  upHere: { en: 'You wade to the stair and come up where you started.', fr: 'Vous pataugez jusqu’à l’escalier et vous remontez du côté d’où vous veniez.' },
  slides: { en: 'Hook slides the next gutter out to you.', fr: 'Crochet fait glisser la rigole suivante jusqu’à vous.' },
  trough: { en: 'From here the trough on the rock is in reach. Hook slides the last gutter out to you.', fr: 'D’ici, l’auge du rocher est à portée. Crochet fait glisser la dernière rigole jusqu’à vous.' },
  third: { en: 'You empty a pot at the foot of a willow. It comes up by a third.', fr: 'Vous videz un pot au pied d’un saule. Il se redresse d’un tiers.' },
  twoThirds: { en: 'You empty another pot at the foot of the same willow. It comes up by another third.', fr: 'Vous videz un autre pot au pied du même saule. Il se redresse encore d’un tiers.' },
  tree: { en: 'With this pot the willow stands. It shakes itself like a wet dog and uncovers {find}.', fr: 'Avec ce pot, le saule est debout. Il s’ébroue comme un chien mouillé et découvre {find}.' },
  sits: { en: 'You sit on the edge beside Hook and Thimble and let your legs hang. The cloud breathes in.', fr: 'Vous vous asseyez au bord, entre Crochet et Dé à coudre, les jambes dans le vide. Le nuage inspire.' },
  water: {
    en: 'You lay the last gutter into the trough on the rock. Water runs home past your shoes, the willows that still hang stand up one after the other, and the cloud sinks back with a sigh.',
    fr: 'Vous posez la dernière rigole dans l’auge du rocher. L’eau rentre en courant le long de vos chaussures, les saules qui pendaient encore se relèvent l’un après l’autre, et le nuage redescend avec un soupir.',
  },
  closes: {
    en: 'The last step goes under, and the cloud comes over the rim. For a moment there is no sound at all. Then hats and lanterns, a knocking, and it sinks back. The span is whole, water runs over it, and every willow stands.',
    fr: 'La dernière marche disparaît, et le nuage passe par-dessus le bord. Pendant un moment, plus un bruit. Puis des chapeaux et des lanternes, des coups de marteau, et il redescend. La travée est entière, l’eau y court, et tous les saules sont debout.',
  },
  /** The first time only. */
  belt: {
    en: 'Hook had taken a gutter on his shoulder and stepped off the rim into the white. He sank in up to the belt and walked on. So that can be done.',
    fr: 'Crochet, lui, avait pris une rigole sur l’épaule et quitté le bord. Il s’est enfoncé dans le blanc jusqu’à la ceinture, et il a continué. On peut donc marcher là-dessus.',
  },
} satisfies Record<string, Text>

/** At the cracks between the groves. */
export const CRACKS = {
  split: {
    en: 'Behind the grove the path is split, from the basin to the outer wall, and the cloud lies still in the crack. The same stack of gutters waits at both ends, and beyond it the same path goes on.',
    fr: 'Derrière le bosquet, le chemin est fendu du bassin jusqu’au mur extérieur, et le nuage dort dans la fissure. Le même tas de rigoles attend aux deux bouts, et au-delà, c’est le même chemin qui continue.',
  },
  /** For either set of rules, by the side on which the gap is wide. */
  ends: [
    {
      inside: { en: 'On the basin side the gap is wide, with two rows of piles in it. On the wall side it is narrow, with one.', fr: 'Côté bassin, l’écart est large, avec deux rangées de pieux. Côté mur, il est étroit, avec une seule.' },
      outside: { en: 'On the basin side the gap is narrow, with one row of piles in it. On the wall side it is wide, with two.', fr: 'Côté bassin, l’écart est étroit, avec une rangée de pieux. Côté mur, il est large, avec deux.' },
    },
    {
      inside: { en: 'On the basin side the gap is wide, with two big piles in it, one behind the other. On the wall side it is narrow, with one.', fr: 'Côté bassin, l’écart est large, avec deux gros pieux l’un derrière l’autre. Côté mur, il est étroit, avec un seul.' },
      outside: { en: 'On the basin side the gap is narrow, with one big pile in it. On the wall side it is wide, with two, one behind the other.', fr: 'Côté bassin, l’écart est étroit, avec un gros pieu. Côté mur, il est large, avec deux, l’un derrière l’autre.' },
    },
  ],
  table: {
    en: 'Bench and Hammock are here already. Each of them carries half a long table, and nobody has ever seen them sit.',
    fr: 'Banc et Hamac sont déjà là. Ils transportent une longue table, une moitié chacun, et personne ne les a jamais vus assis.',
  },
  brought: { en: 'Bench and Hammock carry the other stack over to your end.', fr: 'Banc et Hamac apportent l’autre tas de votre côté.' },
  rest: { en: 'Bench and Hammock lay the rest, and you walk over.', fr: 'Banc et Hamac posent les rigoles qui manquent, et vous passez.' },
  across: { en: 'You lay the last gutter to the far side and walk over.', fr: 'Vous posez la dernière rigole jusqu’à l’autre bord, et vous passez.' },
} as const

/** Once the last thing has been noted. */
export const ENDING: readonly Text[] = [
  {
    en: 'On the last stretch lies the great rope. Everybody takes hold of it: Hook beside Thimble, Bench, Hammock, the night crew, and at last the herd with its end between their teeth. The gate opens by a hand, by an arm, all the way. The cloud wakes up, gets to its feet and squeezes out, and what it has drunk in a hundred years comes down as rain along the road.',
    fr: 'Sur le dernier tronçon attend la grande corde. Tout le monde s’y met : Crochet à côté de Dé à coudre, Banc, Hamac, l’équipe de nuit, et enfin le troupeau, le bout de la corde entre les dents. La porte s’ouvre d’une main, d’un bras, en grand. Le nuage se réveille, se lève et se faufile dehors, et ce qu’il a bu en cent ans retombe en pluie le long de la route.',
  },
  {
    en: 'The two halves of the table are pushed together. There is even a bench. Bench and Hammock look at it for a long time and stay on their feet.',
    fr: 'On pousse les deux moitiés de la table l’une contre l’autre. Il y a même un banc. Banc et Hamac regardent le tout longuement et restent debout.',
  },
  {
    en: 'At the foot of the rock, where the cloud has been lying, there is a second one, very small. Nobody had known about it.',
    fr: 'Au pied du rocher, là où dormait le nuage, il y en a un deuxième, tout petit. Personne n’était au courant.',
  },
]

/** What lies under a willow until it stands. */
export const FINDS: readonly Text[] = [
  { en: 'somebody asleep on a bench', fr: 'quelqu’un qui dort sur un banc' },
  { en: 'an open birdcage with the bird beside it', fr: 'une cage ouverte, avec l’oiseau à côté' },
  { en: 'the other half of a pair of boots', fr: 'l’autre moitié d’une paire de bottes' },
  { en: 'a table laid for two', fr: 'une table mise pour deux' },
  { en: 'a very small door in the wall', fr: 'une toute petite porte dans le mur' },
  { en: 'an umbrella, still open', fr: 'un parapluie encore ouvert' },
  { en: 'a ladder that leads nowhere', fr: 'une échelle qui ne mène nulle part' },
  { en: 'three hens that somebody has been calling for years', fr: 'trois poules que quelqu’un appelle depuis des années' },
]
