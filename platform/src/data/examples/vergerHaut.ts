import type { ExampleHouse } from './shape'

/** Fondation du Verger-Haut, Bulle: helping, and leaving to people what they can still do. */
export const vergerHaut: ExampleHouse = {
  id: 'h-example-verger-haut',
  name: 'Fondation du Verger-Haut',
  front: 'infirmary',
  color: 'jade',
  place: 'Bulle (CH)',
  about: {
    en: 'A nursing home with 72 residents, an orchard, and a care team for the villages around it, with 110 people.',
    fr: 'Une maison de soins de 72 résidents, un verger et une équipe à domicile pour les villages autour, à 110 personnes.',
  },
  contact: { name: 'Hélène Édredon', email: 'helene.edredon@verger-haut.example' },
  jobs: [
    {
      id: 'j-example-care-apprentice',
      title: { en: 'Apprenticeship, health care assistant (ASSC)', fr: 'Apprentissage d’assistant ou assistante en soins et santé communautaire (ASSC)' },
      contract: 'apprenticeship',
      place: { en: 'Bulle, canton of Fribourg', fr: 'Bulle, canton de Fribourg' },
      start: { on: '08-01' },
      pay: { from: 740, to: 1350, currency: 'CHF', per: 'month' },
      work: {
        hours: {
          en: '42 hours a week for three years, two days of school among them, one in the last year. You earn 740 francs a month in the first year, 990 in the second and 1,350 in the third.',
          fr: '42 heures par semaine pendant trois ans, dont deux jours d’école, un seul la dernière année. Vous gagnez 740 francs par mois la première année, 990 la deuxième et 1350 la troisième.',
        },
        place: { en: 'On the second floor, with 24 residents whose names you know after a week.', fr: 'Au deuxième étage, avec 24 résidents dont vous connaissez les noms après une semaine.' },
        pace: { en: 'Full mornings and full evenings. In the afternoon there is time to sit down beside somebody.', fr: 'Des matinées et des soirées bien remplies. L’après-midi, il y a le temps de s’asseoir à côté de quelqu’un.' },
        company: { en: 'A trainer works with you on every shift. Nobody leaves you alone with something you have not done three times.', fr: 'Une formatrice travaille avec vous à chaque service. Personne ne vous laisse seul ou seule devant un geste que vous n’avez pas fait trois fois.' },
        public: { en: 'The residents, and their families on Sundays. Some will ask you the same question ten times.', fr: 'Les résidents, et leurs familles le dimanche. Certains vous poseront dix fois la même question.' },
        travel: { en: 'None at work. The school is half an hour away by train, and we pay the ticket.', fr: 'Aucun au travail. L’école est à une demi-heure de train, et nous payons le billet.' },
      },
      ordinaryDay: [
        { en: 'At 7:00 you hear how the night was. Then you help three people get up, wash and dress, at their speed.', fr: 'À 7 h, on vous raconte la nuit. Puis vous aidez trois personnes à se lever, à se laver et à s’habiller, à leur rythme.' },
        { en: 'Every day you fold towels, fill cupboards and write down how much everybody has drunk.', fr: 'Chaque jour, vous pliez des serviettes, vous remplissez des armoires et vous notez combien chacun a bu.' },
        { en: 'What goes wrong most often is that two bells ring at the same time, and you can only be in one room.', fr: 'Ce qui va le plus souvent de travers : deux sonnettes appellent en même temps, et vous ne pouvez être que dans une chambre.' },
      ],
      level: 1,
      needs: [
        { facet: 'support', main: true, task: { en: 'Helps somebody dress, and leaves to them the buttons they can still do.', fr: 'Aide quelqu’un à s’habiller, et lui laisse les boutons qu’il sait encore fermer.' } },
        { facet: 'empathy', task: { en: 'Notices that a resident who says nothing has been in pain since breakfast.', fr: 'Remarque qu’une résidente qui ne dit rien a mal depuis le petit déjeuner.' } },
        { facet: 'sharing', task: { en: 'Tells the next shift in two sentences what was different today.', fr: 'Dit en deux phrases à l’équipe suivante ce qui était différent aujourd’hui.' } },
      ],
      unseen: [
        { en: 'Helping somebody wash and go to the toilet', fr: 'Aider quelqu’un à se laver et à aller aux toilettes' },
        { en: 'Early shifts, late shifts and one weekend a month', fr: 'Travailler tôt, travailler tard, et un week-end par mois' },
        { en: 'Going back to school for the theory of care', fr: 'Retourner à l’école pour la théorie des soins' },
      ],
      dayOne: [
        { en: 'You will have finished compulsory school by the summer.', fr: 'Vous aurez terminé l’école obligatoire cet été.' },
        { en: 'You understand and write French well enough to follow the lessons.', fr: 'Vous comprenez et écrivez le français assez bien pour suivre les cours.' },
      ],
      questions: [
        {
          id: 'breakfast',
          ask: {
            en: 'A resident refuses her breakfast for the second morning running. She says that she is fine. It is your third week. What do you do, and what do you leave to others?',
            fr: 'Une résidente refuse son petit déjeuner pour la deuxième matinée de suite. Elle dit que tout va bien. C’est votre troisième semaine. Que faites-vous, et que laissez-vous à d’autres ?',
          },
          anchors: {
            low: { en: 'Takes the tray away, or keeps asking until she eats.', fr: 'Remporte le plateau, ou insiste jusqu’à ce qu’elle mange.' },
            middle: { en: 'Tells a colleague, without saying what she did or said.', fr: 'En parle à une collègue, sans dire ce que la résidente a fait ou dit.' },
            high: {
              en: 'Sits down with her for a moment, looks for what is different from other days, tells the nurse the same morning, and leaves to the nurse what a nurse has to decide.',
              fr: 'S’assied un moment avec elle, cherche ce qui est différent des autres jours, le dit à l’infirmière le matin même, et lui laisse ce qu’il revient à une infirmière de décider.',
            },
          },
        },
        {
          id: 'hard-at-first',
          ask: {
            en: 'Tell us about something that was hard for you at first and that you can do today. It can be from school, from home or from a club. How did you learn it?',
            fr: 'Racontez-nous quelque chose qui était difficile pour vous au début et que vous savez faire aujourd’hui. Cela peut venir de l’école, de la maison ou d’un club. Comment l’avez-vous appris ?',
          },
          anchors: {
            low: { en: 'Says that it came by itself, or does not describe how.', fr: 'Dit que c’est venu tout seul, ou ne décrit pas comment.' },
            middle: { en: 'Describes a lot of practice, without saying what helped.', fr: 'Décrit beaucoup d’exercice, sans dire ce qui a aidé.' },
            high: { en: 'Names the step that was hard, whom they asked or what they changed, and how they noticed that it worked.', fr: 'Cite l’étape difficile, dit à qui la personne a demandé ou ce qu’elle a changé, et comment elle a vu que cela marchait.' },
          },
        },
      ],
      interviews: 6,
      decider: { name: 'Hélène Édredon', role: { en: 'head of training', fr: 'responsable de la formation' } },
    },
    {
      id: 'j-example-relief-nurse',
      title: { en: 'Nurse in the relief team', fr: 'Infirmier ou infirmière, équipe de remplacement' },
      contract: 'permanent',
      place: { en: 'Bulle and four villages around it', fr: 'Bulle et quatre villages des environs' },
      start: { weeks: 10 },
      pay: { from: 6200, to: 7500, currency: 'CHF', per: 'month' },
      work: {
        hours: {
          en: '80 or 100 per cent; the pay shown is for 100. You know your shifts four weeks ahead. About one in five changes the day before, and is then paid a quarter more.',
          fr: '80 ou 100 % ; le salaire indiqué est pour 100 %. Vous connaissez votre horaire quatre semaines à l’avance. Environ un service sur cinq change la veille, et il est alors payé un quart de plus.',
        },
        place: { en: 'On three floors, on the round through the villages, and in July in a chalet with fourteen residents.', fr: 'Sur trois étages, en tournée dans les villages, et en juillet dans un chalet avec quatorze résidents.' },
        pace: { en: 'No two days are alike. On many of them the plan is over before ten o’clock.', fr: 'Aucun jour ne ressemble au précédent. Souvent, le programme ne tient plus à dix heures.' },
        company: { en: 'You join teams that are one person short. They are glad to see you and have no time to show you around.', fr: 'Vous rejoignez des équipes où il manque quelqu’un. Elles sont contentes de vous voir et n’ont pas le temps de vous faire visiter.' },
        public: { en: 'Residents, families, and doctors on the telephone.', fr: 'Des résidents, des familles, et des médecins au téléphone.' },
        travel: { en: 'About six days a month by car, to villages within twenty minutes. The car is ours.', fr: 'Environ six jours par mois en voiture, dans des villages à moins de vingt minutes. La voiture est à nous.' },
      },
      ordinaryDay: [
        {
          en: 'At 6:45 you learn which floor you are on. You read 24 notes in fifteen minutes and ask the night nurse what is not written in them.',
          fr: 'À 6 h 45, vous apprenez à quel étage vous êtes. Vous lisez 24 notes en quinze minutes et vous demandez à l’infirmière de nuit ce qui n’y est pas écrit.',
        },
        { en: 'At every change of shift two people count the controlled medicines, box by box, every time.', fr: 'À chaque changement d’équipe, on compte à deux les médicaments sous contrôle, boîte par boîte, chaque fois.' },
        {
          en: 'What goes wrong most often is small: the cupboard is arranged differently from the one downstairs, and a doctor is waiting on the telephone.',
          fr: 'Ce qui va le plus souvent de travers est peu de chose : l’armoire n’est pas rangée comme celle du dessous, et un médecin attend au téléphone.',
        },
      ],
      level: 2,
      minutes: 50,
      needs: [
        {
          facet: 'flexibility',
          main: true,
          task: { en: 'Works on a floor seen for the first time this morning, with a plan that changes before ten.', fr: 'Travaille à un étage découvert le matin même, avec un programme qui change avant dix heures.' },
          reason: { en: 'The relief team goes where somebody is missing. That is its whole purpose.', fr: 'L’équipe de remplacement va là où il manque quelqu’un. C’est sa raison d’être.' },
        },
        {
          facet: 'pressure',
          task: { en: 'Keeps the right order when two residents need help at the same moment.', fr: 'Garde le bon ordre quand deux résidents ont besoin d’aide au même moment.' },
          reason: {
            en: 'At night one nurse is responsible for 72 residents, and about twice a month two emergencies come together.',
            fr: 'La nuit, une seule infirmière est responsable de 72 résidents, et environ deux fois par mois deux urgences tombent en même temps.',
          },
        },
        { facet: 'sharing', task: { en: 'Hands over so that a team met only this morning knows what to look out for.', fr: 'Transmet de façon qu’une équipe rencontrée le matin même sache à quoi faire attention.' } },
      ],
      unseen: [
        { en: 'Nursing care and medicines', fr: 'Les soins infirmiers et les médicaments' },
        { en: 'Talking with a family after bad news', fr: 'Parler avec une famille après une mauvaise nouvelle' },
        { en: 'Driving small roads in winter', fr: 'Conduire sur de petites routes en hiver' },
      ],
      dayOne: [
        { en: 'You hold a nursing diploma that is recognised in Switzerland.', fr: 'Vous avez un diplôme d’infirmier ou d’infirmière reconnu en Suisse.' },
        { en: 'You have a driving licence for cars.', fr: 'Vous avez le permis de conduire B.' },
        { en: 'You can work four nights a month.', fr: 'Vous pouvez travailler quatre nuits par mois.' },
      ],
      questions: [
        {
          id: 'first-floor',
          ask: {
            en: 'It is 6:50. You have never been on this floor. There are 24 residents, the handover takes fifteen minutes, and the care assistant beside you started on Monday. What do you find out first, what can wait, and what do you ask the assistant to do?',
            fr: 'Il est 6 h 50. Vous ne connaissez pas cet étage. Il y a 24 résidents, la transmission dure quinze minutes, et l’aide-soignante à côté de vous a commencé lundi. Que cherchez-vous à savoir d’abord, qu’est-ce qui peut attendre, et que demandez-vous à votre collègue ?',
          },
          anchors: {
            low: { en: 'Begins at the first door and sees what comes.', fr: 'Commence par la première porte et voit ce qui vient.' },
            middle: { en: 'Has an order, but the assistant only hears what to do, and nobody hears when to call for help.', fr: 'A un ordre, mais la collègue apprend seulement ce qu’elle doit faire, et personne ne sait quand appeler à l’aide.' },
            high: {
              en: 'Asks first who may get worse today and what cannot be late, gives the assistant what a newcomer can do safely, says when to fetch help, and names what will be left for the afternoon.',
              fr: 'Demande d’abord qui risque d’aller moins bien aujourd’hui et ce qui ne peut pas être en retard, confie à la collègue ce qu’une débutante peut faire sans danger, dit quand venir chercher de l’aide, et cite ce qui attendra l’après-midi.',
            },
          },
        },
      ],
      interviews: 4,
      decider: { name: 'Salomé Pendule', role: { en: 'head of care', fr: 'responsable des soins' } },
    },
  ],
}
