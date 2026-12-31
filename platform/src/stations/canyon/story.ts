import type { Text } from '@/i18n/text'

/**
 * Everybody and everything that has a name here, and what they say. In the world none of it has to be read:
 * the kite, the washing and the river tell the task. The page without a world tells it in these words.
 */

export const PEOPLE = {
  /** Sits beside the stake and plaits a better rope. */
  peg: { en: 'Peg', fr: 'Piquet' },
  /** Eight, and owns the kite. */
  pompom: { en: 'Pompom', fr: 'Pompon' },
  /** Wears the tablecloth. */
  doily: { en: 'Doily', fr: 'Napperon' },
  /** Wears the curtain, and one shoe. */
  pelmet: { en: 'Pelmet', fr: 'Cantonnière' },
} satisfies Record<string, Text>

/** Something the wind blew into a hall one day. People who came for their hats have cut steps up to it. */
export interface Thing {
  id: 'boat' | 'lamp' | 'crane' | 'bell' | 'tree' | 'tower' | 'wheel' | 'chair' | 'jar' | 'bowls' | 'cage' | 'cart' | 'glass' | 'horn' | 'cactus'
  name: Text
}

/** Always lies behind the front slit, with its mast still up. */
export const BOAT: Thing = { id: 'boat', name: { en: 'the stranded boat', fr: 'la barque échouée' } }
/** One for every other hall of the largest rock. */
export const THINGS: readonly Thing[] = [
  { id: 'lamp', name: { en: 'the street lamp', fr: 'le réverbère' } },
  { id: 'crane', name: { en: 'the crane', fr: 'la grue' } },
  { id: 'bell', name: { en: 'the bell', fr: 'la cloche' } },
  { id: 'tree', name: { en: 'the bare tree', fr: 'l’arbre nu' } },
  { id: 'tower', name: { en: 'the tower', fr: 'la tour' } },
  { id: 'wheel', name: { en: 'the mill wheel', fr: 'la roue de moulin' } },
  { id: 'chair', name: { en: 'the chair', fr: 'la chaise' } },
  { id: 'jar', name: { en: 'the jar', fr: 'la jarre' } },
  { id: 'bowls', name: { en: 'the stack of bowls', fr: 'la pile de bols' } },
  { id: 'cage', name: { en: 'the birdcage', fr: 'la cage à oiseaux' } },
  { id: 'cart', name: { en: 'the cart on its end', fr: 'la charrette debout' } },
  { id: 'glass', name: { en: 'the hourglass', fr: 'le sablier' } },
  { id: 'horn', name: { en: 'the ship’s horn', fr: 'la corne de brume' } },
  { id: 'cactus', name: { en: 'the cactus', fr: 'le cactus' } },
]

/** A piece of the washing. */
export interface Piece {
  id: 'nightshirt' | 'stripes' | 'blue' | 'waistcoat' | 'trousers' | 'jacket' | 'coat' | 'shoe' | 'bonnet' | 'drawers'
  name: Text
}

/** The first piece, and Pompom’s own. */
export const NIGHTSHIRT: Piece = { id: 'nightshirt', name: { en: 'the nightshirt', fr: 'la chemise de nuit' } }
/** One for each animal of the herd. The two shirts end on the front poles, and the waistcoat stays where it is. */
export const GARMENTS: readonly Piece[] = [
  { id: 'stripes', name: { en: 'the striped shirt', fr: 'la chemise à rayures' } },
  { id: 'blue', name: { en: 'the blue shirt', fr: 'la chemise bleue' } },
  { id: 'waistcoat', name: { en: 'the waistcoat', fr: 'le gilet' } },
  { id: 'trousers', name: { en: 'the pair of trousers', fr: 'le pantalon' } },
  { id: 'jacket', name: { en: 'the jacket', fr: 'la veste' } },
  { id: 'coat', name: { en: 'the Sunday coat', fr: 'le manteau du dimanche' } },
]
/** What is left once all six are dressed: nothing of it on a short line, both on the longest. */
export const EXTRAS: readonly Piece[] = [
  { id: 'shoe', name: { en: 'the other shoe', fr: 'l’autre chaussure' } },
  { id: 'bonnet', name: { en: 'the bonnet', fr: 'le bonnet' } },
]
/** The last piece. Its pegs hold. */
export const DRAWERS: Piece = { id: 'drawers', name: { en: 'the long drawers', fr: 'le caleçon long' } }

