import { clamp, noise2, smoothstep } from '@/world/noise'
import { wildHeight, type LandPlan } from '@/world/heightfield'

/** A point of the ground: east, south, height, all in metres. */
type Foot = readonly [x: number, z: number, up: number]

/**
 * One dune as a pen sees it: the sharp line at its top, the line where its steep side meets the
 * plain, the strokes in which sand slides from one to the other, and on the long gentle side a thin
 * line or two that tell how it swells.
 */
interface Dune {
  crest: Foot[]
  foot: Foot[]
  /** Start, belly and end of each stroke, and which piece of the crest it hangs from. */
  slides: Array<readonly [Foot, Foot, Foot, number]>
  swells: Foot[][]
}

type Shape = Pick<Dune, 'crest' | 'foot'>

/** The wind that shaped the dunes blows from the west-north-west: src/world/heightfield.ts. */
const WIND: readonly [number, number] = [0.86, 0.51]
/** Metres between the lines along which the ground is searched, and between two looks on such a line. */
const LANE = 13
const STEP = 8
/** Lower edges than this are ripples, not dunes. */
const LOW = 4.5
/** Metres between two strokes on the steep side. */
const GAP = 8.5

interface Edge {
  /** Along the wind, metres. */
  at: number
  top: number
  /** How far the steep side reaches, and where it ends. */
  reach: number
  bottom: number
}

interface Found {
  lane: number
  edge: Edge
}

const place = (at: number, lane: number): [number, number] => [WIND[0] * at - WIND[1] * lane * LANE, WIND[1] * at + WIND[0] * lane * LANE]

/**
 * Finds the dunes in the real heights of the land, so that the picture seen from above and the desert
 * one walks through are the same. `open` says how much of a dune is left at a place: 0 where people
 * live or water runs, 1 in the open.
 */
export function traceDunes(plan: LandPlan, within: number, open: (x: number, z: number) => number): Dune[] {
  const lanes = Math.floor(within / LANE)
  const done: Found[][] = []
  let growing: Found[][] = []
  for (let lane = -lanes; lane <= lanes; lane++) {
    const half = Math.sqrt(within ** 2 - (lane * LANE) ** 2)
    const edges = edgesOn((at) => wildHeight(plan, ...place(at, lane)), -half, half)
    const next: Found[][] = []
    for (const line of growing) {
      const last = line[line.length - 1]?.edge.at ?? 0
      const guess = last + (last - (line[line.length - 2]?.edge.at ?? last)) * 0.7
      const nearest = edges.toSorted((a, b) => Math.abs(a.at - guess) - Math.abs(b.at - guess))[0]
      if (nearest && Math.abs(nearest.at - guess) < LANE * 1.6) {
        line.push({ lane, edge: nearest })
        edges.splice(edges.indexOf(nearest), 1)
        next.push(line)
      } else done.push(line)
    }
    growing = [...next, ...edges.map((edge) => [{ lane, edge }])]
  }
  return [...done, ...growing].flatMap((line) => cut(line, open)).map(drawn)
}

/** The edges on one line along the wind: each place where the ground rises, turns sharply and drops. */
function edgesOn(height: (at: number) => number, from: number, to: number): Edge[] {
  const edges: Edge[] = []
  const n = Math.floor((to - from) / STEP)
  const heights = Array.from({ length: n + 1 }, (_, i) => height(from + i * STEP))
  for (let i = 1; i < n; i++) {
    const [a = 0, b = 0, c = 0] = [heights[i - 1], heights[i], heights[i + 1]]
    if (b <= a || b < c) continue
    let j = i
    while (j < n && (heights[j + 1] ?? 0) < (heights[j] ?? 0) - 0.12 && j - i < 9) j++
    const bottom = heights[j] ?? 0
    if (b - bottom < LOW) continue
    // The crest lies between two looks; the slopes on both sides tell where.
    const shift = clamp((c - a) / (2 * (2 * b - a - c) || 1), -0.5, 0.5) * STEP
    edges.push({ at: from + i * STEP + shift, top: b, reach: (j - i) * STEP - shift, bottom })
  }
  return edges
}

/** What is known of a dune on one lane, once its line has been smoothed. */
interface Slice {
  lane: number
  at: number
  reach: number
  top: number
  bottom: number
}

/** Less room than that, and there is no dune: people live there or water runs. */
const TIGHT = 0.3

/** Cuts a line of edges where there is no room, and gives each piece the shape of a dune. */
function cut(line: readonly Found[], open: (x: number, z: number) => number): Shape[] {
  const smooth = (pick: (e: Edge) => number, i: number): number => {
    let [sum, weight] = [0, 0]
    for (const [k, w] of [[-2, 1], [-1, 3], [0, 4], [1, 3], [2, 1]] as const) {
      const e = line[i + k]?.edge
      if (!e) continue
      sum += pick(e) * w
      weight += w
    }
    return sum / weight
  }
  const slices = line.map(({ lane }, i): Slice & { left: number } => {
    const [at, bottom] = [smooth((e) => e.at, i), smooth((e) => e.bottom, i)]
    const left = open(...place(at, lane))
    return { lane, at, reach: smooth((e) => e.reach, i), top: bottom + (smooth((e) => e.top, i) - bottom) * left, bottom, left }
  })
  return pieces(slices, (i) => (slices[i]?.left ?? 0) >= TIGHT).flatMap((piece) => fitted(piece, open))
}

