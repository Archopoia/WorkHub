import type { House, Job } from '@/hiring/model'
import { bothWays, duration } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import { catalogue, type PlaceCard } from '@/quests/catalogue'
import { PRACTICE } from '@/science/practice'
import { RUNGS, rungOf, type Rung } from '@/science/rungs'
import { facet } from '@/science/taxonomy'
import { dated, theirs } from './words'

/**
 * What somebody is told before the first step that counts.
 *
 * It stands outside the story, in plain words, and is made from the job itself, so it cannot say
 * less than what happens. The short part is what everybody should know, the full part is one tap
 * away. Nobody is asked to agree, because whoever wants a job is not free to refuse. They are told
 * what will happen, and shown the other way in.
 */

/** Goes up when the text changes in a way that matters. Every application remembers which one was read. */
export const NOTICE_EDITION = 2

/** One heading of the notice with its sentences, each a paragraph or a line of its own. */
export interface NoticePart {
  id: string
  name: Text
  says: Text[]
}

export interface Notice {
  edition: number
  title: Text
  short: NoticePart[]
  /** What the door to the full part is called. */
  more: Text
  full: NoticePart[]
  /** Ticked before an application begins: that it was read, never "I agree". */
  read: Text
  start: Text
  /** The way without the game. */
  plain: Text
  later: Text
}

const FRAME = {
  title: { en: 'This quest is part of your application', fr: 'Cette quête fait partie de votre candidature' },
  more: { en: 'Everything else, in detail', fr: 'Tout le reste, en détail' },
  read: { en: 'I have read this', fr: 'J’ai lu ce texte' },
  start: { en: 'Start my application', fr: 'Commencer ma candidature' },
  plain: { en: 'Another way to apply', fr: 'Postuler autrement' },
  later: { en: 'Not now', fr: 'Plus tard' },
}

const NAMES = {
  job: { en: 'The job', fr: 'Le poste' },
  skills: { en: 'What we look at', fr: 'Ce que nous regardons' },
  record: { en: 'What we record', fr: 'Ce que nous enregistrons' },
  never: { en: 'What we never record', fr: 'Ce que nous n’enregistrons jamais' },
  who: { en: 'Who reads it', fr: 'Qui le lit' },
  decides: { en: 'Who decides', fr: 'Qui décide' },
  known: { en: 'How much is known', fr: 'Ce que l’on en sait' },
  time: { en: 'Time', fr: 'Durée' },
  other: { en: 'Another way to apply', fr: 'Une autre façon de postuler' },
  data: { en: 'Your data', fr: 'Vos données' },

  responsible: { en: 'Who answers for this', fr: 'Qui en répond' },
  roles: { en: 'Who does what', fr: 'Qui fait quoi' },
  next: { en: 'What happens next', fr: 'La suite' },
  places: { en: 'What is noted at each place', fr: 'Ce qui est noté dans chaque lieu' },
  exactly: { en: 'What is recorded, exactly', fr: 'Ce qui est enregistré, exactement' },
  counting: { en: 'How it is counted', fr: 'Comment on compte' },
  basis: { en: 'Why this is allowed', fr: 'Pourquoi c’est permis' },
  optional: { en: 'What you may leave out', fr: 'Ce que vous pouvez laisser de côté' },
  where: { en: 'Where it goes', fr: 'Où cela va' },
  kept: { en: 'How long it is kept', fr: 'Combien de temps on le garde' },
  rights: { en: 'What you can ask for', fr: 'Ce que vous pouvez demander' },
  ease: { en: 'Playing more easily', fr: 'Jouer plus facilement' },
  before: { en: 'If you know a place already', fr: 'Si vous connaissez déjà un lieu' },
} satisfies Record<string, Text>

