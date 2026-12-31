import * as THREE from 'three'
import { createRng, hashString, type Rng } from '@/core/rng'
import type { Outlook } from '@/engine/CameraRig'
import { place, toWorld, type Placed } from '@/engine/kit/prop'
import type { Place } from '@/engine/audio'
import type { Player } from '@/engine/player/Player'
import type { Stance } from '@/engine/player/stance'
import type { Updrafts } from '@/engine/player/updrafts'
import type { World } from '@/engine/World'
import type { Reading, StationId, VisitConditions } from '@/science/evidence'
import { graspOf, withGrasp } from '@/stations/common'
import type { Deal, Station, Timed } from '@/stations/contract'
import { airAt, facing, type Atmosphere } from '@/world/atmosphere'
import { BLOOM, DAMP, GRASS } from '@/world/LifeField'
import { Actor } from './Actor'
import type { Clockwork } from './Clockwork'
import { askable, receiver, type Company } from './Company'
import type { Contact } from './Contact'
import type { Hands } from './hands/Hands'
import { Haul } from './hands/Haul'
import { Item, Socket } from './hands/Item'
import type { Destination, Reachable } from './hands/reach'
import { Coil, coiled, Post, STAKE_TOP, stake } from './hands/Rope'
import { Strap } from './hands/Strap'
import type { Herd } from './herd/Herd'
import { hud, type GoalView, type SignView } from './hud'
import type { Text } from '@/i18n/text'
import type { Recorder } from './Journal'
import type { Looks } from './Looks'
import { Passage } from './Passage'
import type { Pastime, Plume } from './Plume'
import { Seat } from './Seat'
import type { StageSound } from './sound'
import type { SceneContext, Stage, StageBuilder, StageContext, Tale, Vista, Where } from './stage'
import { Storyteller, type StoryHost } from './Storyteller'
import { Track } from './Track'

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

/** Parts of the running game that scenes work with. */
export interface StageServices {
  world: World
  player: Player
  clock: Clockwork
  hands: Hands
  herd: Herd
  company: Company
  plume: Plume
  looks: Looks
  contact: Contact
  recorder: Recorder
  sound: StageSound
  storyHost: StoryHost
  updrafts: Updrafts
  /** The light: where it is going, and how to change it. And how much dust is in the air, 0 to 1. */
  air: { goal(): Atmosphere; set(air: Atmosphere, seconds: number): void; dust(amount: number): void }
  conditions(): Omit<VisitConditions, 'away'>
  pigment(x: number, y: number, z: number): void
}

const V = new THREE.Vector3()

/** Seconds in which the light of before comes back after a scene that had its own. */
const DAYLIGHT = 8

/** Adds to a list until the returned function is called. */
function listed<T>(list: T[], item: T): () => void {
  list.push(item)
  return () => {
    const i = list.indexOf(item)
    if (i >= 0) list.splice(i, 1)
  }
}

/** A piece of the world somebody has set up: things, people and what can be done with them. It ends when it is disposed of. */
export class Scene {
  readonly story: Storyteller
  protected readonly leave = new AbortController()
  private readonly undo: Array<() => void> = []
  private readonly frames: Array<(dt: number, time: number) => void> = []
  private readonly ticks: Array<(dt: number) => void> = []
  private readonly props: Placed[] = []
  /** Scenery that stays as it is until the scene ends. */
  private readonly still: Placed[] = []
  private readonly actors: Actor[] = []
  private readonly grips: Haul[] = []
  private readonly items: Item[] = []
  private readonly coils: Coil[] = []
  private readonly vistas: Array<{ spec: Vista; floor: number; view: Outlook }> = []
  /** What matters next, for somebody who seems lost. */
  next: (() => THREE.Vector3) | null = null
  /** The same with what is to be done, as it is shown to everybody. */
  goal: GoalView | null = null
  /** What a goal says as long as nothing more precise has been said. */
  protected get task(): Text | null {
    return null
  }

  /** The light as it was before this scene changed it. */
  private daylight: Atmosphere | null = null
  /** This scene has put dust into the air. */
  private dusty = false

