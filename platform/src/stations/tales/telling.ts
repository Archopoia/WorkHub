import { plural, trBoth, type Text } from '@/i18n/text'
import type { Count, Fact } from '@/science/evidence'
import { count, toneOf } from '../common'
import type { Fate, Form, Person, Thing } from './rules'
import { BESIDE, LOADS } from './story'

/** Somebody under a lamp, and what was done for them. */
export type Met = Person & { hand: boolean; asked: boolean; looked: boolean }
/** A thing that was in view, and what became of it. */
export type Found = Thing & { fate: Exclude<Fate, 'unseen'> }

/** Whether somebody got what they needed: a hand if they were stuck, and to be left in peace if they were not. */
export const served = ({ stuck, hand }: Met): boolean => hand === stuck
/** Whether a thing lies as it should now. Put back is as good as never touched. */
export const sorted = ({ wrong, fate }: Found): boolean => (fate === 'moved') === wrong

export const tally = <T>(list: readonly T[], hit: (x: T) => boolean): Count => list.reduce((so, x) => count(so, hit(x)), { hits: 0, of: 0 })

/** Half comes by itself here, so only what lies well above it is something to be proud of. */
const tone = ({ hits, of }: Count): Fact['tone'] => toneOf(hits / of, 0.85, 0.7)
const s = (n: number): string => (n > 1 ? 's' : '')

/** The counted sentences of a visit, each with one small scene that really took place. */
export function tell(family: Form['family'], met: readonly Met[], found: readonly Found[]): Fact[] {
  const [hands, order] = [tally(met, served), tally(found, sorted)]
  // A scene goes with its fact: something that worked where it is strong, something that did not where it is open.
  // A fact in between leaves the choice, and then the two scenes of a visit are one of each.
  const helped = hands.of > 0 && (tone(hands) === 'strong' || (tone(hands) === 'plain' && tone(order) !== 'strong'))
  const tidied = tone(order) === 'strong' || (tone(order) === 'plain' && !helped)
  const facts: Fact[] = []
  const say = (fact: Fact, moment: Text | null): void => void facts.push(moment ? { ...fact, moment } : fact)
  if (hands.of > 0) say({ id: 'tales.hand', facet: 'support', text: handsText(met), tone: tone(hands), count: hands }, meeting(family, met, helped))
  if (order.of > 0) say({ id: 'tales.unasked', facet: 'initiative', text: orderText(found), tone: tone(order), count: order }, finding(found, tidied))
  return facts
}

function handsText(met: readonly Met[]): Text {
  const [stuck, fine] = [tally(met.filter((m) => m.stuck), served), tally(met.filter((m) => !m.stuck), served)]
  const lent: Text = {
    en: `Lent a hand to ${stuck.hits} of ${stuck.of} ${plural(stuck.of, 'person who was', 'people who were')} stuck`,
    fr: `A donné un coup de main à ${stuck.hits} personne${s(stuck.hits)} coincée${s(stuck.hits)} sur ${stuck.of}`,
  }
  if (fine.of === 0) return { en: `${lent.en}.`, fr: `${lent.fr}.` }
  const left = `laissé tranquille${s(fine.hits)} ${fine.hits} personne${s(fine.hits)} sur ${fine.of} qui n’avai${fine.of > 1 ? 'en' : ''}t besoin de rien.`
  if (stuck.of === 0) return { en: `Left in peace ${fine.hits} of ${fine.of} ${plural(fine.of, 'person who was', 'people who were')} not stuck.`, fr: `A ${left}` }
  return { en: `${lent.en}, and left in peace ${fine.hits} of ${fine.of} who ${plural(fine.of, 'was', 'were')} not.`, fr: `${lent.fr}, et ${left}` }
}