/** What an animal does with a garment that lands on it, the first animal first. */
export const DRESSED: readonly Text[] = [
  { en: '{Piece} sails down on the first animal, which walks on as if nothing had happened.', fr: '{Piece} plane jusqu’au premier animal, qui continue comme si de rien n’était.' },
  { en: '{Piece} sails down on the second animal, which sets off as if to a wedding.', fr: '{Piece} plane jusqu’au deuxième animal, qui se met en route comme pour une noce.' },
  { en: '{Piece} sails down on the third animal, which starts on the buttons at once.', fr: '{Piece} plane jusqu’au troisième animal, qui s’attaque aussitôt aux boutons.' },
  { en: '{Piece} sails down on the fourth animal, which turns round twice to see itself from behind.', fr: '{Piece} plane jusqu’au quatrième animal, qui tourne deux fois sur lui-même pour se voir de dos.' },
  { en: '{Piece} sails down on the fifth animal, which looks the other way until it is over.', fr: '{Piece} plane jusqu’au cinquième animal, qui regarde ailleurs en attendant que ça passe.' },
  { en: '{Piece} sails down on the smallest animal, of which only the legs can be seen now.', fr: '{Piece} plane jusqu’au plus petit animal, dont on ne voit plus que les pattes.' },
]
/** What becomes of the extras. */
export const LANDED: readonly Text[] = [
  { en: 'The other shoe comes down on a horn and rides along.', fr: 'L’autre chaussure tombe sur une corne et y reste, bien droite.' },
  { en: 'The bonnet comes down on an ear, and the other ear goes to have a look.', fr: 'Le bonnet tombe sur une oreille, et l’autre oreille vient voir.' },
]

/** One new thing for every flight of the kite, by its number and never by the way somebody took. */
export const FLIGHTS: readonly Text[] = [
  { en: 'The cloth claps as the kite takes off, the walls clap back, and the whole herd looks round.', fr: 'La toile claque quand le cerf-volant s’envole, les parois claquent en réponse, et tout le troupeau se retourne.' },
  { en: 'Swifts fly in line behind the kite, as if it were one of theirs.', fr: 'Des martinets volent à la file derrière le cerf-volant, comme s’il était des leurs.' },
  { en: 'This time the kite lands upside down and hangs there with dignity.', fr: 'Cette fois, le cerf-volant se pose la tête en bas et y reste, très digne.' },
  { en: 'Pompom calls the kite’s name over the rock: “Stay.” It flies on.', fr: 'Pompon crie le nom du cerf-volant par-dessus le rocher : « Reste. » Il continue.' },
  { en: 'The kite is so light by now that it goes once round above the rock before it sits down.', fr: 'Le cerf-volant est devenu si léger qu’il fait un tour au-dessus du rocher avant de se poser.' },
  { en: 'A swift rides along on the crossbar of the kite and gets off when they land.', fr: 'Un martinet fait le voyage sur la baguette du cerf-volant et descend à l’arrivée.' },
]
export const LAST_FLIGHT: Text = { en: 'This time the kite flies slowly and sits down as if for the night. The wind has dropped, and white mist lies over the rock.', fr: 'Cette fois, le cerf-volant vole lentement et se pose comme pour la nuit. Le vent est tombé, et une brume blanche recouvre le rocher.' }

