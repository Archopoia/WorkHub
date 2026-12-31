import type { Text } from '@/i18n/text'
import type { FacetId } from '@/science/taxonomy'
import type { Reader } from './applicants'

/**
 * What was written at the example desk: the House's own examples in the interview questions, its
 * notes on the calls and the interviews, two decisions, and what one person answered to them.
 *
 * The notes say what was heard, because this is what a note is for. Two people do not write down
 * the same things, and sometimes one of them writes nothing.
 */

/** The questions about a situation, with an example from this work where the ready guide leaves a gap. */
export const SITUATIONS: Partial<Record<FacetId, Text>> = {
  cause: {
    en: 'A chairlift ran yesterday and does not start this morning. Three things were changed on it overnight. What do you do first, and what next?',
    fr: 'Un télésiège marchait hier et ne démarre pas ce matin. Trois choses y ont été changées pendant la nuit. Que faites-vous en premier, et ensuite ?',
  },
  sharing: {
    en: 'In the morning you learn that a brake was adjusted during the night. That changes the work of two colleagues. What do you do, and when?',
    fr: 'Le matin, vous apprenez qu’un frein a été réglé pendant la nuit. Cela change le travail de deux collègues. Que faites-vous, et quand ?',
  },
  reliability: {
    en: 'Ten minutes before you hand over the morning check, you see that one of the 31 points was skipped. What do you do?',
    fr: 'Dix minutes avant de rendre le contrôle du matin, vous voyez qu’un des 31 points a été sauté. Que faites-vous ?',
  },
}

/** What one of the two thought of one answer. */
export type Heard = readonly [value: 1 | 2 | 3 | 4 | 5, note?: Text]

/** Ten minutes on the telephone with everybody whose answers met the job, the same questions once more. All four were called by the same person. */
export const CALLS: Record<'bastien' | 'ilaria' | 'arben' | 'joao', { stops: Heard; tooLong: Heard }> = {
  bastien: {
    stops: [
      4,
      {
        en: 'I asked for what was missing in his answer: when people may get on again. Once the cause is found and the lift has run empty for an hour, he says.',
        fr: 'J’ai demandé ce qui manquait dans sa réponse : quand les gens peuvent remonter. Quand la cause est trouvée et que le télésiège a tourné une heure à vide, dit-il.',
      },
    ],
    tooLong: [4],
  },
  ilaria: {
    stops: [
      5,
      {
        en: 'The same order as on paper. This time she also says who decides that the lift may open again: not she alone.',
        fr: 'Le même ordre que par écrit. Cette fois, elle dit aussi qui décide de rouvrir : pas elle toute seule.',
      },
    ],
    tooLong: [4],
  },
  arben: {
    stops: [5],
    tooLong: [
      4,
      {
        en: 'Who checks what he connects when he is alone at night? He rings a colleague and reads it out to him.',
        fr: 'Qui contrôle ce qu’il branche quand il est seul la nuit ? Il appelle un collègue et lui lit tout à voix haute.',
      },
    ],
  },
  joao: {
    stops: [
      2,
      {
        en: 'I asked what he does when the village insists. After a quarter of an hour without a stop he would let people on again and keep watching. Nobody would know the cause yet.',
        fr: 'J’ai demandé ce qu’il fait quand la station insiste. Après un quart d’heure sans arrêt, il laisserait remonter les gens, et il surveillerait. On ne saurait toujours pas pourquoi ça s’arrêtait.',
      },
    ],
    tooLong: [
      4,
      {
        en: 'The skylight again. He now writes the hour of every fault into the book of the machine.',
        fr: 'Encore la verrière. Il note maintenant l’heure de chaque défaut dans le cahier de la machine.',
      },
    ],
  },
}

/** What Reto Boulon does at the House. Solange Loquet decides, and her role stands with the job. */
export const RETOS_ROLE: Text = { en: 'team leader, winter service', fr: 'chef d’équipe, service d’hiver' }

/** Where the interviews take place, in the words of every invitation. */
export const WHERE: Text = {
  en: 'Chemin des Poulies 7, Martigny, first floor. Ring at the red door. Afterwards we show you an engine room, so come in shoes that may get dirty.',
  fr: 'Chemin des Poulies 7, Martigny, premier étage. Sonnez à la porte rouge. Ensuite, nous vous montrons une salle des machines : venez avec des chaussures qui peuvent se salir.',
}

/** The questions of the interview, named as in the guide: two for each skill, and one for each of the three things that no quest shows. */
export type Asked = `${'cause' | 'sharing' | 'reliability'}.${'past' | 'situation'}` | `unseen.${1 | 2 | 3}`

