import { INK } from '../brush'
import type { Run } from '../flow'
import { PAINT as P } from '../palette'
import type { Paper } from '../paper'
import type { Rim } from '../rim'
import { BANK, type Scene } from '../scene'
import { SAND } from './ground'
import { ring } from './river'
import type { Target } from './things'

/** The quest somebody follows with the eye. */
export interface Followed {
  job: string
  /** The spots where it stops. */
  stops: readonly string[]
  run: Run
  /** How much of the line has been drawn already, 0 to 1, from the hub on. */
  share: number
}

/** What does not belong to a quest that somebody follows goes this far towards one tone. */
export const VEIL = { tone: SAND, share: 0.55 } as const

/** Whether something belongs to the quest: its House, the places where it stops, and the hub where it starts. */
export function belongs({ job, stops }: Followed, target: Target | null): boolean {
  if (!target) return false
  if (target.kind === 'job') return target.id === job
  return target.kind === 'place' ? stops.includes(target.id) : target.id === 'hub'
}

/** The veil over the land, so that the one course stands out. */
export function paintVeil(paper: Paper, rim: Rim, veil: number): void {
  const { c } = paper
  rim.trace(paper)
  c.fillStyle = VEIL.tone
  c.globalAlpha = VEIL.share * veil
  c.fill()
  c.globalAlpha = 1
}

/** The course of one quest: a band of gold with the water in the middle, and a round of the same gold at every place where it stops. */
export function paintCourse(paper: Paper, scene: Scene, { run: { trail }, stops, share }: Followed, light: number): void {
  const { c, u } = paper
  const from = Math.round((trail.length - 1) * (1 - share))
  const band = (color: string, wide: number): void => {
    c.beginPath()
    paper.swing(trail, from)
    c.strokeStyle = color
    c.lineWidth = wide * u
    c.stroke()
  }
  const reached = new Set(trail.slice(from))
  const rounds = scene.rounds.filter((o) => stops.includes(o.spot.id) && o.mouths.some((i) => reached.has(scene.beds[i] ?? -1)))
  const disc = (color: string, more: number): void => {
    c.beginPath()
    for (const o of rounds) if (paper.z(o.at) > 0.05) ring(paper, o, (o.spot.room * 1.2) / BANK, more * u)
    c.fillStyle = color
    c.fill()
  }
  band(INK, 16.4)
  disc(INK, 1.2)
  band(P.gold, 14)
  disc(P.gold, 0)
  band(INK, 7)
  band(P.turquoise, 5)
  c.setLineDash([11 * u, 14 * u])
  c.lineDashOffset = -light * 25 * u
  band(P.bone, 1.6)
  c.setLineDash([])
}

/** How far behind its front new water still stands higher than the river, metres. */
const SWELL = 230

/** New water on its way down a course, `head` metres from the spring: a high bright swell with spray at its front. It can be seen on a river that already runs, too. */
export function paintSwell(paper: Paper, { trail, metres }: Run, head: number): void {
  const { c, u } = paper
  const next = metres.findIndex((m) => m >= head)
  if (next < 1) return
  const [from, to] = [metres[next - 1] ?? 0, metres[next] ?? 0]
  const t = (head - from) / (to - from || 1)
  const [a, b] = [trail[next - 1] ?? 0, trail[next] ?? 0]
  if (paper.z(b) < 0.02) return
  const [x, y] = [paper.x(a) + (paper.x(b) - paper.x(a)) * t, paper.y(a) + (paper.y(b) - paper.y(a)) * t]
  // It rises towards the front: the same line again and again, shorter and wider each time.
  for (const [color, more] of [[INK, 2.4], [P.sky, 0], [P.bone, -4.4]] as const)
    for (const share of [1, 0.85, 0.7, 0.55, 0.4]) {
      const wide = (1 - share) * 9 + 4.2 + more
      if (wide <= 0) continue
      c.beginPath()
      paper.swing(trail, Math.max(0, metres.findIndex((m) => m >= head - SWELL * share)), next - 1)
      c.lineTo(x, y)
      c.strokeStyle = color
      c.lineWidth = wide * u
      c.stroke()
    }
  const way = Math.atan2(paper.y(b) - paper.y(a), paper.x(b) - paper.x(a))
  c.beginPath()
  for (const side of [-1.25, -0.75, -0.25, 0.25, 0.75, 1.25]) {
    const [cos, sin] = [Math.cos(way + side), Math.sin(way + side)]
    c.moveTo(x + cos * 9 * u, y + sin * 9 * u)
    c.lineTo(x + cos * (17 - Math.abs(side) * 3) * u, y + sin * (17 - Math.abs(side) * 3) * u)
  }
  c.strokeStyle = INK
  c.lineWidth = 1.3 * u
  c.stroke()
}