  constructor(
    protected readonly services: StageServices,
    /** Name of the scene in the journal. */
    readonly id: string,
    readonly site: Site,
    build?: (ctx: SceneContext) => void,
  ) {
    this.story = new Storyteller(services.storyHost, this.leave.signal, (x, z, y) => this.at(x, z, y))
    if (!build) return
    build(this.toolbox(createRng(hashString(`${id}:looks`))))
    this.stand()
  }

  /** Everything is built: scenery that never moves is joined, so that all of it costs hardly more to draw than one piece. */
  protected stand(): void {
    this.keep(this.services.world.weld(this.still.map((p) => p.object)))
  }

  tick(dt: number): void {
    for (const g of this.grips) g.tick(dt)
    for (const a of this.actors) a.tick(dt)
    for (const c of this.coils) c.tick(dt)
    for (const t of this.ticks) t(dt)
  }

  frame(dt: number, time: number, player: THREE.Vector3, viewer: THREE.Vector3): void {
    for (const a of this.actors) a.frame(dt, player, viewer)
    for (const i of this.items) i.frame()
    for (const c of this.coils) c.frame(dt)
    for (const p of this.props) p.prop.update?.(dt, time)
    for (const f of this.frames) f(dt, time)
  }

  /** Things that were set and have been moved or hidden all the same. Nobody would see it, so there must be none; whoever plays a place as a test asks for this at the end. */
  strays(): string[] {
    const found: string[] = []
    const now = new THREE.Matrix4()
    for (const { object } of this.still) {
      object.traverse((o) => {
        if (!o.visible || (o.matrixAutoUpdate && !now.compose(o.position, o.quaternion, o.scale).equals(o.matrix))) found.push(o.name || object.name || o.type)
      })
    }
    return found
  }

  /** Light and air go back to what they were before this scene changed them. */
  protected relight(): void {
    const { air } = this.services
    if (this.daylight) air.set(this.daylight, DAYLIGHT)
    this.daylight = null
    if (this.dusty) air.dust(0)
    this.dusty = false
  }

  dispose(): void {
    this.leave.abort()
    this.relight()
    for (const i of this.items) i.dispose()
    for (const c of this.coils) c.dispose()
    for (const a of this.actors) a.dispose()
    for (const p of this.props) p.remove()
    for (const p of this.still) p.remove()
    for (const u of this.undo.splice(0).reverse()) u()
  }

  /** How the camera should show the place from where the player stands; null leaves it close behind them. */
  outlook(): Outlook | null {
    if (this.vistas.length === 0) return null
    const [x, z] = this.me()
    const { y } = this.services.player.mover.position
    for (const { spec, floor, view } of this.vistas) {
      if (Math.abs(x - spec.x) >= spec.half[0] || Math.abs(z - spec.z) >= spec.half[1] || Math.abs(y - floor) >= 1.4 || !(spec.enabled?.() ?? true)) continue
      if (typeof spec.to === 'function') view.to.copy(spec.to())
      return view
    }
    return null
  }

  /** World x, z of a local point. */
  world2(x: number, z: number): [number, number] {
    const { site } = this
    return toWorld(site.x, site.z, site.yaw, x, z)
  }

  protected at(x: number, z: number, y = 0): THREE.Vector3 {
    const [wx, wz] = this.world2(x, z)
    return new THREE.Vector3(wx, this.services.world.heightAt(wx, wz) + y, wz)
  }

  /** Local position of the player. */
  private me(): [number, number] {
    const { site } = this
    const p = this.services.player.mover.position
    const c = Math.cos(site.yaw)
    const s = Math.sin(site.yaw)
    const dx = p.x - site.x
    const dz = p.z - site.z
    return [dx * c - dz * s, dx * s + dz * c]
  }

  /** Heading of a body at a local point that faces another. */
  private heading(x: number, z: number, face: readonly [number, number]): number {
    const [ax, az] = this.world2(x, z)
    const [bx, bz] = this.world2(face[0], face[1])
    return Math.atan2(bx - ax, -(bz - az))
  }

