import type { ExampleHouse } from './shape'

/** Laboratoire des Eaux Lentes, Grenoble: whether a village may drink, and whether it has to be woken. */
export const eauxLentes: ExampleHouse = {
  id: 'h-example-eaux-lentes',
  name: 'Laboratoire des Eaux Lentes',
  front: 'observatory',
  color: 'turquoise',
  place: 'Grenoble (FR)',
  about: { en: 'Tests drinking water, rivers and lakes for 210 villages and towns in the Alps, with 64 people.', fr: 'Analyse l’eau potable, les rivières et les lacs pour 210 communes des Alpes, à 64 personnes.' },
  contact: { name: 'Maren Sablier', email: 'maren.sablier@eaux-lentes.example' },
  jobs: [
    {
      id: 'j-example-water-lab',
      title: { en: 'Laboratory technician, water analysis', fr: 'Technicien ou technicienne de laboratoire, analyse de l’eau' },
      contract: 'permanent',
      place: { en: 'Grenoble', fr: 'Grenoble' },
      start: { weeks: 4 },
      pay: { from: 2100, to: 2400, currency: 'EUR', per: 'month' },
      work: {
        hours: {
          en: '35 hours a week, from 7:30 to 15:00. One Saturday morning in six, because bacteria do not keep weekends.',
          fr: '35 heures par semaine, de 7 h 30 à 15 h. Un samedi matin sur six, parce que les bactéries ne connaissent pas le week-end.',
        },
        place: { en: 'At the bench on the second floor, with the Vercors in the window. Gloves and glasses all day.', fr: 'À la paillasse, au deuxième étage, avec le Vercors à la fenêtre. Gants et lunettes toute la journée.' },
        pace: { en: 'Steady, with one wave at 8:00 when the cool boxes arrive.', fr: 'Régulier, avec une vague à 8 h, quand les glacières arrivent.' },
        company: { en: 'Eleven people in one room. There is little talk, because everybody is counting.', fr: 'Onze personnes dans une salle. On parle peu, parce que tout le monde compte.' },
        public: { en: 'None. Now and then a town hall rings and asks whether the village may drink.', fr: 'Aucun. De temps en temps, une mairie appelle et demande si le village peut boire.' },
        travel: { en: 'None. Other colleagues take the samples.', fr: 'Aucun. D’autres collègues font les prélèvements.' },
      },
      ordinaryDay: [
        {
          en: 'At 7:30 you read yesterday’s 120 dishes under the lamp and write down how many colonies have grown in each.',
          fr: 'À 7 h 30, vous lisez sous la lampe les 120 boîtes de la veille et vous notez combien de colonies ont poussé dans chacune.',
        },
        {
          en: 'You write the same number on the bottle, the dish and the sheet, two hundred times a day, and washing up takes the last forty minutes.',
          fr: 'Vous écrivez le même numéro sur le flacon, la boîte et la feuille, deux cents fois par jour, et la vaisselle prend les quarante dernières minutes.',
        },
        {
          en: 'What goes wrong most often is a label that came off in the cool box. Then somebody has to drive back and fill the bottles again.',
          fr: 'Ce qui va le plus souvent de travers : une étiquette s’est décollée dans la glacière. Quelqu’un doit alors reprendre la route et remplir de nouveaux flacons.',
        },
      ],
      level: 2,
      needs: [
        {
          facet: 'precision',
          main: true,
          task: { en: 'Reads 120 dishes every morning and notices the one that does not look like the others.', fr: 'Lit 120 boîtes chaque matin et remarque celle qui ne ressemble pas aux autres.' },
        },
        { facet: 'reliability', task: { en: 'Follows the written method to the minute and writes down every departure from it.', fr: 'Suit la méthode écrite à la minute près et note chaque écart.' } },
        { facet: 'cause', task: { en: 'When a blank sample shows bacteria, finds out where they came from.', fr: 'Quand un échantillon témoin contient des bactéries, trouve d’où elles viennent.' } },
      ],
      unseen: [
        { en: 'Working at the bench without touching what must stay clean', fr: 'Travailler à la paillasse sans toucher ce qui doit rester propre' },
        { en: 'Knowledge of microbiology and chemistry', fr: 'Connaissances en microbiologie et en chimie' },
        { en: 'Standing for most of the day', fr: 'Rester debout une bonne partie de la journée' },
      ],
      dayOne: [
        {
          en: 'You hold a laboratory degree such as a BTS or a BUT in biology or chemistry, or you have learnt the work in a laboratory.',
          fr: 'Vous avez un BTS ou un BUT de biologie ou de chimie, ou vous avez appris le métier dans un laboratoire.',
        },
        { en: 'You can start at 7:30, and work one Saturday morning in six.', fr: 'Vous pouvez commencer à 7 h 30, et travailler un samedi matin sur six.' },
      ],
      questions: [
        {
          id: 'incubator',
          ask: {
            en: 'You have sent out 40 results this morning. At 14:30 you notice that the incubator stood two degrees too warm all night. What do you do before you go home?',
            fr: 'Vous avez envoyé 40 résultats ce matin. À 14 h 30, vous remarquez que l’étuve est restée deux degrés trop chaude toute la nuit. Que faites-vous avant de rentrer ?',
          },
          anchors: {
            low: { en: 'Sets the temperature right and says nothing, or leaves it until tomorrow.', fr: 'Remet la bonne température sans rien dire, ou laisse cela pour demain.' },
            middle: { en: 'Tells the person in charge, without working out which results are concerned.', fr: 'Prévient la personne responsable, sans chercher quels résultats sont concernés.' },
            high: {
              en: 'Works out which samples stood in that incubator, has those results held back today, writes down what happened and arranges new samples.',
              fr: 'Cherche quels échantillons étaient dans cette étuve, fait bloquer ces résultats le jour même, note ce qui s’est passé et organise de nouveaux prélèvements.',
            },
          },
        },
      ],
      interviews: 5,
      decider: { name: 'Maren Sablier', role: { en: 'head of the microbiology room', fr: 'responsable de la salle de microbiologie' } },
    },
    {
      id: 'j-example-flood-desk',
      title: { en: 'Hydrologist, flood and drought desk', fr: 'Hydrologue, veille des crues et des sécheresses' },
      contract: 'permanent',
      place: { en: 'Grenoble, two days a week at home if you like', fr: 'Grenoble, deux jours par semaine à la maison si vous le souhaitez' },
      start: { weeks: 10 },
      pay: { from: 37000, to: 45000, currency: 'EUR', per: 'year' },
      work: {
        hours: {
          en: '38 hours a week, at hours you choose. From October to June you are on call one week in four, nights included.',
          fr: '38 heures par semaine, aux heures de votre choix. D’octobre à juin, une semaine d’astreinte sur quatre, nuits comprises.',
        },
        place: { en: 'Three screens, a wall map with 46 pins, and a camp bed for the bad nights.', fr: 'Trois écrans, une carte au mur avec 46 épingles, et un lit de camp pour les mauvaises nuits.' },
        pace: { en: 'Weeks of curves on a screen. Then one night with eleven phone calls.', fr: 'Des semaines de courbes à l’écran. Puis une nuit avec onze appels.' },
        company: {
          en: 'Four hydrologists. On call there is nobody beside you, but a second person you may wake.',
          fr: 'Quatre hydrologues. Pendant l’astreinte, personne n’est à côté de vous, mais vous avez le droit de réveiller quelqu’un.',
        },
        public: { en: 'Town halls, fire brigades, and two journalists who ring every time.', fr: 'Des mairies, des pompiers, et deux journalistes qui appellent à chaque fois.' },
        travel: { en: 'About ten days a year at the gauging stations, in boots.', fr: 'Une dizaine de jours par an aux stations de mesure, en bottes.' },
      },
      ordinaryDay: [
        {
          en: 'The first hour goes to 46 river gauges: which ones moved during the night, and which ones are only blocked by leaves.',
          fr: 'La première heure est pour 46 stations de mesure : lesquelles ont bougé pendant la nuit, et lesquelles sont seulement bouchées par des feuilles.',
        },
        { en: 'On most days nothing happens, and you still write the bulletin that says so.', fr: 'La plupart des jours, il ne se passe rien, et vous écrivez quand même le bulletin qui le dit.' },
        {
          en: 'What goes wrong most often is a forecast that was right and a warning that nobody understood.',
          fr: 'Ce qui va le plus souvent de travers : la prévision était juste, et personne n’a compris l’alerte.',
        },
      ],
      level: 3,
      minutes: 40,
      needs: [
        {
          facet: 'judgement',
          main: true,
          task: {
            en: 'Decides at three in the morning whether a village has to be woken, with half of the gauges silent.',
            fr: 'Décide à trois heures du matin s’il faut réveiller un village, alors que la moitié des stations ne répond plus.',
          },
        },
        {
          facet: 'systems',
          task: {
            en: 'Foresees what a gate opened at the top of the valley does twenty kilometres below, four hours later.',
            fr: 'Prévoit ce qu’une vanne ouverte en haut de la vallée provoque vingt kilomètres plus bas, quatre heures plus tard.',
          },
        },
        {
          facet: 'briefing',
          task: { en: 'Tells a town hall in two minutes what is known, what is not, and what to do now.', fr: 'Dit à une mairie, en deux minutes, ce qu’on sait, ce qu’on ignore et ce qu’il faut faire maintenant.' },
        },
      ],
      unseen: [
        { en: 'Knowledge of hydrology and statistics', fr: 'Connaissances en hydrologie et en statistique' },
        { en: 'Programming in Python or R', fr: 'Programmer en Python ou en R' },
        { en: 'Working a night after a day at the office', fr: 'Travailler une nuit après une journée au bureau' },
      ],
      dayOne: [
        {
          en: 'You hold a master’s degree in hydrology or hydraulics, or you have already forecast floods somewhere else.',
          fr: 'Vous avez un master en hydrologie ou en hydraulique, ou vous avez déjà fait de la prévision de crues ailleurs.',
        },
        {
          en: 'You speak French well enough to give a warning by telephone, at night, on a bad line.',
          fr: 'Vous parlez assez bien français pour donner une alerte au téléphone, la nuit, sur une mauvaise ligne.',
        },
        { en: 'You can be on call one week in four.', fr: 'Vous pouvez être d’astreinte une semaine sur quatre.' },
      ],
      questions: [
        {
          id: 'two-gauges',
          ask: {
            en: 'Two gauges on the same river disagree: one rises fast, the other stands still. It is 2:10, rain is forecast until 5:00, and 90 people sleep on the campsite downstream. How do you decide?',
            fr: 'Deux stations sur la même rivière se contredisent : l’une monte vite, l’autre ne bouge pas. Il est 2 h 10, la pluie est annoncée jusqu’à 5 h, et 90 personnes dorment au camping en aval. Comment décidez-vous ?',
          },
          anchors: {
            low: { en: 'Trusts one gauge without saying why, or waits for a third one.', fr: 'Croit l’une des stations sans dire pourquoi, ou attend qu’une troisième tranche.' },
            middle: { en: 'Compares the two gauges with the rain, but does not compare what each mistake would cost.', fr: 'Compare les deux stations avec la pluie, mais pas ce que coûterait chaque erreur.' },
            high: {
              en: 'Says how sure they are and why, weighs a needless waking against a flood, sets a time by which to decide, and says what would change their mind.',
              fr: 'Dit son degré de certitude et pourquoi, pèse un réveil inutile contre une crue, se donne une heure pour décider et dit ce qui ferait changer d’avis.',
            },
          },
        },
        {
          id: 'message',
          ask: { en: 'Write the message you would send to the campsite that night. Five sentences at most.', fr: 'Écrivez le message que vous enverriez au camping cette nuit-là. Cinq phrases au plus.' },
          anchors: {
            low: { en: 'Explains the river. Nobody knows what to do.', fr: 'Explique la rivière. Personne ne sait quoi faire.' },
            middle: { en: 'Says what to do, but leaves out by when or where to go.', fr: 'Dit quoi faire, mais oublie jusqu’à quand ou vers où.' },
            high: {
              en: 'Begins with what to do, says where to go and by when, and when the next message comes.',
              fr: 'Commence par ce qu’il faut faire, dit où aller et jusqu’à quand, et annonce le prochain message.',
            },
          },
        },
      ],
      interviews: 4,
      decider: { name: 'Idriss Cabestan', role: { en: 'head of hydrology', fr: 'responsable de l’hydrologie' } },
    },
  ],
}
