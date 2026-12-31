import { Day, type Phrase } from '@/core/schema'
import { bothWays, day } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import { standsFor } from '@/quests/assemble'
import { facet, type FacetId } from '@/science/taxonomy'
import { checkPhrase, checkRated, type About, type Finding } from './guards-text'
import { NAMES_ONE_SEX } from './guards-words'
import { described, draftGuide } from './guide'
import { Job, WORK_FACT_IDS, type House, type WorkFactId } from './model'
import { fold, languageOf, wordsOf } from './words-text'

/**
 * What stands between a draft and a job that may go online: everything applicants are owed is
 * there, every skill hangs on a task, and nothing asks for what may not be asked.
 *
 *   checkWords   one field or one question, while somebody types
 *   checkReason  the reason of a decision
 *   doubtsIn     the same reason, for what a machine cannot tell: it asks, and stops nothing
 *   checkJob     a whole draft
 *
 * A finding always says what to write instead. Those that stop are few and plain. The rest is
 * advice, and the House may leave it. No list of words is ever complete, so a page also shows the
 * rule itself, KEEP_OUT, beside the field for a wish and beside the field for a reason.
 */
export { checkReason, checkWords, doubtsIn, type Finding } from './guards-text'
export { KEEP_OUT } from './guards-words'

/** Minutes after which a quest or an interview is called long. A quest has 35 to begin with, and more only where the House wished for it. */
const LONG = 50
const MOST_NEEDS = 4
const MOST_MAIN = 2
const MOST_UNSEEN = 8
const MOST_DAY_ONE = 4
const MOST_QUESTIONS = 2
const MOST_INTERVIEWS = 60
/** "Fault finding" is a name. A task has somebody, a verb and a thing. */
const WORDS_OF_A_TASK = 3

const FACTS: Record<WorkFactId, Text> = {
  hours: { en: 'Write the hours: when the day begins and ends, weekends, nights, days on call.', fr: 'Écrivez les horaires : début et fin de la journée, week-ends, nuits, astreintes.' },
  place: { en: 'Write where the person works: outside, in a kitchen, at a desk, on the road.', fr: 'Écrivez où la personne travaille : dehors, en cuisine, à un bureau, sur la route.' },
  pace: { en: 'Write how fast it goes, for example “two quiet hours, then forty guests at once”.', fr: 'Écrivez à quel rythme on travaille, par exemple « deux heures tranquilles, puis quarante clients à la fois ».' },
  company: { en: 'Write who else is there: nobody, one colleague, a team of six.', fr: 'Écrivez qui d’autre est là : personne, un ou une collègue, une équipe de six.' },
  public: { en: 'Write how much the person deals with customers, patients or visitors. “Never” is an answer too.', fr: 'Écrivez combien la personne a affaire à des clients, à des patients ou à des visiteurs. « Jamais » est aussi une réponse.' },
  travel: { en: 'Write how far and how often the person travels for the work. “Never” is an answer too.', fr: 'Écrivez jusqu’où et combien de fois la personne se déplace pour le travail. « Jamais » est aussi une réponse.' },
}

const DAY: readonly [Text, Text, Text] = [
  { en: 'Write how an ordinary day begins, with a time and a thing, for example “At 6:15 you walk along the first lift”.', fr: 'Écrivez comment commence une journée ordinaire, avec une heure et un geste, par exemple « À 6 h 15, vous longez la première installation ».' },
  { en: 'Write what is dull in an ordinary day. People should know it before they apply.', fr: 'Écrivez ce qui est monotone dans une journée ordinaire. Les gens doivent le savoir avant de postuler.' },
  { en: 'Write what goes wrong most often. It shows best what the work is like.', fr: 'Écrivez ce qui va le plus souvent de travers. C’est ce qui montre le mieux le travail.' },
]

/** For skills only some jobs really consist of: what a good reason looks like. */
const WHY_THIS_JOB: Partial<Record<FacetId, Text>> = {
  vigilance: { en: 'you watch the pool for four hours a day', fr: 'vous surveillez le bassin quatre heures par jour' },
  pressure: { en: 'on most days several emergencies arrive at once', fr: 'presque chaque jour, plusieurs urgences arrivent à la fois' },
}

