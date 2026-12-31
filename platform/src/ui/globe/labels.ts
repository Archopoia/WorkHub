/** A rectangle on the paper: left, top, width, height. */
export interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** Something that wants its name next to it. */
interface Named {
  id: string
  /** What the name belongs to and must not cover. */
  thing: Box
  /** How large the name is. */
  w: number
  h: number
}

/** Letters in a line. Everything there is to say has lines that fit on a phone; a mere name is so narrow there that it fits next to a course. */
export const MOST = { full: 34, short: 12 } as const

/**
 * Breaks a text into as few lines of at most `most` letters as it takes, all of about the same length.
 * Words of one or two letters stay with the word they lead to.
 */
export function inLines(text: string, most: number): string[] {
  const pieces = text.match(/(?:[^ ]{1,2} )*[^ ]+/g) ?? []
  const fill = (room: number): string[] =>
    pieces.reduce<string[]>((lines, piece) => {
      const last = lines.at(-1)
      return last !== undefined && last.length + piece.length < room ? [...lines.slice(0, -1), `${last} ${piece}`] : [...lines, piece]
    }, [])
  let lines = fill(most)
  for (let room = most - 1, even = fill(room); room > 0 && even.length === lines.length; even = fill(--room)) lines = even
  return lines
}

/** Room between a name and its thing, and between a name and the edge of the picture. */
const GAP = 8

/** The area two boxes share, the first one with some room around it. */
const shared = (a: Box, b: Box, room = 0): number => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) + room) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) + room)

/** How much of a thing disappears under a name, 0 to 1. */
const covered = (thing: Box, name: Box): number => shared(thing, name) / (thing.w * thing.h || 1)

/** What a name costs that is left out, where one that hides another thing altogether costs 100. The earlier in the list, the more. */
const MISSING = 400

/** So many steps the search for the best places may take. It finds the first complete answer in as many steps as there are names. */
const STEPS = 2000

/**
 * Finds places for all names together: next to their things, inside the picture, on no other name, and
 * on as little as possible of the other things and of `sights`, small spots that had better stay in
 * view. A name that finds no place is left out, the least important one first.
 */
export function placeNames(names: readonly Named[], sights: readonly Box[], w: number, h: number): Map<string, Box> {
  const choices = names.map(({ thing, w: nw, h: nh }) => {
    const [cx, cy] = [thing.x + thing.w / 2, thing.y + thing.h / 2]
    const spots: ReadonlyArray<readonly [number, number]> = [
      [cx - nw / 2, thing.y - nh - GAP],
      [thing.x + thing.w + GAP, cy - nh / 2],
      [thing.x - nw - GAP, cy - nh / 2],
      [cx - nw / 2, thing.y + thing.h + GAP],
      [thing.x + thing.w + GAP, thing.y - nh * 0.6],
      [thing.x - nw - GAP, thing.y - nh * 0.6],
      [thing.x + thing.w + GAP, thing.y + thing.h - nh * 0.4],
      [thing.x - nw - GAP, thing.y + thing.h - nh * 0.4],
      [cx, thing.y + thing.h + GAP],
      [cx - nw, thing.y + thing.h + GAP],
      [cx, thing.y - nh - GAP],
      [cx - nw, thing.y - nh - GAP],
    ]
    const free = spots.flatMap(([sx, sy], i) => {
      // Pushed back into the picture where it stands out a little.
      const box = { x: Math.min(Math.max(sx, GAP), w - nw - GAP), y: Math.min(Math.max(sy, GAP), h - nh - GAP), w: nw, h: nh }
      // Better no name than one that hides half of the thing it belongs to.
      if (box.x < 0 || box.y < 0 || covered(thing, box) >= 0.5) return []
      const covers = names.reduce((sum, n) => sum + covered(n.thing, box), 0)
      return [{ box, cost: covers * 100 + sights.filter((s) => covered(s, box) > 0).length * 7 + Math.hypot(box.x - sx, box.y - sy) * 0.4 + i }]
    })
    return free.sort((a, b) => a.cost - b.cost)
  })
  const missing = (i: number): number => MISSING * (names.length - i)
  /** What the names from here on cost at the very least. */
  const least = [...choices, []].map((_, i) => choices.slice(i).reduce((sum, [first], k) => sum + (first?.cost ?? missing(i + k)), 0))
  let best: { cost: number; boxes: ReadonlyArray<Box | null> } = { cost: Number.POSITIVE_INFINITY, boxes: [] }
  let steps = STEPS
  const choose = (cost: number, boxes: ReadonlyArray<Box | null>): void => {
    const i = boxes.length
    if (cost + (least[i] ?? 0) >= best.cost || steps-- <= 0) return
    const next = choices[i]
    if (!next) {
      best = { cost, boxes }
      return
    }
    for (const { box, cost: more } of next) if (!boxes.some((b) => b && shared(b, box, 4) > 0)) choose(cost + more, [...boxes, box])
    choose(cost + missing(i), [...boxes, null])
  }
  choose(0, [])
  return new Map(names.flatMap(({ id }, i) => {
    const box = best.boxes[i]
    return box ? [[id, box] as const] : []
  }))
}
