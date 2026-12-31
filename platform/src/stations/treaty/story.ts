import type { Text } from '@/i18n/text'

/**
 * The names of things and people at the carpet, and what happens there whatever anybody does. In the world Spout
 * says four sentences and everything else is done by hand; the page without a world tells it in words.
 *
 * The age and gender of the six elders are dealt with the tale, so no sentence may give them one.
 */

/** A thing on a sledge. French bends the article with what stands before it, so the forms are written out. */
export interface Named {
  name: Text
  the: Text
  /** Where something is, and in French also where it goes. */
  at: Text
  /** After "from" and "round". */
  of: Text
}

/** From the carpet upstream, by `Thing`. */
export const GOODS: readonly Named[] = [
  { name: { en: 'trough', fr: 'abreuvoir' }, the: { en: 'the trough', fr: 'l’abreuvoir' }, at: { en: 'at the trough', fr: 'à l’abreuvoir' }, of: { en: 'the trough', fr: 'de l’abreuvoir' } },
  { name: { en: 'pen', fr: 'enclos' }, the: { en: 'the pen', fr: 'l’enclos' }, at: { en: 'at the pen', fr: 'à l’enclos' }, of: { en: 'the pen', fr: 'de l’enclos' } },
  { name: { en: 'raft', fr: 'radeau' }, the: { en: 'the raft', fr: 'le radeau' }, at: { en: 'at the raft', fr: 'au radeau' }, of: { en: 'the raft', fr: 'du radeau' } },
  { name: { en: 'well-sweep', fr: 'balancier' }, the: { en: 'the well-sweep', fr: 'le balancier' }, at: { en: 'at the well-sweep', fr: 'au balancier' }, of: { en: 'the well-sweep', fr: 'du balancier' } },
]

/** What the two children by the road quarrel over. */
export const TOYS: readonly Named[] = [
  { name: { en: 'tub', fr: 'baquet' }, the: { en: 'the tub', fr: 'le baquet' }, at: { en: 'at the tub', fr: 'au baquet' }, of: { en: 'the tub', fr: 'du baquet' } },
  { name: { en: 'swing', fr: 'balançoire' }, the: { en: 'the swing', fr: 'la balançoire' }, at: { en: 'at the swing', fr: 'à la balançoire' }, of: { en: 'the swing', fr: 'de la balançoire' } },
]

/** By `Camp`: potters on the left, weavers on the right. */
export const CAMP_NAMES: readonly [Text, Text] = [
  { en: 'the potters', fr: 'les potiers' },
  { en: 'the weavers', fr: 'les tisserands' },
]

/** Where something stands that is nearer to one camp than to the other. */
export const SIDES: readonly [Text, Text] = [
  { en: 'on the potters’ side', fr: 'du côté des potiers' },
  { en: 'on the weavers’ side', fr: 'du côté des tisserands' },
]

/** Whoever walks to and fro all day for a camp. */
export const SOMEBODY: readonly [Text, Text] = [
  { en: 'one of the potters', fr: 'quelqu’un du camp des potiers' },
  { en: 'one of the weavers', fr: 'quelqu’un du camp des tisserands' },
]

/** What somebody takes along who walks all day from one thing to the next, by the nearer of the two. */
export const LOADS: readonly Text[] = [
  { en: 'with a goat on a string', fr: 'une chèvre au bout d’une ficelle' },
  { en: 'with an armful of hay', fr: 'une brassée de foin dans les bras' },
  { en: 'with a dripping bucket', fr: 'un seau qui goutte à la main' },
]

export const SPOUT: Text = { en: 'Spout', fr: 'Goulot' }
export const BOLSTER: Text = { en: 'Bolster', fr: 'Traversin' }

/** Cork is a potter, Comb a weaver with a small sister. */
export const CHILDREN: readonly [Text, Text] = [{ en: 'Cork', fr: 'Bouchon' }, { en: 'Comb', fr: 'Peigne' }]

/** Everything that is said aloud. */
export const SAY = {
  welcome: { en: 'Come in. The carpet belongs to nobody. That is why people can meet on it.', fr: 'Entrez. Le tapis n’est à personne. C’est pour cela qu’on peut s’y retrouver.' },
  gate: { en: 'This gate is not stuck. Two camps cannot agree when to open it.', fr: 'Cette vanne n’est pas coincée. Ce sont deux camps qui n’arrivent pas à s’entendre sur le moment de l’ouvrir.' },
  law: { en: 'There is tea. When the kettle is empty, everyone goes home and lives with what stands there. It is our only law.', fr: 'Il y a du thé. Quand la bouilloire est vide, chacun rentre chez soi et vit avec ce qui est là. C’est notre seule loi.' },
  empty: { en: 'The kettle is empty. What stands, stands.', fr: 'La bouilloire est vide. Ce qui est là reste là.' },
  cushions: { en: 'Red ones for speeches. Grey ones for decisions. I rent out mostly red.', fr: 'Les rouges pour les discours. Les gris pour les décisions. Je loue surtout des rouges.' },
} satisfies Record<string, Text>

