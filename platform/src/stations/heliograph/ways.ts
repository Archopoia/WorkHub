import type { Rng } from '@/core/rng'
import { BEDS, canAnswer, chances, inDoubt, isKnown, LOOKOUTS, lying, type Bed, type Evening, type Lookout, type Night } from './evening'

/**
 * Ways to spend an evening. Dealing plays the thoughtless ones and the careful one to see whether an evening
 * can tell them apart, synthetic people play the careful one with more or fewer insights, and the tests play all.
 */

/** Somebody with a rope in their hands. */
export interface Hands {
  e: Evening
  /** The evening as it stands now. */
  night(): Night
  /** Hands the end of a rope up to a lookout: that of a bed, or that of the camp. Tugging at it is the same. */
  up(who: Lookout, bed: Bed | null): void
}

/** A rope that can be handed up. */
interface Call {
  who: Lookout
  bed: Bed
}

/** Every rope of a bed that somebody has slept in. */
const ropes = (e: Evening): Call[] => BEDS.flatMap((bed) => e.slept[bed].map((who) => ({ who, bed })))

/** Things by a bed that concern tonight's guests, for somebody who takes every one of them for true. */
function told(e: Evening, n: Night, bed: Bed): number {
  const { sure, maybe } = lying(e, n, bed)
  return e.needs.filter((m) => sure.includes(m) || maybe.includes(m)).length
}

/** Whether a bed looks right to somebody who believes every thing and every silence. */
export function looksRight(e: Evening, n: Night, bed: Bed): boolean {
  if (e.family === 1) return told(e, n, bed) === e.needs.length
  return told(e, n, bed) === 0 && e.slept[bed].length > 0 && e.slept[bed].every((who) => n.ropes[who][bed] !== 'none')
}

/** Never shows anybody the guests, and asks on until every yard is dark. */
export function neverShows({ e, night, up }: Hands, rng: Rng): void {
  const all = rng.shuffle(ropes(e))
  for (let going = true; going; ) {
    going = false
    for (const { who, bed } of all) {
      if (!canAnswer(e, night(), who, bed) || night().ropes[who][bed] === 'straight') continue
      up(who, bed)
      going = true
    }
  }
}

/** Shows everybody the guests, then asks everybody once, bed after bed, up to the first that looks right. */
export function bedByBed({ e, night, up }: Hands, rng: Rng): void {
  for (const who of LOOKOUTS) up(who, null)
  for (const bed of rng.shuffle(BEDS)) {
    for (const who of e.slept[bed]) {
      if (e.family === 0 && told(e, night(), bed) > 0) break
      if (canAnswer(e, night(), who, bed)) up(who, bed)
    }
    if (looksRight(e, night(), bed)) return
  }
}

/** A tug here would bring something: the rope sags, or something on it is in doubt. */
function isLoose(e: Evening, n: Night, { who, bed }: Call): boolean {
  if (n.ropes[who][bed] === 'sagging' && n.rails[who] !== 'bare') return true
  return n.out.some((i) => e.finds[i]?.by === who && e.finds[i]?.bed === bed && inDoubt(e, n, i))
}

/** Shows everybody the guests, then asks about everything in any order and tugs at whatever sags or dangles, worth a lamp or not. */
export function tugsWhatMoves({ e, night, up }: Hands, rng: Rng): void {
  for (const who of LOOKOUTS) up(who, null)
  for (const rope of rng.shuffle(ropes(e))) {
    const { who, bed } = rope
    if (canAnswer(e, night(), who, bed)) up(who, bed)
    while (canAnswer(e, night(), who, bed) && isLoose(e, night(), rope)) up(who, bed)
  }
}

/**
 * Finds out what the lookouts know, as well as somebody can who notices each single thing only when `sees`
 * says so: who has not been shown the guests, a wrong thing on a rail, a rope that sags, something in doubt,
 * which bed is half way and who has lamps to spare for it, and whether something is still open at the end.
 */
export function careful({ e, night, up }: Hands, rng: Rng, sees: () => boolean): void {
  const all = ropes(e)
  const overlooked = new Set<Call>()
  const show = (who: Lookout): void => {
    if (canAnswer(e, night(), who, null)) up(who, null)
  }
  if (sees()) {
    for (const who of rng.shuffle(LOOKOUTS)) {
      show(who)
      if (night().rails[who] === 'misheard' && sees()) show(who)
    }
  }
  for (;;) {
    const n = night()
    const shares = chances(e, n)
    if (isKnown(shares) || n.lamps.every((left) => left === 0)) return
    if (!sees() && BEDS.some((bed) => looksRight(e, n, bed))) return
    const untold = LOOKOUTS.filter((who) => n.rails[who] !== 'right' && canAnswer(e, n, who, null))
    if (untold.length > 0 && sees() && rng.chance(0.5)) {
      up(rng.pick(untold), null)
      continue
    }
    const left = all.filter(({ who, bed }) => canAnswer(e, n, who, bed))
    const open = left.filter(({ bed }) => shares[bed] > 0)
    const again = open.find((rope) => !overlooked.has(rope) && isLoose(e, n, rope))
    if (again) {
      if (sees()) up(again.who, again.bed)
      else overlooked.add(again)
      continue
    }
    const fresh = open.filter(({ who, bed }) => n.ropes[who][bed] === 'none')
    const rest = open.filter(({ who, bed }) => n.ropes[who][bed] === 'sagging' && n.rails[who] === 'bare')
    if (fresh.length === 0 && rest.length === 0) return
    const next = fresh.length === 0 ? rng.pick(rest) : sees() ? wisest(e, n, shares, fresh, rng) : rng.pick(left)
    up(next.who, next.bed)
  }
}

/** A bed that is half way comes first; among equals the one whose lookouts have lamps to spare. */
function wisest(e: Evening, n: Night, shares: readonly number[], among: readonly Call[], rng: Rng): Call {
  const worth = among.map(({ bed }) => (shares[bed] ?? 0) * 100 + Math.min(...e.slept[bed].map((who) => n.lamps[who])))
  const most = Math.max(...worth)
  return rng.pick(among.filter((_, i) => (worth[i] ?? 0) > most - 1e-9))
}

/** The shortest way to the right bed, for somebody who knows the form: proof that it can be found. */
export function best({ e, night, up }: Hands): void {
  const { right } = e
  for (const who of e.slept[right]) {
    up(who, null)
    if (night().rails[who] === 'misheard') up(who, null)
  }
  for (const who of e.slept[right]) {
    up(who, right)
    if (isLoose(e, night(), { who, bed: right })) up(who, right)
  }
}