/** What is wrong here, and the way in. */
export const PLACE = {
  rock: {
    en: 'A rose rock stands in the dunes like a curtain that has turned to stone, with one blue slit in it. Last night the wind took a whole line of washing and wound it round the tail of a child’s kite, and a kite full of wet washing only gets from pole to pole. So it sits somewhere in the rock and drips. The owners of the washing stand outside, in a tablecloth, a curtain and one shoe.',
    fr: 'Une roche rose se dresse dans les dunes comme un rideau devenu pierre, avec une seule fente bleue. Cette nuit, le vent a emporté toute une corde de linge et l’a enroulée autour de la queue d’un cerf-volant d’enfant. Or un cerf-volant chargé de linge mouillé ne va que d’un mât à l’autre. Il est donc posé quelque part dans la roche, et il goutte. Les propriétaires du linge attendent dehors, avec une nappe, un rideau et une seule chaussure.',
  },
  pulled: {
    en: 'A child goes by backwards, on her heels. This is Pompom, who is eight. She is holding on to the line of her kite, the line is stronger than she is, and it pulls her into the slit.',
    fr: 'Une enfant passe à reculons, sur les talons. C’est Pompon, huit ans. Elle tient la ficelle de son cerf-volant, la ficelle est plus forte qu’elle et la tire dans la fente.',
  },
  boat: {
    en: 'In the first hall lies a stranded boat, and on top of its mast sits the kite. Pompom climbs up, takes the lowest piece of washing with both hands and steps back twice. The pegs pop, and it lands on her head: her own nightshirt. She puts it on.',
    fr: 'Dans la première salle est échouée une barque, et tout en haut du mât, il y a le cerf-volant. Pompon grimpe, prend à deux mains la pièce de linge la plus basse et recule de deux pas. Les pinces sautent, et le linge lui tombe sur la tête : c’est sa propre chemise de nuit. Elle l’enfile.',
  },
  bung: {
    en: 'She is still looking for the hole for her head when the kite is off, and its line has torn a bung out of the wall. Water comes, a river that has never been outside. The herd drinks first, Pompom washes her feet in it, and what is left lies down before yours. Then she runs ahead.',
    fr: 'Elle cherche encore par où passer la tête que déjà le cerf-volant est reparti, et sa ficelle a arraché une bonde de la paroi. De l’eau arrive, une rivière qui n’est jamais sortie. Le troupeau boit le premier, Pompon s’y lave les pieds, et ce qui reste vient se coucher devant les vôtres. Puis elle court devant.',
  },
  second: {
    en: 'Pompom waits at the foot of the steps. The lowest piece is yours: up, both hands, two steps back.',
    fr: 'Pompon attend au pied des marches. La pièce la plus basse est pour vous : monter, les deux mains, deux pas en arrière.',
  },
  view: {
    en: 'Your view goes up with the kite until the whole rock lies below you: flat tops in the sun, blue slits, round floors. Look for as long as you like, the kite only flies when a piece comes off. When you climb down, all of this is gone, and there are folded walls as high as a house and a strip of sky.',
    fr: 'Votre regard monte avec le cerf-volant, jusqu’à tenir tout le rocher sous vos yeux : des sommets plats au soleil, des fentes bleues, des sols ronds. Regardez aussi longtemps que vous voulez, le cerf-volant ne s’envole que si une pièce se détache. En bas, tout cela disparaît : il n’y a plus que des parois plissées, hautes comme une maison, et une bande de ciel.',
  },
  storeys: {
    en: 'Pale floors lie one storey higher. Between high and low there are eight broad steps, or the upper floor just ends. Over a ledge like that you can drop down, and nobody gets up again.',
    fr: 'Les sols clairs sont un étage plus haut. Entre le haut et le bas, il y a huit larges marches, ou bien le sol du haut s’arrête net. D’un tel ressaut, on peut sauter en bas, mais personne n’y remonte.',
  },
  /** For whoever has shown before that they know how it goes. */
  again: {
    en: 'You know the way in. The nightshirt lands on Pompom all the same, the bung pops, the river lies down before your feet, and two animals are dressed before you have caught your breath. The rock has turned over since you were here, and the slits run another way.',
    fr: 'Vous connaissez l’entrée. La chemise de nuit tombe quand même sur Pompon, la bonde saute, la rivière se couche devant vos pieds, et deux animaux sont habillés avant que vous ayez repris votre souffle. Depuis votre dernière visite, le rocher s’est retourné, et les passages ne sont plus les mêmes.',
  },
} satisfies Record<string, Text>

/** How a slit was. */
export const HOW = {
  /** One after the other, so that nobody reads the same twice running. */
  bend: [
    { en: 'The slit bends once, and what lies behind you is gone.', fr: 'Le passage tourne une fois, et ce qui était derrière vous a disparu.' },
    { en: 'Blue shade, one edge in the sun, a bend.', fr: 'De l’ombre bleue, une arête au soleil, un tournant.' },
    { en: 'The walls give you back your steps, one at a time.', fr: 'Les parois vous rendent vos pas, un par un.' },
    { en: 'Folds of rock on both sides, a strip of sky, a bend.', fr: 'Des plis de roche des deux côtés, une bande de ciel, un tournant.' },
  ],
  straight: { en: 'The slit runs straight on to the next hall.', fr: 'Le passage file tout droit jusqu’à la salle suivante.' },
  up: { en: 'Eight broad steps lead up.', fr: 'Huit larges marches montent.' },
  down: { en: 'Eight broad steps lead down.', fr: 'Huit larges marches descendent.' },
  drop: { en: 'The floor ends, and you drop down.', fr: 'Le sol s’arrête, et vous sautez en bas.' },
  foot: { en: 'Round the bend the slit ends at a wall twice as high as you are. A hall begins up there, and nobody gets up to it from here.', fr: 'Après le tournant, le passage finit au pied d’un mur deux fois plus haut que vous. Une salle commence là-haut, et d’ici, personne n’y monte.' },
  back: { en: 'You take the same slit back.', fr: 'Vous reprenez le même passage en sens inverse.' },
} satisfies Record<string, Text | readonly Text[]>

