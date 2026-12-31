import type { Text } from '@/i18n/text'

/**
 * What people of the garden mean when they murmur, point and laugh. In the world none of this has to
 * be read: everything the task needs is shown by hand. The page without a world tells it in words.
 */

/** What grew on a terrace before the water went, and grows there again. */
export interface Garden {
  id: 'figs' | 'reeds' | 'herbs' | 'vines' | 'palms' | 'night'
  /** Said on arriving there. */
  dry: Text
  /** Said once its water stands again, whatever the result. */
  green: Text
}

export const GARDENS: readonly Garden[] = [
  {
    id: 'figs',
    dry: { en: 'My mother picked figs here. I have only ever seen the stumps.', fr: 'Ma mère cueillait des figues ici. Moi, je n’ai jamais vu que les souches.' },
    green: { en: 'Smell that? A fig leaf. I had forgotten.', fr: 'Vous sentez ? Une feuille de figuier. J’avais oublié.' },
  },
  {
    id: 'reeds',
    dry: { en: 'Reeds, up to here. Every flute in the valley came from this terrace.', fr: 'Des roseaux, jusque-là. Toutes les flûtes de la vallée venaient de cette terrasse.' },
    green: { en: 'There will be music again. Not all of it good.', fr: 'Il y aura de nouveau de la musique. Pas toujours bonne.' },
  },
  {
    id: 'herbs',
    dry: { en: 'The herbs. Forty years of soup without thyme, imagine the conversations.', fr: 'Les herbes. Quarante ans de soupe sans thym, je vous laisse imaginer les conversations.' },
    green: { en: 'Thyme! Somebody put a pot on the fire.', fr: 'Du thym ! Que quelqu’un mette une marmite sur le feu.' },
  },
  {
    id: 'vines',
    dry: { en: 'The vine went all the way down to the road. People say one could climb home on it.', fr: 'La vigne descendait jusqu’à la route. On dit qu’on pouvait rentrer chez soi en y grimpant.' },
    green: { en: 'Look at it go. It remembers the way.', fr: 'Regardez-la filer. Elle se rappelle le chemin.' },
  },
  {
    id: 'palms',
    dry: { en: 'A palm grove. The shade alone was worth the walk.', fr: 'Une palmeraie. Rien que pour l’ombre, on faisait le voyage.' },
    green: { en: 'Shade. I will bring a chair.', fr: 'De l’ombre. J’apporterai une chaise.' },
  },
  {
    id: 'night',
    dry: { en: 'This part flowers only at night. Nobody alive has seen it.', fr: 'Cette partie ne fleurit que la nuit. Personne de vivant ne l’a vue.' },
    green: { en: 'I will come and look tonight.', fr: 'Je viendrai voir ce soir.' },
  },
]

export interface Keeper {
  id: string
  name: Text
  /** Called out when the player comes into sight. */
  hail: Text
  /** Before the first gesture. */
  opening: readonly [Text, Text]
  /** When the whole garden runs. */
  closing: readonly [Text, Text]
}

export const KEEPERS: readonly Keeper[] = [
  {
    id: 'cistern.odile',
    name: { en: 'Odile, keeper of the garden', fr: 'Odile, gardienne du jardin' },
    hail: { en: 'Up here! Mind the step.', fr: 'Par ici ! Attention à la marche.' },
    opening: [
      { en: 'The garden used to hang all the way up. The builders buried the pipes, then lost the plan. I inherited the gates.', fr: 'Le jardin montait jusqu’en haut. Les bâtisseurs ont enterré les conduites, puis perdu le plan. Moi, j’ai hérité des vannes.' },
      { en: 'I once opened everything at the same time. I do not recommend it. Watch: I begin by opening nothing at all.', fr: 'Un jour, j’ai tout ouvert en même temps. Je ne le conseille pas. Regardez : je commence par ne rien ouvrir du tout.' },
    ],
    closing: [
      { en: 'All of it, green. I had stopped believing the stories, you know.', fr: 'Tout est vert. Je ne croyais plus aux histoires, vous savez.' },
      { en: 'The great gate is yours. It lets the water out into the world.', fr: 'La grande vanne est pour vous. C’est elle qui laisse partir l’eau dans le monde.' },
    ],
  },
  {
    id: 'cistern.bastien',
    name: { en: 'Bastien, keeper of the garden', fr: 'Bastien, gardien du jardin' },
    hail: { en: 'A visitor! Is it as dry down there?', fr: 'De la visite ! C’est aussi sec, en bas ?' },
    opening: [
      { en: 'Welcome to the driest garden in the world. We would like to lose the title.', fr: 'Bienvenue dans le jardin le plus sec du monde. On aimerait perdre ce titre.' },
      { en: 'Every gate sends water somewhere. Where, nobody knows any more: the pipes are under the sand, and so is the plan, I suppose. Watch: first, I open nothing.', fr: 'Chaque vanne envoie de l’eau quelque part. Où, plus personne ne le sait : les conduites sont sous le sable, et le plan aussi, je suppose. Regardez : d’abord, je n’ouvre rien.' },
    ],
    closing: [
      { en: 'Listen. I had forgotten what this place sounds like.', fr: 'Écoutez. J’avais oublié le bruit de cet endroit.' },
      { en: 'Go on, take the great gate. That one opens the way out.', fr: 'Allez, prenez la grande vanne. C’est elle qui ouvre la sortie.' },
    ],
  },
]

