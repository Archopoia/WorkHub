import type { Text } from '@/i18n/text'
import { refuse, type Result } from './desk-state'
import type { Member } from './model'

/**
 * What everybody who decides learns once, before the first decision: six short cards and five
 * questions. It takes about a quarter of an hour. Without it a count is read like a grade.
 *
 * A page shows the cards, then asks the questions one by one. After a wrong answer it shows `why`
 * and asks the same thing a second way. `finishTraining` then writes the day into the member.
 */
export interface TrainingCard {
  id: 'count' | 'gap' | 'empty' | 'limits' | 'motives' | 'order'
  title: Text
  text: Text
}

/** The six cards, in the order in which they are read. */
export const TRAINING_CARDS: readonly TrainingCard[] = [
  {
    id: 'count',
    title: { en: 'A count is not a grade', fr: 'Un décompte n’est pas une note' },
    text: {
      en: '“Found 14 of 18 faults” tells what happened once. What the same person usually finds could lie anywhere from 10 to 16.',
      fr: '« 14 défauts trouvés sur 18 » raconte ce qui s’est passé une fois. Ce que la même personne trouve d’habitude peut se situer n’importe où entre 10 et 16.',
    },
  },
  {
    id: 'gap',
    title: { en: 'A gap of two says very little', fr: 'Un écart de deux ne dit presque rien' },
    text: {
      en: 'Ana found 14 of 18 faults, Ben 12. Take 100 pairs of people who lie two apart: in about 58 of them the higher count belongs to the more skilled person. Tossing a coin would give 50. This is our estimate until enough people have played.',
      fr: 'Ana a trouvé 14 défauts sur 18, Ben 12. Prenez 100 paires de personnes que deux défauts séparent : dans 58 paires environ, le décompte le plus haut est celui de la personne la plus habile. À pile ou face, ce serait 50. C’est notre estimation, en attendant qu’assez de gens aient joué.',
    },
  },
  {
    id: 'empty',
    title: { en: 'Empty is not low', fr: 'Vide ne veut pas dire peu' },
    text: {
      en: '“Not measured” says nothing about the person. It may be a mistake of ours, a break, or a place that was left out. Ask about the skill in the interview, and never why the card is empty. The reason can be private.',
      fr: '« Non mesuré » ne dit rien de la personne. C’est peut-être une erreur de notre part, une interruption ou un lieu laissé de côté. Abordez la compétence pendant l’entretien, et ne demandez jamais pourquoi la carte est vide. La raison peut être privée.',
    },
  },
  {
    id: 'limits',
    title: { en: 'A quest is not the job', fr: 'Une quête n’est pas le poste' },
    text: {
      en: 'Every job lists what its quest cannot show, such as knowledge of the trade or a language. Ask everybody about it in the interview.',
      fr: 'Chaque poste dit ce que sa quête ne peut pas montrer, comme les connaissances du métier ou une langue. Abordez-le avec tout le monde pendant l’entretien.',
    },
  },
  {
    id: 'motives',
    title: { en: 'Playing is not wanting', fr: 'Jouer n’est pas vouloir' },
    text: {
      en: 'Somebody who stops may have a slow connection or a child to look after. Somebody who sees every place may simply like games. Ask everybody what draws them to this job.',
      fr: 'Une personne qui s’arrête a peut-être une connexion lente ou un enfant à garder. Une personne qui visite tous les lieux aime peut-être simplement les jeux. Demandez à tout le monde ce qui l’attire dans ce poste.',
    },
  },
  {
    id: 'order',
    title: { en: 'Rate what you hear', fr: 'Notez ce que vous entendez' },
    text: {
      en: 'You see the cards from the first place on. Whoever has seen a result may hear in the interview what it made them expect. So rate each answer right after it, by what the person said and nothing else.',
      fr: 'Vous voyez les cartes dès le premier lieu. Or quand on a vu un résultat, on risque d’entendre pendant l’entretien ce qu’il laissait attendre. Notez donc chaque réponse aussitôt, d’après ce que la personne a dit et rien d’autre.',
    },
  },
]

/** One way of asking, with three answers to choose from. */
export interface Asking {
  ask: Text
  options: readonly [Text, Text, Text]
  /** Which of the three is right. */
  right: 0 | 1 | 2
}

/** A question about one of the cards. */
export interface TrainingQuestion {
  id: string
  /** The card that holds the answer. */
  card: TrainingCard['id']
  /** The question, and the same thing asked again after a wrong answer. */
  ways: readonly [Asking, Asking]
  /** Shown after a wrong answer. */
  why: Text
}

