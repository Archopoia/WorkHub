import { mix } from '@/ui/kit/landscape/hours'
import { DOMAIN_IDS, domain } from '@/science/taxonomy'
import { INK } from '../brush'
import { PAINT as P } from '../palette'
import type { Paper } from '../paper'
import type { Scene, Trail } from '../scene'

const PETALS = DOMAIN_IDS.map((id) => domain(id).color).map((color) => [mix(color, P.bone, 0.22), mix(color, P.night, 0.14)] as const)

/** The round square in the middle of the land, with a petal for each of the eight directions, and the basin all rivers run to. */
export function paintPlaza(paper: Paper, { plaza }: Scene): void {
  const { c, u } = paper
  const patch = (trails: readonly Trail[], fill: string, line: number): void => {
    c.beginPath()
    for (const t of trails) paper.area(t)
    c.fillStyle = fill
    c.fill()
    if (line === 0) return
    c.strokeStyle = INK
    c.lineWidth = line * u
    c.stroke()
  }
  patch([plaza.rim], P.rose, 1.2)
  patch([plaza.inner], P.bone, 0.6)
  for (const [i, [one, other]] of plaza.petals.entries()) {
    const [light, dark] = PETALS[i] ?? [P.gold, P.ochre]
    patch([one], light, 0)
    patch([other], dark, 0)
    c.beginPath()
    paper.area(one)
    paper.area(other)
    c.lineWidth = 0.6 * u
    c.strokeStyle = INK
    c.stroke()
  }
  patch([plaza.basin], P.turquoise, 1)
}

/** How the basin answers when new water comes in: rings that run outwards over the square, `share` from 0 to 1. */
export function paintRings(paper: Paper, { plaza }: Scene, share: number): void {
  const { c, u, view: { r } } = paper
  const [mx, my] = [paper.x(plaza.middle), paper.y(plaza.middle)]
  for (const late of [0, 0.22, 0.44]) {
    const t = (share - late) / (1 - 0.44)
    if (t <= 0 || t >= 1) continue
    // A smaller copy of the rim of the square, so the ring lies on the ground like the square itself.
    const size = 0.18 + 0.78 * (1 - (1 - t) ** 2)
    c.beginPath()
    for (const i of plaza.rim) c.lineTo(mx + (paper.x(i) - mx) * size, my + (paper.y(i) - my) * size)
    c.closePath()
    c.globalAlpha = Math.min(1, (1 - t) * 2)
    c.strokeStyle = P.turquoise
    c.lineWidth = Math.max(3 * u, r * 0.009)
    c.stroke()
    c.globalAlpha = 1
  }
}