const T = {
  job: { en: '{title}, {house}, {place}. Published on {published}. The quest is made by WorkHub.', fr: '{title}, {house}, {place}. Publié le {published}. La quête est faite par WorkHub.' },
  skill: { en: '{skill}, for this task: “{task}”', fr: '{skill}, pour cette tâche : « {task} »' },
  noPlace: { en: '{skill}: no place of this quest looks at it. That is a question for the interview.', fr: '{skill} : aucun lieu de cette quête ne porte dessus. C’est une question pour l’entretien.' },
  record: { en: 'Your choices and what came of them, in these places: {places}. Before each one you read what is noted there.', fr: 'Vos choix et ce qu’ils ont donné, dans ces lieux : {places}. Avant chacun, vous lisez ce qui y est noté.' },
  never: {
    en: 'The movements of your hand, your voice, your face, where you are, or anything outside these places. Reflexes, spelling and the clothes of your character never count.',
    fr: 'Les mouvements de votre main, votre voix, votre visage, l’endroit où vous êtes, ni rien en dehors de ces lieux. Les réflexes, l’orthographe et les habits de votre personnage ne comptent jamais.',
  },
  who: {
    en: 'The people who hire at {house}. While you play they see your name, your progress, when you were last there, and short notes on these skills. The notes have no total and compare you with nobody. They do not tell your device, or whether you took the plain pages. You read the same notes. They first read your written answers without your name.',
    fr: 'Les personnes qui recrutent chez {house}. Pendant que vous jouez, elles voient votre nom, les lieux que vous avez terminés, le moment de votre dernier passage et des notes courtes sur ces compétences, au fur et à mesure. Ces notes n’ont pas de total et ne vous comparent à personne. Elles ne disent ni votre appareil, ni si vous avez pris les pages simples. Vous lisez les mêmes notes. Vos réponses écrites n’arrivent que lorsque vous les envoyez, et sont d’abord lues sans votre nom.',
  },
  decides: {
    en: '{decider}, {role}. An invitation depends on your written answers, never on the quest. If more people are suitable than there are interviews, lots may be drawn. The quest alone never decides. You have an answer by {answers}, with the reason.',
    fr: '{decider}, {role}. Une invitation dépend de vos réponses écrites, jamais de la quête. Si plus de personnes conviennent qu’il n’y a d’entretiens, un tirage au sort est possible. La quête seule ne décide jamais. Vous avez une réponse au plus tard le {answers}, avec la raison.',
  },
  time: { en: 'It takes {time}. You can stop at any point and go on another day, until {closes}. The clock counts only in places that say so.', fr: 'Il faut {time}. Vous pouvez vous arrêter à tout moment et reprendre un autre jour, jusqu’au {closes}. Le temps ne compte que dans les lieux qui l’annoncent.' },
  other: { en: 'The same places as plain pages, without the game. They count the same. You can change over at every place and need no reason. {house} is not told.', fr: 'Les mêmes lieux en pages simples, sans le jeu. Elles comptent autant. Vous pouvez changer à chaque lieu, sans donner de raison. {house} n’en sait rien.' },
  settings: { en: 'In the game, the settings help with reading, hands and camera.', fr: 'Dans le jeu, les réglages aident pour la lecture, les mains et la caméra.' },
  data: {
    en: 'While you play, only what is named above goes to {house}. The rest stays on this device until you send it. If you never do, {house} forgets you when the job closes. {house} keeps your application until three months after its answer, at the latest until {until}. You can see it, copy it, have it corrected or deleted, object to its use, ask for somebody else to look at it, or complain to an authority.',
    fr: 'Pendant que vous jouez, seul ce qui est nommé plus haut part chez {house}. Le reste demeure sur cet appareil jusqu’à l’envoi. Si vous n’envoyez rien, {house} oublie votre progression à la clôture de l’offre. {house} garde votre candidature jusqu’à trois mois après sa réponse, au plus tard jusqu’au {until}. Vous pouvez la voir, la copier, la faire corriger ou supprimer, vous opposer à son usage, demander qu’une autre personne la relise, ou saisir une autorité.',
  },

  house: { en: '{house}, {town}. You reach {name} at {email}.', fr: '{house}, {town}. Pour joindre {name} : {email}.' },
  privacy: { en: 'For questions about your data: {guardian}, {post}, {address}.', fr: 'Pour les questions sur vos données : {guardian}, {post}, {address}.' },
  noPrivacy: { en: 'For questions about your data, use the same address. {house} has not named anybody else.', fr: 'Pour les questions sur vos données, utilisez la même adresse. {house} n’a nommé personne d’autre.' },
  workhub: { en: 'WorkHub makes the places and the rules by which they count. Its front page says who is behind it and how to write to them.', fr: 'WorkHub fait les lieux et les règles qui servent à compter. Sa page d’accueil dit qui est derrière et comment leur écrire.' },
  roles: { en: '{house} chose the skills, reads your application and decides. WorkHub built the places, counts what is done there and answers for the rules. Whatever you want to ask for, you can turn to either.', fr: '{house} a choisi les compétences, lit votre candidature et décide. WorkHub a construit les lieux, compte ce qui s’y fait et répond des règles. Pour toute demande, vous pouvez vous adresser à l’un ou à l’autre.' },
  reading: { en: 'From {reading}, {house} reads all written answers together, one question after the other, without names.', fr: 'À partir du {reading}, {house} lit toutes les réponses écrites ensemble, une question après l’autre, sans les noms.' },
  invited: { en: 'Interviews promised: {interviews}, if that many people are suitable. If more are, {house} may make a short call first, or draw lots.', fr: 'Entretiens promis : {interviews}, si autant de personnes conviennent. S’il y en a davantage, {house} peut d’abord passer un court appel, ou tirer au sort.' },
  talk: { en: 'In the interview everybody gets the same questions.', fr: 'À l’entretien, tout le monde reçoit les mêmes questions.' },
  reason: { en: 'The answer gives the reason in the words of whoever decided, and says what part the quest played.', fr: 'La réponse donne la raison, avec les mots de la personne qui a décidé, et dit quel rôle la quête a joué.' },
  noted: { en: '{spot}: “{notice}”', fr: '{spot} : « {notice} »' },
  first: { en: 'Every place begins with a try. Nothing counts before it is over.', fr: 'Chaque lieu commence par un essai. Rien ne compte avant la fin de cet essai.' },
  plume: { en: 'In the game, a small bird called Plume sits down and writes for as long as something counts. When it stops, nothing is noted any more.', fr: 'Dans le jeu, un petit oiseau nommé Plume se pose et écrit tant que quelque chose compte. Quand il s’arrête, plus rien n’est noté.' },
  own: { en: 'On your device: each choice and the second in which you made it, the tasks you were given, whether you played or took the plain page, the kind of device, the language, and whether the picture moved smoothly.', fr: 'Sur votre appareil : chaque choix et la seconde où vous l’avez fait, les tâches reçues, le jeu ou la page simple, le type d’appareil, la langue, et si l’image avançait sans à-coups.' },
  theirs: { en: 'To {house} go the notes and, for its program only, the choices behind them. The program counts again to check the notes, then forgets the choices. The seconds go along only where a note cannot be counted without them.', fr: '{house} reçoit les notes et, pour son programme seulement, les choix qui sont derrière. Le programme recompte pour vérifier les notes, puis oublie les choix. Les secondes ne partent avec eux que si une note ne peut pas être comptée autrement.' },
  fingerprint: { en: 'If this page has a mailbox, the mailbox gets a fingerprint of your record from time to time while you play. Nothing can be read from it. It shows later that the record was made at that time.', fr: 'Si cette page a une boîte aux lettres, celle-ci reçoit de temps en temps une empreinte de votre enregistrement pendant que vous jouez. On ne peut rien y lire. Elle montre plus tard que l’enregistrement date bien de ce moment.' },
  rules: { en: 'By written rules, the same for everybody. Anybody can read them. No AI watches you, judges you or talks with you.', fr: 'Selon des règles écrites, les mêmes pour tout le monde. Chacun peut les lire. Aucune IA ne vous observe, ne vous juge ni ne vous parle.' },
  alike: { en: 'Everybody who applies for this job goes to the same places, at the same level. The tasks there differ a little from one person to the next.', fr: 'Pour ce poste, tout le monde passe par les mêmes lieux, au même niveau. Les tâches y changent un peu d’une personne à l’autre.' },
  empty: { en: 'What could not be measured is told as not measured. That says nothing about you.', fr: 'Ce qui n’a pas pu être mesuré est signalé comme non mesuré. Cela ne dit rien de vous.' },
  asked: { en: '{house} may read your application because you ask it to, before a contract (GDPR, article 6.1 b).', fr: '{house} peut lire votre candidature parce que vous le demandez, avant un contrat (RGPD, article 6.1 b).' },
  interest: { en: '{house} may use the quest because it has an interest in choosing with care, by what this job really needs (GDPR, article 6.1 f). You can object.', fr: '{house} peut utiliser la quête parce qu’il est de son intérêt de choisir avec soin, d’après ce que ce poste demande vraiment (RGPD, article 6.1 f). Vous pouvez vous y opposer.' },
  noConsent: { en: 'You are not asked to consent. Whoever wants a job is not free to say no.', fr: 'On ne vous demande pas votre consentement. Quand on veut un poste, on n’est pas libre de dire non.' },
  optional: { en: 'Why this work draws you, your remarks on the notes, and an earlier visit that could answer. Nobody will hold it against you.', fr: 'Ce qui vous attire dans ce travail, vos remarques sur les notes, et une visite passée qui pourrait répondre. Personne ne vous en tiendra rigueur.' },
  leaving: { en: 'You can leave a place at any time. What was counted until then stays, and the rest is told as not measured.', fr: 'Vous pouvez quitter un lieu à tout moment. Ce qui a été compté jusque-là reste, et la suite est signalée comme non mesurée.' },
  needed: { en: 'The written questions, what must be true on the first day, your name and an address are needed. Without them the application cannot be sent.', fr: 'Les questions écrites, ce qui doit être vrai le premier jour, votre nom et une adresse sont nécessaires. Sans cela, la candidature ne peut pas partir.' },
  research: { en: 'Taking part in research is a separate question. It is off until you switch it on, and your answer changes nothing here.', fr: 'Participer à la recherche est une autre question. C’est désactivé tant que vous ne l’activez pas, et votre réponse ne change rien ici.' },
  where: { en: '{house} is in {town}. Your application goes there and nowhere else.', fr: '{house} se trouve ici : {town}. Votre candidature va là, et nulle part ailleurs.' },
  sealed: { en: 'It travels sealed. Nobody can read it on the way, not even the mailbox that carries it.', fr: 'Elle voyage scellée. Personne ne peut la lire en route, pas même la boîte aux lettres qui la porte.' },
  others: { en: 'No other House learns that you have applied here.', fr: 'Aucune autre Maison n’apprend que vous avez postulé ici.' },
  keptHere: { en: 'On this device: until you delete it.', fr: 'Sur cet appareil : jusqu’à ce que vous supprimiez tout.' },
  keptThere: { en: 'At {house}: until three months after its answer, at the latest until {until}. Your name, your address and what you wrote are deleted then. The notes, the ratings, the decision and this text may stay in a closed archive for up to five years, for a dispute and for nothing else.', fr: 'Chez {house} : jusqu’à trois mois après sa réponse, au plus tard jusqu’au {until}. Votre nom, votre adresse et ce que vous avez écrit sont alors supprimés. Les notes, les évaluations, la décision et ce texte peuvent rester dans une archive fermée, cinq ans au plus, pour un litige et pour rien d’autre.' },
  keptBetween: { en: 'In the mailbox, if there is one: sealed, for about six months after the job has closed. If you take your application back, it is deleted there at once.', fr: 'Dans la boîte aux lettres, s’il y en a une : sous scellé, pendant environ six mois après la fermeture du poste. Si vous retirez votre candidature, elle y est supprimée aussitôt.' },
  rights: { en: 'To see your data, to have a copy, to have it corrected or deleted, and that it is no longer used. {house} answers within a month.', fr: 'Voir vos données, en avoir une copie, les faire corriger ou supprimer, et que l’on cesse de les utiliser. {house} répond dans un délai d’un mois.' },
  again: { en: 'After a decision you can ask for more about the reasons. You can also ask, once, for somebody else to look at your application again. The answer says until when.', fr: 'Après une décision, vous pouvez demander des précisions sur les raisons. Vous pouvez aussi demander, une seule fois, qu’une autre personne relise votre candidature. La réponse dit jusqu’à quand.' },
  authority: {
    en: 'You can complain to a data protection authority: the CNIL in France, the Federal Data Protection and Information Commissioner in Switzerland, the ICO in Britain, or the one where you live.',
    fr: 'Vous pouvez saisir une autorité de protection des données : la CNIL en France, le Préposé fédéral à la protection des données et à la transparence en Suisse, l’Autorité de protection des données en Belgique, ou celle du pays où vous vivez.',
  },
  helps: { en: 'In the settings you can read what people say, press a key once instead of holding it, and keep the camera steady. Nobody is told.', fr: 'Dans les réglages, vous pouvez lire ce que les gens disent, appuyer une fois au lieu de garder une touche enfoncée, et stabiliser la caméra. Personne ne l’apprend.' },
  neither: { en: 'If neither the game nor the plain pages work for you, write to {email}. You do not have to say why.', fr: 'Si ni le jeu ni les pages simples ne vous conviennent, écrivez à {email}. Vous n’avez pas à dire pourquoi.' },
  before: { en: 'A visit made for another job can answer here too, for twelve months. You decide that yourself, at the place. Until then nothing about it is sent.', fr: 'Une visite faite pour un autre poste peut aussi répondre ici, pendant douze mois. C’est vous qui le décidez, dans le lieu. D’ici là, rien n’en est envoyé.' },
  practice: { en: 'When you know a place, we take that into account. Two visits that count lie at least {rest} days apart.', fr: 'Quand vous connaissez un lieu, nous en tenons compte. Deux visites qui comptent sont séparées d’au moins {rest} jours.' },
} satisfies Record<string, Text>

