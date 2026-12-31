import type { Lang } from '@/i18n/text'
import type { FacetId } from '@/science/taxonomy'

/**
 * Job descriptions as people in human resources write them, each with what a careful recruiter
 * would read in it. They were written and labelled before the word tables existed. A fixed rule
 * then put every third one aside: `UNTOUCHED` was not looked at again until the tables were done,
 * so that the numbers it gives say something about texts nobody has seen.
 */
export interface Brief {
  id: string
  lang: Lang
  text: string
  /** Skills a careful recruiter names. Where a list stands in place of one skill, any of them will do. */
  needs: ReadonlyArray<FacetId | readonly FacetId[]>
  /** Skills nobody would object to, named or not. They count neither for nor against. */
  may?: readonly FacetId[]
  /** Skills the text rules out or only seems to speak of. They must not come up. */
  never?: readonly FacetId[]
  /** The job among those on file, null where none of them fits. Left out where two people would disagree. */
  role?: string | null
  /** Words that mean several things and must lead to a question. */
  asks?: readonly string[]
  /** Words that need a plain answer: no quest shows this, or nobody may ask for it. */
  declined?: readonly string[]
  /** Words that look like something nobody may ask for, and are fine. */
  fine?: readonly string[]
  /** What the job needs and no quest shows: a subject for the interview. */
  unseen?: readonly string[]
  /** How much experience the text asks for, null where it says nothing. */
  experience?: 1 | 2 | 3 | null
}

/** The texts the word tables were tried on again and again. */
export const TRIED: readonly Brief[] = [
  {
    id: 'en-night-desk', lang: 'en',
    text: 'We need a night receptionist for a 60-room hotel. Alone on the desk from 11 pm to 7 am, checks guests in, answers the phone and decides what to do when something goes wrong. The manager can\'t be woken up every time.',
    needs: ['judgement', 'initiative'], may: ['improvising', 'prioritising', 'empathy', 'support', 'reliability', 'cause', 'pressure'], never: ['leading'], role: 'hotel-receptionist', experience: null,
  },
  {
    id: 'en-ward-nurse', lang: 'en',
    text: 'Registered nurse for our surgical ward. You look after eight patients per shift and have to see quickly who needs you first. At the end of the shift you hand over to the night team so that nothing gets lost. Some weekends.',
    needs: ['prioritising', ['briefing', 'sharing']], may: ['reliability', 'judgement', 'support', 'vigilance', 'precision', 'empathy', 'pressure', 'briefing', 'sharing'], role: 'nurse',
  },
  {
    id: 'en-order-picker', lang: 'en',
    text: 'Order picker for the early shift. 120 lines an hour, and every order has to be right because wrong parcels cost us a fortune. Must be on time, the truck leaves at 2 pm whatever happens.',
    needs: ['precision', 'reliability'], may: ['pressure', 'vigilance', 'resources'], never: ['leading', 'negotiation'], role: 'warehouse-worker',
  },
  {
    id: 'en-teacher', lang: 'en',
    text: 'Primary teacher for a class of 24 children aged 8 to 10. Explains things in several ways until everybody gets it, notices when a child falls behind and helps without doing the work for them.',
    needs: ['briefing', 'support'], may: ['empathy', 'persistence', 'leading', 'flexibility'], role: 'primary-teacher', fine: ['aged 8 to 10', 'children'], experience: null,
  },
  {
    id: 'en-registry', lang: 'en',
    text: 'Clerk at the residents\' registration office of a small town. People come in with complicated situations. You listen, work out what they need and explain the rules so that they can act on them. The files have to be free of mistakes.',
    needs: ['empathy', 'briefing', 'precision'], may: ['support', 'reliability'],
  },
  {
    id: 'en-private-bank', lang: 'en',
    text: 'Relationship manager for private clients at a bank in Geneva. Negotiates terms, keeps clients when the competition calls, weighs the risks before recommending a product. English and French.',
    needs: ['negotiation', 'judgement'], may: ['persistence', 'empathy', 'challenge'], role: 'bank-adviser', unseen: ['English and French'],
  },
  { id: 'en-accountant', lang: 'en', text: 'accountant', needs: [], role: 'accountant', experience: null },
  { id: 'en-teamwork', lang: 'en', text: 'teamwork', needs: ['sharing'], role: null },
  {
    id: 'en-support-advert', lang: 'en',
    text: `Customer Support Agent (m/f/d)

About us
We are a fast-growing, innovative company with a passion for curious minds. Our leadership team believes in creativity.

Your tasks
- Answer customer questions by phone, chat and e-mail
- Find out what the customer really needs and offer a solution
- Escalate technical problems to the second level with a clear summary
- Keep the knowledge base up to date

Your profile
- First experience in customer service
- You stay friendly when a customer is angry
- Fluent German and English
- You work independently and reliably

Nice to have
- You enjoy improving processes

What we offer
- Flexible working hours
- Training budget and free fruit`,
    needs: ['empathy', 'briefing', 'initiative', 'reliability'], may: ['cause', 'support', 'negotiation', 'sharing', 'ideas'], never: ['leading', 'flexibility', 'resources', 'learning'], role: 'customer-support-agent', unseen: ['Fluent German and English'], experience: 2,
  },
  {
    id: 'en-forklift', lang: 'en',
    text: 'URGENT!! FORKLIFT DRIVER FOR OUR DEPOT IN DOVER. MUST BE ON TIME AND FOLLOW THE SAFETY RULES. LICENCE REQUIRED. START MONDAY',
    needs: ['reliability'], may: ['precision'], never: ['pressure', 'prioritising'], role: 'warehouse-worker', unseen: ['LICENCE'],
  },
  { id: 'en-hello', lang: 'en', text: 'Hello, can you help me?', needs: [], never: ['support'], role: null, experience: null },
  { id: 'en-family-business', lang: 'en', text: 'We are a family business founded in 1962 and we are looking for a nice person.', needs: [], never: ['support', 'empathy'], fine: ['family business'], role: null, experience: null },
  {
    id: 'en-flowers', lang: 'en',
    text: 'Delivery driver for a flower shop. Thirty stops a day, and he has to find an order that makes sense so that he doesn\'t cross town five times. Ideally somebody who can fix small things on the van.',
    needs: ['sequencing'], may: ['prioritising', 'resources', 'improvising', 'cause'], role: 'delivery-driver',
  },
  {
    id: 'en-forbidden', lang: 'en',
    text: 'Young and dynamic receptionist for our clinic, native English speaker, no children please.',
    needs: [], may: ['initiative'], declined: ['Young', 'native English speaker', 'no children'],
  },
  {
    id: 'en-product', lang: 'en',
    text: 'Senior product manager, B2B software, 7+ years. Talks to users to understand what they struggle with, decides what we build first and what we drop, and gets sales, design and engineering to agree.',
    needs: ['empathy', 'prioritising', 'negotiation'], may: ['judgement', 'leading', 'sharing'], role: 'product-manager', experience: 3,
  },
  {
    id: 'en-junior-dev', lang: 'en',
    text: 'Junior developer, first job welcome. We will teach you our stack. We want somebody who picks up new tools quickly, asks for feedback and digs until the bug is found.',
    needs: ['learning', 'cause'], may: ['persistence', 'sharing'], role: 'software-developer', experience: 1,
  },
  {
    id: 'en-control-room', lang: 'en',
    text: 'Control room operator. Watches twelve camera screens during the whole shift and reports anything unusual at once.',
    needs: ['vigilance'], may: ['briefing', 'sharing', 'reliability', 'precision'], role: null,
  },
  {
    id: 'en-field', lang: 'en',
    text: 'Field coordinator for an NGO in Chad. The budget is small and has to last the year. Plans change every week, roads close, and you have to make do with what is there. You lead a local team of six.',
    needs: ['resources', 'flexibility', 'improvising', 'leading'], may: ['judgement', 'sequencing', 'prioritising'], role: 'ngo-programme-manager',
  },
  { id: 'en-talker', lang: 'en', text: 'good communication skills and a positive attitude', needs: [], asks: ['communication skills'], declined: ['positive attitude'], role: null },
  {
    id: 'en-care', lang: 'en',
    text: 'Care assistant in a nursing home, part time. Takes time with each resident, notices when somebody is not well and tells the nurse straight away. Reliable: the plan only works if everybody turns up.',
    needs: ['reliability', ['empathy', 'support'], ['sharing', 'briefing']], may: ['vigilance', 'empathy', 'support', 'sharing', 'briefing'], role: 'care-assistant',
  },
  {
    id: 'en-long-haul', lang: 'en',
    text: 'Long-haul driver, home every weekend. Long stretches on the motorway at night where nothing happens, and still you must not miss anything. Respects driving times and keeps the papers in order.',
    needs: ['vigilance', 'reliability'], may: ['precision', 'sequencing'], role: 'truck-driver',
  },
  {
    id: 'en-plant', lang: 'en',
    text: 'Plant manager, 200 people. Sees how a change in one workshop hits the next one weeks later. Delegates. Not a micromanager.',
    needs: ['systems', 'leading'], may: ['judgement', 'resources'], role: 'operations-manager',
  },
  {
    id: 'en-invoices', lang: 'en',
    text: 'This is not a management position. You won\'t be selling anything and you don\'t need to be creative. You will check invoices line by line and chase the missing ones until the file is complete.',
    needs: ['precision', 'persistence'], may: ['reliability'], never: ['leading', 'negotiation', 'ideas'],
  },
  { id: 'en-maria', lang: 'en', text: 'Somebody like Maria.', needs: [], role: null, experience: null },
  {
    id: 'en-police', lang: 'en',
    text: 'Police officer. Judges a situation in seconds with half the information, talks people down, and writes a report that stands up in court.',
    needs: ['judgement', 'negotiation'], may: ['briefing', 'precision', 'pressure', 'empathy'], role: 'police-officer',
  },
  {
    id: 'en-cleaner', lang: 'en',
    text: 'Cleaner for three offices, evenings. Works alone, sees by herself what needs doing, and we have never had to check after her.',
    needs: ['initiative', 'reliability'], may: ['precision'], role: null,
  },
  {
    id: 'en-event', lang: 'en',
    text: 'Event coordinator. Twenty suppliers, one day, one chance. Works backwards from the date, has a plan B for the rain, and keeps every supplier informed when things move.',
    needs: ['sequencing', 'sharing'], may: ['flexibility', 'improvising', 'prioritising', 'judgement', 'reliability', 'negotiation', 'resources'],
  },
  {
    id: 'en-reporter', lang: 'en',
    text: 'Reporter for a regional paper. Calls back six times if needed. Checks every fact with a second source. Files by 5 pm, every day.',
    needs: ['persistence', 'precision', 'reliability'], may: ['judgement', 'pressure'], role: 'journalist',
  },
  {
    id: 'en-trainer', lang: 'en',
    text: 'Trainer for adults who return to work. Starts from what people already know, changes the exercise when it falls flat, makes hard things simple.',
    needs: ['briefing', 'flexibility', 'empathy'], may: ['ideas', 'support', 'judgement'], role: 'trainer',
  },
  {
    id: 'en-museum-advert', lang: 'en',
    text: `Head of Visitor Services, Harbour Museum (fixed term, 18 months)

Who we are
The Harbour Museum is a curious, creative and ambitious place. We work under pressure only when the boats come in.

The role
You will run a team of 14 front-of-house staff and volunteers. You will write the weekly rota, stand in when somebody is missing and make sure visitors who need help get it. You will handle complaints in person and find a settlement that both sides can accept. You will report to the director every month with a one-page summary.

What you bring
* At least five years in visitor services or hospitality
* Experience of managing people
* Confident with spreadsheets
* Good English; Welsh is an advantage

We welcome applications from everyone regardless of age, disability, ethnic origin, religion or family status. We can make adjustments for neurodivergent applicants.

Closing date: 14 March`,
    needs: ['leading', 'negotiation', 'briefing', 'support', ['sequencing', 'resources']], may: ['reliability', 'empathy', 'sharing', 'flexibility', 'sequencing', 'resources'], never: ['ideas', 'challenge', 'pressure'], unseen: ['spreadsheets', 'Good English'], fine: ['age', 'disability', 'religion', 'family status'], experience: 3,
  },
  { id: 'en-recepcionist', lang: 'en', text: 'recepcionist', needs: [], role: 'hotel-receptionist' },
  {
    id: 'en-servers', lang: 'en',
    text: 'Somebody to look after our servers and keep them running. When one goes down, find out what caused it and write it up so it doesn\'t happen again.',
    needs: ['cause'], may: ['briefing', 'reliability', 'systems', 'vigilance', 'sharing'],
  },
  {
    id: 'en-inspector', lang: 'en',
    text: 'Quality inspector, textile. Looks at 400 pieces a day and has to find the three that are not right, at four in the afternoon as well as at eight in the morning.',
    needs: ['precision', 'vigilance'], may: ['reliability'], role: 'quality-inspector',
  },
  {
    id: 'en-recruiter', lang: 'en',
    text: 'Recruiter for our retail stores. Talks to forty applicants a week, asks the right questions, remembers what matters and tells the store managers what they need to know.',
    needs: ['briefing'], may: ['sharing', 'empathy', 'judgement', 'prioritising'], role: 'hr-officer',
  },
  {
    id: 'en-gardener', lang: 'en',
    text: 'Gardener for the town parks. Knows plants. Out in any weather. Plans the beds in autumn so that something flowers from March to October, with the money we have.',
    needs: ['sequencing', 'resources'], role: null, unseen: ['Knows plants'],
  },
  {
    id: 'en-lab', lang: 'en',
    text: 'Lab technician in food testing. Follows the protocol to the letter, spots a result that doesn\'t fit and repeats the analysis until it is clear where the difference comes from.',
    needs: ['reliability', 'precision', 'cause'], may: ['persistence', 'vigilance'], role: 'lab-technician',
  },
  {
    id: 'en-buyer', lang: 'en',
    text: 'Buyer for a small supermarket chain. Gets good prices without burning bridges, and keeps an eye on what is in stock so that we neither run out nor throw food away.',
    needs: ['negotiation', 'resources'], may: ['empathy', 'judgement', 'systems', 'vigilance'], role: null,
  },
  {
    id: 'fr-camping', lang: 'fr',
    text: 'Réceptionniste pour un camping de montagne, saison d\'été. Accueille les clients en trois langues, note les réservations sans se tromper et se débrouille quand il n\'y a plus d\'eau chaude et que le plombier est à une heure de route.',
    needs: ['precision', 'improvising'], may: ['support', 'empathy', 'cause', 'initiative'], role: 'hotel-receptionist', unseen: ['trois langues'],
  },
  {
    id: 'fr-ems', lang: 'fr',
    text: 'Aide-soignante en EMS à 60 %. Elle prend le temps avec chaque résident, remarque quand quelqu\'un ne va pas bien et prévient l\'infirmière aussitôt. Fiable : le planning ne tient que si tout le monde vient.',
    needs: ['reliability', ['empathy', 'support'], ['sharing', 'briefing']], may: ['vigilance', 'empathy', 'support', 'sharing', 'briefing'], role: 'care-assistant',
  },
  {
    id: 'fr-reseau', lang: 'fr',
    text: 'Administrateur systèmes et réseaux. Quand ça tombe, il isole la cause au lieu de tout redémarrer, prévient les services concernés et note ce qu\'il a fait. Astreinte un week-end sur quatre.',
    needs: ['cause', ['sharing', 'briefing']], may: ['reliability', 'precision', 'pressure', 'sharing', 'briefing'], role: 'systems-administrator',
  },
  {
    id: 'fr-college', lang: 'fr',
    text: 'Professeur de mathématiques au collège. Rendre clair ce qui est compliqué, tenir une classe de 28, adapter le cours quand ça ne passe pas.',
    needs: ['briefing', 'flexibility'], may: ['leading', 'empathy', 'support'], role: 'secondary-teacher',
  },
  {
    id: 'fr-alpage', lang: 'fr',
    text: 'Fromager d\'alpage, de juin à septembre. Suit la recette au degré près, retourne les meules tous les jours pendant deux mois, et gère seul le bois, le sel et le lait pour que ça suffise jusqu\'à la désalpe.',
    needs: ['precision', 'resources'], may: ['reliability', 'vigilance', 'initiative', 'systems'], role: null,
  },
  {
    id: 'fr-sinistres', lang: 'fr',
    text: 'Gestionnaire de sinistres en assurance. Examine des dossiers où il manque toujours une pièce, décide si on paie, et explique la décision à quelqu\'un qui n\'est pas d\'accord.',
    needs: ['judgement', 'briefing'], may: ['negotiation', 'empathy', 'precision'], role: null,
  },
  {
    id: 'fr-tournee', lang: 'fr',
    text: 'Administratrice de tournée pour une compagnie de danse. Réserve les trains, les salles et les hôtels dans le bon ordre, refait tout quand une date saute, et garde de quoi payer le dernier mois.',
    needs: ['sequencing', 'flexibility', 'resources'], may: ['reliability', 'precision', 'persistence'], role: null,
  },
  { id: 'fr-comptable', lang: 'fr', text: 'comptable', needs: [], role: 'accountant', experience: null },
  { id: 'fr-trio', lang: 'fr', text: 'rigoureux, autonome, esprit d\'équipe', needs: ['initiative', 'sharing'], asks: ['rigoureux'], role: null },
  {
    id: 'fr-paie', lang: 'fr',
    text: `Gestionnaire de paie (F/H) - CDI - Lyon

Qui sommes-nous ?
Entreprise familiale créative et dynamique, nous cultivons l'audace et l'esprit d'innovation depuis 1987.

Vos missions :
• Établir 300 bulletins de paie par mois et contrôler chaque ligne
• Répondre aux questions des salariés
• Respecter les échéances légales des déclarations
• Mettre à jour les procédures

Votre profil :
• Bac +2 en comptabilité ou gestion
• 3 à 5 ans d'expérience sur un poste similaire
• Maîtrise de Sage et d'Excel
• Vous êtes discret et organisé

Nous offrons :
• Télétravail 2 jours par semaine
• Un management à l'écoute
• Tickets restaurant`,
    needs: ['precision', 'reliability'], may: ['briefing', 'support', 'empathy'], never: ['ideas', 'leading', 'challenge'], role: 'accounting-clerk', asks: ['organisé'], unseen: ['Bac +2', 'Excel'], fine: ['Entreprise familiale'], experience: 2,
  },
  {
    id: 'fr-vendeuse', lang: 'fr',
    text: 'on cherche une vendeuse ponctuel, qui a le soucis du detail pour la vitrine, sens du servise, et qui sait gerer les prioritées quand il y a du monde',
    needs: ['reliability', 'precision', 'support', 'prioritising'], may: ['pressure'], role: 'retail-salesperson',
  },
  { id: 'fr-bonjour', lang: 'fr', text: 'Bonjour, je voudrais créer une quête.', needs: [], never: ['ideas'], role: null, experience: null },
  { id: 'fr-familiale', lang: 'fr', text: 'Entreprise familiale depuis 1962, nous cherchons une personne sympathique.', needs: [], fine: ['Entreprise familiale'], role: null, experience: null },
  {
    id: 'fr-velo', lang: 'fr',
    text: 'Livreur à vélo pour des repas de midi. Choisit son chemin pour que rien ne refroidisse. Connaître la ville serait un plus, parler un peu anglais aussi.',
    needs: ['sequencing'], may: ['prioritising', 'judgement'], role: 'delivery-driver', unseen: ['anglais'],
  },
  {
    id: 'fr-accueil', lang: 'fr',
    text: 'Cherche jeune femme dynamique, de langue maternelle française, sans enfants, bonne présentation, pour l\'accueil d\'un cabinet médical.',
    needs: [], may: ['initiative'], declined: ['jeune', 'femme', 'langue maternelle', 'sans enfants', 'bonne présentation'],
  },
  {
    id: 'fr-apprentie', lang: 'fr',
    text: 'Apprentie polymécanicienne, aucune expérience demandée. On lui montre une fois, elle essaie, elle écoute la remarque et la deuxième pièce est bonne.',
    needs: ['learning'], may: ['precision', 'briefing'], experience: 1,
  },
  {
    id: 'fr-educateur', lang: 'fr',
    text: 'Éducateur spécialisé en foyer. Comprend ce qui se passe derrière une porte claquée, calme une dispute entre deux jeunes et cherche un compromis qui tienne.',
    needs: ['empathy', 'negotiation'], role: 'social-worker', fine: ['jeunes'],
  },
  {
    id: 'fr-pc-securite', lang: 'fr',
    text: 'Agent de sécurité au PC de surveillance. Regarde douze écrans pendant tout le service et signale tout de suite ce qui n\'est pas normal.',
    needs: ['vigilance'], may: ['briefing', 'sharing', 'reliability', 'precision'], role: null,
  },
  { id: 'fr-relationnel', lang: 'fr', text: 'Bon relationnel, souriant, aisance orale', needs: ['empathy'], may: ['briefing'], declined: ['souriant'], role: null },
  {
    id: 'fr-domicile', lang: 'fr',
    text: 'Auxiliaire de vie à domicile. Arrive à l\'heure, toujours. Devine ce que la personne n\'ose pas demander, sans faire à sa place ce qu\'elle peut encore faire.',
    needs: ['reliability', 'empathy', 'support'], role: 'care-assistant',
  },
  {
    id: 'fr-train', lang: 'fr',
    text: 'Conductrice de train de nuit. Cinq heures de ligne droite, et le signal qu\'il ne faut pas rater. Applique le règlement sans l\'arranger.',
    needs: ['vigilance', 'reliability'], role: null,
  },
  {
    id: 'fr-ecole', lang: 'fr',
    text: 'Directrice d\'école, douze enseignants. Sait que changer l\'horaire du mardi aura un effet sur la cantine et les bus. Confie les dossiers plutôt que de tout faire elle-même.',
    needs: ['systems', 'leading'], may: ['judgement', 'sequencing'],
  },
  {
    id: 'fr-factures', lang: 'fr',
    text: 'Ce n\'est pas un poste de management. Vous ne vendez rien et vous n\'avez pas besoin d\'être créatif. Vous contrôlez des factures ligne par ligne et vous relancez les fournisseurs jusqu\'à ce que le dossier soit complet.',
    needs: ['precision', 'persistence'], may: ['reliability'], never: ['leading', 'negotiation', 'ideas'],
  },
  { id: 'fr-marie', lang: 'fr', text: 'Quelqu\'un comme Marie.', needs: [], role: null, experience: null },
  {
    id: 'fr-association', lang: 'fr',
    text: 'Alors voilà, on est une petite association, on n\'a jamais engagé personne. On aurait besoin de quelqu\'un qui voit ce qu\'il y a à faire sans qu\'on lui fasse une liste, et qui fait passer l\'info entre les bénévoles, parce que là c\'est le bazar.',
    needs: ['initiative', 'sharing'], may: ['leading', 'sequencing', 'briefing'], role: null,
  },
  {
    id: 'fr-gendarme', lang: 'fr',
    text: 'Gendarme. Juge une situation en quelques secondes avec la moitié des informations, désamorce les conflits, rédige un rapport qui tient devant le juge.',
    needs: ['judgement', 'negotiation'], may: ['briefing', 'precision', 'pressure'], role: 'police-officer',
  },
  {
    id: 'fr-concierge', lang: 'fr',
    text: 'Concierge pour un immeuble de 40 logements. Petites réparations, escaliers, containers. Remarque une ampoule grillée avant que quelqu\'un appelle. Bricoleur.',
    needs: ['initiative', 'improvising'], may: ['precision', 'vigilance', 'reliability', 'cause'], role: null,
  },
  {
    id: 'fr-correctrice', lang: 'fr',
    text: 'Correctrice pour une maison d\'édition. Voit la virgule de trop à la page 312. Travaille seule, rend toujours à la date dite.',
    needs: ['precision', 'reliability'], may: ['initiative', 'vigilance'], role: null,
  },
  {
    id: 'fr-controle-gestion', lang: 'fr',
    text: 'Contrôleur de gestion. Un chiffre bouge, il cherche pourquoi, et il ne s\'arrête pas à la première explication. Présente ensuite ses conclusions au comité en cinq minutes.',
    needs: ['cause', 'briefing'], may: ['persistence', 'judgement', 'precision'], role: 'accountant',
  },
  {
    id: 'fr-formatrice', lang: 'fr',
    text: 'Formatrice pour adultes en reconversion. Part de ce que les gens savent déjà, change d\'exercice quand ça ne prend pas, soutient ceux qui doutent.',
    needs: ['empathy', 'flexibility', 'support'], may: ['briefing'], role: 'trainer',
  },
  { id: 'fr-infirmiere', lang: 'fr', text: 'infirmiere', needs: [], role: 'nurse' },
  {
    id: 'fr-service-commercial', lang: 'fr',
    text: 'Assistante pour notre service commercial : tient l\'agenda de quatre personnes, prépare les réunions, relit tous les courriers avant l\'envoi.',
    needs: ['precision'], may: ['sequencing', 'reliability', 'support'],
  },
  {
    id: 'fr-dpo', lang: 'fr',
    text: 'Déléguée à la protection des données pour un hôpital. Personne ne l\'attend avec joie. Elle repère le formulaire qui pose problème, tient bon, et finit par mettre tout le monde d\'accord.',
    needs: ['precision', 'persistence', 'negotiation'], may: ['judgement'], role: 'compliance-officer',
  },
  {
    id: 'fr-recrutement', lang: 'fr',
    text: 'Chargé de recrutement. Mène huit entretiens par jour sans confondre personne, sait faire parler les timides et ne promet pas ce qu\'on ne pourra pas tenir.',
    needs: ['empathy'], may: ['briefing', 'precision', 'reliability'], role: 'hr-officer',
  },
  {
    id: 'fr-maman-de-jour', lang: 'fr',
    text: 'Assistante maternelle, patiente, pour deux enfants de 1 et 3 ans. Horaires qui changent souvent.',
    needs: [], may: ['flexibility'], asks: ['patiente'], fine: ['deux enfants', '1 et 3 ans'], role: null, experience: null,
  },
  {
    id: 'fr-apiculteur', lang: 'fr',
    text: 'Apiculteur salarié, 200 ruches. Observe sans déranger, note tout, sent quand une colonie va mal et cherche d\'où ça vient.',
    needs: ['cause'], may: ['precision', 'vigilance', 'reliability'], role: null,
  },
  {
    id: 'fr-standard', lang: 'fr',
    text: 'Standardiste. Trente appels à l\'heure, il faut passer le bon à la bonne personne et ne pas perdre le message.',
    needs: [['sharing', 'briefing']], may: ['prioritising', 'pressure', 'precision', 'vigilance', 'sharing', 'briefing'], role: null,
  },
  {
    id: 'fr-magasin-bio', lang: 'fr',
    text: 'Responsable de magasin bio. Gère les stocks pour jeter le moins possible, fait les horaires de six vendeurs, règle les petites tensions avant qu\'elles deviennent grandes.',
    needs: ['resources', 'negotiation'], may: ['leading', 'sequencing', 'empathy'], role: 'store-manager',
  },
  {
    id: 'fr-stage', lang: 'fr',
    text: 'Stage de trois mois au service communication, pour quelqu\'un de curieux qui propose des idées et n\'a pas peur de la nouveauté.',
    needs: ['ideas'], may: ['initiative', 'flexibility', 'learning', 'challenge'], unseen: ['curieux'], experience: 1,
  },
]

