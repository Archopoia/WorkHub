import type { Text } from '@/i18n/text'
import type { FacetId } from '@/science/taxonomy'

/**
 * Nine people who have applied for the lift job, for somebody who wants to walk round a desk before
 * they have one of their own. All nine are invented. A program plays the quest for them, and the
 * numbers below only tell it how: they are never shown, and they do not follow how somebody
 * writes, because the two do not always agree in life either.
 */
export interface ExampleApplicant {
  id: `a-example-${string}`
  name: string
  contact: `${string}@mail.example`
  /** How well the program plays for them, in the units of science/people. 0 is the middle. */
  skill: Partial<Record<FacetId, number>>
  why: Text
  /** Answers to the two questions of the job. */
  stops: Text
  tooLong: Text
  /** What they would rather talk about than say yes to, by the number of the fact of the first day, from 0. */
  talk?: Readonly<Record<number, Text>>
  /** Their own words on a card. */
  remarks?: Partial<Record<FacetId, Text>>
  /** What those who read thought of the two answers, one line for each question: value and note. */
  read: ReadonlyArray<{ by: Reader; stops: Note; tooLong: Note }>
}

export type Reader = 'Solange Loquet' | 'Reto Boulon'
export type Note = readonly [value: 1 | 2 | 3 | 4 | 5, note: Text]

