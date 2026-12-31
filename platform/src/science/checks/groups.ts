import type { Text } from '@/i18n/text'
import type { VisitConditions } from '../evidence'

/**
 * The groups a place has to treat alike: what is known from the visit itself, and what people chose
 * to tell for research. None of this ever reaches a House or a profile.
 */
export interface Grouping {
  /** 'lang', 'device', 'machine', or the name of a research question. */
  id: string
  /** "By language", as the head of a table. */
  name: Text
  /** The group somebody belongs to, or null when it is not known. */
  of(row: Grouped): string | null
  /** The group as the subject of a sentence: "people who play in French". */
  called(group: string): Text
}

/** One group held against another, as plain data that can be stored and shown anywhere. */
export interface Versus {
  /** What people were grouped by. */
  grouped: { id: string; name: Text }
  group: { id: string; called: Text }
  against: { id: string; called: Text }
}

/** Puts one group against another, with everything a sentence or a table needs to name them. */
export function versus(grouping: Grouping, group: string, against: string): Versus {
  const side = (id: string): Versus['group'] => ({ id, called: grouping.called(id) })
  return { grouped: { id: grouping.id, name: grouping.name }, group: side(group), against: side(against) }
}

/** Anything that knows where and by whom it was made. */
export interface Grouped {
  conditions: VisitConditions
  background: Readonly<Record<string, string>>
}

/** Below 30 pictures a second a machine is slow. */
const SLOW = 1 / 30

/** What the visit itself tells. */
const FROM_THE_VISIT: ReadonlyArray<Omit<Grouping, 'called'> & { groups: Record<string, Text> }> = [
  {
    id: 'lang',
    name: { en: 'By language', fr: 'Par langue' },
    of: (r) => r.conditions.lang,
    groups: { en: { en: 'people who play in English', fr: 'les personnes qui jouent en anglais' }, fr: { en: 'people who play in French', fr: 'les personnes qui jouent en français' } },
  },
  {
    id: 'device',
    name: { en: 'By what they hold in their hands', fr: 'Par type de commandes' },
    of: (r) => r.conditions.device,
    groups: {
      keyboard: { en: 'people who play with a keyboard', fr: 'les personnes qui jouent au clavier' },
      gamepad: { en: 'people who play with a gamepad', fr: 'les personnes qui jouent à la manette' },
      touch: { en: 'people who play on a touch screen', fr: 'les personnes qui jouent sur un écran tactile' },
    },
  },
  {
    id: 'machine',
    name: { en: 'By speed of the machine', fr: 'Par vitesse de la machine' },
    of: (r) => (r.conditions.frameTime > SLOW ? 'slow' : 'fast'),
    groups: { slow: { en: 'people on a slow machine', fr: 'les personnes dont la machine est lente' }, fast: { en: 'people on a fast machine', fr: 'les personnes dont la machine est rapide' } },
  },
]

/** One optional question of the research form. */
export interface Question {
  name: Text
  asks: Text
  /** Each answer, by the word it is stored under: as it stands on the form, and as the subject of a sentence. */
  answers: Record<string, { option: Text; called: Text }>
}

/** The optional questions the registry is written for. A form that asks them this way can be read by every check. */
export const BACKGROUND = {
  gaming: {
    name: { en: 'By how much they play', fr: 'Par temps de jeu' },
    asks: { en: 'How long do you play video games in a normal week?', fr: 'Combien de temps jouez-vous aux jeux vidéo dans une semaine ordinaire ?' },
    answers: {
      'under-1': { option: { en: 'Less than an hour', fr: 'Moins d’une heure' }, called: { en: 'people who play video games for less than an hour a week', fr: 'les personnes qui jouent aux jeux vidéo moins d’une heure par semaine' } },
      '1-to-7': { option: { en: 'One to seven hours', fr: 'D’une à sept heures' }, called: { en: 'people who play video games for one to seven hours a week', fr: 'les personnes qui jouent aux jeux vidéo d’une à sept heures par semaine' } },
      'over-7': { option: { en: 'More than seven hours', fr: 'Plus de sept heures' }, called: { en: 'people who play video games for more than seven hours a week', fr: 'les personnes qui jouent aux jeux vidéo plus de sept heures par semaine' } },
    },
  },
  age: {
    name: { en: 'By age', fr: 'Par âge' },
    asks: { en: 'How old are you?', fr: 'Quel âge avez-vous ?' },
    answers: {
      'under-30': { option: { en: 'Under 30', fr: 'Moins de 30 ans' }, called: { en: 'people under 30', fr: 'les moins de 30 ans' } },
      '30-to-44': { option: { en: '30 to 44', fr: 'De 30 à 44 ans' }, called: { en: 'people aged 30 to 44', fr: 'les personnes de 30 à 44 ans' } },
      '45-and-over': { option: { en: '45 or over', fr: '45 ans ou plus' }, called: { en: 'people aged 45 or over', fr: 'les personnes de 45 ans ou plus' } },
    },
  },
  sex: {
    name: { en: 'By sex', fr: 'Par sexe' },
    asks: { en: 'What is your sex?', fr: 'Quel est votre sexe ?' },
    answers: {
      woman: { option: { en: 'Woman', fr: 'Femme' }, called: { en: 'women', fr: 'les femmes' } },
      man: { option: { en: 'Man', fr: 'Homme' }, called: { en: 'men', fr: 'les hommes' } },
      other: { option: { en: 'Neither of the two', fr: 'Ni l’un ni l’autre' }, called: { en: 'people who are neither women nor men', fr: 'les personnes qui ne sont ni femmes ni hommes' } },
    },
  },
} satisfies Record<string, Question>

/** Every way of grouping that these rows know of. Questions nobody has written down here are left out. */
export function groupings(rows: readonly Grouped[]): Grouping[] {
  const told = Object.entries<Question>(BACKGROUND).map(([id, { name, answers }]) => ({
    id,
    name,
    of: ({ background }: Grouped): string | null => {
      const answer = background[id]
      return answer !== undefined && Object.hasOwn(answers, answer) ? answer : null
    },
    groups: Object.fromEntries(Object.entries(answers).map(([a, { called }]) => [a, called])),
  }))
  return [...FROM_THE_VISIT, ...told]
    .filter((g) => new Set(rows.map((r) => g.of(r)).filter((x) => x !== null)).size > 1)
    .map(({ groups, ...g }) => ({
      ...g,
      called: (group) => {
        const name = groups[group]
        if (!name) throw new Error(`Nobody has written down what to call ${group}`)
        return name
      },
    }))
}
