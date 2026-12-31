import { trBoth, type Text } from '@/i18n/text'
import { amiss, type Family, type Kind, type Odd, type Shift, type Stone } from './stones'

/** Who lives and works here, and the words for feet, shoes, doors and sleepers. Shared by the landscape, the page and the counted sentences. */

export const WHO = {
  ruler: { en: 'Ruler', fr: 'Réglet' },
  buckle: { en: 'Buckle', fr: 'Boucle' },
  lid: { en: 'Lid', fr: 'Couvercle' },
  patch: { en: 'Patch', fr: 'Rustine' },
  hem: { en: 'Hem', fr: 'Ourlet' },
  needle: { en: 'Needle', fr: 'Aiguille' },
} satisfies Record<string, Text>

export const SAY = {
  shy: { en: 'After a storm the joints are shy.', fr: 'Après une tempête, les joints sont timides.' },
  rail: { en: 'Up here. You can hold the rail, it has been checked.', fr: 'Par ici, on monte. Vous pouvez tenir la rampe, elle a été vérifiée.' },
  proper: { en: 'We open after the soup, as is proper.', fr: 'On ouvre après la soupe, comme il se doit.' },
  tree: { en: 'That tree leans. I told it. It is thinking about it.', fr: 'Cet arbre penche. Je le lui ai dit. Il y réfléchit.' },
  five: { en: 'I remember five mistakes. I do not remember where.', fr: 'Je me souviens de cinq erreurs. Je ne me souviens pas où.' },
  counted: { en: 'I have counted them nine times. It is getting better.', fr: 'Je les ai comptées neuf fois. Ça s’améliore.' },
  joints: { en: 'Nobody looks at a joint that holds. I do.', fr: 'Personne ne regarde un joint qui tient. Moi, si.' },
  soup: { en: 'The soup is almost ready. Three things hang beside the pot, and I cannot decide.', fr: 'La soupe est presque prête. Trois choses pendent à côté de la marmite, et je n’arrive pas à choisir.' },
} satisfies Record<string, Text>

/** The task in writing, one for each set of rules: what the short line by the road shows, and no more. */
export const RULE: readonly Text[] = [
  {
    en: 'The upper stones stand on feet, and under every foot lies a shoe: a small block with the print of a foot. A stone goes down if every foot finds its own print, place by place. A bare brick, the shoe of another foot, even of one that looks almost the same, or two shoes in changed places keep it up, and the water will jump out there. Lay a loaf of clay into the joint of such a stone. On every line five stones will not go down, and the tray holds five loaves for them. Lichen, a chipped corner or a snail do no harm. You can move every loaf until you haul the great rope on the platform. Then the wall comes down.',
    fr: 'Les pierres du haut se tiennent sur des pieds, et sous chaque pied il y a un soulier : un petit bloc qui porte l’empreinte d’un pied. Une pierre descend si chaque pied trouve sa propre empreinte, place par place. Une brique nue, le soulier d’un autre pied, même presque pareil, ou deux souliers qui ont échangé leurs places la retiennent, et l’eau jaillira à cet endroit. Posez un pain d’argile dans le joint d’une telle pierre. Sur chaque ligne, cinq pierres ne descendront pas, et le plateau porte cinq pains pour elles. Du lichen, un coin ébréché ou un escargot ne gênent pas. Vous pouvez déplacer chaque pain jusqu’à ce que vous tiriez la grande corde, sur la plateforme. Alors, le mur descend.',
  },
  {
    en: 'The upper boards have doors, each cut in the shape of whoever lives there, and the tenants are asleep on the sill below, always in another order than the doors. A board closes if as many of each kind sleep below it as there are doors of that shape; the order does not matter. An empty place, a guest who has no door there, even one who looks almost the same, or one kind once too often while another is missing leave a door open, and the water will jump out there. Lay a loaf of clay on the sill of such a board. On every line five boards will not close, and the tray holds five loaves for them. Lichen, a chipped corner or a snail do no harm. You can move every loaf until you haul the great rope on the platform. Then everybody wakes up and walks home.',
    fr: 'Les panneaux du haut ont des portes, chacune à la forme de qui l’habite, et les locataires dorment sur le seuil, juste en dessous, toujours dans un autre ordre que les portes. Un panneau se ferme s’il y a dessous autant de dormeurs de chaque sorte que de portes à leur forme ; l’ordre ne compte pas. Une place vide, un invité qui n’a pas de porte ici, même s’il est presque pareil, ou une sorte présente une fois de trop pendant qu’une autre manque laissent une porte ouverte, et l’eau jaillira à cet endroit. Posez un pain d’argile sur le seuil d’un tel panneau. Sur chaque ligne, cinq panneaux ne se fermeront pas, et le plateau porte cinq pains pour eux. Du lichen, un coin ébréché ou un escargot ne gênent pas. Vous pouvez déplacer chaque pain jusqu’à ce que vous tiriez la grande corde, sur la plateforme. Alors, tout le monde se réveille et rentre chez soi.',
  },
]