/** The stretches of a row in which every item passes. */
function pieces<T>(row: readonly T[], passes: (i: number) => boolean): T[][] {
  const out: T[][] = [[]]
  for (const [i, item] of row.entries()) {
    if (passes(i)) out.at(-1)?.push(item)
    else out.push([])
  }
  return out
}

/** The wind may carry a finished dune into ground that has to stay free. There it is divided, and each part takes its shape anew. */
function fitted(piece: readonly Slice[], open: (x: number, z: number) => number): Shape[] {
  // Shorter ones are only a stroke.
  if (piece.length < 6) return []
  const shape = shaped(piece)
  const free = piece.map((_, i) => [shape.crest[i], shape.foot[i]].every((p) => !p || open(p[0], p[1]) >= TIGHT))
  return free.every(Boolean) ? [shape] : pieces(piece, (i) => free[i] ?? false).flatMap((part) => fitted(part, open))
}

/** Wind carries the low ends of a dune ahead of its middle, so it bends into a crescent whose horns point away from the wind. */
function shaped(piece: readonly Slice[]): Shape {
  const n = piece.length - 1
  const crest: Foot[] = []
  const foot: Foot[] = []
  // A short dune is a narrow and a low one, too.
  const share = Math.min(1, (n * LANE * 0.36) / Math.max(...piece.map((s) => s.reach)))
  for (const [i, { lane, at, reach, top, bottom }] of piece.entries()) {
    const full = smoothstep(0, 1, Math.min(1, i / (n * 0.42), (n - i) / (n * 0.42))) * share
    const ahead = at + reach * share * 0.85 * (1 - full / share) ** 2 + 5 * noise2(lane * 0.23, at / 90, 57)
    const [x, z] = place(ahead, lane)
    // The foot swings a little, as sand does where it comes to rest.
    const [fx, fz] = place(ahead + reach * full * (1.02 + 0.3 * noise2(at / 60, lane * 0.35, 91)), lane)
    crest.push([x, z, bottom + (top - bottom) * full])
    foot.push([fx, fz, bottom])
  }
  return { crest, foot }
}

function drawn({ crest, foot }: Shape): Dune {
  const slides: Dune['slides'] = []
  let walked = GAP * 0.5
  for (let i = 1; i < crest.length; i++) {
    const [a, b, fa, fb] = [crest[i - 1], crest[i], foot[i - 1], foot[i]]
    if (!a || !b || !fa || !fb) continue
    const long = Math.hypot(b[0] - a[0], b[1] - a[1])
    for (; walked < long; walked += GAP * (0.75 + 0.5 * chance(slides.length, i))) {
      const top = blend(a, b, walked / long)
      const low = blend(fa, fb, walked / long)
      if (Math.hypot(low[0] - top[0], low[1] - top[1]) < 9) continue
      const dice = chance(i * 31 + slides.length, 7)
      const start = 0.06 + 0.1 * chance(slides.length, 3)
      // Some strokes stop half way: a hand gets tired of hatching.
      const stop = dice < 0.25 ? 0.35 + dice : 0.72 + 0.24 * dice
      const lean = (chance(slides.length, 11) - 0.5) * 0.1
      const side = blend(top, low, (start + stop) / 2)
      slides.push([blend(top, low, start), [side[0] - (low[1] - top[1]) * (0.07 + lean), side[1] + (low[0] - top[0]) * (0.07 + lean), side[2]], blend(top, low, stop), i])
    }
    walked -= long
  }
  // Lines on the gentle side: the longer the dune, the more of them, each shorter than the one before.
  const n = crest.length
  const swells = Array.from({ length: n > 22 ? 3 : n > 12 ? 2 : n > 8 ? 1 : 0 }, (_, k) => {
    const from = Math.floor(n * (0.2 + 0.13 * k + 0.1 * chance(n, k)))
    const to = Math.ceil(n * (0.72 - 0.12 * k + 0.1 * chance(k, n)))
    return crest.slice(from, to).map(([x, z, up], i): Foot => {
      const back = (15 + 17 * k) * (1 + 0.25 * noise2((from + i) * 0.21, k * 3.7, 77))
      return [x - WIND[0] * back, z - WIND[1] * back, up * Math.max(0, 1 - back / 70)]
    })
  })
  return { crest, foot, slides, swells }
}

function blend(a: Foot, b: Foot, t: number): Foot {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
}

function chance(a: number, b: number): number {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
  return s - Math.floor(s)
}
