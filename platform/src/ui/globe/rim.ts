import type { Paper } from './paper'
import type { DuneLines } from './scene'

const STEPS = 256
const WAY = Array.from({ length: STEPS }, (_, k) => [Math.cos((k / STEPS) * Math.PI * 2), Math.sin((k / STEPS) * Math.PI * 2)] as const)

/**
 * The outline of the ball. It is no circle: where a dune stands on the horizon, its back rises above
 * the rim, the way a line of hills does. One height for each of 256 directions, in radii above the rim.
 */
export class Rim {
  private readonly high = new Float32Array(STEPS)

  /** Looks for the dunes that stand on the horizon now. */
  rise(paper: Paper, dunes: readonly DuneLines[]): void {
    const { x: cx, y: cy, r } = paper.view
    this.high.fill(0)
    for (const { crest, foot } of dunes) {
      const middle = paper.z(crest[crest.length >> 1] ?? 0)
      if (middle < -0.45 || middle > 0.45) continue
      let last: readonly [number, number] | null = null
      for (const [k, i] of crest.entries()) {
        const [dx, dy] = [(paper.x(i) - cx) / r, (paper.y(i) - cy) / r]
        // At the top, where the land meets the sky, dunes may stand up tall; below, the ball stays round.
        const up = (Math.hypot(dx, dy) - 1) * (1 + Math.max(0, -dy) * 1.1)
        if (up <= 0 || paper.z(i) > 0.4) {
          last = null
          continue
        }
        const here = [Math.atan2(dy, dx), up] as const
        if (last) this.ramp(last, here)
        // The steep side falls to its foot, the gentle one runs out twice as far on the other side.
        const f = foot[k] ?? i
        const [fx, fy] = [(paper.x(f) - cx) / r, (paper.y(f) - cy) / r]
        this.ramp(here, [Math.atan2(fy, fx), Math.max(0, Math.hypot(fx, fy) - 1)])
        this.ramp(here, [Math.atan2(dy - (fy - dy) * 2, dx - (fx - dx) * 2), 0])
        last = here
      }
    }
  }

  private ramp([a, up]: readonly [number, number], [b, down]: readonly [number, number]): void {
    const turn = Math.atan2(Math.sin(b - a), Math.cos(b - a))
    const steps = Math.ceil((Math.abs(turn) / (Math.PI * 2)) * STEPS) + 1
    for (let k = 0; k <= steps; k++) {
      const at = (Math.round(((a + (turn * k) / steps) / (Math.PI * 2)) * STEPS) + STEPS) % STEPS
      const t = k / steps
      this.high[at] = Math.max(this.high[at] ?? 0, up + (down - up) * t * t * (3 - 2 * t))
    }
  }

  trace(paper: Paper): void {
    paper.c.beginPath()
    for (let k = 0; k < STEPS; k++) paper.c.lineTo(...this.at(paper, k))
    paper.c.closePath()
  }

  /** Adds what lies within the outline but outside of a circle: the side that the light does not reach. */
  crescent(paper: Paper, x: number, y: number, r: number): void {
    const outside = (k: number): boolean => {
      const [px, py] = this.at(paper, k)
      return Math.hypot(px - x, py - y) > r
    }
    let first = 0
    while (first < STEPS && (outside(first) || !outside(first + 1))) first++
    if (first === STEPS) return
    const [ax, ay] = this.at(paper, first)
    let k = first + 1
    paper.c.moveTo(ax, ay)
    for (; outside(k); k++) paper.c.lineTo(...this.at(paper, k))
    const [bx, by] = this.at(paper, k)
    paper.c.arc(x, y, r, Math.atan2(by - y, bx - x), Math.atan2(ay - y, ax - x), true)
    paper.c.closePath()
  }

  private at({ view: { x, y, r } }: Paper, k: number): readonly [number, number] {
    const { high } = this
    const i = k % STEPS
    const near = (step: number): number => high[(i + step + STEPS) % STEPS] ?? 0
    const far = r * (1 + (near(-2) + 2 * near(-1) + 3 * near(0) + 2 * near(1) + near(2)) / 9)
    const [cos = 1, sin = 0] = WAY[i] ?? []
    return [x + cos * far, y + sin * far]
  }
}
