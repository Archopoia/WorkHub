import { trBoth, type Text } from '@/i18n/text'
import { PRACTICE_GOES } from '../common'
import { BACK, OFF, possible, things, type Form, type State, type Thing } from './rules'
import { castOf, wearersOf } from './scene'
import { ANIMALS, SAY } from './story'

/**
 * The morning without a world, as pages one turns: what there is to see, and what two hands can do next.
 * Kept apart from the page that shows them, so that every way through can be walked by a test.
 */

/** What the pages have to remember by themselves, because no record knows it. */
export interface Turn {
  /** Coming in by a road for whoever has been here before; the three beats of the practice; then the day. */
  at: 'road' | 'nose' | 'arms' | 'there' | 'day'
  /** Goes at the practice that missed. */
  missed: number
  /** The small kettle has had its quiet. */
  whistled: boolean
}

export interface Choice {
  label: Text
  /** What the rules hear of it. */
  thing?: Thing
  /** Where the pages go on, if the thing itself does not say so. */
  to?: Turn
  /** Ends the practice: whether these hands have shown that they know what is wanted. */
  proof?: boolean
}

export interface Page {
  head: Text
  /** In the order in which they are read. Some of them are said by Saucer. */
  lines: ReadonlyArray<Text | { says: Text }>
  choices: readonly Choice[]
}

/** The first line of every page. The notice above it was written for the world. */
export const UNNOTED: Text = {
  en: 'On paper nobody walks, so nothing is noted here. The tea is the same.',
  fr: 'Sur le papier, personne ne marche : ici, rien n’est noté. Le thé est le même.',
}

/** The words of a practice, one for the small kettle and one for the first jar. */
interface Lesson {
  head: Text
  opening: readonly Text[]
  pull: Text
  off: Text
  /** Where it belongs, shown and not said. */
  arm: Text
  give: Text
  /** Two places where it would not stay for long. */
  elsewhere: readonly [Text, Text]
  /** After a go that missed. */
  again: readonly [Text, Text]
  /** After the last of them. */
  herself: Text
  there: { head: Text; told: Text; says: Text; on: Text }
}