/** What an example House says instead. Nobody is behind it, and the notice must not pretend otherwise. */
const EXAMPLE = {
  who: { en: 'Nobody. {house} is an example, and your application does not leave this device. A real House would see your name, your progress and short notes on these skills while you play, and would read your written answers, first without your name, once you send them. You would read the same notes.', fr: 'Personne. {house} est un exemple, et votre candidature ne quitte pas cet appareil. Une vraie Maison verrait votre nom, votre progression et des notes courtes sur ces compétences pendant que vous jouez. Elle lirait vos réponses écrites, d’abord sans votre nom, une fois envoyées. Vous liriez les mêmes notes.' },
  decides: { en: 'Nobody, because this job is invented. For a real one you read here who decides, how people are invited, and by which day you have an answer.', fr: 'Personne, car ce poste est inventé. Pour un vrai poste, vous lisez ici qui décide, comment se font les invitations, et la date limite de la réponse.' },
  data: { en: 'Everything stays on this device until you delete it.', fr: 'Tout reste sur cet appareil jusqu’à ce que vous le supprimiez.' },
  responsible: { en: 'WorkHub. {house} and its people are invented so that you can try everything.', fr: 'WorkHub. {house} et ses gens sont inventés pour que vous puissiez tout essayer.' },
  where: { en: 'Nowhere. Nobody receives anything.', fr: 'Nulle part. Personne ne reçoit rien.' },
} satisfies Record<string, Text>

