import { plural, type Text } from '@/i18n/text'
import type { Count, Fact } from '@/science/evidence'
import type { FacetId } from '@/science/taxonomy'
import { toneOf } from '../common'
import { guestsAt } from './course'
import type { Form } from './dealing'
import { CALL, JAR, NEXT, NEXT_MISSED, TRAIL, TURN, TURN_MISSED } from './moments'
import { agreed, call, need, next, turn } from './observables'
import { jarsLeftBehind, trailed, type Told, type Walk } from './reading'
import { calls, legs, STAY, type Circle, type Leg } from './rounds'
import { netOf, stretchesBetween, type Valley } from './valley'

/** What a record leaves to tell: one counted sentence for each thing that is scored, most of them with a scene that really took place. */

/** A scene can be about something that worked or about something that did not. */
type Side = 'worked' | 'not'

export function tell({ valley }: Form, days: readonly Told[]): Fact[] {
  const walks = days.flatMap((d) => d.walks.filter((w) => w.choice).map((w) => ({ w, d })))
  const [before, after] = [walks.filter(({ w }) => !w.from.change), walks.filter(({ w }) => w.from.change)]
  const answers = days.flatMap((d) => d.calls.map((c) => ({ ...c, d })))
  const jars = days.flatMap(jarsLeftBehind)
  const things = days.flatMap((d) => trailed(d) ?? [])
  const shown = (ok: boolean, side: Side): boolean => ok === (side === 'worked')
  const list = [
    { fact: chosen(before), scene: (side: Side) => first(before.filter(({ w }) => shown(w.right, side)), (x) => (side === 'worked' ? nextScene(x) : nextMissed(x, valley))) },
    { fact: turned(after), scene: (side: Side) => first(after.filter(({ w }) => shown(w.right, side)), (x) => turnScene(x, side, valley)) },
    { fact: answered(answers), scene: (side: Side) => first(answers.filter((c) => shown(c.served === c.worth, side)), callScene) },
    { fact: kept(jars), scene: (side: Side) => (jars.includes(side === 'worked') ? JAR[side === 'worked' ? 'turned' : 'left'] : null) },
    { fact: unasked(things), scene: (side: Side) => first(things.filter((x) => shown(x.hung === (x.what === 'strap'), side)), ({ what, hung }) => TRAIL[what][hung ? 'hung' : 'left']) },
  ].filter(({ fact }) => fact.count && fact.count.of > 0)

  // What went one way is told by such a scene; what lies between shows the side that nothing else has shown yet.
  const sides = new Set(list.flatMap(({ fact }) => sideOf(fact) ?? []))
  return list.map(({ fact, scene }) => {
    const own = sideOf(fact)
    const order: readonly Side[] = own ? [own] : sides.has('worked') ? ['not', 'worked'] : ['worked', 'not']
    const found = order.map((side) => ({ side, moment: scene(side) })).find((x) => x.moment)
    if (!found?.moment) return fact
    sides.add(found.side)
    return { ...fact, moment: found.moment }
  })
}

const sideOf = ({ tone }: Fact): Side | null => (tone === 'strong' ? 'worked' : tone === 'open' ? 'not' : null)

/** The first scene that any of these can be told by. */
function first<T>(list: readonly T[], scene: (x: T) => Text | null): Text | null {
  for (const x of list) {
    const text = scene(x)
    if (text) return text
  }
  return null
}

const factOf = (id: string, facet: FacetId, { hits, of }: Count, text: Text): Fact => ({ id, facet, text, tone: toneOf(hits / Math.max(1, of)), count: { hits, of } })
const counted = <T>(list: readonly T[], hit: (x: T) => boolean): Count => ({ hits: list.filter(hit).length, of: list.length })

type Step = { w: Walk; d: Told }

function chosen(list: readonly Step[]): Fact {
  const so = counted(list, ({ w }) => w.right)
  return factOf(next.id, 'sequencing', so, {
    en: `With too little water for everybody, chose the next stop so that as many people as possible could still be reached in ${so.hits} of ${so.of} cases.`,
    fr: `Avec trop peu d’eau pour tout le monde, a choisi l’étape suivante de façon à pouvoir encore atteindre le plus de gens possible dans ${so.hits} cas sur ${so.of}.`,
  })
}

function turned(list: readonly Step[]): Fact {
  const so = counted(list, ({ w }) => w.right)
  return factOf(turn.id, 'flexibility', so, {
    en: `When something had changed in the middle of a day, chose the next stop so that as many people as possible could still be reached in ${so.hits} of ${so.of} cases.`,
    fr: `Quand quelque chose avait changé en cours de journée, a choisi l’étape suivante de façon à atteindre le plus de gens possible dans ${so.hits} cas sur ${so.of}.`,
  })
}

type Answer = Told['calls'][number] & { d: Told }

function answered(list: readonly Answer[]): Fact {
  const so = counted(list, (c) => c.served === c.worth)
  return factOf(call.id, 'prioritising', so, {
    en: `Of the groups that made themselves heard, served those that were worth the way and left the others in ${so.hits} of ${so.of} cases.`,
    fr: `Parmi les groupes qui se faisaient entendre, a servi ceux qui valaient le détour et laissé les autres dans ${so.hits} cas sur ${so.of}.`,
  })
}

function kept(list: readonly boolean[]): Fact {
  const so = counted(list, Boolean)
  return factOf(agreed.id, 'reliability', so, {
    en: `Turned ${so.hits} of ${so.of} empty ${plural(so.of, 'jar', 'jars')} over before going on, as agreed at the start.`,
    fr: `A retourné ${so.hits} ${plural(so.hits, 'jarre vide', 'jarres vides', 'fr')} sur ${so.of} avant de repartir, comme convenu au départ.`,
  })
}