const KETTLE: Lesson = {
  head: { en: 'A kettle on a nose', fr: 'Une bouilloire sur le museau' },
  opening: [
    {
      en: 'You wake up against something warm, and it yawns. On the far side of a round floor of pale stone stands a kettle as tall as a house, with the sun in the arch of its handle. It nods, lets go of a single drop, and rocks back.',
      fr: 'Vous vous réveillez contre quelque chose de chaud, et ce quelque chose bâille. De l’autre côté d’un grand rond de pierre claire se dresse une bouilloire haute comme une maison, le soleil dans l’arc de son anse. Elle pique du nez, lâche une seule goutte et se redresse.',
    },
    {
      en: 'Tock. Something has walked into you: {beast}. A small kettle is jammed on its nose, right up to the ears, and it is breathing through the spout.',
      fr: 'Toc. Quelque chose vous rentre dedans : {beast}. Une petite bouilloire lui couvre le museau jusqu’aux oreilles, et elle respire par le bec.',
    },
    {
      en: 'Saucer comes after it. In one hand she holds a saucer, and with the other she pulls at the kettle. The animal slides along behind her. She looks at your two hands.',
      fr: 'Soucoupe arrive derrière. D’une main, elle tient une soucoupe ; de l’autre, elle tire sur la bouilloire, et la bête glisse à sa suite. Soucoupe regarde vos deux mains.',
    },
  ],
  pull: { en: 'Take hold of the kettle and pull', fr: 'Saisir la bouilloire et tirer' },
  off: {
    en: 'You walk backwards. The ears come out first, and then, with a plop, a nose that takes a deep breath. The kettle is in your arms.',
    fr: 'Vous reculez. Les oreilles sortent d’abord, puis, plop, un museau qui prend une grande inspiration. La bouilloire est dans vos bras.',
  },
  arm: { en: 'Saucer stretches out her free arm, and leaves it there. Behind her a fire is burning, with nothing on it.', fr: 'Soucoupe tend son bras libre et le laisse tendu. Derrière elle, un feu brûle pour rien.' },
  give: { en: 'Give it to Saucer', fr: 'La donner à Soucoupe' },
  elsewhere: [{ en: 'Put it down by the fire', fr: 'La poser près du feu' }, { en: 'Put it on the ground', fr: 'La poser par terre' }],
  again: [
    {
      en: 'You put it down, and nobody keeps an eye on it. One breath later it is on a nose again. This time it is your pillow’s. Saucer is already pulling.',
      fr: 'Vous la posez, et personne ne la surveille. Un soupir plus tard, elle est de nouveau sur un museau. Cette fois, c’est celui de votre oreiller. Soucoupe tire déjà.',
    },
    {
      en: 'You put it down, and nobody keeps an eye on it. One breath later {beast} is back inside. Saucer looks at the kettle, at the saucer, and at your hands.',
      fr: 'Vous la posez, et personne ne la surveille. Un soupir plus tard, {beast} est de nouveau dedans. Soucoupe regarde la bouilloire, puis la soucoupe, puis vos mains.',
    },
  ],
  herself: {
    en: 'You put it down. One breath later it is on a nose again. Saucer takes the saucer between her teeth and pulls with both hands. Plop.',
    fr: 'Vous la posez. Un soupir plus tard, elle est de nouveau sur un museau. Alors Soucoupe prend la soucoupe entre ses dents et tire à deux mains. Plop.',
  },
  there: {
    head: { en: 'Not a drop', fr: 'Pas une goutte' },
    told: {
      en: 'Saucer tips the kettle over her saucer. Nothing. She shakes it. Nothing. She looks at the saucer, and so do you.',
      fr: 'Soucoupe penche la bouilloire au-dessus de sa soucoupe. Rien. Elle la secoue. Rien. Elle regarde la soucoupe. Vous aussi.',
    },
    says: SAY.early,
    on: { en: 'Follow her', fr: 'La suivre' },
  },
}

