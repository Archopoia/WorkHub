import type { ExampleHouse } from './shape'

/** La Mule Bleue, Satigny: three hundred deliveries before the shops open. */
export const muleBleue: ExampleHouse = {
  id: 'h-example-mule-bleue',
  name: 'La Mule Bleue',
  front: 'depot',
  color: 'azure',
  place: 'Satigny (CH)',
  about: {
    en: 'A cooperative that brings what 140 farms and bakeries make to the shops of Geneva, with 23 vans and 61 people.',
    fr: 'Une coopérative qui livre aux magasins de Genève ce que produisent 140 fermes et boulangeries, avec 23 camionnettes et 61 personnes.',
  },
  contact: { name: 'Yasmina Clavette', email: 'yasmina.clavette@la-mule-bleue.example' },
  jobs: [
    {
      id: 'j-example-planner',
      title: { en: 'Delivery planner', fr: 'Planificateur ou planificatrice de tournées' },
      contract: 'permanent',
      place: { en: 'Satigny, canton of Geneva', fr: 'Satigny, canton de Genève' },
      start: { weeks: 8 },
      pay: { from: 5500, to: 6300, currency: 'CHF', per: 'month' },
      work: {
        hours: {
          en: '42 hours a week, paid thirteen times a year. One week from 5:00 to 14:00, the next from 11:00 to 20:00.',
          fr: '42 heures par semaine, treize salaires. Une semaine de 5 h à 14 h, la suivante de 11 h à 20 h.',
        },
        place: { en: 'In a glass box above the loading bays. You see every van that leaves.', fr: 'Dans une cabine vitrée au-dessus des quais. Vous voyez partir chaque camionnette.' },
        pace: { en: 'From 5:00 to 7:00 the telephone does not stop. Between 9:00 and 11:00 you can think.', fr: 'De 5 h à 7 h, le téléphone n’arrête pas. Entre 9 h et 11 h, vous pouvez réfléchir.' },
        company: { en: 'Two planners in the morning, one in the evening, 23 drivers, and a mechanic who knows which van to keep near home.', fr: 'Deux planificateurs le matin, un le soir, 23 chauffeurs, et une mécanicienne qui sait quelle camionnette ne pas envoyer trop loin.' },
        public: { en: 'Drivers, farmers and shopkeepers on the telephone. Most of them are friendly, and all of them are late.', fr: 'Des chauffeurs, des paysans et des commerçants au téléphone. La plupart sont aimables, et tous sont en retard.' },
        travel: { en: 'One day a month in the passenger seat, so that you know what you ask of the drivers.', fr: 'Un jour par mois sur le siège passager, pour savoir ce que vous demandez aux chauffeurs.' },
      },
      ordinaryDay: [
        {
          en: 'At 5:00 you see who is ill, which van is in the workshop and what was ordered during the night. You have fifty minutes to make 23 rounds of it.',
          fr: 'À 5 h, vous voyez qui est malade, quelle camionnette est à l’atelier et ce qui a été commandé pendant la nuit. Vous avez cinquante minutes pour en faire 23 tournées.',
        },
        {
          en: 'Every afternoon about ninety delivery notes come back on paper. You go through them one by one and look for the missing signatures.',
          fr: 'Chaque après-midi, environ quatre-vingt-dix bulletins de livraison reviennent sur papier. Vous les reprenez un par un et cherchez les signatures qui manquent.',
        },
        {
          en: 'What goes wrong most often is a loading ramp that is blocked. One van waits for 40 minutes, and by noon six other deliveries are late.',
          fr: 'Ce qui va le plus souvent de travers : un quai de livraison est bloqué. Une camionnette attend 40 minutes, et à midi six autres livraisons sont en retard.',
        },
      ],
      level: 2,
      needs: [
        {
          facet: 'sequencing',
          main: true,
          task: { en: 'Puts 300 stops in an order in which the bread arrives before the shops open.', fr: 'Met 300 arrêts dans un ordre qui amène le pain avant l’ouverture des magasins.' },
        },
        { facet: 'prioritising', task: { en: 'Decides who has to wait when two drivers are ill, and can say why.', fr: 'Décide qui devra attendre quand deux chauffeurs sont malades, et peut dire pourquoi.' } },
        {
          facet: 'resources',
          task: { en: 'Shares out vans, cold boxes and driving hours so that nothing is promised twice.', fr: 'Répartit les camionnettes, les caisses froides et les heures de conduite sans rien promettre deux fois.' },
          reason: { en: 'There are 23 vans and 40 cold boxes, and on Fridays both run out.', fr: 'Il y a 23 camionnettes et 40 caisses froides, et le vendredi il n’en reste plus.' },
        },
      ],
      unseen: [
        { en: 'Knowing the streets and loading ramps of Geneva', fr: 'Connaître les rues et les quais de livraison de Genève' },
        { en: 'Knowing the rules on driving and rest hours', fr: 'Connaître les règles sur les heures de conduite et de repos' },
        { en: 'Finding the right tone on the telephone at 5:20', fr: 'Trouver le ton juste au téléphone à 5 h 20' },
      ],
      dayOne: [
        { en: 'You can be in Satigny at 5:00 every second week. No bus runs at that hour.', fr: 'Vous pouvez être à Satigny à 5 h, une semaine sur deux. Aucun bus ne circule à cette heure.' },
        { en: 'You speak French well enough to give directions on the telephone.', fr: 'Vous parlez assez bien français pour indiquer un chemin au téléphone.' },
      ],
      questions: [
        {
          id: 'van-14',
          ask: {
            en: 'It is 6:10 and van 14 will not start. It carries bread for seven schools, milk for two hospitals and the flowers for a wedding. The next free van is back at 7:00. What goes first, what waits, and what do you say to those who wait?',
            fr: 'Il est 6 h 10 et la camionnette 14 ne démarre pas. Elle transporte le pain de sept écoles, le lait de deux hôpitaux et les fleurs d’un mariage. La prochaine camionnette libre rentre à 7 h. Qu’est-ce qui part d’abord, qu’est-ce qui attend, et que dites-vous à ceux qui attendent ?',
          },
          anchors: {
            low: { en: 'Keeps the old order, or promises everything to everybody.', fr: 'Garde l’ordre prévu, ou promet tout à tout le monde.' },
            middle: { en: 'Finds an order that makes sense, but those who wait hear nothing.', fr: 'Trouve un ordre qui se tient, mais ceux qui attendent n’en savent rien.' },
            high: {
              en: 'Asks until when each delivery is still of use, decides by that, rings those who wait with a new time, and looks at what the delay does to the rest of the day.',
              fr: 'Demande jusqu’à quand chaque livraison est encore utile, décide d’après cela, appelle ceux qui attendent avec une nouvelle heure, et regarde ce que le retard change pour le reste de la journée.',
            },
          },
        },
      ],
      interviews: 4,
      decider: { name: 'Yasmina Clavette', role: { en: 'head of planning', fr: 'responsable de la planification' } },
    },
    {
      id: 'j-example-order-picker',
      title: { en: 'Order picker, early shift', fr: 'Préparateur ou préparatrice de commandes, équipe du matin' },
      contract: 'temporary',
      place: { en: 'Satigny, canton of Geneva', fr: 'Satigny, canton de Genève' },
      start: null,
      pay: { from: 25.4, to: 27, currency: 'CHF', per: 'hour' },
      work: {
        hours: {
          en: 'Monday to Friday, from 4:30 to 12:30, for six months. Holiday pay comes on top of the hourly wage.',
          fr: 'Du lundi au vendredi, de 4 h 30 à 12 h 30, pendant six mois. Les vacances sont payées en plus du salaire horaire.',
        },
        place: { en: 'A cold store at 4 degrees and a dry store at 16. We provide the jacket, the shoes and the gloves.', fr: 'Une chambre froide à 4 degrés et un entrepôt sec à 16. Nous fournissons la veste, les chaussures et les gants.' },
        pace: {
          en: 'About 110 crates per person in a shift. The board on the wall shows the number of the whole team, never yours alone.',
          fr: 'Environ 110 caisses par personne et par matin. Le tableau au mur montre le chiffre de l’équipe entière, jamais le vôtre.',
        },
        company: { en: 'Nine pickers, two lifting trolleys and one radio. Every Monday the team votes on the station.', fr: 'Neuf personnes, deux transpalettes et une radio. Chaque lundi, l’équipe vote pour la station.' },
        public: { en: 'None. The drivers stand at the ramp and count along.', fr: 'Aucun. Les chauffeurs attendent au quai et comptent avec vous.' },
        travel: { en: 'None. A minibus picks up the early shift at Cornavin at 3:55.', fr: 'Aucun. Un minibus prend l’équipe du matin à Cornavin à 3 h 55.' },
      },
      ordinaryDay: [
        {
          en: 'At 4:30 you begin in the cold store: forty orders of milk, eggs and salad, read from a small screen on your wrist.',
          fr: 'À 4 h 30, vous commencez par la chambre froide : quarante commandes de lait, d’œufs et de salades, à lire sur un petit écran au poignet.',
        },
        { en: 'You walk about eleven kilometres between the same 600 shelves, every day.', fr: 'Vous marchez environ onze kilomètres entre les mêmes 600 étagères, chaque jour.' },
        {
          en: 'What goes wrong most often is the right article in the wrong size. A shop then gets twelve small yoghurts instead of twelve large ones and rings at 8:00.',
          fr: 'Ce qui va le plus souvent de travers : le bon article dans la mauvaise taille. Un magasin reçoit alors douze petits yogourts à la place de douze grands, et appelle à 8 h.',
        },
      ],
      level: 1,
      needs: [
        {
          facet: 'precision',
          main: true,
          task: { en: 'Puts the right article, in the right size and number, into 110 crates in a row.', fr: 'Met le bon article, dans la bonne taille et le bon nombre, dans 110 caisses de suite.' },
        },
        { facet: 'reliability', task: { en: 'Checks every crate against the list before closing it, the last one included.', fr: 'Compare chaque caisse avec la liste avant de la fermer, la dernière comprise.' } },
      ],
      unseen: [
        { en: 'Lifting crates of up to 15 kilos, with a trolley for the heavier ones', fr: 'Porter des caisses jusqu’à 15 kilos, avec un chariot pour les plus lourdes' },
        { en: 'Standing and walking for a whole shift, half of it at 4 degrees', fr: 'Rester debout et marcher toute la matinée, dont la moitié à 4 degrés' },
      ],
      dayOne: [
        { en: 'You can start at 4:30, five days a week.', fr: 'Vous pouvez commencer à 4 h 30, cinq jours par semaine.' },
        { en: 'You can read an order list in French. Fifty words are enough, and we show them to you.', fr: 'Vous pouvez lire une liste de commande en français. Cinquante mots suffisent, et nous vous les montrons.' },
      ],
      questions: [
        {
          id: 'one-jar',
          ask: {
            en: 'You close your last crate and one jar is left over. Twelve crates are already stacked, and the van leaves in six minutes. What do you do?',
            fr: 'Vous fermez votre dernière caisse et il reste un bocal. Douze caisses sont déjà empilées, et la camionnette part dans six minutes. Que faites-vous ?',
          },
          anchors: {
            low: { en: 'Puts the jar back on the shelf and says nothing.', fr: 'Remet le bocal sur l’étagère et ne dit rien.' },
            middle: { en: 'Tells somebody, and leaves the search to others.', fr: 'Le signale, et laisse les autres chercher.' },
            high: {
              en: 'Says at once that one crate is short, uses the list to find which orders had that jar, opens those first, and tells the driver which shop it may concern if time runs out.',
              fr: 'Dit tout de suite qu’il manque un bocal quelque part, cherche sur la liste quelles commandes en avaient un, ouvre celles-là d’abord, et indique au chauffeur quel magasin est peut-être concerné si le temps manque.',
            },
          },
        },
      ],
      interviews: 5,
      decider: { name: 'Bruno Patère', role: { en: 'head of the early shift', fr: 'responsable de l’équipe du matin' } },
    },
  ],
}
