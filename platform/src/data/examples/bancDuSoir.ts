import type { ExampleHouse } from './shape'

/** Le Banc du Soir, Saint-Étienne: explaining the same thing a fourth time, differently. */
export const bancDuSoir: ExampleHouse = {
  id: 'h-example-banc-du-soir',
  name: 'Le Banc du Soir',
  front: 'school',
  color: 'lavender',
  place: 'Saint-Étienne (FR)',
  about: {
    en: 'Day and evening courses for 340 adults who want to read, write and count better, with 12 people and 40 volunteers.',
    fr: 'Des cours en journée et en soirée pour 340 adultes qui veulent mieux lire, écrire et compter, avec 12 personnes et 40 bénévoles.',
  },
  contact: { name: 'Marguerite Buvard', email: 'marguerite.buvard@banc-du-soir.example' },
  jobs: [
    {
      id: 'j-example-adult-trainer',
      title: { en: 'Trainer for adults, reading and writing', fr: 'Formateur ou formatrice pour adultes, lecture et écriture' },
      contract: 'permanent',
      place: { en: 'Saint-Étienne', fr: 'Saint-Étienne' },
      start: { weeks: 6 },
      pay: { from: 1760, to: 1920, currency: 'EUR', per: 'month' },
      work: {
        hours: {
          en: '28 hours a week, 19 of them with groups. Two evenings until 20:30. We close for three weeks in August.',
          fr: '28 heures par semaine, dont 19 avec des groupes. Deux soirs jusqu’à 20 h 30. Nous fermons trois semaines en août.',
        },
        place: { en: 'Four rooms above a library, with tables for adults.', fr: 'Quatre salles au-dessus d’une bibliothèque, avec des tables à la taille des adultes.' },
        pace: { en: 'Slow for weeks. Then somebody reads a letter from the bank aloud, alone.', fr: 'Lent pendant des semaines. Puis quelqu’un lit à voix haute une lettre de la banque, sans aide.' },
        company: { en: 'Three trainers who share their folders, and ten volunteers who sit beside the learners.', fr: 'Trois formatrices qui partagent leurs classeurs, et dix bénévoles assis à côté des apprenants.' },
        public: {
          en: 'Groups of eight: a baker, a grandmother, a man who drove lorries for thirty years and never told anybody.',
          fr: 'Des groupes de huit : un boulanger, une grand-mère, un homme qui a conduit des camions pendant trente ans et ne l’a jamais dit à personne.',
        },
        travel: { en: 'One day a week you teach in a factory in the valley, 25 minutes away by train.', fr: 'Un jour par semaine, vous donnez cours dans une usine de la vallée, à 25 minutes de train.' },
      },
      ordinaryDay: [
        { en: 'At 8:45 you put the tables in a square, make coffee and see who comes. Of eight, six come.', fr: 'À 8 h 45, vous mettez les tables en carré, vous faites du café et vous voyez qui vient. Sur huit, six viennent.' },
        {
          en: 'Every half day needs a signature from everybody, and two hours a week go to the forms of those who pay for the courses.',
          fr: 'Chaque demi-journée demande une signature de chacun, et deux heures par semaine partent dans les formulaires de ceux qui financent les cours.',
        },
        { en: 'What goes wrong most often is an explanation you have given three times. The fourth has to be a different one.', fr: 'Ce qui va le plus souvent de travers : une explication donnée trois fois ne passe pas. La quatrième doit être différente.' },
      ],
      level: 2,
      needs: [
        { facet: 'briefing', main: true, task: { en: 'Explains one rule in such a way that a baker and a grandmother can both use it tomorrow.', fr: 'Explique une règle de façon qu’un boulanger et une grand-mère puissent s’en servir demain.' } },
        { facet: 'empathy', task: { en: 'Notices who has stopped following before that person stops coming.', fr: 'Remarque qui ne suit plus avant que cette personne ne vienne plus.' } },
        {
          facet: 'flexibility',
          task: { en: 'Puts the lesson aside when somebody brings a letter that has to be answered today.', fr: 'Laisse la leçon de côté quand quelqu’un apporte une lettre à laquelle il faut répondre aujourd’hui.' },
          reason: { en: 'What the learners need that day decides about every second lesson.', fr: 'Ce dont les apprenants ont besoin ce jour-là décide d’environ une leçon sur deux.' },
        },
      ],
      unseen: [
        { en: 'Teaching adults to read and write', fr: 'Apprendre à lire et à écrire à des adultes' },
        { en: 'Knowing French grammar well enough to do without its words', fr: 'Connaître la grammaire assez bien pour se passer de son vocabulaire' },
        { en: 'Keeping the files that public funding asks for', fr: 'Tenir les dossiers que demandent les financements publics' },
      ],
      dayOne: [
        { en: 'You hold a title as a trainer for adults, or have taught adults for two years.', fr: 'Vous avez un titre de formateur ou formatrice pour adultes, ou deux ans d’expérience auprès d’adultes.' },
        { en: 'You are free on two evenings a week until 20:30.', fr: 'Vous êtes libre deux soirs par semaine jusqu’à 20 h 30.' },
      ],
      questions: [
        {
          id: 'parcel',
          ask: {
            en: 'Explain to somebody who finds reading hard how to send a parcel back. Write it as you would put it into their hand. Eight sentences at most.',
            fr: 'Expliquez à quelqu’un qui lit difficilement comment renvoyer un colis. Écrivez-le comme vous le lui donneriez en main propre. Huit phrases au plus.',
          },
          anchors: {
            low: { en: 'Correct, with long sentences and the words of the form.', fr: 'Juste, avec de longues phrases et les mots du formulaire.' },
            middle: { en: 'Short sentences, but a step is missing or two come at once.', fr: 'Des phrases courtes, mais une étape manque ou deux arrivent ensemble.' },
            high: { en: 'One step in each sentence, everyday words, in the order in which the hands do it, and a way to see that it worked.', fr: 'Une étape par phrase, des mots de tous les jours, dans l’ordre où les mains le font, et un moyen de voir que c’est réussi.' },
          },
        },
        {
          id: 'stayed-away',
          ask: {
            en: 'Tell us about somebody you taught or helped who wanted to give up. What did you notice, and what did you do?',
            fr: 'Parlez-nous d’une personne que vous avez formée ou aidée et qui voulait abandonner. Qu’avez-vous remarqué, et qu’avez-vous fait ?',
          },
          anchors: {
            low: { en: 'Says that the person lacked the will, or that nothing could be done.', fr: 'Dit que la personne n’avait pas la volonté, ou qu’on n’y pouvait rien.' },
            middle: { en: 'Encouraged the person, without finding out what stood in the way.', fr: 'A encouragé la personne, sans chercher ce qui la gênait.' },
            high: { en: 'Describes what was visible first, what they asked, and one thing they changed in the lesson because of the answer.', fr: 'Décrit ce qu’on voyait d’abord, ce qui a été demandé, et une chose changée dans le cours à cause de la réponse.' },
          },
        },
      ],
      interviews: 5,
      decider: { name: 'Marguerite Buvard', role: { en: 'head of courses', fr: 'responsable des cours' } },
    },
  ],
}