type Thing = NonNullable<ReturnType<typeof trailed>>

const DID: Record<Thing['what'], Record<'hung' | 'left', Text>> = {
  strap: {
    hung: { en: 'hung up the strap that dragged through the dust', fr: 'a raccroché la sangle qui traînait dans la poussière' },
    left: { en: 'left the strap that dragged through the dust where it was', fr: 'a laissé où elle était la sangle qui traînait dans la poussière' },
  },
  goat: {
    hung: { en: 'hung up the toy goat that is meant to roll along', fr: 'a accroché la chèvre en bois, faite pour rouler' },
    left: { en: 'let the toy goat roll along as it is meant to', fr: 'a laissé rouler la chèvre en bois, faite pour cela' },
  },
}

function unasked(things: readonly Thing[]): Fact {
  const done = things.toSorted((a, b) => (a.what < b.what ? 1 : -1)).map(({ what, hung }) => DID[what][hung ? 'hung' : 'left'])
  const all = done.length > 1
  return factOf(need.id, 'initiative', counted(things, ({ what, hung }) => hung === (what === 'strap')), {
    en: `${all ? 'Of two things' : 'Of the one thing'} behind the beast that nobody mentioned: ${done.map((x) => x.en).join(', and ')}.`,
    fr: `${all ? 'De deux choses' : 'De la seule chose'} derrière la bête dont personne ne parlait : ${done.map((x) => x.fr).join(', et ')}.`,
  })
}

/** What somebody had before their eyes on one leg. */
function lookAt({ scene, from, to, circle }: Walk): { served: Circle; nearest: Circle; most: number; open: Leg[]; after: Leg[]; at: (leg: Leg) => Circle | undefined } | null {
  const open = legs(scene, from).toSorted((a, b) => a.walked - b.walked)
  const at = (leg: Leg): Circle | undefined => scene.circles[leg.circle]
  const [served, nearest] = [scene.circles[circle ?? -1], open[0] && at(open[0])]
  if (!to || !served || !nearest) return null
  return { served, nearest, most: Math.max(...open.map((leg) => at(leg)?.people ?? 0)), open, after: legs(scene, to), at }
}

const LARGE = 4
const PASSING = ({ until }: Circle): boolean => until < STAY

function nextScene({ w, d }: Step): Text | null {
  const seen = lookAt(w)
  if (!seen || !w.to) return null
  const { served, nearest, most } = seen
  const walked = w.to.walked
  if (PASSING(served) && served.people >= LARGE && (seen.open[0]?.walked ?? walked) < walked) return NEXT.music
  if (!served.reeds && w.from.bundles === 0) return NEXT.reeds
  if (nearest !== served && nearest.people < served.people && (seen.open[0]?.walked ?? walked) < walked) return NEXT.farther
  const then = d.walks[d.walks.indexOf(w) + 1]
  return served.people < most && then?.to && then.to.walked - walked <= 2 ? NEXT.smaller : null
}

function nextMissed({ w, d }: Step, valley: Valley): Text | null {
  if (!w.to) return NEXT_MISSED.dusk
  const seen = lookAt(w)
  if (!seen) return null
  if (metChewed(w, d, valley)) return NEXT_MISSED.chewed
  const { served, nearest, most, open, after, at } = seen
  const lost = open.flatMap((leg) => (after.some((x) => x.circle === leg.circle) || at(leg) === served ? [] : (at(leg) ?? []))).filter((c) => c.people > served.people)
  if (served.people < LARGE && lost.some((c) => PASSING(c) && c.people >= LARGE)) return NEXT_MISSED.music
  if (served === nearest && lost.length > 0) return NEXT_MISSED.nearest
  return served.people === most && w.to.walked - w.from.walked >= LONG && after.length === 0 ? NEXT_MISSED.farthest : null
}
const LONG = 4

/** On this leg somebody came to a circle without reeds with empty loops, and went on. */
function metChewed(w: Walk, d: Told, valley: Valley): boolean {
  return d.moves.some(({ a, after }) => a.do === 'step' && after.given === w.from.given && after.walked < (w.to?.walked ?? 0) && guestsAt(valley, d.day, after)?.can === 'no-reeds')
}

/** Only of the first leg after a change: what comes later has other reasons too. */
function turnScene({ w, d }: Step, side: Side, valley: Valley): Text | null {
  const change = w.from.change
  const seen = lookAt(w)
  if (!change || !seen || !w.to || d.walks.find((x) => x.from.change) !== w) return null
  if (side === 'worked') return change.kind === 'door' && !isNew(w, d) ? null : TURN[change.kind]
  if (change.kind === 'house') return stretchesBetween(netOf(valley), w.from.at, w.to.at) < w.to.walked - w.from.walked ? TURN_MISSED.house : null
  if (change.kind === 'door') return isNew(w, d) ? null : TURN_MISSED.door
  return seen.after.length === 0 ? TURN_MISSED.cloud : null
}
const isNew = ({ circle }: Walk, { day }: Told): boolean => circle === day.circles.length

function callScene({ circle, worth, served, d }: Answer): Text | null {
  const them = d.day.circles[circle]
  const last = d.moves.at(-1)?.after
  if (!them || !last) return null
  const scenes = PASSING(them) ? CALL.music : CALL.reeds
  const quiet = d.day.circles.filter((c) => !calls(c))
  const reached = (c: Circle): boolean => d.walks.some((w) => w.to?.at === c.at)
  if (worth) return served ? scenes.served : PASSING(them) && last.walked <= them.until ? null : scenes.missed
  if (!served) return quiet.some(reached) ? scenes.left : null
  return quiet.some((c) => !reached(c) && c.people > them.people) ? scenes.servedAnyway : null
}