const TEXT = {
  title: { en: 'The job has no name yet. Write what people call it at work, for example “baker, night shift”.', fr: 'Le poste n’a pas encore de nom. Écrivez comment on l’appelle au travail, par exemple « boulanger ou boulangère, équipe de nuit ».' },
  contract: { en: 'Choose the contract: permanent, for a fixed time, an apprenticeship, an internship, temporary or freelance.', fr: 'Choisissez le contrat : durée indéterminée, durée déterminée, apprentissage, stage, intérim ou indépendant.' },
  place: { en: 'Write where the work is, for example “Bulle, ten minutes on foot from the station”.', fr: 'Écrivez où se trouve le travail, par exemple « Bulle, à dix minutes à pied de la gare ».' },
  start: { en: 'Write the first day of work. “As soon as possible” is fine too.', fr: 'Écrivez le premier jour de travail. « Dès que possible » convient aussi.' },
  startEarly: { en: 'Work would start on {start}, before everybody has an answer on {answers}. Choose a later first day.', fr: 'Le travail commencerait le {start}, avant que tout le monde ait une réponse, le {answers}. Choisissez un premier jour plus tardif.' },
  pay: { en: 'Write what you pay, or from how much to how much, for example “CHF 4,900 to 5,600 a month”.', fr: 'Écrivez ce que vous payez, ou de combien à combien, par exemple « de 4900 à 5600 CHF par mois ».' },
  payOrder: { en: 'The second amount is lower than the first. Write the lower one first.', fr: 'Le second montant est plus bas que le premier. Écrivez le plus bas en premier.' },
  level: { en: 'Choose how much experience the job needs: none, some or a lot.', fr: 'Choisissez l’expérience que le poste demande : aucune, un peu ou beaucoup.' },

  needs: { en: 'Choose one to four skills the job cannot do without.', fr: 'Choisissez une à quatre compétences dont le poste ne peut pas se passer.' },
  needsMany: { en: 'Four skills are the most, so that the quest stays short. Take away those the job can do without.', fr: 'Quatre compétences au plus, pour que la quête reste courte. Enlevez celles dont le poste peut se passer.' },
  task: { en: 'Write the task of the job that needs “{skill}”. Applicants read it on the first page.', fr: 'Écrivez la tâche du poste qui demande « {skill} ». Les personnes la lisent sur la première page.' },
  taskRepeats: { en: '“{words}” only repeats the skill. Write the moment at work that needs it: who does what, and when.', fr: '« {words} » ne fait que répéter la compétence. Écrivez le moment du travail qui la demande : qui fait quoi, et quand.' },
  taskShort: { en: '“{words}” is too short to picture the work. Write who does what, and when.', fr: '« {words} » est trop court pour se représenter le travail. Écrivez qui fait quoi, et quand.' },
  twice: { en: '“{skill}” is there twice. Take one away, or choose another skill.', fr: '« {skill} » y est deux fois. Enlevez-en une, ou choisissez une autre compétence.' },
  alike: { en: '“{skill}” and “{other}” tell nearly the same story. Keep the one that is closer to the job.', fr: '« {skill} » et « {other} » racontent presque la même chose. Gardez celle qui est la plus proche du poste.' },
  private: { en: '“{skill}” is told to the player alone, never to a House. Choose another skill.', fr: '« {skill} » n’est dit qu’à la personne qui joue, jamais à une Maison. Choisissez une autre compétence.' },
  reason: { en: 'Only some jobs really consist of “{skill}”. Write why this one does, for example “{example}”.', fr: 'Seuls certains postes consistent vraiment en « {skill} ». Écrivez pourquoi celui-ci en fait partie, par exemple « {example} ».' },
  main: { en: 'With {n} main skills the quest gets long. Choose at most two.', fr: 'Avec {n} compétences principales, la quête devient longue. Choisissez-en deux au plus.' },

  unseen: { en: 'Every job needs something that no quest can show, such as knowledge of the trade or a language. Write at least one thing. It becomes a question in the interview.', fr: 'Chaque poste demande quelque chose qu’aucune quête ne peut montrer, comme les connaissances du métier ou une langue. Écrivez au moins une chose. Elle devient une question de l’entretien.' },
  unseenMany: { en: 'Eight things are the most, so that the interview fits into an hour. Keep those the job cannot do without.', fr: 'Huit choses au plus, pour que l’entretien tienne en une heure. Gardez celles dont le poste ne peut pas se passer.' },
  line: { en: 'This line is empty. Write something here, or take the line away.', fr: 'Cette ligne est vide. Écrivez quelque chose ici, ou enlevez la ligne.' },
  dayOneMany: { en: 'Four facts for the first day are the most. Keep those without which nobody can start.', fr: 'Quatre faits au plus pour le premier jour. Gardez ceux sans lesquels personne ne peut commencer.' },

  questions: { en: 'Write one or two questions about the work itself. People answer them in writing, apart from the quest.', fr: 'Écrivez une ou deux questions sur le travail lui-même. Les gens y répondent par écrit, en dehors de la quête.' },
  questionsMany: { en: 'Two questions are the most. People answer them in their free time.', fr: 'Deux questions au plus. Les gens y répondent sur leur temps libre.' },
  ask: { en: 'Write the question, for example “The till stops on a Saturday morning. What do you do first?”', fr: 'Écrivez la question, par exemple « La caisse s’arrête un samedi matin. Que faites-vous d’abord ? »' },
  sameQuestion: { en: 'The two questions are the same. Write another one, or take one away.', fr: 'Les deux questions sont identiques. Écrivez-en une autre, ou enlevez-en une.' },
  anchors: { en: 'Describe what an answer rated 1, 3 and 5 says, each in its own words. Everybody rates by these descriptions.', fr: 'Décrivez ce que dit une réponse notée 1, 3 et 5, chacune avec ses propres mots. Tout le monde note d’après ces descriptions.' },

  pledge: { en: 'Promise the days: until when people can apply, when you read, and by when everybody has an answer.', fr: 'Promettez les dates : jusqu’à quand on peut postuler, quand vous lisez, et quand tout le monde aura une réponse.' },
  closesOn: { en: 'Write the last day to apply.', fr: 'Écrivez le dernier jour pour postuler.' },
  readingOn: { en: 'Write the day on which you begin to read. All applications are read together.', fr: 'Écrivez le jour où vous commencez à lire. Toutes les candidatures sont lues ensemble.' },
  answersBy: { en: 'Write the day by which everybody has an answer.', fr: 'Écrivez le jour où tout le monde aura une réponse.' },
  interviews: { en: 'Write how many people you will meet, from 1 to 60.', fr: 'Écrivez combien de personnes vous rencontrerez, de 1 à 60.' },
  decider: { en: 'Write the name of the person who decides.', fr: 'Écrivez le nom de la personne qui décide.' },
  deciderRole: { en: 'Write what the person who decides does in your House.', fr: 'Écrivez ce que fait dans votre Maison la personne qui décide.' },
  closesEarly: { en: 'The last day to apply is {closes}, and the job goes online on {published}. Choose a later day.', fr: 'Le dernier jour pour postuler est le {closes}, et le poste paraît le {published}. Choisissez un jour plus tardif.' },
  readsEarly: { en: 'You would begin to read on {reading}, while people can still apply. Choose {closes} or later.', fr: 'Vous commenceriez à lire le {reading}, alors que l’on peut encore postuler. Choisissez le {closes} ou plus tard.' },
  answersEarly: { en: 'Everybody would have an answer by {answers}, but you begin to read on {reading}. Choose a later day for the answers.', fr: 'Tout le monde aurait une réponse le {answers}, mais vous commencez à lire le {reading}. Choisissez un jour plus tardif pour les réponses.' },

  quest: { en: 'The quest is not laid out yet. Choose the skills, and it is drawn for you.', fr: 'La quête n’est pas encore tracée. Choisissez les compétences, et elle se dessine toute seule.' },
  stray: { en: 'The quest still looks at “{skill}”, and the job no longer asks for it. Lay the quest out again.', fr: 'La quête regarde encore « {skill} », et le poste ne le demande plus. Tracez la quête à nouveau.' },
  noPlace: { en: 'No place of this quest looks at “{skill}”, so its card will be empty. Ask about it in the interview, among the things no quest shows.', fr: 'Aucun lieu de cette quête ne regarde « {skill} », et sa carte sera donc vide. Abordez-le en entretien, parmi les choses qu’aucune quête ne montre.' },
  longQuest: { en: 'The quest takes about {minutes} minutes of people’s free time. Fewer skills make it shorter.', fr: 'La quête prend environ {minutes} minutes sur le temps libre des gens. Avec moins de compétences, elle raccourcit.' },
  longInterview: { en: 'The interview would take about {minutes} minutes. Fewer things to ask about make it shorter.', fr: 'L’entretien prendrait environ {minutes} minutes. Avec moins de sujets, il raccourcit.' },

  privacy: { en: 'Write who answers for personal data in your House: a name, an e-mail address and a postal address.', fr: 'Écrivez qui répond des données personnelles dans votre Maison : un nom, une adresse électronique et une adresse postale.' },
  key: { en: 'Your House needs its key first. Applications are sealed with it, so that nobody but you can open them.', fr: 'Il faut d’abord la clé de votre Maison. Elle scelle les candidatures, et personne d’autre que vous ne peut les ouvrir.' },
  french: { en: 'In France a job is published in French. Write this text in French as well.', fr: 'En France, une offre d’emploi paraît en français. Écrivez aussi ce texte en français.' },
  council: { en: 'In France the works council is told about a new way of choosing people before it is used. Tell yours first, if your House has one.', fr: 'En France, le comité social et économique (CSE) est informé d’une nouvelle méthode de recrutement avant son utilisation. Informez d’abord le vôtre, si votre Maison en a un.' },

  unreadable: { en: 'This part cannot be kept as it is. It may be too long, or something in it is missing.', fr: 'Cette partie ne peut pas être gardée telle quelle. Elle est peut-être trop longue, ou il y manque quelque chose.' },
} as const satisfies Record<string, Text>

