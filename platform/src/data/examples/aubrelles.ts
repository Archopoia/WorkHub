import type { ExampleHouse } from './shape'

/** Mairie d'Aubrelles, Drôme: one trench, opened once. */
export const aubrelles: ExampleHouse = {
  id: 'h-example-aubrelles',
  name: 'Mairie d’Aubrelles',
  front: 'hall',
  color: 'leaf',
  place: 'Aubrelles, Drôme (FR)',
  about: {
    en: 'The town hall of a small town on a river, with 6,200 inhabitants, 118 kilometres of lanes and an open-air pool.',
    fr: 'La mairie d’une petite ville au bord d’une rivière : 6200 habitants, 118 kilomètres de chemins et une piscine en plein air.',
  },
  contact: { name: 'Colette Balancier', email: 'colette.balancier@aubrelles.example' },
  jobs: [
    {
      id: 'j-example-water-and-roads',
      title: { en: 'Head of water and roads', fr: 'Responsable du service de l’eau et de la voirie' },
      contract: 'permanent',
      place: { en: 'Aubrelles, Drôme', fr: 'Aubrelles, Drôme' },
      start: { weeks: 14 },
      pay: { from: 3100, to: 3800, currency: 'EUR', per: 'month' },
      work: {
        hours: {
          en: '39 hours a week, with 23 extra days off a year in return. One week in six, the fire brigade rings you at night.',
          fr: '39 heures par semaine, avec 23 jours de repos par an en contrepartie. Une semaine sur six, c’est vous que les pompiers appellent la nuit.',
        },
        place: { en: 'An office above the yard. About half of the week you are outside.', fr: 'Un bureau au-dessus de la cour. La moitié de la semaine environ, vous êtes dehors.' },
        pace: { en: 'Council meetings are planned a year ahead. Burst pipes come when they like.', fr: 'Les conseils municipaux sont fixés un an à l’avance. Les fuites viennent quand elles veulent.' },
        company: { en: 'You lead 19 people: fitters, road workers, two gardeners, and a secretary who knows where everything is written down.', fr: 'Vous dirigez 19 personnes : des fontainiers, des cantonniers, deux jardinières, et une secrétaire qui sait où tout est écrit.' },
        public: { en: 'Inhabitants who greet you by your first name and then speak of a pothole.', fr: 'Des habitants qui vous saluent par votre prénom, puis vous parlent d’un nid-de-poule.' },
        travel: { en: 'Everything lies within twelve kilometres, by van or by bicycle.', fr: 'Tout se trouve dans un rayon de douze kilomètres, en camionnette ou à vélo.' },
      },
      ordinaryDay: [
        { en: 'At 7:30 the team stands in the yard with coffee. You hear what happened in the night and agree who goes where.', fr: 'À 7 h 30, l’équipe est dans la cour avec un café. Vous écoutez ce qui s’est passé la nuit et vous convenez de qui va où.' },
        {
          en: 'Three quotes for every purchase, a form for every bollard that was run over, and each December a paper on the price of water.',
          fr: 'Trois devis pour chaque achat, un formulaire pour chaque borne renversée, et chaque décembre un rapport sur le prix de l’eau.',
        },
        {
          en: 'What goes wrong most often is a trench that has to be opened twice, because the people of the road and the people of the water had not spoken to each other.',
          fr: 'Ce qui va le plus souvent de travers : une tranchée est ouverte deux fois, parce que ceux de la route et ceux de l’eau ne s’étaient pas parlé.',
        },
      ],
      level: 3,
      minutes: 55,
      needs: [
        { facet: 'leading', main: true, task: { en: 'Brings 19 people with very different trades to dig one trench, once.', fr: 'Amène 19 personnes aux métiers très différents à creuser une seule tranchée, une seule fois.' } },
        { facet: 'negotiation', task: { en: 'Settles with a farmer where the pipe may cross his field, so that both still greet each other afterwards.', fr: 'Convient avec un agriculteur de l’endroit où la conduite peut traverser son champ, et tous deux se saluent encore après.' } },
        {
          facet: 'resources',
          task: { en: 'Makes a budget of 1.4 million euros last until December, leaks included.', fr: 'Fait durer un budget de 1,4 million d’euros jusqu’en décembre, fuites comprises.' },
          reason: { en: 'One burst main costs as much as a month of road repairs.', fr: 'Une seule rupture de conduite coûte autant qu’un mois de travaux sur les routes.' },
        },
      ],
      unseen: [
        { en: 'Knowledge of water networks and road building', fr: 'Connaissances des réseaux d’eau et de la construction de routes' },
        { en: 'The rules for public purchases and budgets', fr: 'Les règles des marchés publics et des budgets' },
        { en: 'Speaking to the council in a public meeting', fr: 'Parler devant le conseil municipal en séance publique' },
      ],
      dayOne: [
        { en: 'You have already led a team.', fr: 'Vous avez déjà dirigé une équipe.' },
        { en: 'You have a driving licence for cars.', fr: 'Vous avez le permis de conduire B.' },
        { en: 'When you are on call, you can be in Aubrelles within 30 minutes.', fr: 'Pendant l’astreinte, vous pouvez être à Aubrelles en 30 minutes.' },
      ],
      questions: [
        {
          id: 'main-street',
          ask: {
            en: 'In June the main street has to be opened for a new water pipe, for five weeks. The market traders, the school bus and your own two teams all want something different. How do you go about the first two weeks, before anybody digs?',
            fr: 'En juin, il faut ouvrir la rue principale pendant cinq semaines pour une nouvelle conduite d’eau. Les commerçants du marché, le car scolaire et vos deux équipes veulent chacun autre chose. Comment menez-vous les deux premières semaines, avant que quelqu’un ne creuse ?',
          },
          anchors: {
            low: { en: 'Decides alone and sends round a letter.', fr: 'Décide sans les autres et envoie une lettre.' },
            middle: { en: 'Listens to everybody, and nobody knows afterwards what was decided.', fr: 'Écoute tout le monde, et personne ne sait ensuite ce qui a été décidé.' },
            high: {
              en: 'Speaks with each of them before deciding, says early what cannot be changed, gives way where it costs little, and writes down who does what by when.',
              fr: 'Parle avec chacun avant de décider, dit tôt ce qui ne peut pas changer, cède là où cela coûte peu, et écrit qui fait quoi et pour quand.',
            },
          },
        },
        {
          id: 'disagreed',
          ask: {
            en: 'Tell us about somebody in your team with whom you disagreed for a long time. What did you do, and how do you work together today?',
            fr: 'Parlez-nous d’une personne de votre équipe avec qui vous avez longtemps été en désaccord. Qu’avez-vous fait, et comment travaillez-vous ensemble aujourd’hui ?',
          },
          anchors: {
            low: { en: 'Waited until the other person left, or decided over their head.', fr: 'A attendu que l’autre parte, ou a décidé sans lui en parler.' },
            middle: { en: 'Spoke about it once, and then each went their own way.', fr: 'En a parlé une fois, puis chacun a continué de son côté.' },
            high: { en: 'Says what the other person was right about, what was agreed between them, and what each of them changed.', fr: 'Dit sur quoi l’autre avait raison, ce qui a été convenu, et ce que chacun a changé.' },
          },
        },
      ],
      interviews: 4,
      decider: { name: 'Colette Balancier', role: { en: 'director of town services', fr: 'directrice des services de la ville' } },
    },
    {
      id: 'j-example-lifeguard',
      title: { en: 'Lifeguard, open-air pool', fr: 'Surveillant ou surveillante de baignade, piscine en plein air' },
      contract: 'fixed',
      place: { en: 'Aubrelles, Drôme', fr: 'Aubrelles, Drôme' },
      start: { on: '06-15' },
      pay: { from: 1950, to: 2100, currency: 'EUR', per: 'month' },
      work: {
        hours: {
          en: '35 hours a week from 15 June to 31 August, between 10:30 and 19:30. One weekend in three is free.',
          fr: '35 heures par semaine du 15 juin au 31 août, entre 10 h 30 et 19 h 30. Un week-end sur trois est libre.',
        },
        place: { en: 'On a white chair at the deep end. The parasol has to be moved every hour.', fr: 'Sur une chaise blanche, côté grand bain. Il faut déplacer le parasol toutes les heures.' },
        pace: { en: 'Twenty minutes on the chair, twenty on your feet, ten in the shade. Nobody watches water for longer than that.', fr: 'Vingt minutes sur la chaise, vingt debout, dix à l’ombre. Personne ne surveille l’eau plus longtemps.' },
        company: { en: 'Always two at the water, and a head lifeguard who has been here for 22 summers.', fr: 'Toujours à deux au bord de l’eau, avec un chef de bassin qui est là depuis 22 étés.' },
        public: { en: 'Up to 380 people a day. About forty of them want to dive where the sign says no.', fr: 'Jusqu’à 380 personnes par jour. Une quarantaine d’entre elles veulent plonger là où le panneau l’interdit.' },
        travel: { en: 'None. If you come from further away, there is a room for you beside the camp site.', fr: 'Aucun. Si vous venez de plus loin, une chambre vous attend à côté du camping.' },
      },
      ordinaryDay: [
        { en: 'At 10:30 you test the water, check the rescue equipment and roll the cover off the pool.', fr: 'À 10 h 30, vous contrôlez l’eau, vous vérifiez le matériel de secours et vous enroulez la bâche.' },
        { en: 'You look at water. On most days nothing else happens, and that is the work.', fr: 'Vous regardez l’eau. La plupart des jours, il ne se passe rien d’autre, et c’est cela, le travail.' },
        { en: 'What goes wrong most often is small: a cut foot, a wasp, a child who cannot find the towel with the crocodile.', fr: 'Ce qui va de travers est le plus souvent petit : un pied coupé, une guêpe, une enfant qui ne retrouve pas la serviette au crocodile.' },
      ],
      level: 1,
      needs: [
        {
          facet: 'vigilance',
          main: true,
          task: { en: 'Sees within ten seconds that one of ninety heads in the water no longer moves as it did.', fr: 'Voit en dix secondes qu’une tête sur quatre-vingt-dix dans l’eau ne bouge plus comme avant.' },
          reason: { en: 'People drown without a sound, in less than a minute. Watching is what you are paid for.', fr: 'On se noie sans bruit, en moins d’une minute. C’est pour regarder que l’on vous paie.' },
        },
        { facet: 'judgement', task: { en: 'Decides at once whether a swimmer who lies still is resting or needs help.', fr: 'Décide aussitôt si un nageur immobile se repose ou a besoin d’aide.' } },
        { facet: 'reliability', task: { en: 'Checks the rescue equipment piece by piece every morning, in the eleventh week as in the first.', fr: 'Vérifie le matériel de secours pièce par pièce chaque matin, la onzième semaine comme la première.' } },
      ],
      unseen: [
        { en: 'Swimming, rescuing and first aid, which your certificate shows', fr: 'Nager, porter secours et donner les premiers soins, ce que montre votre brevet' },
        { en: 'Sun, heat and noise for a whole day', fr: 'Le soleil, la chaleur et le bruit toute une journée' },
        { en: 'Telling a group of fifteen-year-olds to stop, so that they stop', fr: 'Dire à un groupe de quinze ans d’arrêter, et qu’il arrête' },
      ],
      dayOne: [
        { en: 'You hold the French lifeguard certificate (BNSSA), and it is valid until September.', fr: 'Vous avez le BNSSA, et il est valable jusqu’en septembre.' },
        { en: 'You are free from 15 June to 31 August.', fr: 'Vous êtes libre du 15 juin au 31 août.' },
      ],
      questions: [
        {
          id: 'showers',
          ask: {
            en: 'You are on the chair. A mother asks you where the showers are. At the same moment a boy at the deep end goes under and does not come up. Nobody else seems to have seen it. Tell us what you do, second by second.',
            fr: 'Vous êtes sur la chaise. Une mère vous demande où sont les douches. Au même moment, un garçon disparaît sous l’eau côté grand bain et ne remonte pas. Personne d’autre ne semble l’avoir vu. Dites-nous ce que vous faites, seconde par seconde.',
          },
          anchors: {
            low: { en: 'Answers the mother first, or goes to ask somebody.', fr: 'Répond d’abord à la mère, ou va demander à quelqu’un.' },
            middle: { en: 'Goes in for the boy, and leaves the rest of the pool without eyes.', fr: 'Plonge pour le garçon, et laisse le reste du bassin sans regard.' },
            high: {
              en: 'Never takes the eyes off the water, says after how many seconds they go in, gives the signal that empties the pool and calls the colleague, and knows who rings for help.',
              fr: 'Ne quitte jamais l’eau des yeux, dit au bout de combien de secondes il ou elle plonge, donne le signal qui vide le bassin et appelle le collègue, et sait qui téléphone aux secours.',
            },
          },
        },
      ],
      interviews: 5,
      decider: { name: 'Félix Grelot', role: { en: 'head lifeguard', fr: 'chef de bassin' } },
    },
  ],
}