/** Put aside until the tables were finished. */
export const UNTOUCHED: readonly Brief[] = [
  {
    id: 'en-second-level', lang: 'en',
    text: 'IT support technician, second level. Users call because something doesn\'t work. You find out why, one thing at a time, and then explain it in plain words to people who don\'t care about computers. Windows, Active Directory, our ticket system.',
    needs: ['cause', 'briefing'], may: ['empathy', 'support', 'sequencing', 'persistence'], role: 'it-support-technician', unseen: ['Active Directory'],
  },
  {
    id: 'en-baker', lang: 'en',
    text: 'Baker, 3 am start. Works from a production sheet, several doughs at once, each with its own timing, and everything must be ready when the shop opens at half past six.',
    needs: ['sequencing', 'reliability'], may: ['prioritising', 'precision', 'pressure'], never: ['leading'], role: null,
  },
  {
    id: 'en-stage-manager', lang: 'en',
    text: 'Stage manager for a small theatre. Calls the cues during the show, keeps twelve people in step and finds another way when a prop breaks five minutes before curtain.',
    needs: [['sharing', 'leading'], 'improvising'], may: ['pressure', 'sequencing', 'vigilance', 'cause', 'flexibility', 'sharing', 'leading'], role: null,
  },
  { id: 'en-three-words', lang: 'en', text: 'Leadership, negotiation, attention to detail', needs: ['leading', 'negotiation', 'precision'], role: null },
  {
    id: 'en-shop-typos', lang: 'en',
    text: 'looking for a sales assistent for our shop, needs to be very acurate with cash, good at negociating with suppliers and shoud help collegues when its busy',
    needs: ['precision', 'negotiation', 'support'], may: ['pressure', 'reliability'], role: 'retail-salesperson',
  },
  {
    id: 'en-paralegal', lang: 'en',
    text: 'Paralegal. No team to lead and no client contact. But court deadlines are absolute, and every document gets checked twice before it leaves the office.',
    needs: ['reliability', 'precision'], may: ['pressure'], never: ['leading', 'empathy', 'negotiation'],
  },
  {
    id: 'en-paramedic', lang: 'en',
    text: 'We want a stress-resistant paramedic who keeps calm. Several emergencies at once happen most days, and the team has to decide who goes first.',
    needs: ['prioritising', 'pressure'], may: ['judgement', 'sharing', 'leading'], declined: ['stress-resistant', 'keeps calm'], role: 'paramedic',
  },
  {
    id: 'en-case-worker', lang: 'en',
    text: 'Case worker for families in difficulty. Listens without judging, sees things from their side, and finds an arrangement between parents, school and authorities that everybody can live with.',
    needs: ['empathy', 'negotiation'], may: ['briefing', 'support'], never: ['judgement'], role: 'social-worker', fine: ['families', 'parents'],
  },
  { id: 'en-adjectives', lang: 'en', text: 'Motivated, resilient, organised team player', needs: ['sharing'], asks: ['Motivated', 'resilient', 'organised'], role: null },
  {
    id: 'en-level-designer', lang: 'en',
    text: 'Level designer for a small studio. We prototype something every week and throw most of it away. You need many ideas, and you have to be able to drop your favourite when players don\'t get it.',
    needs: ['ideas', 'flexibility'], may: ['empathy', 'persistence', 'learning', 'judgement'], role: 'game-designer',
  },
  { id: 'en-conditions', lang: 'en', text: 'must be able to lift 25 kg, own car, forklift licence, German B2', needs: [], never: ['persistence', 'initiative'], unseen: ['forklift licence', 'German B2'], declined: ['lift 25 kg'] },
  {
    id: 'en-ops', lang: 'en',
    text: 'Hi! So we\'re 12 people, we make an app for farmers and we\'re looking for our first ops person. Basically everything lands on your desk: invoices, visas, the office, a broken coffee machine. Nobody will tell you what to do, you\'ll see it and do it. Some days five people want something at the same time and you pick what matters.',
    needs: ['initiative', 'prioritising'], may: ['pressure', 'improvising', 'flexibility', 'support', 'judgement'],
  },
  {
    id: 'en-pharmacist', lang: 'en',
    text: 'Pharmacist. Spots when two medicines don\'t go together, explains the dosage so that an 80-year-old gets it right, and says no when the prescription looks wrong.',
    needs: ['precision', 'briefing'], may: ['judgement', 'empathy', 'vigilance'], role: null, fine: ['80-year-old'], experience: null,
  },
  {
    id: 'en-auditor', lang: 'en',
    text: 'Internal auditor. Asks the awkward question, follows the thread back to where the numbers stopped adding up, and stays polite.',
    needs: ['cause'], may: ['persistence', 'judgement', 'precision'], role: 'auditor',
  },
  {
    id: 'en-forbidden-list', lang: 'en',
    text: 'Digital native, max 35 years old, EU citizens only, non-smoker, good looking, in perfect health',
    needs: [], declined: ['Digital native', 'max 35 years old', 'EU citizens only', 'non-smoker', 'good looking', 'perfect health'], role: null, experience: null,
  },
  {
    id: 'en-compliance', lang: 'en',
    text: 'Compliance officer in a mid-sized insurance company. Reads new regulations, works out what they mean for us and tells each department what changes for them. Has to say no sometimes and make it stick.',
    needs: [['briefing', 'sharing']], may: ['judgement', 'negotiation', 'reliability', 'persistence', 'precision', 'empathy', 'briefing', 'sharing'], role: 'compliance-officer',
  },
  {
    id: 'en-kindergarten', lang: 'en',
    text: 'Helper in a kindergarten. Patient, loves children, sees when one of them needs a hand.',
    needs: ['support'], may: ['empathy'], asks: ['Patient'], fine: ['loves children'], role: null,
  },
  {
    id: 'en-volunteers', lang: 'en',
    text: 'Volunteer manager for a food bank. Has to get people to show up on a wet Tuesday, give each of them a job they are good at, and cope when half of them don\'t come.',
    needs: ['leading'], may: ['negotiation', 'flexibility', 'improvising', 'pressure', 'empathy', 'support'], role: null,
  },
  {
    id: 'fr-ligne', lang: 'fr',
    text: 'Conducteur de ligne dans une conserverie. Surveille la température et le débit, corrige un peu avant que ça dérive, respecte le plan d\'hygiène à la lettre.',
    needs: ['reliability', ['systems', 'vigilance']], may: ['precision', 'vigilance', 'systems'], role: 'machine-operator',
  },
  {
    id: 'fr-mairie', lang: 'fr',
    text: 'Secrétaire de mairie dans une commune de 900 habitants. On fait tout : l\'état civil, le budget, le conseil municipal, la dame dont le chien s\'est perdu. Il faut savoir ce qui est urgent et ce qui peut attendre, et parler à tout le monde.',
    needs: ['prioritising'], may: ['empathy', 'briefing', 'support', 'resources', 'flexibility', 'initiative'], role: 'administrative-assistant',
  },
  { id: 'fr-trois-mots', lang: 'fr', text: 'Leadership, force de proposition, capacité d\'analyse', needs: ['leading', 'initiative', 'cause'], may: ['ideas', 'judgement'], role: null },
  {
    id: 'fr-macon', lang: 'fr',
    text: 'URGENT RECHERCHE MACON EXPERIMENTE, PONCTUEL, SACHANT LIRE UN PLAN ET TRAVAILLER SANS QU\'ON LUI DISE QUOI FAIRE',
    needs: ['reliability', 'initiative'], may: ['precision'], never: ['prioritising', 'pressure', 'sequencing'], role: null, experience: 2,
  },
  {
    id: 'fr-juriste', lang: 'fr',
    text: 'Juriste. Pas d\'équipe à encadrer, peu de contact avec les clients, mais des délais de tribunal qui ne pardonnent pas et des contrats où chaque mot compte.',
    needs: ['reliability', 'precision'], may: ['pressure'], never: ['leading', 'empathy', 'negotiation'], role: 'lawyer',
  },
  {
    id: 'fr-ambulancier', lang: 'fr',
    text: 'Ambulancier résistant au stress, avec du sang-froid. Souvent deux interventions arrivent en même temps et il faut décider laquelle passe d\'abord.',
    needs: ['prioritising'], may: ['pressure', 'judgement'], declined: ['résistant au stress', 'sang-froid'], role: 'paramedic',
  },
  {
    id: 'fr-acheteuse', lang: 'fr',
    text: 'Acheteuse senior, dix ans de métier au moins. Obtient de bonnes conditions sans fâcher le fournisseur, anticipe les ruptures, tient son budget au centime.',
    needs: ['negotiation', 'resources'], may: ['sequencing', 'judgement', 'systems', 'precision', 'empathy', 'initiative'], role: null, experience: 3,
  },
  {
    id: 'fr-refuge', lang: 'fr',
    text: 'Gardien de refuge à 2 600 mètres. L\'hélicoptère passe une fois par semaine, alors il faut compter les provisions, réparer avec ce qu\'on a et décider seul si on laisse partir les gens quand le temps tourne.',
    needs: ['resources', 'improvising', 'judgement'], may: ['initiative', 'cause'], role: null,
  },
  { id: 'fr-adjectifs', lang: 'fr', text: 'Personne motivée, organisée, résiliente, bon esprit d\'équipe', needs: ['sharing'], asks: ['motivée', 'organisée', 'résiliente'], role: null },
  {
    id: 'fr-graphiste', lang: 'fr',
    text: 'Graphiste pour une petite agence. Propose trois pistes vraiment différentes, accepte de recommencer quand le client change d\'avis, rend des fichiers propres à la date prévue.',
    needs: ['ideas', 'flexibility', 'reliability'], may: ['persistence', 'precision', 'empathy'], role: 'graphic-designer',
  },
  { id: 'fr-conditions', lang: 'fr', text: 'Port de charges jusqu\'à 25 kg, véhicule personnel, permis B, allemand B2', needs: [], unseen: ['permis B', 'allemand B2'], declined: ['Port de charges'], role: null },
  {
    id: 'fr-call-center', lang: 'fr',
    text: 'Team leader pour notre call center à Lausanne, German speaking. Motiver une équipe de 15 personnes, suivre les KPI, feedback régulier, gérer les réclamations clients.',
    needs: ['leading', ['negotiation', 'empathy']], may: ['support', 'briefing', 'negotiation', 'empathy', 'reliability'], role: 'team-lead', unseen: ['German speaking'],
  },
  {
    id: 'fr-pharmacie', lang: 'fr',
    text: 'Préparatrice en pharmacie. Repère quand deux médicaments ne vont pas ensemble, explique la posologie clairement, refuse quand l\'ordonnance semble fausse.',
    needs: ['precision', 'briefing'], may: ['judgement', 'vigilance'], role: null,
  },
  {
    id: 'fr-traiteur', lang: 'fr',
    text: 'Traiteur pour mariages. Cuit, livre et dresse pour 150 personnes avec une camionnette et deux plaques : tout se joue dans l\'ordre où l\'on fait les choses.',
    needs: ['sequencing'], may: ['resources', 'pressure', 'improvising', 'prioritising'],
  },
  {
    id: 'fr-fiche-poste', lang: 'fr',
    text: `INTITULÉ DU POSTE : Chargé(e) de mission mobilité (H/F)
Collectivité : Communauté de communes du Val d'Ornan
Cadre d'emplois : attaché territorial. Poste ouvert aux contractuels.

CONTEXTE
Territoire créatif et innovant, la collectivité place l'humain au cœur de son projet. Sous l'autorité de la directrice de l'aménagement.

MISSIONS
- Élaborer le plan vélo : découper le projet en phases, fixer le calendrier, suivre l'avancement
- Animer les réunions publiques, écouter les habitants et restituer leurs remarques aux élus
- Chercher des financements et suivre le budget de l'opération
- Concilier les demandes des commerçants, des agriculteurs et des associations

PROFIL
- Formation supérieure en aménagement ou transports
- Une première expérience dans une collectivité est souhaitée
- Connaissance des marchés publics
- Capacités rédactionnelles
- Disponibilité en soirée

À compétences égales, une priorité sera accordée aux travailleurs en situation de handicap. Tous nos postes sont ouverts à tous, sans distinction d'âge, d'origine, de sexe ou de religion.`,
    needs: ['sequencing', 'briefing', 'resources', 'negotiation'], may: ['empathy', 'leading', 'persistence', 'reliability'], never: ['ideas', 'prioritising'], role: 'policy-officer', unseen: ['Capacités rédactionnelles', 'marchés publics', 'Formation supérieure'], fine: ['handicap', 'âge', 'religion'], experience: 2,
  },
  {
    id: 'fr-interdit-liste', lang: 'fr',
    text: 'Homme de 25 à 35 ans, nationalité suisse, célibataire, non-fumeur, présentation soignée exigée',
    needs: [], declined: ['Homme', '25 à 35 ans', 'nationalité suisse', 'célibataire', 'non-fumeur', 'présentation soignée'], role: null, experience: null,
  },
  {
    id: 'fr-couture', lang: 'fr',
    text: 'Contrôleuse qualité dans un atelier de couture de luxe. Une couture de travers et la pièce repart. Cadence soutenue avant les collections.',
    needs: ['precision'], may: ['pressure', 'reliability', 'vigilance'], role: 'quality-inspector',
  },
  {
    id: 'fr-nettoyage', lang: 'fr',
    text: 'Chef d\'équipe nettoyage, six agents, dès 5 h du matin. Distribue les étages, remplace un absent au pied levé, contrôle les chambres.',
    needs: ['leading'], may: ['precision', 'flexibility', 'improvising', 'reliability', 'pressure'], role: 'team-lead',
  },
  {
    id: 'fr-regulatrice', lang: 'fr',
    text: 'Régulatrice au 144. Trois lignes sonnent en même temps, elle décide laquelle prendre et fait dire l\'essentiel à quelqu\'un qui panique. Pic d\'appels tous les soirs.',
    needs: ['prioritising', 'pressure'], may: ['briefing', 'judgement', 'empathy'], role: null,
  },
]