type Values = Record<string, string | number | Text>

const stop = (where: string, why: Text, values: Values = {}, words: string | null = null): Finding => ({ where, words, why: trBoth(why, words === null ? values : { words, ...values }), stops: true })
const advise = (where: string, why: Text, values: Values = {}): Finding => ({ ...stop(where, why, values), stops: false })
const when = (condition: boolean, finding: () => Finding): Finding[] => (condition ? [finding()] : [])

const blank = (phrase: Phrase | undefined): boolean => phrase === undefined || (typeof phrase === 'string' ? [phrase] : [phrase.en, phrase.fr]).some((text) => text.trim() === '')
const skillName = (id: FacetId): Text => facet(id).name
const dated = (iso: string): Text => bothWays((language) => day(iso, {}, language))
/** 30 February is no day, and neither is a field that was left empty. */
const isDay = (text: string | undefined): text is string => Day.safeParse(text).success

/** The parts of a job in the order in which somebody fills them in. */
const ORDER = ['title', 'contract', 'place', 'start', 'pay', 'work', 'ordinaryDay', 'level', 'needs', 'unseen', 'dayOne', 'questions', 'pledge', 'quest', 'house']
const partOf = ({ where }: Finding): number => ORDER.indexOf(where.split('.')[0] ?? '')