  protected point(w: Where): () => THREE.Vector3 {
    if (w.at) return w.at
    const p = this.at(w.x, w.z, w.y ?? 0)
    return () => p
  }

  private keep(undo: () => void): () => void {
    this.undo.push(undo)
    return undo
  }

  /** A place for the ears; whatever moves is asked again and again. */
  private heard(where: Where): Place {
    const at = this.point(where)
    if (!where.at) return at()
    return {
      get x() {
        return at().x
      },
      get y() {
        return at().y
      },
      get z() {
        return at().z
      },
    }
  }

  /** The things a scene is made with; `rng` is for looks. */
  protected toolbox(rng: Rng): SceneContext {
    const { world, player, hands, herd, company, looks, contact, clock, recorder, sound, pigment, updrafts, air } = this.services
    const { site } = this
    const { signal } = this.leave
    const keep = (undo: () => void): (() => void) => this.keep(undo)
    const offer = (thing: Reachable): (() => void) => keep(hands.offer(thing))
    const open = (where: Destination): (() => void) => keep(hands.open(where))
    const floor = (x: number, z: number, feet: number): number => player.mover.floorAt(x, z, feet)
    const stanceOf = (s: Stance): Stance => {
      const [x, z] = this.world2(s.x, s.z)
      return { x, z, yaw: s.yaw - site.yaw }
    }
    const add = (object: THREE.Object3D, x: number, z: number, lift = 0): (() => void) => {
      object.position.copy(this.at(x, z, lift))
      object.rotation.y += site.yaw
      world.scene.add(object)
      return keep(() => world.scene.remove(object))
    }
    const until = (test: () => boolean): Promise<void> => clock.until(test, signal)
    signal.addEventListener('abort', () => recorder.event('stage-down', { id: this.id }), { once: true })
    return {
      rng,
      world,
      player,
      herd,
      story: this.story,
      signal,
      mood: (act) => sound.mood(act),
      contact: (at, options) => contact.contact(at, options),
      hear: (name, at, strength) => contact.hear(name, at, strength),
      at: (x, z, y) => this.at(x, z, y),
      turn: (yaw) => site.yaw + yaw,
      put: (prop, x, z, yaw = 0, lift = 0) => {
        const [wx, wz] = this.world2(x, z)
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
      set: (prop, x, z, yaw = 0, lift = 0) => {
        if (prop.update) throw new Error(`${this.id} sets something that moves by itself; it has to be put`)
        const [wx, wz] = this.world2(x, z)
        this.still.push(place(world, prop, wx, wz, site.yaw + yaw, lift))
      },
      add,
      block: ({ x, z, yaw, ...rest }) => {
        const [wx, wz] = this.world2(x, z)
        const y = world.heightAt(wx, wz)
        return keep(world.block({ ...rest, x: wx, z: wz, yaw: site.yaw + (yaw ?? 0), bottom: y + rest.bottom, top: y + rest.top }))
      },
      cast: ({ face, x, z, ...spec }) => {
        const [wx, wz] = this.world2(x, z)
        const actor = new Actor(world, { ...spec, x: wx, z: wz, yaw: this.heading(x, z, face ?? [x, z + 5]) }, hashString(spec.id), until)
        this.actors.push(actor)
        return actor
      },
      onFrame: (fn) => listed(this.frames, fn),
      onTick: (fn) => listed(this.ticks, fn),
      grip: ({ stance, way, ...spec }) => {
        const c = Math.cos(site.yaw)
        const s = Math.sin(site.yaw)
        const haul = new Haul(
          {
            ...spec,
            stance: (v) => stanceOf(stance(v)),
            ...(way
              ? {
                  way: (v: number): readonly [number, number] => {
                    const [x, z] = way(v)
                    return [x * c + z * s, z * c - x * s]
                  },
                }
              : {}),
          },
          contact,
        )
        this.grips.push(haul)
        offer(haul)
        return haul
      },
      item: ({ x, z, y = 0, yaw = 0, socket, ...spec }) => {
        const item = new Item(spec, { floorAt: floor, block: (solid) => world.block(solid) }, contact)
        world.scene.add(item.object)
        item.stand(socket ? socket.at(new THREE.Vector3()) : this.at(x, z, y), socket?.spec.yaw ?? site.yaw + yaw, socket ?? null)
        this.items.push(item)
        offer(item)
        return item
      },
      socket: ({ x, z, y, at, yaw, ...spec }) => {
        const where = at ?? this.at(x as number, z as number, y ?? 0)
        const socket = new Socket({ ...spec, at: where, yaw: site.yaw + (yaw ?? 0) })
        open(socket)
        return socket
      },
      coil: ({ x, z, y, ...spec }) => {
        const turns = y === undefined ? coiled(spec.color, spec.count * 2 + 1) : null
        if (turns) {
          add(stake(), x, z)
          add(turns.object, x, z)
        }
        const coil = new Coil(
          {
            ...spec,
            at: this.at(x, z, y ?? STAKE_TOP),
            changed: (posts, by) => spec.changed?.(posts, by),
          },
          world.scene,
          floor,
          contact,
          (end) => hands.offer(end),
        )
        // What is left around the stake shows how many ropes there still are.
        if (turns) listed(this.frames, () => turns.show((spec.count - coil.ropes.length) * 2 + 1))
        this.coils.push(coil)
        offer(coil)
        return coil
      },
      post: ({ x, z, y, ...spec }) => {
        if (y === undefined) {
          add(stake(), x, z)
          keep(world.block({ ...this.flat(x, z), radius: 0.12, bottom: -9999, top: this.at(x, z).y + 1 }))
        }
        const post = new Post({ ...spec, at: this.at(x, z, y ?? STAKE_TOP) })
        open(post)
        return post
      },
      fold: ({ x, z, y, at, ...spec }) => {
        const where = at ?? this.point({ x: x as number, z: z as number, y: y ?? 0 })
        const { fold, remove } = herd.add({ ...spec, at: where })
        keep(remove)
        return fold
      },
      companion: (who, spec = {}) => offer(company.companion(who, spec)),
      watch: ({ x, z, y = 0, spots, ...spec }) => {
        const { watch, remove } = company.add({ ...spec, at: this.at(x, z, y), spots: spots.map((s) => ({ ...this.flat(s.x, s.z), yaw: this.heading(s.x, s.z, s.face) })) })
        keep(remove)
        return watch
      },
      send: (who, where) => company.station(who, where),
      ask: (who, spec) => offer(askable(who, spec, contact)),
      receiver: (who, accepts, given) => open(receiver(who, accepts, given)),
      examine: ({ x, z, y, at, ...thing }) => keep(looks.add({ ...thing, id: `${this.id}.${thing.id}`, at: at ?? this.point({ x: x as number, z: z as number, y: y ?? 0 }) })),
      seat: ({ on, ...spec }) => {
        let carrier = on
        if (!carrier) {
          const { x, z, y = 0, yaw = 0 } = spec as { x: number; z: number; y?: number; yaw?: number }
          carrier = new THREE.Object3D()
          carrier.position.copy(this.at(x, z, y))
          carrier.rotation.y = site.yaw - yaw
        }
        const seat = new Seat({ ...spec, on: carrier }, player)
        listed(this.ticks, (dt) => seat.tick(dt))
        offer(seat)
        keep(() => seat.leave())
        return seat
      },
      strap: ({ stance, ...spec }) => {
        const strap = new Strap({ ...spec, stance: () => stanceOf(stance()) }, contact)
        offer(strap)
        keep(() => strap.drop())
        return strap
      },
      updraft: ({ x, z, top, ...column }) => {
        const [wx, wz] = this.world2(x, z)
        const foot = world.heightAt(wx, wz)
        return keep(updrafts.add({ ...column, x: wx, z: wz, foot: foot - 1, top: foot + top }))
      },
      track: () => {
        const track = new Track(player)
        listed(this.ticks, (dt) => track.tick(dt))
        return track
      },
      ferry: (object, way, seconds, how) => {
        const passage = new Passage(object, way.map(([x, y, z]) => this.at(x, z, y)), seconds, how)
        const undo = listed(this.ticks, (dt) => passage.tick(dt))
        const there = until(() => passage.done)
        // Whoever does not wait for it need not hear that the scene was left either.
        there.then(undo, undo)
        return there
      },
      lead: (where, says) => {
        this.next = where ? this.point(where) : null
        const now = says ?? this.task ?? (where ? this.goal?.says : null)
        this.goal = now ? { says: now, at: this.next } : null
      },
      sign: (who, name, says) => {
        const sign: SignView = { id: who.id, at: who.crown, name, says }
        hud.setState((s) => ({ signs: [...s.signs, sign] }))
        return keep(() => hud.setState((s) => ({ signs: s.signs.filter((one) => one !== sign) })))
      },
      vista: (spec) => {
        const { to, back = 9, rise = 2.4, pitch = -0.38 } = spec
        const view: Outlook = { to: typeof to === 'function' ? to().clone() : this.at(to[0], to[1]), back, rise, pitch }
        return keep(listed(this.vistas, { spec, floor: this.at(spec.x, spec.z, spec.y ?? 0).y, view }))
      },
      me: () => this.me(),
      near: (x, z, radius) => {
        const [wx, wz] = this.world2(x, z)
        const p = player.mover.position
        return Math.hypot(p.x - wx, p.z - wz) < radius
      },
      bloom: (x, z, radius, amount) => {
        const [wx, wz] = this.world2(x, z)
        world.life.bloomAt(wx, wz, radius, radius * 0.9, { [GRASS]: amount, [DAMP]: amount * 0.85, [BLOOM]: amount * 0.7 })
      },
      pigment: (x, z, y = 0.6) => {
        V.copy(this.at(x, z, y))
        pigment(V.x, V.y, V.z)
      },
      sounds: {
        water: (spec) => {
          const { at, kind } = spec
          const way = Array.isArray(at) ? (at as readonly Where[]).map((w) => this.heard(w)) : this.heard(at as Where)
          return keep(
            sound.waters.add({
              kind,
              at: way,
              // Asked again and again, because a place lets its water swell and run dry.
              get size() {
                return spec.size
              },
              ...(spec.wet ? { wet: (along: number) => spec.wet?.(along) ?? 1 } : {}),
            }),
          )
        },
        fire: (where) => keep(sound.fires.add(this.heard(where))),
        room: (x, z, radius, depth) => keep(sound.rooms.add({ ...this.flat(x, z), radius, depth })),
      },
      hour: (time, seconds = 4) => {
        this.daylight ??= air.goal()
        air.set(facing(airAt(time), site.yaw), seconds)
      },
      dust: (amount) => {
        this.dusty = true
        air.dust(amount)
      },
    }
  }

  private flat(x: number, z: number): { x: number; z: number } {
    const [wx, wz] = this.world2(x, z)
    return { x: wx, z: wz }
  }
}

/** Builds one station's place in the world and runs its challenge there. */
export class StageRunner<F, S, A> extends Scene {
  private readonly perches: Array<() => THREE.Vector3> = []
  private perched: (() => THREE.Vector3) | null = null
  private scribbling: Pastime | null = null
  private readonly stage: Stage
  readonly form: F
  private current: S
  private readonly record: Timed<A>[] = []
  private startedAt = 0
  private endedAt: number | null = null
  private beganAt = new Date().toISOString()
  private beganWall = performance.now()
  private endedWall: number | null = null
  private terms = { familiar: 0, counts: false }
  private proven: boolean | null = null
  private counting = true
  private running = false
  /** Milliseconds it took to build, for the performance report. */
  readonly buildTime: number

