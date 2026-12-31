import { createRng } from '@/core/rng'
import { trBoth, type Text } from '@/i18n/text'
import { KINDS, passing, souffle, type Kind, type Ledge, type LedgeLog, type Lesson, type Passing, type Which } from './road'
import { ENDS, LOSSES, PEOPLE, RIVALS, TALES, THERE, WORDS, type Someone } from './story'

/** What the cliff and the page without a world share: who sits where and tells it how, what one sees of a family, and the lane with its practice. */

/** The five of each ledge. Who somebody is says nothing about what they know. */
export function castOf(seed: number, ledges: readonly Ledge[]): Someone[][] {
  const all = createRng(seed).fork('cast').shuffle(PEOPLE)
  let from = 0
  return ledges.map(({ places }) => all.slice(from, (from += places.length)))
}

/** What shows on somebody that it happened to them: what was caught, or what they go without. */
export function markOf(ledge: Ledge, who: number): Text {
  const theirs = ledge.places.find((p) => p.source === who)
  if (!theirs) throw new Error(`Nothing ever happened to number ${who}.`)
  return theirs.lost ? LOSSES[theirs.lost].mark : WORDS[theirs.kind].mark
}

/** What is said at a place. On ledge `k` no two people end their story in the same words. */
export function toldAt(ledge: Ledge, k: number, place: number): { lines: Text[]; rival: Text | null } {
  const p = ledge.places[place]
  if (!p?.doubt) return { lines: p ? [THERE[p.kind]] : [], rival: null }
  const before = ledge.places.slice(0, place).filter((x) => x.doubt === p.doubt).length
  const turn = (before + k) % ENDS[p.doubt].length
  return { lines: [TALES[p.kind][k % 3] as Text, ENDS[p.doubt][turn] as Text], rival: p.rival ? (RIVALS[turn] as Text) : null }
}

/** A cart, a lamp and a hat. */
export function listed(list: readonly Text[]): Text {
  const join = (words: string[], and: string): string => (words.length > 1 ? `${words.slice(0, -1).join(', ')} ${and} ${words.at(-1)}` : (words[0] ?? ''))
  return { en: join(list.map((x) => x.en), 'and'), fr: join(list.map((x) => x.fr), 'et') }
}

const rest = (kinds: readonly Kind[]): Kind[] => KINDS.filter((k) => !kinds.includes(k))

/** What lies about a family as long as it sits. Nothing gives away which of these things will stay behind. */
export function sitting(ledge: Ledge, lack: boolean): Text[] {
  return lack ? rest(ledge.looks).map((k) => WORDS[k].thing) : ledge.looks.map((k) => WORDS[k].seated)
}

/** The same family ready to go: what goes with it, and what became of a thing that looked otherwise. */
export function standing(ledge: Ledge, lack: boolean): { along: Text[]; turns: Text[] } {
  const came = ledge.need.filter((k) => !ledge.looks.includes(k))
  const left = ledge.looks.filter((k) => !ledge.need.includes(k))
  if (!lack) return { along: ledge.need.map((k) => WORDS[k].carried), turns: [...came.map((k) => WORDS[k].revealed), ...left.map((k) => WORDS[k].stays)] }
  return { along: rest(ledge.need).map((k) => WORDS[k].thing), turns: [...left.map((k) => trBoth(FROM_BLANKET, { thing: WORDS[k].thing })), ...came.map((k) => WORDS[k].camp)] }
}

const FROM_BLANKET: Text = { en: 'From under the blanket comes {thing}, and goes on the cart.', fr: 'De sous la couverture sort {thing}, qui va sur la charrette.' }

/** What a family meets on its way from the camp to the stairs, in the order in which it happens, and how its soufflé arrives. */
export function journey(ledge: Ledge, log: LedgeLog): { scenes: Text[]; thirds: number } {
  const way = passing(ledge, log.lies)
  const scenes = ledge.places.flatMap(({ kind }, i) => {
    const what = way[i] as Passing
    return what === 'free' ? [] : [WORDS[kind][what]]
  })
  return { scenes: scenes.toReversed(), thirds: souffle(way) }
}

/** The practice: three slabs, three drifts, and Napkin, who will come along here. A door lies on the bad slab, where somebody else needed it. */
export interface Lane {
  go: number
  door: Which | null
  rug: Which | null
  /** Napkin has got up, and one sees what goes with her. */
  up: boolean
  /** The bad drift of this go has been shown by whoever was caught in it. */
  shown: boolean
}

export type LaneAction = { do: 'greet' } | { do: 'bring'; who: 'source' | 'other' } | { do: 'lay'; what: 'door' | 'rug'; at: Which | null }

export const enterLane = ({ slab }: Lesson): Lane => ({ go: 0, door: slab, rug: null, up: false, shown: false })

export function actInLane(lane: Lane, a: LaneAction): Lane {
  switch (a.do) {
    case 'greet':
      return lane.up ? lane : { ...lane, up: true }
    case 'bring':
      return lane.shown || a.who === 'other' ? lane : { ...lane, shown: true }
    case 'lay':
      return lane[a.what] === a.at ? lane : { ...lane, [a.what]: a.at }
  }
}

/** What becomes of Napkin at the slabs and at the drifts when the cord is pulled. As long as she sits it only squeaks. */
export function pull({ goes }: Lesson, lane: Lane): { slabs: Passing; drifts: Passing; proof: boolean } | null {
  if (!lane.up) return null
  const slabs = lane.door === null ? 'free' : 'delayed'
  const drifts = lane.rug === goes[lane.go]?.drift ? 'helped' : 'caught'
  return { slabs, drifts, proof: slabs === 'free' && drifts === 'helped' && lane.shown }
}

/** The wind smooths the sand and another drift is bad; everything else lies where it was left. */
export const goAgain = (lane: Lane): Lane => ({ ...lane, go: lane.go + 1, shown: false })

/** The lane as Envelope puts it right in the end. */
export const putRight = ({ goes }: Lesson, lane: Lane): Lane => ({ ...lane, up: true, shown: true, door: null, rug: goes[lane.go]?.drift ?? null })