/**
 * Everything that is missing or wrong in a draft, in the order of the form. A job goes online only
 * when nothing in this list `stops`. The list is empty for a job written with care.
 */
export function checkJob(draft: Partial<Job>, house: House): Finding[] {
  const found = [...facts(draft), ...needs(draft), ...unseen(draft), ...questions(draft), ...pledge(draft), ...quest(draft), ...ofTheHouse(draft, house), ...wording(draft, house)]
  return [...found, ...unreadable(draft, found)].toSorted((a, b) => partOf(a) - partOf(b))
}

function facts(draft: Partial<Job>): Finding[] {
  const { title, contract, place, start, pay, work, ordinaryDay, level, dayOne = [], pledge: promised } = draft
  return [
    ...when(blank(title), () => stop('title', TEXT.title)),
    ...when(contract === undefined, () => stop('contract', TEXT.contract)),
    ...when(blank(place), () => stop('place', TEXT.place)),
    ...(start === null ? [] : !isDay(start) ? [stop('start', TEXT.start)] : promised && isDay(promised.answersBy) ? when(start < promised.answersBy, () => advise('start', TEXT.startEarly, { start: dated(start), answers: dated(promised.answersBy) })) : []),
    ...(pay === undefined ? [stop('pay', TEXT.pay)] : when(pay.to < pay.from, () => stop('pay', TEXT.payOrder))),
    ...WORK_FACT_IDS.filter((id) => blank(work?.[id])).map((id) => stop(`work.${id}`, FACTS[id])),
    ...DAY.flatMap((why, i) => when(blank(ordinaryDay?.[i]), () => stop(`ordinaryDay.${i}`, why))),
    ...when(level === undefined, () => stop('level', TEXT.level)),
    ...emptyLines('dayOne', dayOne),
    ...when(dayOne.length > MOST_DAY_ONE, () => stop('dayOne', TEXT.dayOneMany)),
  ]
}

