import type { EmblemId } from '@/data/emblems'
import type { Text } from '@/i18n/text'

/** What an engine feeds: a reason to repair it. */
export interface Purpose {
  name: Text
  /** Said when the player steps up to it. */
  intro: Text
  /** Said when its water runs again. */
  thanks: Text
}

export const PURPOSES: readonly Purpose[] = [
  {
    name: { en: 'the Orchard engine', fr: 'la machine des Vergers' },
    intro: { en: 'This one waters the orchards. My mother picked figs there. I have only seen the stumps.', fr: 'Celle-ci arrose les vergers. Ma mère y cueillait des figues. Moi, je n’ai vu que les souches.' },
    thanks: { en: 'Hear that? Somewhere down there a root just woke up.', fr: 'Vous entendez ? Quelque part là-dessous, une racine vient de se réveiller.' },
  },
  {
    name: { en: 'the Bathhouse engine', fr: 'la machine des Bains' },
    intro: { en: 'The bathhouse. Forty years without a decent bath, imagine the conversations.', fr: 'Les bains. Quarante ans sans un vrai bain, je vous laisse imaginer les conversations.' },
    thanks: { en: 'The whole town will smell better for this.', fr: 'Toute la ville va sentir meilleur.' },
  },
  {
    name: { en: 'the Mill engine', fr: 'la machine du Moulin' },
    intro: { en: 'This drives the mill. Without it we eat our flour with a hammer.', fr: 'Elle fait tourner le moulin. Sans elle, notre farine, on la fait au marteau.' },
    thanks: { en: 'There goes the mill wheel. Bread, at last.', fr: 'Voilà la roue du moulin qui repart. Du pain, enfin.' },
  },
  {
    name: { en: 'the Caravan engine', fr: 'la machine des Caravanes' },
    intro: { en: 'The troughs where the caravans drink. No water, no caravans. No caravans, no news.', fr: 'Les abreuvoirs des caravanes. Pas d’eau, pas de caravanes. Pas de caravanes, pas de nouvelles.' },
    thanks: { en: 'The caravans will come by again. I must sweep.', fr: 'Les caravanes vont revenir. Il faut que je balaie.' },
  },
  {
    name: { en: 'the Night Garden engine', fr: 'la machine du Jardin de nuit' },
    intro: { en: 'A garden that only flowers at night. People say it is worth the walk. Nobody alive has seen it.', fr: 'Un jardin qui ne fleurit que la nuit. On dit qu’il vaut le voyage. Personne de vivant ne l’a vu.' },
    thanks: { en: 'I will go and look tonight. I will bring a chair.', fr: 'J’irai voir ce soir. J’apporterai une chaise.' },
  },
  {
    name: { en: 'the Glassworks engine', fr: 'la machine de la Verrerie' },
    intro: { en: 'The glassworks cool their glass with this. Every lamp in the valley came from there.', fr: 'La verrerie refroidit son verre avec cette eau. Toutes les lampes de la vallée viennent de là.' },
    thanks: { en: 'New lamps by winter, then.', fr: 'Des lampes neuves avant l’hiver, alors.' },
  },
]

export interface Keeper {
  id: string
  name: Text
  /** Called out when the player comes into sight. */
  hail: Text
  /** Three sentences before work begins. */
  opening: readonly [Text, Text, Text]
  closing: readonly [Text, Text]
}

export const KEEPERS: readonly Keeper[] = [
  {
    id: 'cistern.odile',
    name: { en: 'Odile, keeper of the cistern', fr: 'Odile, gardienne de la citerne' },
    hail: { en: 'Down here! Mind the step.', fr: 'Par ici ! Attention à la marche.' },
    opening: [
      { en: 'You are here for the water road. Good. It starts under our feet.', fr: 'Vous venez pour la route de l’eau. Bien. Elle commence sous nos pieds.' },
      { en: 'These engines feed the valley. The builders buried the pipes, then lost the plan. I inherited the levers.', fr: 'Ces machines nourrissent la vallée. Les bâtisseurs ont enterré les conduites, puis perdu le plan. Moi, j’ai hérité des leviers.' },
      { en: 'I once pulled everything at the same time. I do not recommend it. Come, start with the little one.', fr: 'Un jour, j’ai tout tiré en même temps. Je ne le conseille pas. Venez, commençons par la petite.' },
    ],
    closing: [
      { en: 'All of them. Running. I had stopped believing the stories, you know.', fr: 'Toutes. Elles tournent. Je ne croyais plus aux histoires, vous savez.' },
      { en: 'The last wheel is yours. It lets the water out into the world.', fr: 'La dernière roue est pour vous. C’est elle qui laisse sortir l’eau dans le monde.' },
    ],
  },
  {
    id: 'cistern.bastien',
    name: { en: 'Bastien, keeper of the cistern', fr: 'Bastien, gardien de la citerne' },
    hail: { en: 'A visitor! Is it dry up there too?', fr: 'De la visite ! C’est sec là-haut aussi ?' },
    opening: [
      { en: 'Welcome to the driest cistern in the world. We would like to lose the title.', fr: 'Bienvenue dans la citerne la plus sèche du monde. On aimerait perdre ce titre.' },
      { en: 'Each engine sends water somewhere. Nobody knows what each lever does any more: the pipes are under the floor, and so is the plan, I suppose.', fr: 'Chaque machine envoie de l’eau quelque part. Plus personne ne sait ce que fait chaque levier : les conduites sont sous le sol, et le plan aussi, je suppose.' },
      { en: 'Let us warm up on the small one. It is patient. It has been waiting for a century.', fr: 'Échauffons-nous sur la petite. Elle est patiente. Elle attend depuis un siècle.' },
    ],
    closing: [
      { en: 'Listen. I had forgotten what the place sounds like.', fr: 'Écoutez. J’avais oublié le bruit de cet endroit.' },
      { en: 'Go on, take the big wheel. That one opens the way out.', fr: 'Allez, prenez la grande roue. C’est elle qui ouvre la sortie.' },
    ],
  },
]

