import { plural, trBoth, type Text } from '@/i18n/text'
import type { Form } from './dealing'
import { inDoubt, type Bed, type Errand, type Evening, type Find, type Lookout, type Matter, type Night, type PerLookout } from './evening'
import { actOn, arrive, pointsAt, type Action, type State } from './rules'
import { ANSWERS, BED_NAMES, DROPPINGS, HINTS, LOOKOUT_NAMES, TEACHERS, THINGS, type Dropping, type Thing } from './story'

/** What the landscape and the page without a world share: who stands where, what one sees of an answer, and what Match shows first. */

/** Whoever stands in the three nests on a counted evening, from the left. */
export const namesOf = (evening: number): PerLookout<Text> => LOOKOUT_NAMES[evening] as PerLookout<Text>

export const thingOf = (family: 0 | 1, matter: Matter): Thing => THINGS[family][matter] as Thing

const nameOf = (names: readonly Text[], who: Lookout): Text => names[who] as Text

/** A thorn branch, a crab and a stone. */
export function listed(list: readonly Text[]): Text {
  const join = (words: string[], and: string): string => (words.length > 1 ? `${words.slice(0, -1).join(', ')} ${and} ${words.at(-1)}` : (words[0] ?? ''))
  return { en: join(list.map((x) => x.en), 'and'), fr: join(list.map((x) => x.fr), 'et') }
}

/** Sentences one after the other. */
export const spoken = (parts: readonly Text[]): Text => ({ en: parts.map((x) => x.en).join(' '), fr: parts.map((x) => x.fr).join(' ') })

/** Something that has dropped out of a nest, and what one sees of whoever dropped it. */
export function droppingOf({ scene, lacks, calls }: Errand, who: Text): { thing: Text; seen: Text } {
  const what = DROPPINGS[scene] as Dropping
  return { thing: what.thing, seen: trBoth(spoken([lacks ? what.lacks : what.has, ...(calls ? [ANSWERS.waves] : [])]), { who }) }
}

/** Everything one sees while a lookout answers, from the first look into the sack to the lamp that rides off. */
export function answered(e: Evening, before: Night, now: Night, names: readonly Text[]): Text {
  const last = now.answers[before.answers.length]
  if (!last) return spoken([])
  const { by, bed } = last
  const who = nameOf(names, by)
  const left = now.lamps[by]
  const lamps = { en: `{who} has ${left} ${plural(left, 'lamp', 'lamps')} left.`, fr: `Il reste ${left} ${plural(left, 'lampe', 'lampes', 'fr')} à {who}.` }
  // In the practice the last lamp of a yard stays where it is.
  const ride = left === before.lamps[by] ? [] : [left === 0 ? ANSWERS.noLamp : lamps]
  return trBoth(spoken([...(bed === null ? looked(e, before, now, by) : dug(e, before, now, by, bed, names)), ...ride]), { who })
}

/** They look down at the carpet and hang out what they see there, or believe they see. */
function looked(e: Evening, before: Night, now: Night, by: Lookout): Text[] {
  const name = (m: Matter): Text => thingOf(e.family, m).name
  const { wrong } = e
  if (now.rails[by] === before.rails[by]) return [ANSWERS.unchanged]
  const slack = now.ropes[by].some((rope, bed) => rope === 'sagging' && before.ropes[by][bed] === 'straight') ? [ANSWERS.slackens] : []
  if (before.rails[by] === 'misheard' && wrong) return [trBoth(ANSWERS.changes, { wrong: name(wrong.hangs), thing: name(wrong.misses) }), ...slack]
  const hung = now.rails[by] === 'misheard' && wrong ? e.needs.map((m) => (m === wrong.misses ? wrong.hangs : m)) : e.needs
  return [trBoth(ANSWERS.hangs, { things: listed(hung.map(name)) }), ...slack]
}

/** They settle what was in doubt, reach into the sack, and draw the rope straight if that was all. */
function dug(e: Evening, before: Night, now: Night, by: Lookout, bed: Bed, names: readonly Text[]): Text[] {
  const find = (i: number): Find => e.finds[i] as Find
  const at = { bed: BED_NAMES[bed] }
  const settled = now.clear.slice(before.clear.length).map((i) => trBoth(find(i).so ? ANSWERS.nods : ANSWERS.slaps, { ...at, thing: thingOf(e.family, find(i).matter).name }))
  const brought = now.out.slice(before.out.length).flatMap((i) => {
    const { name, does } = thingOf(e.family, find(i).matter)
    return [trBoth(ANSWERS.brings, { thing: name, does }), inDoubt(e, now, i) ? doubtOf(e, find(i), names) : trBoth(ANSWERS.rides, at)]
  })
  const [was, is] = [before.ropes[by][bed], now.ropes[by][bed]]
  const silence = settled.length + brought.length > 0 ? [] : [was === 'none' ? ANSWERS.nothing : ANSWERS.noMore]
  return [...settled, ...brought, ...silence, ...(was === is ? [] : [is === 'sagging' ? ANSWERS.sags : ANSWERS.straight])]
}

/** Why something dangles half way down its rope. */
function doubtOf(e: Evening, { by, bed, lapse }: Find, names: readonly Text[]): Text {
  const other = e.slept[bed].find((who) => who !== by) ?? by
  return trBoth(lapse === 'conflict' ? ANSWERS.contradicts : lapse === 'hearsay' ? ANSWERS.whispered : ANSWERS.shrugs, { who: nameOf(names, by), other: nameOf(names, other) })
}

/** What spoils a bed for these guests: something that is there or, in the second set of rules, that is not. Null for the right one. */
export function spoiler({ family, needs, finds }: Evening, bed: Bed): Matter | null {
  const there = (m: Matter): boolean => finds.some((f) => f.bed === bed && f.matter === m && f.so)
  return needs.find((m) => there(m) === (family === 0)) ?? null
}

/** What Match points at with her chin when guests are beckoned too early. */
export function hinted(e: Evening, n: Night, flock: readonly number[]): Text | null {
  const hint = pointsAt(e, n, flock)
  if (!hint) return null
  const who = nameOf(TEACHERS, hint.who)
  if (hint.bed === null) return trBoth(HINTS.bare, { who })
  return trBoth(n.ropes[hint.who][hint.bed] === 'none' ? HINTS.unasked : HINTS.sags, { who, bed: BED_NAMES[hint.bed] })
}

/**
 * What Match does before she sits down: shows Domino who wants to sleep, hands a hat back, asks about a bed
 * that is out of the question, then about the right one, and tugs once where something is in doubt.
 */
export function shown({ right, finds, needs, errands }: Evening): Array<Exclude<Action, { do: 'go' }>> {
  const other = finds.find((f) => f.by === 0 && f.bed !== right && needs.includes(f.matter)) as Find
  const hat = errands.length > 0 ? [{ do: 'bring', errand: 0 } as const] : []
  return [{ do: 'show', who: 0 }, ...hat, { do: 'ask', who: 0, bed: other.bed }, { do: 'ask', who: 0, bed: right }, { do: 'ask', who: 0, bed: right }]
}

/** A practice evening as Match leaves it. */
export function demonstration({ lessons }: Form, go: number): State {
  const lesson = lessons[go] as Evening
  return shown(lesson).reduce((s, a) => actOn([lesson], s, a, 0), arrive([lesson]))
}