function emptyLines(part: string, lines: readonly Phrase[]): Finding[] {
  return lines.flatMap((line, i) => when(blank(line), () => stop(`${part}.${i}`, TEXT.line)))
}

/** Each skill is there once, may be asked for, and hangs on a task that can be pictured. */
function needs({ needs: asked = [] }: Partial<Job>): Finding[] {
  if (asked.length === 0) return [stop('needs', TEXT.needs)]
  const main = asked.filter((n) => n.main).length
  return [
    ...asked.flatMap(({ facet: id, task, reason }, i): Finding[] => {
      const where = `needs.${i}`
      const skill = skillName(id)
      const before = asked.slice(0, i).map((n) => n.facet)
      const twin = before.find((other) => other !== id && standsFor(other) === standsFor(id))
      return [
        ...(before.includes(id) ? [stop(where, TEXT.twice, { skill })] : twin ? [advise(where, TEXT.alike, { skill, other: skillName(twin) })] : []),
        ...when(facet(id).offer === 'no', () => stop(where, TEXT.private, { skill })),
        ...when(facet(id).offer === 'conditional' && (reason === null || blank(reason)), () => stop(`${where}.reason`, TEXT.reason, { skill, example: WHY_THIS_JOB[id] ?? facet(id).definition })),
        ...(blank(task) ? [stop(`${where}.task`, TEXT.task, { skill })] : thin(task, id).slice(0, 1).map(({ words, why }) => stop(`${where}.task`, why, {}, words))),
      ]
    }),
    ...when(asked.length > MOST_NEEDS, () => stop('needs', TEXT.needsMany)),
    ...when(main > MOST_MAIN, () => advise('needs', TEXT.main, { n: main })),
  ]
}

/** A task that only names the skill again, or is too short to picture, tells an applicant nothing. */
function thin(task: Phrase, id: FacetId): Array<{ words: string; why: Text }> {
  const bare = (text: string): string => fold(text).replace(/[^a-z0-9]+/g, ' ').trim()
  const { name, definition } = facet(id)
  const known = [name.en, name.fr, definition.en, definition.fr].map(bare)
  const fault = (words: string): Text | null => (known.includes(bare(words)) ? TEXT.taskRepeats : wordsOf(words).length < WORDS_OF_A_TASK ? TEXT.taskShort : null)
  return inWords(task).flatMap((words) => {
    const why = fault(words)
    return why ? [{ words, why }] : []
  })
}

function unseen({ needs: asked = [], unseen: things = [] }: Partial<Job>): Finding[] {
  if (things.length === 0) return [stop('unseen', TEXT.unseen)]
  const { minutes } = draftGuide({ needs: asked.filter((n, i) => asked.findIndex((other) => other.facet === n.facet) === i), unseen: things })
  return [
    ...emptyLines('unseen', things),
    ...things.flatMap((thing, i) => checkRated(thing).map((f) => ({ ...f, where: `unseen.${i}` }))),
    ...(things.length > MOST_UNSEEN ? [stop('unseen', TEXT.unseenMany)] : when(minutes > LONG, () => advise('unseen', TEXT.longInterview, { minutes }))),
  ]
}