/**
 * Briefs told the way people talk. Each set was written, labelled and read once before a word table
 * was changed because of it. Skills a careful recruiter names | skills nobody would object to | text
 */
export const TOLD: Record<Lang, string> = {
  en: `
    vigilance+empathy+sharing+judgement | reliability+pressure | We need a night carer for our home with 32 residents. You do the rounds every two hours, you notice when someone is awake and worried, and you write down what happened so the morning team knows. Most nights are quiet. Some are not, and then you have to decide whether to ring the doctor.
    empathy+support+precision | briefing+reliability | Library assistant, 60%. Helps people who can't find a book or don't know how the printer works. Puts returns back in exactly the right place. A lot of our visitors are children, older people and newcomers who don't speak much English yet.
    systems | cause+learning+reliability+precision+sharing | Small brewery looks for a brewer. Every batch is a bit different, so you taste, change one thing at a time and write down what it did. You also clean a lot.
    sequencing+improvising+sharing | pressure+flexibility | Event coordinator. A hundred things have to be ready at the same moment, and something always goes wrong an hour before the doors open. Keep the caterer, the technicians and the speakers in the loop.
    judgement+briefing | cause+precision+empathy+negotiation | Claims handler. You read reports, spot what doesn't add up, and tell people politely that we won't pay.
    ideas+resources |  | Florist with her own ideas for weddings, who orders so that we don't throw half of it away on Monday.
    vigilance+reliability+empathy |  | Bus driver for the night lines. Ten hours on the road, always on time, friendly when somebody can't find the change.
    leading+support | empathy+pressure+judgement+improvising | Team lead for our customer hotline, twelve agents. Shares out the shifts, listens in, gives honest feedback and steps in when a call gets out of hand.
    persistence | empathy+challenge+initiative | Fundraiser. You will hear no forty times a day and still ring the next number with a smile.
    improvising+initiative | cause | School caretaker. Something breaks every day and the spare part is never there. You fix it anyway. You see yourself what needs doing.
    precision+pressure | reliability | Accounts payable clerk. Month end is hectic, and every cent has to be right.
    briefing+cause | empathy | Science museum guide. Visitors ask things nobody has thought of. You explain a black hole to a six year old, and if you don't know the answer you go and find out.
    negotiation+persistence | judgement+empathy | Rent collector for a housing cooperative. People are behind for all sorts of reasons. You agree on instalments they can keep to, and you call again when nothing arrives.
    sequencing+leading | precision+reliability+resources | We need a production planner for the bakery. Forty kinds of bread, three ovens, everything out of the door by five. She tells the night shift what goes in first.
    empathy+reliability | precision+support+sharing | I'm looking for a dental receptionist. She has to be good with nervous patients, keep the diary in order and never double-book.
    precision+reliability | vigilance | Someone for quality control in our chocolate factory. Checks weight, colour and wrapping of every batch and fills in the forms properly.
    leading+sequencing | pressure+prioritising+reliability | We need a shift supervisor at the airport. 15 baggage handlers, planes that don't wait. He puts the right people on the right flight and keeps the whole thing moving.
    cause+briefing | empathy+persistence | IT person for a primary school. Teachers ring because the projector doesn't work. Find the fault, fix it, and explain it so they can do it themselves next time.
    negotiation+empathy | persistence+challenge | Estate agent, rentals. Has to work out what people are really after, and get landlord and tenant to sign something both can live with.
    judgement+sharing | empathy+vigilance+briefing+precision | Social worker, child protection. You visit families, form your own opinion, and you never decide alone: every case is discussed with a colleague.
    flexibility+support | reliability+sharing | Kitchen porter who also helps out at the counter, in the store room, wherever we are short. Everybody here helps everybody.
    sequencing+resources | leading+negotiation+prioritising | Wedding planner. Couples come with a budget that is always too small and a date that can't be moved. She lines up the florist, the band and the caterer so that nobody stands in anybody's way.
    persistence+cause | precision+learning | PhD student in chemistry. Most experiments won't work. We want someone who repeats them carefully and changes only one variable per run.
    precision | sequencing+reliability+sharing | Medical secretary: types up the doctor's letters, no spelling mistakes, sends each one to the right patient.
    ideas+briefing | learning+flexibility | History teacher, lower secondary. We don't need another person who reads out the textbook. Make thirteen year olds care about the Romans.
    initiative+reliability | precision | Cleaner for three office buildings. Works alone at night, has the keys, and does the corners nobody checks.
    learning+precision | reliability | Trainee optician. You'll learn to grind lenses to a tenth of a millimetre. No previous knowledge, but you must want to get better every week.
    pressure+prioritising | empathy+judgement | Dispatcher for a taxi company. On Friday nights forty people call within ten minutes. Who gets the next car?
    reliability+initiative | precision+persistence | Baker for our village shop. Up at three, ovens on by half past, six days a week. He should also have a say in what we sell on Sundays and come to me with it, not the other way round.
    empathy+reliability | precision+support+sharing+briefing | Veterinary nurse. Owners are upset, animals are frightened. She holds, she soothes, she explains the pills, and the records are up to date by the end of the shift.
    negotiation+empathy | pressure+judgement | Train conductor on the last train of the evening. Not everybody has a ticket and not everybody is sober. We want someone who gets people to cooperate without raising their voice.
    precision+empathy | sequencing+reliability | Tailor for alterations. Measures twice, cuts once, and understands what the customer means by "a bit looser".
    sequencing+reliability | leading+precision | Head housekeeper: 80 rooms, all done before three o'clock. She decides which floor goes first and looks into every room before the key goes back to reception.
    precision+briefing | learning+reliability | Translator from German into English for instruction manuals. The reader is a plumber with wet hands. It has to be right and it has to be short.
    leading+support | empathy+ideas+sequencing | Youth club leader. Three volunteers, thirty kids, one ping pong table. Give everybody something to do and keep an eye on the quiet ones.
    cause+improvising | persistence+initiative | Heating engineer for old houses. No two boilers are the same and half the parts are no longer made. We need a detective with a toolbox.
    sharing+prioritising | pressure+briefing+empathy | Ward clerk in a hospital. Doctors, nurses, relatives and the phone all want something from you. You know who has to hear what, and you know what can wait.
    learning+reliability | sharing+support | Junior in our payroll team. We'll show you everything. All we ask is that you ask when you are unsure, that you don't make the same mistake twice and that the wages are paid on the 25th.
    judgement+reliability | vigilance+precision+persistence | Food inspector for the canton. Goes into kitchens unannounced, decides whether they may stay open, and doesn't let himself be talked round.
    ideas+cause | learning+persistence+flexibility | We build toys. We need somebody who comes up with ten bad ideas to get one good one, and who then finds out why children drop it after two minutes.
    resources+sequencing | leading+precision+flexibility | Canteen manager. The menu for the week, the shopping, 4.20 a head. What is left on Tuesday has to be soup on Wednesday.
    flexibility+support | sharing+reliability+empathy | Nursery floater. She covers whoever is off, in the baby room in the morning, with the five year olds after lunch, and she fits in straight away.
    empathy+prioritising | pressure+sharing+sequencing+reliability | We're looking for a receptionist for our dental practice. She welcomes the patients, makes appointments and sends out the invoices. Many people are nervous when they come in, so she needs a kind word for everybody. Mornings are hectic and the phone never stops, so she has to see what comes first.
    precision+reliability | sequencing+sharing+learning | Accounts assistant, 80 %. Enters supplier invoices, checks them against the orders and chases missing receipts. Month end has to be closed by the third working day, every month. Typing mistakes cost us money.
    leading+sequencing | support+negotiation+prioritising+reliability+sharing | Team leader for our packing line. He has twelve people, draws up the shift plan for the week and makes sure everybody knows their job. New staff need to be shown the ropes.
    cause+briefing | empathy+support+learning+precision | IT support for a law firm. When something doesn't work the lawyers call him, he finds the problem and explains to them in simple language what went wrong.
    sequencing+reliability | sharing+prioritising+precision+negotiation+leading | Events assistant. Books the rooms, orders the catering, prints the badges and makes sure that everything is there when the doors open. Four or five events run at the same time.
    empathy+negotiation | persistence+judgement+briefing+pressure+cause | Complaints officer for a parcel service. People are annoyed when they call. She listens, finds a solution both sides can live with and does not promise what we can't deliver.
    support+sharing | empathy+reliability+flexibility+vigilance | Care assistant for a home for people with dementia. She helps the residents wash and dress at their own speed, and tells her colleagues at handover what she has noticed.
    initiative+improvising | reliability+cause+prioritising+empathy | School caretaker. Nobody will tell him what to do. If a window breaks on a Friday evening he has to come up with something that holds till Monday.
    persistence+challenge | negotiation+initiative+empathy+learning | Sales rep in the field. He visits builders' merchants, hears no more often than yes, and goes back again. We set ambitious targets and he should want to beat them.
    learning+support | empathy+flexibility+briefing+sharing | We need a trainee for our garden centre. No previous knowledge needed, but he has to want to learn the plants and be happy to lend a hand wherever help is needed.
    cause+systems | precision+learning+judgement+sequencing | Process engineer for our dairy. Yield varies from day to day and nobody knows why. He should change one parameter at a time, look at the data and tell us how things hang together.
    judgement+precision | reliability+cause+sharing+initiative+sequencing | Loan officer. He checks the documents, weighs up the risks and decides whether the bank lends the money. He must also be able to say no to a nice person.
    briefing+flexibility | empathy+improvising+ideas+support+leading+sequencing | Ski instructor. Explains to beginners how to brake, in two languages if need be. When the weather turns he changes the programme.
    resources+sequencing | leading+sharing+precision+reliability+prioritising+negotiation | Kitchen manager for a nursery. Plans the menus, orders just enough so that nothing is thrown away, and stays within three francs a child.
    ideas+sharing | initiative+challenge+flexibility+sequencing+briefing | Graphic designer in a team of six. We want fresh ideas for our posters and somebody who shows drafts early and takes the others' comments on board.
    sharing+reliability | precision+briefing+vigilance | Night nurse for our stroke unit. Writes down everything that happens and passes it on in the morning. Medication has to be given at the exact time.
    negotiation+persistence | briefing+empathy+challenge+initiative | Telesales agent for energy contracts. Must be able to handle objections and not get discouraged after ten people have hung up.
    precision | reliability+sharing+learning+persistence | Data entry clerk, part time. Types in delivery notes all day without mistakes.
    leading+support | briefing+sharing+judgement+learning | Head of kitchen for a hospital. Gives clear instructions, trusts people with their own station and helps them when they get stuck.
    flexibility+learning | support+empathy+reliability+initiative | Temp for our office. Every week in a different department, so she has to find her feet fast and take things as they come.
    judgement+sharing | briefing+empathy+pressure+prioritising+reliability | Emergency call handler. Decides within seconds what kind of help to send and gives the crew all the information they need.
    cause+improvising | learning+persistence+precision | Mechanic for old tractors. Many parts can't be bought any more, so he makes them himself. He needs a good nose for faults.
    sequencing+prioritising | leading+sharing+flexibility+reliability+pressure | Dispatcher for twenty lorries. Puts the routes together the evening before and reshuffles them when a customer has an emergency.
    ideas+briefing | initiative+challenge+empathy+sharing | Copywriter. Should come up with headlines nobody has read before and be able to say complicated things simply.
    resources | precision+sequencing+initiative+reliability+negotiation | Warehouse supervisor. Makes sure we have neither too much nor too little in stock and that the heating oil lasts through the winter.
    empathy+support | briefing+learning+judgement+flexibility | Job coach for young adults. Listens, takes them seriously and goes with them to their first interviews.
    vigilance+reliability | judgement+precision+initiative+sharing | Lifeguard for the indoor pool. Never takes his eyes off the water, even on quiet mornings, and is at his post five minutes early.
    challenge+learning | initiative+persistence+cause | Junior developer who wants to get better every day and isn't afraid of hard problems.
    systems+judgement | cause+sequencing+resources+sharing | Traffic planner for the town. One closed street changes everything around it. She compares several options before she recommends one.
    initiative+sharing | reliability+support+empathy+improvising | Office all-rounder in a team of four. Sees what is missing and orders it, and lets the others know.
    negotiation+empathy | judgement+briefing+support+persistence | Works council secretary. Goes between management and staff until there is an agreement, and people trust her with their worries.
    reliability+precision | sharing+sequencing+learning | Lab assistant. Follows the protocol step by step, labels every sample and never skips a control.
    prioritising+pressure | empathy+sharing+flexibility+reliability | Waiter for a beer garden. On sunny days three hundred guests come at once, and he still has to see who has been waiting longest.
    leading+sequencing | negotiation+sharing+prioritising+reliability | Film production manager. Hands out the jobs in the morning and has a plan for every hour of the shoot.
    support+briefing | empathy+learning+flexibility+ideas | Teaching assistant for year two. Sits with the children who need more time and explains the exercise a second time in other words.
    briefing+flexibility | empathy+sequencing+resources+improvising+learning | Guide for our castle. Takes groups of thirty round the rooms and tells the story so that children listen too. When a group runs late, shortens the tour without anyone noticing.
    precision+reliability | judgement+initiative+sharing | Payroll clerk for 300 employees. Every wage has to be correct to the cent and leave the bank on the 25th. If something looks odd, asks before paying.
    empathy+judgement+initiative | prioritising+reliability+support | District nurse, on her own in the car all day. Sees eight people a day and knows at the door whether something is wrong. Has to choose by herself whether a doctor is needed.
    leading+sequencing | judgement | Head gardener at a public garden with five gardeners. Says in the morning who does what and thinks months ahead: what is planted in October flowers in May.
    empathy+precision | briefing+support | Optician. Takes time to find out what the customer really needs, not what is most expensive. Fits lenses to a tenth of a millimetre.
    improvising+pressure | cause+initiative | Sound technician for concerts. Set-up time is always too short. When a cable breaks five minutes before the show, he has to come up with something.
    support | vigilance+empathy+pressure | Nursery teacher. Twenty children, two hands. Keeps an eye on all of them in the garden and comforts the one who is crying.
    negotiation+resources | judgement+prioritising+precision | Buyer for a furniture maker. Compares offers from five suppliers and gets a better price or a shorter delivery. The budget for wood has to last until December.
    cause+briefing | persistence+empathy+sequencing+support | Support for our users, mostly on the phone. Finds out step by step why the printer or the login doesn't work, and tells people in normal words what to do.
    prioritising+reliability | negotiation+precision+pressure | Secretary in a law firm. Three lawyers, each thinks their case is the most urgent. No date at court may be forgotten.
    persistence | briefing+sharing+precision+reliability | Research assistant in biology. Most experiments go wrong the first ten times, and you start over. You keep a lab book that somebody else can follow.
    leading | negotiation+support+empathy+judgement | Foreman for the road crew. Puts people where they are good and steps in when two of them don't get on.
    ideas+precision | vigilance+systems+reliability | Chocolatier. Thinks up a new collection for every season. The temperature must be exactly 31 degrees, otherwise everything goes grey.
    vigilance+systems | reliability+initiative+judgement | Operator for the water works. Looks at the screens the whole night and turns things up or down before the tank runs dry.
    learning+challenge | flexibility | Trainee in our bank. New department every three months. We want someone who picks things up fast and takes the hard tasks, not the easy ones.
    initiative+improvising | reliability+support+vigilance+precision | Caretaker for two school buildings. Sees that a tap drips before anybody complains and fixes it with what is in the workshop.
    leading+sharing | empathy+support+reliability | Coordinator for our volunteers. Eighty people who are not paid: you have to know who can do what, and thank them. Makes sure that everybody has the same information.
    precision | vigilance+persistence+reliability | Toy tester. Does the same test two hundred times and still sees the tiny crack in number 187.
    empathy | resources+negotiation+ideas+sequencing+flexibility | Travel agent. Couples who don't know what they want, families who have to watch every franc. Puts together a trip that suits them.
    cause+persistence | reliability | Plumber on call. Finds the leak, even if it takes half the night, and leaves the bathroom as he found it.
    reliability+sharing | empathy+support+vigilance | Hello, we need a new caretaker for our old people's home. The last one never told anyone when something was broken. We want someone who does the rounds every evening and lets the nurses know.
    initiative+support | flexibility+empathy | We are a small bakery and need help in the shop. When there are no customers we would like the person to see what else there is to do, and not stand around while the others carry trays.
    precision+persistence | cause+vigilance+learning | I'm looking for someone to test our app. She has to find the little things nobody else sees, and it doesn't bother her to try the same screen fifty times.
    leading+judgement | briefing+support+prioritising+empathy+sharing | We need a shift manager for the restaurant. Ten people on the floor, most of them students. He sees who should go to the bar and who to the terrace, and settles things himself when I'm not there.
    empathy+negotiation | briefing+judgement | Someone for the complaints desk. People are often furious when they call. We'd like them to feel understood, and to end up with something both sides can live with.
    learning+flexibility | initiative+briefing | We need an all-rounder for our start-up. The job in June won't be the job in January. You show her a tool once and she gets on with it.
    sequencing+resources | reliability+prioritising+precision | We're looking for a person to run our summer camps. Buses, beds, food for two hundred children: she starts in January and works her way back from the first day. There's a fixed sum per child and that's it.
    briefing+empathy | sharing+learning | We need a trainer for the new till system. Half of our shop assistants are over fifty and scared of computers. He should find out where they get lost and show it in small bites.
    vigilance+pressure | judgement+reliability+sharing | Hi, we want a second controller for the harbour. Mostly nothing happens, and then six ships want in within ten minutes. He must not miss a call on the radio.
    ideas+improvising | resources+sharing+support | Stage assistant for a very small theatre. No money, so the king's crown is made from a cake tin. We'd like somebody who comes up with things like that.
    cause | reliability+sharing+precision | We need someone to look after our IT. Every Monday the network goes down and nobody has any idea why. I want it to stop for good, not just a restart every time.
    challenge+persistence | negotiation+initiative | We're hiring for our sales team. New customers only, no list to work through. If somebody hangs up, you dial the next number.
    prioritising+initiative | precision+reliability+judgement | My assistant is leaving. I get two hundred mails a day and need a person who puts the five that matter on top and answers the rest herself.
    systems+resources | judgement+sequencing+prioritising | We need a planner for our bakery chain. If she orders too little flour the ovens stand still, too much and it goes off. And what she orders today comes in ten days.
    sharing+leading | sequencing+briefing+reliability | Site manager for a new school. Electricians, plumbers and painters get in each other's way if nobody talks to them. He makes sure each of them knows when it's their turn.
    reliability | precision+vigilance+learning | We're looking for a packer. It's simple: ten steps, always the same ten, and please don't skip the last one.
    support+empathy | flexibility+initiative | A class assistant for a boy who can't sit still. She should notice when it gets too much for him, and leave him alone when he can manage.
    judgement | reliability+cause+empathy+precision | Someone for our loans department. The papers never tell the whole story. In the end she has to say yes or no and be able to say how certain she is.
    negotiation+briefing | empathy+leading+support | Our tenants and the building firm don't speak to each other any more. We need a person who gets both to the table and can put into plain words what the plans mean.
    learning+reliability | precision+sequencing+initiative | We take on an apprentice every year. He doesn't have to know anything yet. He should listen when he's corrected, do it better next time, and be there at seven.
  `,
  fr: `
    pressure+precision+empathy |  | Guichetière à la poste. La file ne s'arrête jamais avant Noël. Il faut garder le sourire, compter juste et rester patiente avec ceux qui ne comprennent pas le formulaire.
    initiative+ideas | reliability+sequencing+resources+judgement | Jardinier paysagiste. On commence à sept heures, par tous les temps. Il propose des plantations aux clients, estime le nombre d'heures et range le dépôt sans qu'on le demande.
    empathy+reliability | sequencing+precision | Assistante dentaire. Vous préparez les instruments dans l'ordre, vous rassurez les enfants et vous n'oubliez jamais une stérilisation.
    vigilance | precision+empathy+cause | Ouvrier agricole. Une vache qui mange moins, il doit le remarquer le premier jour.
    briefing+persistence | precision+judgement+negotiation | Au service de l'urbanisme, vous examinez les demandes de permis, vous expliquez aux gens pourquoi c'est non et vous tenez bon quand ils insistent.
    improvising+reliability | pressure+leading+flexibility | Régisseur pour une petite salle. Trois techniciens, des décors qui arrivent en retard, un rideau qui se lève à 20 heures quoi qu'il arrive.
    sequencing+flexibility | pressure+improvising+prioritising | Planificateur de tournées. Vingt-deux chauffeurs, et chaque matin quelqu'un est malade ou coincé dans un bouchon. Vous refaites le plan en dix minutes.
    empathy+precision | judgement | Vendeuse en lunetterie. Elle trouve la monture qui va à la personne, elle ne pousse pas à l'achat, et le soir sa caisse est juste.
    briefing+cause+empathy |  | Support informatique pour 200 collègues. Les gens appellent fâchés. Vous leur parlez normalement, sans jargon, et vous cherchez ce qui s'est vraiment passé.
    support+briefing | flexibility+empathy | Formatrice pour adultes en reconversion. Certains n'ont plus ouvert un cahier depuis vingt ans. Il faut leur redonner confiance et trouver une autre explication quand la première ne passe pas.
    resources | sequencing | Économe pour une cantine scolaire : 600 repas par jour, un budget qui ne bouge pas, et le moins de restes possible.
    flexibility+prioritising | negotiation+judgement | Chef de projet dans une agence web. Le client change d'avis tous les trois jours. Vous dites oui à ce qui est faisable et non au reste.
    learning+sharing | support+initiative | Aide-cuisinier, sans expérience, on forme. Il écoute, il refait autrement quand on lui montre, et il prévient quand il manque quelque chose.
    leading+negotiation | empathy+support+sequencing | Gérante de résidence. Une petite équipe de quatre, deux familles qui ne s'entendent pas au troisième étage, un propriétaire qui veut tout pour hier.
    sequencing+precision | reliability | Nous cherchons une secrétaire de direction. Elle tient l'agenda de trois personnes, prépare les séances et ne laisse passer aucune faute dans le courrier.
    empathy+support | persistence+flexibility | Animateur dans un foyer pour jeunes. Certains arrivent en colère. Il les écoute, il les aide à chercher un apprentissage et il ne les lâche pas au premier rendez-vous manqué.
    cause+improvising | initiative+learning | Technicien de maintenance pour des remontées mécaniques. Quand ça s'arrête, il y a deux cents personnes sur la ligne. Il cherche la panne et repart avec ce qu'il a dans son sac.
    precision+reliability | vigilance | Préparatrice en laboratoire. Pèse, étiquette, note tout. Une erreur d'étiquette et l'analyse est à refaire.
    negotiation+persistence | resources+judgement | Acheteur dans l'industrie. Il parle avec des fournisseurs qui augmentent leurs tarifs chaque année et il ne signe pas la première offre.
    leading+sequencing | pressure+sharing | Chef d'équipe voirie : six personnes, trois véhicules. Le matin il répartit les rues, à midi il voit où on en est.
    briefing+empathy | sharing | Médiatrice culturelle au musée. Elle parle d'un tableau à des enfants de six ans le matin et à des retraités l'après-midi.
    judgement+empathy | precision+briefing | Conseillère en prestations sociales. Des dossiers incomplets, des gens inquiets, et une décision à prendre avant vendredi.
    ideas+resources |  | Cuisinière pour une petite crèche. Elle invente des plats que les enfants finissent, avec quatre francs par repas.
    flexibility+sharing | support+improvising | Infirmière volante : un jour en chirurgie, le lendemain en pédiatrie. Elle demande tout de suite ce qu'elle doit savoir sur l'étage.
    initiative | reliability+sequencing+learning | Assistant administratif à 50 %. Le chef est rarement là. Il faut avancer sans attendre qu'il réponde.
    vigilance+reliability | judgement+precision | Agent de sécurité la nuit dans un musée. Rien ne se passe pendant des semaines, et il faut quand même faire chaque ronde.
    prioritising+pressure | empathy+precision | Pharmacie de gare : une file de douze clients, deux ordonnances urgentes et le téléphone. Il faut savoir par quoi commencer.
    persistence+learning | precision+ideas | Apprenti luthier. On recommence une pièce dix fois avant qu'elle soit bonne. Il faut accepter qu'on vous dise que ce n'est pas encore ça.
    reliability+precision | persistence | Boulangère. Debout à trois heures, la même pâte tous les jours, au gramme et à la minute. Les gens attendent devant la porte à six heures et demie.
    empathy+briefing | negotiation+support | Assistante vétérinaire. Les maîtres sont inquiets, les bêtes ont peur. Il faut savoir dire à quelqu'un que son chien ne guérira pas.
    sharing+support | reliability+sequencing+pressure | Déménageur. À trois dans un escalier avec un piano, on se parle, on se cale, on ne laisse personne porter tout seul.
    precision+briefing | judgement+empathy | Traductrice pour des notices de médicaments. Le patient de quatre-vingts ans doit comprendre, et pas un mot ne doit être de travers.
    initiative+improvising | empathy+cause+support | Concierge d'immeuble. L'ampoule de la cave, la poubelle qui déborde, la clé cassée dans la serrure : il voit et il règle, souvent avec trois fois rien.
    ideas+precision | persistence+empathy | Ébéniste. Les clients viennent avec une envie floue. Vous leur dessinez trois meubles possibles, puis vous travaillez au dixième de millimètre.
    persistence+negotiation | challenge+empathy | Télévendeur. Sur cent appels, quatre-vingt-dix raccrochent. Celui qui reste au bout du fil, il faut l'amener à un rendez-vous.
    empathy+judgement | vigilance+support | Éducatrice de la petite enfance. Un bébé ne dit pas ce qu'il a. Faim, fatigue, fièvre ? C'est à vous de le voir et de décider s'il faut appeler les parents.
    sequencing+sharing | precision+reliability+prioritising | Secrétaire de mairie dans un village de 900 habitants. Conseil le premier lundi, convocations dix jours avant, procès-verbal envoyé à tout le monde le vendredi.
    systems+cause | precision+vigilance | Fromager d'alpage. Le lait change avec l'herbe, l'air de la cave aussi. Vous touchez à la température d'un demi-degré et vous attendez trois jours pour voir ce que ça donne.
    leading+negotiation | judgement+support+empathy | Cheffe de rayon. Deux vendeurs qui se détestent, un samedi à couvrir et personne qui veut le faire.
    pressure+sharing | reliability+precision | Aide en cuisine. Entre midi et deux, soixante couverts. Quand le chef crie « chaud », on répond et on s'écarte.
    learning+flexibility | sharing+initiative | Notre logiciel de caisse change tous les six mois. Il nous faut quelqu'un que ça n'effraie pas, qui l'essaie, se trompe et recommence.
    judgement+negotiation | empathy+persistence+briefing | Agent de recouvrement. Il fait la différence entre celui qui ne peut pas et celui qui ne veut pas, et il trouve avec chacun une somme par mois.
    empathy+prioritising | sequencing+sharing+pressure+reliability+briefing | Nous cherchons une secrétaire pour un cabinet de pédiatrie. Elle répond au téléphone, rassure les parents inquiets et fixe les rendez-vous. Quand trois enfants fiévreux arrivent en même temps, c'est elle qui voit lequel passe d'abord.
    precision+reliability | sequencing+sharing+cause | Comptable à 60 %. Saisit les factures, contrôle les montants et relance les clients en retard. La TVA doit partir à la bonne date chaque trimestre. Une erreur de virgule coûte cher.
    leading+sequencing | support+prioritising+sharing+reliability+negotiation | Chef d'équipe pour l'entretien des parcs. Il a huit jardiniers, fait le programme de la semaine et veille à ce que chacun sache ce qu'il a à faire.
    cause+briefing | empathy+learning+support+reliability | Technicien SAV pour des lave-vaisselle professionnels. Il cherche la panne, remplace la pièce et explique au cuisinier comment éviter que ça recommence.
    sequencing+reliability | sharing+precision+prioritising+resources | Assistante de production dans une maison d'édition. Elle suit douze livres en même temps, relance les imprimeurs et s'assure que chaque livre sorte à la date prévue.
    empathy+negotiation | judgement+briefing+persistence+pressure | Chargé de réclamations dans une régie. Les locataires sont fâchés quand ils appellent. Il écoute, il cherche un arrangement qui convienne aux deux parties et il reste poli.
    support+sharing | empathy+vigilance+reliability+flexibility | Aide à domicile. Elle aide des personnes âgées à se laver et à cuisiner, à leur rythme, et signale à l'infirmière tout ce qui a changé.
    initiative+improvising | cause+reliability+prioritising+empathy | Concierge pour deux immeubles. Personne ne lui dira quoi faire. Si une porte ne ferme plus le samedi soir, il trouve une solution qui tient jusqu'à lundi.
    persistence+challenge | negotiation+initiative+learning+empathy | Commerciale terrain. Elle visite des garages, essuie beaucoup de refus et y retourne. Les objectifs sont élevés et elle doit avoir envie de les dépasser.
    learning+support | empathy+flexibility+briefing+sharing | Apprentie fleuriste. Pas besoin de connaissances préalables, mais il faut avoir envie d'apprendre et donner un coup de main là où il manque quelqu'un.
    cause+systems | precision+learning+judgement+sequencing | Responsable qualité dans une cave. Le résultat varie d'une cuve à l'autre et personne ne sait pourquoi. Il change un réglage à la fois, regarde les mesures et comprend ce qui dépend de quoi.
    judgement+precision | reliability+cause+sharing+initiative+sequencing | Gestionnaire de sinistres. Elle vérifie les pièces du dossier, pèse le pour et le contre et décide si l'assurance paie. Il faut aussi savoir dire non.
    briefing+flexibility | empathy+improvising+ideas+support+leading+sequencing | Guide de montagne pour des familles. Explique le chemin et les dangers avec des mots que les enfants comprennent. Quand l'orage arrive, il change l'itinéraire.
    resources+sequencing | leading+sharing+precision+reliability+prioritising+negotiation | Intendante d'un internat. Établit les menus, commande juste ce qu'il faut pour ne rien jeter et tient un budget de six francs par jour et par élève.
    ideas+sharing | initiative+challenge+flexibility+sequencing+briefing | Animatrice pour une maison de quartier. On attend des idées nouvelles pour les ateliers, et qu'elle en parle avec les trois autres avant de se lancer.
    sharing+reliability | precision+vigilance+support+empathy | Veilleuse pour un foyer de jeunes. Elle note ce qui s'est passé et le raconte à l'équipe du matin. Elle arrive à l'heure, on ne peut pas laisser le poste vide.
    negotiation+persistence | briefing+empathy+challenge+initiative | Courtier en assurances. Sait répondre aux objections et ne se laisse pas abattre quand dix clients de suite disent non.
    precision | reliability+sharing+learning+persistence | Préparateur en pharmacie. Pèse, compte et étiquette sans se tromper.
    leading+support | briefing+sharing+judgement+learning | Cheffe de cuisine dans un EMS. Donne des consignes claires, fait confiance à ses commis et les aide quand ils sont bloqués.
    flexibility+learning | support+empathy+reliability+initiative | Remplaçante dans nos crèches. Chaque semaine une autre équipe, il faut prendre ses marques vite et s'adapter à d'autres habitudes.
    judgement+sharing | briefing+empathy+pressure+prioritising+reliability | Régulateur aux urgences. Il décide en quelques secondes qui envoyer et donne à l'équipe toutes les informations utiles.
    cause+improvising | learning+persistence+precision | Mécanicien pour de vieux bateaux. Beaucoup de pièces n'existent plus, il les fabrique lui-même. Il faut avoir du flair pour les pannes.
    sequencing+prioritising | leading+sharing+flexibility+reliability+pressure | Responsable des transports scolaires. Prépare les tournées la veille et les réorganise quand un chauffeur tombe malade.
    ideas+briefing | initiative+challenge+empathy+sharing | Rédactrice pour notre journal communal. Doit trouver des angles originaux et dire simplement des choses compliquées.
    resources | precision+sequencing+initiative+reliability+negotiation | Magasinier. Veille à ce qu'on n'ait ni trop ni trop peu de stock et que les fonds de tiroir servent aussi.
    empathy+support | briefing+learning+judgement+flexibility | Accompagnante pour des réfugiés. Écoute, prend les gens au sérieux et va avec eux à leurs rendez-vous.
    vigilance+reliability | judgement+precision+initiative+sharing | Surveillant de baignade. Ne quitte pas l'eau des yeux, même quand il n'y a personne, et prend son poste cinq minutes avant l'heure.
    challenge+learning | initiative+persistence+cause | Développeuse débutante qui veut progresser chaque jour et que les problèmes difficiles attirent.
    systems+judgement | cause+sequencing+resources+sharing | Urbaniste pour la commune. Une rue fermée change tout autour. Elle compare plusieurs variantes avant d'en recommander une.
    initiative+sharing | reliability+support+empathy+improvising | Polyvalente au bureau, équipe de quatre. Remarque ce qui manque, le commande et prévient les autres.
    negotiation+empathy | judgement+briefing+support+persistence | Médiateur de quartier. Fait la navette entre les habitants et la commune jusqu'à ce qu'on tombe d'accord, et les gens lui confient leurs soucis.
    reliability+precision | sharing+sequencing+learning | Laborantine. Suit le protocole étape par étape, étiquette chaque échantillon et ne saute aucun contrôle.
    prioritising+pressure | empathy+sharing+flexibility+reliability | Serveuse pour une terrasse. Les jours de soleil, deux cents clients arrivent d'un coup et il faut voir qui attend depuis le plus longtemps.
    leading+sequencing | negotiation+sharing+prioritising+reliability | Chef de chantier. Distribue le travail le matin et prévoit ce que chaque équipe fera heure par heure.
    support+briefing | empathy+learning+flexibility+ideas | Auxiliaire de vie scolaire. S'assied à côté de l'enfant qui a besoin de plus de temps et réexplique l'exercice autrement.
    pressure+precision | empathy+reliability | Guichetière à la poste. Les gens font la queue et chacun est pressé. Elle reste aimable, va vite et ne se trompe pas dans la caisse.
    prioritising+initiative | sequencing+judgement | Assistante de direction. Elle sait à quoi son chef doit répondre aujourd’hui et ce qui peut attendre lundi. Elle pense aux choses avant qu’on les lui demande.
    cause+persistence | sequencing | Monteur en chauffage. Un radiateur reste froid et personne ne sait pourquoi : il essaie une chose après l’autre jusqu’à ce que ça chauffe.
    empathy+briefing | negotiation | Libraire. Devine ce qui plaira à quelqu’un qui n’a lu que trois livres dans sa vie. En parle de façon à ce qu’il ait envie de l’ouvrir.
    sequencing+flexibility | improvising+pressure+resources | Administratrice de tournée. Douze villes en vingt jours : trains, hôtels, camions, tout doit se suivre sans trou. Si un train est supprimé, elle refait tout dans l’heure.
    resources+reliability | precision | Comptable pour la commune. L’argent de l’année doit suffire jusqu’en décembre. Les comptes sont rendus le 31 janvier, pas le 2 février.
    briefing | empathy+flexibility+persistence+support+learning | Formateur en français pour adultes. Voit tout de suite qui n’a pas compris et recommence autrement.
    leading+support | sharing+empathy | Responsable de crèche. Elle confie à chacune ce qu’elle sait bien faire. Quand une collègue est débordée, elle prend le relais sans en faire une histoire.
    vigilance+reliability | precision | Aiguilleur au centre de contrôle. Huit heures devant les écrans, et une seconde d’inattention suffit. Il suit le règlement à la lettre.
    negotiation+judgement | initiative | Acheteuse pour une chaîne de boulangeries. Obtient du meunier un meilleur prix sans se fâcher avec lui. Décide parfois sans avoir tous les chiffres.
    ideas+persistence | learning+flexibility | Graphiste. Propose trois pistes différentes, dont une à laquelle personne n’avait pensé. Accepte qu’on lui dise non et revient avec mieux.
    reliability+sharing | empathy+support+precision+initiative+vigilance | Livreur de repas chez des personnes âgées. Toujours à la même heure, toujours le bon menu. Remarque si quelqu’un ne mange plus et prévient la famille.
    learning+challenge | briefing+persistence | Apprenti en cuisine. Il apprend vite, retient ce qu’on lui montre et ose les plats compliqués.
    systems | sequencing+judgement+reliability | Exploitant de la station d’épuration. Quand il ouvre une vanne, l’effet n’arrive que deux heures plus tard. Il doit y penser avant.
    improvising+negotiation | empathy+initiative | Concierge d’un immeuble de soixante logements. Répare avec les moyens du bord en attendant l’artisan. Apaise les voisins et trouve un arrangement.
    briefing+sharing | reliability | Secrétaire de l’association. Après chaque séance, elle écrit en une page ce qui a été décidé et l’envoie à ceux qui n’étaient pas là.
    leading | sequencing+briefing+empathy+negotiation | Infirmière-cheffe. Fait le planning de vingt personnes pour que chacune ait ses week-ends. Explique ses choix quand quelqu’un n’est pas content.
    initiative+reliability | sequencing | Boulanger de nuit. Seul au fournil : personne pour lui dire quoi faire. À six heures, le pain est sur l’étagère, tous les jours.
    precision | judgement+vigilance+reliability+pressure | Contrôleuse en horlogerie. Voit à la loupe une rayure que personne d’autre ne voit. Refuse la pièce, même si la commande presse.
    briefing+precision | judgement+support+empathy | Pharmacienne. Vérifie que deux médicaments vont ensemble. Explique à une dame de quatre-vingts ans comment prendre ses gouttes.
    reliability+sharing | initiative+support | Bonjour, il nous faut un nouveau concierge pour l’école. Le précédent ne disait jamais rien quand quelque chose était cassé. On aimerait quelqu’un qui fait sa tournée tous les soirs et qui nous tient au courant.
    initiative+support | empathy+flexibility | Petite épicerie, on cherche de l’aide au magasin. Quand il n’y a pas de clients, on aimerait qu’il voie ce qu’il y a d’autre à faire, et pas qu’il regarde les autres porter les caisses.
    precision+persistence | cause+vigilance | Je cherche quelqu’un pour relire nos catalogues. Elle doit trouver les petites choses que personne ne voit, et ça ne la dérange pas de relire cinquante fois la même page.
    leading+judgement | sharing+briefing+support+prioritising+empathy | Il nous faut un chef de rang pour l’été. Dix personnes en salle, surtout des étudiants. Il voit qui va au bar et qui va en terrasse, et tranche quand je ne suis pas là.
    empathy+negotiation | judgement+briefing | Quelqu’un pour le service des réclamations. Les gens sont souvent furieux au téléphone. On aimerait qu’ils se sentent compris, et qu’on arrive à quelque chose qui aille aux deux.
    learning+flexibility | initiative | On cherche une personne à tout faire pour notre jeune entreprise. Le travail de juin ne sera pas celui de janvier. Vous lui montrez un outil une fois et elle se débrouille.
    sequencing+resources | reliability+prioritising+precision+leading | On cherche quelqu’un pour organiser nos camps d’été. Cars, lits, repas pour deux cents enfants : on commence en janvier et on remonte depuis le premier jour. Il y a une somme fixe par enfant, pas plus.
    briefing+empathy | sharing+learning+support | Il nous faut une formatrice pour les nouvelles caisses. La moitié de nos vendeuses ont peur des ordinateurs. Elle doit trouver où elles se perdent et montrer par petites bouchées.
    vigilance+pressure | sharing+reliability+judgement | Bonjour, on veut un deuxième opérateur pour la centrale taxi. Souvent il ne se passe rien, puis trente appels arrivent en dix minutes. Il ne doit pas en rater un.
    ideas+improvising | resources+support | Accessoiriste pour un tout petit théâtre. Pas d’argent, donc la couronne du roi est faite dans un moule à gâteau. On aimerait quelqu’un qui trouve ce genre d’idées.
    cause | reliability+sharing+precision | Il nous faut quelqu’un pour l’informatique. Tous les lundis le réseau tombe et personne n’a la moindre idée de la raison. Je veux que ça s’arrête pour de bon, pas qu’on redémarre à chaque fois.
    challenge+persistence | negotiation+initiative | On recrute pour l’équipe de vente. Uniquement de nouveaux clients, pas de liste toute prête. Si quelqu’un raccroche, on compose le numéro suivant.
    prioritising+initiative | precision+reliability+judgement | Mon assistante s’en va. Je reçois deux cents mails par jour et il me faut quelqu’un qui met les cinq importants sur le dessus et répond elle-même au reste.
    systems+resources | judgement+sequencing+prioritising | Il nous faut une planificatrice pour nos boulangeries. Si elle commande trop peu de farine, les fours s’arrêtent ; trop, et elle se gâte. Et ce qu’elle commande aujourd’hui arrive dans dix jours.
    sharing+leading | sequencing+briefing+reliability | Conducteur de travaux pour une nouvelle école. Électriciens, plombiers et peintres se marchent dessus si personne ne leur parle. Il fait en sorte que chacun sache quand vient son tour.
    reliability | precision+vigilance+learning+sequencing | On cherche un emballeur. C’est simple : dix étapes, toujours les mêmes, et merci de ne pas sauter la dernière.
    support+empathy | flexibility+initiative | Une aide de classe pour un garçon qui ne tient pas en place. Elle devrait remarquer quand c’est trop pour lui, et le laisser seul quand il y arrive.
    judgement | reliability+cause+empathy+precision | Quelqu’un pour le service des crédits. Les papiers ne disent jamais tout. À la fin, c’est elle qui dit oui ou non, et elle doit pouvoir dire à quel point elle en est sûre.
    negotiation+briefing | empathy+leading+support | Nos locataires et l’entreprise de construction ne se parlent plus. Il nous faut quelqu’un qui les ramène à la même table et qui dise avec des mots de tous les jours ce que les plans veulent dire.
    learning+reliability | precision+sequencing+initiative | On prend un apprenti chaque année. Il n’a pas besoin de savoir quoi que ce soit. Il écoute quand on le corrige, fait mieux la fois d’après, et il est là à sept heures.
  `,
}

