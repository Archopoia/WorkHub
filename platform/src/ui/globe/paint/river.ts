import { mix } from '@/ui/kit/landscape/hours'
import { INK } from '../brush'
import { PAINT as P, REGIONS, SHINE, WATER } from '../palette'
import type { Paper } from '../paper'
import { BANK, greenAt, type Round, type Scene, type Strand, type Trail } from '../scene'

const BED = '#fbeccb'
/** The contour of everything green: ink that has taken on some of the colour. */
const HEDGE = mix(P.jade, INK, 0.6)

/** Up to this a stretch counts as dry. */
export const DRY = 0.02

/** Water running at a spot: the most any river that ends there carries. */
export function levelAt(round: Round, levels: Float32Array): number {
  let most = 0
  for (const i of round.mouths) most = Math.max(most, levels[i] ?? 0)
  return most
}

/** Green banks, wider with every job that uses the stretch. All of one direction is one area, so nothing shows where stretches meet. */
export function paintGreen(paper: Paper, scene: Scene, levels: Float32Array): void {
  const { c, u } = paper
  const awake = scene.rounds.filter((o) => o.spot.kind !== 'hub' && paper.z(o.at) > 0.02 && levelAt(o, levels) > DRY)
  /** Everything green in one direction, or in all of them, `more` pixels wider than it is. */
  const lay = (direction: number | null, share: number, more: number): void => {
    c.beginPath()
    for (const s of scene.strands) if (direction === null || s.direction === direction) strip(paper, s, levels, share, more)
    for (const o of awake) {
      if (direction !== null && o.direction !== direction) continue
      const wide = greenAt(levelAt(o, levels))
      ring(paper, o, ((o.spot.kind === 'fork' ? wide : o.spot.room * 0.75 + wide * 0.5) * share) / BANK, more)
    }
  }
  // The contour is a slightly wider area underneath: that costs a browser much less than drawing a line around it.
  lay(null, 1, 1 * u)
  c.fillStyle = HEDGE
  c.fill()
  for (const [d, { grass }] of REGIONS.entries()) {
    lay(d, 1, 0)
    c.fillStyle = grass
    c.fill()
  }
  // The first job makes a light green strip. With the next ones it grows deeper in the middle.
  for (const [d, { deep }] of REGIONS.entries()) {
    lay(d, 0.5, 0)
    c.fillStyle = deep
    c.fill()
  }
}

function strip({ c, seen }: Paper, s: Strand, levels: Float32Array, share: number, more: number): void {
  const n = s.bed.length
  const here = (k: number): boolean => (levels[s.first + k] ?? 0) > DRY && (seen[(s.bed[k] ?? 0) * 3 + 2] ?? 0) > 0.02
  for (let k = 0; k < n; k++) {
    if (!here(k)) continue
    const from = k
    while (k + 1 < n && here(k + 1)) k++
    if (k === from) continue
    edge(c, seen, s, s.left, levels, share, more, from, k, 1)
    edge(c, seen, s, s.right, levels, share, more, k, from, -1)
  }
}

/** One side of a strip, swinging through its points. */
function edge(c: CanvasRenderingContext2D, seen: Float32Array, s: Strand, side: Trail, levels: Float32Array, share: number, more: number, from: number, to: number, step: 1 | -1): void {
  let [px, py] = [0, 0]
  for (let k = from; ; k += step) {
    const b = (s.bed[k] ?? 0) * 3
    const e = (side[k] ?? 0) * 3
    const [bx, by] = [seen[b] ?? 0, seen[b + 1] ?? 0]
    const [dx, dy] = [(seen[e] ?? 0) - bx, (seen[e + 1] ?? 0) - by]
    const w = (greenAt(levels[s.first + k] ?? 0) * share) / BANK + (more > 0 ? more / (Math.hypot(dx, dy) || 1) : 0)
    const [x, y] = [bx + dx * w, by + dy * w]
    if (k === from) {
      if (step === 1) c.moveTo(x, y)
      else c.lineTo(x, y)
    } else if (k !== from + step) c.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2)
    if (k === to) {
      c.lineTo(x, y)
      return
    }
    ;[px, py] = [x, y]
  }
}