const JAR: Lesson = {
  head: { en: 'A jar on a nose', fr: 'Un pot sur le museau' },
  opening: [
    {
      en: 'You come in by one of the roads. The fountain of the Rose is running, out of the mouth of a stone frog and into a star. By the fire a small kettle whistles, once.',
      fr: 'Vous arrivez par l’une des routes. La fontaine de la Rose coule, de la bouche d’une grenouille de pierre jusque dans une étoile. Près du feu, une petite bouilloire siffle, une seule fois.',
    },
    {
      en: 'The whole herd runs past you to see whether there is any left, noses first into the row of jars. Whoever gets out again sits down on the rug. The others walk off with a jar on.',
      fr: 'Tout le troupeau vous dépasse au galop pour voir s’il en reste, museau en avant, droit dans la rangée de pots. Les bêtes qui en ressortent s’assoient sur le tapis. Les autres repartent avec le pot.',
    },
    {
      en: 'Tock. One of them has walked into you: {beast}. Saucer comes after it. In one hand she holds a saucer, and with the other she pulls at the jar. The animal slides along behind her. She looks at your two hands.',
      fr: 'Toc. L’une d’elles vous rentre dedans : {beast}. Soucoupe arrive derrière. D’une main, elle tient une soucoupe ; de l’autre, elle tire sur le pot, et la bête glisse à sa suite. Soucoupe regarde vos deux mains.',
    },
  ],
  pull: { en: 'Take hold of the jar and pull', fr: 'Saisir le pot et tirer' },
  off: {
    en: 'You walk backwards. The ears come out first, and then, with a plop, a nose that takes a deep breath. The jar is in your arms.',
    fr: 'Vous reculez. Les oreilles sortent d’abord, puis, plop, un museau qui prend une grande inspiration. Le pot est dans vos bras.',
  },
  arm: { en: 'Saucer stretches out her free arm, and leaves it there. Behind her the row of jars has gaps.', fr: 'Soucoupe tend son bras libre et le laisse tendu. Derrière elle, la rangée de pots a des trous.' },
  give: { en: 'Give it to Saucer', fr: 'Le donner à Soucoupe' },
  elsewhere: [{ en: 'Put it down by the fountain', fr: 'Le poser près de la fontaine' }, { en: 'Put it on the ground', fr: 'Le poser par terre' }],
  again: [
    {
      en: 'You put it down, and nobody keeps an eye on it. One breath later {beast} is back inside, to be quite sure. Saucer is already pulling.',
      fr: 'Vous le posez, et personne ne le surveille. Un soupir plus tard, {beast} est de nouveau dedans, pour en avoir le cœur net. Soucoupe tire déjà.',
    },
    {
      en: 'You put it down, and nobody keeps an eye on it. One breath later {beast} is back inside. Saucer looks at the jar, at the saucer, and at your hands.',
      fr: 'Vous le posez, et personne ne le surveille. Un soupir plus tard, {beast} est de nouveau dedans. Soucoupe regarde le pot, puis la soucoupe, puis vos mains.',
    },
  ],
  herself: {
    en: 'You put it down. One breath later it is on a nose again. Saucer takes the saucer between her teeth and pulls with both hands. Plop.',
    fr: 'Vous le posez. Un soupir plus tard, il est de nouveau sur un museau. Alors Soucoupe prend la soucoupe entre ses dents et tire à deux mains. Plop.',
  },
  there: {
    head: { en: 'One gap fewer', fr: 'Un trou de moins' },
    told: {
      en: 'Saucer puts the jar back into the row, while {beast} shakes itself and goes to sit on the rug.',
      fr: 'Soucoupe remet le pot dans la rangée, pendant que {beast} s’ébroue et va s’asseoir sur le tapis.',
    },
    says: SAY.left,
    on: { en: 'Look for the others', fr: 'Chercher les autres' },
  },
}