/** The three interviews so far. Both rated every answer straight after it, each for themselves. */
export const INTERVIEWS: Record<'bastien' | 'arben' | 'ilaria', Record<Asked, Record<Reader, Heard>>> = {
  ilaria: {
    'cause.past': {
      'Solange Loquet': [
        4,
        {
          en: 'A cabin door that said it was open below minus fifteen. She warmed the contact with her hand and the message went away. Then she looked for what the cold does there.',
          fr: 'Une porte de cabine qui se disait ouverte dès moins quinze. Elle a réchauffé le contact avec la main et le message a disparu. Ensuite, elle a cherché ce que le froid fait à cet endroit.',
        },
      ],
      'Reto Boulon': [4, { en: 'It was the grease. Since then one kind for summer and one for winter.', fr: 'C’était la graisse. Depuis, une pour l’été et une pour l’hiver.' }],
    },
    'cause.situation': {
      'Solange Loquet': [
        5,
        {
          en: 'Begins with the change that is quickest to undo, and says beforehand what each result would tell her.',
          fr: 'Commence par le changement le plus rapide à annuler, et dit d’avance ce que chaque résultat lui apprendrait.',
        },
      ],
      'Reto Boulon': [4],
    },
    'sharing.past': {
      'Solange Loquet': [
        5,
        {
          en: 'The evening team cleaned a bearing, the morning team greased it again. She hung a sheet on the door, and whoever reads it signs.',
          fr: 'L’équipe du soir nettoyait un palier, celle du matin le graissait à nouveau. Elle a accroché une feuille à la porte, et la personne qui la lit signe.',
        },
      ],
      'Reto Boulon': [5, { en: 'Went to see the other team herself before she wrote to their boss.', fr: 'Est allée voir l’autre équipe elle-même avant d’écrire à leur chef.' }],
    },
    'sharing.situation': {
      'Solange Loquet': [
        5,
        {
          en: 'Rings both before they leave home, tells each what changes for them, and has them say it back.',
          fr: 'Appelle les deux avant qu’ils partent de chez eux, dit à chacun ce qui change pour lui, et le lui fait redire.',
        },
      ],
      'Reto Boulon': [5],
    },
    'reliability.past': {
      'Solange Loquet': [5],
      'Reto Boulon': [
        4,
        {
          en: 'Had promised a brake for Friday, and the part did not come. She rang on Wednesday, with two new dates.',
          fr: 'Avait promis un frein pour le vendredi, et la pièce n’arrivait pas. Elle a appelé le mercredi, avec deux nouvelles dates.',
        },
      ],
    },
    'reliability.situation': {
      'Solange Loquet': [5, { en: 'Does not hand it over. Names the point, and the minutes she needs for it.', fr: 'Ne le rend pas. Nomme le point, et les minutes qu’il lui faut.' }],
      'Reto Boulon': [5],
    },
    'unseen.1': {
      'Solange Loquet': [
        4,
        {
          en: 'Reads ours without trouble. Some signs on the hydraulic one are drawn differently in Italy. She had looked them up before she came.',
          fr: 'Lit les nôtres sans peine. Certains signes du schéma hydraulique se dessinent autrement en Italie. Elle les avait cherchés avant de venir.',
        },
      ],
      'Reto Boulon': [4],
    },
    'unseen.2': {
      'Solange Loquet': [5],
      'Reto Boulon': [
        5,
        {
          en: 'Four winters on pylons. Told us step by step how she hooks herself on, and what she does when the gloves are too thick.',
          fr: 'Quatre hivers sur les pylônes. Nous a dit étape par étape comment elle s’attache, et ce qu’elle fait quand les gants sont trop épais.',
        },
      ],
    },
    'unseen.3': {
      'Solange Loquet': [
        3,
        {
          en: 'Adjusts and measures every day. Where she works somebody else does the welding. She would like to learn it.',
          fr: 'Règle et mesure tous les jours. Là où elle travaille, quelqu’un d’autre soude. Elle aimerait l’apprendre.',
        },
      ],
      'Reto Boulon': [3],
    },
  },

  bastien: {
    'cause.past': {
      'Solange Loquet': [
        5,
        {
          en: 'Water in a switch box, only after cold nights. He put a dry sponge inside and weighed it the next morning.',
          fr: 'De l’eau dans un coffret électrique, seulement après les nuits froides. Il a mis une éponge sèche dedans et l’a pesée le lendemain matin.',
        },
      ],
      'Reto Boulon': [4, { en: 'I like the sponge. How the water got in, he only told us when we asked.', fr: 'L’éponge me plaît. Par où l’eau entrait, il ne l’a dit que quand nous avons demandé.' }],
    },
    'cause.situation': {
      'Solange Loquet': [4, { en: 'Writes down the three changes with their hour before he touches anything.', fr: 'Note les trois changements avec leur heure avant de toucher à quoi que ce soit.' }],
      'Reto Boulon': [4],
    },
    'sharing.past': {
      'Solange Loquet': [
        5,
        {
          en: 'Two shifts had two names for the same valve. He bought a pot of paint and wrote one of them on it.',
          fr: 'Deux équipes avaient deux noms pour la même vanne. Il a acheté un pot de peinture et en a écrit un dessus.',
        },
      ],
      'Reto Boulon': [5],
    },
    'sharing.situation': {
      'Solange Loquet': [5],
      'Reto Boulon': [
        4,
        {
          en: 'Calls both and asks what they were going to do first. That tells him whether they have understood.',
          fr: 'Appelle les deux et demande ce qu’ils allaient faire en premier. Il entend ainsi s’ils ont compris.',
        },
      ],
    },
    'reliability.past': {
      'Solange Loquet': [
        3,
        {
          en: 'Told the gardeners several mornings running that the heating was repaired. He says that he ought to have said “not yet”.',
          fr: 'A dit plusieurs matins de suite aux jardiniers que le chauffage était réparé. Il dit qu’il aurait dû répondre « pas encore ».',
        },
      ],
      'Reto Boulon': [3],
    },
    'reliability.situation': {
      'Solange Loquet': [4],
      'Reto Boulon': [
        3,
        {
          en: 'Would hand it over with the point marked in red and check it straight afterwards. With people on the lift by then? He thought about it and said no.',
          fr: 'Le rendrait avec le point marqué en rouge, et le contrôlerait juste après. Alors qu’il y a déjà des gens dessus ? Il a réfléchi et a dit non.',
        },
      ],
    },
    'unseen.1': {
      'Solange Loquet': [
        4,
        { en: 'Electrical ones every day. The hydraulic ones he reads with the legend beside him.', fr: 'Les schémas électriques, tous les jours. Les hydrauliques, il les lit avec la légende à côté.' },
      ],
      'Reto Boulon': [4],
    },
    'unseen.2': {
      'Solange Loquet': [4],
      'Reto Boulon': [
        5,
        { en: 'Climbs frozen waterfalls. Says himself that it is something else with a spanner in one hand.', fr: 'Grimpe des cascades de glace. Dit lui-même que c’est autre chose avec une clé dans une main.' },
      ],
    },
    'unseen.3': {
      'Solange Loquet': [4],
      'Reto Boulon': [
        4,
        {
          en: 'Repairs pumps and measures their shafts. Brought us two of his welds, a bad one and a good one, and told us what he had changed in between.',
          fr: 'Répare des pompes et mesure leurs arbres. Nous a apporté deux de ses soudures, une mauvaise et une bonne, et nous a dit ce qu’il avait changé entre les deux.',
        },
      ],
    },
  },

  arben: {
    'cause.past': {
      'Solange Loquet': [
        5,
        {
          en: 'The gas alarm in the tunnel, every Thursday around four. He ruled out the sensor, then the fans, then the traffic. It was a lorry that waited underneath with its engine running.',
          fr: 'L’alarme de gaz dans le tunnel, chaque jeudi vers seize heures. Il a écarté le capteur, puis les ventilateurs, puis le trafic. C’était un camion qui attendait dessous, moteur en marche.',
        },
      ],
      'Reto Boulon': [5, { en: 'Went back on the next two Thursdays to see that it stayed quiet.', fr: 'Y est retourné les deux jeudis suivants pour voir qu’il n’y avait plus d’alarme.' }],
    },
    'cause.situation': {
      'Solange Loquet': [
        5,
        { en: 'Wants to know what the three changes are before he goes up. Undoes one, tries, puts it back, takes the next.', fr: 'Veut savoir quels sont les trois changements avant de monter. En annule un, essaie, le remet, passe au suivant.' },
      ],
      'Reto Boulon': [4],
    },
    'sharing.past': {
      'Solange Loquet': [
        3,
        {
          en: 'Two teams each thought that the other had shut a flap. He wrote a list and put it up. He could not say whether anybody read it.',
          fr: 'Deux équipes croyaient chacune que l’autre avait fermé un clapet. Il a écrit une liste et l’a affichée. Il ne savait pas dire si quelqu’un l’avait lue.',
        },
      ],
      'Reto Boulon': [3],
    },
    'sharing.situation': {
      'Solange Loquet': [3, { en: 'Sends both a message at once. Nothing about how he would see that it has arrived.', fr: 'Envoie tout de suite un message aux deux. Rien sur la façon de voir si le message est passé.' }],
      'Reto Boulon': [4, { en: 'Also writes it at the top of the log, where the next shift looks first.', fr: 'L’écrit aussi en haut du journal, là où l’équipe suivante regarde d’abord.' }],
    },
    'reliability.past': {
      'Solange Loquet': [
        4,
        {
          en: 'The yearly check did not fit into the nights he had been given. He said so after the second night, when there was still time to add one.',
          fr: 'Le contrôle annuel ne tenait pas dans les nuits prévues. Il l’a dit après la deuxième, quand on pouvait encore en ajouter une.',
        },
      ],
      'Reto Boulon': [4],
    },
    'reliability.situation': {
      'Solange Loquet': [5, { en: 'Goes back up, and says so. “Ten minutes late is one phone call.”', fr: 'Remonte, et le dit. « Dix minutes de retard, c’est un coup de téléphone. »' }],
      'Reto Boulon': [5, { en: 'Would move that point to the beginning of the list from then on.', fr: 'Mettrait désormais ce point au début de la liste.' }],
    },
    'unseen.1': {
      'Solange Loquet': [5, { en: 'Took the diagram of our own safety line off the wall and explained it to us.', fr: 'A décroché du mur le schéma de notre propre ligne de sécurité et nous l’a expliqué.' }],
      'Reto Boulon': [5],
    },
    'unseen.2': {
      'Solange Loquet': [
        3,
        {
          en: 'Nine metres up in a tunnel, never in the wind. He says so himself, and would like to climb a pylon with us before he signs.',
          fr: 'Neuf mètres de haut dans un tunnel, jamais au vent. Il le dit lui-même, et aimerait monter sur un pylône avec nous avant de signer.',
        },
      ],
      'Reto Boulon': [3],
    },
    'unseen.3': {
      'Solange Loquet': [4],
      'Reto Boulon': [
        4,
        {
          en: 'Welds ducts and brackets, we saw photographs. Has never set a cable grip, and asked to hold one.',
          fr: 'Soude des gaines et des supports, nous avons vu des photos. N’a jamais réglé une pince de câble, et a demandé à en tenir une.',
        },
      ],
    },
  },
}