/** What the river does there as long as it only follows. */
export const BEHIND = {
  bend: [
    { en: 'The river trots along behind you.', fr: 'La rivière trotte derrière vous.' },
    { en: 'What splashes behind you are your own animals.', fr: 'Ce qui patauge derrière vous, ce sont vos propres animaux.' },
    { en: 'The water stops when you stop.', fr: 'L’eau s’arrête quand vous vous arrêtez.' },
  ],
  up: { en: 'The river hops up behind you.', fr: 'La rivière les saute une à une derrière vous.' },
  down: { en: 'The river tumbles after you.', fr: 'La rivière les dégringole derrière vous.' },
  drop: { en: 'The river falls after you.', fr: 'La rivière tombe derrière vous.' },
  foot: { en: 'The river runs against it and turns round.', fr: 'La rivière s’y cogne et fait demi-tour.' },
  back: [
    { en: 'The river lets you through and turns round as well.', fr: 'La rivière vous laisse passer et se retourne aussi.' },
    { en: 'The herd turns round too, and the last one is the first now.', fr: 'Le troupeau se retourne aussi, et le dernier passe en tête.' },
    { en: 'The river steps aside and comes back with you.', fr: 'La rivière s’écarte et revient avec vous.' },
  ],
} satisfies Record<string, Text | readonly Text[]>

/** What it does once it has gone ahead: when somebody comes after it, and when they go another way. */
export const BEFORE = {
  followed: { en: 'The river runs in front, stops at a corner and waits for you.', fr: 'La rivière court devant, s’arrête à un coin et vous attend.' },
  left: { en: 'The river notices, turns round and runs past your feet once more.', fr: 'La rivière s’en aperçoit, fait demi-tour et repasse devant vos pieds.' },
} satisfies Record<string, Text>

/** What somebody finds in the hall behind a slit. */
export const HALL = {
  dry: { en: 'The floor here is dry.', fr: 'Ici, le sol est sec.' },
  wet: { en: 'The floor here is wet already.', fr: 'Ici, le sol est déjà mouillé.' },
  kite: { en: 'And up there sits the kite and drips.', fr: 'Et là-haut, le cerf-volant goutte.' },
} satisfies Record<string, Text>

/** The last hall, where nothing happens until somebody takes the last piece. */
export const QUIET: Text = { en: 'Nothing else moves. In the wet clay of the wall are rows of old prints: seeds, shells, hands. Below them lie one seed and one shell. The kite hangs on its pole like washing itself, with one last piece on its tail.', fr: 'Rien d’autre ne bouge. Dans l’argile humide de la paroi, il y a des rangées de vieilles empreintes : des graines, des coquilles, des mains. Au-dessous, une graine et une coquille. Le cerf-volant pend à son mât comme s’il était lui-même du linge, avec une dernière pièce à la queue.' }

/** Where a way out lies for somebody on the floor, in steps of 30 degrees: 0 straight on, less than that to the left. */
export const SIDES: Record<number, Text> = {
  [-150]: { en: 'Behind you, a little to the left', fr: 'Derrière vous, un peu à gauche' },
  [-120]: { en: 'Left and a little back', fr: 'À gauche, un peu en arrière' },
  [-90]: { en: 'Left', fr: 'À gauche' },
  [-60]: { en: 'Half left', fr: 'En biais à gauche' },
  [-30]: { en: 'A little to the left', fr: 'Un peu à gauche' },
  0: { en: 'Straight on', fr: 'Tout droit' },
  30: { en: 'A little to the right', fr: 'Un peu à droite' },
  60: { en: 'Half right', fr: 'En biais à droite' },
  90: { en: 'Right', fr: 'À droite' },
  120: { en: 'Right and a little back', fr: 'À droite, un peu en arrière' },
  150: { en: 'Behind you, a little to the right', fr: 'Derrière vous, un peu à droite' },
  180: { en: 'Behind you', fr: 'Derrière vous' },
}

/** The river goes ahead of somebody who has run too far, and shows the rest of the way: the first time, and any other. */
export const AHEAD = {
  first: { en: 'The river, always behind you so far, runs past your feet, round a corner, and waits there.', fr: 'La rivière, qui était toujours derrière vous, file devant vos pieds, passe un coin et attend là.' },
  again: { en: 'The river runs past your feet once more, round a corner, and waits there.', fr: 'De nouveau, la rivière file devant vos pieds, passe un coin et attend là.' },
} satisfies Record<string, Text>