const T = {
  back: { en: 'Back on a nose', fr: 'De nouveau sur un museau' },
  plop: { en: 'Plop', fr: 'Plop' },
  still: { en: 'Saucer’s free arm is still stretched out, and still empty.', fr: 'Le bras libre de Soucoupe est toujours tendu, et toujours vide.' },
  left: { en: 'Is there any left?', fr: 'Il en reste ?' },
  already: { en: 'Saucer has one jar back in the row already. She has the saucer between her teeth, and her arm is out for the next one.', fr: 'Soucoupe a déjà remis un pot dans la rangée. Elle tient sa soucoupe entre les dents et tend le bras pour le suivant.' },

  ropes: { en: 'Two ropes', fr: 'Deux cordes' },
  star: {
    en: 'In the middle of the Rose a star with eight arms is cut into the stone. It is dry, and eight small boats lie in it in a heap. Saucer has put the small kettle on a stone between them, in front of a stone frog with its mouth shut.',
    fr: 'Au milieu de la Rose, une étoile à huit branches est creusée dans la pierre. Elle est à sec, et huit petites barques y sont entassées. Soucoupe a posé la petite bouilloire sur une pierre, entre les barques, devant une grenouille de pierre qui garde la bouche fermée.',
  },
  gap: {
    en: 'With one hand she pulls at the frog’s rope. The mouth opens by a hand’s breadth, and dust falls out. Through the gap you can see a dry channel, and in it {beast}, sitting with its nose straight up, right under the spout of the great kettle. Then the mouth shuts.',
    fr: 'D’une main, elle tire sur la corde de la grenouille. La bouche s’entrouvre, un peu de poussière en tombe. Par la fente, on voit une rigole à sec et, dedans, {beast}, assise, le museau en l’air, juste sous le bec de la grande bouilloire. Puis la bouche se referme.',
  },
  drop: {
    en: 'Two others are pulling at one of the great kettle’s ropes with their teeth. It nods, lets go of a drop, and rocks back. The other rope lies over a forked stick. Nobody is holding it.',
    fr: 'Deux autres tirent avec les dents sur une corde de la grande bouilloire. Elle pique du nez, lâche une goutte et se redresse. L’autre corde est posée sur un bâton fourchu. Personne ne la tient.',
  },
  haulFrog: { en: 'Haul the frog’s rope', fr: 'Tirer la corde de la grenouille' },
  haulGreat: { en: 'Haul the free rope of the great kettle', fr: 'Tirer la corde libre de la grande bouilloire' },
  wide: { en: 'A wide mouth', fr: 'Bouche bée' },
  coughs: {
    en: 'You lean back and haul. The mouth opens as wide as it will go, and stays open. The frog coughs up some dust. Behind it the great kettle nods, and lets go of a drop.',
    fr: 'Vous tirez en vous penchant en arrière. La bouche s’ouvre toute grande et reste ouverte. La grenouille tousse un peu de poussière. Derrière elle, la grande bouilloire pique du nez et lâche une goutte.',
  },
  shut: { en: 'A stream, and a shut mouth', fr: 'Un flot, et une bouche fermée' },
  waits: {
    en: 'You lean back and haul. There is a trickle, then a stream, and the great kettle stays tipped. The water carries {beast} along just as it sits, nose in the air, as far as the frog. The frog has its mouth shut. Everything stops. Two ears rise above the edge of the channel, and then two eyes.',
    fr: 'Vous tirez en vous penchant en arrière. D’abord un filet d’eau, puis un vrai flot, et la grande bouilloire reste penchée. L’eau emporte {beast} telle quelle, assise, le museau en l’air, jusqu’à la grenouille. La grenouille garde la bouche fermée. Tout s’arrête. Au bord de la rigole, deux oreilles dépassent, puis deux yeux.',
  },
  ride: { en: 'The ride', fr: 'La glissade' },
  flies: {
    en: 'You lean back and haul. There is a trickle, then a stream, and the great kettle stays tipped. The water carries {beast} along just as it sits, nose in the air, past you, through the frog, and out in a high arc into the star. It shakes itself, climbs back up the channel, and sits down again.',
    fr: 'Vous tirez en vous penchant en arrière. D’abord un filet d’eau, puis un vrai flot, et la grande bouilloire reste penchée. L’eau emporte {beast} telle quelle, assise, le museau en l’air. Elle passe devant vous, traverse la grenouille, décrit un grand arc et retombe dans l’étoile. Elle s’ébroue, remonte la rigole et se rassied.',
  },
  allAtOnce: {
    en: 'You lean back and haul. The mouth opens as wide as it will go, and everything behind it comes out at once: the water, and on it the animal, still sitting, nose in the air, in a high arc into the star. It shakes itself, climbs back up the channel, and sits down again.',
    fr: 'Vous tirez en vous penchant en arrière. La bouche s’ouvre toute grande, et tout ce qui attendait derrière sort d’un coup : l’eau et, dessus, la bête, toujours assise, le museau en l’air, qui décrit un grand arc et retombe dans l’étoile. Elle s’ébroue, remonte la rigole et se rassied.',
  },
  sails: {
    en: 'The star fills up, and the small boats sail off along its arms. On its stone the small kettle is running over. Saucer lifts it by a finger’s breadth, puts it back, goes to the fire, and holds out her arm.',
    fr: 'L’étoile se remplit, et les petites barques s’en vont le long de ses branches. Sur sa pierre, la petite bouilloire déborde. Soucoupe la soulève de la largeur d’un doigt, la repose, va près du feu et tend le bras.',
  },
  lift: { en: 'Take the kettle in both arms', fr: 'Prendre la bouilloire à pleins bras' },
  full: { en: 'Both arms full', fr: 'Les bras chargés' },
  heavy: {
    en: 'The kettle is heavy now, and at every step the floor gets a little water. By the fire lies a rug with six empty bowls. Behind one of them sits {beast}, a napkin round its neck. It has been sitting there for as long as anybody can remember.',
    fr: 'La bouilloire est lourde, maintenant, et à chaque pas, le sol reçoit un peu d’eau. Près du feu, il y a un tapis et six bols vides. Derrière l’un d’eux attend {beast}, une serviette autour du cou. Aussi loin qu’on se souvienne, elle a toujours été assise là.',
  },
  fire: { en: 'On the fire', fr: 'Sur le feu' },
  quiet: { en: 'Saucer hangs the kettle over the fire. For a while nothing happens, except that a kettle gets warm.', fr: 'Soucoupe suspend la bouilloire au-dessus du feu. Pendant un moment, il ne se passe rien, sauf qu’une bouilloire chauffe.' },
  wait: { en: 'Wait', fr: 'Attendre' },
  whistles: { en: 'It whistles', fr: 'Elle siffle' },
  ears: { en: 'The lid dances, and the steam stands straight up. So do the ears, near and far. Then they come running.', fr: 'Le couvercle danse, la vapeur se dresse toute droite. Les oreilles aussi, de près comme de loin. Puis tout le monde accourt.' },
  pours: { en: 'Saucer pours six bowls for six animals. Then she pours a cup. Nobody is sitting behind it.', fr: 'Soucoupe remplit six bols pour six bêtes. Puis elle remplit une tasse. Derrière la tasse, il n’y a personne.' },
  astray: {
    en: 'Two of the bowls have to wait. On the way to them, somebody has stopped at the row of jars to see whether there was any left, and walked off with a jar on. So has somebody else.',
    fr: 'Deux des bols devront attendre. En chemin, quelqu’un s’est arrêté à la rangée de pots pour voir s’il en restait, et en est reparti avec un pot sur le museau. Quelqu’un d’autre aussi.',
  },
  takeCup: { en: 'Take the cup', fr: 'Prendre la tasse' },
  warm: { en: 'A warm cup', fr: 'Une tasse bien chaude' },
  missing: { en: 'It stays wherever you put it. On the rug somebody is still missing.', fr: 'Elle reste là où vous la posez. Sur le tapis, il manque encore quelqu’un.' },

  lost: { en: 'The others have walked until they were lost. Now they stand still, and turn their heads towards your steps.', fr: 'Les autres ont marché jusqu’à se perdre. Maintenant, elles ne bougent plus et tournent la tête vers vos pas.' },
  pullOff: { en: 'Pull the jar off {beast}', fr: 'Retirer le pot de {beast}' },
  returned: { en: 'Saucer puts the jar into its gap, and holds out her arm again.', fr: 'Soucoupe remet le pot à sa place et tend de nouveau le bras.' },
  carry: { en: 'Carry it to Saucer', fr: 'L’apporter à Soucoupe' },
  spare: { en: 'One cup too many', fr: 'Une tasse de trop' },
  onlyCup: { en: 'Saucer puts the jar into its gap. The row is full, and so is the rug. One cup is still standing there, and nobody is sitting behind it.', fr: 'Soucoupe remet le pot à sa place. La rangée est complète, le tapis aussi. Il reste une tasse, et derrière la tasse, il n’y a personne.' },

  tea: { en: 'Six bowls and a cup', fr: 'Six bols et une tasse' },
  inLine: {
    en: 'Six heads are bent over six bowls, and a cup is warming your hands. Behind the heads, all in one line: the small kettle, a star full of water, an arc out of a frog’s mouth, and a kettle as tall as a house, tipped.',
    fr: 'Six têtes se penchent sur six bols, et une tasse vous réchauffe les mains. Derrière les têtes, sur une même ligne : la petite bouilloire, une étoile pleine d’eau, un arc qui sort d’une bouche de grenouille et une bouilloire haute comme une maison, penchée.',
  },
  row: { en: 'The row is full', fr: 'La rangée est complète' },
  someLeft: {
    en: 'Saucer puts the last jar into its gap, and turns it a little, so that it looks like the others. Then she counts the heads on the rug, and pours six bowls and a cup. There was some left after all.',
    fr: 'Soucoupe remet le dernier pot à sa place et le tourne un peu, pour qu’il ressemble aux autres. Puis elle compte les têtes sur le tapis et remplit six bols et une tasse. Il en restait, finalement.',
  },
} satisfies Record<string, Text>