/** Adds the ground around a spot: `wide` counted in its ring, and `more` pixels on top. */
export function ring({ c, seen }: Paper, o: Round, wide: number, more: number): void {
  const [mx, my] = [seen[o.at * 3] ?? 0, seen[o.at * 3 + 1] ?? 0]
  const at = (k: number): readonly [number, number] => {
    const e = (o.ring[(k + o.ring.length) % o.ring.length] ?? 0) * 3
    const [dx, dy] = [(seen[e] ?? 0) - mx, (seen[e + 1] ?? 0) - my]
    const w = wide + (more > 0 ? more / (Math.hypot(dx, dy) || 1) : 0)
    return [mx + dx * w, my + dy * w]
  }
  let [ax, ay] = at(-1)
  let [bx, by] = at(0)
  c.moveTo((ax + bx) / 2, (ay + by) / 2)
  for (let k = 0; k < o.ring.length; k++) {
    ;[ax, ay] = [bx, by]
    ;[bx, by] = at(k + 1)
    c.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2)
  }
}

/** How the light lies on the water: one stroke in so many points of the thread, and how long it is. */
const LIGHT = { every: 5.5, long: 2.2 } as const

/** The river: a pale bed with a broken line where it is dry, water with a line of light that runs down to the hub where a job is open. */
export function paintRiver(paper: Paper, scene: Scene, levels: Float32Array, light: number): void {
  const { c, u } = paper
  const wet = scene.strands.map((s) => {
    let k = s.bed.length - 1
    while (k >= 0 && (levels[s.first + k] ?? 0) > DRY) k--
    let j = 0
    while (j < s.bed.length && (levels[s.first + j] ?? 0) > DRY) j++
    // Water comes from one end or from the other: [from, to] of the wet part, or nothing.
    return k < 0 ? ([0, s.bed.length - 1] as const) : k < s.bed.length - 2 ? ([k + 1, s.bed.length - 1] as const) : j > 1 ? ([0, j - 1] as const) : null
  })
  const full = scene.strands.map((s, n) => (wet[n] ? wet[n][1] - wet[n][0] === s.bed.length - 1 : false))
  c.beginPath()
  for (const [n, s] of scene.strands.entries()) if (!full[n]) paper.swing(s.bed)
  c.strokeStyle = BED
  c.lineWidth = 4.6 * u
  c.stroke()
  c.beginPath()
  for (const [n, { thread }] of scene.strands.entries()) if (!full[n]) for (let k = 0; k + 1 < thread.length; k += 2) paper.stitch(thread, k, k + 1)
  c.strokeStyle = INK
  c.lineWidth = 0.8 * u
  c.stroke()
  // Few jobs make a brook, many a river: four widths are enough to see it.
  const sizes = scene.strands.map((s) => Math.min(3, Math.floor(Math.log2((levels[s.first + (s.bed.length >> 1)] ?? 0) + 1) / 1.5)))
  for (const step of ['ink', 'water'] as const)
    for (let size = 0; size < 4; size++) {
      c.beginPath()
      for (const [n, s] of scene.strands.entries()) if (wet[n] && sizes[n] === size) paper.swing(s.bed, wet[n][0], wet[n][1])
      c.strokeStyle = step === 'ink' ? INK : WATER
      c.lineWidth = (3.2 + size * 1.6 + (step === 'ink' ? 1.8 : 0)) * u
      c.stroke()
    }
  c.beginPath()
  for (const [n, { thread, falls }] of scene.strands.entries()) {
    if (!full[n]) continue
    const shift = (falls ? light : -light) % 1
    for (let k = (shift - 1) * LIGHT.every; k < thread.length - 1; k += LIGHT.every) paper.stitch(thread, k, k + LIGHT.long)
  }
  c.strokeStyle = SHINE
  c.lineWidth = 0.9 * u
  c.stroke()
}
