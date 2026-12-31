import * as THREE from 'three'
import { CameraRig } from '@/engine/CameraRig'
import { Input, type InputFrame, type Verb } from '@/engine/input/Input'
import { Loop } from '@/engine/Loop'
import { Guide, type Waypoint } from '@/engine/player/Guide'
import { covers, floorUnder, MOVEMENT, topAt } from '@/engine/player/Mover'
import { skirt } from '@/engine/player/skirt'
import { Player, type PlayerLook } from '@/engine/player/Player'
import { inkGlobals, sunDirection } from '@/engine/render/InkMaterial'
import { InkPipeline } from '@/engine/render/InkPipeline'
import type { World } from '@/engine/World'
import { lang } from '@/i18n/text'
import type { VisitConditions } from '@/science/evidence'
import type { Deal, Station } from '@/stations/contract'
import { atmosphereOf, mixAtmospheres, type Atmosphere, type Hour } from '@/world/atmosphere'
import { GRASS } from '@/world/LifeField'
import { AnchorLayer } from './AnchorLayer'
import { Clockwork, pending } from './Clockwork'
import { Company } from './Company'
import { Contact } from './Contact'
import { Hands } from './hands/Hands'
import { Herd } from './herd/Herd'
import { hud, resetHud, setHud, type HintView } from './hud'
import { Recorder } from './Journal'
import { Looks } from './Looks'
import { Plume } from './Plume'
import { isCalm, settings } from './settings'
import { silence, type GameSound, type Surface } from './sound'
import type { Tale } from './stage'
import { StageRunner, type Site, type StageServices } from './StageRunner'
import type { StoryHost } from './Storyteller'

export interface GameOptions {
  canvas: HTMLCanvasElement
  world: World
  look: PlayerLook
  /** Keeps the last picture readable, for screenshots. */
  keepPicture?: boolean
  sound?: GameSound
  hour?: Hour
}

/** Something that lives in the world as long as the game runs. */
export interface Resident {
  tick?(dt: number): void
  frame?(dt: number, time: number, player: THREE.Vector3, viewer: THREE.Vector3): void
  dispose?(): void
}

type AnyStage = StageRunner<never, never, never>

const RAY = new THREE.Vector3()
const SCALES = [1, 0.85, 0.7, 0.55]
/** A key held longer than this is a whistle for the whole herd, shorter sends one animal, seconds. */
const WHISTLE = 0.45
/** Without a sign of progress for this long, the scribe shows what comes next, seconds. */
const LOST = 24

/**
 * The running game: one body, one herd, one camera.
 * It knows nothing of quests or skills; it carries out what scenes ask and reports what happened.
 */