/** The elders of one ford, always the same two, whatever they are at odds about. */
export interface Pair {
  names: readonly [Text, Text]
  /** How they come down from the gate. */
  arrive: Text
  /** What becomes of everybody once the tea is gone, the same however things stand. */
  after: Text
}

export const PAIRS: readonly Pair[] = [
  {
    names: [{ en: 'Jug', fr: 'Pichet' }, { en: 'Bobbin', fr: 'Bobine' }],
    arrive: {
      en: 'Jug, for the potters, and Bobbin, for the weavers, let go of the ropes and come down. They stop at opposite ends of the carpet in exactly the same posture, one hand on the hip, and neither of them notices.',
      fr: 'Pichet, pour les potiers, et Bobine, pour les tisserands, lâchent les cordes et descendent. À chaque bout du tapis, la même pose, une main sur la hanche, et personne ne s’en aperçoit.',
    },
    after: {
      en: 'Nobody pulls any more. Jug and Bobbin dip the well-sweep once and carry the bucket to the trough, each with a hand on the handle. Then they sit down side by side on the wall, and Spout puts on a fresh kettle. That one will not decide anything. A little green comes up between the stones. Up at the gate only four people are left on the ropes, and they lean back a little less.',
      fr: 'Plus personne ne tire. Pichet et Bobine abaissent une fois le balancier et portent le seau à l’abreuvoir, une main de chaque côté de l’anse. Puis les deux s’assoient sur le mur, côte à côte, et Goulot remet de l’eau à chauffer. Ce thé-là ne décidera de rien. Un peu de vert pointe entre les pierres. Là-haut, à la vanne, il n’y a plus que quatre personnes aux cordes, et elles se penchent un peu moins.',
    },
  },
  {
    names: [{ en: 'Sieve', fr: 'Tamis' }, { en: 'Tassel', fr: 'Houppette' }],
    arrive: {
      en: 'Sieve, for the potters, and Tassel, for the weavers, have not looked at each other for years. They arrive at the same moment, as always.',
      fr: 'Tamis, pour les potiers, et Houppette, pour les tisserands, ne se regardent plus depuis des années. Cela ne les empêche pas d’arriver en même temps, comme toujours.',
    },
    after: {
      en: 'Sieve and Tassel carry the bucket from the well-sweep to the trough without looking at each other and without spilling a drop. On the way one of them begins to hum, and the other joins in, half a tone lower. The goat that belongs to nobody drinks what is left in the cups. Up at the gate the last two let go, the ropes drop, and the creaking stops that has been in everybody’s ears since the road. The gate stays shut all by itself. Six people look at it for a while.',
      fr: 'Tamis et Houppette portent le seau du balancier à l’abreuvoir sans se regarder et sans renverser une goutte. En chemin, on fredonne d’un côté de l’anse, puis des deux, à un demi-ton près. La chèvre qui n’est à personne finit les tasses. Là-haut, à la vanne, les deux dernières personnes lâchent prise, les cordes tombent, et le grincement qu’on avait dans les oreilles depuis la route s’arrête. La vanne reste fermée, toute seule. Six personnes la regardent un moment.',
    },
  },
  {
    names: [{ en: 'Tongs', fr: 'Pincette' }, { en: 'Heddle', fr: 'Navette' }],
    arrive: {
      en: 'Tongs, for the potters, and Heddle, for the weavers, come down last. Whenever tea is poured, each of them blows on the other’s cup.',
      fr: 'Pincette, pour les potiers, et Navette, pour les tisserands, descendent en dernier. Dès qu’on verse du thé, Pincette souffle sur la tasse de Navette, et Navette sur celle de Pincette.',
    },
    after: {
      en: 'Tongs and Heddle carry the last bucket to the trough and sit down on the wall with the four others. It is getting hard to say where the potters end and the weavers begin. Spout pours for all six.',
      fr: 'Pincette et Navette portent le dernier seau à l’abreuvoir, puis rejoignent les quatre autres sur le mur. On ne voit plus très bien où finissent les potiers et où commencent les tisserands. Goulot sert tout le monde.',
    },
  },
]