export const PRESSED: Record<'seed' | 'shell', Text> = {
  seed: { en: 'The print of a seed stays in the wall, among the old ones.', fr: 'L’empreinte d’une graine reste dans la paroi, parmi les anciennes.' },
  shell: { en: 'The print of a shell stays in the wall, among the old ones.', fr: 'L’empreinte d’une coquille reste dans la paroi, parmi les anciennes.' },
}

export const ENDING = {
  up: { en: 'The long drawers, both hands, two steps back. This time the pegs hold. The wind is back, and it is you who goes up.', fr: 'Le caleçon long, les deux mains, deux pas en arrière. Cette fois, les pinces tiennent. Le vent est revenu, et c’est vous qui montez.' },
  picture: { en: 'Under the kite hang your own boots, and under them lies the canyon, with the river in the shape of your run. Round the foot of the rock six animals in other people’s clothes trot home in single file.', fr: 'Sous le cerf-volant, il y a vos bottes, et sous vos bottes, le canyon, où la rivière a pris la forme de votre course. Au pied du rocher, six animaux dans les habits des autres rentrent au trot, à la queue leu leu.' },
  landing: { en: 'Once round over the whole rock, then down to the washing line. Peg catches the end of the old line and knots his better one to it. Behind you the river has come out at the side of the rock and goes on past the camp to the road.', fr: 'Un tour au-dessus de tout le rocher, puis la descente jusqu’à la corde à linge. Piquet attrape le bout de la vieille ficelle et y noue la sienne, bien meilleure. Derrière vous, la rivière est sortie sur le côté du rocher ; elle passe devant le camp et file vers la route.' },
  clothes: { en: 'Everybody takes their things back from the animals, all but the waistcoat.', fr: 'Chacun reprend ses affaires aux animaux, sauf le gilet.' },
  shirts: { en: 'And two shirts go up on the front poles, to stay.', fr: 'Et deux chemises montent sur les mâts de devant, pour y rester.' },
  /** For whoever walks out through the front slit before the last piece. */
  out: { en: 'You walk out through the front slit, and the river comes along. The kite sits at its stake already, with the rest of the washing on its tail, and people help themselves.', fr: 'Vous sortez par la fente de devant, et la rivière vous suit. Le cerf-volant est déjà à son piquet, avec le reste du linge à la queue, et chacun se sert.' },
} satisfies Record<string, Text>

export const SAY = {
  /** Peg, at the entrance. */
  in: { en: 'Go in as far as you like. Everybody comes out somewhere.', fr: 'Entrez aussi loin que vous voulez. On finit toujours par ressortir quelque part.' },
  maze: { en: 'It is not a maze. A maze knows what it wants.', fr: 'Ce n’est pas un labyrinthe. Un labyrinthe sait ce qu’il veut.' },
  notes: { en: 'Nothing is scored in there. Rock does not take notes.', fr: 'Là-dedans, rien n’est évalué. Le rocher ne prend pas de notes.' },
  /** If the scribe is awake, with a nod to it. */
  plume: { en: 'That one does. No House reads them.', fr: 'Elle, si. Aucune Maison ne les lit.' },
  /** Pompom, about her kite. */
  stay: { en: 'It is called Stay. It never does.', fr: 'Il s’appelle Reste. Il ne reste jamais.' },
  /** Pompom, when the river hops up the first stair. */
  stairs: { en: 'Nobody has told it which way is down.', fr: 'Personne ne lui a dit où est le bas.' },
  /** Pompom, to whoever goes home early. */
  itself: { en: 'It came back by itself. It only does that when nobody is looking.', fr: 'Il est revenu tout seul. Il ne fait ça que quand personne ne regarde.' },
  /** Whoever the waistcoat belonged to. */
  waistcoat: { en: 'It looks better on him.', fr: 'Il lui va mieux qu’à moi.' },
  shirts: { en: 'It dries faster up there.', fr: 'Ça sèche plus vite, là-haut.' },
  /** Peg, to everybody. */
  somewhere: { en: 'Everybody comes out somewhere else. It is the only rule we have found.', fr: 'Tout le monde ressort ailleurs. C’est la seule règle qu’on ait trouvée.' },
  /** Peg, when somebody takes the kite off its stake again. */
  asleep: { en: 'Mind out, it turns over in its sleep.', fr: 'Attention, il se retourne en dormant.' },
} satisfies Record<string, Text>
