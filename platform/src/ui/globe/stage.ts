import type { House, Job } from '@/hiring/model'
import type { Atlas } from '@/quests/atlas'
import { spot, SPOTS } from '@/world/land'
import { PER_METRE } from './ball'
import { oval } from './brush'
import { levelsOf, running, runOf, WAKE, waking, type Run } from './flow'
import { AT_REST, CLOSEST, facing, framed, nearestZoom, nextZoom, seenAt, showing, within } from './frame'
import type { Box } from './labels'
import { HUB, landmark } from './map'
import { Motion } from './motion'
import type { Placed, Standing, Target } from './paint/things'
import { Painter, type Look, type Progress } from './painter'
import { buildScene, type Scene } from './scene'
import { around } from './sprites'
import { after, by, from, pulled, type Triple, type Turn } from './turn'
import { settle, type Plot } from './village'

/** A job with the House that offers it, as the board of open jobs has them. */
export interface Offered {
  house: House
  job: Job
}

/** Once something has moved, the light on the water runs on for so many seconds. */
const AFTERGLOW = 2.5

/** Seconds it takes to draw the line of a quest. */
const LINE = 1.4

/** Milliseconds of a frame that may be spent on pictures for later, while the land turns and while it rests. */
const SPARE = { turning: 2, resting: 24 } as const

/** While pictures are being made and nothing moves, what is there already shows after so many milliseconds. */
const PATIENCE = 120

const PLACES = SPOTS.filter((s) => s.kind === 'place')

let land: Scene | null = null

/**
 * The land on a canvas: how it lies, what moves on it, and when it has to be painted.
 *
 * It asks for a frame only while something changes. When the ball has settled, the light on the water
 * comes to rest soon after, and from then on nothing runs until somebody touches it again.
 */
export class Stage {
  private readonly scene: Scene
  private readonly painter: Painter
  private readonly motion = new Motion(AT_REST, 1)
  private w = 0
  private h = 0
  private frame = 0
  private time = 0
  private light = 0
  private glow = 0
  private progress: Progress = 'ready'
  /** When the last picture was painted. */
  private seen = 0
  private asked = false
  private atlas: Atlas = { quests: new Map(), arms: new Map(), spots: new Map() }
  private levels: Float32Array
  private plots = new Map<string, Plot>()
  private houses: readonly Standing[] = []
  private readonly runs = new Map<string, Run>()
  /** The job the land has turned to, and the one whose course is drawn. */
  private faced: string | null = null
  private followed: string | null = null
  /** How much of the line of the followed quest has been drawn. */
  private drawn = 0
  private news: { job: string; run: Run; before: Float32Array; since: number } | null = null
  private opened: string | null = null
  private hand: { at: readonly [number, number]; time: number; speed: Triple } | null = null
  /** Whoever wants less movement gets every change at once, and still water. */
  calm = false

  constructor(
    canvas: HTMLCanvasElement,
    /** Told after every picture, so that names can follow what they belong to. */
    private readonly painted: () => void,
  ) {
    this.scene = land ??= buildScene()
    this.painter = new Painter(canvas, this.scene)
    this.levels = new Float32Array(this.scene.levels)
  }

  resize(w: number, h: number, dots: number): void {
    const first = this.w === 0
    ;[this.w, this.h] = [w, h]
    this.painter.fit(w, h, dots, framed(w, h, 1, AT_REST))
    this.face(this.faced)
    if (first) this.motion.arrive()
    this.ask()
  }

  /** Puts the open jobs on the land. */
  show(atlas: Atlas, jobs: readonly Offered[]): void {
    const late = this.faced !== null && !this.atlas.quests.has(this.faced)
    this.atlas = atlas
    this.runs.clear()
    this.levels = levelsOf(this.scene.strands, atlas.arms, this.scene.levels)
    this.plots = settle(atlas.quests)
    this.houses = jobs.flatMap(({ house: { front, color }, job: { id } }): Standing[] => {
      const plot = this.plots.get(id)
      return plot ? [{ id, at: this.scene.ground.plot(plot.x, plot.z), front, color, size: plot.size, risen: 1 }] : []
    })
    // Somebody asked for a job before the list of jobs was there.
    if (late) this.face(this.faced)
    this.ask()
  }

  private run(job: string): Run | null {
    const quest = this.atlas.quests.get(job)
    if (!quest) return null
    const run = this.runs.get(job) ?? runOf(this.scene.strands, quest.course, this.scene.levels)
    this.runs.set(job, run)
    return run
  }

  /** Turns to a job and draws its course; null lets go of it, and the land stays as it lies. */
  follow(job: string | null): void {
    if (job === this.followed) return
    this.followed = job
    this.drawn = 0
    // Somebody who looks for another job has seen enough of the new one.
    if (job !== null && job !== this.news?.job) this.news = null
    this.face(job)
    this.ask()
  }

