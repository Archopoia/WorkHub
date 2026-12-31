import type { Actor } from '@/game/Actor'
import type { Talk } from '@/game/Talk'
import type { House, Job } from '@/hiring/model'
import { bothWays, duration, money } from '@/i18n/format'
import { trBoth, type Text } from '@/i18n/text'
import { ROOM, type Reusable } from '@/journey/candidacy'
import type { Candidacy } from '@/journey/model'
import { dated, theirs } from '@/journey/words'
import { facet } from '@/science/taxonomy'

/**
 * Work is offered and accepted face to face. Somebody stands there for a House, says who is looking
 * for whom, what the work is, what the road asks and who gets to see it; whoever plays answers with
 * a key. At the end of the road the House asks its own questions at the table, in the same way.
 */

const T = {
  who: { en: '{house} is looking for somebody: {title}. {place}, {pay}.', fr: '{house} cherche quelqu’un : {title}. {place}, {pay}.' },
  example: { en: 'I had better say it at once: {house} is invented, to let you try everything. A real House works the same way.', fr: 'Autant le dire tout de suite : {house} est une maison inventée, pour que vous puissiez tout essayer. Une vraie Maison fait de même.' },
  linked: { en: 'You came with a link. A link does not prove who made it: if you do not know {house}, find its number yourself and call.', fr: 'Vous êtes venu par un lien. Un lien ne prouve pas qui l’a fait : si vous ne connaissez pas {house}, cherchez vous-même son numéro et appelez.' },
  road: { en: 'You apply by travelling a road with me: {n}, {time}. You can stop and go on another day.', fr: 'On postule en faisant une route avec moi : {n}, {time}. Vous pouvez vous arrêter et reprendre un autre jour.' },
  place: { en: 'one place', fr: 'un lieu' },
  places: { en: '{n} places', fr: '{n} lieux' },
  looks: { en: 'There {house} looks at how you go about things: {skills}.', fr: '{house} y regarde comment vous vous y prenez : {skills}.' },
  seen: { en: 'What you do in those places is noted, and {house} sees your name, how far you are and those notes while you play. A person decides, never the quest alone.', fr: 'Ce que vous faites dans ces lieux est noté, et {house} voit votre nom, votre avancée et ces notes pendant que vous jouez. C’est une personne qui décide, jamais la quête seule.' },
  seenNowhere: { en: 'What you do in those places is noted. With a real House, its people would see your name and those notes, and a person would decide. Here everything stays on this device.', fr: 'Ce que vous faites dans ces lieux est noté. Chez une vraie Maison, ses gens verraient votre nom et ces notes, et une personne déciderait. Ici, tout reste sur cet appareil.' },
  come: { en: 'All of it stands in writing on the pause page. Do you want to apply?', fr: 'Tout cela est écrit sur la page de pause. Voulez-vous postuler ?' },
  yes: { en: 'Yes, I want this job', fr: 'Oui, ce poste m’intéresse' },
  no: { en: 'Not now', fr: 'Pas maintenant' },
  name: { en: 'Good. What is your name?', fr: 'Bien. Comment vous appelez-vous ?' },
  later: { en: 'I am here if you change your mind.', fr: 'Je reste ici, si vous changez d’avis.' },
  off: { en: 'Let us go, {name}.', fr: 'Alors en route, {name}.' },
  hungry: { en: 'You have come all this way, {name}. Before you go, {house} has a few questions of its own.', fr: 'Vous voilà au bout de la route, {name}. Avant de partir, {house} a quelques questions à vous poser.' },
  fact: { en: 'On the first day this has to be true: “{fact}” Is it?', fr: 'Le premier jour, ceci doit être vrai : « {fact} » Est-ce le cas ?' },
  true: { en: 'Yes, it is', fr: 'Oui' },
  talk: { en: 'Not quite, let us talk about it', fr: 'Pas tout à fait, parlons-en' },
  tell: { en: 'Tell me in a few words.', fr: 'Dites-m’en quelques mots.' },
  why: { en: 'And what draws you to this work? You may leave it open.', fr: 'Et qu’est-ce qui vous attire dans ce travail ? Vous pouvez laisser la question ouverte.' },
  contact: { en: 'Where can {house} reach you with an answer? An address or a telephone number.', fr: 'Où {house} peut-elle vous répondre ? Une adresse ou un numéro de téléphone.' },
  send: { en: 'That is all. Shall we send it now?', fr: 'C’est tout. On l’envoie maintenant ?' },
  sending: { en: 'Send my application', fr: 'Envoyer ma candidature' },
  wait: { en: 'Not yet', fr: 'Pas encore' },
  kept: { en: 'Then it waits here with us. Come back to this table when you like.', fr: 'Alors elle attend ici, chez nous. Revenez à cette table quand vous voulez.' },
  answer: { en: 'You have an answer by {day}, whatever it is.', fr: 'Vous aurez une réponse le {day} au plus tard, quelle qu’elle soit.' },
  known: { en: 'You know this place already. {says}', fr: 'Vous connaissez déjà ce lieu. {says}' },
  let: { en: 'Let the earlier visit answer', fr: 'Laisser répondre la visite passée' },
  play: { en: 'Play it again', fr: 'Le refaire' },
} satisfies Record<string, Text>