const EXPLORATORY: Text = {
  en: 'Exploratory. Nobody has shown yet what these places say about doing this job. So nothing may be decided on the notes alone.',
  fr: 'Exploratoire. Personne n’a encore montré ce que ces lieux disent de ce métier. Rien ne doit donc être décidé sur la seule base des notes.',
}
const COMPARED: Text = {
  en: 'In one line of work, the results went together with what supervisors said about people. That may not hold for this job.',
  fr: 'Dans un métier, les résultats allaient dans le même sens que l’avis des responsables. Cela peut ne pas valoir pour ce poste.',
}

/** What may be said at each step of the evidence; src/data/evidence.json records which one a place has reached. */
const KNOWN: Record<Rung, Text> = {
  E0: EXPLORATORY,
  E1: EXPLORATORY,
  E2: EXPLORATORY,
  E3: {
    en: 'People who come back to another task of the same kind get similar results. What the results mean for work is still being studied.',
    fr: 'Les personnes qui reviennent pour une autre tâche du même genre obtiennent des résultats proches. Ce que cela veut dire pour le travail est encore à l’étude.',
  },
  E4: {
    en: 'The results go together with an established measure of the same skill. They have not been compared with work yet.',
    fr: 'Les résultats vont dans le même sens qu’une mesure établie de la même compétence. Ils n’ont pas encore été comparés au travail réel.',
  },
  E5: COMPARED,
  E6: COMPARED,
}

