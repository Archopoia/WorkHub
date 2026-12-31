import { createRng } from '@/core/rng'
import type { House, Job } from '@/hiring/model'
import type { Candidacy, VisitRecord } from '@/journey/model'
import { averagePerson, present } from '@/science/people'
import { station } from '@/stations'
import type { Deal } from '@/stations/contract'

/** An invented dairy, one of its jobs, and somebody who applies. For everything that is sealed, sent and read. */

export const dairy: House = {
  id: 'h-4t9xk2m7qa3b',
  name: 'Laiterie du Vallon',
  front: 'depot',
  color: 'jade',
  place: 'Bulle, Suisse',
  about: 'Nous collectons le lait de 38 fermes et en faisons du fromage et des yaourts.',
  contact: { name: 'Maude Corminboeuf', email: 'maude.corminboeuf@laiterie-du-vallon.example' },
  privacy: { name: 'Yvan Pasquier', email: 'donnees@laiterie-du-vallon.example', address: 'Route de la Gruyère 14, 1630 Bulle' },
  key: 'BHk3vJ0aJ2oQ1rZt5c8L6nV2xY9wP4sD7fG1hK3jM5bN8qR0tU2vW4xZ6yA8cE1gI3kL5mO7pS9uX1zB3dF5hJ',
  example: false,
}

/** A job written with the care we ask for, in one language, with everything filled in. */
export const milkRound: Job = {
  id: 'j-9c3hw5v8n1ke',
  edition: 1,
  house: dairy.id,
  title: 'Responsable de la tournée du lait',
  contract: 'permanent',
  place: 'Bulle et les fermes autour',
  start: '2027-04-01',
  pay: { from: 5600, to: 6300, currency: 'CHF', per: 'month' },
  work: {
    hours: 'De 5 h à 13 h 30, un samedi sur trois',
    place: 'Au dépôt et sur la route',
    pace: 'Par vagues, surtout le matin',
    company: 'Plutôt en équipe de quatre',
    public: 'Contact quotidien avec les fermes',
    travel: 'Environ 80 km par jour',
  },
  ordinaryDay: [
    'À 5 h, vous préparez l’ordre des tournées pour trois camions selon l’état des routes et les fermes à collecter.',
    'Le moins drôle : recopier les volumes et les températures de chaque citerne dans le registre.',
    'Ce qui se passe mal le plus souvent : une pompe tombe en panne ou une ferme livre plus tard que prévu, et il faut tout réorganiser au téléphone.',
  ],
  level: 2,
  needs: [
    { facet: 'cause', task: 'Trouver pourquoi une citerne ne refroidit plus avant que le lait ne soit perdu.', main: true, reason: null },
    { facet: 'sequencing', task: 'Décider chaque matin dans quel ordre trois camions passent dans 38 fermes.', main: true, reason: null },
    { facet: 'briefing', task: 'Expliquer aux chauffeurs ce qui change aujourd’hui et vérifier qu’ils l’ont compris.', main: false, reason: null },
    { facet: 'precision', task: 'Noter volumes et températures sans erreur, parce que le contrôle s’appuie dessus.', main: false, reason: null },
  ],
  unseen: ['Conduire un camion de 18 tonnes', 'Parler un peu le suisse allemand', 'Connaître les règles d’hygiène du lait'],
  dayOne: ['Permis C valable', 'Pouvoir commencer à 5 h'],
  questions: [
    {
      id: 'q1',
      ask: 'Un camion tombe en panne à 6 h et deux fermes attendent. Que faites-vous pendant la première demi-heure ?',
      anchors: { low: 'Appelle seulement le garage et attend.', middle: 'Trouve une solution pour une ferme, oublie de prévenir l’autre.', high: 'Prévient les deux fermes, réorganise les deux autres camions, dit ce qui reste ouvert.' },
    },
    {
      id: 'q2',
      ask: 'Racontez une fois où une consigne que vous aviez donnée a été mal comprise. Qu’avez-vous changé ensuite ?',
      anchors: { low: 'Dit que l’autre n’a pas écouté.', middle: 'A répété la consigne.', high: 'A changé sa façon de donner la consigne et vérifié qu’elle était comprise.' },
    },
  ],
  pledge: { closesOn: '2027-02-14', readingOn: '2027-02-15', answersBy: '2027-03-05', interviews: 6, decider: { name: 'Maude Corminboeuf', role: 'Cheffe d’exploitation' } },
  quest: {
    story: 'first-water',
    stops: [
      { station: 'cistern', band: 2, about: ['cause'] },
      { station: 'caravan', band: 2, about: ['sequencing'] },
      { station: 'herald', band: 2, about: ['briefing', 'precision'] },
    ],
    nightAfter: 0,
    minutes: 32,
  },
  publishedOn: '2027-01-18T09:12:44.000Z',
  closedOn: null,
}