/** Somebody tells of a job. Resolves with the name of whoever wants it, or null. */
export async function tellOffer(talk: Talk, who: Actor, { house, job }: { house: House; job: Job }, { name = '', linked = false }: { name?: string; linked?: boolean }): Promise<string | null> {
  const values = { house: house.name, title: theirs(job.title), place: theirs(job.place), pay: bothWays((l) => money(job.pay, l)) }
  const { stops, minutes } = job.quest
  const skills = [...new Set(stops.flatMap((s) => s.about))].map((id) => facet(id).name)
  await talk.say(who, trBoth(T.who, values))
  if (house.example) await talk.say(who, trBoth(T.example, values))
  else if (linked) await talk.say(who, trBoth(T.linked, values))
  const [day] = job.ordinaryDay
  if (day) await talk.say(who, theirs(day))
  await talk.say(who, trBoth(T.road, { n: stops.length === 1 ? T.place : trBoth(T.places, { n: stops.length }), time: bothWays((l) => duration(minutes, l)) }))
  await talk.say(who, trBoth(T.looks, { ...values, skills: bothWays((l) => skills.map((s) => s[l].toLocaleLowerCase(l)).join(', ')) }))
  await talk.say(who, trBoth(house.example ? T.seenNowhere : T.seen, values))
  if (!(await talk.choose(who, T.come, T.yes, T.no))) {
    await talk.say(who, T.later)
    return null
  }
  const given = await talk.write(who, T.name, { most: ROOM.name, value: name, kind: 'name' })
  await talk.say(who, trBoth(T.off, { name: given }))
  return given
}

/** An earlier visit could answer for the place ahead. True if it shall. */
export function askReuse(talk: Talk, who: Actor, offer: Reusable, signal: AbortSignal): Promise<boolean> {
  return talk.choose(who, trBoth(T.known, { says: offer.says }), T.let, T.play, signal)
}

export interface TableOptions {
  candidacy(): Candidacy
  /** Keeps what was answered, one answer at a time. */
  write(words: { answers?: Record<string, string>; dayOne?: Candidacy['dayOne']; why?: string; person?: { contact: string } }): Promise<void>
  /** Sends the application; says where it is now. */
  send(): Promise<Text>
  signal: AbortSignal
}

/** The House asks its questions at the table. True once the application has been sent. */
export async function askAtTable(talk: Talk, who: Actor, { candidacy, write, send, signal }: TableOptions): Promise<boolean> {
  const { house, job, person, answers } = candidacy()
  await talk.say(who, trBoth(T.hungry, { name: person.name, house: house.name }), signal)
  for (const q of job.questions) {
    const before = answers.find((a) => a.question === q.id)?.text ?? ''
    await write({ answers: { [q.id]: await talk.write(who, theirs(q.ask), { most: ROOM.answer, value: before, long: true }, signal) } })
  }
  const facts: Candidacy['dayOne'] = []
  for (const fact of job.dayOne) {
    const yes = await talk.choose(who, trBoth(T.fact, { fact: theirs(fact) }), T.true, T.talk, signal)
    facts.push({ answer: yes ? 'yes' : 'talk', words: yes ? '' : await talk.write(who, T.tell, { most: ROOM.dayOne, value: '', long: true, free: true }, signal) })
    await write({ dayOne: facts })
  }
  await write({ why: await talk.write(who, T.why, { most: ROOM.why, value: candidacy().why, long: true, free: true }, signal) })
  await write({ person: { contact: await talk.write(who, trBoth(T.contact, { house: house.name }), { most: ROOM.contact, value: candidacy().person.contact, kind: 'email' }, signal) } })
  if (!(await talk.choose(who, T.send, T.sending, T.wait, signal))) {
    await talk.say(who, T.kept, signal)
    return false
  }
  await talk.say(who, await send(), signal)
  if (!house.example) await talk.say(who, trBoth(T.answer, { day: dated(job.pledge.answersBy) }), signal)
  return true
}