/** By how many are left. */
const GAPS: readonly Text[] = [
  { en: 'One gap in the row', fr: 'Un trou dans la rangée' },
  { en: 'Two gaps in the row', fr: 'Deux trous dans la rangée' },
  { en: 'Three gaps in the row', fr: 'Trois trous dans la rangée' },
  { en: 'Four gaps in the row', fr: 'Quatre trous dans la rangée' },
]

/** One jar after another comes off, and no two in the same way. The last one is always the last. */
const PLOPS: ReadonlyArray<{ head: Text; told: Text }> = [
  {
    head: { en: 'Another plop', fr: 'Encore un plop' },
    told: { en: 'The ears, a plop, a deep breath, a shake, and {beast} is off to the rug. The jar is in your arms.', fr: 'Les oreilles, un plop, une grande inspiration, et voilà {beast} en route vers le tapis. Le pot est dans vos bras.' },
  },
  {
    head: { en: 'And another', fr: 'Et encore un' },
    told: { en: 'Plop. It is {beast}. It takes one more look into the jar, just in case, and goes to sit on the rug. The jar is in your arms.', fr: 'Plop. C’est {beast}. Elle jette un dernier coup d’œil dans le pot, au cas où, et va s’asseoir sur le tapis. Le pot est dans vos bras.' },
  },
  {
    head: { en: 'One that holds on', fr: 'Une qui s’accroche' },
    told: { en: 'This one holds on for a while. It must be nice in there. Plop. Blinking, {beast} trots off to the rug. The jar is in your arms.', fr: 'Celle-ci s’accroche un moment. Il doit faire bon, là-dedans. Plop. En clignant des yeux, {beast} trottine vers le tapis. Le pot est dans vos bras.' },
  },
  {
    head: { en: 'The last plop', fr: 'Le dernier plop' },
    told: { en: 'The last jar is humming, because somebody is humming in it. Plop. Still humming, {beast} walks over to the rug. The jar is in your arms.', fr: 'Le dernier pot fredonne, parce que quelqu’un fredonne dedans. Plop. Sans s’arrêter de fredonner, {beast} s’en va vers le tapis. Le pot est dans vos bras.' },
  },
]