/**
 * Told in the same way, written last and never used to widen a table: they show what the text of
 * a stranger can expect. Leave them alone, or write new ones. Same columns as above.
 */
export const FRESH: Record<Lang, string> = {
  en: `
    precision+reliability | sequencing+vigilance | Veterinary assistant. Lays out the instruments before every operation, counts them afterwards and writes down each dose. Nothing may be missing.
    empathy+support | briefing+judgement | We're looking for a hospice volunteer coordinator. She has to feel when somebody wants to talk and when they'd rather have quiet, and be there for the volunteers after a hard week.
    cause+improvising | learning+persistence+judgement | Ship's engineer for a small cargo boat. When the pump dies at sea there's no shop. You listen, look, find what broke and fix it with whatever you've got.
    negotiation | empathy+persistence+challenge | Estate agent. Buyers want to pay less, sellers want more. You bring them together without anybody feeling cheated.
    prioritising+pressure | judgement | Paramedic dispatcher in a rural area. Three calls, one ambulance. Who gets it?
    leading+briefing | sequencing+support+sharing | Choir director for forty amateurs. Gives each voice its part, explains what the music is about and gets them to the concert in June together.
    learning+flexibility | initiative+sequencing | Office junior, six months in each team. We don't expect you to know our systems, but in week two you should be able to work with them.
    resources+sequencing | prioritising+reliability | Canteen manager for a primary school. 3.20 per meal, no more. Plans four weeks ahead so that nothing gets thrown away.
    sharing | briefing+reliability+empathy | Medical secretary between three doctors. What one of them knows the others should know too, and she makes sure of that.
    ideas | challenge+initiative | We need someone for our museum shop who can think of gifts you won't find anywhere else.
    persistence | empathy+support+briefing | Speech therapist. Some children need a year for one sound. You don't lose heart and neither do they.
    judgement+initiative | reliability+cause | Park ranger, alone in the valley for weeks. Is the storm coming here or not? Do I close the path? Nobody else will tell you.
    vigilance | reliability+initiative+precision | Night watch for a museum. Walks past the same forty rooms every hour and still sees when a window is open a crack.
    systems | judgement+resources+vigilance | Greenhouse manager. More heat means more water, more water means more mould. He keeps it all in balance.
    challenge+learning | persistence+initiative | Junior climber for our rope access team. Wants the difficult towers, asks what she could have done better.
  `,
  fr: `
    precision+reliability | sequencing+vigilance | Assistante vétérinaire. Prépare les instruments avant chaque opération, les compte après et note chaque dose. Rien ne doit manquer.
    empathy+support | briefing+judgement | On cherche une coordinatrice de bénévoles pour des soins palliatifs. Elle doit sentir quand quelqu’un a envie de parler et quand il préfère le silence, et être là pour les bénévoles après une semaine difficile.
    cause+improvising | learning+persistence+judgement | Mécanicien sur un petit cargo. Quand la pompe lâche en mer, il n’y a pas de magasin. Il écoute, il regarde, trouve ce qui a cassé et répare avec ce qu’il a.
    negotiation | empathy+persistence+challenge | Agente immobilière. L’acheteur veut payer moins, le vendeur veut plus. Elle les rapproche sans que personne ne se sente lésé.
    prioritising+pressure | judgement | Régulateur d’ambulances à la campagne. Trois appels, une seule ambulance. Qui l’aura ?
    leading+briefing | sequencing+support+sharing | Cheffe de chœur pour quarante amateurs. Donne à chaque voix sa partie, explique de quoi parle la musique et les amène ensemble jusqu’au concert de juin.
    learning+flexibility | initiative+sequencing | Employé de bureau débutant, six mois dans chaque équipe. On n’attend pas que vous connaissiez nos logiciels, mais la deuxième semaine vous devriez savoir vous en servir.
    resources+sequencing | prioritising+reliability | Responsable de cantine scolaire. 3,20 francs par repas, pas plus. Prévoit quatre semaines à l’avance pour ne rien jeter.
    sharing | briefing+reliability+empathy | Secrétaire médicale entre trois médecins. Ce que l’un sait, les autres doivent le savoir aussi, et c’est elle qui s’en occupe.
    ideas | challenge+initiative | Il nous faut quelqu’un pour la boutique du musée qui imagine des cadeaux qu’on ne trouve nulle part ailleurs.
    persistence | empathy+support+briefing | Logopédiste. Certains enfants mettent un an pour un seul son. Elle ne se décourage pas, et eux non plus.
    judgement+initiative | reliability+cause | Gardien de refuge, seul en montagne pendant des semaines. L’orage vient-il par ici ? Est-ce que je ferme le sentier ? Personne ne le dira à sa place.
    vigilance | reliability+initiative+precision | Veilleur au musée. Passe toutes les heures dans les mêmes quarante salles et voit encore quand une fenêtre est entrouverte.
    systems | judgement+resources+vigilance | Responsable de serre. Plus de chaleur, c’est plus d’eau ; plus d’eau, c’est plus de moisissure. Il garde le tout en équilibre.
    challenge+learning | persistence+initiative | Cordiste débutante. Veut les tours difficiles et demande ce qu’elle aurait pu mieux faire.
  `,
}

