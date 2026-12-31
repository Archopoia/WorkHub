import type { ExampleHouse } from './shape'

/** La Tomme Errante, Annecy: five no's a day, and coming back in autumn. */
export const tommeErrante: ExampleHouse = {
  id: 'h-example-tomme-errante',
  name: 'La Tomme Errante',
  front: 'market',
  color: 'lemon',
  place: 'Annecy (FR)',
  about: {
    en: 'Ripens the cheese of 27 mountain farms in an old railway tunnel and sells it to shops and restaurants, with 33 people.',
    fr: 'Affine les fromages de 27 fermes de montagne dans un ancien tunnel de chemin de fer et les vend à des magasins et des restaurants, à 33 personnes.',
  },
  contact: { name: 'Agathe Tabouret', email: 'agathe.tabouret@tomme-errante.example' },
  jobs: [
    {
      id: 'j-example-cheese-round',
      title: { en: 'Travelling cheese seller', fr: 'Vendeur ou vendeuse de fromages en tournée' },
      contract: 'permanent',
      place: { en: 'Annecy, and the valleys from the lake to Chamonix', fr: 'Annecy, et les vallées du lac jusqu’à Chamonix' },
      start: { weeks: 5 },
      pay: { from: 2350, to: 2700, currency: 'EUR', per: 'month' },
      work: {
        hours: {
          en: '39 hours a week, from Tuesday to Saturday, starting at 7:00. The wage is fixed. There is no commission, so a bad month costs you nothing.',
          fr: '39 heures par semaine, du mardi au samedi, dès 7 h. Le salaire est fixe. Il n’y a pas de commission : un mauvais mois ne vous coûte rien.',
        },
        place: { en: 'In a cold van with forty cheeses, in kitchens and in back yards.', fr: 'Dans une camionnette froide avec quarante fromages, dans des cuisines et des arrière-cours.' },
        pace: { en: 'Eight visits a day. Each lasts as long as the cook has time, which is four minutes or an hour.', fr: 'Huit visites par jour. Chacune dure ce que le cuisinier a de temps : quatre minutes ou une heure.' },
        company: { en: 'You drive alone. On Tuesday mornings everybody tastes together in the tunnel.', fr: 'Vous roulez sans collègue. Le mardi matin, tout le monde goûte ensemble dans le tunnel.' },
        public: { en: 'Cooks between two services, shopkeepers with a queue, and farmers who ask how their cheese was received.', fr: 'Des cuisiniers entre deux services, des commerçants avec une file d’attente, et des paysans qui demandent si leur fromage a plu.' },
        travel: { en: 'About 900 kilometres a week. You sleep at home, apart from two nights a month.', fr: 'Environ 900 kilomètres par semaine. Vous dormez chez vous, sauf deux nuits par mois.' },
      },
      ordinaryDay: [
        { en: 'At 7:00 you load the van in the tunnel, at nine degrees, and taste what you are going to sell.', fr: 'À 7 h, vous chargez la camionnette dans le tunnel, à neuf degrés, et vous goûtez ce que vous allez vendre.' },
        { en: 'Half of the day is driving, looking for a place to park, and waiting beside a kitchen door.', fr: 'La moitié de la journée, vous roulez, vous cherchez une place et vous attendez à côté d’une porte de cuisine.' },
        {
          en: 'What goes wrong most often is a no. Of eight visits, five end with ‘come back in autumn’. In autumn you come back.',
          fr: 'Ce qui arrive le plus souvent, c’est un non. Sur huit visites, cinq finissent par « revenez en automne ». En automne, vous revenez.',
        },
      ],
      level: 2,
      needs: [
        { facet: 'persistence', main: true, task: { en: 'Goes back to a restaurant that said no in spring, with something better to show.', fr: 'Retourne dans un restaurant qui a dit non au printemps, avec mieux à montrer.' } },
        { facet: 'initiative', task: { en: 'Stops in a village that is on no list, because a shop has opened there.', fr: 'S’arrête dans un village qui n’est sur aucune liste, parce qu’un magasin vient d’y ouvrir.' } },
        { facet: 'negotiation', task: { en: 'Agrees on a price the shop can live with, and the farmer too.', fr: 'Trouve un prix qui convient au magasin, et au paysan aussi.' } },
      ],
      unseen: [
        { en: 'Knowing cheese. We teach you in the first two months', fr: 'Connaître le fromage. Nous vous l’apprenons les deux premiers mois' },
        { en: 'Driving mountain roads in winter', fr: 'Conduire sur des routes de montagne en hiver' },
        { en: 'Carrying a wheel of 35 kilos from the van to the scales, with a trolley', fr: 'Amener une meule de 35 kilos de la camionnette à la balance, avec un diable' },
      ],
      dayOne: [
        { en: 'You have a driving licence for cars.', fr: 'Vous avez le permis de conduire B.' },
        { en: 'You can start in Annecy at 7:00, from Tuesday to Saturday.', fr: 'Vous pouvez commencer à Annecy à 7 h, du mardi au samedi.' },
      ],
      questions: [
        {
          id: 'two-euros',
          ask: {
            en: 'A cook you have visited three times says: ‘Your cheese is good, but I pay two euros less elsewhere.’ You cannot lower the price. What do you say, and what do you do in the months that follow?',
            fr: 'Une cuisinière que vous avez déjà vue trois fois vous dit : « Votre fromage est bon, mais je paie deux euros de moins ailleurs. » Vous ne pouvez pas baisser le prix. Que répondez-vous, et que faites-vous les mois suivants ?',
          },
          anchors: {
            low: { en: 'Speaks badly of the other supplier, or crosses the restaurant off the list.', fr: 'Dit du mal de l’autre fournisseur, ou raye le restaurant de la liste.' },
            middle: { en: 'Explains once more how good the cheese is.', fr: 'Explique une fois de plus que le fromage est bon.' },
            high: {
              en: 'Asks what the cheese is used for and what a portion costs, offers something that can be given, such as a smaller wheel or another delivery day, notes what was said, and names a good moment to come back.',
              fr: 'Demande à quoi sert le fromage et ce que coûte une portion, propose ce qui peut se donner, comme une meule plus petite ou un autre jour de livraison, note ce qui a été dit, et fixe un bon moment pour revenir.',
            },
          },
        },
      ],
      interviews: 5,
      decider: { name: 'Agathe Tabouret', role: { en: 'head of sales', fr: 'responsable des ventes' } },
    },
  ],
}