/** Levers and basins carry signs, so nothing depends on colour. */
export const LEVERS: ReadonlyArray<{ emblem: EmblemId; name: Text }> = [
  { emblem: 'fish', name: { en: 'Fish', fr: 'Poisson' } },
  { emblem: 'key', name: { en: 'Key', fr: 'Clef' } },
  { emblem: 'feather', name: { en: 'Feather', fr: 'Plume' } },
]

export const BASINS: ReadonlyArray<{ emblem: EmblemId; name: Text }> = [
  { emblem: 'shell', name: { en: 'Shell', fr: 'Coquille' } },
  { emblem: 'bee', name: { en: 'Bee', fr: 'Abeille' } },
  { emblem: 'mountain', name: { en: 'Mountain', fr: 'Montagne' } },
]

export const SAY = {
  lessonOne: {
    en: 'My grandmother’s rule: one lever at a time. Push only the {lever}, as far as it goes. Then I ring, and we watch.',
    fr: 'La règle de ma grand-mère : un levier à la fois. Poussez seulement le levier {lever}, à fond. Ensuite je sonne, et on regarde.',
  },
  lessonDraw: {
    en: 'The {basin} moved. So this lever has a pipe to it. Draw it in your notebook: touch the lever, then the basin.',
    fr: 'Le bassin {basin} a bougé. Ce levier a donc une conduite vers lui. Dessinez-la dans le carnet : touchez le levier, puis le bassin.',
  },
  lessonOther: {
    en: 'Now put it back in the middle, and push only the {lever}.',
    fr: 'Maintenant, remettez-le au milieu et poussez seulement le levier {lever}.',
  },
  lessonWait: {
    en: 'Now the clever part. Touch nothing. All levers in the middle. I ring anyway.',
    fr: 'Maintenant, le plus malin. Ne touchez à rien. Tous les leviers au milieu. Je sonne quand même.',
  },
  lessonLeak: {
    en: 'See? The {basin} went down and nobody asked it to. It leaks. Some basins leak, some fill by themselves, some run into their neighbour. Mark it under the basin.',
    fr: 'Vous voyez ? Le bassin {basin} a baissé et personne ne lui a rien demandé. Il fuit. Certains bassins fuient, d’autres se remplissent seuls, d’autres coulent chez le voisin. Notez-le sous le bassin.',
  },
  lessonDone: {
    en: 'That is all my grandmother knew. Now the big ones. Try things out, draw what you find, then hand me the plan.',
    fr: 'C’est tout ce que savait ma grand-mère. Passons aux grandes. Essayez, dessinez ce que vous trouvez, puis donnez-moi le plan.',
  },
  notYet: { en: 'Only the {lever}, the others in the middle.', fr: 'Seulement le levier {lever}, les autres au milieu.' },
  notStill: { en: 'All levers in the middle, this time.', fr: 'Tous les leviers au milieu, cette fois.' },
  sure: { en: 'Is this plan right, down to the last pipe?', fr: 'Ce plan est-il juste, jusqu’à la dernière conduite ?' },
  reveal: { en: 'Then let us blow the sand off and see how the old ones laid it.', fr: 'Alors soufflons le sable et voyons comment les anciens l’avaient posée.' },
  steer: {
    en: 'So that is how it runs. The valley needs the water between the ribbons. The reservoir holds enough for four strokes.',
    fr: 'Voilà donc comment elle marche. La vallée a besoin de l’eau entre les rubans. Il reste de quoi faire quatre coups.',
  },
  steerAgain: { en: 'Same as before: between the ribbons, four strokes at most.', fr: 'Comme tout à l’heure : entre les rubans, en quatre coups au plus.' },
  there: { en: 'Right between the ribbons.', fr: 'Pile entre les rubans.' },
  near: { en: 'That is enough to run. I will trim the rest by hand.', fr: 'C’est assez pour tourner. Je règlerai le reste à la main.' },
  low: { en: 'The reservoir is getting low. Two more tries, then draw what you have.', fr: 'Le réservoir baisse. Encore deux essais, puis dessinez ce que vous avez.' },
  empty: { en: 'No more water for trying. Draw what you know, it will do.', fr: 'Plus d’eau pour les essais. Dessinez ce que vous savez, ça ira.' },
  hintTry: { en: 'Set the levers, then have the bell rung.', fr: 'Réglez les leviers, puis faites sonner la cloche.' },
  hintSteer: { en: 'Bring every float between its ribbons.', fr: 'Amenez chaque flotteur entre ses rubans.' },
  ring: { en: 'Ring the bell', fr: 'Sonner la cloche' },
  settle: { en: 'Set the water back', fr: 'Remettre l’eau comme avant' },
  planDone: { en: 'My plan is ready', fr: 'Mon plan est prêt' },
  notebook: { en: 'Your notebook', fr: 'Votre carnet' },
  stepUp: { en: 'Take the levers', fr: 'Prendre les leviers' },
  talk: { en: 'Talk to the keeper', fr: 'Parler' },
  wheel: { en: 'Turn the great wheel', fr: 'Tourner la grande roue' },
  next: { en: 'The next one is over there.', fr: 'La suivante est là-bas.' },
} satisfies Record<string, Text>