/**
 * Sentences from all kinds of work, each with the skill it speaks of. Where several are named, one of
 * them is enough. They keep the tables from losing something while they grow.
 */
export const EVERYDAY: Record<Lang, string> = {
  en: `
    cause | When a machine stops, he has to work out why before he touches anything.
    cause | You find the root of recurring faults and stop them from coming back.
    cause | Traces complaints back to the step where things went wrong.
    cause | The engineer looks for what is behind the numbers.
    cause | A good mechanic listens to the engine and knows where to look.
    cause | You get to the bottom of customer complaints.
    cause | Strong analytical skills and a logical mind.
    cause | Tracks down errors in the accounts.
    cause | Figures out what broke and in which order.
    cause | Diagnoses faults on heat pumps on site.
    judgement | You weigh up incomplete information and make a decision.
    judgement | Sound judgement and common sense are essential.
    judgement | Has to decide on the spot whether to call the doctor.
    judgement | You will make difficult calls when nobody else is there.
    judgement | Knows when to stop a job because it is not safe.
    judgement | Assesses risks before approving a loan.
    judgement | You choose between three suppliers with half the facts.
    judgement | Able to take decisions quickly.
    sequencing | Plans the delivery routes for six vans.
    sequencing | You organise the week so that every room is ready when the course starts.
    sequencing | Draws up the work schedule for twelve people.
    sequencing | Works out which step has to come before which.
    sequencing | Prepares the season three months ahead.
    sequencing | Strong planning skills.
    sequencing | You coordinate the order in which the trades come on site.
    sequencing | Thinks ahead: the paint has to be dry before the floor goes in.
    prioritising | You decide what gets done today and what waits until tomorrow.
    prioritising | Ability to juggle several tasks.
    prioritising | Manages a busy inbox and knows which mails are urgent.
    prioritising | Good time management.
    prioritising | Ten patients in the waiting room, and you have to see who goes first.
    prioritising | You set priorities when everything seems important.
    prioritising | Keeps several projects moving at the same time.
    resources | Orders just enough so that nothing goes to waste.
    resources | You manage a budget of 200,000 francs.
    resources | Keeps an eye on costs.
    resources | Makes sure the stock lasts until the next delivery.
    resources | Has to get by with two people and one van.
    resources | Responsible for the stock room and the ordering.
    resources | You allocate staff and equipment across three sites.
    precision | Every figure must be correct.
    precision | You notice the one label that is wrong.
    precision | Careful and exact work.
    precision | Checks each passport against the list.
    precision | Measures to the tenth of a millimetre.
    precision | A sharp eye for mistakes.
    precision | Fills in the forms without errors.
    precision | High level of accuracy.
    vigilance | Watches the pool for eight hours and never looks away.
    vigilance | You keep an eye on the monitors all night.
    vigilance | Stays alert during long quiet shifts.
    vigilance | Monitors the patients' vital signs throughout the night.
    vigilance | Guards the entrance, most of the time nothing happens.
    reliability | Turns up on time every day, also in winter.
    reliability | We need someone we can count on.
    reliability | Follows the hygiene rules even when nobody is looking.
    reliability | You keep your promises and meet your deadlines.
    reliability | Does the round every evening, no shortcuts.
    reliability | Punctual and conscientious.
    reliability | Opens the shop at seven sharp.
    reliability | Sticks to the safety procedures.
    persistence | Calls the client again and again until there is an answer.
    persistence | Doesn't give up when the first attempt goes wrong.
    persistence | You stay with a problem until it is solved.
    persistence | Long projects that take years need staying power.
    persistence | Keeps going after a setback.
    persistence | Tenacious in following up open invoices.
    challenge | You want to beat last year's result.
    challenge | Sets herself difficult goals.
    challenge | Hungry for success and never satisfied with average.
    challenge | Likes difficult climbs more than easy ones.
    challenge | You enjoy a challenge.
    initiative | Sees that the shelves are empty and fills them without waiting for orders.
    initiative | You will often be on your own and organise your own day.
    initiative | Works independently.
    initiative | Takes matters into her own hands.
    initiative | Nobody will tell you what to do next.
    initiative | Self-motivated and proactive.
    initiative | You start things by yourself.
    support | Helps new colleagues find their feet.
    support | You cover for a colleague who is ill.
    support | Assists elderly people with washing and dressing.
    support | Lends a hand in the kitchen when it gets busy.
    support | Always ready to help.
    support | Looks after apprentices.
    empathy | Senses when a guest is unhappy before he says so.
    empathy | You put yourself in the customer's position.
    empathy | Has a good way with people.
    empathy | Comforts families in difficult moments.
    empathy | You understand what patients need even when they cannot say it.
    empathy | Good with children.
    empathy | Welcomes visitors at the front desk.
    sharing | Makes sure that the night shift knows what happened during the day.
    sharing | You work closely with the kitchen.
    sharing | Team spirit.
    sharing | Passes on the information to the right people.
    sharing | Keeps colleagues up to date.
    sharing | You coordinate with the other departments.
    sharing | Reports faults to the workshop right away.
    briefing | Explains technical matters to people without technical knowledge.
    briefing | You write clear minutes.
    briefing | Gives guided tours for school classes.
    briefing | Can say in two sentences what others need ten minutes for.
    briefing | Presents the results to the board.
    briefing | Listens carefully and asks questions before answering.
    briefing | Teaches beginners how to swim.
    negotiation | You negotiate prices with suppliers.
    negotiation | Brings two neighbours who disagree back to the table.
    negotiation | Convinces donors to give again.
    negotiation | Sells advertising space by phone.
    negotiation | Handles complaints and finds a solution both can live with.
    negotiation | Closes deals.
    negotiation | Mediates between tenants.
    leading | You manage a team of eight.
    leading | Gives everyone a job that suits them.
    leading | Leads the morning meeting and hands out the tasks.
    leading | Previous experience in staff management.
    leading | Motivates volunteers.
    leading | You will supervise three apprentices.
    leading | Head of a kitchen brigade.
    pressure | Friday nights are full and the orders come in all at once.
    pressure | You keep a clear head when it gets hectic.
    pressure | Able to work under pressure.
    pressure | The phones never stop ringing.
    pressure | Tight deadlines are part of the job.
    pressure | Works fast when the ambulance arrives.
    flexibility | The programme changes at the last minute and you change with it.
    flexibility | No day is like the other.
    flexibility | You adapt when a delivery does not come.
    flexibility | Flexible and open to change.
    flexibility | Switches between three languages and four systems all day.
    flexibility | Plans rarely survive the morning.
    learning | You learn a new software every year.
    learning | Quick to pick up new things.
    learning | Willing to learn.
    learning | Asks for feedback and uses it.
    learning | We train you on the job, you learn from your mistakes.
    improvising | Repairs things with what is lying around.
    improvising | You find a way when something is missing.
    improvising | Good at improvising.
    improvising | When the projector dies, he carries on with paper and pens.
    improvising | Resourceful.
    ideas | You develop your own concepts for the window display.
    ideas | Creative mind.
    ideas | Thinks of things nobody has tried before.
    ideas | Brings fresh ideas for the summer programme.
    systems | You see how a change in purchasing affects the workshop and the shop.
    systems | Balances heating, water and power across the whole plant.
    systems | Understands how the parts of an organisation depend on each other.
    cause | When the till does not balance, you go through the day until you know where the gap is.
    cause | Someone who does not just reset the boiler but finds out what is wrong with it.
    cause | You look into why parcels keep arriving late.
    cause | The lab technician works out which of the five steps spoiled the sample.
    judgement | On call you have to choose between sending a crew now and waiting for the morning.
    judgement | You decide which applications are complete enough to go to the committee.
    judgement | There is rarely enough information, and still a decision is needed by noon.
    judgement | A clear view of what is worth doing and what is not.
    sequencing | You draw up the timetable for forty classes and twelve rooms.
    sequencing | She makes sure the scaffolding is up before the painters arrive.
    sequencing | Prepares all the ingredients the evening before.
    sequencing | Lays out the project in steps with dates.
    sequencing | You book rooms, trains and speakers for our conferences.
    prioritising | Fifty tickets a day, and you have to pick the ones that matter.
    prioritising | You will look after several files at the same time.
    prioritising | Knows what can be left until next week.
    prioritising | Two bosses, one assistant: you sort out who gets what first.
    resources | You get a fixed sum per month for the whole nursery and make it work.
    resources | Uses leftovers so that little is thrown away.
    resources | You make sure we never run out of gloves.
    precision | One wrong digit in the dose can cost a life.
    precision | You proofread programmes and posters.
    precision | Cuts glass to size, to half a millimetre.
    precision | Copies serial numbers into the system without mixing them up.
    precision | He spots a crooked seam from two metres away.
    vigilance | Sits in the control room at night and has to notice the one alarm that counts.
    vigilance | You watch over the children in the paddling pool.
    vigilance | Long drives at night, eyes on the road.
    vigilance | You inspect bottles on the line, thousands an hour.
    reliability | We want somebody who does things the way they were agreed.
    reliability | Keeps to the cold chain, always.
    persistence | You call back three times if you have to.
    persistence | Some cases take two years, and you see them to the end.
    persistence | Keeps practising until the piece sits.
    persistence | A no from a customer does not stop you.
    challenge | You want our shop to become the best in the region.
    challenge | Someone who likes to be measured by results.
    challenge | Not the easy route: you pick the hard cases.
    initiative | You see a broken lamp and change it, nobody has to tell you.
    initiative | You run the branch on your own three days a week.
    initiative | Brings up problems before anyone asks.
    initiative | There is no manual, you build the job yourself.
    support | You sit down with the new ones and show them how it is done.
    support | Helps residents to eat and to get dressed.
    support | You take over a shift when somebody is ill.
    empathy | You notice when a child is having a bad day.
    empathy | Many of our callers are upset, and you listen first.
    empathy | Finds the right words with relatives.
    empathy | You advise customers on wine and remember what they liked.
    empathy | Makes shy people feel welcome.
    sharing | You tell the early shift what went on at night.
    sharing | Doctors, nurses and porters all work from the notes you leave.
    sharing | We solve things together, nobody works in a corner.
    sharing | You keep sales and production talking to each other.
    briefing | You explain to parents how the application works.
    briefing | Writes instructions that a new employee can follow.
    briefing | Shows groups round the museum.
    briefing | You answer questions from journalists in plain English.
    briefing | Turns twenty pages into one.
    negotiation | You get tenants and owners to agree on a date.
    negotiation | Has to win over farmers who do not want the road.
    negotiation | Sells subscriptions at the door.
    negotiation | You bring the price down without losing the supplier.
    leading | Six people look to you in the morning to know what they have to do.
    leading | You bring out the best in young cooks.
    leading | Hires, trains and leads the sales staff.
    leading | You decide who works on which table.
    pressure | On match days three thousand people want a drink within fifteen minutes.
    pressure | When the alarm goes, every move has to sit.
    pressure | The queue goes out of the door at noon.
    pressure | Deadlines are short and nobody can move them.
    flexibility | Customers change their minds, and you start again.
    flexibility | Routes are redrawn during the day.
    flexibility | You find your way in new situations quickly.
    learning | Open to being shown how we do things here.
    learning | Takes advice well.
    improvising | If a prop is missing you make one out of cardboard.
    improvising | No internet in the valley: you manage anyway.
    improvising | You fix a leaking tap with what is in the van.
    ideas | You think up games for rainy afternoons.
    ideas | We want to be surprised by your window displays.
    ideas | You look for ways of doing things that nobody here knows yet.
    systems | Turn one valve and something changes three rooms further on: you keep that in mind.
    systems | You keep an eye on how stock, sales and staff affect one another.
    precision+reliability | Dental assistant. Sterilises instruments by the book and never mixes up a file.
    judgement+pressure | Emergency call taker. Has to understand within seconds what is going on and send the right people.
    persistence+negotiation | Sales rep for solar panels. Doors get closed on you ten times before one opens.
    briefing | Science communicator, able to make a complicated study clear to a ten-year-old.
    sharing | Night nurse. The handover in the morning has to be complete, otherwise the day team works blind.
    resources | Cook for a mountain hut. The helicopter comes once a week, so you plan what you have left.
    improvising | Caretaker for a school from 1930, spare parts no longer exist.
    flexibility | Substitute teacher, a different class every morning.
    initiative | Remote developer. We talk once a week, the rest is up to you.
    support | Welcoming volunteers who take newcomers by the hand.
    learning | Junior accountant. You do not know everything yet, and you tell us when you do not.
    precision | Archivist who puts every document back where it belongs.
    vigilance | Lifeguard for the open-air pool.  Nothing happens for weeks and then three seconds count.
    negotiation | Union-side clerk who sits between management and staff and gets them to talk.
    reliability | Newspaper delivery, 5 am, rain or shine.
    challenge | Pastry chef who wants to win a star with us.
    judgement | Loan officer who dares to say no.
    empathy | Undertaker. Families come to you on the worst day of their lives.
    persistence | Speech therapist. Progress is slow, and you start again every week.
    improvising | Stagehand who can fix anything with tape and wire.
    resources | Buyer for a canteen, 4 francs per meal and not one more.
    reliability | Two rounds a day, and nobody has to chase him for the report.
    reliability | The procedure is followed even when nobody is looking.
    reliability | You keep the records of every fridge up to date.
    cause | He finds the bottleneck in the line before he buys another machine.
    cause | After an incident she looks into what went wrong and takes corrective action.
    cause | You find out why the lift stops between two floors.
    learning | Stays current with the new building rules.
    learning | She watches you do it once and can do it herself.
    challenge | He wants to make the best bread in town.
    challenge | You want to go beyond the targets, not just reach them.
    initiative | You run the small projects independently.
    initiative | She refills the shelf before customers ask for it.
    sharing | You send the other branches an update every Friday.
    sharing | The next shift has to hear about the broken pump.
    support | Gives new colleagues guidance during their first weeks.
    support | If a colleague is swamped, he drops everything and helps.
    support | Lets the residents button their own shirts when they can manage.
    leading | Six trainees look to her for direction.
    leading | You decide who goes to which table and who stays behind the bar.
    leading | He puts people where they are at their best.
    precision | Reviews every contract before it goes out.
    precision | Every bag is weighed twice.
    resources | Watches every cent of the travel money.
    resources | You order neither too much nor too little fish.
    briefing | Makes the tax rules understandable for young parents.
    briefing | You present the findings to the town council.
    briefing | He runs courses for beginners.
    empathy | Senses that a guest is worried before he says so.
    empathy | She sees when it all gets too much for a pupil.
    pressure | You don't panic when forty people arrive at once.
    pressure | Six orders in three minutes, that is a normal lunch.
    negotiation | When two neighbours quarrel over a fence, you settle it with both.
    negotiation | You bring the union and the owners back to the table.
    ideas | We want fresh ideas for the menu, it has been the same for years.
    persistence | If the first five say no, she rings the sixth.
    flexibility | The rota changes every week and that is fine with you.
    prioritising | Four phones ring: which one do you answer first?
    judgement | You never have all the facts and still have to choose.
    sequencing | The stage goes up in an exact order.
    improvising | He makes a new part out of an old bicycle.
    vigilance | You sit in front of the screens all night and see the one car that does not belong there.
    cause | Fixes defects that users report and finds out where they come from.
    sharing+reliability | Documents the code so that colleagues can take over.
    improvising+cause | Builds a workaround when a library does not do what it should.
    precision | Tests every release before it goes out and writes down every deviation.
    cause | Reproduces a fault step by step.
    reliability | Installs updates outside office hours and checks the backups every morning.
    systems+cause | Watches the load on the servers and adds capacity before it gets tight.
    briefing+empathy | Helps users over the phone and explains the solution without jargon.
    support | Sets up new workstations and shows new staff around the system.
    cause | Looks for patterns in large amounts of data.
    judgement | Says how certain a forecast is, and what it cannot tell.
    briefing | Prepares charts that the management understands at first glance.
    prioritising | Sorts incoming alerts by urgency.
    vigilance | Monitors the network for unusual activity.
    persistence | Tries every door until one opens.
    ideas | Designs levels that surprise the player.
    flexibility | Changes a rule when the testers get bored.
    ideas | Creates characters and brings them to life.
    precision | Adjusts every movement frame by frame.
    sequencing | Keeps the schedule and the budget of the project.
    sharing | Keeps all departments up to date on the state of the project.
    empathy | Watches people use the app and notes where they get stuck.
    ideas | Sketches several versions of a layout.
    reliability | Delivers print files on time.
    ideas | Develops campaigns for our new products.
    cause | Measures which ads work and which do not.
    sharing | Coordinates between sales, design and the agency.
    briefing | Writes press releases and answers questions from journalists.
    briefing+ideas | Writes posts for social media.
    negotiation | Agrees prices and delivery terms with customers.
    challenge | Reaches sales targets every month.
    empathy+negotiation | Shows flats to buyers and answers their doubts.
    negotiation | Closes the sale.
    empathy | Takes calls from customers whose parcel has not arrived.
    prioritising+pressure | Handles up to eighty calls a day.
    precision | Books invoices and reconciles the accounts.
    reliability | Prepares the annual accounts in line with the law.
    reliability | Submits the tax return on time.
    precision | Checks the books of client companies.
    judgement | Decides which findings are serious.
    cause | Analyses the figures of listed companies.
    judgement | Recommends whether to buy or to sell.
    precision | Matches payments with invoices.
    persistence | Sends reminders to customers who have not paid.
    empathy+briefing | Advises families on mortgages.
    judgement | Checks whether a client can afford the loan.
    cause | Analyses how a company works and where it loses time.
    briefing | Presents recommendations to the board.
    sequencing | Draws up the project plan and sets milestones.
    leading | Leads a project team of eight.
    resources | Keeps the project within budget.
    prioritising | Decides which features go into the next version.
    empathy | Interviews customers about their needs.
    support | Looks after new employees in their first weeks.
    negotiation | Settles disputes between employees and managers.
    leading | Is responsible for a team of five in the HR department.
    briefing | Runs courses for up to twenty people.
    flexibility | Adapts the course to the level of the group.
    support | Helps each participant to make progress.
    reliability+precision | Gives out medication according to the doctor's instructions.
    support+empathy | Washes and dresses residents and helps them eat.
    sharing | Writes the care report at the end of every shift.
    judgement | Assesses how a patient is doing and calls the doctor when in doubt.
    empathy | Comforts relatives.
    cause+judgement | Makes a diagnosis and decides on the treatment.
    briefing | Explains to patients what is wrong with them.
    pressure | Works in the emergency department when several patients arrive at once.
    judgement+pressure | Decides at the scene what has to happen first.
    sharing+briefing | Hands the patient over to the hospital with a clear report.
    persistence+cause | Repeats experiments until the result holds.
    cause | Develops hypotheses and tests them.
    precision+reliability | Prepares samples and records every result.
    reliability | Cleans and calibrates the instruments every day.
    briefing | Teaches children to read and to count.
    support | Supports pupils who are struggling.
    empathy | Talks with parents.
    sequencing | Prepares lessons for the whole week.
    ideas | Finds a new way into a dry subject.
    precision | Picks and packs orders without mixing them up.
    reliability | Loads the truck on time.
    sharing | Tells the office when something is out of stock.
    vigilance | Drives eight hours a day and stays alert.
    reliability | Keeps to rest breaks and speed limits.
    sequencing | Plans the best route through the city.
    empathy+support | Carries parcels up to the door for elderly customers.
    sequencing | Organises transport by road, rail and sea.
    flexibility | Finds another carrier when a truck breaks down.
    leading | Directs the trades on site.
    reliability | Makes sure that safety rules are respected on the building site.
    sequencing | Makes sure that materials arrive before the workers do.
    resources | Orders concrete so that nothing is left over.
    precision | Reads wiring diagrams and connects cables correctly.
    reliability | Tests every installation before handing it over.
    precision | Calculates loads and checks the drawings.
    judgement | Assesses the condition of bridges.
    cause | Repairs production lines after a breakdown.
    initiative | Services the machines before they fail.
    systems | Sets the machine and corrects the settings while it runs.
    vigilance | Watches the line for eight hours and stops it when a part is crooked.
    precision | Measures finished parts and rejects those outside the tolerance.
    sharing | Reports defects to production at once.
    systems | Improves the production process and measures the effect.
    cause | Investigates why so much material is wasted.
    leading | Runs a kitchen of six cooks.
    resources | Calculates the menus and keeps waste low.
    pressure | Sends out ninety plates in an hour.
    ideas | Creates a new menu every season.
    empathy | Welcomes guests and recommends a wine.
    support | Clears tables for colleagues when they fall behind.
    pressure | Serves a full terrace on a sunny Sunday.
    empathy | Greets guests, takes bookings and deals with complaints.
    precision | Takes payments and balances the till.
    negotiation+empathy | Advises customers on the choice of shoes and closes the sale.
    ideas+precision | Arranges the window display.
    leading | Manages a shop with twelve employees.
    resources | Orders stock and avoids leftovers.
    negotiation | Represents clients in court and negotiates settlements.
    briefing | Explains to clients what their chances are.
    reliability | Keeps track of deadlines at court.
    precision | Reads contracts and notices the clause that is missing.
    reliability | Checks that the company follows the rules.
    negotiation+persistence | Stands up to managers when a rule is broken.
    cause+briefing | Researches a subject and writes a briefing for the minister.
    judgement | Weighs the arguments for and against.
    judgement+pressure | Intervenes in fights and decides quickly.
    briefing | Writes reports that hold up in court.
    pressure | Goes into burning buildings.
    sharing | Works hand in hand with the crew.
    reliability | Maintains the equipment so that it works at any time.
    resources | Makes sure that donations are spent well.
    leading | Leads local staff in three countries.
    flexibility | Changes the programme when the road is flooded.
    empathy | Listens to families in difficult situations.
    support | Helps people fill in applications and find a flat.
    negotiation | Mediates between tenants and the landlord.
    cause | Researches a story and checks the sources.
    persistence | Does not give up when nobody wants to talk.
    reliability | Delivers the article before the deadline.
    ideas | Finds an angle nobody else has.
    ideas+briefing | Writes texts for our website that people like to read.
    judgement | Makes the final decision on investments.
    systems | Keeps an eye on the whole company and how its parts affect each other.
    leading | Hands over responsibility and trusts the team.
    sequencing | Plans production for the coming month.
    systems | Makes sure that work flows evenly between the departments.
    leading | Distributes the work in the team.
    support | Coaches team members.
    negotiation | Settles conflicts in the team.
    sequencing | Arranges meetings and books travel.
    precision | Proofreads letters and presentations.
    prioritising | Deals with post, phone and visitors at the same time.
    sharing | Takes messages and passes them on.
  `,
  fr: `
    cause | Quand une machine s’arrête, il cherche d’où ça vient avant de toucher à quoi que ce soit.
    cause | Vous trouvez pourquoi la même panne revient chaque semaine.
    cause | Remonte la piste d’une réclamation jusqu’à l’étape où ça a dérapé.
    cause | Une bonne mécanicienne écoute le moteur et sait où regarder.
    cause | Vous traquez les écarts dans la comptabilité.
    cause | Il faut comprendre ce qui a lâché et dans quel ordre.
    cause | Esprit d’analyse et goût pour les énigmes techniques.
    cause | Diagnostiquer les pannes de pompes à chaleur chez les clients.
    judgement | Vous pesez des informations incomplètes et vous décidez.
    judgement | Doit décider sur le moment s’il faut appeler le médecin.
    judgement | Il sait quand arrêter un chantier parce que ce n’est plus sûr.
    judgement | Vous évaluez les risques avant d’accorder un prêt.
    judgement | Choisir entre trois fournisseurs avec la moitié des éléments.
    judgement | Capacité à prendre rapidement des décisions.
    judgement | Beaucoup de bon sens.
    judgement | Vous tranchez quand les avis divergent.
    sequencing | Prépare les tournées de six camionnettes.
    sequencing | Vous organisez la semaine pour que chaque salle soit prête au début du cours.
    sequencing | Établit les horaires de douze personnes.
    sequencing | Trouve quelle étape doit venir avant quelle autre.
    sequencing | Prépare la saison trois mois à l’avance.
    sequencing | Vous coordonnez l’ordre de passage des corps de métier.
    sequencing | Prévoit les choses : la peinture doit être sèche avant de poser le sol.
    sequencing | Sens de la planification.
    prioritising | Vous décidez de ce qui se fait aujourd’hui et de ce qui attendra demain.
    prioritising | Capable de mener plusieurs tâches de front.
    prioritising | Gère une boîte mail bien remplie et sait quels messages sont urgents.
    prioritising | Bonne gestion du temps.
    prioritising | Dix patients en salle d’attente, et il faut voir qui passe d’abord.
    prioritising | Vous fixez les priorités quand tout semble important.
    resources | Commande juste ce qu’il faut pour que rien ne se perde.
    resources | Vous gérez un budget de 200 000 francs.
    resources | Garde un œil sur les coûts.
    resources | Veille à ce que le stock tienne jusqu’à la prochaine livraison.
    resources | Responsable de l’économat et des commandes.
    resources | Vous répartissez le personnel et le matériel entre trois sites.
    precision | Chaque chiffre doit être juste.
    precision | Vous repérez la seule étiquette qui est fausse.
    precision | Travail propre et exact.
    precision | Contrôle chaque passeport avec la liste.
    precision | Mesure au dixième de millimètre.
    precision | L’œil pour les erreurs.
    precision | Remplit les formulaires sans faute.
    precision | Grande minutie.
    vigilance | Surveille le bassin pendant huit heures sans jamais détourner le regard.
    vigilance | Vous gardez un œil sur les moniteurs toute la nuit.
    vigilance | Reste attentive pendant de longues heures calmes.
    vigilance | Surveille les constantes des patients pendant la nuit.
    vigilance | Garde l’entrée, la plupart du temps il ne se passe rien.
    reliability | Il est là à l’heure tous les matins, même en hiver.
    reliability | Nous avons besoin de quelqu’un sur qui on peut compter.
    reliability | Respecte les règles d’hygiène même quand personne ne regarde.
    reliability | Vous tenez vos promesses et vos délais.
    reliability | Fait sa tournée chaque soir, sans rien sauter.
    reliability | Ponctuelle et consciencieuse.
    reliability | Ouvre le magasin à sept heures précises.
    reliability | S’en tient aux consignes de sécurité.
    persistence | Rappelle le client encore et encore jusqu’à obtenir une réponse.
    persistence | Ne baisse pas les bras quand le premier essai rate.
    persistence | Vous restez sur un problème jusqu’à ce qu’il soit réglé.
    persistence | Des projets qui durent des années demandent de l’endurance.
    persistence | Se relève après un échec.
    persistence | Tenace dans le suivi des factures ouvertes.
    challenge | Vous voulez faire mieux que l’an dernier.
    challenge | Se fixe des objectifs difficiles.
    challenge | Une personne qui en veut et qui ne se contente pas de la moyenne.
    challenge | Vous aimez les défis.
    challenge | Envie de progresser et de se dépasser.
    initiative | Voit que les rayons sont vides et les remplit sans attendre qu’on le lui dise.
    initiative | Vous serez souvent seul et organiserez vous-même votre journée.
    initiative | Travaille de façon indépendante.
    initiative | Prend les choses en main.
    initiative | Personne ne vous dira quoi faire ensuite.
    initiative | Motivée et proactive.
    initiative | Vous lancez des choses de vous-même.
    support | Aide les nouveaux collègues à trouver leurs marques.
    support | Vous remplacez une collègue malade.
    support | Aide les personnes âgées à faire leur toilette et à s’habiller.
    support | Donne un coup de main en cuisine quand il y a du monde.
    support | Toujours prêt à aider.
    support | S’occupe des apprentis.
    empathy | Sent qu’un client est mécontent avant qu’il ne le dise.
    empathy | Vous vous mettez à la place du client.
    empathy | A un bon contact avec les gens.
    empathy | Réconforte les familles dans les moments difficiles.
    empathy | Vous comprenez les besoins des patients même quand ils ne peuvent pas les dire.
    empathy | À l’aise avec les enfants.
    empathy | Accueille les visiteurs à la réception.
    sharing | Veille à ce que l’équipe de nuit sache ce qui s’est passé dans la journée.
    sharing | Vous travaillez main dans la main avec la cuisine.
    sharing | Esprit d’équipe.
    sharing | Transmet les informations aux bonnes personnes.
    sharing | Tient ses collègues au courant.
    sharing | Vous vous coordonnez avec les autres services.
    sharing | Signale les pannes à l’atelier tout de suite.
    briefing | Explique des sujets techniques à des gens qui n’y connaissent rien.
    briefing | Vous rédigez des procès-verbaux clairs.
    briefing | Fait des visites guidées pour les classes.
    briefing | Sait dire en deux phrases ce que d’autres racontent en dix minutes.
    briefing | Présente les résultats au comité.
    briefing | Écoute bien et pose des questions avant de répondre.
    briefing | Apprend à nager aux débutants.
    negotiation | Vous négociez les prix avec les fournisseurs.
    negotiation | Ramène à la table deux voisins qui ne sont pas d’accord.
    negotiation | Convainc les donateurs de donner à nouveau.
    negotiation | Vend des espaces publicitaires par téléphone.
    negotiation | Traite les réclamations et trouve une solution qui va aux deux parties.
    negotiation | Conclut des ventes.
    negotiation | Sert de médiatrice entre locataires.
    leading | Vous dirigez une équipe de huit personnes.
    leading | Donne à chacun un travail qui lui convient.
    leading | Anime la réunion du matin et distribue les tâches.
    leading | Expérience de la gestion du personnel.
    leading | Motive les bénévoles.
    leading | Vous encadrez trois apprentis.
    leading | À la tête d’une brigade de cuisine.
    pressure | Le vendredi soir est plein et les commandes tombent toutes en même temps.
    pressure | Vous gardez la tête froide quand ça chauffe.
    pressure | Résistance à la pression.
    pressure | Le téléphone n’arrête pas de sonner.
    pressure | Des délais serrés font partie du travail.
    pressure | Fait vite quand l’ambulance arrive.
    flexibility | Le programme change à la dernière minute et vous changez avec lui.
    flexibility | Aucun jour ne ressemble à l’autre.
    flexibility | Vous vous adaptez quand une livraison n’arrive pas.
    flexibility | Souple et ouverte au changement.
    flexibility | Passe toute la journée d’une langue à l’autre.
    flexibility | Les plans tiennent rarement jusqu’à midi.
    learning | Vous apprenez un nouveau logiciel chaque année.
    learning | Comprend vite les nouvelles choses.
    learning | Envie d’apprendre.
    learning | Demande un avis sur son travail et en tient compte.
    learning | Nous vous formons sur place, vous apprenez de vos erreurs.
    improvising | Répare les choses avec ce qui traîne.
    improvising | Vous trouvez un moyen quand il manque quelque chose.
    improvising | Doué pour l’improvisation.
    improvising | Quand le projecteur tombe en panne, il continue avec du papier et des stylos.
    improvising | Débrouillarde.
    ideas | Invente de nouvelles recettes chaque semaine.
    ideas | Vous développez vos propres concepts pour la vitrine.
    ideas | Esprit créatif.
    ideas | Pense à des choses que personne n’a encore essayées.
    ideas | Apporte des idées neuves pour le programme d’été.
    systems | Vous voyez comment un changement aux achats touche l’atelier et le magasin.
    systems | Équilibre le chauffage, l’eau et l’électricité dans toute l’usine.
    systems | Comprend comment les parties d’une organisation dépendent les unes des autres.
    cause | Quand la caisse ne tombe pas juste, vous reprenez la journée jusqu’à savoir où est l’écart.
    cause | Quelqu’un qui ne se contente pas de relancer la chaudière mais qui trouve ce qui ne va pas.
    cause | Vous cherchez pourquoi les colis arrivent toujours en retard.
    cause | Trouve laquelle des cinq étapes a gâché l’échantillon.
    judgement | De garde, vous devez choisir entre envoyer une équipe tout de suite et attendre le matin.
    judgement | Vous décidez quels dossiers sont assez complets pour passer en commission.
    judgement | On n’a jamais toutes les informations, et il faut quand même trancher avant midi.
    judgement | Savoir ce qui vaut la peine et ce qui ne la vaut pas.
    sequencing | Vous établissez l’horaire de quarante classes et de douze salles.
    sequencing | Elle veille à ce que l’échafaudage soit monté avant l’arrivée des peintres.
    sequencing | Prépare tous les ingrédients la veille au soir.
    sequencing | Découpe le projet en étapes avec des dates.
    sequencing | Vous réservez les salles, les trains et les intervenants de nos colloques.
    prioritising | Cinquante demandes par jour, et il faut choisir celles qui comptent.
    prioritising | Vous suivrez plusieurs dossiers en même temps.
    prioritising | Sait ce qu’on peut laisser pour la semaine prochaine.
    prioritising | Deux chefs, une assistante : vous voyez qui passe en premier.
    resources | Vous recevez une somme fixe par mois pour toute la crèche et vous faites avec.
    resources | Achète ce qu’il faut, pas plus.
    resources | Utilise les restes pour jeter le moins possible.
    resources | Vous veillez à ce que nous ne soyons jamais à court de gants.
    precision | Un seul chiffre faux dans la dose peut coûter une vie.
    precision | Vous relisez les programmes et les affiches.
    precision | Coupe le verre sur mesure, au demi-millimètre.
    precision | Recopie les numéros de série dans le système sans les mélanger.
    vigilance | Assis la nuit en salle de contrôle, il doit remarquer la seule alarme qui compte.
    vigilance | Vous veillez sur les enfants dans la pataugeoire.
    vigilance | De longs trajets de nuit, les yeux sur la route.
    vigilance | Vous inspectez des bouteilles sur la ligne, des milliers à l’heure.
    reliability | Nous voulons quelqu’un qui fait les choses comme convenu.
    reliability | Respecte la chaîne du froid, toujours.
    reliability | Le courrier doit partir à cinq heures, chaque jour.
    persistence | Vous rappelez trois fois s’il le faut.
    persistence | Certains dossiers durent deux ans, et vous les menez jusqu’au bout.
    persistence | Répète le morceau jusqu’à ce qu’il soit en place.
    persistence | Le refus d’un client ne vous arrête pas.
    challenge | Vous voulez que notre magasin devienne le meilleur de la région.
    challenge | Quelqu’un qui aime être jugé sur ses résultats.
    challenge | Pas la facilité : vous prenez les cas difficiles.
    initiative | Vous voyez une lampe cassée et vous la changez, personne n’a à vous le dire.
    initiative | Vous tenez la filiale seule trois jours par semaine.
    initiative | Signale les problèmes avant qu’on lui pose la question.
    initiative | Il n’y a pas de mode d’emploi, vous construisez le poste vous-même.
    support | Vous vous asseyez avec les nouveaux et vous leur montrez comment on fait.
    support | Aide les résidents à manger et à s’habiller.
    support | Vous reprenez un service quand quelqu’un est malade.
    empathy | Vous remarquez quand un enfant passe une mauvaise journée.
    empathy | Trouve les mots justes avec les proches.
    empathy | Vous conseillez les clients sur les vins et vous vous souvenez de leurs goûts.
    empathy | Met les timides à l’aise.
    sharing | Vous dites à l’équipe du matin ce qui s’est passé la nuit.
    sharing | Médecins, infirmières et brancardiers travaillent tous avec les notes que vous laissez.
    sharing | Nous réglons les choses ensemble, personne ne travaille dans son coin.
    briefing | Vous expliquez aux parents comment fonctionne l’inscription.
    briefing | Écrit des modes d’emploi qu’une nouvelle personne peut suivre.
    briefing | Fait visiter le musée à des groupes.
    briefing | Vous répondez aux journalistes avec des mots simples.
    briefing | Résume vingt pages en une seule.
    negotiation | Vous amenez locataires et propriétaires à se mettre d’accord sur une date.
    negotiation | Doit convaincre des agriculteurs qui ne veulent pas de la route.
    negotiation | Vend des abonnements en porte-à-porte.
    negotiation | Vous faites baisser le prix sans perdre le fournisseur.
    leading | Vous tirez le meilleur des jeunes cuisiniers.
    leading | Recrute, forme et dirige les vendeurs.
    leading | Vous décidez qui sert quelle table.
    pressure | Les jours de match, trois mille personnes veulent boire quelque chose en quinze minutes.
    pressure | Quand l’alarme retentit, chaque geste compte.
    pressure | À midi, la queue va jusque dans la rue.
    pressure | Les délais sont courts et personne ne peut les déplacer.
    flexibility | Les clients changent d’avis, et vous recommencez.
    flexibility | Les tournées sont redessinées en cours de journée.
    flexibility | Vous trouvez vite vos repères dans une situation nouvelle.
    learning | Accepte qu’on lui montre comment nous faisons ici.
    learning | De nouveaux outils arrivent sans cesse et vous aimez les essayer.
    learning | Écoute les conseils.
    improvising | S’il manque un accessoire, vous en fabriquez un en carton.
    improvising | Vous réparez un robinet qui fuit avec ce que vous avez dans la camionnette.
    ideas | Vous inventez des jeux pour les après-midi de pluie.
    ideas | Nous voulons être surpris par vos vitrines.
    systems | On tourne une vanne et quelque chose change trois pièces plus loin : vous y pensez.
    systems | Vous suivez la façon dont le stock, les ventes et le personnel agissent les uns sur les autres.
    precision+reliability | Assistante dentaire. Stérilise les instruments dans les règles et ne confond jamais deux dossiers.
    judgement+pressure | Opérateur d’urgence. En quelques secondes, il faut comprendre ce qui se passe et envoyer les bonnes personnes.
    persistence+negotiation | Commercial en panneaux solaires. On vous ferme la porte dix fois avant qu’une s’ouvre.
    briefing | Médiatrice scientifique, capable de rendre une étude compliquée claire pour un enfant de dix ans.
    resources | Cuisinier pour une cabane de montagne. L’hélicoptère passe une fois par semaine, il faut compter ce qui reste.
    improvising | Concierge pour une école de 1930, les pièces de rechange n’existent plus.
    flexibility | Enseignante remplaçante, une autre classe chaque matin.
    initiative | Développeur à distance. On se parle une fois par semaine, le reste dépend de vous.
    support | Bénévoles accueillants qui prennent les nouveaux par la main.
    cause | Support informatique : on vous dit « ça ne marche pas », et vous trouvez ce que « ça » veut dire.
    precision | Archiviste qui remet chaque document à sa place.
    vigilance | Maître-nageur pour la piscine en plein air. Il ne se passe rien pendant des semaines, puis trois secondes comptent.
    leading | Chef de rang qui occupe huit personnes un samedi soir et garde tout le monde de bonne humeur.
    negotiation | Secrétaire syndical, assis entre la direction et le personnel, qui les amène à se parler.
    reliability | Distribution de journaux, cinq heures du matin, par tous les temps.
    judgement | Conseillère en crédit qui ose dire non.
    sequencing | Organisatrice de mariages, avec une liste pour tout.
    empathy | Entrepreneur de pompes funèbres. Les familles viennent vous voir le pire jour de leur vie.
    persistence | Logopédiste. Les progrès sont lents, et on recommence chaque semaine.
    improvising | Machiniste de théâtre qui répare n’importe quoi avec du ruban et du fil de fer.
    resources | Acheteuse pour une cantine, quatre francs par repas et pas un de plus.
    reliability | Deux rondes par jour, et personne n’a besoin de lui courir après pour le rapport.
    reliability | La procédure est respectée même quand personne ne regarde.
    reliability | Vous tenez le registre de chaque frigo à jour.
    cause | Il trouve le goulot de la chaîne avant d’acheter une autre machine.
    cause | Après un incident, elle regarde ce qui s’est passé et prend des mesures correctives.
    cause | Vous trouvez pourquoi l’ascenseur s’arrête entre deux étages.
    learning | Reste au courant des nouvelles règles de construction.
    learning | Elle vous regarde faire une fois et sait le refaire.
    challenge | Il veut faire le meilleur pain de la ville.
    challenge | Vous voulez dépasser les objectifs, pas seulement les atteindre.
    initiative | Vous gérez les petits projets de façon autonome.
    initiative | Elle remplit le rayon avant que les clients le demandent.
    sharing | Vous faites un point régulier avec les autres filiales.
    sharing | L’équipe suivante doit savoir que la pompe est cassée.
    support | Apporte son aide aux nouveaux pendant les premières semaines.
    support | Si une collègue est débordée, il lâche tout et vient l’aider.
    support | Laisse les résidents boutonner leur chemise quand ils y arrivent.
    leading | Six stagiaires attendent d’elle qu’elle dise quoi faire.
    leading | Vous décidez qui va à quelle table et qui reste au bar.
    leading | Il met les gens là où ils sont les meilleurs.
    precision | Relit chaque contrat avant l’envoi.
    precision | Chaque sac est pesé deux fois.
    resources | Surveille chaque centime des frais de voyage.
    resources | Vous ne commandez ni trop ni trop peu de poisson.
    briefing | Rend les règles d’impôt compréhensibles pour de jeunes parents.
    briefing | Vous présentez les résultats au conseil communal.
    briefing | Il donne des cours aux débutants.
    empathy | Sent qu’un client est inquiet avant qu’il le dise.
    empathy | Elle voit quand c’est trop pour un élève.
    pressure | Vous ne paniquez pas quand quarante personnes arrivent en même temps.
    pressure | Six commandes en trois minutes, c’est un midi normal.
    negotiation | Quand deux voisins se disputent pour une haie, vous trouvez un arrangement avec les deux.
    negotiation | Vous ramenez le syndicat et la direction à la même table.
    ideas | On veut du neuf pour la carte, c’est la même depuis des années.
    persistence | Si les cinq premiers disent non, elle appelle le sixième.
    flexibility | Le planning change chaque semaine et ça vous va.
    prioritising | Quatre téléphones sonnent : lequel prenez-vous en premier ?
    judgement | Vous n’avez jamais tous les éléments et il faut quand même choisir.
    sequencing | La scène se monte dans un ordre exact.
    improvising | Il fabrique une pièce avec un vieux vélo.
    vigilance | Vous êtes devant les écrans toute la nuit et vous voyez la seule voiture qui n’a rien à faire là.
    cause | Corrige les défauts signalés par les utilisateurs et trouve d’où ils viennent.
    sharing+reliability | Documente le code pour que les collègues puissent reprendre.
    improvising+cause | Bricole un contournement quand une bibliothèque ne fait pas ce qu’elle devrait.
    precision | Teste chaque version avant la mise en ligne et note chaque écart.
    cause | Reproduit une panne étape par étape.
    reliability | Installe les mises à jour hors des heures de bureau et contrôle les sauvegardes chaque matin.
    systems+cause | Observe la charge des serveurs et ajoute de la capacité avant que ça coince.
    briefing+empathy | Aide les utilisateurs au téléphone et explique la solution sans jargon.
    support | Installe les nouveaux postes de travail et montre le système aux nouveaux.
    cause | Cherche des régularités dans de grandes quantités de données.
    judgement | Dit à quel point une prévision est sûre, et ce qu’elle ne peut pas dire.
    briefing | Prépare des graphiques que la direction comprend du premier coup d’œil.
    prioritising | Trie les alertes selon l’urgence.
    vigilance | Surveille le réseau pour repérer une activité inhabituelle.
    persistence | Essaie toutes les portes jusqu’à ce qu’une s’ouvre.
    ideas | Conçoit des niveaux qui surprennent le joueur.
    flexibility | Change une règle quand les testeurs s’ennuient.
    ideas | Crée des personnages et leur donne vie.
    precision | Ajuste chaque mouvement image par image.
    sequencing | Tient le calendrier et le budget du projet.
    sharing | Tient tous les services au courant de l’avancement.
    empathy | Regarde les gens utiliser l’application et note où ils bloquent.
    ideas | Dessine plusieurs versions d’une mise en page.
    reliability | Livre les fichiers d’impression à temps.
    ideas | Développe des campagnes pour nos nouveaux produits.
    cause | Mesure quelles annonces marchent et lesquelles ne marchent pas.
    sharing | Fait la coordination entre la vente, le graphisme et l’agence.
    briefing | Rédige les communiqués et répond aux questions des journalistes.
    briefing+ideas | Écrit des publications pour les réseaux sociaux.
    negotiation | Convient des prix et des délais avec les clients.
    challenge | Atteint ses objectifs de vente chaque mois.
    empathy+negotiation | Fait visiter des appartements et répond aux doutes des acheteurs.
    negotiation | Conclut la vente.
    empathy | Prend les appels de clients dont le colis n’est pas arrivé.
    prioritising+pressure | Traite jusqu’à quatre-vingts appels par jour.
    precision | Saisit les factures et fait le rapprochement des comptes.
    reliability | Établit les comptes annuels conformément à la loi.
    reliability | Dépose la déclaration d’impôt dans les délais.
    precision | Contrôle les livres des sociétés clientes.
    judgement | Décide quelles constatations sont graves.
    cause | Analyse les chiffres des sociétés cotées.
    precision | Rapproche les paiements et les factures.
    persistence | Envoie des rappels aux clients qui n’ont pas payé.
    empathy+briefing | Conseille les familles pour leur crédit immobilier.
    judgement | Vérifie si un client peut supporter le crédit.
    cause | Analyse comment une entreprise fonctionne et où elle perd du temps.
    briefing | Présente ses recommandations à la direction.
    sequencing | Établit le plan du projet et fixe des jalons.
    leading | Dirige une équipe de projet de huit personnes.
    resources | Tient le projet dans le budget.
    prioritising | Décide quelles fonctions entrent dans la prochaine version.
    empathy | Interroge les clients sur leurs besoins.
    support | S’occupe des nouveaux employés pendant leurs premières semaines.
    negotiation | Règle les différends entre employés et responsables.
    leading | Est responsable d’une équipe de cinq personnes aux RH.
    briefing | Donne des cours à des groupes de vingt personnes.
    flexibility | Adapte le cours au niveau du groupe.
    support | Aide chaque participant à progresser.
    support+empathy | Lave et habille les résidents et les aide à manger.
    sharing | Remplit le dossier de soins à la fin de chaque service.
    judgement | Évalue l’état d’un patient et appelle le médecin en cas de doute.
    empathy | Réconforte les proches.
    cause+judgement | Pose un diagnostic et décide du traitement.
    briefing | Explique aux patients ce qu’ils ont.
    pressure | Travaille aux urgences quand plusieurs patients arrivent en même temps.
    sharing+briefing | Remet le patient à l’hôpital avec un compte rendu clair.
    persistence+cause | Répète les expériences jusqu’à ce que le résultat tienne.
    cause | Pose des hypothèses et les teste.
    precision+reliability | Prépare les échantillons et consigne chaque résultat.
    reliability | Nettoie et étalonne les appareils tous les jours.
    briefing | Apprend aux enfants à lire et à compter.
    support | Soutient les élèves en difficulté.
    empathy | Discute avec les parents.
    sequencing | Prépare les leçons pour toute la semaine.
    ideas | Trouve une nouvelle façon d’aborder un sujet aride.
    precision | Prépare et emballe les commandes sans les mélanger.
    reliability | Charge le camion à l’heure.
    sharing | Signale au bureau quand un article manque.
    vigilance | Conduit huit heures par jour et reste attentif.
    reliability | Respecte les pauses et les limitations de vitesse.
    sequencing | Prévoit le meilleur trajet à travers la ville.
    sequencing | Organise les transports par route, par rail et par mer.
    flexibility | Trouve un autre transporteur quand un camion tombe en panne.
    leading | Dirige les corps de métier sur le chantier.
    reliability | Fait respecter les règles de sécurité sur le chantier.
    sequencing | Veille à ce que le matériel arrive avant les ouvriers.
    resources | Commande le béton pour qu’il n’en reste pas.
    precision | Lit les schémas électriques et raccorde les câbles correctement.
    reliability | Teste chaque installation avant de la remettre.
    precision | Calcule les charges et vérifie les plans.
    judgement | Évalue l’état des ponts.
    cause | Répare les lignes de production après une panne.
    initiative | Entretient les machines avant qu’elles tombent en panne.
    systems | Règle la machine et corrige les paramètres pendant qu’elle tourne.
    vigilance | Regarde la ligne pendant huit heures et l’arrête quand une pièce est de travers.
    precision | Mesure les pièces finies et écarte celles qui sont hors tolérance.
    sharing | Signale tout de suite les défauts à la production.
    systems | Améliore le procédé et mesure l’effet.
    cause | Cherche pourquoi on jette autant de matière.
    leading | Dirige une brigade de six cuisiniers.
    resources | Calcule les menus et limite le gaspillage.
    pressure | Envoie quatre-vingt-dix assiettes en une heure.
    ideas | Crée une nouvelle carte chaque saison.
    empathy | Accueille les clients et conseille un vin.
    support | Débarrasse les tables des collègues quand ils sont débordés.
    pressure | Sert une terrasse pleine un dimanche de soleil.
    empathy | Accueille les clients, prend les réservations et traite les réclamations.
    precision | Encaisse et fait la caisse le soir.
    negotiation+empathy | Conseille les clients dans le choix de chaussures et conclut la vente.
    ideas+precision | Arrange la vitrine.
    leading | Dirige un magasin de douze employés.
    resources | Commande la marchandise et évite les restes.
    negotiation | Représente les clients au tribunal et négocie des accords.
    briefing | Explique aux clients quelles sont leurs chances.
    reliability | Tient les délais du tribunal.
    precision | Lit les contrats et remarque la clause qui manque.
    reliability | Contrôle que l’entreprise suit les règles.
    negotiation+persistence | Tient tête aux cadres quand une règle n’est pas respectée.
    cause+briefing | Fait des recherches sur un sujet et rédige une note pour la ministre.
    judgement | Pèse le pour et le contre.
    judgement+pressure | Intervient dans des bagarres et décide vite.
    briefing | Rédige des rapports qui tiennent devant un tribunal.
    pressure | Entre dans des bâtiments en feu.
    sharing | Travaille main dans la main avec l’équipage.
    reliability | Entretient le matériel pour qu’il marche à tout moment.
    resources | Veille à ce que les dons soient bien utilisés.
    leading | Dirige le personnel local dans trois pays.
    flexibility | Modifie le programme quand la route est inondée.
    empathy | Écoute les familles en difficulté.
    support | Aide les gens à remplir leurs demandes et à trouver un logement.
    negotiation | Fait la médiation entre les locataires et le propriétaire.
    cause | Enquête sur une histoire et recoupe les sources.
    persistence | N’abandonne pas quand personne ne veut parler.
    reliability | Rend l’article avant l’heure de bouclage.
    ideas | Trouve un angle que personne n’a.
    ideas+briefing | Écrit pour notre site des textes qu’on a plaisir à lire.
    judgement | Prend la décision finale sur les investissements.
    systems | Garde un œil sur toute l’entreprise et sur l’effet des services les uns sur les autres.
    leading | Confie des responsabilités et fait confiance à l’équipe.
    sequencing | Planifie la production du mois suivant.
    systems | Veille à ce que le travail circule bien entre les services.
    leading | Répartit le travail dans l’équipe.
    support | Accompagne les membres de l’équipe dans leurs progrès.
    negotiation | Règle les conflits dans l’équipe.
    sequencing | Fixe les rendez-vous et réserve les voyages.
    precision | Relit les lettres et les présentations.
    prioritising | S’occupe en même temps du courrier, du téléphone et des visiteurs.
    sharing | Prend les messages et les transmet.
  `,
}