/** The notice for one job, made from the job, its House and the places of its quest. */
export function noticeFor(house: House, job: Job, places: readonly PlaceCard[] = catalogue()): Notice {
  const { quest, pledge, needs } = job
  const stops = quest.stops.flatMap(({ station }) => places.filter((p) => p.station === station))
  const { privacy, example } = house
  const values = {
    house: house.name,
    town: house.place,
    name: house.contact.name,
    email: house.contact.email,
    guardian: privacy?.name ?? '',
    post: privacy?.email ?? '',
    address: privacy?.address ?? '',
    title: theirs(job.title),
    place: theirs(job.place),
    published: dated(job.publishedOn),
    closes: dated(pledge.closesOn),
    reading: dated(pledge.readingOn),
    interviews: pledge.interviews,
    answers: dated(pledge.answersBy),
    until: dated(threeMonthsAfter(pledge.answersBy)),
    decider: pledge.decider.name,
    role: theirs(pledge.decider.role),
    time: bothWays((language) => duration(quest.minutes, language)),
    places: bothWays((language) => stops.map((p) => p.name[language]).join(', ')),
    rest: PRACTICE.rest,
  }
  const part = (id: keyof typeof NAMES, ...says: Text[]): NoticePart => ({ id, name: NAMES[id], says: says.map((s) => trBoth(s, values)) })
  /** For sentences that hold other people's words: they are filled once, so that nothing inside them is taken for a placeholder. */
  const quote = (id: keyof typeof NAMES, quoted: Text[], ...says: Text[]): NoticePart => ({ ...part(id), says: [...quoted, ...part(id, ...says).says] })
  // The notice can claim no more than the least known of its places.
  const known = RUNGS.find((rung) => stops.some((p) => rungOf(p.station, p.edition) === rung)) ?? 'E0'
  return {
    edition: NOTICE_EDITION,
    ...FRAME,
    short: [
      part('job', T.job),
      quote('skills', needs.map(({ facet: id, task }) => trBoth(quest.stops.some((s) => s.about.includes(id)) ? T.skill : T.noPlace, { skill: facet(id).name, task: theirs(task) }))),
      part('record', T.record),
      part('never', T.never),
      part('who', example ? EXAMPLE.who : T.who),
      part('decides', example ? EXAMPLE.decides : T.decides),
      part('known', KNOWN[known]),
      part('time', T.time),
      part('other', T.other, T.settings),
      part('data', example ? EXAMPLE.data : T.data),
    ],
    full: [
      part('responsible', ...(example ? [EXAMPLE.responsible] : [T.house, privacy ? T.privacy : T.noPrivacy]), T.workhub),
      ...(example ? [] : [part('roles', T.roles), part('next', T.reading, T.invited, T.talk, T.reason)]),
      quote('places', stops.map((p) => trBoth(T.noted, { spot: p.name, notice: p.notice })), T.first, T.plume),
      part('exactly', T.own, ...(example ? [] : [T.theirs, T.fingerprint])),
      part('counting', T.rules, T.alike, T.empty),
      ...(example ? [] : [part('basis', T.asked, T.interest, T.noConsent)]),
      part('optional', T.optional, T.leaving, T.needed, T.research),
      part('where', ...(example ? [EXAMPLE.where] : [T.where, T.sealed, T.others])),
      part('kept', T.keptHere, ...(example ? [] : [T.keptThere, T.keptBetween])),
      ...(example ? [] : [part('rights', T.rights, T.again, T.authority)]),
      part('ease', T.helps, ...(example ? [] : [T.neither])),
      part('before', T.before, T.practice),
    ],
  }
}

/** The same day three months later, or the last day of a month that is shorter. */
function threeMonthsAfter(day: string): string {
  const [year = 0, month = 1, date = 1] = day.split('-').map(Number)
  const last = new Date(Date.UTC(year, month + 3, 0)).getUTCDate()
  return new Date(Date.UTC(year, month + 2, Math.min(date, last))).toISOString().slice(0, 10)
}