function questions({ questions: asked = [] }: Partial<Job>): Finding[] {
  if (asked.length === 0) return [stop('questions', TEXT.questions)]
  const [first, second] = asked
  const text = (ask: Phrase): string => (typeof ask === 'string' ? ask : ask.en).trim().toLowerCase()
  return [
    ...asked.flatMap(({ ask, anchors }, i) => [
      ...when(blank(ask), () => stop(`questions.${i}.ask`, TEXT.ask)),
      ...when([anchors.low, anchors.middle, anchors.high].some(blank) || !described(anchors), () => stop(`questions.${i}.anchors`, TEXT.anchors)),
    ]),
    ...when(first !== undefined && second !== undefined && !blank(second.ask) && (first.id === second.id || text(first.ask) === text(second.ask)), () => stop('questions.1', TEXT.sameQuestion)),
    ...when(asked.length > MOST_QUESTIONS, () => stop('questions', TEXT.questionsMany)),
  ]
}

/** What a House owes everybody who applies: days that can be kept, and the name of a person. */
function pledge({ pledge: promised, publishedOn }: Partial<Job>): Finding[] {
  if (!promised) return [stop('pledge', TEXT.pledge)]
  const { closesOn: closes, readingOn: reading, answersBy: answers, interviews, decider } = promised
  const published = publishedOn?.slice(0, 10)
  return [
    ...(!isDay(closes) ? [stop('pledge.closesOn', TEXT.closesOn)] : isDay(published) ? when(closes <= published, () => stop('pledge.closesOn', TEXT.closesEarly, { closes: dated(closes), published: dated(published) })) : []),
    ...(!isDay(reading) ? [stop('pledge.readingOn', TEXT.readingOn)] : when(isDay(closes) && reading < closes, () => stop('pledge.readingOn', TEXT.readsEarly, { reading: dated(reading), closes: dated(closes) }))),
    ...(!isDay(answers) ? [stop('pledge.answersBy', TEXT.answersBy)] : when(isDay(reading) && answers <= reading, () => stop('pledge.answersBy', TEXT.answersEarly, { answers: dated(answers), reading: dated(reading) }))),
    ...when(!Number.isInteger(interviews) || interviews < 1 || interviews > MOST_INTERVIEWS, () => stop('pledge.interviews', TEXT.interviews)),
    ...when(blank(decider.name), () => stop('pledge.decider.name', TEXT.decider)),
    ...when(blank(decider.role), () => stop('pledge.decider.role', TEXT.deciderRole)),
  ]
}

/** A House is told about the skills of the job and about no others, so an old quest must not go out with new needs. */
function quest({ needs: asked = [], quest: laid }: Partial<Job>): Finding[] {
  if (!laid) return when(asked.length > 0, () => stop('quest', TEXT.quest))
  const looksAt = [...new Set(laid.stops.flatMap((s) => s.about))]
  const covers = (list: readonly FacetId[], id: FacetId): boolean => list.some((other) => standsFor(other) === standsFor(id))
  const wanted = asked.map((n) => n.facet)
  return [
    ...looksAt.filter((id) => !covers(wanted, id)).map((id) => stop('quest', TEXT.stray, { skill: skillName(id) })),
    ...asked.flatMap(({ facet: id }, i) => when(!covers(looksAt, id), () => advise(`needs.${i}`, TEXT.noPlace, { skill: skillName(id) }))),
    ...when(laid.minutes > LONG, () => advise('quest', TEXT.longQuest, { minutes: laid.minutes })),
  ]
}

function ofTheHouse(draft: Partial<Job>, house: House): Finding[] {
  const inFrance = [house.place, ...inWords(draft.place)].some((place) => /(?<!\p{L})france(?!\p{L})|\(\s*fr?\s*\)/iu.test(place))
  const english = inFrance ? fields(draft, house).find(({ phrase }) => typeof phrase === 'string' && languageOf(wordsOf(phrase)) === 'en') : undefined
  return [
    ...(house.example ? [] : [...when(house.privacy === null, () => stop('house.privacy', TEXT.privacy)), ...when(house.key === null, () => stop('house.key', TEXT.key))]),
    ...(english ? [stop(english.where, TEXT.french)] : []),
    ...when(inFrance && !house.example, () => advise('house', TEXT.council)),
  ]
}