  /** Aims at a House and the course of its quest. */
  private face(job: string | null): void {
    this.faced = job
    const [quest, plot] = [this.atlas.quests.get(job ?? ''), this.plots.get(job ?? '')]
    if (!quest || !plot || this.w === 0) return
    // While a quest is followed, the places it does not lead through are pale and lie beneath its House.
    const places = this.followed === job && !this.news ? quest.spots.map(spot) : PLACES
    const { turn, zoom } = facing(this.w, this.h, [plot.x, plot.z], quest.course.points, places)
    this.aim(turn, zoom)
  }

  /** Plays the moment a job is published, once for each, and says whether it does. The course is only drawn as a line if somebody follows the job, too. */
  open(job: string): boolean {
    const run = this.run(job)
    if (!run || job === this.opened) return false
    this.opened = job
    this.drawn = 0
    if (!this.calm) this.news = { job, run, before: levelsOf(this.scene.strands, this.atlas.arms, this.scene.levels, job), since: 0 }
    this.face(job)
    this.ask()
    return true
  }

  /** Turns the land until something can be seen well. */
  turnTo({ kind, id }: Target): void {
    const place = kind === 'job' ? this.plots.get(id) : kind === 'place' ? spot(id) : landmark(id)
    if (place) this.aim(showing([place.x, place.z]), this.motion.zoomAim)
  }

  /**
   * Turns the land about the hub (radians, clockwise) and tips it towards us. Somebody who holds a key
   * down asks for the same again and again: `held` steps are small, and none is taken while the land
   * still has some way to go, so that it turns by about 45 degrees in a second.
   */
  spin(about: number, over: number, held = false): void {
    if (held && this.motion.left > 0.33) return
    if (held) return this.spin(about / 4, over / 4)
    this.aim(within(after(by([over, 0, 0]), after(this.motion.aim, by([0, 0, about])))), this.motion.zoomAim)
  }

  closer(step: 1 | -1): void {
    this.aim(this.motion.aim, nextZoom(this.motion.zoomAim, step))
  }

  /** Back to where one sees all of it. */
  whole(): void {
    this.aim(AT_REST, 1)
  }

  /** How close the land is, or will be in a moment. */
  get zoom(): number {
    return this.motion.zoomAim
  }

  private aim(turn: Turn, zoom: number): void {
    this.motion.aim = turn
    this.motion.zoomAim = zoom
    this.ask()
  }

  /** Two fingers: closer or further away, as it is. */
  pinch(factor: number): void {
    const { motion } = this
    motion.zoom = motion.zoomAim = Math.min(CLOSEST, Math.max(1, motion.zoom * factor))
    this.ask()
  }

  /** The fingers are gone. */
  unpinch(): void {
    this.aim(this.motion.aim, nearestZoom(this.motion.zoom))
  }

  /** A place on the paper, counted in radii from the middle of the ball, y up. */
  private onTheBall(x: number, y: number): readonly [number, number] {
    const view = framed(this.w, this.h, this.motion.zoom, this.motion.turn)
    return [(x - view.x) / view.r, (view.y - y) / view.r]
  }

  grab(x: number, y: number, time: number): void {
    this.motion.hold(this.motion.turn)
    this.hand = { at: this.onTheBall(x, y), time, speed: [0, 0, 0] }
  }

  drag(x: number, y: number, time: number): void {
    const { hand, motion } = this
    if (!hand) return
    const at = this.onTheBall(x, y)
    const before = motion.turn
    motion.hold(within(after(pulled(hand.at, at), before)))
    const seconds = Math.max(1, time - hand.time) / 1000
    // How fast it goes, over the last few hundredths of a second.
    const [vx, vy, vz] = from(before, motion.turn)
    const share = Math.min(1, seconds / 0.05)
    const speed: Triple = [hand.speed[0] + (vx / seconds - hand.speed[0]) * share, hand.speed[1] + (vy / seconds - hand.speed[1]) * share, hand.speed[2] + (vz / seconds - hand.speed[2]) * share]
    this.hand = { at, time, speed }
    this.ask()
  }

  drop(time: number): void {
    const { hand, motion } = this
    if (!hand) return
    this.hand = null
    // Whoever holds still before letting go wants it to stay there.
    motion.release(time - hand.time > 90 ? [0, 0, 0] : hand.speed, within)
    this.ask()
  }

  /** What is at a place on the paper. Small things come before large ones, and `reach` pixels next to a thing still count. */
  hit(x: number, y: number, reach: number): Target | null {
    const order = ['job', 'place', 'landmark'] as const
    let best: Target | null = null
    let least = Number.POSITIVE_INFINITY
    for (const p of this.painter.last) {
      const { target } = p.thing
      if (!target) continue
      const box = this.box(p)
      const [dx, dy] = [Math.max(box.x - x, x - box.x - box.w, 0), Math.max(box.y - y, y - box.y - box.h, 0)]
      const off = Math.hypot(dx, dy)
      if (off > reach) continue
      // Of those that are equally close the last one lies on top.
      const cost = (off === 0 ? 0 : 10 + off) + order.indexOf(target.kind) * 3
      if (cost > least) continue
      least = cost
      best = target
    }
    if (best) return best
    const view = framed(this.w, this.h, this.motion.zoom, this.motion.turn)
    const [hx, hy] = seenAt(view, [HUB.x, HUB.z])
    return Math.hypot(x - hx, y - hy) < HUB.reach * PER_METRE * view.r ? { kind: 'landmark', id: 'hub' } : null
  }