  constructor(
    services: StageServices,
    readonly station: Station<F, S, A>,
    site: Site,
    readonly deal: Deal,
    tale: Tale,
    /** The person has proven on an earlier visit that they know this set of rules. */
    readonly known: boolean,
    build: StageBuilder<F, S, A>,
    /** They have agreed that research keeps what they do, also in free play. */
    private readonly research = false,
  ) {
    super(services, station.id, site)
    const from = performance.now()
    this.form = station.rules.deal(deal)
    this.current = station.rules.begin(this.form)
    this.stage = build(this.context(tale, createRng(hashString(`${station.id}:${deal.seed}:looks`))))
    this.stand()
    this.buildTime = performance.now() - from
  }

  /** What there is to say about the visit so far, also after it was broken off. */
  report(): { record: StationRecord; reading: Reading } {
    const { rules, id, edition } = this.station
    const seconds = (this.endedAt ?? this.services.clock.time) - this.startedAt
    const grasp = graspOf(this.known, this.proven)
    const away = Math.max(0, ((this.endedWall ?? performance.now()) - this.beganWall) / 1000 - seconds)
    return {
      record: {
        station: id, edition, deal: this.deal, familiar: this.terms.familiar, counts: this.terms.counts && grasp !== 'missed', way: 'world', at: this.beganAt,
        seconds: Math.round(seconds * 10) / 10,
        finished: rules.over(this.form, this.current),
        dose: rules.progress(this.form, this.current),
        actions: this.record,
        conditions: { ...this.services.conditions(), away: Math.round(away), ...(grasp ? { grasp } : {}) },
      },
      reading: withGrasp(rules.read(this.form, this.record), grasp),
    }
  }