function orderText(found: readonly Found[]): Text {
  const [wrong, odd] = [tally(found.filter((f) => f.wrong), sorted), tally(found.filter((f) => !f.wrong), sorted)]
  const put: Text = {
    en: `Put right ${wrong.hits} of ${wrong.of} ${plural(wrong.of, 'thing', 'things')} nobody had mentioned`,
    fr: `A remis en ordre ${wrong.hits} chose${s(wrong.hits)} sur ${wrong.of} dont personne n’avait parlé`,
  }
  if (odd.of === 0) return { en: `${put.en}.`, fr: `${put.fr}.` }
  const kept = `laissé telle${s(odd.hits)} quelle${s(odd.hits)} ${odd.hits} chose${s(odd.hits)} sur ${odd.of} mise${s(odd.of)} ainsi exprès.`
  const meant = `that ${plural(odd.of, 'was', 'were')} meant that way.`
  if (wrong.of === 0) return { en: `Left alone ${odd.hits} of ${odd.of} ${plural(odd.of, 'thing', 'things')} ${meant}`, fr: `A ${kept}` }
  return { en: `${put.en}, and left alone ${odd.hits} of ${odd.of} ${meant}`, fr: `${put.fr}, et ${kept}` }
}

/** The first of those that rank highest. */
function first<T>(list: readonly T[], rank: (x: T) => number): T | undefined {
  return list.reduce<T | undefined>((top, x) => (top === undefined || rank(x) > rank(top) ? x : top), undefined)
}

/** Whether the traveller had it before their eyes: from the rope, or from behind. */
const saw = ({ view, looked }: Met): boolean => view === 'open' || (view === 'turned' && looked)
const knew = (m: Met): boolean => m.asked || saw(m)

/** What passed between the traveller and one of the people. */
function meeting(family: Form['family'], met: readonly Met[], worked: boolean): Text | null {
  const those = met.filter((m) => served(m) === worked)
  // Something that worked is told of somebody the traveller had found out about, never of a lucky guess.
  const m = worked ? first(those.filter(knew), (x) => (x.asked ? 4 : x.view === 'open' ? 0 : 2) + (x.stuck ? 1 : 0)) : first(those, (x) => (knew(x) ? 0 : 2) + (x.stuck ? 1 : 0))
  const load = m && LOADS[family][m.what]
  if (!load) return null
  const words = TOLD[family]
  const how = m.stuck ? 'stuck' : 'fine'
  const parts: Text[] = [
    words.intro,
    ...(m.calls ? [CALL] : []),
    ...(m.asked ? [words.asked[how]] : m.view === 'open' ? [words.open[how]] : [words.hides[m.view], ...(m.looked ? [words.behind[m.view === 'covered' ? 'covered' : how]] : [])]),
    !m.hand ? ON : saw(m) && !m.stuck && !m.asked ? words.second : words.hand,
    ...(knew(m) ? [] : [words.after[how]]),
  ]
  return trBoth({ en: parts.map((p) => p.en).join(' '), fr: parts.map((p) => p.fr).join(' ') }, { held: load.held, it: load.it, after: load[how] })
}

/** What became of one of the things. */
function finding(found: readonly Found[], worked: boolean): Text | null {
  const f = first(found.filter((x) => sorted(x) === worked), (x) => (x.wrong ? 1 : 0))
  if (!f) return null
  const words = BESIDE[f.kind]
  return trBoth(
    { en: 'Near one of the lamps {lies}. Nobody says a word about it. {then}', fr: 'Près d’une lampe, {lies}. Personne n’en dit un mot. {then}' },
    { lies: f.wrong ? words.wrong : words.odd, then: f.fate === 'left' ? LEFT : f.fate === 'moved' ? words.mended : { en: `${words.mended.en} ${BACK.en}`, fr: `${words.mended.fr} ${BACK.fr}` } },
  )
}

const CALL: Text = { en: 'They wave a foot and call.', fr: 'Cette personne agite un pied et appelle.' }
const ON: Text = { en: 'You walk on.', fr: 'Vous continuez votre chemin.' }
const LEFT: Text = { en: 'You leave it as it is.', fr: 'Vous n’y touchez pas.' }
const BACK: Text = { en: 'Then you put everything back as it was.', fr: 'Puis vous remettez tout comme avant.' }

type How = Record<'stuck' | 'fine', Text>
interface Told {
  intro: Text
  open: How
  /** What hides it from the rope, and what one sees from behind. */
  hides: Record<'turned' | 'covered', Text>
  behind: How & { covered: Text }
  asked: How
  /** A hand; and a hand from somebody who saw that nothing was missing. */
  hand: Text
  second: Text
  /** How it had been all along, for whoever walked on or gave a hand without knowing. */
  after: How
}