/** What a visitor finds on the way in, by the road and on a later visit. */
export const ARRIVAL = {
  gate: {
    en: 'At the head of a dry river bed stands a gate, one great slab of stone in its groove, with a rope on either side. On each rope three people lean back with their heels in the sand, potters on the left, weavers on the right. The slab shivers and stays where it is. It has been like this for forty years.',
    fr: 'Au bout du lit à sec d’une rivière, une vanne : une grande dalle de pierre dans sa rainure, une corde de chaque côté. À chaque corde, trois personnes penchées en arrière, les talons dans le sable, les potiers à gauche, les tisserands à droite. La dalle frémit et reste où elle est. Cela dure depuis quarante ans.',
  },
  cups: {
    en: 'Two children run towards you, one from each camp, each with a cup of tea and each first. You take one and drink it. The other child shrugs and drinks the other one.',
    fr: 'Deux enfants accourent, un de chaque camp, chacun avec une tasse de thé et chacun le premier. Vous en prenez une et la buvez. L’autre enfant hausse les épaules et vide la sienne.',
  },
  things: {
    en: 'Once the water runs, nothing in the river bed can be moved any more. At three fords stand a trough, a goat pen, a raft and a well-sweep, the long pole that dips a bucket, and each camp first wants all of them where it has always wanted them.',
    fr: 'Une fois que l’eau coulera, plus rien ne pourra bouger dans le lit de la rivière. Or, à trois gués, il y a un abreuvoir, un enclos à chèvres, un radeau et un balancier de puits, et chaque camp veut d’abord les voir là où il les a toujours voulus.',
  },
  again: {
    en: 'The gate is shut again, and the six are back on their ropes. The water was too loud at night. Cork and Comb are on the swing.',
    fr: 'La vanne est de nouveau fermée, et les six ont repris les cordes. L’eau faisait trop de bruit la nuit. Bouchon et Peigne sont sur la balançoire.',
  },
} satisfies Record<string, Text>

/** What happens when nobody hangs on the ropes any more. */
export const GATE_OPENS: readonly Text[] = [
  {
    en: 'Up at the gate Cork and Comb are tugging already, one at each rope. You take hold of one of them, and the other child lets go and comes running. The six on the wall get up. For the first time in forty years everybody pulls the same way, and the slab slides.',
    fr: 'Là-haut, à la vanne, Bouchon et Peigne tirent déjà, chacun sur une corde. Vous en prenez une ; l’autre enfant lâche la sienne et accourt. Les six du mur se lèvent. Pour la première fois depuis quarante ans, tout le monde tire du même côté, et la dalle glisse.',
  },
  {
    en: 'The water comes at a walking pace, a hand deep along the walls and up to the knee in the middle. A raft lifts off its sledge and floats. Bolster watches his cushions leave in single file, and from next week on he rents out boats. The tub, a bath without water for as long as Cork can remember, gets its first bucket. Then the six sit down side by side on the wall and put their feet in the river.',
    fr: 'L’eau arrive au pas, profonde d’une main le long des murs, jusqu’au genou au milieu. Un radeau quitte son traîneau et flotte. Traversin regarde ses coussins partir à la file ; dès la semaine prochaine, il louera des barques. Le baquet, une baignoire sans eau depuis que Bouchon est au monde, reçoit son premier seau. Puis les six s’assoient côte à côte sur le mur et mettent les pieds dans la rivière.',
  },
]