/**
 * Sentences that speak of a skill and in which it is not found yet. Whoever wants to improve the word
 * tables can begin here.
 */
export const KNOWN_GAPS: Record<Lang, string> = {
  en: `
    ideas | Comes up with new recipes every week.
    resources | Buys what is needed, no more.
    resources | The van holds thirty boxes, so you think about what goes in.
    reliability | The keys are with you: if you do not come, nobody gets in.
    reliability | You feed the animals every day, holidays included.
    reliability | The post has to leave at five, every day.
    support | If the kitchen is drowning, you go and wash up.
    flexibility | On Monday you are at the till, on Tuesday in the stock room.
    learning | You do not have to know our machines yet, but you want to get to know them.
    learning | New tools arrive all the time and you like to try them out.
    empathy | Hairdresser for our salon, somebody customers like to come back to.
    sequencing | Site foreman: four trades, one crane, and nobody should be standing around.
    ideas | Copywriter with surprising headlines.
    cause | IT support: a user says "it does not work", and you find out what "it" is.
    prioritising | Practice secretary. The phone rings, somebody is at the desk and the doctor wants a file.
    leading | Head waiter who keeps eight people busy and happy on a Saturday.
    systems | Water engineer. If you raise the pressure in one valley, the next one feels it.
    sequencing | Wedding planner with a checklist for everything.
    sharing | Air traffic: everyone on the frequency must know the same thing.
    systems | Close one road and the jam moves two streets further; you think of that first.
    persistence+initiative | Wins new customers by phone and follows up on every offer.
    negotiation | Finds a solution that suits the customer and the company.
    judgement+empathy | Conducts job interviews and chooses together with the department.
  `,
  fr: `
    resources | Doit se débrouiller avec deux personnes et une camionnette.
    resources | La camionnette contient trente caisses, alors vous réfléchissez à ce que vous chargez.
    precision | Il voit une couture de travers à deux mètres.
    reliability | C’est vous qui avez les clés : si vous ne venez pas, personne n’entre.
    reliability | Vous nourrissez les animaux tous les jours, y compris pendant les fêtes.
    support | Quand la cuisine est débordée, vous allez faire la vaisselle.
    empathy | Beaucoup de gens qui nous appellent sont bouleversés, et vous écoutez d’abord.
    sharing | Vous faites en sorte que la vente et la production se parlent.
    leading | Six personnes comptent sur vous le matin pour savoir ce qu’elles ont à faire.
    flexibility | Lundi vous êtes à la caisse, mardi à la réserve.
    learning | Vous ne connaissez pas encore nos machines, mais vous avez envie de les découvrir.
    improvising | Pas d’internet dans la vallée : vous vous arrangez.
    ideas | Vous cherchez des manières de faire que personne ici ne connaît.
    empathy | Coiffeuse pour notre salon, quelqu’un chez qui les clientes aiment revenir.
    sequencing | Contremaître : quatre corps de métier, une seule grue, et personne ne doit attendre les bras croisés.
    sharing | Infirmier de nuit. La relève du matin doit être complète, sinon l’équipe de jour travaille à l’aveugle.
    ideas | Conceptrice-rédactrice qui trouve des titres auxquels personne ne s’attend.
    learning | Comptable débutant. Vous ne savez pas encore tout, et vous le dites quand vous ne savez pas.
    prioritising | Secrétaire médicale. Le téléphone sonne, quelqu’un attend au guichet et la doctoresse veut un dossier.
    challenge | Pâtissière qui veut décrocher une étoile avec nous.
    systems | Ingénieure en eau. Si vous montez la pression dans une vallée, la suivante le sent.
    sharing | Contrôle aérien : tout le monde sur la fréquence doit savoir la même chose.
    systems | On ferme une rue et le bouchon se déplace deux rues plus loin ; vous y pensez avant.
    persistence+initiative | Gagne de nouveaux clients par téléphone et relance chaque offre.
    negotiation | Trouve une solution qui convient au client et à l’entreprise.
    judgement | Recommande d’acheter ou de vendre.
    judgement+empathy | Mène les entretiens d’embauche et choisit avec le service concerné.
    reliability+precision | Distribue les médicaments selon l’ordonnance du médecin.
    judgement+pressure | Décide sur place de ce qui doit se faire en premier.
    empathy+support | Monte les colis jusqu’à la porte des personnes âgées.
  `,
}

