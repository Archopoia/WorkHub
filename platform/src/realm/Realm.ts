import type { PlayerLook } from '@/engine/player/Player'
import { World } from '@/engine/World'
import { Game } from '@/game/Game'
import type { GameSound } from '@/game/sound'
import { DOMAINS } from '@/science/taxonomy'
import type { BakedWorld } from '@/world/bake'
import { armId, ringOf, spot, type Arm } from '@/world/land'
import { legOf, siteOf, wet, type Chart } from './chart'
import type { OnJob } from './company/Witness'
import { grow } from './growth'
import { openCamp, trodden, type Camp } from './houses/Camp'
import { openHub } from './hub/Hub'
import { Nature } from './Nature'
import { Nearby } from './Nearby'
import { River } from './river/River'
import { stopsOf } from './route'
import { crossing, onBridge, POSTS, REACH } from './sites/crossings'
import { Island } from './sites/Island'

export interface RealmOptions {
  canvas: HTMLCanvasElement
  baked: BakedWorld
  chart: Chart
  look: PlayerLook
  sound?: GameSound
  /** Somebody who waits for a House has been beckoned: its job is to be shown. */
  onJob?: OnJob
  /** Somebody bends over the pool in the middle of the square, to see themselves. */
  onPool?(): void
  /** The job somebody came for; whoever offers it stands in front. */
  sought?: string | null
  /** Keeps the last picture readable, for screenshots. */
  keepPicture?: boolean
}

/** From how far away the small things of an island and the camp of a House are set up, metres. */
const SMALL = 330
const HOUSE = 430

/** From the middle of the ring to where the ground of an island begins, metres. */
const WATERSIDE = 5

/** Ground that is entered on foot. */
interface Quiet {
  x: number
  z: number
  /** Inside this distance nobody rides, metres. */
  ring: number
  /** How much further out whoever walks has to go before the skiff unfolds again, metres. */
  bank?: number
}

/** The land of one visitor, with everything that stands, grows and flows on it. */
export class Realm {
  readonly world: World
  readonly game: Game
  readonly river: River
  readonly nature: Nature
  readonly chart: Chart
  /** What stands only while the traveller is near. */
  readonly nearby: Nearby
  /** Islands on which something stands: the hub, places and camps. */
  private readonly islands: ReadonlyArray<Quiet & { taken(dx: number, dz: number): boolean }>
  private readonly quiet = new Set<Quiet>()
  private readonly camps = new Map<string, Camp>()
  private readonly onJob: OnJob
  private readonly onPool: () => void
  private readonly sought: string | null

  constructor({ canvas, baked, chart, look, sound, onJob = () => {}, onPool = () => {}, sought = null, keepPicture = false }: RealmOptions) {
    this.chart = chart
    this.onJob = onJob
    this.onPool = onPool
    this.sought = sought
    this.islands = ['hub', ...chart.places.keys(), ...chart.camps.keys()].map((id) => {
      const { x, z, room } = spot(id)
      const ring = ringOf(spot(id))
      const roads = chart.camps.get(id)
      if (!roads?.[0]) return { x, z, ring, taken: (dx, dz) => Math.hypot(dx, dz) < room }
      // The garden of a House grows round what is built there.
      const { yaw } = siteOf(roads[0].course, id)
      const [c, s] = [Math.cos(yaw), Math.sin(yaw)]
      return { x, z, ring, taken: (dx, dz) => Math.hypot(dx, dz) < room && trodden(dx * c - dz * s, dx * s + dz * c, roads.length) }
    })
    this.world = new World(baked, DOMAINS.map((d) => d.color))
    this.game = new Game({ canvas, world: this.world, look, keepPicture, ...(sound ? { sound } : {}) })
    const { game, world } = this
    this.river = new River(world, game.player, game.sound.waters)
    this.nature = new Nature(world, game.rig.camera, (x, z) => this.taken(x, z))
    game.settle(this.river)
    game.settle(this.nature)
    game.player.water = (x, z) => this.river.depthAt(x, z)
    game.underfoot = (x, z) => (this.river.depthAt(x, z) > 0.05 ? 'water' : null)
    // Whoever passes in the ring of water round an island rides on; its ground is walked on.
    for (const { x, z, ring } of this.islands) this.quiet.add({ x, z, ring: ring - WATERSIDE, bank: WATERSIDE + REACH })
    game.footOnly = (x, z, riding) => {
      for (const q of this.quiet) if (Math.hypot(x - q.x, z - q.z) < q.ring + (riding ? 0 : (q.bank ?? 0))) return true
      return false
    }
    for (const road of chart.roads) if (road.done > 0) this.river.fill(road.water, wet(road))
    grow(world.life, chart)
    world.refreshLife()
    this.nearby = new Nearby(game)
    game.settle(this.nearby)
    this.furnish()
  }

  /** Says what stands where. It is built when somebody comes near. */
  private furnish(): void {
    const { chart, game, nearby } = this
    const used = new Map<string, { arms: Map<string, Arm>; arrival: Arm | null }>()
    for (const road of chart.roads) {
      stopsOf(road).forEach((id, i, stops) => {
        const at = used.get(id) ?? { arms: new Map<string, Arm>(), arrival: null }
        used.set(id, at)
        const arrival = i > 0 ? legOf(road, i - 1).at(-1) : undefined
        const exit = i < stops.length - 1 ? legOf(road, i)[0] : undefined
        for (const arm of [arrival, exit]) if (arm) at.arms.set(armId(arm), arm)
        if (arrival && chart.places.has(id)) at.arrival ??= arrival
      })
    }
    for (const [id, { arms, arrival }] of used) {
      const { x, z } = spot(id)
      const site = chart.places.get(id)?.site ?? { x, z, yaw: 0 }
      // Before a bridge the skiff folds, before the cloth of a place a little earlier.
      for (const arm of arms.values()) this.quiet.add({ ...onBridge(id, crossing(id, arm), arm === arrival ? POSTS + 1 : REACH + 1), ring: arm === arrival ? 6 : 4.5 })
      nearby.add({ x, z, near: SMALL, build: () => new Island(game, id, site, [...arms.values()], arrival).scene })
    }
    nearby.add({ x: 0, z: 0, near: HOUSE, build: () => openHub(game, chart, { onJob: this.onJob, onPool: this.onPool }, this.sought) })
    for (const id of chart.camps.keys()) nearby.add({ ...spot(id), near: HOUSE, build: () => this.camp(id).scene, gone: () => this.camps.delete(id) })
  }

  /** The camp at a spring; it is set up if it does not stand yet. */
  camp(id: string): Camp {
    const there = this.camps.get(id)
    if (there) return there
    const roads = this.chart.camps.get(id)
    const first = roads?.[0]
    if (!first) throw new Error(`no House has its camp at ${id}`)
    const camp = openCamp(this.game, id, roads, siteOf(first.course, id), { full: roads.some((r) => r.done === r.spots.length), onJob: this.onJob })
    this.camps.set(id, camp)
    return camp
  }

  /** Declares a piece of ground that is entered on foot, until the returned function is called. */
  onFoot(ground: Quiet): () => void {
    this.quiet.add(ground)
    return () => this.quiet.delete(ground)
  }

  /** Whether something built stands on a piece of ground, so that nothing may grow there by itself. */
  private taken(x: number, z: number): boolean {
    return this.islands.some((i) => i.taken(x - i.x, z - i.z))
  }

  dispose(): void {
    this.game.dispose()
  }
}
