import * as THREE from 'three'
import { createRng, hashString, type Rng } from '@/core/rng'
import { place, toWorld, type Placed } from '@/engine/kit/prop'
import type { Player } from '@/engine/player/Player'
import type { World } from '@/engine/World'
import type { Reading, StationId, VisitConditions } from '@/science/evidence'
import type { Deal, Station, Timed } from '@/stations/contract'
import { BLOOM, DAMP, GRASS } from '@/world/LifeField'
import { Actor } from './Actor'
import { hud } from './hud'
import type { Clockwork } from './Clockwork'
import type { ConsoleDesk } from './ConsoleDesk'
import type { Interactions } from './Interactions'
import type { Recorder } from './Journal'
import { SceneLeft, type CastSpec, type ConsoleHandle, type ConsoleOptions, type Stage, type StageBuilder, type StageContext, type StageSound, type Tale } from './stage'
import { Storyteller, type StoryHost } from './Storyteller'

/** Where a place stands. `yaw` turns local +z towards the road the player arrives by. */
export interface Site {
  x: number
  z: number
  yaw: number
}

/** The complete record of one visit to one station: enough to replay and score it again. */
export interface StationRecord {
  station: StationId
  /** Edition of the rules it was played with. */
  edition: number
  deal: Deal
  /** How well the player knew the place beforehand, 0 to 1. */
  familiar: number
  /** Whether it may speak for the player; a visit in free play never does. */
  counts: boolean
  /** In the world, or as a plain page. */
  way: 'world' | 'plain'
  /** ISO time at which it began. */
  at: string
  /** World seconds spent. */
  seconds: number
  finished: boolean
  /** Share of the visit that was played. */
  dose: number
  actions: Timed<unknown>[]
  conditions: VisitConditions
}

export interface StageServices {
  world: World
  player: Player
  clock: Clockwork
  desk: ConsoleDesk
  interactions: Interactions
  recorder: Recorder
  sound: StageSound
  storyHost: StoryHost
  conditions(): VisitConditions
  pigment(x: number, y: number, z: number): void
}

const V = new THREE.Vector3()
let nextTag = 1

/** Builds one station's place in the world and runs its challenge there. */
export class StageRunner<F, S, A> {
  readonly story: Storyteller
  private readonly leave = new AbortController()
  private readonly undo: Array<() => void> = []
  private readonly frames: Array<(dt: number, time: number) => void> = []
  private readonly ticks: Array<(dt: number) => void> = []
  private readonly props: Placed[] = []
  private readonly actors: Actor[] = []
  private readonly stage: Stage
  private readonly form: F
  private current: S
  private readonly record: Timed<A>[] = []
  private startedAt = 0
  private endedAt: number | null = null
  private beganAt = new Date().toISOString()
  private terms = { familiar: 0, counts: false }
  private running = false
  private grips: { right: THREE.Object3D | null; left: THREE.Object3D | null } = { right: null, left: null }
  /** Highest frame cost of building, for the performance report. */
  readonly buildTime: number

  constructor(
    private readonly services: StageServices,
    readonly station: Station<F, S, A>,
    readonly site: Site,
    readonly deal: Deal,
    tale: Tale,
    build: StageBuilder<F, S, A>,
  ) {
    const from = performance.now()
    this.form = station.rules.deal(deal)
    this.current = station.rules.begin(this.form)
    const { world } = services
    const ground = world.heightAt(site.x, site.z)
    this.story = new Storyteller(services.storyHost, this.leave.signal, (x, z, y) => {
      const [wx, wz] = toWorld(site.x, site.z, site.yaw, x, z)
      return new THREE.Vector3(wx, ground + y, wz)
    })
    this.stage = build(this.context(tale, createRng(hashString(`${station.id}:${deal.seed}:looks`))))
    this.buildTime = performance.now() - from
  }

  get holding(): boolean {
    return this.story.holding
  }