/** Two decisions in the words of the person who took them. The first was made after reading, the second after an interview. */
export const DECISIONS: Record<'loic' | 'bastien', Text> = {
  loic: {
    en: 'Thank you for writing to us, and for the car that would not start in the rain. We decided on your answer about the chairlift. You would start it again, and later change three parts at once. With us a lift stays closed until the cause is known. People sit on it high above the ground, and after three changes nobody can say which one helped. If you would like to learn this trade: every May we open our workshop for a day, and you would be welcome.',
    fr: 'Merci de nous avoir écrit, et merci pour la voiture qui ne démarrait pas sous la pluie. Nous avons décidé d’après votre réponse sur le télésiège. Vous le relanceriez, puis vous changeriez trois pièces à la fois. Chez nous, une installation reste fermée tant que la cause n’est pas connue. Des gens y sont assis, loin au-dessus du sol, et après trois changements plus personne ne peut dire lequel a aidé. Si vous avez envie d’apprendre ce métier : chaque année en mai, nous ouvrons notre atelier pendant une journée, et vous y serez le bienvenu.',
  },
  bastien: {
    en: 'Thank you for coming up to Martigny, and for the greenhouse with its wall full of dates. You look for faults the way we do: one change, one date. What does not work is the night service. One week in five you would have to be at the workshop within 40 minutes, and from Brig you need about an hour. You told us that you are staying there. The 40 minutes are in our contract with the villages, so I cannot change them. If you move one day, or if the rule does, I would like to hear from you.',
    fr: 'Merci d’être venu jusqu’à Martigny, et merci pour la serre et son mur couvert de dates. Vous cherchez les pannes comme nous : un changement, une date. Ce qui ne va pas, c’est le piquet. Une semaine sur cinq, il faut pouvoir être à l’atelier en 40 minutes, la nuit aussi, et depuis Brigue il vous faut environ une heure. Vous nous avez dit que vous y resterez. Ces 40 minutes figurent dans notre contrat avec les stations, je ne peux donc pas les changer. Si un jour vous déménagez, ou si la règle change, donnez-moi de vos nouvelles.',
  },
}

/** Loïc has read his answer and asks for somebody else to look again. */
export const SECOND_LOOK: Text = {
  en: 'You write that I would change three parts at once. I meant that only for the fourth stop, and I put it badly. Could somebody else read my answer once more? I know that I would start at the very beginning with you, and that is fine with me.',
  fr: 'Vous écrivez que je changerais trois pièces à la fois. Je pensais seulement au quatrième arrêt, et je l’ai mal dit. Est-ce que quelqu’un d’autre pourrait relire ma réponse ? Je sais que je commencerais tout au début chez vous, et cela me va.',
}