/** In the order in which their applications arrived. */
export const APPLICANTS = {
  loic: {
    id: 'a-example-loic-cheville',
    name: 'Loïc Cheville',
    contact: 'loic.cheville@mail.example',
    skill: { cause: 0.9, sharing: 0.2, reliability: 0.6 },
    why: {
      en: 'I am a car mechanic and I am looking for something new. A friend told me about your company. I like the mountains and working with my hands, and I learn fast.',
      fr: 'Je suis mécanicien automobile et je cherche quelque chose de nouveau. Un ami m’a parlé de votre entreprise. J’aime la montagne et le travail manuel, et j’apprends vite.',
    },
    stops: {
      en: 'I restart it and keep an eye on it, because the screen lets me. Forty people is a lot, and they have paid. If it stops a fourth time I change the sensor, the relay and the cable, because it is usually one of those, and then it should be fine. I tell the people that it is a small technical problem and that it goes on in a moment. In the evening I tell my boss what happened.',
      fr: 'Je relance et je garde un œil dessus, puisque l’écran le permet. Quarante personnes, c’est beaucoup, et elles ont payé. Si ça s’arrête une quatrième fois, je change le capteur, le relais et le câble, parce que c’est en général l’un des trois, et ensuite ça devrait aller. Je dis aux gens que c’est un petit problème technique et que ça repart tout de suite. Le soir, je raconte à mon chef ce qui s’est passé.',
    },
    tooLong: {
      en: 'A car that did not start when it rained. The customer came back four times. I changed the battery and the starter. In the end another garage found water in a plug. Customers often forget to say important things, so now I ask more questions at the beginning.',
      fr: 'Une voiture qui ne démarrait pas quand il pleuvait. Le client est revenu quatre fois. J’ai changé la batterie et le démarreur. Finalement, un autre garage a trouvé de l’eau dans une prise. Les clients oublient souvent de dire des choses importantes, alors maintenant je pose plus de questions au début.',
    },
    read: [
      {
        by: 'Solange Loquet',
        stops: [1, { en: 'Starts it again before knowing why, and would change three parts at once.', fr: 'Relance avant de savoir pourquoi, et changerait trois pièces d’un coup.' }],
        tooLong: [2, { en: 'Asks more questions now, which is good. The search itself stays in the dark.', fr: 'Pose plus de questions maintenant, c’est bien. On n’apprend rien sur la recherche elle-même.' }],
      },
      {
        by: 'Reto Boulon',
        stops: [2, { en: 'Speaks to the queue. The village hears of it in the evening, that is too late.', fr: 'Parle à la file. La station l’apprend le soir, c’est trop tard.' }],
        tooLong: [2, { en: 'Another garage found it. I would have liked to read what he had overlooked.', fr: 'C’est un autre garage qui a trouvé. J’aurais aimé lire ce qui lui avait échappé.' }],
      },
    ],
  },
  bastien: {
    id: 'a-example-bastien-lampion',
    name: 'Bastien Lampion',
    contact: 'bastien.lampion@mail.example',
    skill: { cause: 0.7, sharing: 0.9, reliability: -0.2 },
    why: {
      en: 'I look after the greenhouses of a large gardening company near Brig: heating, pumps, two thousand sensors. It is good work, but everything happens at 24 degrees. I climb frozen waterfalls and earn my living among tomatoes.',
      fr: 'Je m’occupe des serres d’une grande entreprise horticole près de Brigue : chauffage, pompes, deux mille capteurs. C’est un bon travail, mais tout se passe à 24 degrés. Je grimpe des cascades de glace et je gagne ma vie au milieu des tomates.',
    },
    stops: {
      en: 'I close the lift and make sure nobody is left on it. The village hears it from me first, the queue from my colleague, both in the same words, so that there are not two stories. I print the log and look for what the three stops have in common. Then I walk the line from the bottom and move every plug by hand, which looks silly and finds most of it. With a fault that comes and goes I would rather let the lift run empty and wait for it, because as long as it works I can measure nothing. I give myself an hour. After that I ring somebody who knows this model better than I do.',
      fr: 'Je ferme le télésiège et je vérifie qu’il n’y a plus personne dessus. La station l’apprend d’abord par moi, la file par mon collègue, avec les mêmes mots, pour qu’il n’y ait pas deux histoires. J’imprime le journal et je cherche ce que les trois arrêts ont en commun. Puis je remonte la ligne depuis le bas en bougeant chaque connecteur à la main, ce qui a l’air bête et règle la plupart des cas. Avec un défaut qui va et vient, je préfère laisser tourner à vide et l’attendre, parce que tant que ça marche, je ne peux rien mesurer. Je me donne une heure. Après, j’appelle quelqu’un qui connaît ce modèle mieux que moi.',
    },
    tooLong: {
      en: 'The heating of greenhouse 4 went off every night around three. I came in eleven nights in a row. I had changed the burner, the thermostat and the programme, all in the first week, so I no longer knew what had done what. It was the gas supplier, who lowered the pressure at three. Since then I change one thing at a time, and I write it on the wall next to the machine, with the date.',
      fr: 'Le chauffage de la serre 4 s’arrêtait chaque nuit vers trois heures. Je suis venu onze nuits de suite. J’avais changé le brûleur, le thermostat et le programme, tout dans la première semaine, et je ne savais donc plus ce qui avait eu quel effet. C’était le fournisseur de gaz, qui baissait la pression à trois heures. Depuis, je change une chose à la fois et je l’écris au mur, à côté de la machine, avec la date.',
    },
    talk: { 2: { en: 'I live in Brig. At night it takes me about an hour.', fr: 'J’habite à Brigue. La nuit, il me faut environ une heure.' } },
    read: [
      {
        by: 'Solange Loquet',
        stops: [4, { en: 'Closed, emptied, same words for everybody. Sets a limit of an hour and says what comes after it.', fr: 'Fermé, vidé, les mêmes mots pour tout le monde. Se fixe une heure et dit ce qui vient après.' }],
        tooLong: [5, { en: 'Sees that three changes in one week were the mistake. The dates on the wall came out of it.', fr: 'Voit que l’erreur, c’étaient trois changements en une semaine. Il en est resté les dates sur le mur.' }],
      },
      {
        by: 'Reto Boulon',
        stops: [4, { en: 'Lets it run empty and waits. Does not say when people may get on again.', fr: 'Laisse tourner à vide et attend. Ne dit pas quand les gens peuvent remonter.' }],
        tooLong: [4, { en: 'One change, one date. That is how we should do it too.', fr: 'Un changement, une date. Nous devrions faire pareil.' }],
      },
    ],
  },
  ilaria: {
    id: 'a-example-ilaria-cordelette',
    name: 'Ilaria Cordelette',
    contact: 'ilaria.cordelette@mail.example',
    skill: { cause: 0.3, sharing: 1.1, reliability: 1.2 },
    why: {
      en: 'I am a mechatronics technician and I work on cable cars on the Italian side. The season there has become short, and every April we are sent home until December. I would like to do the summer work as well. That is when you learn how a lift is really made.',
      fr: 'Je suis mécatronicienne et je travaille sur des téléphériques du côté italien. La saison y est devenue courte, et chaque mois d’avril on nous renvoie chez nous jusqu’en décembre. J’aimerais faire aussi le travail d’été. C’est là qu’on apprend comment une installation est vraiment faite.',
    },
    stops: {
      en: 'I have lived through this morning, almost exactly. The message says that the line is open, it does not say where. So people get off, the lift closes, one sentence to the queue and one to the village, and a time for the next sentence. Then I cut the line in two. If the upper half stays closed while the lower one opens, I have saved myself eleven pylons. With ice I would start at the cable catchers on the shady side. With wind I would look at the contacts that can rub. I change one thing, let it run empty, and wait for twice as long as it took to stop before. If somebody insists on opening, I say no, and I say it in writing.',
      fr: 'Cette matinée, je l’ai vécue, presque à l’identique. Le message dit que la ligne est ouverte, il ne dit pas où. Donc les gens descendent, on ferme, une phrase à la file, une à la station, et l’heure de la phrase suivante. Ensuite, je coupe la ligne en deux. Si la moitié du haut reste fermée pendant que celle du bas s’ouvre, je me suis épargné onze pylônes. Avec de la glace, je commencerais par les rattrape-câbles du côté à l’ombre. Avec du vent, je regarderais les contacts qui peuvent frotter. Je change une chose, je laisse tourner à vide, et j’attends deux fois plus longtemps qu’il n’a fallu pour le dernier arrêt. Si quelqu’un insiste pour ouvrir, je dis non, et je le dis par écrit.',
    },
    tooLong: {
      en: 'An oil leak on a brake, two winters ago. I replaced the seal twice, and a week later it dripped again. I was looking at the place where the oil came out. It came from somewhere else, from a crack higher up, and ran along the pipe for a metre. My trainer made me clean everything and dust it with chalk, and after an hour there was one thin line. Now I clean before I look. It costs half an hour and I have never regretted it.',
      fr: 'Une fuite d’huile sur un frein, il y a deux hivers. J’ai changé le joint deux fois, et une semaine plus tard ça gouttait de nouveau. Je regardais l’endroit où l’huile sortait. Elle venait d’ailleurs, d’une fissure plus haut, et longeait le tuyau sur un mètre. Mon formateur m’a fait tout nettoyer et saupoudrer de craie, et au bout d’une heure il y avait une seule ligne fine. Maintenant, je nettoie avant de regarder. Ça coûte une demi-heure et je ne l’ai jamais regretté.',
    },
    talk: { 0: { en: 'My diploma is Italian. I have asked for it to be recognised and am waiting for the answer.', fr: 'Mon diplôme est italien. J’ai demandé sa reconnaissance et j’attends la réponse.' } },
    remarks: {
      cause: { en: 'I took my time to look at everything first. On a lift I would know the parts already.', fr: 'J’ai d’abord pris le temps de tout regarder. Sur un télésiège, je connaîtrais déjà les pièces.' },
    },
    read: [
      {
        by: 'Solange Loquet',
        stops: [5, { en: 'Halves the line and says what each half rules out. Gives a time for the next news.', fr: 'Coupe la ligne en deux et dit ce que chaque moitié écarte. Annonce l’heure des prochaines nouvelles.' }],
        tooLong: [4, { en: 'Clear about where the search went wrong. The chalk was her trainer’s idea, and she says so.', fr: 'Montre bien où la recherche a dévié. La craie était l’idée de son formateur, et elle le dit.' }],
      },
      {
        by: 'Reto Boulon',
        stops: [5, { en: 'Has done this before. Says no in writing.', fr: 'L’a déjà fait. Dit non par écrit.' }],
        tooLong: [5, { en: 'Cleans before she looks. That is a habit.', fr: 'Nettoie avant de regarder. Voilà une habitude.' }],
      },
    ],
  },
  aurelie: {
    id: 'a-example-aurelie-parapluie',
    name: 'Aurélie Parapluie',
    contact: 'aurelie.parapluie@mail.example',
    skill: { cause: 1, sharing: -0.3, reliability: 0.1 },
    why: {
      en: 'For five years I have repaired coffee machines for hotels. They are small power stations with a will of their own. I would like machines that carry people and not only cups, and a workplace from which you can see the weather coming.',
      fr: 'Depuis cinq ans, je répare des machines à café pour des hôtels. Ce sont de petites centrales qui n’en font qu’à leur tête. J’aimerais des machines qui transportent des gens et pas seulement des tasses, et un lieu de travail d’où l’on voit venir le temps.',
    },
    stops: {
      en: 'Nobody gets on any more, and those in the air come down. I ask my colleague to talk to the queue, because I want to look while the trace is fresh. I compare the three stops: same minute, same chair, same load. The screen speaks of the whole line, so I read the signals one by one and write down those that dropped out, even for a tenth of a second. I tell the village that it will take at least an hour. It is better to be done early than to say ten minutes six times. If I find a loose contact I repair it, and then I check the others of the same age.',
      fr: 'Plus personne ne monte, et ceux qui sont en l’air descendent. Je demande à ma collègue de parler à la file, parce que je veux regarder pendant que la trace est fraîche. Je compare les trois arrêts : même minute, même siège, même charge. L’écran parle de la ligne entière, alors je lis les signaux un par un et je note ceux qui ont lâché, même un dixième de seconde. Je dis à la station que cela prendra au moins une heure. Il vaut mieux finir plus tôt que dire six fois dix minutes. Si je trouve un contact mal serré, je le répare, puis je contrôle les autres du même âge.',
    },
    tooLong: {
      en: 'A machine in a hotel in Crans that made lukewarm coffee, only at breakfast. I went there six times, and each time it worked, because I came at ten. In the end I slept at the hotel and stood in the kitchen at seven. The dishwasher was on the same fuse. Since then I go when the fault is there, even if that is at an impossible hour.',
      fr: 'Une machine, dans un hôtel de Crans, qui faisait du café tiède, seulement au petit-déjeuner. J’y suis allée six fois, et chaque fois elle marchait, parce que j’arrivais à dix heures. J’ai fini par dormir à l’hôtel et par me poster en cuisine à sept heures. Le lave-vaisselle était sur le même fusible. Depuis, j’y vais quand la panne est là, même à une heure impossible.',
    },
    read: [],
  },
  arben: {
    id: 'a-example-arben-tournevis',
    name: 'Arben Tournevis',
    contact: 'arben.tournevis@mail.example',
    skill: { cause: 1.3, sharing: 0.1, reliability: 0.8 },
    why: {
      en: 'For eight years I looked after the ventilation of a road tunnel. Nobody thanks you for air. I do not need thanks, but I would like to see the people I do it for. My children ski on one of your lifts, rather badly.',
      fr: 'Pendant huit ans, je me suis occupé de la ventilation d’un tunnel routier. Personne ne vous remercie pour l’air. Je n’ai pas besoin de remerciements, mais j’aimerais voir les gens pour qui je le fais. Mes enfants skient sur une de vos installations, plutôt mal.',
    },
    stops: {
      en: 'Stop, empty, close. In that order and without discussion, because three times in one morning is a message. Then a call to the head of the resort with two sentences: what we know, and when I will ring again. I put a meter on the safety line at the bottom, and my colleague drives the lift at walking pace. When the line opens, we stop and see which pylon the chair has just passed. We do that until we have had the same place twice. I would look at that switch first and at the cable that goes to it, because in the tunnel it was the cable nine times out of ten. People get on again only when the lift has run for thirty minutes without opening. I write everything into the log for the evening shift.',
      fr: 'Arrêter, vider, fermer. Dans cet ordre et sans discussion, parce que trois fois dans une matinée, c’est un message. Puis un appel au responsable de la station, en deux phrases : ce que nous savons, et quand je rappelle. Je branche un appareil de mesure sur la ligne de sécurité, en bas, et mon collègue fait tourner le télésiège au pas. Quand la ligne s’ouvre, on arrête et on regarde quel pylône le siège vient de passer. On recommence jusqu’à tomber deux fois sur le même endroit. Je regarderais d’abord ce contact et le câble qui y mène, parce que dans le tunnel, neuf fois sur dix, c’était le câble. Les gens ne remontent qu’après trente minutes sans ouverture. J’écris tout dans le journal pour l’équipe du soir.',
    },
    tooLong: {
      en: 'A fan that ran backwards. I had connected it myself after a revision, two wires the wrong way round, and for nine hours I looked for the reason why the tunnel was getting warmer. I did not check my own work, because I was sure of it. Now somebody else checks what I connect, and I check what they connect. At first my colleagues found that exaggerated. Now they do it too.',
      fr: 'Un ventilateur qui tournait à l’envers. Je l’avais rebranché moi-même après une révision, deux fils inversés, et pendant neuf heures j’ai cherché pourquoi le tunnel chauffait. Je n’avais pas vérifié mon propre travail, parce que j’en étais sûr. Maintenant, quelqu’un d’autre contrôle ce que je branche, et je contrôle ce que les autres branchent. Au début, mes collègues trouvaient ça exagéré. Maintenant, ils le font aussi.',
    },
    remarks: {
      sharing: { en: 'I was interrupted twice here. Somebody was at the door.', fr: 'J’ai été interrompu deux fois ici. On a sonné à la porte.' },
    },
    read: [
      {
        by: 'Solange Loquet',
        stops: [5, { en: 'Finds the place before touching anything, and says when people may get on again.', fr: 'Trouve l’endroit avant de toucher à quoi que ce soit, et dit quand les gens peuvent remonter.' }],
        tooLong: [5, { en: 'His own two wires. A second pair of eyes ever since.', fr: 'Ses deux fils à lui. Depuis, un deuxième regard.' }],
      },
      {
        by: 'Reto Boulon',
        stops: [5, { en: 'Walking pace and a meter, until it is twice the same place. Writes it down for the evening.', fr: 'Au pas, avec un appareil de mesure, jusqu’à deux fois le même endroit. L’écrit pour le soir.' }],
        tooLong: [4, { en: 'A clear story. The new habit needs two people, on the pylon we always have them.', fr: 'Une histoire claire. La nouvelle habitude demande deux personnes, sur le pylône nous les avons toujours.' }],
      },
    ],
  },
  joao: {
    id: 'a-example-joao-manivelle',
    name: 'João Manivelle',
    contact: 'joao.manivelle@mail.example',
    skill: { cause: 0.2, sharing: 0.7, reliability: 0 },
    why: {
      en: 'I have worked at the same bench in a valve factory near Monthey for eleven years. I can do it with my eyes closed, and last winter I noticed that I had begun to. I climb in my free time, so height does not bother me. I am looking for work in which the weather has a say.',
      fr: 'Je travaille depuis onze ans au même établi, dans une usine de vannes près de Monthey. Je peux le faire les yeux fermés, et l’hiver dernier j’ai remarqué que je commençais à le faire. Je grimpe pendant mon temps libre, la hauteur ne me gêne pas. Je cherche un travail où le temps qu’il fait a son mot à dire.',
    },
    stops: {
      en: 'The same message three times is no accident. I stop, get the people off and close the barrier. Then I ask myself what has changed this morning: the sun on the pylons, the wind, the number of people. The line opens and closes by itself, so I look for something loose before I look for something broken. I would take the pylons in order, with the lift turning slowly and a colleague at the screen who calls me when it opens. The village gets a call straight away and then every half hour, also when there is nothing new.',
      fr: 'Trois fois le même message, ce n’est pas un hasard. J’arrête, je fais descendre les gens et je ferme la barrière. Puis je me demande ce qui a changé ce matin : le soleil sur les pylônes, le vent, l’affluence. La ligne s’ouvre et se ferme toute seule, je cherche donc quelque chose de mal serré avant de chercher quelque chose de cassé. Je prendrais les pylônes dans l’ordre, le télésiège tournant au ralenti, avec un collègue devant l’écran qui m’appelle dès que ça s’ouvre. La station reçoit un appel tout de suite, puis toutes les demi-heures, même quand il n’y a rien de nouveau.',
    },
    tooLong: {
      en: 'A milling machine that was four hundredths out, but only in the afternoon. I blamed the tool, then the programme, then the man on the morning shift. It was the sun. At two o’clock it came through the skylight and warmed one side of the machine. I lost about a week, and I owed a colleague an apology. Today I ask when before I ask who.',
      fr: 'Une fraiseuse décalée de quatre centièmes, mais seulement l’après-midi. J’ai accusé l’outil, puis le programme, puis le collègue du matin. C’était le soleil. À deux heures, il passait par la verrière et chauffait un côté de la machine. J’ai perdu environ une semaine, et je devais des excuses à un collègue. Aujourd’hui, je demande quand avant de demander qui.',
    },
    read: [
      {
        by: 'Solange Loquet',
        stops: [4, { en: 'Asks first what has changed since yesterday. Does not say when the lift may open again.', fr: 'Demande d’abord ce qui a changé depuis hier. Ne dit pas quand on peut rouvrir.' }],
        tooLong: [5, { en: 'Says himself that he blamed the wrong man, and what he asks first now.', fr: 'Dit lui-même qu’il a accusé la mauvaise personne, et ce qu’il demande d’abord maintenant.' }],
      },
      {
        by: 'Reto Boulon',
        stops: [4, { en: 'Turning slowly with somebody at the screen: that works. Calls the village also without news.', fr: 'Tourner au ralenti avec quelqu’un à l’écran : ça marche. Appelle la station même sans nouvelles.' }],
        tooLong: [4, { en: 'When before who. Short and clear.', fr: 'Quand avant qui. Court et clair.' }],
      },
    ],
  },
  kilian: {
    id: 'a-example-kilian-goupille',
    name: 'Kilian Goupille',
    contact: 'kilian.goupille@mail.example',
    skill: { cause: -0.2, sharing: 0.4, reliability: 0.9 },
    why: {
      en: 'I trained as an electrician and then spent two winters at the cash desk of a small ski lift, because that was the job they had. On the last day of the season the technician let me help with the cable. I went home with black hands, and since then I have wanted to do this.',
      fr: 'J’ai un CFC d’électricien, puis j’ai passé deux hivers à la caisse d’un petit téléski, parce que c’était le poste qu’ils avaient. Le dernier jour de la saison, le technicien m’a laissé l’aider avec le câble. Je suis rentré les mains noires, et depuis je veux faire ce métier.',
    },
    stops: {
      en: 'First I would look at the three stops in the log: the time, the number of the chair, the wind. If it was the same chair at the same pylon each time, I know where to climb. Meanwhile the lift carries nobody. I tell my colleague, who tells the queue, and I ring the head of the resort, so that she hears it from me and not from a guest. I would not change any part yet. When I think I have found it, I make the line open on purpose, to be sure that this is the one. Then I repair it and watch for an hour.',
      fr: 'Je regarderais d’abord les trois arrêts dans le journal : l’heure, le numéro du siège, le vent. Si c’était chaque fois le même siège au même pylône, je sais où monter. Pendant ce temps, le télésiège ne transporte personne. Je préviens ma collègue, qui prévient la file, et j’appelle la responsable de la station, pour qu’elle l’apprenne par moi et pas par un client. Je ne changerais encore aucune pièce. Quand je crois avoir trouvé, je provoque l’ouverture exprès, pour être sûr que c’est bien ce contact. Ensuite je répare, et je surveille pendant une heure.',
    },
    tooLong: {
      en: 'In the second year of my apprenticeship I looked for a short circuit in a farmhouse for three days. I measured every socket. A marten had gnawed the cable under the roof, and I had not gone up there because the ladder was at the neighbour’s. So it was not hard to find, only unpleasant to reach. Since then I begin with the place where I do not want to go.',
      fr: 'En deuxième année d’apprentissage, j’ai cherché un court-circuit dans une ferme pendant trois jours. J’ai mesuré toutes les prises. Une fouine avait rongé le câble sous le toit, et je n’y étais pas monté parce que l’échelle était chez le voisin. Ce n’était donc pas difficile à trouver, seulement pénible à atteindre. Depuis, je commence par l’endroit où je n’ai pas envie d’aller.',
    },
    talk: { 1: { en: 'My driving test is in three weeks.', fr: 'Je passe l’examen pratique dans trois semaines.' } },
    read: [
      {
        by: 'Reto Boulon',
        stops: [4, { en: 'Makes the fault happen on purpose before he calls it found. Could tell the queue how long it will take.', fr: 'Provoque la panne exprès avant de dire qu’il l’a trouvée. Pourrait dire à la file combien de temps cela prendra.' }],
        tooLong: [5, { en: 'Begins with the place where he does not want to go. That is a habit one can use on a pylon.', fr: 'Commence par l’endroit où il n’a pas envie d’aller. Une habitude utile sur un pylône.' }],
      },
    ],
  },
  mireille: {
    id: 'a-example-mireille-equerre',
    name: 'Mireille Équerre',
    contact: 'mireille.equerre@mail.example',
    skill: { cause: -0.6, sharing: 1.3, reliability: 0.3 },
    why: {
      en: 'I grew up above Martigny, and the chairlift outside our window was my alarm clock. I am a mechanic for farm machines. I like machines that have to work on one particular day: hay does not wait either.',
      fr: 'J’ai grandi au-dessus de Martigny, et le télésiège devant notre fenêtre me servait de réveil. Je suis mécanicienne en machines agricoles. J’aime les machines qui doivent marcher un jour précis : le foin n’attend pas non plus.',
    },
    stops: {
      en: 'First I stop it, and it stays stopped. My colleague goes to the queue and says that we will know more at eleven. I ring the village, so that they can send people round by the gondola. Then I follow the safety line from the engine room outwards: emergency buttons, contacts on the gates, then the pylons. I check one thing, let the lift run empty and wait. If it stops again, I know that it was not that one. I write down every test with the time, because after an hour nobody remembers what has already been ruled out. If I have nothing by noon, I ring the manufacturer, and the lift stays closed for the day.',
      fr: 'D’abord je l’arrête, et il reste arrêté. Ma collègue va voir la file et dit que nous en saurons plus à onze heures. J’appelle la station, pour qu’elle envoie les gens par la télécabine. Ensuite, je suis la ligne de sécurité depuis la salle des machines : les arrêts d’urgence, les contacts des portillons, puis les pylônes. Je contrôle une chose, je laisse tourner à vide et j’attends. Si ça s’arrête encore, je sais que ce n’était pas celle-là. Je note chaque essai avec l’heure, parce qu’au bout d’une heure plus personne ne sait ce qui est déjà écarté. Si je n’ai rien à midi, j’appelle le fabricant, et le télésiège reste fermé pour la journée.',
    },
    tooLong: {
      en: 'A baler that tied every ninth bale badly. I took the knotter apart three times in two days: the fault was in the knot, so I looked at the knot. It was the chain at the other end, one link too long, and it put everything out of time. My boss found it in ten minutes, by counting. Since then I write down how often something happens before I ask where. Every ninth time is already half the answer.',
      fr: 'Une presse à balles qui nouait mal une balle sur neuf. J’ai démonté le noueur trois fois en deux jours : le défaut était dans le nœud, alors je regardais le nœud. C’était la chaîne, à l’autre bout, avec un maillon de trop, qui décalait tout. Mon chef l’a trouvé en dix minutes, en comptant. Depuis, je note combien de fois une chose arrive avant de demander où. Une fois sur neuf, c’est déjà la moitié de la réponse.',
    },
    read: [
      {
        by: 'Solange Loquet',
        stops: [5, { en: 'Closed until found, one test at a time, each with its hour. Everybody knows when they will hear more.', fr: 'Fermé tant que ce n’est pas trouvé, un essai à la fois, chacun avec son heure. Tout le monde sait quand il en saura plus.' }],
        tooLong: [5, { en: 'Counts before she looks.', fr: 'Compte avant de regarder.' }],
      },
    ],
  },
  tsering: {
    id: 'a-example-tsering-boussole',
    name: 'Tsering Boussole',
    contact: 'tsering.boussole@mail.example',
    skill: { cause: 0.5, sharing: 0, reliability: -0.7 },
    why: {
      en: 'For six years I have repaired lifts in apartment buildings in Sion. It is the same trade in a smaller box: a safety line, a motor, somebody waiting. What I miss is being outside, and seeing the same machine again the next morning. I would like to look after a lift for years instead of meeting it once.',
      fr: 'Depuis six ans, je répare des ascenseurs dans des immeubles de Sion. C’est le même métier dans une boîte plus petite : une ligne de sécurité, un moteur, quelqu’un qui attend. Ce qui me manque, c’est d’être dehors et de revoir la même machine le lendemain matin. J’aimerais m’occuper d’une installation pendant des années au lieu de la croiser une seule fois.',
    },
    stops: {
      en: 'I do not start it a fourth time. Whoever is on the chairs comes down slowly and under watch, then the lift is closed. I tell the head of the resort: closed until I know why, next news in twenty minutes. My colleague tells the queue the same and sends people to the other lift. Then I look at which part of the safety line opened. If the screen only knows the whole line, I split it, the lower half first, and measure while my colleague moves the cable slowly. Three stops that heal by themselves sound like a contact that moves, so I begin with the pylons that get the most wind. When I have found it I repair it and let the lift run empty for a whole round. Only then do we open.',
      fr: 'Je ne relance pas une quatrième fois. Les personnes qui sont sur les sièges descendent lentement et sous surveillance, puis on ferme. Je préviens le responsable de la station : fermé tant que je ne sais pas pourquoi, prochaines nouvelles dans vingt minutes. Mon collègue dit la même chose à la file et envoie les gens vers l’autre installation. Ensuite, je regarde quelle partie de la ligne de sécurité s’est ouverte. Si l’écran ne connaît que la ligne entière, je la coupe en deux, la moitié du bas d’abord, et je mesure pendant que mon collègue fait avancer le câble lentement. Trois arrêts qui guérissent tout seuls, cela ressemble à un contact qui bouge. Je commence donc par les pylônes les plus exposés au vent. Quand j’ai trouvé, je répare et je laisse tourner à vide sur un tour complet. Seulement après, on ouvre.',
    },
    tooLong: {
      en: 'A lift that stopped on the third floor, only on Mondays. I changed the contact of the door, then the board, then the contact again. It took me four weeks. In the end it was a mop bucket. Every Monday it stood against the door on that floor. I had never asked anybody who lives there. Now, before I open my toolbox, I ask two people in the building what they have seen.',
      fr: 'Un ascenseur qui s’arrêtait au troisième étage, uniquement le lundi. J’ai changé le contact de la porte, puis la carte, puis de nouveau le contact. Cela m’a pris quatre semaines. Finalement, c’était un seau de ménage. Chaque lundi, il était posé contre la porte de cet étage. Je n’avais jamais posé la question à quelqu’un qui habite là. Maintenant, avant d’ouvrir ma caisse à outils, je demande à deux personnes de l’immeuble ce qu’elles ont vu.',
    },
    read: [],
  },
} as const satisfies Record<string, ExampleApplicant>

/** Three people who are on the road for the same job while somebody looks at its desk. */
export const PLAYERS: ReadonlyArray<Pick<ExampleApplicant, 'id' | 'name' | 'contact' | 'skill'>> = [
  { id: 'a-example-nour-poulie', name: 'Nour Poulie', contact: 'nour.poulie@mail.example', skill: { cause: 0.8, sharing: 0.3, reliability: 0.4 } },
  { id: 'a-example-emil-gasser', name: 'Emil Gasser', contact: 'emil.gasser@mail.example', skill: { cause: -0.2, sharing: 0.9, reliability: 0.7 } },
  { id: 'a-example-camille-cordier', name: 'Camille Cordier', contact: 'camille.cordier@mail.example', skill: { cause: 0.2, sharing: -0.4, reliability: 1 } },
]
