import type { ExampleHouse } from './shape'

/** La Malle Percée, La Chaux-de-Fonds: a stuffed heron has to fall over every evening, on the same word. */
export const mallePercee: ExampleHouse = {
  id: 'h-example-malle-percee',
  name: 'Compagnie La Malle Percée',
  front: 'loom',
  color: 'plum',
  place: 'La Chaux-de-Fonds (CH)',
  about: {
    en: 'A travelling theatre that builds everything itself and plays 90 evenings a year in halls, barns and school yards, with 17 people.',
    fr: 'Un théâtre itinérant qui construit tout lui-même et joue 90 soirs par an dans des salles, des granges et des cours d’école, à 17 personnes.',
  },
  contact: { name: 'Ines Ficelle', email: 'ines.ficelle@malle-percee.example' },
  jobs: [
    {
      id: 'j-example-prop-maker',
      title: { en: 'Prop maker', fr: 'Accessoiriste' },
      contract: 'fixed',
      place: { en: 'La Chaux-de-Fonds, and on tour', fr: 'La Chaux-de-Fonds, et en tournée' },
      start: { weeks: 7 },
      pay: { from: 4900, to: 5500, currency: 'CHF', per: 'month' },
      work: {
        hours: {
          en: '41 hours a week on average, for one season of ten months. When you work in the evening, the next morning is free.',
          fr: '41 heures par semaine en moyenne, pour une saison de dix mois. Quand vous travaillez le soir, la matinée suivante est libre.',
        },
        place: { en: 'A former watch factory with windows to the north, and the back of a lorry.', fr: 'Une ancienne fabrique de montres avec des fenêtres au nord, et l’arrière d’un camion.' },
        pace: { en: 'Six weeks of building, then a first night. That date does not move.', fr: 'Six semaines de construction, puis une première. Cette date ne bouge pas.' },
        company: { en: 'You are alone at your bench. A set builder, a costume maker and a director come by, and each of them wants something.', fr: 'Vous êtes seul ou seule à l’établi. Un constructeur, une costumière et une metteuse en scène passent, et chacun veut quelque chose.' },
        public: { en: 'You see the audience from the side. On tour everybody sells programmes, you too.', fr: 'Vous voyez le public de côté. En tournée, tout le monde vend des programmes, vous aussi.' },
        travel: { en: 'About 45 evenings a season, up to three hours away, in the lorry with the others.', fr: 'Environ 45 soirs par saison, jusqu’à trois heures de route, dans le camion avec les autres.' },
      },
      ordinaryDay: [
        {
          en: 'At 9:00 you lay on the bench what broke last night: a teapot, a sword, and a stuffed heron that has to fall over every evening on the same word.',
          fr: 'À 9 h, vous posez sur l’établi ce qui a cassé la veille : une théière, une épée, et un héron empaillé qui doit tomber chaque soir sur le même mot.',
        },
        {
          en: 'One play breaks a plate every evening. You cast plates, forty at a time, and sand the edges by hand.',
          fr: 'Une pièce casse une assiette chaque soir. Vous moulez des assiettes, quarante à la fois, et vous poncez les bords à la main.',
        },
        {
          en: 'What goes wrong most often is an idea that works on the bench and not in the hand of the actor, four days before the first night.',
          fr: 'Ce qui va le plus souvent de travers : une idée marche sur l’établi et pas dans la main du comédien, quatre jours avant la première.',
        },
      ],
      level: 2,
      needs: [
        {
          facet: 'ideas',
          main: true,
          task: { en: 'Finds six different ways to make a heron fall over, and builds the simplest one.', fr: 'Trouve six façons différentes de faire tomber un héron, et construit la plus simple.' },
          reason: { en: 'Every play asks for a dozen things that do not exist yet.', fr: 'Chaque pièce demande une douzaine d’objets qui n’existent pas encore.' },
        },
        {
          facet: 'improvising',
          task: { en: 'Mends a sword twenty minutes before the play with what is in the lorry.', fr: 'Répare une épée vingt minutes avant la pièce avec ce qu’il y a dans le camion.' },
          reason: { en: 'On tour the workshop is two hours away and the audience is already sitting.', fr: 'En tournée, l’atelier est à deux heures et le public est déjà assis.' },
        },
        { facet: 'sequencing', task: { en: 'Plans forty objects backwards from the first night, so that the paint has time to dry.', fr: 'Planifie quarante objets à rebours depuis la première, pour que la peinture ait le temps de sécher.' } },
      ],
      unseen: [
        { en: 'Working with wood, foam, plaster and a sewing machine', fr: 'Travailler le bois, la mousse, le plâtre et à la machine à coudre' },
        { en: 'Knowing how a thing looks from the twelfth row', fr: 'Savoir de quoi un objet a l’air depuis le douzième rang' },
        { en: 'Loading a lorry at midnight', fr: 'Charger un camion à minuit' },
      ],
      dayOne: [
        { en: 'You can show five things you have made. Photographs are enough.', fr: 'Vous pouvez montrer cinq objets que vous avez faits. Des photos suffisent.' },
        { en: 'You can be away for about 45 evenings during the season.', fr: 'Vous pouvez être absent ou absente environ 45 soirs pendant la saison.' },
      ],
      questions: [
        {
          id: 'suitcase',
          ask: {
            en: 'In a new play, a ladder two metres long comes out of an ordinary suitcase, every evening. You have 300 francs and nine working days. Describe two ways that are really different, and how you find out in one day which of them works.',
            fr: 'Dans une nouvelle pièce, une échelle de deux mètres sort chaque soir d’une valise ordinaire. Vous avez 300 francs et neuf jours de travail. Décrivez deux solutions vraiment différentes, et comment vous découvrez en un jour laquelle marche.',
          },
          anchors: {
            low: { en: 'One way, or the same one twice. No trial.', fr: 'Une seule solution, ou deux fois la même. Aucun essai.' },
            middle: { en: 'Two different ways, and the choice between them is a matter of taste.', fr: 'Deux solutions différentes, et le choix est une affaire de goût.' },
            high: { en: 'Two ways that rest on different ideas, what could break in each, and a small trial with the actor that decides between them.', fr: 'Deux solutions qui reposent sur des idées différentes, ce qui peut casser dans chacune, et un petit essai avec le comédien qui les départage.' },
          },
        },
      ],
      interviews: 4,
      decider: { name: 'Ines Ficelle', role: { en: 'head of the workshops', fr: 'responsable des ateliers' } },
    },
  ],
}