/** The five questions, in the order in which they are asked. */
export const TRAINING_QUESTIONS: readonly TrainingQuestion[] = [
  {
    id: 'gap',
    card: 'gap',
    ways: [
      {
        ask: { en: 'Ana found 14 of 18 faults, Ben 12. What do you know now?', fr: 'Ana a trouvé 14 défauts sur 18, Ben 12. Que savez-vous maintenant ?' },
        options: [
          { en: 'Ana works more carefully than Ben.', fr: 'Ana travaille plus soigneusement que Ben.' },
          { en: 'Very little. A gap like this often comes from luck.', fr: 'Très peu de choses. Un tel écart vient souvent du hasard.' },
          { en: 'It is not worth inviting Ben.', fr: 'Ce n’est pas la peine d’inviter Ben.' },
        ],
        right: 1,
      },
      {
        ask: { en: 'One person kept 9 of 12 deliveries on time, another 10. Whom would you trust with the deliveries?', fr: 'Une personne a tenu les délais pour 9 livraisons sur 12, une autre pour 10. À qui confieriez-vous les livraisons ?' },
        options: [
          { en: 'One delivery cannot tell me. I ask both the same questions.', fr: 'Une livraison ne me le dit pas. Je pose les mêmes questions aux deux.' },
          { en: 'The one with 10.', fr: 'À celle qui en a 10.' },
          { en: 'Neither, because both missed some.', fr: 'À aucune, parce que toutes deux en ont manqué.' },
        ],
        right: 0,
      },
    ],
    why: {
      en: 'Luck alone moves a count by more than that. If the same two people came back tomorrow, the order could be the other way round.',
      fr: 'Le hasard à lui seul fait bouger un décompte de plus que cela. Si les mêmes personnes revenaient demain, l’ordre pourrait s’inverser.',
    },
  },
  {
    id: 'empty',
    card: 'empty',
    ways: [
      {
        ask: { en: 'The card for one skill is empty. What does it tell you?', fr: 'La carte d’une compétence est vide. Qu’est-ce que cela vous dit ?' },
        options: [
          { en: 'The person cannot do it.', fr: 'La personne ne sait pas le faire.' },
          { en: 'The person did not want us to look.', fr: 'La personne ne voulait pas que l’on regarde.' },
          { en: 'Nothing. I ask about the skill in the interview.', fr: 'Rien. J’aborde la compétence pendant l’entretien.' },
        ],
        right: 2,
      },
      {
        ask: { en: 'A card says “not measured”. What do you do?', fr: 'Une carte dit « non mesuré ». Que faites-vous ?' },
        options: [
          { en: 'I count it as zero.', fr: 'Je compte zéro.' },
          { en: 'I ask about the skill, and not about the empty card.', fr: 'J’aborde la compétence, et je ne parle pas de la carte vide.' },
          { en: 'I ask the person why it is empty.', fr: 'Je demande à la personne pourquoi elle est vide.' },
        ],
        right: 1,
      },
    ],
    why: {
      en: 'An empty card says nothing about the person. The reason can be private, an illness for example, so nobody asks about it.',
      fr: 'Une carte vide ne dit rien de la personne. La raison peut être privée, une maladie par exemple. Personne ne la demande donc.',
    },
  },
  {
    id: 'motives',
    card: 'motives',
    ways: [
      {
        ask: { en: 'Somebody took three days to finish the quest. What do you conclude?', fr: 'Une personne a mis trois jours à finir la quête. Qu’en concluez-vous ?' },
        options: [
          { en: 'Nothing, and it is not on my screen either.', fr: 'Rien, et d’ailleurs mon écran ne le montre pas.' },
          { en: 'The person does not really want this job.', fr: 'La personne ne veut pas vraiment ce poste.' },
          { en: 'The person is slow.', fr: 'La personne est lente.' },
        ],
        right: 0,
      },
      {
        ask: { en: 'Somebody visited one place out of three. Does this person want the job less than the others?', fr: 'Une personne a visité un lieu sur trois. Veut-elle ce poste moins que les autres ?' },
        options: [
          { en: 'Yes. Whoever wants a job finishes.', fr: 'Oui. Quand on veut un poste, on va au bout.' },
          { en: 'Probably, and I may say so in my answer.', fr: 'Sans doute, et je peux l’écrire dans ma réponse.' },
          { en: 'A quest cannot tell. I ask everybody what draws them to the job.', fr: 'Une quête ne le dit pas. Je demande à tout le monde ce qui l’attire dans ce poste.' },
        ],
        right: 2,
      },
    ],
    why: {
      en: 'Work, children or a slow connection come in between. What people want, they can only tell you themselves.',
      fr: 'Le travail, les enfants ou une connexion lente s’en mêlent. Ce que les gens veulent, eux seuls peuvent vous le dire.',
    },
  },
  {
    id: 'order',
    card: 'order',
    ways: [
      {
        ask: { en: 'A card shows a high count. In the interview the answer about the same skill is vague. What do you rate?', fr: 'Une carte montre un décompte élevé. À l’entretien, la réponse sur la même compétence est vague. Que notez-vous ?' },
        options: [
          { en: 'The card, because it is a number.', fr: 'La carte, parce que c’est un chiffre.' },
          { en: 'The answer, as vague as it was.', fr: 'La réponse, aussi vague qu’elle était.' },
          { en: 'Something in between.', fr: 'Quelque chose entre les deux.' },
        ],
        right: 1,
      },
      {
        ask: { en: 'You have read the cards before the interview. What do you have to watch for?', fr: 'Vous avez lu les cartes avant l’entretien. À quoi devez-vous faire attention ?' },
        options: [
          { en: 'That the person confirms the cards.', fr: 'À ce que la personne confirme les cartes.' },
          { en: 'Nothing. A count cannot influence me.', fr: 'À rien. Un décompte ne peut pas m’influencer.' },
          { en: 'That I do not only hear what the cards say.', fr: 'À ne pas entendre seulement ce que disent les cartes.' },
        ],
        right: 2,
      },
    ],
    why: {
      en: 'The interview is worth something because it is a second look, made on its own. After the last rating you see two moments of the quest to talk about.',
      fr: 'L’entretien vaut quelque chose parce que c’est un deuxième regard, indépendant du premier. Après la dernière note, vous voyez deux moments de la quête à évoquer.',
    },
  },
  {
    id: 'limits',
    card: 'limits',
    ways: [
      {
        ask: { en: 'The job needs somebody who can read technical drawings, and the quest does not show it. What do you do?', fr: 'Le poste demande de lire des plans techniques, et la quête ne le montre pas. Que faites-vous ?' },
        options: [
          { en: 'I rely on the quest.', fr: 'Je m’en remets à la quête.' },
          { en: 'I leave it out.', fr: 'Je laisse ce point de côté.' },
          { en: 'I ask everybody the same question about it.', fr: 'Je pose à tout le monde la même question à ce sujet.' },
        ],
        right: 2,
      },
      {
        ask: { en: 'All the cards of a person are filled in. Can you do without the interview?', fr: 'Toutes les cartes d’une personne sont remplies. Pouvez-vous vous passer de l’entretien ?' },
        options: [
          { en: 'No. The quest shows neither the trade nor the languages, nor what the person wants.', fr: 'Non. La quête ne montre ni le métier, ni les langues, ni ce que veut la personne.' },
          { en: 'Yes. The cards hold everything the job needs.', fr: 'Oui. Les cartes contiennent tout ce que le poste demande.' },
          { en: 'Yes, if the counts are high.', fr: 'Oui, si les décomptes sont élevés.' },
        ],
        right: 0,
      },
    ],
    why: {
      en: 'A quest shows a few skills and nothing else. You learn the rest in the interview, where everybody is asked the same.',
      fr: 'Une quête montre quelques compétences et rien d’autre. Le reste, vous l’apprenez pendant l’entretien, où l’on pose à tout le monde les mêmes questions.',
    },
  },
]

