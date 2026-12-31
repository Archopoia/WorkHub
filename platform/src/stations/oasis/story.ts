import { trBoth, type Text } from '@/i18n/text'
import type { What } from './moons'

/**
 * What people of the melon garden mean when they climb on stools, wave from the road and scratch their heads.
 * In the world none of this has to be read: everything the task needs is shown by hand. The page without a
 * world tells it in words, and the scenes a recruiter reads borrow the things beside the path.
 */

/** The task in writing: what the practice shows, one thought at a time. */
export const RULE: readonly Text[] = [
  {
    en: 'Four rows of melons lie in a ring round an old tree, each a moon older than the next. Every moon the ripe row rolls down to the tree, and everybody with a stool there eats one melon. What is left over is tied to a plait that hangs from a bough. What is missing is taken from it.',
    fr: 'Quatre rangs de melons entourent un vieil arbre, chacun en avance d’une lune sur le suivant. À chaque lune, le rang mûr roule jusqu’à l’arbre, et chaque personne qui a là son tabouret mange un melon. Ce qui reste, on le noue à une tresse qui pend d’une branche. Ce qui manque, on l’y prend.',
  },
  {
    en: 'People reach the end of the plait while it holds five, six or seven melons. With fewer it is too high for them, and with more the goats get at it.',
    fr: 'Les gens atteignent le bout de la tresse tant qu’elle porte cinq, six ou sept melons. S’il y en a moins, elle est trop haute pour eux ; s’il y en a plus, les chèvres y arrivent.',
  },
  {
    en: 'One row is always bare, because it has just been eaten. Push the barrow along it as far as you want plants, none to nine; each of them bears one melon. Then sit down on the wall, and a moon passes. What you plant now is eaten in the fourth moon.',
    fr: 'Un rang est toujours nu : on vient de le manger. Poussez la brouette le long de ce rang, aussi loin que vous voulez des plants, de zéro à neuf ; chacun donne un melon. Puis asseyez-vous sur le muret, et une lune passe. Ce que vous plantez maintenant sera mangé à la quatrième lune.',
  },
]

/** What the second set of rules adds. */
export const GUEST_RULE: Text = {
  en: 'Guests sit down at the end of a bare row and wait there until it is ripe. Then each of them eats one melon, once, and goes on.',
  fr: 'Des hôtes s’assoient au bout d’un rang nu et y attendent qu’il soit mûr. Alors chacun mange un melon, une seule fois, et reprend la route.',
}

/** Whoever looks after the barrow is called after the basket on it, in every life. */
export const BASKET: Text = { en: 'Basket', fr: 'Panier' }

export const SAY = {
  arrival: { en: 'Take a stool. Ah. They are all standing on each other.', fr: 'Prenez un tabouret. Ah. Ils sont tous les uns sur les autres.' },
  full: { en: 'Nobody gets at the plait any more. So I plant a full row. Nine.', fr: 'Personne n’atteint plus la tresse. Alors je plante un rang entier. Neuf.' },
  oh: { en: 'Nine at once. Who planted those? Ah.', fr: 'Neuf d’un coup. Qui a planté ça ? Ah.' },
  goats: { en: 'The goats have no complaints. Here, you take the barrow.', fr: 'Les chèvres ne se plaignent pas. Tenez, prenez la brouette.' },
  /** After the third miss. The visit goes on, and this place measures nothing. */
  letNone: {
    en: 'Lend me the barrow for a moment. I leave this row bare, and four moons later the goats are back at their thistles. There. It is yours again.',
    fr: 'Prêtez-moi la brouette un instant. Je laisse ce rang nu, et quatre lunes plus tard les chèvres retournent à leurs chardons. Voilà. Elle est de nouveau à vous.',
  },
  letSome: {
    en: 'Lend me the barrow for a moment. I plant {n}, and four moons later everybody reaches the plait. There. It is yours again.',
    fr: 'Prêtez-moi la brouette un instant. J’en plante {n}, et quatre lunes plus tard tout le monde atteint la tresse. Voilà. Elle est de nouveau à vous.',
  },
  thatIsAll: { en: 'That is all there is to it. The rest is waiting, and for that I have tea.', fr: 'Il n’y a rien d’autre à savoir. Le reste, c’est attendre, et pour ça, j’ai du thé.' },
  /** For whoever has gardened here before. */
  again: { en: 'You know the barrow. It squeaks as it always did.', fr: 'La brouette, vous la connaissez. Elle grince comme toujours.' },
  tasted: { en: 'So that is what they taste like.', fr: 'C’est donc ça, leur goût.' },
  unchanged: { en: 'That was a whole life of gardening. You have not changed.', fr: 'Voilà toute une vie de jardinage. Vous, vous n’avez pas changé.' },
} satisfies Record<string, Text>