  protected override get task(): Text {
    return this.station.pitch
  }

  /** Share of the visit that is behind the player. */
  get progress(): number {
    return this.station.rules.progress(this.form, this.current)
  }

  /** Plays the scene. Resolves with the record when the rules say it is over or the scene ends. */
  async run(terms: { familiar: number; counts: boolean }): Promise<{ record: StationRecord; reading: Reading }> {
    const { clock, recorder, plume, sound } = this.services
    if (this.perches.length === 0) throw new Error(`${this.station.id} takes notes without a perch for the scribe`)
    this.terms = terms
    this.startedAt = clock.time
    this.beganAt = new Date().toISOString()
    this.beganWall = performance.now()
    this.running = true
    this.goal = { says: this.task, at: null }
    plume.tear()
    recorder.event('station', { id: this.station.id, deal: this.deal, ...terms })
    try {
      await this.stage.play()
    } finally {
      this.running = false
      this.perched = null
      this.next = this.goal = null
      plume.come()
      sound.mood('calm')
      this.relight()
      this.endedAt = clock.time
      this.endedWall = performance.now()
      recorder.event('station-end', { id: this.station.id, finished: this.station.rules.over(this.form, this.current) })
    }
    return this.report()
  }

  awake(): void {
    this.stage.awake()
  }