/**
 * Sentences every advert has and that ask for no skill at all.
 */
export const NEUTRAL: Record<Lang, string> = {
  en: `
    Want to know more? Write to us.
    Every person matters to us.
    Each employee counts.
    We are looking for staff for our restaurant.
    We hire people all year round.
    28 days of holiday included.
    The contract runs from May to the end of September.
    Monday to Friday, 8 am to 5 pm.
    Monday, Tuesday and Thursday, 60 %.
    Located within 10 minutes of the station.
    You will be on your feet most of the day.
    You will get to know our company in the first week.
    Paid parental leave of 16 weeks.
    For more details see our website.
    We offer made-to-measure kitchens.
    Talents of today and tomorrow.
    Looking for something new?
    Apply with your CV by the end of the month.
    You will play a pivotal role in our growth.
    A position in the heart of Leeds.
    The team consists of twelve people.
    Salary according to experience.
    Free parking and a canteen on site.
    Start date: 1 March or by arrangement.
    The building has four floors and a lift.
    You report to the head of finance.
    Please send your application to the address below.
    Degree in business administration or similar.
    Driving licence category B.
    The shop sells shoes and bags.
    Our customers come from all over Europe.
    We were founded in 1987.
    The role is permanent and full time.
    Thrift shop, twenty hours a week.
    A company car is available.
    The library has a large reading room.
    Fixed-term contract, twelve months, with the option to extend.
    Our offices are open plan.
    The hospital belongs to the city.
    You work in shifts.
    Applications without a photo, please.
    Technical drawing and CNC machines.
    You are 18 or older.
    Work clothes are provided.
    We look forward to your application.
    Cleaning products are supplied.
    The hotel has 60 rooms.
    Experience with SAP.
    Knowledge of accounting standards.
    Truck driver for local deliveries.
    The job is based in Geneva.
    No manual handling required.
    We are a leader in clinical research.
    Bonus after the first year.
    Our mission is to make travel easier.
    Equal pay for equal work.
    The interview takes place online.
    You have finished an apprenticeship as an electrician.
    Working hours vary with the season.
    Lunch is free on Fridays.
    What you need to know about us.
    Here is what you need.
    What we expect from you
    What we offer
    What you will find with us.
    Tell us when you can start.
    We will train you before you start.
    Let us show you round.
    Interested? Then we want to hear from you.
    The best hotel in the region.
    The company sells tickets online.
    Nothing to lose, everything to gain.
    An open house takes place on Friday.
    You will find us behind the station.
    Our office is ten kilometres from the centre and can be reached in fifteen minutes.
    We keep the current opening hours over the summer.
    Wages are paid on the 25th of every month.
    Changes the bed linen every morning.
    The team has been the same for ten years.
    We find new sources of income for small clubs.
    Interviews take place in two weeks.
    The contract must be signed on 1 March.
    During the course of the year we give two parties.
    Looks after an old lady at home.
    Product line for kids, men and ladies.
  `,
  fr: `
    Vous voulez en savoir plus ? Écrivez-nous.
    Chaque collaborateur compte.
    Notre équipe est au savoir-faire reconnu.
    Une équipe au savoir-faire reconnu vous attend.
    Les défis d’aujourd’hui et de demain.
    Travaillons ensemble !
    Contrat jusqu’à la fin du projet.
    Du lundi au vendredi, de 8 h à 17 h.
    Lundi, mardi et jeudi, 60 %.
    À 10 minutes de la gare.
    Postulez en 2 minutes.
    Vous serez debout une grande partie de la journée.
    Vous ferez la connaissance de l’ensemble de l’équipe la première semaine.
    Congé parental de 16 semaines.
    Des solutions sur mesure pour nos clients.
    Objectifs à court et moyen terme.
    Assurer la veille technologique du service.
    L’équipe compte plus de vingt personnes.
    Notre groupe compte 300 collaborateurs sur deux sites.
    Envie de découvrir un nouveau métier ?
    En résumé, un poste stable.
    Niveau avancé en allemand.
    Un poste au cœur de Lyon.
    Salaire selon expérience.
    Parking gratuit et cantine sur place.
    Entrée en fonction : 1er mars ou à convenir.
    Le bâtiment a quatre étages et un ascenseur.
    Vous dépendez de la direction financière.
    Merci d’envoyer votre dossier à l’adresse ci-dessous.
    Diplôme en gestion d’entreprise ou équivalent.
    Permis de conduire B.
    Le magasin vend des chaussures et des sacs.
    Notre clientèle vient de toute l’Europe.
    L’entreprise a été fondée en 1987.
    Poste fixe à plein temps.
    Une voiture de fonction est à disposition.
    La bibliothèque a une grande salle de lecture.
    Contrat à durée déterminée de douze mois.
    Nos bureaux sont en open space.
    L’hôpital appartient à la ville.
    Vous travaillez en équipes de jour et de nuit.
    Dossiers sans photo, s’il vous plaît.
    Dessin technique et machines à commande numérique.
    Vous avez 18 ans ou plus.
    Les vêtements de travail sont fournis.
    Nous nous réjouissons de recevoir votre candidature.
    Les produits de nettoyage sont fournis.
    L’hôtel compte 60 chambres.
    Expérience avec SAP.
    Connaissance des normes comptables.
    Chauffeur poids lourd pour des livraisons locales.
    Le poste est basé à Genève.
    Nous sommes leader de la recherche clinique.
    Prime après la première année.
    Notre mission est de rendre les voyages plus faciles.
    À travail égal, salaire égal.
    L’entretien a lieu en ligne.
    Vous avez terminé un apprentissage d’électricienne.
    Les horaires changent avec la saison.
    Le repas est offert le vendredi, sans oublier le café.
    Nous cherchons une personne connaissant la région.
    La mise sur le marché est prévue en juin.
    Ce que vous devez savoir sur nous.
    Ce que nous attendons de vous
    Ce que nous offrons
    Montrez-nous ce que vous savez faire.
    Dites-nous quand vous pouvez commencer.
    Laissez-vous guider.
    Vous débordez d’énergie ?
    Rien à perdre, tout à gagner.
    Le meilleur hôtel de la région.
    L’entreprise vend des billets en ligne.
    Une journée portes ouvertes a lieu vendredi.
    Vous nous trouverez derrière la gare.
    Notre équipe vous montrera tout.
    Cela dépend de votre formation.
    Nous cherchons neuf collaborateurs pour l’été.
    Le salaire est versé le 25 de chaque mois.
    Les informations données au cours de l’entretien restent entre nous.
    La même équipe depuis dix ans.
    Change les draps chaque matin.
    Nous trouvons de nouvelles sources de financement pour les associations.
    Notre bureau est à dix kilomètres du centre, soit quinze minutes en train.
    La moitié des dossiers est déjà triée.
    Aide une dame de quatre-vingts ans à faire ses courses.
    Coiffeuse pour dames et messieurs.
    Le contrat commence le 1er mars.
  `,
}

