import { trBoth, type Text } from '@/i18n/text'
import { newJourney } from '@/journey/journey'
import { Belongings, Candidacy, Journey, Outfit, VisitRecord } from '@/journey/model'
import { STATIONS } from '@/stations'
import { dayIn, wordsIn } from './dig'
import { nth, type Shape } from './keep'

/** A journey as records: one for each visit and each application, and one for every other part. */
export const journeyShape: Shape<Journey | null> = {
  nothing: null,

  split(journey) {
    if (!journey) return new Map()
    const { person, madeOn, outfit, belongings, research, notes, visits, candidacies } = journey
    return new Map<string, unknown>([
      ['about', { person, madeOn }],
      ['outfit', outfit],
      ['belongings', belongings],
      ['research', research],
      ['notes', notes],
      ...visits.map((visit, i) => [nth('visits', i), visit] as const),
      ...candidacies.map((candidacy, i) => [nth('candidacies', i), candidacy] as const),
    ])
  },

  join(read) {
    const about = read.one('about', About)
    const outfit = read.one('outfit', Outfit)
    const belongings = read.one('belongings', Belongings)
    const research = read.one('research', Journey.shape.research)
    const notes = read.one('notes', Journey.shape.notes)
    const visits = read.all('visits', VisitRecord)
    const candidacies = read.all('candidacies', Candidacy)
    if (![about, outfit, belongings, research, notes, visits[0], candidacies[0]].some(Boolean)) return null
    // Whatever is missing starts afresh; whatever is there stays as it was.
    const fresh = newJourney(about?.madeOn ?? visits[0]?.startedOn ?? candidacies[0]?.startedOn ?? new Date().toISOString())
    return { ...fresh, ...about, outfit: outfit ?? fresh.outfit, belongings: belongings ?? fresh.belongings, research: research ?? fresh.research, notes: notes ?? fresh.notes, visits, candidacies }
  },

  tell(key, raw) {
    const list = key.split('/')[0] ?? ''
    if (list === 'visits') return trBoth(T.visit, { place: placeOf(raw), day: dayIn(raw, ['startedOn'], T.someDay) })
    if (list === 'candidacies') return trBoth(T.candidacy, { job: wordsIn(raw, ['job', 'title'], T.someJob), house: wordsIn(raw, ['house', 'name'], T.someHouse), contact: wordsIn(raw, ['house', 'contact', 'email'], T.theHouse) })
    return PARTS[list] ?? T.other
  },
}

const About = Journey.pick({ person: true, madeOn: true })

const T = {
  visit: {
    en: 'A visit could not be read: {place}, {day}. Your other visits are not touched.',
    fr: 'Une visite est illisible : {place}, {day}. Vos autres visites ne sont pas touchées.',
  },
  candidacy: {
    en: 'Your application to {house} for “{job}” could not be read. If you had sent it, it is still there. For anything about it, write to {contact}.',
    fr: 'Votre candidature chez {house} pour « {job} » est illisible. Si vous l’aviez envoyée, elle y est toujours. Pour toute question, écrivez à {contact}.',
  },
  other: { en: 'Something of your journey could not be read.', fr: 'Une partie de votre voyage est illisible.' },
  someDay: { en: 'the day is gone too', fr: 'le jour est perdu aussi' },
  somePlace: { en: 'a place without a name', fr: 'un lieu sans nom' },
  someJob: { en: 'a job without a title', fr: 'un poste sans titre' },
  someHouse: { en: 'a House', fr: 'une Maison' },
  theHouse: { en: 'the House', fr: 'la Maison' },
} satisfies Record<string, Text>

const PARTS: Readonly<Record<string, Text>> = {
  about: {
    en: 'The first page of your journey could not be read. It held its date and the invented name research knows you by. Both were made anew.',
    fr: 'La première page de votre voyage est illisible. Elle contenait sa date et le nom inventé sous lequel la recherche vous connaît. Les deux ont été refaits.',
  },
  outfit: { en: 'What your traveller was wearing could not be read. You can choose again.', fr: 'La tenue de votre voyageur est illisible. Vous pouvez choisir à nouveau.' },
  belongings: { en: 'Your pouch could not be read: pigments, clothes and things you had found. They lie where they lay before.', fr: 'Votre bourse est illisible : pigments, vêtements et objets trouvés. Ils sont de nouveau là où ils étaient.' },
  research: { en: 'Your answer about research could not be read. It counts as a no until you say yes again.', fr: 'Votre réponse à propos de la recherche est illisible. Elle vaut un non jusqu’à ce que vous redisiez oui.' },
  notes: { en: 'What the scribe had written down could not be read.', fr: 'Les notes du scribe sont illisibles.' },
}

function placeOf(raw: unknown): Text {
  const id = wordsIn(raw, ['station'], T.somePlace)
  return Object.values(STATIONS).find((s) => s.id === id.en)?.name ?? id
}