  override tick(dt: number): void {
    super.tick(dt)
    if (this.running) this.scribe()
  }

  /** What is done now is being kept: practice is over, the place is not, and it is no free play, unless they have given that to research. */
  get noting(): boolean {
    return this.running && this.counting && (!this.deal.free || this.research) && (this.known || this.proven !== null) && !this.station.rules.over(this.form, this.current)
  }

  /** The scribe sits on the perch nearest to the player. It sleeps through everything that is only practice; while notes are taken its paper is out. */
  private scribe(): void {
    const { player, plume } = this.services
    const p = player.mover.position
    let best = this.perched
    let least = best ? best().distanceTo(p) - 4 : Number.POSITIVE_INFINITY
    for (const perch of this.perches) {
      const d = perch().distanceTo(p)
      if (d < least) {
        least = d
        best = perch
      }
    }
    const doing = this.noting ? 'write' : 'sleep'
    if (!best || (best === this.perched && doing === this.scribbling)) return
    this.perched = best
    this.scribbling = doing
    plume.perch(best, doing)
  }

  private context(tale: Tale, rng: Rng): StageContext<F, S, A> {
    const { clock } = this.services
    return {
      ...this.toolbox(rng),
      form: this.form,
      tale,
      known: this.known,
      proven: (ok) => {
        this.proven ??= ok
      },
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
      counting: (on) => {
        this.counting = on
      },
      perch: (where) => listed(this.perches, this.point(where)),
    }
  }
}
