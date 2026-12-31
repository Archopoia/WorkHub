import { plural, trBoth, type Text } from '@/i18n/text'
import type { Fact } from '@/science/evidence'
import { toneOf } from '../common'

/** Somebody has just come down, or begun a bay after a span that stayed open: what they turn to next is one chance. */
export interface Turn {
  bay: number
  /** 1: that go had got farther than any before it on this span; 2: it had not; 3: a new bay begins. */
  level: 1 | 2 | 3
  /** Rows that held at that moment. */
  gold: number
  /** Pots given before the next pile was tried, or until it ended. */
  pots: number
  /** How it ended: another try; the cloud came first; it came after about a minute in which nothing was touched; the record stops. */
  end: 'back' | 'late' | 'still' | 'left'
  /** On with the span, at the latest after a short break, or over to the willows. Null if it was never settled. */
  went: boolean | null
}

/** What a visit leaves to tell. */
export interface Seen {
  set: 'old' | 'leaning'
  turns: readonly Turn[]
  /** Bay by bay, whether the last gutter reached the rock. */
  over: readonly boolean[]
  /** Whether somebody began at the wide end, at every crack at which they chose one. */
  ends: readonly boolean[]
}

/** The counted sentences of a visit, each with one small scene that really took place. */
export function tell(seen: Seen): Fact[] {
  const { turns, ends } = seen
  const facts: Fact[] = []
  const settled = turns.filter((x) => x.went !== null)
  if (settled.length > 0) {
    const count = { hits: settled.filter((x) => x.went).length, of: settled.length }
    const tone = toneOf(count.hits / count.of)
    const moment = comingUp(seen, tone)
    facts.push({ id: 'spans.back', facet: 'persistence', text: returns(turns), tone, count, ...(moment ? { moment } : {}) })
  }
  if (ends.length > 0) {
    const count = { hits: ends.filter(Boolean).length, of: ends.length }
    facts.push({ id: 'spans.harder', facet: 'challenge', text: sides(count.hits, count.of), tone: toneOf(count.hits / count.of), count, moment: atTheCrack(ends) })
  }
  return facts
}

const times = (n: number): Text => ({ en: n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`, fr: n === 1 ? 'une fois' : `${n} fois` })

/** What followed on every fall and on every span that stayed open. The numbers add up: what is left out would look like nothing at all. */
function returns(turns: readonly Turn[]): Text {
  const number = (which: (x: Turn) => boolean): number => turns.filter(which).length
  const often = (n: number): Text => (n > 1 && n === turns.length ? { en: 'every time', fr: 'à chaque fois' } : times(n))
  const falls = number((x) => x.level < 3)
  const open = turns.length - falls
  const back = number((x) => x.went === true)
  const away = number((x) => x.went === false)
  const after: Text[] = [
    ...(falls > 0 ? [{ en: `${falls} ${plural(falls, 'fall', 'falls')}`, fr: `${falls} ${plural(falls, 'chute', 'chutes', 'fr')}` }] : []),
    ...(open > 0 ? [{ en: `${open} ${plural(open, 'span', 'spans')} that stayed open`, fr: `${open} ${plural(open, 'travée restée ouverte', 'travées restées ouvertes', 'fr')}` }] : []),
  ]
  const went = away === 0 ? WENT.back : back === 0 ? WENT.away : WENT.both
  const unsettled = (['still', 'late', 'left'] as const).flatMap((end) => {
    const n = number((x) => x.went === null && x.end === end)
    return n > 0 ? [trBoth(NEITHER[end], { times: times(n) })] : []
  })
  const all = [trBoth(went, { after: joined(after, { en: ' and ', fr: ' et ' }), back: often(back), away: often(away) }), ...unsettled]
  return joined(all, { en: '; ', fr: ' ; ' }, '.')
}

const WENT = {
  back: { en: 'After {after}, went back to building {back}', fr: 'Après {after}, a repris l’ouvrage {back}' },
  away: { en: 'After {after}, went over to watering the willows {away}', fr: 'Après {after}, a choisi d’arroser les saules {away}' },
  both: { en: 'After {after}, went back to building {back} and over to watering the willows {away}', fr: 'Après {after}, a repris l’ouvrage {back} et choisi d’arroser les saules {away}' },
} satisfies Record<string, Text>

/** Where it was never settled which way somebody went. */
const NEITHER = {
  still: { en: '{times} nothing more was tried', fr: '{times}, plus rien n’a été tenté' },
  late: { en: '{times} the time was up first', fr: '{times}, le temps s’est écoulé avant' },
  left: { en: '{times} the visit ended there', fr: '{times}, la visite s’est arrêtée là' },
} satisfies Record<Exclude<Turn['end'], 'back'>, Text>

function joined(list: readonly Text[], by: Text, end = ''): Text {
  return { en: list.map((x) => x.en).join(by.en) + end, fr: list.map((x) => x.fr).join(by.fr) + end }
}

function sides(wide: number, of: number): Text {
  const where: Text = { en: `At ${of} ${plural(of, 'crack', 'cracks')} in the path`, fr: `Devant ${of} ${plural(of, 'fissure', 'fissures', 'fr')} du chemin` }
  const often = (n: number): Text => (n > 1 && n === of ? { en: 'every time', fr: 'à chaque fois' } : times(n))
  const narrow = of - wide
  return trBoth(narrow === 0 ? SIDES.wide : wide === 0 ? SIDES.narrow : SIDES.both, { where, wide: often(wide), narrow: often(narrow) })
}

const SIDES = {
  wide: { en: '{where}, took the wide side {wide}.', fr: '{where}, a choisi le côté large {wide}.' },
  narrow: { en: '{where}, took the narrow side {narrow}.', fr: '{where}, a choisi le côté étroit {narrow}.' },
  both: { en: '{where}, took the wide side {wide} and the narrow side {narrow}.', fr: '{where}, a choisi le côté large {wide} et le côté étroit {narrow}.' },
} satisfies Record<string, Text>

/**
 * What somebody did when they came up out of the cloud. One fall speaks for the visit, the farthest out of those
 * after which they did the usual thing; where a span was finished after several, that one.
 */
function comingUp({ set, turns, over }: Seen, tone: Fact['tone']): Text | null {
  const falls = turns.filter((x) => x.level < 3)
  const away = falls.filter((x) => x.went === false)
  const { how, then, across } = SCENES[set]
  const talk = tone !== 'strong' && away.length > 0
  const several = (bay: number): boolean => {
    const here = falls.filter((x) => x.bay === bay)
    return here.length > 1 && here.every((x) => x.went)
  }
  if (!talk && over.some((done, bay) => done && several(bay))) return joined([LAYING, across], BREAK_)
  const [fall] = (talk ? away : falls.filter((x) => x.went)).toSorted((a, b) => b.gold - a.gold)
  if (!fall) return null
  const out = fall.gold === 0 ? how.first : fall.gold < 3 ? how.next : how.far
  const up = fall.went ? (fall.pots > 0 ? then.pause : then.straight) : fall.end === 'back' ? then.later : then.stayed
  return joined([LAYING, out, up], { en: ' ', fr: ' ' })
}