type Look = (typeof ANIMALS)[number]
const look = (animal: number): Look => ANIMALS[animal] as Look

/** Where the pages begin. Whoever has been here before finds the kettle on its stone, or comes in while the first jar goes back. */
export function firstTurn(form: Form, known: boolean): Turn {
  return { at: known ? (form.tea ? 'day' : 'road') : 'nose', missed: 0, whistled: false }
}

function lesson(form: Form, turn: Turn): Page {
  const { head, opening, pull, off, arm, give, elsewhere, again, herself, there } = form.tea ? KETTLE : JAR
  const { met, known } = look(castOf(form).nose)
  const { missed } = turn
  if (turn.at === 'nose') {
    const lines = missed === 0 ? opening.map((x) => trBoth(x, { beast: met })) : [trBoth(again[missed - 1] as Text, { beast: known })]
    return { head: missed === 0 ? head : T.back, lines, choices: [{ label: pull, to: { ...turn, at: 'arms' } }] }
  }
  if (turn.at === 'arms') {
    const last = missed + 1 >= PRACTICE_GOES
    const miss = (label: Text): Choice => ({ label, to: { ...turn, at: last ? 'there' : 'nose', missed: missed + 1 }, ...(last ? { proof: false } : {}) })
    return { head: T.plop, lines: [off, missed === 0 ? arm : T.still], choices: [miss(elsewhere[0]), { label: give, to: { ...turn, at: 'there' }, proof: true }, miss(elsewhere[1])] }
  }
  return { head: there.head, lines: [...(missed >= PRACTICE_GOES ? [herself] : []), trBoth(there.told, { beast: known }), { says: there.says }], choices: [{ label: there.on, to: { ...turn, at: 'day' } }] }
}

