import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { beam, type Course } from './arches'
import { dropLamp } from './fittings'
import { blend, limb, lump, revolve, type Point } from './forms'
import { FINISH, Mason } from './Mason'

/** Size, railing and colours of a bridge. */
export interface BridgeOptions {
  /** Span along z between the ends of the deck. */
  length?: number
  width?: number
  /** Height of the deck in the middle. */
  rise?: number
  /** How much higher the far bank (-z) lies than the near one. */
  lean?: number
  /** How deep the bed beneath the middle lies. Where that leaves enough room, people ride through under the arch. */
  bed?: number
  /** Without it the bridge is a bare arch of stone. */
  rail?: boolean
  body?: string
  trim?: string
}

/** A bridge that tells the height of its deck. */
export interface Bridge extends Prop {
  /** Height of the deck at a position along the bridge. */
  deckAt(z: number): number
}

/** Room somebody on a skiff needs under an arch, metres. */
const HEADROOM = 2.5

/** Where a beam along a course ends up when it is turned to run along z: from the far end (-z) to the front. */
const alongZ: Course = (along, off) => [-off, along]

/**
 * A bridge along z that hangs from giant ferns: at each end a pair of fronds bows towards the
 * other pair and holds the deck on threads, a lamp in the middle of each curl. People walk
 * over it, and under it once it is high enough.
 */
export function bridge(options: BridgeOptions = {}): Bridge {
  const { length = 16, width = 3, rise = 2.4, lean = 0, bed = 0, rail = true, body = PAINT.cream, trim = PAINT.leaf } = options
  const m = new Mason()
  const half = length / 2
  const deck = (z: number): number => 0.06 + (rise - 0.06) * Math.cos((Math.min(1, Math.abs(z) / half) * Math.PI) / 2) - (lean * z) / length
  const pale = blend(body, PAINT.bone, 0.55)
  const w = width / 2
  const run = { length, course: alongZ, step: Math.max(0.7, length / 26), lift: deck }

  // The deck: paving on a slim arch whose feet go into the ground.
  m.set(beam([[w, 0], [-w, 0], [-w, -0.12], [w, -0.12]], run), body, FINISH.paving)
  const depth = Math.min(0.9, 0.4 + length * 0.016)
  m.set(beam([[w * 0.55, -depth], [w + 0.1, -0.4], [w + 0.1, -0.06], [-w - 0.1, -0.06], [-w - 0.1, -0.4], [-w * 0.55, -depth]], run), body, FINISH.earth)
  for (const s of [1, -1]) m.set(beam([[s * (w + 0.09) + 0.15, -0.34], [s * (w + 0.09) + 0.15, 0.16], [s * (w + 0.09) - 0.15, 0.16], [s * (w + 0.09) - 0.15, -0.34]], { ...run, length: length + 0.06 }), pale)

  if (rail) {
    const height = Math.min(9, Math.max(3.8, length * 0.3 + 1.6))
    for (const sz of [1, -1]) for (const sx of [1, -1]) frond(m, { x: sx * (w + 0.42), end: sz * (half + 0.35), height, inward: half * 0.52, deck, color: trim, leaf: blend(trim, PAINT.lemon, 0.45), thread: pale })
    const posts = Math.max(3, Math.round(length / 2.2))
    for (const s of [1, -1]) {
      const x = s * (w + 0.09)
      const line = Array.from({ length: 11 }, (_, k) => {
        const z = half - (length * k) / 10
        return [x, deck(z) + 0.95, z] as Point
      })
      m.set(limb(line, [0.075, 0.075], { sides: 6, steps: 24, side: [1, 0, 0] }), pale)
      for (let k = 0; k <= posts; k++) {
        const z = half - (length * k) / posts
        m.set(revolve([[0.11, 0], [0.07, 0.2], [0.07, 0.72], [0.12, 0.9], [0, 0.92]], { sides: 7, angle: 1 }), pale, FINISH.plain, { at: [x, deck(z) + 0.08, z] })
      }
    }
  }

  // The deck is one smooth slope to walk on, in three pieces: two feet that stand on the banks, and between them whatever leaves room underneath.
  const steps = 48
  const spans = Array.from({ length: steps + 1 }, (_, k) => half - (length * k) / steps).filter((z) => deck(z) - depth + bed >= HEADROOM)
  const [front, back] = [spans[0] ?? 0, spans.at(-1) ?? 0]
  const walk = (from: number, to: number, bottom: number): void => {
    const middle = (from + to) / 2
    const reach = Math.abs(from - to) / 2
    if (reach < 0.05) return
    const top = Math.max(...Array.from({ length: 9 }, (_, k) => deck(from + ((to - from) * k) / 8)))
    m.crate(0, middle, [w + 0.2, reach], top + 0.01, { walkable: true, bottom, relief: (_, z) => deck(middle + z) })
  }
  walk(half, front, -4)
  walk(back, -half, -4)
  if (front > back) walk(front, back, Math.min(deck(front), deck(back)) - depth)
  if (rail) {
    const slabs = Math.max(3, Math.round(length / 1.1))
    for (let k = 0; k < slabs; k++) {
      const z = half - (length * (k + 0.5)) / slabs
      const open = z <= front && z >= back && front > back
      for (const s of [1, -1]) m.crate(s * (w + 0.12), z, [0.14, length / slabs / 2 + 0.03], deck(z) + 0.95, { bottom: open ? deck(z) - 0.4 : -4 })
    }
  }
  return { object: m.raise('bridge'), solids: m.solids, deckAt: deck }
}