/** What hangs beside the pot. */
export const SOUP: readonly Text[] = [
  { en: 'a lemon', fr: 'un citron' },
  { en: 'some mint', fr: 'de la menthe' },
  { en: 'a hot pepper', fr: 'un piment' },
]

interface Being {
  /** With its article. */
  one: Text
  /** Its foot and its print, or its door and its back, for whoever reads instead of looking. Look-alikes stay close in words too. */
  shape: Text
}

const FEET: Record<Kind, Being & { foot: Text }> = {
  0: { one: { en: 'a camel', fr: 'un chameau' }, foot: { en: 'camel’s foot', fr: 'pied de chameau' }, shape: { en: 'two round toes', fr: 'deux orteils ronds' } },
  1: { one: { en: 'a lion', fr: 'un lion' }, foot: { en: 'lion’s foot', fr: 'pied de lion' }, shape: { en: 'four round toes', fr: 'quatre orteils ronds' } },
  2: { one: { en: 'a donkey', fr: 'un âne' }, foot: { en: 'donkey’s foot', fr: 'pied d’âne' }, shape: { en: 'whole hoof', fr: 'sabot entier' } },
  3: { one: { en: 'a goat', fr: 'une chèvre' }, foot: { en: 'goat’s foot', fr: 'pied de chèvre' }, shape: { en: 'split hoof', fr: 'sabot fendu' } },
  4: { one: { en: 'a duck', fr: 'un canard' }, foot: { en: 'duck’s foot', fr: 'pied de canard' }, shape: { en: 'webbed foot', fr: 'patte palmée' } },
  5: { one: { en: 'a heron', fr: 'un héron' }, foot: { en: 'heron’s foot', fr: 'pied de héron' }, shape: { en: 'forked foot', fr: 'patte fourchue' } },
}

const SLEEPERS: Record<Kind, Being & { many: Text }> = {
  0: { one: { en: 'a fennec', fr: 'un fennec' }, many: { en: 'fennecs', fr: 'fennecs' }, shape: { en: 'wide ears', fr: 'oreilles larges' } },
  1: { one: { en: 'a hare', fr: 'un lièvre' }, many: { en: 'hares', fr: 'lièvres' }, shape: { en: 'straight ears', fr: 'oreilles droites' } },
  2: { one: { en: 'a tortoise', fr: 'une tortue' }, many: { en: 'tortoises', fr: 'tortues' }, shape: { en: 'smooth back', fr: 'dos lisse' } },
  3: { one: { en: 'a hedgehog', fr: 'un hérisson' }, many: { en: 'hedgehogs', fr: 'hérissons' }, shape: { en: 'spiny back', fr: 'dos piquant' } },
  4: { one: { en: 'a dove', fr: 'une colombe' }, many: { en: 'doves', fr: 'colombes' }, shape: { en: 'round head', fr: 'tête ronde' } },
  5: { one: { en: 'a hoopoe', fr: 'une huppe' }, many: { en: 'hoopoes', fr: 'huppes' }, shape: { en: 'crested head', fr: 'tête huppée' } },
}

const NOTHING: readonly Text[] = [
  { en: 'bare brick', fr: 'brique nue' },
  { en: 'nobody', fr: 'personne' },
]

/** One foot, shoe, door or sleeper in words. */
export function shapeOf(kind: Kind | null, family: Family): Text {
  return kind === null ? (NOTHING[family] as Text) : (family === 0 ? FEET : SLEEPERS)[kind].shape
}

/** What sits on a stone or lies on it, and does no harm. The fourth is what Buckle forgot there, and tells when that was. */
export function oddOn(odd: Odd, shift: Shift): Text {
  const left: Record<Shift, Text> = {
    day: { en: 'Buckle forgot a spoon on it.', fr: 'Boucle y a oublié une cuillère.' },
    dusk: { en: 'Buckle forgot a blanket on it.', fr: 'Boucle y a oublié une couverture.' },
    night: { en: 'Buckle forgot a candle stub on it.', fr: 'Boucle y a oublié un bout de chandelle.' },
  }
  const there: Record<Exclude<Odd, 3>, Text> = {
    0: { en: 'Lichen grows on it.', fr: 'Du lichen pousse dessus.' },
    1: { en: 'One corner is chipped.', fr: 'Un coin est ébréché.' },
    2: { en: 'A snail sits on it.', fr: 'Un escargot est posé dessus.' },
  }
  return odd === 3 ? left[shift] : there[odd]
}

