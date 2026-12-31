import type { ExampleHouse, ExampleJob } from './shape'

/** Somebody has to find out why the lift has stopped. The example desk belongs to this job. */
export const lift: ExampleJob = {
  id: 'j-example-lift-technician',
  title: { en: 'Lift maintenance technician', fr: 'Technicien ou technicienne de maintenance, remontées mécaniques' },
  contract: 'permanent',
  place: { en: 'Martigny and the valleys above it, Valais', fr: 'Martigny et les vallées au-dessus, Valais' },
  start: { weeks: 6 },
  pay: { from: 5450, to: 6500, currency: 'CHF', per: 'month' },
  work: {
    hours: {
      en: '42 hours a week, paid thirteen times a year. From December to April you start at 6:15 and work every other weekend. One week in five you are on call at night.',
      fr: '42 heures par semaine, treize salaires. De décembre à avril, vous commencez à 6 h 15 et travaillez un week-end sur deux. Une semaine sur cinq, vous êtes de piquet la nuit.',
    },
    place: {
      en: 'On pylons and in engine rooms in winter, in the workshop in Martigny from May to October.',
      fr: 'Sur les pylônes et dans les salles des machines en hiver, à l’atelier de Martigny de mai à octobre.',
    },
    pace: {
      en: 'Long stretches in which nothing happens, then ten minutes in which everybody looks at you.',
      fr: 'De longues heures où il ne se passe rien, puis dix minutes où tout le monde vous regarde.',
    },
    company: {
      en: 'Always two on a lift, as the rules demand. Six technicians share the nine villages.',
      fr: 'Toujours à deux sur une installation, comme le veut le règlement. Six techniciens se partagent les neuf stations.',
    },
    public: {
      en: 'Skiers ask when it will start again. You are allowed to say that you do not know yet.',
      fr: 'Les skieurs demandent quand ça repart. Vous avez le droit de répondre que vous ne le savez pas encore.',
    },
    travel: { en: 'By van, up to 50 minutes from the workshop to the farthest village.', fr: 'En camionnette, jusqu’à 50 minutes de l’atelier à la station la plus éloignée.' },
  },
  ordinaryDay: [
    {
      en: 'At 6:15 you ride up with the snow groomer, walk along the first chairlift and listen to every pulley before anybody is let on.',
      fr: 'À 6 h 15, vous montez avec la dameuse, vous longez le premier télésiège et vous écoutez chaque poulie avant de laisser monter quelqu’un.',
    },
    {
      en: 'From May on you take 164 chairs off the cable, clean them, measure them and write down each number, one chair after the other.',
      fr: 'Dès le mois de mai, vous décrochez 164 sièges du câble, vous les nettoyez, vous les mesurez et vous notez chaque valeur, un siège après l’autre.',
    },
    {
      en: 'What goes wrong most often is a safety switch that stops a lift for no reason anybody can see. It can be ice, wind or a worn contact, and it is rarely the first thing you think of.',
      fr: 'Ce qui va le plus souvent de travers : un contact de sécurité arrête une installation sans raison visible. Cela peut être la glace, le vent ou un contact usé, et c’est rarement ce qu’on pense d’abord.',
    },
  ],
  level: 2,
  minutes: 40,
  needs: [
    { facet: 'cause', main: true, task: { en: 'Finds out why a lift has stopped before starting it again.', fr: 'Trouve pourquoi une installation s’est arrêtée avant de la remettre en marche.' } },
    {
      facet: 'sharing',
      task: {
        en: 'Tells the next shift and the village what was changed on a lift, and what was not.',
        fr: 'Dit à l’équipe suivante et à la station ce qui a été changé sur une installation, et ce qui ne l’a pas été.',
      },
    },
    {
      facet: 'reliability',
      task: {
        en: 'Goes through all 31 points of the morning check, also on the fortieth morning without a fault.',
        fr: 'Fait les 31 points du contrôle du matin, même au quarantième matin sans défaut.',
      },
    },
  ],
  unseen: [
    { en: 'Reading electrical and hydraulic diagrams', fr: 'Lire des schémas électriques et hydrauliques' },
    { en: 'Working at height, in cold and wind', fr: 'Travailler en hauteur, dans le froid et le vent' },
    { en: 'Welding, adjusting and measuring by hand', fr: 'Souder, ajuster et mesurer à la main' },
  ],
  dayOne: [
    {
      en: 'You hold a Swiss federal certificate in mechatronics, electrical or mechanical work, or a recognised foreign one.',
      fr: 'Vous avez un CFC en mécatronique, en électricité ou en mécanique, ou un titre étranger reconnu.',
    },
    { en: 'You have a driving licence for cars.', fr: 'Vous avez le permis de conduire B.' },
    { en: 'When you are on call, you can be at the workshop in Martigny within 40 minutes.', fr: 'Quand vous êtes de piquet, vous pouvez être à l’atelier de Martigny en 40 minutes.' },
  ],
  questions: [
    {
      id: 'stops',
      ask: {
        en: 'A chairlift stops three times in one morning. Each time the screen says ‘safety line open’, and each time it starts again at once. It is 10:40 and forty people are queuing. What do you do, in which order, and whom do you tell?',
        fr: 'Un télésiège s’arrête trois fois dans la matinée. Chaque fois, l’écran affiche « ligne de sécurité ouverte », et chaque fois il repart aussitôt. Il est 10 h 40 et quarante personnes font la queue. Que faites-vous, dans quel ordre, et qui prévenez-vous ?',
      },
      anchors: {
        low: { en: 'Starts the lift again and hopes, or changes several parts at once.', fr: 'Relance et espère, ou change plusieurs pièces à la fois.' },
        middle: {
          en: 'Looks for the cause in a sensible order, but does not say when the lift may run again or who is told.',
          fr: 'Cherche la cause dans un ordre raisonnable, mais ne dit pas quand l’installation peut repartir ni qui est prévenu.',
        },
        high: {
          en: 'Keeps the lift closed until the cause is found, tests one thing at a time, says what each test rules out, and tells the village and the queue what to expect.',
          fr: 'Garde l’installation fermée tant que la cause n’est pas trouvée, teste une chose à la fois, dit ce que chaque essai écarte, et prévient la station et la file d’attente.',
        },
      },
    },
    {
      id: 'too-long',
      ask: {
        en: 'Tell us about a fault you looked for far too long. Where was it in the end, and what have you done differently since?',
        fr: 'Racontez-nous une panne que vous avez cherchée beaucoup trop longtemps. Où était-elle, finalement, et que faites-vous autrement depuis ?',
      },
      anchors: {
        low: { en: 'The fault was other people’s, or nothing has changed since.', fr: 'La panne venait des autres, ou rien n’a changé depuis.' },
        middle: { en: 'Describes the search clearly and draws a general lesson.', fr: 'Décrit bien la recherche et en tire une leçon générale.' },
        high: {
          en: 'Shows where the search took a wrong turn, and names one habit that came out of it.',
          fr: 'Montre à quel moment la recherche est partie du mauvais côté, et cite une habitude qui en est restée.',
        },
      },
    },
  ],
  interviews: 3,
  decider: { name: 'Solange Loquet', role: { en: 'head of the technical team', fr: 'responsable de l’équipe technique' } },
}

/** Câbles et Crêtes, Martigny. */
export const cables: ExampleHouse = {
  id: 'h-example-cables',
  name: 'Câbles et Crêtes',
  front: 'forge',
  color: 'crimson',
  place: 'Martigny (CH)',
  about: { en: 'Keeps the lifts of nine small ski villages running, with 38 people.', fr: 'Entretient les remontées mécaniques de neuf petites stations, à 38 personnes.' },
  contact: { name: 'Solange Loquet', email: 'solange.loquet@cables-et-cretes.example' },
  jobs: [lift],
}
