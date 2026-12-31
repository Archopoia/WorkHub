import { notBuilt } from '../common'
import type { Station } from '../contract'
import { programme } from './dealing'
import { echo } from './echo'
import { LAPSES, OWNERS, type Lapse } from './evening'
import { drawLevel, handLevel, mendLevel, observables } from './observables'
import { policy } from './policy'
import { rules, type Action, type Form, type State } from './rules'

/** How often a misunderstanding of each kind comes to light for average people while something can still be done about it, rounded down. */
const SHOWS: Record<Lapse, number> = { misheard: 0.7, conflict: 0.3, quiet: 0.3, unsure: 0.3, hearsay: 0.4 }
/** Evenings of a visit that stay open in a way that can be weighed: nearly one in the first set of rules, half of that in the second. */
const OPEN = 0.9

export const heliograph: Station<Form, State, Action> = {
  id: 'heliograph',
  edition: 1,
  name: { en: 'The Last Light', fr: 'La Dernière Lumière' },
  pitch: { en: 'Learn from three lookouts where a tired camp can sleep tonight.', fr: 'Apprendre de trois guetteurs où un campement fatigué peut dormir ce soir.' },
  notice: {
    en: 'Here I note whom you ask what, which misunderstandings you clear up, and how you spread your herd. Also noted: to whom you hand things up. Not how long you take. The people here are simulated, and they can be mistaken.',
    fr: 'Ici, je note à qui vous demandez quoi, quels malentendus vous levez et comment vous répartissez le troupeau. Noté aussi : à qui vous tendez ce qui est tombé. Pas le temps que vous prenez. Les personnes d’ici sont simulées, et elles peuvent se tromper.',
  },
  shows: {
    en: 'How somebody finds out what others know, tells them what they need to know, and clears up what was misunderstood. Also whether they lend a hand where something is lacking, and whether they keep apart what is certain and what is not.',
    fr: 'Comment une personne apprend ce que les autres savent, leur dit ce qu’ils doivent savoir et lève les malentendus. Aussi : si elle prête la main là où quelque chose manque, et si elle distingue ce qui est sûr de ce qui ne l’est pas.',
  },
  silent: {
    en: 'Nothing about warmth, charm or a way with words, nor about memory. The people here are simulated, and nobody has shown yet that such a test goes along with results at work.',
    fr: 'Rien sur la chaleur humaine, le charme ou l’aisance à l’oral, ni sur la mémoire. Les personnes d’ici sont simulées, et personne n’a encore montré qu’un tel test va de pair avec les résultats au travail.',
  },
  claims: { sharing: 1, support: 0.5, judgement: 0.5, learning: 0.5 },
  onlyIf: null,
  memory: 'mind',
  families: [
    { en: 'What kept them awake', fr: 'Ce qui les a tenus éveillés' },
    { en: 'What they slept well on', fr: 'Ce qui les a fait dormir' },
  ],
  rule: [
    {
      en: 'A camp wants to sleep, and everybody in it holds up what kept them awake last night. A bed is right for them if none of these things was there. Two of the three lookouts have slept in each bed. Hand a lookout the end of the camp’s rope, and they look down and hang on their rail what they take each guest to be holding. Hand them the end of a bed’s rope, and they tell what was there. As long as a rope sags, there is something left in the sack. What dangles half way down is not certain yet. A tug at the same rope makes the lookout look again. Every answer takes one of their lamps. People say what they believe, and they can be mistaken. What drops out of a nest can be handed up again. Your animals lie down by the beds you choose, and when you beckon, the camp goes to sleep where most of them lie.',
      fr: 'Un campement veut dormir, et chacun y montre ce qui l’a empêché de dormir la nuit dernière. Un lit convient si rien de tout cela ne s’y trouvait. Dans chaque lit, deux des trois guetteurs ont déjà dormi. Tendez à un guetteur le bout de la corde du campement : il regarde en bas et accroche à sa rambarde ce qu’il croit voir dans les mains de chacun. Tendez-lui le bout de la corde d’un lit : il dit ce qu’il y avait là. Tant qu’une corde a du mou, il reste quelque chose dans le sac. Ce qui s’arrête à mi-chemin n’est pas encore sûr. Tirez sur la même corde, et le guetteur regarde une nouvelle fois. Chaque réponse lui prend une lampe. Les gens disent ce qu’ils croient, et ils peuvent se tromper. Ce qui tombe d’un nid peut être rendu. Vos bêtes se couchent près des lits que vous choisissez et, quand vous faites signe, le campement va dormir là où il y en a le plus.',
    },
    {
      en: 'A camp wants to sleep, and everybody in it holds up what is left of the thing they cannot sleep without. A bed is right for them if all of these things are there. Two of the three lookouts have slept in each bed. Hand a lookout the end of the camp’s rope, and they look down and hang on their rail what they take each guest to be holding. Hand them the end of a bed’s rope, and they tell what was there. As long as a rope sags, there is something left in the sack. What dangles half way down is not certain yet. A tug at the same rope makes the lookout look again. Every answer takes one of their lamps. People say what they believe, and they can be mistaken. What drops out of a nest can be handed up again. Your animals lie down by the beds you choose, and when you beckon, the camp goes to sleep where most of them lie.',
      fr: 'Un campement veut dormir, et chacun y montre ce qu’il reste de la chose sans laquelle il ne dort pas. Un lit convient si toutes ces choses s’y trouvent. Dans chaque lit, deux des trois guetteurs ont déjà dormi. Tendez à un guetteur le bout de la corde du campement : il regarde en bas et accroche à sa rambarde ce qu’il croit voir dans les mains de chacun. Tendez-lui le bout de la corde d’un lit : il dit ce qu’il y avait là. Tant qu’une corde a du mou, il reste quelque chose dans le sac. Ce qui s’arrête à mi-chemin n’est pas encore sûr. Tirez sur la même corde, et le guetteur regarde une nouvelle fois. Chaque réponse lui prend une lampe. Les gens disent ce qu’ils croient, et ils peuvent se tromper. Ce qui tombe d’un nid peut être rendu. Vos bêtes se couchent près des lits que vous choisissez et, quand vous faites signe, le campement va dormir là où il y en a le plus.',
    },
  ],
  echo,
  minutes: [12, 12, 13],
  hour: 'dusk',
  observables,
  yields: (band) => [
    { observable: 'heliograph.draw', level: drawLevel(band, false), of: 4 },
    { observable: 'heliograph.draw', level: drawLevel(band, true), of: 2 },
    ...LAPSES.map((lapse) => ({ observable: 'heliograph.mend', level: mendLevel(lapse), of: SHOWS[lapse] * programme({ band, free: false }).flat().filter((x) => x === lapse).length })).filter(({ of }) => of > 0),
    { observable: 'heliograph.tell', level: 1, of: 3 },
    ...OWNERS.map((owner) => ({ observable: 'heliograph.hand', level: handLevel(owner), of: 2 })),
    { observable: 'heliograph.weigh', level: 1, of: OPEN },
  ],
  rules,
  policy,
  stage: notBuilt,
  plain: () => import('./Plain').then((m) => m.Plain),
  pilot: notBuilt,
}