/** The first set of rules up to the fire: every page follows from the one before it. */
function water(form: Form, done: State, turn: Turn): Page {
  const { rider, guest } = castOf(form)
  const frog: Choice = { label: T.haulFrog, thing: 'frog' }
  const great: Choice = { label: T.haulGreat, thing: 'great' }
  const last = done.at(-1)
  if (last === undefined) return { head: T.ropes, lines: [T.star, trBoth(T.gap, { beast: look(rider).met }), T.drop], choices: [frog, great] }
  if (last === 'small') return { head: T.full, lines: [trBoth(T.heavy, { beast: look(guest).met })], choices: [{ label: KETTLE.give, thing: 'home' }] }
  if (last === 'home') return { head: T.fire, lines: [T.quiet], choices: [{ label: T.wait, to: { ...turn, whistled: true } }] }
  if (done.length === 1) {
    return last === 'frog'
      ? { head: T.wide, lines: [T.coughs], choices: [great] }
      : { head: T.shut, lines: [trBoth(T.waits, { beast: look(rider).known }), { says: SAY.size }], choices: [frog] }
  }
  const out = last === 'great' ? [trBoth(T.flies, { beast: look(rider).known }), { says: SAY.size }] : [T.allAtOnce]
  return { head: T.ride, lines: [...out, T.sails], choices: [{ label: T.lift, thing: 'small' }] }
}

/** What is left to do once everybody has heard the whistle, in any order. */
function around(form: Form, done: State): Page {
  const can = possible(form, done)
  const wearers = wearersOf(form)
  const jars = wearers.flatMap((animal, i): Choice[] => (can.includes(OFF[i] as Thing) ? [{ label: trBoth(T.pullOff, { beast: look(animal).known }), thing: OFF[i] as Thing }] : []))
  const choices = [...(can.includes('cup') ? [{ label: T.takeCup, thing: 'cup' } as const] : []), ...jars]
  const last = done.at(-1)
  if (last === 'home') return { head: T.whistles, lines: [T.ears, { says: SAY.whistle }, T.pours, ...(jars.length > 0 ? [T.astray] : [])], choices }
  if (last === 'cup') return { head: T.warm, lines: [T.missing], choices }
  if (jars.length === 0) return { head: T.spare, lines: [T.onlyCup], choices }
  return { head: GAPS[jars.length - 1] as Text, lines: [last === undefined ? T.lost : T.returned], choices }
}

function plop(form: Form, done: State, held: number): Page {
  const off = form.jars.filter((_, i) => done.includes(OFF[i] as Thing)).length
  const { head, told } = PLOPS[off === form.jars.length ? PLOPS.length - 1 : off - 1] as (typeof PLOPS)[number]
  return { head, lines: [trBoth(told, { beast: look(wearersOf(form)[held] as number).known })], choices: [{ label: T.carry, thing: BACK[held] as Thing }] }
}

/** The page that lies open. */
export function pageOf(form: Form, done: State, turn: Turn): Page {
  if (turn.at === 'road') return { head: T.left, lines: [...JAR.opening.slice(0, 2), T.already], choices: [{ label: JAR.there.on, to: { ...turn, at: 'day' } }] }
  if (turn.at !== 'day') return lesson(form, turn)
  const held = form.jars.findIndex((_, i) => done.includes(OFF[i] as Thing) && !done.includes(BACK[i] as Thing))
  if (held >= 0) return plop(form, done, held)
  if (done.length === things(form).length) return { head: form.tea ? T.tea : T.row, lines: [form.tea ? T.inLine : T.someLeft, { says: SAY.six }], choices: [] }
  return form.tea && !turn.whistled ? water(form, done, turn) : around(form, done)
}