/** What Basket does in passing during the practice: a thing out of order, and one that somebody wants like that. */
export const BROOMS: Text = {
  en: 'While he waits, Basket picks up a broom that has fallen across the path and leans it against the wall. Another one stands there on its head, and he walks round it: a wagtail has its nest in the bristles.',
  fr: 'En attendant, Panier ramasse un balai tombé en travers du chemin et l’appuie contre le mur. Un autre est planté là, la tête en bas, et il le contourne : une bergeronnette a son nid dans les brins.',
}

/** Three lives, with the same work in another light. */
export const LIVES: readonly Text[] = [
  { en: 'First life, in the morning', fr: 'Première vie, le matin' },
  { en: 'Second life, at noon', fr: 'Deuxième vie, à midi' },
  { en: 'Third life, in the evening', fr: 'Troisième vie, le soir' },
]

/** What one sees on looking up after the years between two lives, and what the new keeper says. */
export const YEARS: ReadonlyArray<{ after: Text; says: Text }> = [
  {
    after: {
      en: 'When you look up it is noon, and years have gone by. The child from the barrow wears the straw hat now, and another child sits in the basket. A hem of grass grows along the wall.',
      fr: 'Quand vous levez les yeux, il est midi, et des années ont passé. L’enfant de la brouette porte à présent le chapeau de paille, et un autre enfant est assis dans le panier. Une bordure d’herbe pousse le long du muret.',
    },
    says: { en: 'You closed your eyes for a moment. Everybody does, on that wall. I have grown out of the basket in the meantime.', fr: 'Vous avez fermé les yeux un instant. Sur ce muret, ça arrive à tout le monde. Moi, entre-temps, je ne rentre plus dans le panier.' },
  },
  {
    after: {
      en: 'When you look up it is evening, and more years have gone by. Under the straw hat is an old woman now, and in the basket her grandchild. The grass along the wall has become a hedge.',
      fr: 'Quand vous levez les yeux, c’est le soir, et d’autres années ont passé. Sous le chapeau de paille, il y a maintenant une vieille femme, et dans le panier, son petit-enfant. L’herbe du muret est devenue une haie.',
    },
    says: { en: 'The basket has been mended, and so has the hat. I could do with some mending myself. The barrow is fine.', fr: 'On a réparé le panier, et le chapeau aussi. Moi, j’en aurais bien besoin. La brouette va très bien.' },
  },
]

/** People on the road, who eat here once: one of them, and several. */
export const PARTIES: ReadonlyArray<{ one: Text; many: Text }> = [
  { one: { en: 'a singer', fr: 'quelqu’un de la chorale' }, many: { en: '{n} singers', fr: '{n} choristes' } },
  { one: { en: 'a wedding guest', fr: 'quelqu’un de la noce' }, many: { en: '{n} wedding guests', fr: '{n} convives de la noce' } },
  { one: { en: 'somebody with a cupboard', fr: 'quelqu’un avec une armoire' }, many: { en: '{n} people with a cupboard', fr: '{n} personnes avec une armoire' } },
]

/** So many people of one party. */
export function party(who: number, n: number): Text {
  const { one, many } = PARTIES[who % PARTIES.length] as (typeof PARTIES)[number]
  return n === 1 ? one : trBoth(many, { n })
}