/**
 * What a company says of itself. None of it is a wish, whatever fine words it uses.
 */
export const OF_THE_COMPANY: Record<Lang, string> = {
  en: `
    We are a fast-growing, innovative company with a passion for curious minds.
    Our leadership team believes in creativity.
    The Harbour Museum is a curious, creative and ambitious place.
    We are a family business founded in 1962.
    Our company offers you a dynamic environment.
    Founded in 1980, we now employ 300 people and keep innovating.
    Leader in food distribution, the group invests in innovation.
    Family business in the heart of Bern, creative and curious.
    Start-up in Lyon with big ambitions.
    By joining us you become part of an ambitious team.
    Our agency has won prizes for its creativity.
    We’re a creative studio of twelve.
    Since 1990 our bakery has stood for precision.
    You will join an ambitious, creative company.
  `,
  fr: `
    Entreprise familiale créative et dynamique, nous cultivons l’audace et l’esprit d’innovation depuis 1987.
    Nous sommes une entreprise innovante et ambitieuse.
    Notre cabinet est reconnu pour sa rigueur et sa créativité.
    Notre équipe est jeune, dynamique et créative.
    La société Dupont est un acteur innovant du secteur.
    Leader européen de la logistique, le groupe mise sur l’innovation.
    PME de 40 personnes, créative et ambitieuse.
    Depuis 1990, notre maison cultive la précision.
    En nous rejoignant, vous intégrez une équipe ambitieuse.
    Le groupe compte 3000 collaborateurs et place l’innovation au centre.
    Fondée en 1980, l’entreprise emploie 300 personnes.
    Située à Genève, notre agence défend la créativité.
    Vous rejoignez une entreprise ambitieuse et innovante.
  `,
}

/**
 * Sentences that look much the same and do speak of the person or the work.
 */
export const OF_THE_WORK: Record<Lang, string> = {
  en: `
    Hotel receptionist, works alone at night and decides what can wait.
    Bank clerk who explains things in plain words.
    Museum guide who can explain a painting to children.
    Team player with an eye for detail.
    Team Spirit & Mindset: You possess high enthusiasm, creativity, and a strong willingness to work in an international team.
    School caretaker, sees what needs doing.
    The hotel receptionist is alone at night and sorts out what goes wrong.
    The person greets the guests of the hotel and settles their complaints.
    The restaurant is small, so you work alone and sort out what goes wrong.
    The candidate joins a team of five and plans the rota.
    The job is in a small school, and every day is different.
    Place the goods on the shelf and check every date.
    Restaurant kitchen, Saturday nights are full.
    Our team needs somebody who keeps the overview.
    Our team counts on you to keep the stock in order.
    The school secretary explains the forms to the parents.
  `,
  fr: `
    La personne accueille les clients de l’hôtel et règle les imprévus seule.
    Le poste est dans une petite équipe où chacun aide l’autre.
    La réceptionniste de l’hôtel décide seule la nuit.
    Équipe de nuit : infirmière qui sait prioriser.
    École primaire : une enseignante qui explique clairement.
    L’équipe du matin ouvre le magasin et vérifie chaque caisse.
    Le restaurant est petit, vous travaillez seul et vous réglez les imprévus.
    La directrice de l’école répartit le travail entre douze enseignants.
    Le bureau reçoit cent appels par jour, il faut savoir trier.
    Responsable d’équipe dans un hôtel, organise les horaires.
    Maison de retraite : aide-soignante ponctuelle.
  `,
}

/**
 * How a text begins when the job is named, and a few that only seem to name one: job on file or "-" | text
 */
export const OPENINGS: Record<Lang, string> = {
  en: `
    nurse | We need two nurses for the night shift.
    hotel-receptionist | Receptionist for a small hotel by the lake.
    - | Claims handler. You read reports and spot what doesn't add up.
    - | Trainee optician for our shop in the station.
    it-support-technician | IT person for a primary school. Teachers ring because the projector doesn't work.
    chef | Cook wanted for a school canteen, 300 meals a day.
    truck-driver | HGV driver, nights, Leeds to Dover.
    waiter | Looking for waiting staff for the summer terrace.
    warehouse-worker | Our warehouse in Hull needs forklift drivers.
    primary-teacher | Teacher for a primary class of 24.
    secondary-teacher | Maths teacher, secondary school, 80%.
    - | Teaching assistant for a nursery.
    electrician | Electrician with own van.
    - | Gardener for the town parks.
    - | Bus driver for the night lines.
    - | Hairdresser, two days a week. Customers and cooks from the restaurant next door.
    accountant | We are hiring an accountant who enjoys talking to clients.
    team-lead | Team leader for a call centre of 20 agents.
    customer-support-agent | Call centre agent, French speaking customers.
    sales-representative | Sales rep for medical devices in the north.
    - | Someone who conducts interviews for a survey.
    product-manager | Product manager for our booking app.
    project-manager | A project manager to run three building projects at once.
    - | You report to the head of finance and manage two projects.
    lawyer | In-house lawyer for a food company.
    social-worker | Social worker for a refuge.
    physician | GP for a village practice.
    lab-technician | Lab technician, blood samples.
    - | Library assistant, 60%.
    - | Dog groomer. Nurses, teachers and doctors bring us their dogs.
    store-manager | Store manager for our second shop in Bath.
    retail-salesperson | Shop assistant in a shoe shop.
    quality-inspector | Quality inspector for a chocolate factory.
    - | A person who tests water in swimming pools.
    graphic-designer | Graphic designer for a small publisher.
    administrative-assistant | Medical secretary, half days.
    firefighter | Firefighters for the airport station.
    journalist | Local reporter, evenings and weekends.
  `,
  fr: `
    nurse | Nous cherchons deux infirmières pour la nuit.
    hotel-receptionist | Réceptionniste dans un petit hôtel au bord du lac.
    - | Vous rédigez des rapports et vous conseillez les clients d'une fiduciaire.
    - | Conseillez nos clients avec le sourire !
    chef | Cuisinière pour une cantine scolaire, 300 repas par jour.
    - | Aide de cuisine, le soir.
    truck-driver | Chauffeur poids lourd, de nuit.
    waiter | On cherche des serveuses pour la terrasse cet été.
    warehouse-worker | Cariste avec permis, dépôt de Nantes.
    primary-teacher | Enseignante primaire, 24 élèves.
    secondary-teacher | Prof de maths au collège.
    electrician | Électricien indépendant avec sa camionnette.
    - | Jardinier pour les parcs de la ville.
    - | Coiffeuse deux jours par semaine.
    accountant | Comptable qui aime parler aux clients.
    team-lead | Cheffe d'équipe pour un centre d'appels de vingt personnes.
    customer-support-agent | Conseillère clientèle par téléphone.
    sales-representative | Commerciale pour des appareils médicaux dans le nord.
    - | Le service commercial cherche une personne de confiance pour l'accueil.
    project-manager | Un chef de projet pour mener trois chantiers à la fois.
    - | Nos médecins et nos infirmières vous attendent : agent d'entretien au CHU.
    lawyer | Avocate dans une étude de six personnes.
    social-worker | Éducatrice sociale dans un foyer.
    physician | Médecin de famille dans un village.
    - | Assistante dentaire à 80 %.
    store-manager | Gérante pour notre deuxième boutique.
    retail-salesperson | Vendeuse en chaussures.
    electrician | Apprenti électricien.
    - | Gérez les stocks et passez les commandes.
    - | Encadrer des jeunes en atelier bois.
    - | Bibliothécaire à mi-temps.
    hr-officer | Chargée de recrutement pour un hôpital.
    construction-site-manager | Conducteur de travaux pour l'agrandissement d'une école.
    logistics-coordinator | Dispatcheur pour vingt-deux camions.
    administrative-assistant | Secrétaire médicale, matin seulement.
    firefighter | Sapeurs-pompiers pour l'aéroport.
    policy-officer | Chargé de mission transports à la région.
    data-analyst | Analyste de données dans une assurance.
  `,
}
