import type { Row } from '@/hiring/lexicon'
import type { FacetId } from '@/science/taxonomy'
import skills from '@/data/skills.json'
import type { Text } from '@/i18n/text'

/** Words that mean different things to different people. The reader never picks one meaning; it asks. */
export interface Ambiguous extends Row {
  question: Text
  /** The meanings, in the order in which the question names them. */
  choices: ReadonlyArray<{ facet: FacetId; text: Text }>
}

function onFile(term: string): Text {
  const entry = skills.ambiguousTerms.find((x) => x.term.en === term)
  if (!entry) throw new Error(`skills.json has no question about ${term}`)
  return entry.ask
}

export const AMBIGUOUS: readonly Ambiguous[] = [
  {
    en: 'resilien*, =robust person/character, =tough',
    fr: 'résilien*',
    question: { en: 'Going on after setbacks, or keeping the same level when it is hectic?', fr: 'Continuer après un revers, ou garder le même niveau quand tout s’accélère ?' },
    choices: [
      { facet: 'persistence', text: { en: 'Going on after setbacks', fr: 'Continuer après un revers' } },
      { facet: 'pressure', text: { en: 'Keeping the same level when it is hectic', fr: 'Garder le même niveau quand tout s’accélère' } },
    ],
  },
  {
    en: '=organised/=organized, organisational skill/skills/ability/abilities/talent, organisation skill/skills, good/strong/excellent/great organiser/organisation, sense _ organisation, [organisation], [organization]',
    fr: '=organisé/=organisée/=organisés/=organisées, sens/capacité/qualité/compétence/bonne/excellente/grande … organisation, =organisationnel/=organisationnelle/=organisationnelles, bon sens organisation, [organisation]',
    question: onFile('organised'),
    choices: [
      { facet: 'sequencing', text: { en: 'Preparing work step by step', fr: 'Préparer le travail étape par étape' } },
      { facet: 'prioritising', text: { en: 'Choosing what comes first when there is too much', fr: 'Choisir ce qui passe en premier quand il y a trop à faire' } },
    ],
  },
  {
    en: 'communication skill/skills/ability/abilities, good/great/strong/excellent communication (skill/skills/ability/abilities), good/great/strong/excellent communicator, communicator, communicative, communicate/communicates, [communication]',
    fr: '=communicant/=communicante/=communicants/=communicantes, =communicatif/=communicative, sens/qualité/aisance/compétence/capacité/talent … communication, bonne/excellente/grande/solide communication, [communication]',
    question: onFile('communication skills'),
    choices: [
      { facet: 'briefing', text: { en: 'Passing on information clearly', fr: 'Transmettre clairement' } },
      { facet: 'negotiation', text: { en: 'Convincing people', fr: 'Convaincre' } },
      { facet: 'sharing', text: { en: 'Keeping a team in step', fr: 'Garder une équipe au même niveau d’information' } },
    ],
  },
  {
    en: '=motivated, =motivation, enthusias*, =dedicated person/worker/individual/professional/employee, =drive and, =energetic, =dynamic, hard working/worker, hardworking',
    fr: '=motivé/=motivée/=motivés/=motivées, =motivation, =énergique/=énergiques, =dynamique/=dynamiques, =dynamisme, =volontaire/=volontaires, enthousias*, =impliqué/=impliquée, =investi/=investie, =engagé/=engagée, =travailleur/=travailleuse, =bosseur/=bosseuse, =courageux/=courageuse',
    question: onFile('motivated'),
    choices: [
      { facet: 'initiative', text: { en: 'Starting without being asked', fr: 'Se lancer sans qu’on le demande' } },
      { facet: 'challenge', text: { en: 'Aiming high', fr: 'Viser haut' } },
      { facet: 'persistence', text: { en: 'Not giving up', fr: 'Ne pas abandonner' } },
    ],
  },
  {
    en: 'rigorous*, rigour, rigor, professionalism',
    fr: '=rigoureux/=rigoureuse/=rigoureuses, rigueur, rigeur, professionnalisme',
    question: onFile('rigorous'),
    choices: [
      { facet: 'precision', text: { en: 'No errors in the details', fr: 'Aucune erreur dans les détails' } },
      { facet: 'reliability', text: { en: 'Procedures and deadlines always respected', fr: 'Des procédures et des délais toujours respectés' } },
    ],
  },
  {
    en: '=rush, busy/peak period/periods/season/time/times/service/hour/hours',
    fr: '=rush, coup/coups _ feu, période/heure/heures/périodes _ pointe, affluence',
    question: onFile('handles rush periods'),
    choices: [
      { facet: 'prioritising', text: { en: 'Choosing the right order', fr: 'Choisir le bon ordre' } },
      { facet: 'pressure', text: { en: 'Keeping up the quality', fr: 'Garder la qualité' } },
    ],
  },
  {
    en: '=patience, =patient (person/man/woman/teacher/listener/with)',
    fr: '=patience, =patient/=patiente, personne =patient/=patiente',
    question: {
      en: 'Taking time with people, or keeping at slow work?',
      fr: 'Prendre du temps avec les gens, ou tenir sur un travail lent ?',
    },
    choices: [
      { facet: 'support', text: { en: 'Taking time with people', fr: 'Prendre du temps avec les gens' } },
      { facet: 'persistence', text: { en: 'Keeping at slow work', fr: 'Tenir sur un travail lent' } },
    ],
  },
  {
    en: '=responsive, =reactive, quick reactions, quick to react',
    fr: '=réactif/=réactive/=réactifs/=réactives/=réactivité',
    question: {
      en: 'Dealing with urgent things first, or changing course when the situation changes?',
      fr: 'Traiter l’urgent en premier, ou changer de cap quand la situation change ?',
    },
    choices: [
      { facet: 'prioritising', text: { en: 'Dealing with urgent things first', fr: 'Traiter l’urgent en premier' } },
      { facet: 'flexibility', text: { en: 'Changing course when the situation changes', fr: 'Changer de cap quand la situation change' } },
    ],
  },
]