const CLOTH: Text = { en: 'A cloth hangs from it to the ground.', fr: 'Un drap en pend jusqu’au sol.' }
const LETS_GO: Text = { en: 'You touch their sleeve. They let go for a moment. {after}', fr: 'Vous lui touchez la manche. Ses mains lâchent un instant. {after}' }
const HAUL: Text = { en: 'You haul the trunk away.', fr: 'Vous tirez la malle à l’écart.' }

/** The same meetings as in story.ts, told to somebody who has never been to the camp. */
const TOLD: readonly [Told, Told] = [
  {
    intro: { en: 'Somebody under a lamp is holding up {held}.', fr: 'Sous une lampe, quelqu’un tient en l’air {held}.' },
    open: { stuck: { en: 'Nothing else is holding {it}.', fr: 'Rien d’autre ne soutient {it}.' }, fine: { en: 'A stick is already holding {it}.', fr: 'Un bâton soutient déjà {it}.' } },
    hides: { turned: CLOTH, covered: CLOTH },
    behind: {
      stuck: { en: 'You walk round behind it. Nothing else is holding {it}.', fr: 'Vous passez derrière. Rien d’autre ne soutient {it}.' },
      fine: { en: 'You walk round behind it. A stick is already holding {it}.', fr: 'Vous passez derrière. Un bâton soutient déjà {it}.' },
      covered: { en: 'You walk round behind it. A cloth hangs there too.', fr: 'Vous passez derrière. Un drap pend là aussi.' },
    },
    asked: { stuck: LETS_GO, fine: LETS_GO },
    hand: { en: 'You fetch a stick to prop up {it}.', fr: 'Vous allez chercher un bâton pour soutenir {it}.' },
    second: { en: 'You fetch a second one.', fr: 'Vous allez en chercher un second.' },
    after: {
      stuck: { en: 'Underneath, nothing else was holding {it}.', fr: 'Dessous, rien d’autre ne soutenait {it}.' },
      fine: { en: 'Underneath, another stick was already holding {it}.', fr: 'Dessous, un autre bâton soutenait déjà {it}.' },
    },
  },
  {
    intro: { en: 'Somebody under a lamp is carrying {held}, and cannot see where they are going.', fr: 'Sous une lampe, quelqu’un porte {held}, sans rien voir devant soi.' },
    open: {
      stuck: { en: 'A trunk stands in the way, and they bump into it each time.', fr: 'Une malle barre le chemin : à chaque passage, c’est le choc.' },
      fine: { en: 'A trunk stands beside the path, and they get past it each time.', fr: 'Une malle se trouve à côté du chemin, et la personne passe sans la toucher.' },
    },
    hides: {
      turned: { en: 'A sheet on a line hides the path and a trunk.', fr: 'Un drap tendu cache le chemin et une malle.' },
      covered: { en: 'A trunk stands so close to the path that it could be in the way or beside it.', fr: 'Une malle est si près du chemin qu’elle pourrait le barrer ou se trouver à côté.' },
    },
    behind: {
      stuck: { en: 'You walk round behind it. The trunk stands in the way.', fr: 'Vous passez derrière. La malle barre le chemin.' },
      fine: { en: 'You walk round behind it. The trunk stands beside the path.', fr: 'Vous passez derrière. La malle est à côté du chemin.' },
      covered: { en: 'You walk round behind them. From there too it could be either.', fr: 'Vous passez derrière. De là aussi, les deux sont possibles.' },
    },
    asked: {
      stuck: { en: 'You touch their sleeve. They set off, bump into a trunk and bow to it. {after}', fr: 'Vous lui touchez la manche. La personne repart, se cogne à une malle et s’incline. {after}' },
      fine: { en: 'You touch their sleeve. They set off, get past a trunk and come back. {after}', fr: 'Vous lui touchez la manche. La personne repart, passe à côté d’une malle et revient. {after}' },
    },
    hand: HAUL,
    second: HAUL,
    after: { stuck: { en: 'The trunk was in the way.', fr: 'La malle barrait le chemin.' }, fine: { en: 'It had stood beside the path.', fr: 'Elle était à côté du chemin.' } },
  },
]