/** The practice in words. Where the two sets of rules differ, the first text belongs to the first set. */
export const LESSON = {
  trouble: {
    en: 'Cork and Comb, the two with the cups, have the same trouble in small, with a tub and a swing on sledges. Five hollows are worn into the ruts, and the sledges stand in them. On this page the hollows are numbered, from 1 at the potters’ end on the left to 5 at the weavers’ end on the right.',
    fr: 'Bouchon et Peigne, les deux enfants aux tasses, ont le même problème en petit, avec un baquet et une balançoire posés sur des traîneaux. Cinq creux sont usés dans les ornières, et les traîneaux s’y calent. Sur cette page, les creux portent des numéros, du 1, au bout des potiers, à gauche, au 5, au bout des tisserands, à droite.',
  },
  pulls: [
    {
      en: 'Cork, a potter, pulls at both of them to the left. Comb, a weaver, pulls at both to the right, just as hard. Nothing moves. In the end Cork is left with a hand on the swing, at the potters’ end, and Comb with a hand on the tub, at the weavers’ end.',
      fr: 'Bouchon, côté potiers, tire sur les deux vers la gauche. Peigne, côté tisserands, tire sur les deux vers la droite, avec la même force. Rien ne bouge. À la fin, Bouchon garde une main sur la balançoire, au bout des potiers, et Peigne une main sur le baquet, au bout des tisserands.',
    },
    {
      en: 'Cork, a potter, pulls at both of them to the left. Comb, a weaver, pulls only at the swing, to the right and just as hard. She leaves the tub alone and looks from the tub to the swing and back. Nothing moves. In the end both are left with a hand on the swing, at the weavers’ end.',
      fr: 'Bouchon, côté potiers, tire sur les deux vers la gauche. Peigne, côté tisserands, ne tire que sur la balançoire, vers la droite et avec la même force. Elle laisse le baquet en paix et regarde tour à tour le baquet et la balançoire. Rien ne bouge. À la fin, les deux gardent une main sur la balançoire, au bout des tisserands.',
    },
  ],
  cup: { en: 'Spout sets a cup of tea on the potters’ end of {the}.', fr: 'Goulot pose une tasse de thé au bout {of}, côté potiers.' },
  grips: { en: 'One hand on a thing means that this one matters more. Both arms round it mean that it matters at least twice as much.', fr: 'Une main sur une chose veut dire que celle-ci compte plus que l’autre. Les deux bras autour, qu’elle compte au moins deux fois plus.' },
  second: { en: 'Then he pushes a second cup to the edge of the tray, looks at you, and looks at Comb.', fr: 'Puis il pousse une deuxième tasse au bord du plateau, vous regarde, et regarde Peigne.' },
  before: { en: 'Until then both of them had a hand on what matters less to them.', fr: 'Jusque-là, les deux avaient la main sur ce qui compte le moins.' },
  carpet: {
    en: 'Now Spout unrolls a small carpet with two grey cushions, sets a cup before the left one, and leaves the other cup to you. The cushions come from Bolster, who rents them out by the road.',
    fr: 'Goulot déroule alors un petit tapis avec deux coussins gris, pose une tasse devant celui de gauche et vous laisse l’autre tasse. Les coussins viennent de chez Traversin, qui en loue au bord de la route.',
  },
  pulling: {
    en: 'Whoever can live with how things stand sits down. Whoever cannot goes and pulls at the thing that costs them most.',
    fr: 'Qui peut s’accommoder de la disposition s’assoit. Qui ne le peut pas va tirer sur la chose qui lui coûte le plus.',
  },
  yours: {
    en: 'Spout folds his arms. The rest is yours. Haul the two things to where both children can live with them, and set out tea again to see whether they can. There is enough for three more meetings.',
    fr: 'Goulot croise les bras. La suite est à vous : tirez les deux choses là où les deux enfants peuvent s’en accommoder, puis resservez le thé pour voir si c’est le cas. Il en reste pour trois rencontres.',
  },
  settled: { en: 'Spout turns the kettle over. Cork and Comb sit on the carpet until it gets cold, and then they try out the swing.', fr: 'Goulot retourne la bouilloire. Bouchon et Peigne restent sur le tapis jusqu’à ce qu’il fasse frais, puis vont essayer la balançoire.' },
  helped: {
    en: 'Spout turns the kettle over, gets up, and hauls the tub to hollow {x} and the swing to hollow {y}. Cork and Comb sit down on the carpet.',
    fr: 'Goulot retourne la bouilloire, se lève et tire le baquet jusqu’au creux {x} et la balançoire jusqu’au creux {y}. Bouchon et Peigne s’assoient sur le tapis.',
  },
} satisfies Record<string, Text | readonly Text[]>

