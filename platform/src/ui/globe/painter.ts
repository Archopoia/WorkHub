import { unit, type View } from './ball'
import type { Run } from './flow'
import { belongs, paintCourse, paintSwell, paintVeil, type Followed } from './paint/course'
import { paintBall, paintDunes, paintRim, Shade } from './paint/ground'
import { paintPlaza, paintRings } from './paint/hub'
import { paintGreen, paintRiver } from './paint/river'
import { paintShadows, paintThings, placed, thingsOf, type Placed, type Standing, type Thing } from './paint/things'
import { Paper } from './paper'
import { Rim } from './rim'
import type { Scene } from './scene'
import { paintClouds, paintSky } from './sky'
import { Sprites } from './sprites'

/** Everything a picture depends on. */
export interface Look {
  view: View
  /** How fast the land turns, in radians per second. The faster, the less it matters whether a House leans a degree more or less. */
  pace: number
  /** How many jobs each point of the river carries. */
  levels: Float32Array
  houses: readonly Standing[]
  /** Where the lines of light on the water are, counted in their own length. */
  light: number
  followed: Followed | null
  /** New water on its way: which course it takes, how many metres it has come, and how far the hub is with its answer (0 to 1). */
  news: { run: Run; head: number; rings: number } | null
}

/**
 * How far the pictures of things are: all there and painted, `hidden` when nothing can be seen yet of what
 * has been made, `some` when a part of it can, `ready` when everything that was missing is there.
 */
export type Progress = 'done' | 'hidden' | 'some' | 'ready'

/** Puts the land on a canvas. What does not move with it is drawn once and copied. */
export class Painter {
  private readonly c: CanvasRenderingContext2D
  private readonly sky = document.createElement('canvas')
  private readonly clouds = document.createElement('canvas')
  private readonly rim = new Rim()
  private readonly shade = new Shade()
  private dots = 1
  /** The ball as it lies when nobody has come closer. */
  private rest: View | null = null
  private now = new Sprites(1, 1, 1)
  private next: Sprites | null = null
  private things: { sprites: Sprites; levels: Float32Array; houses: readonly Standing[]; all: Thing[] } | null = null
  /** Everything that stood on the land in the last picture, what is furthest away first, and how many pixels a unit of its drawing took. */
  last: readonly Placed[] = []
  u = 1

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly scene: Scene,
  ) {
    const c = canvas.getContext('2d', { alpha: false })
    if (!c) throw new Error('this browser cannot draw')
    this.c = c
  }

  /** Makes everything that depends on the size of the picture. `rest` is the ball seen from as far away as it goes. */
  fit(w: number, h: number, dots: number, rest: View): void {
    this.dots = dots
    this.rest = rest
    for (const canvas of [this.canvas, this.sky, this.clouds]) canvas.width = Math.round(w * dots)
    this.canvas.height = this.sky.height = Math.round(h * dots)
    const top = this.cloudTop(rest)
    this.clouds.height = Math.max(1, this.sky.height - top)
    for (const [canvas, up, paint] of [[this.sky, 0, (c: CanvasRenderingContext2D) => paintSky(c, w, h, rest.x, rest.y, rest.r)], [this.clouds, top, (c: CanvasRenderingContext2D) => paintClouds(c, rest.x, rest.y, rest.r)]] as const) {
      const c = canvas.getContext('2d')
      c?.setTransform(dots, 0, 0, dots, 0, -up)
      if (c) paint(c)
    }
    this.now = this.sprites(rest.r)
    this.next = null
  }

  /** Where the clouds in front of the ball begin, in pixels of the screen. */
  private cloudTop({ y, r }: View): number {
    return Math.floor((y + r * 0.8) * this.dots)
  }

  private sprites(r: number): Sprites {
    const u = unit(r)
    return new Sprites(r, u * this.dots, Math.max(0.95, 0.85 / u))
  }

  private stand(look: Look, sprites: Sprites): Thing[] {
    const { levels, houses } = look
    if (this.things?.sprites !== sprites || this.things.levels !== levels || this.things.houses !== houses) this.things = { sprites, levels, houses, all: thingsOf(this.scene, levels, houses, sprites) }
    return this.things.all
  }

  private paper({ view }: Look): Paper {
    this.scene.ground.look(view)
    return new Paper(this.c, this.scene.ground.seen, view, unit(view.r))
  }

  paint(look: Look): void {
    const { c, scene, dots, rim, now } = this
    const { view, pace, levels, light, followed, news } = look
    const paper = this.paper(look)
    const all = placed(paper, this.stand(look, now), now)
    const ratio = unit(view.r) / unit(now.r)
    const slack = dots * (1 + Math.min(2, pace * 2.5))
    this.last = all
    this.u = paper.u
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.drawImage(this.sky, 0, 0)
    c.setTransform(dots, 0, 0, dots, 0, 0)
    c.lineJoin = 'round'
    c.lineCap = 'round'
    const front = all.findIndex((p) => p.z > 0)
    const veil = followed ? Math.min(1, followed.share * 3) : 0
    paintThings(paper, all.slice(0, front), { sprites: now, dots, ratio, slack, veil })
    rim.rise(paper, scene.dunes)
    paintBall(paper, scene, rim)
    paintDunes(paper, scene)
    paintGreen(paper, scene, levels)
    paintRiver(paper, scene, levels, light)
    if (news && news.head < news.run.length) paintSwell(paper, news.run, news.head)
    paintPlaza(paper, scene)
    if (news) paintRings(paper, scene, news.rings)
    paintShadows(paper, all.slice(front), dots)
    if (veil > 0) paintVeil(paper, rim, veil)
    this.shade.paint(paper, rim)
    paintRim(paper, rim)
    const things = all.slice(front)
    if (followed) {
      // The quest lies on top of everything, as if it had been drawn onto the finished map.
      paintThings(paper, things.filter((p) => !belongs(followed, p.thing.target)), { sprites: now, dots, ratio, slack, veil })
      paintCourse(paper, scene, followed, light)
      paintPlaza(paper, scene)
      paintThings(paper, things.filter((p) => belongs(followed, p.thing.target)), { sprites: now, dots, ratio, slack, veil: 0 })
    } else paintThings(paper, things, { sprites: now, dots, ratio, slack, veil: 0 })
    // Whoever comes closer leaves the clouds below.
    const { rest } = this
    c.setTransform(1, 0, 0, 1, 0, 0)
    if (rest) c.drawImage(this.clouds, 0, this.cloudTop(rest) + Math.round((view.r - rest.r) * 2 * dots))
  }

  /**
   * Makes pictures that are still missing, for so many milliseconds. When the ball has come to rest at
   * another size, new ones are made for it, and as long as they are not complete the old ones stay in use.
   */
  prepare(look: Look, ms: number, resting: boolean): Progress {
    const { r } = look.view
    // Before anything has been made there is nothing worth keeping.
    if (r !== this.now.r && this.now.empty) {
      this.now = this.sprites(r)
      return 'ready'
    }
    if (!resting || r === this.now.r) {
      if (!this.now.make(ms)) return 'done'
      return this.now.behind ? 'some' : 'ready'
    }
    if (this.next?.r !== r) this.next = this.sprites(r)
    placed(this.paper(look), thingsOf(this.scene, look.levels, look.houses, this.next), this.next)
    if (this.next.make(ms)) return 'hidden'
    this.now = this.next
    this.next = null
    return 'ready'
  }
}