interface FrondOptions {
  x: number
  /** Where along the bridge it grows; it bows towards the middle. */
  end: number
  height: number
  /** How far in the highest point lies. */
  inward: number
  deck: (z: number) => number
  color: string
  leaf: string
  thread: string
}

/** A fern frond the size of a tree that holds the deck beside it on threads. */
function frond(m: Mason, { x, end, height, inward, deck, color, leaf, thread }: FrondOptions): void {
  const s = Math.sign(end)
  const at = (along: number, y: number): Point => [x, y, end - s * along]
  // The stem leans out, climbs, bows in and rolls up.
  const curl = height * 0.17
  const centre = [inward, height - curl * 1.15] as const
  const path: Point[] = [at(0.35, -1.6), at(0, 0), at(-0.35, height * 0.3), at(0.1, height * 0.62), at(inward * 0.36, height * 0.9)]
  const turns = 11
  for (let i = 0; i <= turns; i++) {
    const a = Math.PI * 0.62 - (i / turns) * Math.PI * 2.5
    const r = curl * 1.15 * (1 - i / (turns * 1.45))
    path.push(at(centre[0] + Math.cos(a) * r, centre[1] + Math.sin(a) * r))
  }
  const thick = height * 0.046
  m.set(limb(path, [thick * 1.6, thick * 1.25, thick, thick * 0.85, thick * 0.65, thick * 0.4], { sides: 12, steps: 40, side: [1, 0, 0], flat: 0.9 }), color, FINISH.monolith)
  dropLamp(m, at(centre[0], centre[1] + curl * 0.3), Math.max(0.42, height * 0.085), PAINT.gold, true)
  m.post(x, end, thick * 1.5, height * 0.8)

  // Rolled leaflets along its back, smaller towards the tip.
  const back: ReadonlyArray<readonly [number, number]> = [[-0.38, 0.2], [-0.42, 0.33], [-0.32, 0.46], [-0.1, 0.59], [0.2, 0.7], [inward * 0.17, 0.8], [inward * 0.33, 0.9], [inward * 0.55, 0.955]]
  for (const [i, [along, up]] of back.entries()) {
    const size = height * (0.062 - i * 0.0042)
    const lean = Math.min(1, i / 6)
    const spot = at(along - (1 - lean) * thick * 1.1, height * up + lean * thick * 1.1)
    m.set(lump([size * 0.8, size, size], 1, { sides: 9, rows: 7, bumps: 0 }), leaf, FINISH.monolith, { at: spot })
  }

  // Threads from the stem down to the edge of the deck.
  for (const [along, up] of [[0.3, 0.68], [inward * 0.42, 0.92], [inward * 0.92, 0.995]] as const) {
    const [, y, z] = at(along, height * up)
    const foot = deck(z)
    if (y - foot > 1.2) m.set(limb([[x, y, z], [x - Math.sign(x) * 0.2, foot + 0.1, z]], [0.035, 0.035], { sides: 5, steps: 1 }), thread)
  }
}