/** What one sees of the elders, of whoever walks to and fro, and of the things. */
export const SEEN = {
  /** Both pull when they come down, the left one first. */
  pulls: [
    { en: '{who} pulls at all four things, one after the other, to the {side}.', fr: '{who} tire sur les quatre choses, l’une après l’autre, vers la {side}.' },
    { en: '{who} pulls at all four to the {side}, just as hard.', fr: '{who} tire aussi sur les quatre, vers la {side}, avec la même force.' },
  ],
  leaves: [
    {
      en: '{who} pulls at three of the four things, one after the other, to the {side}, but leaves {the} alone and looks from {the} to {that} and back.',
      fr: '{who} tire sur trois des quatre choses, l’une après l’autre, vers la {side}, mais laisse {the} en paix et regarde tour à tour {the} et {that}.',
    },
    {
      en: '{who} pulls at three of them to the {side}, just as hard, but leaves {the} alone and looks from {the} to {that} and back.',
      fr: '{who} tire sur trois d’entre elles, vers la {side}, avec la même force, mais laisse {the} en paix et regarde tour à tour {the} et {that}.',
    },
  ],
  still: { en: 'Nothing moves.', fr: 'Rien ne bouge.' },
  hands: { en: 'In the end {a} is left with a hand on {x}, and {b} with a hand on {y}.', fr: 'À la fin, {a} garde une main sur {x}, et {b} une main sur {y}.' },
  sameHand: { en: 'In the end both are left with a hand on {x}.', fr: 'À la fin, les deux gardent une main sur {x}.' },
  sides: [{ en: 'left', fr: 'gauche' }, { en: 'right', fr: 'droite' }],

  stays: { en: '{who} comes to {the}, drinks, looks back at {from}, and stays: {grip}.', fr: '{who} vient {at}, boit, jette un regard vers {from} et reste : {grip}.' },
  returns: { en: '{who} comes to {the}, drinks, looks back at {from}, and returns to it: {grip}.', fr: '{who} vient {at}, boit, jette un regard vers {from} et y revient : {grip}.' },
  hand: { en: 'one hand on {the}', fr: 'une main sur {the}' },
  arms: { en: 'both arms round {the}', fr: 'les deux bras autour {of}' },
  shrugs: { en: '{who} has compared these two before, shrugs, and stays {at}. The cup stays full.', fr: '{who} a déjà comparé les deux, hausse les épaules et reste {at}. La tasse reste pleine.' },
  crosses: { en: '{who} has compared these two before and goes straight to {the}. The cup stays full.', fr: '{who} a déjà comparé les deux et va droit {at}. La tasse reste pleine.' },

  meets: { en: '{a} and {b} step onto the carpet, drink, and look at the things for a while.', fr: '{a} et {b} montent sur le tapis, boivent et regardent un moment les choses.' },
  bothSit: { en: 'Both sit down.', fr: 'Les deux s’assoient.' },
  oneSits: { en: '{a} sits down. {b} goes off to {the} and pulls it {to}.', fr: '{a} s’assoit. {b} s’en va tirer sur {the}, {to}.' },
  twoPull: { en: '{a} goes off to {the} and pulls it {to}, {b} to {that} and pulls it {too}.', fr: '{a} s’en va tirer sur {the}, {to}, et {b} sur {that}, {too}.' },
  samePull: { en: 'Both go off to {the}. {a} pulls it {to}, {b} {too}.', fr: 'Les deux s’en vont tirer sur {the}, {a} {to}, {b} {too}.' },
  samePullSameWay: { en: 'Both go off to {the} and pull it {to}.', fr: 'Les deux s’en vont tirer sur {the}, {to}.' },
  to: [{ en: 'to the left', fr: 'vers la gauche' }, { en: 'to the right', fr: 'vers la droite' }],
  beside: { en: 'towards {the}', fr: 'vers {the}' },

  hauls: { en: 'You haul {the} to hollow {n}.', fr: 'Vous tirez {the} jusqu’au creux {n}.' },
  rises: { en: '{who} gets up from the carpet.', fr: '{who} quitte le tapis.' },
  bothRise: { en: 'Both get up from the carpet.', fr: 'Les deux quittent le tapis.' },
  sitsAgain: { en: '{who} sits down on the carpet again.', fr: '{who} se rassoit sur le tapis.' },
  bothSitAgain: { en: 'Both sit down on the carpet again.', fr: 'Les deux se rassoient sur le tapis.' },

  walks: { en: 'All day long {who} walks from {from} to {to} and back, {load}.', fr: 'Toute la journée, {who} va {of} {at} et revient, {load}.' },
  bothWalk: {
    en: 'All day long one of the potters and one of the weavers walk from {from} to {to} and back, each {load}. They pass each other without a greeting.',
    fr: 'Toute la journée, quelqu’un de chaque camp va {of} {at} et revient, {load}. Les deux se croisent sans se saluer.',
  },
  rests: { en: 'Now {from} and {to} stand in line, and {who} rests between them, {load}.', fr: 'À présent, {from} et {to} sont en ligne, et {who} se repose entre les deux, {load}.' },
  bothRest: { en: 'Now {from} and {to} stand in line, and the two walkers rest between them, back to back.', fr: 'À présent, {from} et {to} sont en ligne. Quelqu’un de chaque camp se repose entre les deux, dos à dos.' },
  runs: { en: 'Comb’s small sister runs from {from} to {to} and back without a stop. She wants to jump from {to} into {from}.', fr: 'La petite sœur de Peigne court {of} {at} et retour, sans s’arrêter. Elle voudrait sauter {ofTo} dans {from}.' },
  sits: { en: 'Now {from} and {to} stand in line, and Comb’s small sister sits between them.', fr: 'À présent, {from} et {to} sont en ligne, et la petite sœur de Peigne est assise entre les deux.' },
} satisfies Record<string, Text | readonly Text[]>