/** The same job for tests that really play it: one finished place, asked about two skills. */
export const pumpRoom: Job = {
  ...milkRound,
  id: 'j-7n2r8xq4tz0d',
  needs: [
    { facet: 'cause', task: 'Trouver pourquoi une citerne ne refroidit plus.', main: true, reason: null },
    { facet: 'systems', task: 'Régler les pompes pour que toutes les cuves restent au bon niveau.', main: false, reason: null },
  ],
  quest: { story: 'first-water', stops: [{ station: 'cistern', band: 2, about: ['cause', 'systems'] }], nightAfter: 0, minutes: 14 },
}

/** Everything about a visit that stays with the person who played, with values that can be recognised anywhere. */
export const PRIVATE = {
  startedOn: '2027-01-29T03:33:33.000Z',
  seconds: 987.25,
  route: 'plain',
  conditions: { frameTime: 0.0421, device: 'touch', lang: 'fr', away: 61.5, grasp: 'known' },
  familiar: 0.731,
  dose: 0.913,
} as const

/** A visit to the cistern by somebody of ordinary skill, played by the rules of the place. */
export function cisternVisit(id: string, deal: Partial<Deal> = {}, more: Partial<VisitRecord> = {}): VisitRecord {
  const { rules, policy, edition } = station('cistern')
  const whole: Deal = { seed: 20270129, band: 2, family: 0, free: false, ...deal }
  const form = rules.deal(whole)
  const rng = createRng(id)
  const record = policy(form, present(averagePerson(), 'cistern', 0, rng.fork('day')), rng.fork('hands'))
  return { id, station: 'cistern', edition, deal: whole, ...PRIVATE, purpose: 'apply', application: 'a-milkround001', actions: record.map(({ t, a }) => [t, a]), reading: rules.read(form, record), counted: true, ...more }
}

/** An application that is ready to be sent, answered by these visits in this order. */
export function applying(job: Job, visits: ReadonlyArray<VisitRecord | null>, more: Partial<Candidacy> = {}): Candidacy {
  return {
    id: 'a-milkround001',
    house: dairy,
    job,
    road: { job: job.id, edition: job.edition, application: 'a-milkround001', story: job.quest.story, legs: visits.flatMap((v) => (v ? [{ station: v.station, deal: v.deal }] : [])), nightAfter: 0, seal: 'the-seal-of-the-road' },
    plot: null,
    notice: { edition: 3, on: '2027-01-28T18:05:00.000Z', lang: 'fr' },
    startedOn: '2027-01-28T18:06:07.000Z',
    state: 'ready',
    visits: visits.map((v) => v?.id ?? null),
    reused: [0],
    keepsakes: [{ station: 'cistern', value: 4 }],
    choice: 'lit-the-lantern',
    why: 'J’ai grandi dans une ferme et je connais ces routes.',
    answers: [
      { question: 'q2', text: 'J’ai dessiné la consigne au lieu de la répéter.' },
      { question: 'q1', text: 'J’appelle les deux fermes, puis le garage.' },
    ],
    dayOne: [{ answer: 'yes', words: '' }],
    person: { name: 'Awa Diallo', contact: 'awa.diallo@example.org' },
    keys: null,
    remarks: { cause: '  Mon écran s’est éteint une fois. ' },
    sentOn: null,
    replies: [],
    ...more,
  }
}
