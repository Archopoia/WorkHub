import { z } from 'zod'
import { Application, Desk, DeskEntry, House, Member } from '@/hiring/model'
import { trBoth, type Text } from '@/i18n/text'
import { wordsIn } from './dig'
import { nth, type Shape } from './keep'

/** Everything a House keeps in this browser. */
export interface Household {
  house: House | null
  members: Member[]
  desks: Desk[]
}

/** A House as records: one for each application and each line of a desk's log, so that a rating never rewrites a whole desk. */
export const houseShape: Shape<Household> = {
  nothing: { house: null, members: [], desks: [] },

  split({ house, members, desks }) {
    const records = new Map<string, unknown>()
    if (house) records.set('house', house)
    if (members.length > 0) records.set('members', members)
    desks.forEach(({ applications, log, ...desk }, d) => {
      const at = nth('desks', d)
      records.set(`${at}/desk`, desk)
      applications.forEach((application, i) => records.set(nth(`${at}/applications`, i), application))
      log.forEach((entry, i) => records.set(nth(`${at}/log`, i), entry))
    })
    return records
  },

  join(read) {
    return {
      house: read.one('house', House),
      members: read.one('members', z.array(Member)) ?? [],
      desks: read.under('desks').flatMap((at): Desk[] => {
        const desk = read.one(`${at}/desk`, DeskAlone)
        if (desk) return [{ ...desk, applications: read.all(`${at}/applications`, Application), log: read.all(`${at}/log`, DeskEntry) }]
        // Applications cannot be shown without their job. They go with it, each with a sentence of its own.
        read.lose(at)
        return []
      }),
    }
  },

  tell(key, raw) {
    if (key.includes('/applications/')) return trBoth(T.application, { name: wordsIn(raw, ['dossier', 'person', 'name'], T.somebody), contact: wordsIn(raw, ['dossier', 'person', 'contact'], T.noContact) })
    if (key.includes('/log/')) return T.log
    if (key.endsWith('/desk')) return trBoth(T.desk, { job: wordsIn(raw, ['job', 'title'], T.someJob) })
    return key === 'members' ? T.members : T.house
  },
}

const DeskAlone = Desk.omit({ applications: true, log: true })

const T = {
  application: {
    en: 'The application of {name} could not be read. This person still needs an answer from you: {contact}.',
    fr: 'La candidature de {name} est illisible. Cette personne attend toujours votre réponse : {contact}.',
  },
  desk: {
    en: 'The job “{job}” could not be read, and its applications cannot be shown without it. They are all in the file, with the names and contacts of the people.',
    fr: 'Le poste « {job} » est illisible, et ses candidatures ne peuvent pas s’afficher sans lui. Elles sont toutes dans le fichier, avec les noms et les contacts des personnes.',
  },
  log: { en: 'One line of the record of a job could not be read.', fr: 'Une ligne du journal d’un poste est illisible.' },
  members: { en: 'The list of people who may decide could not be read. Please enter them again.', fr: 'La liste des personnes qui peuvent décider est illisible. Veuillez les inscrire à nouveau.' },
  house: { en: 'The page about your House could not be read. Please fill it in again. Your jobs are still here.', fr: 'La page de votre Maison est illisible. Veuillez la remplir à nouveau. Vos postes sont toujours là.' },
  somebody: { en: 'somebody', fr: 'quelqu’un' },
  noContact: { en: 'the contact is gone too', fr: 'le contact est perdu aussi' },
  someJob: { en: 'without a title', fr: 'sans titre' },
} satisfies Record<string, Text>