const inWords = (phrase: Phrase | undefined): string[] => (phrase === undefined ? [] : typeof phrase === 'string' ? [phrase] : [phrase.en, phrase.fr])

interface Field {
  where: string
  phrase: Phrase
  about: About
}

/** Every text of a draft that applicants read, with its place. */
function fields(draft: Partial<Job>, house: House): Field[] {
  const { title, place, work, ordinaryDay, needs: asked, unseen: things, dayOne, questions: written, pledge: promised } = draft
  const at = (where: string, phrase: Phrase | null | undefined, about: About): Field[] => (phrase === null || phrase === undefined ? [] : [{ where, phrase, about }])
  return [
    ...at('title', title, 'person'),
    ...at('place', place, 'work'),
    ...WORK_FACT_IDS.flatMap((id) => at(`work.${id}`, work?.[id], 'work')),
    ...(ordinaryDay ?? []).flatMap((sentence, i) => at(`ordinaryDay.${i}`, sentence, 'work')),
    ...(asked ?? []).flatMap(({ task, reason }, i) => [...at(`needs.${i}.task`, task, 'person'), ...at(`needs.${i}.reason`, reason, 'person')]),
    ...(things ?? []).flatMap((thing, i) => at(`unseen.${i}`, thing, 'person')),
    ...(dayOne ?? []).flatMap((fact, i) => at(`dayOne.${i}`, fact, 'person')),
    ...(written ?? []).flatMap(({ ask, anchors }, i) => [
      ...at(`questions.${i}.ask`, ask, 'person'),
      ...(['low', 'middle', 'high'] as const).flatMap((end) => at(`questions.${i}.anchors.${end}`, anchors[end], 'person')),
    ]),
    ...at('pledge.decider.role', promised?.decider.role, 'work'),
    ...at('house.about', house.about, 'work'),
  ]
}

function wording(draft: Partial<Job>, house: House): Finding[] {
  return [...fields(draft, house).flatMap(({ where, phrase, about }) => checkPhrase(phrase, about).map((f) => ({ ...f, where }))), ...frenchTitle(draft)]
}

const BOTH_FORMS = /(?<!\p{L})(?:ou|et)(?!\p{L})|[/·•]|\(\p{L}{1,6}\)|\p{L}\.\p{L}/iu
const ONE_FORM = /^(?:\p{L}*(?:eur|euse|trice|ien|ienne|ier|ière|cher|chère|ger|gère|ller|llère|ant|ante)|agente?|cheff?e?|seconde?|employée?|chargée?|députée?|attachée?|préposée?)$/iu
const A_THING = /^(?:restaurant|chantier|atelier|papier|quartier|métier|courrier|entretien|soutien|maintien|intérieur|extérieur|moteur|premier|première|dernier|dernière)$/iu

/** « Vendeuse » leaves half of the people out, and so does « Vendeur ». Nearly every French name of a job has two forms. */
function frenchTitle({ title }: Partial<Job>): Finding[] {
  const words = title === undefined ? '' : typeof title === 'string' ? title : title.fr
  if (typeof title === 'string' && languageOf(wordsOf(title)) === 'en') return []
  const name = /^[\p{L}-]+/u.exec(words.trim())?.[0] ?? ''
  const oneForm = name.split('-').some((part) => ONE_FORM.test(part) && !A_THING.test(part))
  return oneForm && !BOTH_FORMS.test(words) ? [{ ...stop('title', NAMES_ONE_SEX, {}, name), stops: false }] : []
}

/** Whatever the model would refuse later is told now, so that nobody gets a link that cannot be opened. */
function unreadable(draft: Partial<Job>, found: readonly Finding[]): Finding[] {
  const parsed = Job.partial().safeParse(draft)
  if (parsed.success) return []
  const told = found.filter((f) => f.stops).map((f) => f.where)
  const places = [...new Set(parsed.error.issues.map((issue) => issue.path.join('.')))]
  return places.filter((place) => !told.some((where) => place === where || place.startsWith(`${where}.`) || where.startsWith(`${place}.`))).map((place) => stop(place, TEXT.unreadable))
}