  /** Where something is on the paper, or null while it is on the far side, outside, or not there yet. */
  where({ kind, id }: Target): Box | null {
    if (this.news && !this.reached(kind, id)) return null
    const found = this.painter.last.find(({ thing: { target }, z }) => target?.kind === kind && target.id === id && z > -0.1)
    if (!found) return null
    const box = this.box(found)
    return box.x + box.w < 0 || box.y + box.h < 0 || box.x > this.w || box.y > this.h ? null : box
  }

  /** While a job is being published its names come one by one: the House when it stands, each place when the water has come to it. */
  private reached(kind: Target['kind'], id: string): boolean {
    if (!this.news) return true
    const { job, run, since } = this.news
    const { house, head } = waking(since, run.length)
    if (kind === 'job') return id !== job || house === 1
    const mouths = this.scene.rounds.find((o) => o.spot.id === id)?.mouths ?? []
    return kind === 'landmark' || mouths.some((i) => (run.reach[i] ?? 0) < head)
  }

  /** Spots that names should not cover: along the course the land has turned to, and around the hub where it ends. */
  sights(): Box[] {
    const run = this.faced ? this.run(this.faced) : null
    if (!run) return []
    const view = framed(this.w, this.h, this.motion.zoom, this.motion.turn)
    return [...run.places, ...oval(HUB.x, HUB.z, HUB.reach, HUB.reach, 0, 360, 8)].map((place) => {
      const [x, y] = seenAt(view, place)
      return { x: x - 6, y: y - 6, w: 12, h: 12 }
    })
  }

  private box({ sprite: { box: [l, b, r, t] }, x, y, lean, risen }: Placed): Box {
    const [left, bottom, right, top] = around([l, b, r, t * risen], this.painter.u, lean)
    return { x: x + left, y: y - top, w: right - left, h: top - bottom }
  }

  /** What is to be painted now. */
  private look(): Look {
    const { news, light, levels, houses, motion, followed: job, drawn: share } = this
    const view = framed(this.w, this.h, motion.zoom, motion.turn)
    const pace = this.hand ? Math.hypot(...this.hand.speed) : motion.pace
    const [run, quest] = job ? [this.run(job), this.atlas.quests.get(job)] : []
    if (!news) return { view, pace, levels, houses, light, followed: job && run && quest ? { job, stops: quest.spots, run, share } : null, news: null }
    const { house, head, rings } = waking(news.since, news.run.length)
    return {
      view,
      pace,
      levels: running(news.before, levels, news.run, head),
      houses: houses.map((h) => (h.id === news.job ? { ...h, risen: house } : h)),
      light,
      followed: null,
      news: { run: news.run, head, rings },
    }
  }

  /** Nothing is painted after this. */
  end(): void {
    cancelAnimationFrame(this.frame)
    this.frame = -1
  }

  /** Something has changed that has to be seen. */
  private ask(): void {
    this.asked = true
    this.wait()
  }

  private wait(): void {
    if (this.frame === 0 && this.w > 0) this.frame = requestAnimationFrame(this.tick)
  }

  private readonly tick = (now: number): void => {
    this.frame = 0
    const seconds = this.time === 0 ? 1 / 60 : Math.min(0.05, (now - this.time) / 1000)
    this.time = now
    if (this.calm) this.motion.arrive()
    const moving = this.hand === null && this.motion.step(seconds)
    if (this.news && (this.news.since += seconds) >= WAKE) this.news = null
    if (this.followed && !this.news) this.drawn = this.calm ? 1 : Math.min(1, this.drawn + seconds / LINE)
    const busy = moving || this.news !== null || (this.followed !== null && this.drawn < 1)
    this.glow = this.calm ? 0 : busy || this.hand ? AFTERGLOW : Math.max(0, this.glow - seconds)
    this.light += seconds * Math.min(1, this.glow)
    const look = this.look()
    const still = !busy && this.hand === null
    // To paint everything again takes as long as to make some more pictures, so whoever waits for them sees them in a few steps.
    if (!still || this.glow > 0 || this.progress === 'ready' || this.asked || (this.progress === 'some' && now - this.seen > PATIENCE)) {
      this.painter.paint(look)
      this.painted()
      this.seen = now
      this.asked = false
    }
    this.progress = this.painter.prepare(look, still ? SPARE.resting : SPARE.turning, still)
    if (busy || this.glow > 0 || this.progress !== 'done') this.wait()
    else this.time = 0
  }
}
