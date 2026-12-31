import type { FrontId, House, Job, StepId, WorkFactId } from '@/hiring/model'
import type { Text } from '@/i18n/text'
import type { Candidacy } from '@/journey/model'

/** The words for everything a House or an applicant chooses from a list. */
export const CONTRACTS: Readonly<Record<Job['contract'], Text>> = {
  permanent: { en: 'Permanent', fr: 'Durée indéterminée' },
  fixed: { en: 'For a fixed time', fr: 'Durée déterminée' },
  apprenticeship: { en: 'Apprenticeship', fr: 'Apprentissage' },
  internship: { en: 'Internship', fr: 'Stage' },
  temporary: { en: 'Temporary', fr: 'Intérim' },
  freelance: { en: 'Freelance', fr: 'Indépendant' },
}

export const WORK_FACTS: Readonly<Record<WorkFactId, Text>> = {
  hours: { en: 'Hours', fr: 'Horaires' },
  place: { en: 'Where one works', fr: 'Lieu de travail' },
  pace: { en: 'Pace', fr: 'Rythme' },
  company: { en: 'Who else is there', fr: 'Avec qui' },
  public: { en: 'Contact with the public', fr: 'Contact avec le public' },
  travel: { en: 'Travel', fr: 'Déplacements' },
}

export const FRONTS: Readonly<Record<FrontId, Text>> = {
  loom: { en: 'Making and crafts', fr: 'Fabrication et artisanat' },
  observatory: { en: 'Research and technology', fr: 'Recherche et technique' },
  infirmary: { en: 'Health and care', fr: 'Santé et soins' },
  depot: { en: 'Transport and storage', fr: 'Transport et entrepôt' },
  inn: { en: 'Food, hotels and travel', fr: 'Restauration, hôtels et voyages' },
  yard: { en: 'Building and land', fr: 'Bâtiment et nature' },
  forge: { en: 'Industry and repair', fr: 'Industrie et réparation' },
  school: { en: 'Teaching and childcare', fr: 'Enseignement et petite enfance' },
  archive: { en: 'Offices and administration', fr: 'Bureaux et administration' },
  market: { en: 'Shops and sales', fr: 'Commerce et vente' },
  press: { en: 'Media, art and design', fr: 'Médias, art et design' },
  hall: { en: 'Public service and associations', fr: 'Service public et associations' },
}

export const COLORS: Readonly<Record<House['color'], Text>> = {
  azure: { en: 'Azure', fr: 'Azur' },
  turquoise: { en: 'Turquoise', fr: 'Turquoise' },
  jade: { en: 'Jade', fr: 'Jade' },
  leaf: { en: 'Leaf green', fr: 'Vert feuille' },
  lemon: { en: 'Lemon', fr: 'Citron' },
  gold: { en: 'Gold', fr: 'Or' },
  ochre: { en: 'Ochre', fr: 'Ocre' },
  terracotta: { en: 'Terracotta', fr: 'Terre cuite' },
  coral: { en: 'Coral', fr: 'Corail' },
  crimson: { en: 'Crimson', fr: 'Cramoisi' },
  rose: { en: 'Rose', fr: 'Rose' },
  mauve: { en: 'Mauve', fr: 'Mauve' },
  lavender: { en: 'Lavender', fr: 'Lavande' },
  plum: { en: 'Plum', fr: 'Prune' },
  navy: { en: 'Navy', fr: 'Bleu marine' },
  slate: { en: 'Slate', fr: 'Ardoise' },
}

export const LEVELS: Readonly<Record<1 | 2 | 3, Text>> = {
  1: { en: 'A first job', fr: 'Un premier emploi' },
  2: { en: 'Some experience', fr: 'Un peu d’expérience' },
  3: { en: 'A lot of experience', fr: 'Beaucoup d’expérience' },
}

export const STATES: Readonly<Record<Candidacy['state'], Text>> = {
  playing: { en: 'On the way', fr: 'En route' },
  ready: { en: 'Ready to send', fr: 'Prête à partir' },
  sent: { en: 'Sent', fr: 'Envoyée' },
  invited: { en: 'Invited to an interview', fr: 'Entretien proposé' },
  hired: { en: 'You have the job', fr: 'Vous avez le poste' },
  declined: { en: 'Not this time', fr: 'Pas cette fois' },
  withdrawn: { en: 'Taken back', fr: 'Retirée' },
}

/** Where an application stands on the desk of a House. */
export const STEPS: Readonly<Record<StepId, Text>> = {
  received: { en: 'To be read', fr: 'À lire' },
  read: { en: 'Read', fr: 'Lue' },
  called: { en: 'To be called', fr: 'À appeler' },
  invited: { en: 'Invited', fr: 'Entretien fixé' },
  rated: { en: 'Interview rated', fr: 'Entretien noté' },
  opened: { en: 'Cards open', fr: 'Cartes ouvertes' },
  decided: { en: 'Decided', fr: 'Décidée' },
  answered: { en: 'Answered', fr: 'Réponse envoyée' },
  withdrawn: { en: 'Taken back', fr: 'Retirée' },
}

/** What part the quest played in a decision. */
export const QUEST_PART: Readonly<Record<'none' | 'questions' | 'one-of-several', Text>> = {
  none: { en: 'None', fr: 'Aucun' },
  questions: { en: 'It gave us questions for the interview', fr: 'Elle nous a donné des questions pour l’entretien' },
  'one-of-several': { en: 'It was one reason among several', fr: 'Elle a été une raison parmi d’autres' },
}