  /** What there is to say about the visit so far, also after it was broken off. */
  report(): { record: StationRecord; reading: Reading } {
    const { rules, id, edition } = this.station
    return {
      record: {
        station: id, edition, deal: this.deal, familiar: this.terms.familiar, counts: this.terms.counts, way: 'world', at: this.beganAt,
        seconds: Math.round((this.endedAt ?? this.services.clock.time) * 10 - this.startedAt * 10) / 10,
        finished: rules.over(this.form, this.current),
        dose: rules.progress(this.form, this.current),
        actions: this.record,
        conditions: this.services.conditions(),
      },
      reading: rules.read(this.form, this.record),
    }
  }

  /** Share of the visit that is behind the player. */
  get progress(): number {
    return this.station.rules.progress(this.form, this.current)
  }

  /** Plays the scene. Resolves with the record when the rules say it is over or the scene ends. */
  async run(terms: { familiar: number; counts: boolean }): Promise<{ record: StationRecord; reading: Reading }> {
    const { clock, recorder } = this.services
    this.terms = terms
    this.startedAt = clock.time
    this.beganAt = new Date().toISOString()
    this.running = true
    recorder.event('station', { id: this.station.id, deal: this.deal, ...terms })
    try {
      await this.stage.play()
    } finally {
      this.running = false
      this.endedAt = clock.time
      recorder.event('station-end', { id: this.station.id, finished: this.station.rules.over(this.form, this.current) })
    }
    return this.report()
  }

  awake(): void {
    this.stage.awake()
  }

  tick(dt: number): void {
    for (const a of this.actors) a.tick(dt)
    for (const t of this.ticks) t(dt)
  }

  frame(dt: number, time: number, player: THREE.Vector3, viewer: THREE.Vector3): void {
    for (const a of this.actors) a.frame(dt, player, viewer)
    for (const p of this.props) p.prop.update?.(dt, time)
    for (const f of this.frames) f(dt, time)
    const { reach } = this.services.player.figure
    if (this.grips.right || this.grips.left) {
      reach.right = this.grips.right ? this.grips.right.getWorldPosition(reach.right ?? new THREE.Vector3()) : null
      reach.left = this.grips.left ? this.grips.left.getWorldPosition(reach.left ?? new THREE.Vector3()) : null
    }
  }

  dispose(): void {
    this.leave.abort()
    this.context0.hands(null, null)
    for (const a of this.actors) a.dispose()
    for (const p of this.props) p.remove()
    for (const u of this.undo.splice(0).reverse()) u()
  }

  private context0!: StageContext<F, S, A>