export class Game {
  readonly world: World
  readonly player: Player
  readonly rig: CameraRig
  readonly input: Input
  readonly loop = new Loop()
  readonly clock = new Clockwork()
  readonly recorder = new Recorder()
  readonly anchors = new AnchorLayer()
  readonly pipeline: InkPipeline
  readonly contact: Contact
  readonly hands: Hands
  readonly herd: Herd
  readonly company: Company
  readonly plume: Plume
  readonly looks: Looks
  sound: GameSound
  /** The pause page is asked for; the shell shows it. */
  onPause: () => void = () => {}
  /** Road to the current goal, for walking it without steering. */
  road: () => readonly Waypoint[] | null = () => null
  /** What comes next on the journey, for somebody who seems lost between places. */
  next: (() => THREE.Vector3) | null = null
  /** Stops the world: a page covers it. */
  paused = false
  /** Extra darkness or dust asked for by a scene. */
  storm = 0
  private readonly residents = new Set<Resident>()
  private readonly stages = new Set<AnyStage>()
  private frameInput: InputFrame = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, zoom: 0 }
  private jumpQueued = false
  private handsDown = false
  private calling: number | null = null
  private knowsHerd = false
  private guide: { path: Guide; ride: boolean; done: () => void } | null = null
  private air: Atmosphere
  private airFrom: Atmosphere
  private airTo: Atmosphere
  private airTime = 1
  private airLength = 1
  private readonly subject: { position: THREE.Vector3; yaw: number; speed: number; skiffing: boolean }
  private cssWidth = 1
  private cssHeight = 1
  private quality = 0
  private slowFor = 0
  private fastFor = 0
  private stepLeft = 0
  private lensOn = false
  private drawing = true
  /** World time of the last sign that the player knows what to do. */
  private busyAt = 0
  private atFold = 0
  private readonly heading = new THREE.Vector3()
  private readonly herdHint = new THREE.Vector3()

  constructor(options: GameOptions) {
    const { canvas, world } = options
    this.world = world
    this.pipeline = new InkPipeline(canvas, { preserveDrawingBuffer: options.keepPicture ?? false })
    this.player = new Player(world, options.look)
    this.input = new Input(canvas)
    this.rig = new CameraRig(world, world.solids)
    this.sound = options.sound ?? silence
    this.air = this.airFrom = this.airTo = atmosphereOf(options.hour ?? 'noon', null)
    this.applyAir()
    this.subject = { position: this.player.shown, yaw: 0, speed: 0, skiffing: false }
    this.contact = new Contact(world, this.rig, () => this.sound, this.player.shown)
    this.hands = new Hands(this.player, (kind, data) => this.did(kind, data))
    this.herd = new Herd(world, this.player, this.contact)
    this.company = new Company(this.player, this.contact)
    this.plume = new Plume(world, this.contact)
    this.looks = new Looks((id, seconds, distance) => this.did('look', { id, seconds: Math.round(seconds * 100) / 100, distance: Math.round(distance * 10) / 10 }))
    this.input.onVerb((v) => this.verb(v))
    this.input.onClick((x, y) => this.click(x, y))
    this.loop.onTick((dt) => this.tick(dt))
    this.loop.onFrame((dt, alpha) => this.frame(dt, alpha))
  }

  // Residents and stages ----------------------------------------------------------------

  settle(resident: Resident): () => void {
    this.residents.add(resident)
    return () => {
      this.residents.delete(resident)
      resident.dispose?.()
    }
  }

  /**
   * Builds a station's place. It appears at once; its challenge starts with `run`.
   * `known`: the person has proven on an earlier visit that they know this set of rules.
   */
  async raise<F, S, A>(station: Station<F, S, A>, site: Site, deal: Deal, tale: Tale, { known = false, pigment = () => {} }: { known?: boolean; pigment?: (x: number, y: number, z: number) => void } = {}): Promise<StageRunner<F, S, A>> {
    const build = await station.stage()
    const { world, player, clock, hands, herd, company, plume, looks, contact, recorder } = this
    const services: StageServices = {
      world, player, clock, hands, herd, company, plume, looks, contact, recorder,
      sound: { play: (n, o) => this.sound.play(n, o), mood: (m) => this.sound.mood(m) },
      storyHost: this.storyHost(),
      conditions: () => this.conditions(),
      pigment,
    }
    const runner = new StageRunner(services, station, site, deal, tale, known, build)
    this.stages.add(runner as unknown as AnyStage)
    return runner
  }

  /** Takes a place down; its scene, if one is running, is left. */
  lower(runner: { dispose(): void }): void {
    this.stages.delete(runner as AnyStage)
    runner.dispose()
  }

  storyHost(): StoryHost {
    return {
      clock: this.clock,
      rig: this.rig,
      face: () => this.heading.copy(this.player.shown).setY(this.player.shown.y + 1.6),
      murmur: (id, n, tone, at) => this.sound.murmur(id, n, tone, at),
    }
  }

  conditions(): Omit<VisitConditions, 'away'> {
    return { frameTime: Math.round(this.loop.frameTime * 1e4) / 1e4, device: this.input.device, lang: lang() }
  }

  // Air -----------------------------------------------------------------------------------

  setAir(air: Atmosphere, seconds = 3): void {
    this.airFrom = this.air
    this.airTo = air
    this.airTime = 0
    this.airLength = Math.max(seconds, 0.001)
    if (seconds <= 0) {
      this.air = air
      this.airTime = 1
      this.applyAir()
    }
  }

  private applyAir(): void {
    const { palette, sun, night, haze } = this.air
    this.pipeline.setPalette(palette)
    this.world.setPalette(palette)
    this.pipeline.setUniform('uNight', night)
    this.pipeline.setUniform('uHaze', haze)
    sunDirection.set(sun[0], sun[1], sun[2]).normalize()
    this.world.sun.position.copy(sunDirection)
  }

  // Walking -------------------------------------------------------------------------------

  /** Walks the character somewhere with the same legs as everybody. Touching the controls takes over. */
  walkTo(x: number, z: number, signal?: AbortSignal, arrive = 0.6): Promise<void> {
    return this.follow([{ x, z }], signal, arrive, false)
  }

  follow(points: readonly Waypoint[], signal?: AbortSignal, arrive = 0.6, ride = true): Promise<void> {
    this.guide?.done()
    return pending<void>(signal, (resolve) => {
      const guide = { path: new Guide(points, arrive), ride, done: () => resolve() }
      this.guide = guide
      return () => {
        if (this.guide === guide) this.guide = null
      }
    })
  }

  followRoad(): void {
    if (this.guide) {
      this.guide.done()
      return
    }
    const road = this.road()
    if (road && road.length > 0) void this.follow(road, undefined, 6).catch(() => {})
  }

  // Input ---------------------------------------------------------------------------------

  private verb(v: Verb): void {
    this.sound.unlock()
    if (v === 'back') {
      this.onPause()
      return
    }
    if (this.paused) return
    switch (v) {
      case 'use':
        this.handsDown = true
        this.hands.latch = settings.getState().latch
        this.hands.press()
        break
      case 'call':
        this.calling = this.clock.time
        break
      case 'skiff':
        if (!this.hands.hauling) this.player.mover.toggleSkiff()
        break
      case 'jump':
        this.jumpQueued = true
        break
      case 'follow':
        this.followRoad()
        break
      default:
        break
    }
  }

  /** A short press leaves the nearest animal where one stands; a long one whistles for all of them. */
  private callHerd(): void {
    if (this.calling === null) return
    const long = this.clock.time - this.calling >= WHISTLE
    const down = this.input.isHeld('call')
    if (down && !long) return
    this.calling = null
    const { figure } = this.player
    this.knowsHerd = true
    if (long) {
      figure.gesture('whistle')
      this.sound.play('whistle', { x: this.player.shown.x, z: this.player.shown.z })
      this.did('herd', { do: 'call', back: this.herd.call() })
      return
    }
    const sent = this.herd.leave()
    if (!sent) return
    figure.gesture('here')
    this.did('herd', { do: 'leave', at: sent.fold?.spec.id ?? null, count: sent.fold?.count ?? 0 })
  }

  private did(kind: string, data: Record<string, unknown>): void {
    this.busyAt = this.clock.time
    this.recorder.event(kind, data)
  }

  /** A tap uses what the hands are at; anywhere else the body walks there, for people who play with a mouse alone. */
  private click(clientX: number, clientY: number): void {
    this.sound.unlock()
    if (this.paused || this.rig.inShot) return
    const { hands } = this
    if (hands.focus || hands.load || hands.hauling) {
      this.input.press('use')
      if (!settings.getState().latch) this.input.press('use', false)
      return
    }
    const goal = this.groundUnder(clientX, clientY)
    if (goal) void this.walkTo(goal.x, goal.z).catch(() => {})
  }

  /** Where a tap meets sand, a terrace, a step or a wall. */
  private groundUnder(clientX: number, clientY: number): THREE.Vector3 | null {
    const { camera } = this.rig
    const { world } = this
    RAY.set((clientX / this.cssWidth) * 2 - 1, 1 - (clientY / this.cssHeight) * 2, 0.5).unproject(camera).sub(camera.position).normalize()
    const p = camera.position.clone()
    for (let i = 0; i < 260; i++) {
      let wall = false
      world.solids.near(p.x, p.z, (s) => {
        wall ||= p.y < s.top && p.y > s.bottom && (!s.relief || p.y < topAt(s, p.x, p.z)) && covers(s, p.x, p.z, 0)
      })
      const above = p.y - floorUnder(world, world.solids, p.x, p.z, p.y, 0)
      if (wall || above <= 0.05) return p
      p.addScaledVector(RAY, Math.max(0.15, above * 0.5))
      if (p.distanceToSquared(camera.position) > 160 * 160) return null
    }
    return null
  }

  // Time ----------------------------------------------------------------------------------

  private tick(dt: number): void {
    if (this.paused) return
    this.clock.tick(dt)
    this.recorder.time = this.clock.time
    const { hands, player, input } = this
    const { moveX, moveY } = this.frameInput
    const s = Math.sin(this.rig.yaw)
    const c = Math.cos(this.rig.yaw)
    const x = s * moveY + c * moveX
    const z = -c * moveY + s * moveX
    if (this.handsDown && !input.isHeld('use')) {
      this.handsDown = false
      hands.lift()
    }
    this.callHerd()
    const { hauling } = hands
    const m = player.mover
    hands.tick(dt, x, z, this.rig.yaw, m.mode === 'foot' || (m.mode === 'skiff' && m.speed < 6))
    const intent = { x: hauling ? 0 : x, z: hauling ? 0 : z, run: input.isHeld('run'), jump: this.jumpQueued && !hauling, jumpHeld: input.isHeld('jump') && !hauling }
    this.jumpQueued = false
    if (this.guide) this.steer(intent, dt)
    const wasUp = m.mode === 'air' || m.mode === 'glide'
    if (intent.jump && m.grounded) this.sound.jump()
    player.tick(intent, dt)
    if (wasUp && m.grounded) this.sound.land(m.landed, this.surface())
    this.footsteps(dt)
    for (const r of this.residents) r.tick?.(dt)
    for (const g of this.stages) g.tick(dt)
    this.herd.tick(dt)
    this.world.tick(dt)
    this.comfort(dt)
    this.recorder.sample(m.position.x, m.position.z, m.yaw, m.mode === 'foot' ? 0 : m.mode === 'skiff' ? 1 : 2)
  }

  private steer(intent: { x: number; z: number; run: boolean }, dt: number): void {
    const { guide } = this
    if (!guide) return
    if (Math.hypot(intent.x, intent.z) > 0.2 || this.hands.hauling) {
      guide.done()
      return
    }
    const m = this.player.mover
    const step = guide.path.step(m.position.x, m.position.z, m.speed, dt)
    if (guide.ride && step.left > 55 && m.mode === 'foot' && m.grounded) m.toggleSkiff()
    if (m.mode === 'skiff' && (step.left < 14 || step.done)) m.toggleSkiff()
    if (step.done) {
      guide.done()
      return
    }
    const [x, z] = m.mode === 'foot' ? skirt(this.world.solids, m.position, step.x, step.z, MOVEMENT.radius, step.left) : [step.x, step.z]
    intent.x = x
    intent.z = z
    intent.run = step.left > 7
  }

  /** What one can do next, as far as the place one is in or the journey knows. */
  get ahead(): (() => THREE.Vector3) | null {
    let next = this.next
    for (const g of this.stages) next = g.next ?? next
    return next
  }

  /** Somebody who has done nothing useful for a while is shown what comes next. */
  private comfort(dt: number): void {
    const { player, clock, plume } = this
    if (this.hands.hauling || this.hands.load || player.mover.mode === 'skiff') this.busyAt = clock.time
    const next = this.ahead
    if (next && clock.time - this.busyAt > LOST) {
      this.busyAt = clock.time - LOST * 0.35
      const at = next()
      if (Math.hypot(at.x - player.shown.x, at.z - player.shown.z) > 2.5) {
        plume.show(next, 7)
        this.recorder.event('shown', { x: Math.round(at.x), z: Math.round(at.z) })
      }
    }
    // Beside a trough or a pen for the first time, the key of the herd is shown.
    const fold = this.knowsHerd || this.herd.following === 0 ? null : this.herd.foldNear(player.mover.position)
    this.atFold = fold && player.mover.speed < 0.6 && !this.hands.focus ? this.atFold + dt : 0
    if (fold) this.herdHint.copy(fold.middle()).setY(fold.middle().y + 0.9)
  }

  private surface(): Surface {
    const { x, y, z } = this.player.mover.position
    if (y > this.world.heightAt(x, z) + 0.06) return 'stone'
    return this.world.life.at(x, z, GRASS) > 0.45 ? 'grass' : 'sand'
  }

  private footsteps(dt: number): void {
    const m = this.player.mover
    const speed = this.player.hold ? Math.hypot(m.velocity.x, m.velocity.z) : m.speed
    if (m.mode !== 'foot' || speed < 0.8) {
      this.stepLeft = 0.18
      return
    }
    this.stepLeft -= (speed * dt) / (speed > 4.6 ? 1.35 : 0.78)
    if (this.stepLeft <= 0) {
      this.stepLeft += 1
      this.sound.step(this.surface(), speed > 4.6)
    }
  }

  private frame(dt: number, alpha: number): void {
    const { player, rig, subject, input } = this
    const wish = settings.getState()
    input.sensitivity = wish.sensitivity
    input.invertY = wish.invertY
    this.frameInput = input.poll(dt)
    if (this.paused) {
      if (this.drawing) this.pipeline.render(this.world.scene, rig.camera)
      input.endFrame()
      return
    }
    if (this.airTime < 1) {
      this.airTime = Math.min(1, this.airTime + dt / this.airLength)
      this.air = mixAtmospheres(this.airFrom, this.airTo, this.airTime)
      this.applyAir()
    }
    const lens = input.isHeld('lens') && !this.hands.hauling
    if (lens !== this.lensOn) {
      this.lensOn = lens
      setHud({ lens })
      this.sound.lens(lens)
      if (lens) player.figure.gesture('spyglass', true)
      else player.figure.gesture('spyglass')
    }
    rig.lens = lens
    rig.calm = isCalm()
    rig.brace = this.hands.hauling ? player.yaw : null
    rig.outlook = null
    for (const g of this.stages) rig.outlook ??= g.outlook()
    player.frame(dt, alpha)
    subject.yaw = player.shownYaw
    subject.speed = player.mover.speed
    subject.skiffing = player.mover.mode === 'skiff'
    rig.update(dt, subject, this.frameInput)
    const eye = rig.camera.position
    const close = Math.hypot(eye.x - player.shown.x, eye.y - player.shown.y - 1.6, eye.z - player.shown.z) < 1.15
    player.figure.object.visible = !(close || (!rig.inShot && (lens || rig.firstPerson)))
    const time = this.clock.time
    for (const r of this.residents) r.frame?.(dt, time, player.shown, eye)
    for (const g of this.stages) g.frame(dt, time, player.shown, eye)
    this.herd.frame(dt, eye)
    this.plume.frame(dt, player.shown, player.shownYaw, player.mover.speed)
    this.contact.frame(dt)
    this.looks.update(rig.camera, lens, time)
    this.updateHud()
    this.sound.ride(subject.skiffing ? subject.speed : null)
    this.sound.glide(player.mover.mode === 'glide')
    this.sound.frame(dt, { x: eye.x, y: eye.y, z: eye.z, yaw: rig.yaw }, { life: this.world.life.at(player.shown.x, player.shown.z, GRASS), height: eye.y - this.world.heightAt(eye.x, eye.z), speed: player.mover.speed, night: this.air.night, storm: this.storm })
    this.world.terrain.follow(eye.x, eye.z)
    inkGlobals.uTime.value = time
    this.pipeline.setUniform('uTime', time)
    this.pipeline.setUniform('uStorm', this.storm)
    if (this.drawing) {
      this.pipeline.render(this.world.scene, rig.camera)
      this.anchors.update(rig.camera)
    }
    input.endFrame()
    if (this.loop.isRunning) this.adapt(dt)
  }

  private updateHud(): void {
    const now = hud.getState()
    const { hands, input } = this
    const kind = !settings.getState().keys || this.rig.inShot ? null : hands.hinting ? 'use' : this.atFold > 2.4 ? 'call' : null
    if (kind !== (now.hint?.key ?? null)) {
      const hint: HintView | null = kind === null ? null : { key: kind, hold: kind === 'use' && hands.focus?.touch === 'haul', at: () => (kind === 'use' ? hands.hint : this.herdHint) }
      setHud({ hint })
    }
    if (now.device !== input.device || now.ready !== hands.ready) setHud({ device: input.device, ready: hands.ready })
  }

  /** Lowers the drawing resolution on slow machines; never touches the speed of the world. */
  private adapt(dt: number): void {
    const ms = this.loop.frameTime * 1000
    this.slowFor = ms > 24 ? this.slowFor + dt : 0
    this.fastFor = ms < 12 ? this.fastFor + dt : 0
    if (this.slowFor > 0.9 && this.quality < SCALES.length - 1) this.setQuality(this.quality + 1)
    else if (this.fastFor > 20 && this.quality > 0) this.setQuality(this.quality - 1)
  }

  private setQuality(level: number): void {
    this.quality = level
    this.slowFor = 0
    this.fastFor = 0
    this.pipeline.setQuality({ scale: SCALES[level] as number, fxaa: level < 3 })
    this.world.setShadows(level < 2 ? 2048 : 1024, level < 3 ? 260 : 140)
    this.resize(this.cssWidth, this.cssHeight)
    this.recorder.event('quality', { level })
  }

  resize(cssWidth: number, cssHeight: number): void {
    this.cssWidth = cssWidth
    this.cssHeight = cssHeight
    this.pipeline.resize(cssWidth, cssHeight, globalThis.devicePixelRatio ?? 1)
    this.rig.resize(cssWidth, cssHeight)
    this.anchors.resize(cssWidth, cssHeight)
  }

  /** Puts the player and their herd somewhere at once, with the camera behind them. */
  arrive(x: number, z: number, yaw: number): void {
    this.player.place(x, z, yaw)
    this.herd.gather()
    this.plume.arrive(this.player.shown)
    this.subject.yaw = yaw
    this.rig.snap(this.subject)
  }

  start(): void {
    this.loop.start()
  }

  /**
   * Runs the world for a while without waiting for real time, letting scenes answer in between.
   * Only the last frame is drawn.
   */
  async run(seconds: number): Promise<void> {
    const frames = Math.max(1, Math.round(seconds * 60))
    this.drawing = false
    for (let i = 0; i < frames; i++) {
      if (i === frames - 1) this.drawing = true
      this.loop.advance(1 / 60)
      // Promises of the scene settle between frames.
      await Promise.resolve()
      if (i % 30 === 29) await new Promise<void>((r) => setTimeout(r, 0))
    }
    this.drawing = true
  }

  dispose(): void {
    this.loop.stop()
    for (const g of [...this.stages]) this.lower(g)
    for (const r of this.residents) r.dispose?.()
    this.residents.clear()
    this.herd.dispose()
    this.plume.dispose()
    this.contact.dispose()
    this.input.dispose()
    this.player.dispose()
    this.sound.dispose()
    this.pipeline.dispose()
    resetHud()
  }
}
