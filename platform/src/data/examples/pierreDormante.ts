import type { ExampleHouse } from './shape'

/** Atelier de la Pierre Dormante, Strasbourg: the corner breaks off on the last day. */
export const pierreDormante: ExampleHouse = {
  id: 'h-example-pierre-dormante',
  name: 'Atelier de la Pierre Dormante',
  front: 'yard',
  color: 'rose',
  place: 'Strasbourg (FR)',
  about: {
    en: 'Repairs churches, bridges and old houses between the Vosges and the Rhine, with 44 people.',
    fr: 'Répare des églises, des ponts et de vieilles maisons entre les Vosges et le Rhin, à 44 personnes.',
  },
  contact: { name: 'Basile Truelle', email: 'basile.truelle@pierre-dormante.example' },
  jobs: [
    {
      id: 'j-example-stonemason',
      title: { en: 'Apprenticeship, stonemason (CAP)', fr: 'Apprentissage en taille de pierre (CAP)' },
      contract: 'apprenticeship',
      place: { en: 'Strasbourg, and building sites within an hour of it', fr: 'Strasbourg, et des chantiers à moins d’une heure' },
      start: { on: '09-01' },
      pay: { from: 759, to: 1897, currency: 'EUR', per: 'month' },
      work: {
        hours: {
          en: '35 hours a week for two years, school included. The law sets your pay by age and year: 759 euros at 17 in the first year, 1,138 at 19 in the second, the full minimum wage from 26 on.',
          fr: '35 heures par semaine pendant deux ans, cours compris. La loi fixe votre salaire selon l’âge et l’année : 759 euros à 17 ans la première année, 1138 à 19 ans la deuxième, le SMIC entier dès 26 ans.',
        },
        place: { en: 'Half of the year in the workshop. The other half on a scaffold, at the height of the storks.', fr: 'La moitié de l’année à l’atelier. L’autre moitié sur un échafaudage, à la hauteur des cigognes.' },
        pace: { en: 'A rosette takes nine days. Nobody asks after five why it is not finished.', fr: 'Une rosace demande neuf jours. Personne ne demande au bout de cinq pourquoi elle n’est pas finie.' },
        company: { en: 'One experienced stonemason for every two apprentices. You will be asked to sweep, and so is everybody else.', fr: 'Une personne du métier pour deux apprentis. On vous demandera de balayer, comme à tout le monde.' },
        public: { en: 'People in the street who ask upwards whether it is real stone.', fr: 'Des passants qui demandent d’en bas si c’est de la vraie pierre.' },
        travel: { en: 'The van leaves at 6:45 and is back by 17:00. One week in three you are at the training centre.', fr: 'La camionnette part à 6 h 45 et revient avant 17 h. Une semaine sur trois, vous êtes au centre de formation.' },
      },
      ordinaryDay: [
        {
          en: 'At 7:00 you sharpen your chisels and look at your stone while the light is still low, because that is when you see where it is not flat.',
          fr: 'À 7 h, vous affûtez vos ciseaux et vous regardez votre pierre tant que la lumière est rasante, parce que c’est là qu’on voit où elle n’est pas plane.',
        },
        { en: 'For the first four months you cut flat surfaces. When one is flat, you get the next.', fr: 'Pendant les quatre premiers mois, vous taillez des surfaces planes. Quand l’une est plane, vous recevez la suivante.' },
        {
          en: 'What goes wrong most often is a corner that breaks off on the last day. A smaller stone is made of it, and you begin again with a new block.',
          fr: 'Ce qui va le plus souvent de travers : un angle casse le dernier jour. On en fait une pierre plus petite, et vous recommencez avec un nouveau bloc.',
        },
      ],
      level: 1,
      needs: [
        { facet: 'persistence', main: true, task: { en: 'Begins a stone again after a corner has broken off on the last day.', fr: 'Recommence une pierre après qu’un angle a cassé le dernier jour.' } },
        { facet: 'challenge', task: { en: 'Asks for a harder stone as soon as the easy one is right.', fr: 'Demande une pierre plus difficile dès que la facile est juste.' } },
        { facet: 'precision', task: { en: 'Cuts to half a millimetre, and measures before the master does.', fr: 'Taille au demi-millimètre, et mesure avant que le maître ne le fasse.' } },
      ],
      unseen: [
        { en: 'Working with hammer and chisel', fr: 'Travailler au marteau et au ciseau' },
        { en: 'Dust, noise and all weathers, with the right protection', fr: 'La poussière, le bruit et tous les temps, avec la bonne protection' },
        { en: 'Seeing a finished stone in a drawing', fr: 'Voir une pierre finie dans un dessin' },
      ],
      dayOne: [
        { en: 'You will be at least 16 on the first day, or have finished lower secondary school.', fr: 'Le premier jour, vous aurez au moins 16 ans, ou vous aurez terminé la classe de troisième.' },
        { en: 'You can be at the workshop at 6:45.', fr: 'Vous pouvez être à l’atelier à 6 h 45.' },
        { en: 'One week in three you can stay at the training centre. The room is paid for.', fr: 'Une semaine sur trois, vous pouvez loger au centre de formation. La chambre est payée.' },
      ],
      questions: [
        {
          id: 'again',
          ask: {
            en: 'Tell us about something you had to begin again more than once. It can be from school, from home or from sport. What did you change the next time?',
            fr: 'Racontez-nous quelque chose que vous avez dû recommencer plus d’une fois. Cela peut venir de l’école, de la maison ou du sport. Qu’avez-vous changé la fois suivante ?',
          },
          anchors: {
            low: { en: 'Did the same again and hoped for more luck, or stopped there.', fr: 'A refait la même chose en espérant plus de chance, ou s’est arrêté là.' },
            middle: { en: 'Took more time and more care, without knowing where it had gone wrong.', fr: 'A pris plus de temps et de soin, sans savoir où cela n’avait pas marché.' },
            high: { en: 'Found the step at which it went wrong, changed that step, and says how they noticed.', fr: 'A trouvé l’étape où cela n’allait pas, a changé cette étape, et dit comment cela s’est vu.' },
          },
        },
      ],
      interviews: 6,
      decider: { name: 'Basile Truelle', role: { en: 'master of the workshop', fr: 'maître d’atelier' } },
    },
  ],
}