/** With their article in French, where a pool or a gate is often what a sentence begins or ends with. */
const POOLS: Record<number, readonly Text[]> = {
  2: [{ en: 'left pool', fr: 'le bassin de gauche' }, { en: 'right pool', fr: 'le bassin de droite' }],
  3: [{ en: 'left pool', fr: 'le bassin de gauche' }, { en: 'middle pool', fr: 'le bassin du milieu' }, { en: 'right pool', fr: 'le bassin de droite' }],
}
const GATES: Record<number, readonly Text[]> = {
  2: [{ en: 'left gate', fr: 'la vanne de gauche' }, { en: 'right gate', fr: 'la vanne de droite' }],
  3: [{ en: 'left gate', fr: 'la vanne de gauche' }, { en: 'middle gate', fr: 'la vanne du milieu' }, { en: 'right gate', fr: 'la vanne de droite' }],
}

export const poolName = (t: { pools: number }, o: number): Text => (POOLS[t.pools] as readonly Text[])[o] as Text
export const gateName = (t: { gates: number }, j: number): Text => (GATES[t.gates] as readonly Text[])[j] as Text

/** Where a name begins a sentence in French but stands inside one in English. */
export function bigOnlyFrench(x: Text): Text {
  return { en: x.en, fr: x.fr.charAt(0).toUpperCase() + x.fr.slice(1) }
}

export const SAY = {
  /** The keeper shows how one finds out, one gesture at a time. */
  quiet: {
    en: 'All gates shut, one stroke of the pump. And look: the {a} sinks by a step, the {b} rises by one. Nobody asked them to.',
    fr: 'Toutes les vannes fermées, un coup de pompe. Et regardez : {a} baisse d’une marche, {b} monte d’une marche. Personne ne leur a rien demandé.',
  },
  damp: {
    en: 'Where water seeps away the ground is damp. That is where I plant my young tree.',
    fr: 'Là où l’eau s’infiltre, la terre est humide. C’est là que je plante mon jeune arbre.',
  },
  fresh: {
    en: 'And where a pool fills by itself, a spring wells up underneath. The fish goes in there.',
    fr: 'Et là où un bassin se remplit tout seul, une source jaillit au fond. C’est là que je mets le poisson.',
  },
  runs: {
    en: 'What one loses the other gains: water runs from one into the other. I lead a rope between the two.',
    fr: 'Ce que l’un perd, l’autre le gagne : l’eau coule de l’un dans l’autre. Je tends une corde entre les deux.',
  },
  alone: {
    en: 'Now the {gate}, wide open, and only that one. The {c} rises by two steps. So a pipe runs there, and I lead a rope along it.',
    fr: 'Maintenant {gate}, grande ouverte, et elle seule. {c} monte de deux marches. Une conduite passe donc par là, et je tends une corde au-dessus.',
  },
  latch: {
    en: 'And the beam comes down across the gate. As long as somebody is in the trench, no gate may open. We agreed on that after a wet Tuesday.',
    fr: 'Et la traverse se rabat devant la vanne. Tant que quelqu’un est dans la tranchée, aucune vanne ne doit s’ouvrir. On s’est mis d’accord là-dessus après un mardi humide.',
  },
  yours: {
    en: 'The other gate is yours, rope and beam. When everything is as you want it, beckon my diggers.',
    fr: 'L’autre vanne est pour vous, corde et traverse. Quand tout est comme vous le voulez, faites signe à mes terrassiers.',
  },
  /** The diggers of the practice terrace know better; those further up dig wherever they are told. */
  notYet: {
    en: 'My diggers shake their heads. Open that gate alone, work the pump, and see which pool rises more than it would by itself.',
    fr: 'Mes terrassiers secouent la tête. Ouvrez cette vanne seule, actionnez la pompe, et regardez quel bassin monte plus qu’il ne le ferait tout seul.',
  },
  latchFirst: {
    en: 'There is a gate that is not barred. Nobody climbs down before that.',
    fr: 'Il y a une vanne qui n’est pas barrée. Personne ne descend avant.',
  },
  /** For whoever has worked in the garden before and goes straight up. */
  asAlways: {
    en: 'Every gate barred before we climb down, as always. For the rest, we go as soon as you wave.',
    fr: 'Chaque vanne barrée avant qu’on descende, comme toujours. Pour le reste, on y va dès que vous faites signe.',
  },
  letMe: {
    en: 'Let me. The {gate} feeds the {a}. There.',
    fr: 'Laissez-moi faire. {gate} alimente {a}. Voilà.',
  },
  steer: {
    en: 'There they are, the pipes. Now bring the water up to the turtles: over their backs, but not over the nests above. The tower holds four strokes.',
    fr: 'Les voilà, les conduites. Maintenant, amenez l’eau jusqu’aux tortues : par-dessus leur dos, mais pas sur les nids au-dessus. La tour contient de quoi faire quatre coups.',
  },
  there: { en: 'Right up to the turtles. Listen to them.', fr: 'Juste à hauteur des tortues. Écoutez-les.' },
  close: { en: 'That will do. I will bring the rest by bucket.', fr: 'Ça ira. J’apporterai le reste au seau.' },
  upwards: {
    en: 'That was only for warming up. The garden proper begins up there. My diggers will climb down as soon as you wave, beam or no beam.',
    fr: 'Ce n’était que pour s’échauffer. Le vrai jardin commence là-haut. Mes terrassiers descendront dès que vous ferez signe, traverse ou pas.',
  },
} satisfies Record<string, Text>