  private context(tale: Tale, rng: Rng): StageContext<F, S, A> {
    const { world, player, desk, interactions, clock, recorder, sound, pigment } = this.services
    const { site } = this
    const { signal } = this.leave
    const world2 = (x: number, z: number): [number, number] => toWorld(site.x, site.z, site.yaw, x, z)
    const at = (x: number, z: number, y = 0): THREE.Vector3 => {
      const [wx, wz] = world2(x, z)
      return new THREE.Vector3(wx, world.heightAt(wx, wz) + y, wz)
    }
    const keep = (undo: () => void): (() => void) => {
      this.undo.push(undo)
      return undo
    }
    const listed = <T>(list: T[], item: T): (() => void) => {
      list.push(item)
      return () => {
        const i = list.indexOf(item)
        if (i >= 0) list.splice(i, 1)
      }
    }
    const context: StageContext<F, S, A> = {
      form: this.form,
      tale,
      rng,
      world,
      player,
      story: this.story,
      signal,
      sound,
      state: () => this.current,
      act: (action) => {
        if (!this.running) return this.current
        const t = Math.round((clock.time - this.startedAt) * 1000) / 1000
        const next = this.station.rules.act(this.form, this.current, action, t)
        if (next !== this.current) this.record.push({ t, a: action })
        this.current = next
        return next
      },
      clock: () => clock.time - this.startedAt,
      at,
      turn: (yaw) => site.yaw + yaw,
      put: (prop, x, z, yaw = 0, lift = 0) => {
        const [wx, wz] = world2(x, z)
        const placed = place(world, prop, wx, wz, site.yaw + yaw, lift)
        this.props.push(placed)
        return {
          ...placed,
          remove: () => {
            const i = this.props.indexOf(placed)
            if (i >= 0) this.props.splice(i, 1)
            placed.remove()
          },
        }
      },
      add: (object, x, z, lift = 0) => {
        object.position.copy(at(x, z, lift))
        object.rotation.y += site.yaw
        world.scene.add(object)
        return keep(() => world.scene.remove(object))
      },
      block: ({ x, z, yaw, ...rest }) => {
        const [wx, wz] = world2(x, z)
        const y = world.heightAt(wx, wz)
        return keep(world.block({ ...rest, x: wx, z: wz, yaw: site.yaw + (yaw ?? 0), bottom: y + rest.bottom, top: y + rest.top }))
      },
      cast: (spec: CastSpec) => {
        const [wx, wz] = world2(spec.x, spec.z)
        const [fx, fz] = spec.face ? world2(spec.face[0], spec.face[1]) : world2(spec.x, spec.z + 5)
        const actor = new Actor(
          world,
          { id: spec.id, name: spec.name, look: spec.look, x: wx, z: wz, yaw: Math.atan2(fx - wx, -(fz - wz)), ...(spec.lift ? { lift: spec.lift } : {}), ...(spec.sitting !== undefined ? { sitting: spec.sitting } : {}) },
          hashString(spec.id),
        )
        this.actors.push(actor)
        return actor
      },
      interact: ({ x, z, y = 1.3, stand, ...thing }) => {
        const point = at(x, z, y)
        const spot = stand ? at(stand[0], stand[1]) : undefined
        return keep(interactions.add({ ...thing, id: `${this.station.id}.${thing.id}`, at: point, ...(spot ? { stand: spot } : {}) }))
      },
      examine: ({ x, z, y, ...thing }) => keep(interactions.addLookable({ ...thing, id: `${this.station.id}.${thing.id}`, at: at(x, z, y) })),
      console: (options: ConsoleOptions): ConsoleHandle => {
        const handle = desk.start(options, signal)
        const apply = (o: ConsoleOptions): void => {
          if (o.shot) this.story.look(o.shot)
          if (o.stand) context.stand(o.stand.x, o.stand.z, o.stand.face)
        }
        apply(options)
        return {
          next: () => handle.next(),
          update: (o) => {
            apply(o)
            handle.update(o)
          },
          close: () => {
            handle.close()
            context.hands(null, null)
            this.story.look(null)
          },
        }
      },
      stand: (x, z, face) => {
        const [wx, wz] = world2(x, z)
        const [fx, fz] = world2(face[0], face[1])
        player.pose(wx, wz, Math.atan2(fx - wx, -(fz - wz)))
      },
      tag: (point, text, tone = 'plain') => {
        const id = `${this.station.id}.tag${nextTag++}`
        hud.setState((h) => ({ tags: [...h.tags, { id, at: point, text, tone }] }))
        const remove = keep(() => hud.setState((h) => ({ tags: h.tags.filter((t) => t.id !== id) })))
        return {
          set: (next, look) => hud.setState((h) => ({ tags: h.tags.map((t) => (t.id === id ? { ...t, text: next, tone: look ?? t.tone } : t)) })),
          remove,
        }
      },
      hands: (right, left = null) => {
        this.grips = { right, left }
        if (!right) player.figure.reach.right = null
        if (!left) player.figure.reach.left = null
      },
      onFrame: (fn) => listed(this.frames, fn),
      onTick: (fn) => listed(this.ticks, fn),
      bloom: (x, z, radius, amount) => {
        const [wx, wz] = world2(x, z)
        world.life.bloomAt(wx, wz, radius, radius * 0.9, { [GRASS]: amount, [DAMP]: amount * 0.85, [BLOOM]: amount * 0.7 })
      },
      pigment: (x, z, y = 0.6) => {
        V.copy(at(x, z, y))
        pigment(V.x, V.y, V.z)
      },
    }
    signal.addEventListener('abort', () => recorder.event('stage-down', { id: this.station.id }), { once: true })
    this.context0 = context
    return context
  }
}

export function isSceneLeft(e: unknown): boolean {
  return e instanceof SceneLeft
}
