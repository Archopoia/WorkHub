import type { ExampleHouse } from './shape'

/** Hôtel des Quatre Lanternes, Colmar: the menu is printed, and half of the fish has not come. */
export const quatreLanternes: ExampleHouse = {
  id: 'h-example-quatre-lanternes',
  name: 'Hôtel des Quatre Lanternes',
  front: 'inn',
  color: 'gold',
  place: 'Colmar (FR)',
  about: {
    en: 'A family hotel with 31 rooms and a dining room that is open to everybody, with 26 people.',
    fr: 'Un hôtel familial de 31 chambres, avec une salle à manger ouverte à tout le monde, à 26 personnes.',
  },
  contact: { name: 'Odile Soupière', email: 'odile.soupiere@quatre-lanternes.example' },
  jobs: [
    {
      id: 'j-example-sous-chef',
      title: { en: 'Sous-chef', fr: 'Second ou seconde de cuisine' },
      contract: 'permanent',
      place: { en: 'Colmar', fr: 'Colmar' },
      start: { weeks: 5 },
      pay: { from: 2600, to: 3000, currency: 'EUR', per: 'month' },
      work: {
        hours: {
          en: '39 hours over five days. On three of them you work twice: from 9:30 to 14:30, and from 18:00 to 21:30. The kitchen is closed on Mondays.',
          fr: '39 heures sur cinq jours. Trois de ces jours sont coupés en deux : de 9 h 30 à 14 h 30, puis de 18 h à 21 h 30. La cuisine est fermée le lundi.',
        },
        place: { en: 'A kitchen of 38 square metres with one window, and a cellar down eleven steps.', fr: 'Une cuisine de 38 mètres carrés avec une fenêtre, et une cave onze marches plus bas.' },
        pace: { en: 'Four hours of preparing. Then eighty covers in ninety minutes, twice on Saturdays.', fr: 'Quatre heures de mise en place. Puis quatre-vingts couverts en quatre-vingt-dix minutes, deux fois le samedi.' },
        company: {
          en: 'The chef, two cooks, an apprentice, and a dishwasher who has been here for nineteen years and is asked about every new sauce.',
          fr: 'La cheffe, deux cuisiniers, un apprenti, et un plongeur qui est là depuis dix-neuf ans et à qui on demande son avis sur chaque nouvelle sauce.',
        },
        public: { en: 'You seldom see the guests. When somebody must not eat nuts, you go to the table yourself.', fr: 'Vous voyez rarement les clients. Quand quelqu’un ne doit pas manger de noix, vous allez à la table vous-même.' },
        travel: { en: 'None. The market is two streets away.', fr: 'Aucun. Le marché est à deux rues.' },
      },
      ordinaryDay: [
        {
          en: 'At 9:30 you open the deliveries, smell the fish, count the chickens and compare it all with a menu that is already printed.',
          fr: 'À 9 h 30, vous ouvrez les livraisons, vous sentez le poisson, vous comptez les poulets et vous comparez le tout avec un menu déjà imprimé.',
        },
        {
          en: 'You peel eleven kilos of onions twice a week, and write down the temperature of seven refrigerators every morning and every evening.',
          fr: 'Vous épluchez onze kilos d’oignons deux fois par semaine, et vous notez la température de sept réfrigérateurs chaque matin et chaque soir.',
        },
        {
          en: 'What goes wrong most often is a delivery that comes short. The menu promises pike-perch for thirty, and there are eighteen portions in the box.',
          fr: 'Ce qui va le plus souvent de travers : une livraison incomplète. Le menu annonce du sandre pour trente, et il y a dix-huit portions dans la caisse.',
        },
      ],
      level: 2,
      needs: [
        {
          facet: 'flexibility',
          main: true,
          task: { en: 'Changes the plan for the evening at five o’clock, when half of a delivery is missing.', fr: 'Change le programme du soir à cinq heures, quand la moitié d’une livraison manque.' },
          reason: { en: 'Suppliers, guests and the oven change the plan about three times a week.', fr: 'Les fournisseurs, les clients et le four changent le programme environ trois fois par semaine.' },
        },
        {
          facet: 'improvising',
          task: { en: 'Makes a dish that is worth its price out of what is still in the cold room.', fr: 'Fait un plat qui vaut son prix avec ce qui reste dans la chambre froide.' },
          reason: { en: 'The market closes at one, and the evening begins at six.', fr: 'Le marché ferme à treize heures, et le service du soir commence à dix-huit heures.' },
        },
        {
          facet: 'pressure',
          task: { en: 'Keeps the plates in the right order while eighty guests eat within ninety minutes.', fr: 'Garde les assiettes dans le bon ordre pendant que quatre-vingts personnes mangent en quatre-vingt-dix minutes.' },
          reason: { en: 'Every evening, for an hour and a half, everything is wanted at once.', fr: 'Chaque soir, pendant une heure et demie, tout est demandé en même temps.' },
        },
      ],
      unseen: [
        { en: 'Cooking, tasting and seasoning', fr: 'Cuisiner, goûter et assaisonner' },
        { en: 'Standing in heat and steam for hours', fr: 'Rester debout des heures dans la chaleur et la vapeur' },
        { en: 'Showing an apprentice how something is done', fr: 'Montrer un geste à un apprenti' },
      ],
      dayOne: [
        { en: 'You have a cooking certificate such as the CAP, or have worked as a cook for three years.', fr: 'Vous avez un CAP de cuisine, ou trois ans de métier.' },
        { en: 'You can work until 21:30, and on most Saturdays and Sundays.', fr: 'Vous pouvez travailler jusqu’à 21 h 30, et la plupart des samedis et des dimanches.' },
      ],
      questions: [
        {
          id: 'pike-perch',
          ask: {
            en: 'It is 16:50. Eighteen portions of pike-perch have come, and thirty are booked for tonight. The menu is printed. What do you do, and what do you say to whom?',
            fr: 'Il est 16 h 50. Dix-huit portions de sandre sont arrivées, et trente sont réservées pour ce soir. Le menu est imprimé. Que faites-vous, et que dites-vous à qui ?',
          },
          anchors: {
            low: { en: 'Serves smaller portions and hopes that nobody notices.', fr: 'Sert des portions plus petites et espère que personne ne le remarquera.' },
            middle: { en: 'Finds another dish, but the dining room learns of it from the guests.', fr: 'Trouve un autre plat, mais la salle l’apprend par les clients.' },
            high: {
              en: 'Decides by a fixed hour what is served and how much of it there is, tells the kitchen and the dining room the same thing, keeps the fish for those who booked it, and speaks with the supplier the next day.',
              fr: 'Décide avant une heure fixée ce qui sera servi et en quelle quantité, dit la même chose à la cuisine et à la salle, garde le poisson pour celles et ceux qui l’ont réservé, et parle au fournisseur le lendemain.',
            },
          },
        },
      ],
      interviews: 4,
      decider: { name: 'Odile Soupière', role: { en: 'owner and chef', fr: 'patronne et cheffe de cuisine' } },
    },
  ],
}
