import { createRng } from '@/core/rng'
import { mix } from '@/ui/kit/landscape/hours'
import { INK } from '../brush'
import { PAINT as P, REGIONS } from '../palette'
import type { Paper } from '../paper'
import type { Rim } from '../rim'
import type { Scene } from '../scene'

/** The sand at noon, before the regions tint it. */
export const SAND = '#f6d9a8'

const TINT = REGIONS.map((r) => [mix(SAND, r.rock, 0.3), mix(SAND, r.rock, 0.5)] as const)
const LEE = REGIONS.map((r) => mix('#d58f6a', mix(r.rock, P.mauve, 0.35), 0.42))
const FAR_INK = '#6b4a56'

/** The ball itself with the colours of the eight directions. */
export function paintBall(paper: Paper, scene: Scene, rim: Rim): void {
  const { c } = paper
  rim.trace(paper)
  c.fillStyle = SAND
  c.fill()
  for (const { edge, direction, inner } of scene.patches) {
    c.beginPath()
    paper.area(edge)
    c.fillStyle = TINT[direction]?.[inner ? 1 : 0] ?? SAND
    c.fill()
  }
}

/** Dunes: their steep sides, the strokes on them, the sharp edge on top; and the small marks in the open. */
export function paintDunes(paper: Paper, scene: Scene): void {
  const { c, u } = paper
  // On the far side of the ball a steep side turns away from us. Which pieces do shows in the way their corners run round.
  const facing = scene.dunes.map(({ crest, foot }) =>
    crest.map((i, k) => {
      const [a, b, f] = [crest[k - 1] ?? i, i, foot[k] ?? i]
      return k > 0 && (paper.x(b) - paper.x(a)) * (paper.y(f) - paper.y(b)) - (paper.y(b) - paper.y(a)) * (paper.x(f) - paper.x(b)) < 0 && (paper.z(b) > 0 || paper.shows(b))
    }),
  )
  for (let d = 0; d < 8; d++) {
    c.beginPath()
    for (const [n, dune] of scene.dunes.entries()) {
      if (dune.direction !== d) continue
      const front = facing[n] ?? []
      for (let k = 1; k < front.length; k++) {
        if (!front[k]) continue
        const from = k - 1
        while (front[k + 1]) k++
        paper.between(dune.crest, dune.foot, from, k)
      }
    }
    c.fillStyle = LEE[d] ?? SAND
    c.fill()
  }
  // Towards the horizon first every second stroke goes, then all of them.
  c.beginPath()
  for (const [n, { slides }] of scene.dunes.entries())
    for (const [k, [a, m, b, on]] of slides.entries()) {
      const z = paper.z(a)
      if (z < 0.3 || (z < 0.55 && k % 2 === 1) || !facing[n]?.[on]) continue
      c.moveTo(paper.x(a), paper.y(a))
      c.quadraticCurveTo(paper.x(m), paper.y(m), paper.x(b), paper.y(b))
    }
  c.strokeStyle = INK
  c.lineWidth = 0.6 * u
  c.stroke()
  c.beginPath()
  for (const { swells } of scene.dunes) for (const swell of swells) if (paper.z(swell[0] ?? 0) > 0.2) paper.swing(swell)
  for (const ripple of scene.ripples) if (paper.z(ripple[1] ?? 0) > 0.25) paper.line(ripple)
  c.strokeStyle = FAR_INK
  c.lineWidth = 0.65 * u
  c.stroke()
  c.beginPath()
  // Dunes on the horizon have their line from the rim.
  for (const { crest } of scene.dunes) if (paper.z(crest[crest.length >> 1] ?? 0) > 0.06) paper.line(crest)
  c.strokeStyle = INK
  c.lineWidth = 0.75 * u
  c.stroke()
  c.beginPath()
  for (const { crest } of scene.dunes) if (paper.z(crest[crest.length >> 1] ?? 0) > 0.35) paper.line(crest, Math.floor(crest.length * 0.2), Math.ceil(crest.length * 0.75))
  c.lineWidth = 1.4 * u
  c.stroke()
  c.beginPath()
  for (const i of scene.pebbles) {
    if (paper.z(i) < 0.25) continue
    c.moveTo(paper.x(i) + 0.85 * u, paper.y(i))
    c.arc(paper.x(i), paper.y(i), 0.85 * u, 0, 7)
  }
  c.fillStyle = INK
  c.fill()
}

/**
 * What the light from the upper left leaves dark: two flat steps of mauve at the lower right, and
 * strokes that follow the round of the ball there. They stay where they are while the land turns.
 */
export class Shade {
  private strokes = new Path2D()
  private r = 0

  paint(paper: Paper, rim: Rim): void {
    const { c, u, view: { x, y, r } } = paper
    if (r !== this.r) this.hatch(r, u)
    c.fillStyle = '#a0607c'
    for (const [shift, deep] of [[0.21, 0.2], [0.1, 0.22]] as const) {
      c.beginPath()
      rim.crescent(paper, x - r * shift * 0.74, y - r * shift * 0.67, r * 1.015)
      c.globalAlpha = deep
      c.fill()
    }
    c.globalAlpha = 0.62
    c.translate(x, y)
    c.strokeStyle = FAR_INK
    c.lineWidth = 0.7 * u
    c.stroke(this.strokes)
    c.translate(-x, -y)
    c.globalAlpha = 1
  }

  private hatch(r: number, u: number): void {
    const rng = createRng('shade')
    this.r = r
    this.strokes = new Path2D()
    const gap = 5 * u
    for (let n = 0; n < 11; n++) {
      const radius = r - gap * (n + 0.9)
      // Dense at the rim, a few loose strokes further in.
      const half = 0.98 - n * 0.055
      for (let a = 0.74 - half + rng.range(0, 0.12); a < 0.74 + half; ) {
        const long = rng.range(0.05, 0.24) * (1 - n * 0.05)
        this.strokes.moveTo(Math.cos(a) * radius, Math.sin(a) * radius)
        this.strokes.arc(0, 0, radius, a, a + long)
        a += long + rng.range(0.012, 0.05 + n * 0.02)
      }
    }
  }
}

/** The contour of the ball, drawn last so that nothing on the ground covers it. */
export function paintRim(paper: Paper, rim: Rim): void {
  const { c, u } = paper
  rim.trace(paper)
  c.strokeStyle = INK
  c.lineWidth = 1.6 * u
  c.stroke()
}