/** The whole wall in one sentence, and what happens in the end where something was wrong and nobody laid clay. For somebody who was not there. */
export const WALL: Record<Family, { stands: Text; leaks: Text }> = {
  0: {
    stands: { en: 'A wall that has to keep water in stands on animal feet, and under every foot lies its shoe.', fr: 'Un mur qui doit retenir l’eau se tient sur des pieds d’animaux, et sous chaque pied il y a son soulier.' },
    leaks: { en: 'When the wall steps into its shoes, the water jumps out there.', fr: 'Quand le mur enfile ses souliers, c’est là que l’eau jaillit.' },
  },
  1: {
    stands: { en: 'A wall that has to keep water in has doors in the shape of the animals that live there, and the animals are asleep on the sill below.', fr: 'Un mur qui doit retenir l’eau a des portes à la forme des animaux qui l’habitent, et les animaux dorment sur le seuil, en dessous.' },
    leaks: { en: 'When they all go home, a door stays open, and the water jumps out there.', fr: 'Quand tous rentrent chez eux, une porte reste ouverte, et c’est là que l’eau jaillit.' },
  },
}

/** What does not fit about a stone, told by the names of the animals. */
export function named(stone: Stone, family: Family): Text | null {
  const wrong = amiss(stone, family)
  if (!wrong) return null
  const { above, below } = wrong
  if (family === 0) {
    const { foot, one } = FEET[above]
    if (below === null) return trBoth({ en: 'Under a {foot} there is nothing but bare brick.', fr: 'Sous un {foot}, il n’y a que la brique nue.' }, { foot })
    if (wrong.beds.length > 1) return trBoth({ en: 'The shoes of {one} and {next} have changed places.', fr: 'Les souliers d’{one} et d’{next} ont échangé leurs places.' }, { one, next: FEET[below].one })
    return trBoth({ en: 'Under a {foot} lies the shoe of {other}.', fr: 'Sous un {foot}, il y a le soulier d’{other}.' }, { foot, other: FEET[below].one })
  }
  const missing = SLEEPERS[above].one
  if (below === null) return trBoth({ en: 'One place there is empty: {missing} is missing.', fr: 'Une place y est vide : il manque {missing}.' }, { missing })
  const { one, many } = SLEEPERS[below]
  if (!stone.top.includes(below)) return trBoth({ en: 'Among them lies {one}, and no door has its shape.', fr: 'Parmi eux dort {one}, et aucune porte n’a sa forme.' }, { one })
  return trBoth({ en: 'There are more {many} among them than doors for {many}, and {missing} is missing.', fr: 'Il y a parmi eux plus de {many} que de portes à leur forme, et il manque {missing}.' }, { many, missing })
}

/** The same by the shapes alone: what Ruler's finger shows to somebody who stands in front of it. */
export function pointed(stone: Stone, family: Family): Text | null {
  const wrong = amiss(stone, family)
  if (!wrong) return null
  const above = shapeOf(wrong.above, family)
  const below = shapeOf(wrong.below, family)
  if (family === 0) {
    return wrong.beds.length > 1
      ? trBoth({ en: 'Above: {above}, then {below}. Below: the same two the other way round.', fr: 'En haut : {above}, puis {below}. En bas : les mêmes dans l’autre sens.' }, { above, below })
      : trBoth({ en: 'Above: {above}. Below: {below}.', fr: 'En haut : {above}. En bas : {below}.' }, { above, below })
  }
  if (wrong.below === null) return trBoth({ en: 'One place on the sill is empty. Missing there: {above}.', fr: 'Une place est vide sur le seuil. Il y manque : {above}.' }, { above })
  return stone.top.includes(wrong.below)
    ? trBoth({ en: 'On the sill, once too often: {below}. Missing there: {above}.', fr: 'Sur le seuil, une fois de trop : {below}. Il y manque : {above}.' }, { above, below })
    : trBoth({ en: 'On the sill: {below}. No door has that shape.', fr: 'Sur le seuil : {below}. Aucune porte n’a cette forme.' }, { below })
}