/**
 * Things beside the path that look out of place, each with a twin that somebody wants exactly like that. Both
 * are told in the same tone and at the same length, and the same hands can be laid on both.
 */
export const THINGS: Readonly<Record<What, { wrong: Text; odd: Text; /** What one can do with either. */ mend: Text; mended: Text; /** The same, told to whoever did it. */ did: Text }>> = {
  skin: {
    wrong: { en: 'A waterskin hangs on a post beside the path. Its stopper dangles beside it, and it drips into the sand.', fr: 'Une outre est accrochée à un poteau, au bord du chemin. Son bouchon pend à côté, et elle goutte dans le sable.' },
    odd: { en: 'A waterskin hangs over a young fig tree beside the path. Its stopper dangles beside it, and it drips on the roots.', fr: 'Une outre est accrochée au-dessus d’un jeune figuier, au bord du chemin. Son bouchon pend à côté, et elle goutte sur les racines.' },
    mend: { en: 'Put the stopper in', fr: 'Mettre le bouchon' },
    mended: { en: 'The stopper is in, and the waterskin drips no more.', fr: 'Le bouchon est en place, et l’outre ne goutte plus.' },
    did: { en: 'You put the stopper in.', fr: 'Vous mettez le bouchon.' },
  },
  sheet: {
    wrong: { en: 'A white sheet hangs from a line beside the path by a single peg, and one half of it trails in the dust.', fr: 'Un drap blanc pend à une corde, au bord du chemin, par une seule pince, et la moitié traîne dans la poussière.' },
    odd: { en: 'A white sheet lies on the short grass beside the path, spread out in the sun, with a stone on each corner.', fr: 'Un drap blanc est étendu sur l’herbe rase, au bord du chemin, en plein soleil, une pierre à chaque coin.' },
    mend: { en: 'Peg it to the line', fr: 'L’accrocher à la corde' },
    mended: { en: 'The sheet is pegged to the line and moves in the wind.', fr: 'Le drap est accroché à la corde et bouge dans le vent.' },
    did: { en: 'You peg it to the line.', fr: 'Vous l’accrochez à la corde.' },
  },
  ladder: {
    wrong: { en: 'A ladder lies across the path, and everybody who comes by with something in their arms has to climb over it.', fr: 'Une échelle est couchée en travers du chemin, et quiconque passe les bras chargés doit l’enjamber.' },
    odd: { en: 'A ladder lies across the dry runnel beside the path, with a board on it that many feet have worn down.', fr: 'Une échelle est couchée en travers de la rigole à sec, au bord du chemin, avec une planche que bien des pieds ont usée.' },
    mend: { en: 'Lean it against the wall', fr: 'L’appuyer contre le mur' },
    mended: { en: 'The ladder leans against the wall.', fr: 'L’échelle est appuyée contre le mur.' },
    did: { en: 'You lean it against the wall.', fr: 'Vous l’appuyez contre le mur.' },
  },
  parasol: {
    wrong: { en: 'A parasol lies on its side on the path, and with every breath of wind it rolls a little further.', fr: 'Un parasol est couché sur le chemin, et à chaque souffle de vent il roule un peu plus loin.' },
    odd: { en: 'A parasol stands on its head beside the path, open like a bowl, and figs are drying in it.', fr: 'Un parasol est posé la tête en bas au bord du chemin, ouvert comme une coupe, et des figues y sèchent.' },
    mend: { en: 'Set it on its foot', fr: 'Le mettre sur son pied' },
    mended: { en: 'The parasol stands on its foot and gives some shade.', fr: 'Le parasol est sur son pied et donne un peu d’ombre.' },
    did: { en: 'You set it on its foot.', fr: 'Vous le mettez sur son pied.' },
  },
}

/** Where the small hard melon that nobody wants comes to rest, by the row it was rolled from. */
export const RESTS: readonly Text[] = [
  { en: 'among the rinds', fr: 'parmi les écorces' },
  { en: 'under a goat', fr: 'sous une chèvre' },
  { en: 'in the stone bowl', fr: 'dans la vasque' },
  { en: 'between two roots', fr: 'entre deux racines' },
]