/** So many of the five have to be right, counting the last answer to each. */
export const TRAINING_PASS = 4

/** What somebody chose: which question, asked which way, and which of its three answers. */
export interface TrainingAnswer {
  question: string
  way: 0 | 1
  option: number
}

/** Tells a page whether to go on, or to show `why` and ask the other way. */
export function answeredRight({ question, way, option }: TrainingAnswer): boolean {
  return TRAINING_QUESTIONS.find((q) => q.id === question)?.ways[way].right === option
}

/**
 * Ends the training. `answers` is everything that was chosen, in the order of choosing; the last
 * answer to a question counts. Whoever has learned it once keeps the first day.
 */
export function finishTraining(member: Member, answers: readonly TrainingAnswer[], now: string): Result<Member> {
  if (member.trainedOn) return { ok: true, value: member }
  const last = TRAINING_QUESTIONS.map((q) => ({ q, given: answers.findLast((a) => a.question === q.id) }))
  if (last.some(({ given }) => !given)) return refuse(T.all)
  const missed = last.filter(({ given }) => !given || !answeredRight(given)).map(({ q }) => q.card)
  if (last.length - missed.length >= TRAINING_PASS) return { ok: true, value: { ...member, trainedOn: now } }
  const titles = TRAINING_CARDS.filter((c) => missed.includes(c.id)).map((c) => c.title)
  return refuse(T.again, {
    right: last.length - missed.length,
    cards: { en: titles.map((t) => `“${t.en}”`).join(', '), fr: titles.map((t) => `« ${t.fr} »`).join(', ') },
  })
}

const T = {
  all: { en: 'Answer all five questions first.', fr: 'Répondez d’abord aux cinq questions.' },
  again: { en: 'Four of the five answers have to be right, and you have {right}. Read these cards once more: {cards}.', fr: 'Il faut quatre bonnes réponses sur cinq, et vous en avez {right}. Relisez ces cartes : {cards}.' },
} as const satisfies Record<string, Text>
