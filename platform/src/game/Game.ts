import * as THREE from 'three'
import { CameraRig } from '@/engine/CameraRig'
import { Input, type InputFrame, type Nav, type Verb } from '@/engine/input/Input'
import { Loop } from '@/engine/Loop'
import { Guide, type Waypoint } from '@/engine/player/Guide'
import { Player, type PlayerLook } from '@/engine/player/Player'
import { inkGlobals, sunDirection } from '@/engine/render/InkMaterial'
import { InkPipeline } from '@/engine/render/InkPipeline'
import type { World } from '@/engine/World'
import type { VisitConditions } from '@/science/evidence'
import { lang } from '@/i18n/text'
import { atmosphereOf, mixAtmospheres, type Atmosphere, type Hour } from '@/world/atmosphere'
import { GRASS } from '@/world/LifeField'
import { AnchorLayer } from './AnchorLayer'
import { Clockwork, pending } from './Clockwork'
import { ConsoleDesk } from './ConsoleDesk'
import { hud, resetHud, setHud, tickHud, type HudMode } from './hud'
import { Interactions } from './Interactions'
import { Recorder } from './Journal'
import type { Site, StageServices } from './StageRunner'
import { StageRunner } from './StageRunner'
import type { Tale } from './stage'
import type { Scribe, StoryHost } from './Storyteller'
import { silence, type GameSound, type Surface } from './sound'
import type { Deal, Station } from '@/stations/contract'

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

const RAY = new THREE.Vector3()
const LOOK = new THREE.Vector3()
const SCALES = [1, 0.85, 0.7, 0.55]

/**
 * The running game: one body, one camera, one conversation at a time.
 * It knows nothing of quests or skills; it carries out what scenes ask and reports what happened.
 */
export class Game {
  readonly world: World
  readonly player: Player
  readonly rig: CameraRig
  readonly input: Input
  readonly loop = new Loop()
  readonly clock = new Clockwork()
  readonly desk = new ConsoleDesk()
  readonly interactions = new Interactions()
  readonly recorder = new Recorder()
  readonly anchors = new AnchorLayer()
  readonly pipeline: InkPipeline
  sound: GameSound
  scribe: Scribe
  /** Handled by the shell: map, journal and pause pages. */
  onPage: (page: 'map' | 'journal' | 'pause') => void = () => {}
  /** Road to the current goal, for "follow the road". */
  road: () => readonly Waypoint[] | null = () => null
  /** Stops the world: a page covers the game. */
  paused = false
  private readonly residents = new Set<Resident>()
  /** Places that stand in the world, each with what must be undone when it goes. */
  private readonly stages = new Map<StageRunner<never, never, never>, () => void>()
  private readonly holders = new Set<() => boolean>()
  private frameInput: InputFrame = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, zoom: 0 }
  private jumpQueued = false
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
  private mode: HudMode = 'roam'
  /** Extra darkness or dust asked for by a scene. */
  storm = 0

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
    this.scribe = { name: { en: 'Plume', fr: 'Plume' }, at: () => LOOK.copy(this.player.shown).setY(this.player.shown.y + 2.2), talk: () => {} }
    this.interactions.approach = (stand, reach, then) => {
      void this.walkTo(stand.x, stand.z, undefined, reach).then(then, () => {})
    }
    this.interactions.onLook = (id, seconds, distance) => this.recorder.event('look', { id, seconds: Math.round(seconds * 100) / 100, distance: Math.round(distance * 10) / 10 })
    this.desk.onTouch = (id, value) => this.recorder.event('touch', { id, value })
    this.input.onVerb((v) => this.verb(v))
    this.input.onNav((n) => this.nav(n))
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

  /** Builds a station's place. It appears at once; its challenge starts with `run`. */
  async raise<F, S, A>(station: Station<F, S, A>, site: Site, deal: Deal, tale: Tale, pigment: (x: number, y: number, z: number) => void = () => {}): Promise<StageRunner<F, S, A>> {
    const build = await station.stage()
    const services: StageServices = {
      world: this.world,
      player: this.player,
      clock: this.clock,
      desk: this.desk,
      interactions: this.interactions,
      recorder: this.recorder,
      sound: { play: (n, o) => this.sound.play(n, o), mood: (m) => this.sound.mood(m) },
      storyHost: this.storyHost(),
      conditions: () => this.conditions(),
      pigment,
    }
    const runner = new StageRunner(services, station, site, deal, tale, build)
    this.stages.set(runner as unknown as StageRunner<never, never, never>, this.hold(() => runner.holding))
    return runner
  }

  /** Takes a place down; its scene, if one is running, is left. */
  lower(runner: { dispose(): void }): void {
    const stage = runner as StageRunner<never, never, never>
    this.stages.get(stage)?.()
    this.stages.delete(stage)
    runner.dispose()
  }

  storyHost(): StoryHost {
    return {
      clock: this.clock,
      rig: this.rig,
      player: this.player,
      recorder: this.recorder,
      scribe: { name: this.scribe.name, at: () => this.scribe.at(), talk: (s) => this.scribe.talk(s) },
      murmur: (id, n, tone) => this.sound.murmur(id, n, tone),
      walk: (x, z, signal) => this.walkTo(x, z, signal),
    }
  }

  /** Registers a reason for the player to stand still. */
  hold(reason: () => boolean): () => void {
    this.holders.add(reason)
    return () => this.holders.delete(reason)
  }

  get held(): boolean {
    if (this.desk.open || hud.getState().sheet !== null) return true
    for (const h of this.holders) if (h()) return true
    return false
  }

  conditions(): VisitConditions {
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
      setHud({ autoWalk: true })
      return () => {
        if (this.guide === guide) this.guide = null
        setHud({ autoWalk: false })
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
    const s = hud.getState()
    this.sound.unlock()
    if (s.sheet?.dock === 'center') {
      if (v === 'back' || (v === 'use' && s.sheet.close)) s.sheet.close?.()
      return
    }
    const talk = s.balloons.find((b) => b.next)
    if (talk) {
      if (v === 'use' || v === 'jump') talk.next?.()
      return
    }
    if (s.seal) {
      if (v === 'use') s.seal.answer(s.seal.index)
      return
    }
    if (s.choice) {
      const option = s.choice.options[s.choice.index]
      if (v === 'use' && option && !option.disabled) s.choice.pick(option.id)
      return
    }
    if (this.desk.open) {
      if (v === 'use') this.desk.use()
      else if (v === 'mark' || v === 'back') this.desk.key(v)
      return
    }
    switch (v) {
      case 'use':
        this.interactions.use()
        break
      case 'mark':
        this.interactions.mark()
        break
      case 'skiff':
        if (!this.held) this.player.mover.toggleSkiff()
        break
      case 'jump':
        if (!this.held) this.jumpQueued = true
        break
      case 'follow':
        if (!this.held) this.followRoad()
        break
      case 'map':
        this.onPage('map')
        break
      case 'journal':
        this.onPage('journal')
        break
      case 'back':
        this.onPage('pause')
        break
      default:
        break
    }
  }

  private nav(n: Nav): void {
    const s = hud.getState()
    if (s.sheet?.dock === 'center' || s.balloons.some((b) => b.next)) return
    if (s.seal) {
      const step = n === 'right' || n === 'up' ? 1 : -1
      setHud({ seal: { ...s.seal, index: Math.min(5, Math.max(0, s.seal.index + step)) } })
    } else if (s.choice) {
      const step = n === 'down' || n === 'right' ? 1 : -1
      const { options } = s.choice
      setHud({ choice: { ...s.choice, index: (s.choice.index + step + options.length) % options.length } })
    } else if (this.desk.open) {
      this.desk.nav(n)
    }
  }

  /** A click on the page itself: turns the balloon, or walks there. */
  private click(clientX: number, clientY: number): void {
    this.sound.unlock()
    const s = hud.getState()
    const talk = s.balloons.find((b) => b.next)
    if (talk) {
      talk.next?.()
      return
    }
    if (this.held || this.rig.inShot) return
    const goal = this.groundUnder(clientX, clientY)
    if (goal) void this.walkTo(goal.x, goal.z).catch(() => {})
  }

  private groundUnder(clientX: number, clientY: number): THREE.Vector3 | null {
    const { camera } = this.rig
    RAY.set((clientX / this.cssWidth) * 2 - 1, 1 - (clientY / this.cssHeight) * 2, 0.5).unproject(camera).sub(camera.position).normalize()
    const p = camera.position.clone()
    for (let i = 0; i < 260; i++) {
      const above = p.y - this.world.heightAt(p.x, p.z)
      if (above <= 0.05) return p
      p.addScaledVector(RAY, Math.max(0.15, above * 0.5))
      if (p.distanceToSquared(camera.position) > 160 * 160) return null
    }
    return null
  }

  // Time ----------------------------------------------------------------------------------

  private tick(dt: number): void {
    if (this.paused) return
    this.clock.tick(dt)
    tickHud(dt)
    this.recorder.time = this.clock.time
    const { held } = this
    this.input.enabled = !held
    const { moveX, moveY } = this.frameInput
    const s = Math.sin(this.rig.yaw)
    const c = Math.cos(this.rig.yaw)
    const intent = {
      x: held ? 0 : s * moveY + c * moveX,
      z: held ? 0 : -c * moveY + s * moveX,
      run: this.input.isHeld('run'),
      jump: this.jumpQueued && !held,
      jumpHeld: this.input.isHeld('jump') && !held,
    }
    this.jumpQueued = false
    if (this.guide) this.steer(intent, dt)
    const m = this.player.mover
    const wasUp = m.mode === 'air' || m.mode === 'glide'
    if (intent.jump && m.grounded) this.sound.jump()
    this.player.tick(intent, dt)
    if (wasUp && m.grounded) this.sound.land(m.landed, this.surface())
    this.footsteps(dt)
    for (const r of this.residents) r.tick?.(dt)
    for (const g of this.stages.keys()) g.tick(dt)
    this.world.tick(dt)
    this.recorder.sample(m.position.x, m.position.z, m.yaw, m.mode === 'foot' ? 0 : m.mode === 'skiff' ? 1 : 2)
  }

  private steer(intent: { x: number; z: number; run: boolean }, dt: number): void {
    const guide = this.guide
    if (!guide) return
    if (Math.hypot(intent.x, intent.z) > 0.2) {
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
    intent.x = step.x
    intent.z = step.z
    intent.run = step.left > 7
  }

  private surface(): Surface {
    const { x, y, z } = this.player.mover.position
    if (y > this.world.heightAt(x, z) + 0.06) return 'stone'
    return this.world.life.at(x, z, GRASS) > 0.45 ? 'grass' : 'sand'
  }

  private footsteps(dt: number): void {
    const m = this.player.mover
    if (m.mode !== 'foot' || m.speed < 0.8) {
      this.stepLeft = 0.18
      return
    }
    this.stepLeft -= (m.speed * dt) / (m.speed > 4.6 ? 1.35 : 0.78)
    if (this.stepLeft <= 0) {
      this.stepLeft += 1
      this.sound.step(this.surface(), m.speed > 4.6)
    }
  }

  private frame(dt: number, alpha: number): void {
    this.frameInput = this.input.poll(dt)
    if (this.paused) {
      if (this.drawing) this.pipeline.render(this.world.scene, this.rig.camera)
      this.input.endFrame()
      return
    }
    const { player, rig, subject } = this
    if (this.airTime < 1) {
      this.airTime = Math.min(1, this.airTime + dt / this.airLength)
      this.air = mixAtmospheres(this.airFrom, this.airTo, this.airTime)
      this.applyAir()
    }
    const lens = this.input.isHeld('lens') && !this.held
    if (lens !== this.lensOn) {
      this.lensOn = lens
      setHud({ lens })
      this.sound.play('lens', { strength: lens ? 1 : 0 })
    }
    rig.lens = lens
    player.frame(dt, alpha)
    subject.yaw = player.shownYaw
    subject.speed = player.mover.speed
    subject.skiffing = player.mover.mode === 'skiff'
    rig.setCover(hud.getState().cover)
    rig.update(dt, subject, this.frameInput)
    const close = Math.hypot(rig.camera.position.x - player.shown.x, rig.camera.position.y - player.shown.y - 1.6, rig.camera.position.z - player.shown.z) < 1.15
    player.figure.object.visible = !(close || (!rig.inShot && (lens || rig.firstPerson)))
    const time = this.clock.time
    for (const r of this.residents) r.frame?.(dt, time, player.shown, rig.camera.position)
    for (const g of this.stages.keys()) g.frame(dt, time, player.shown, rig.camera.position)
    this.interactions.update(player.shown, rig.camera, !this.held && !lens)
    this.interactions.updateLens(rig.camera, lens, time)
    this.updateHud()
    this.sound.ride(subject.skiffing ? subject.speed : null)
    this.sound.glide(player.mover.mode === 'glide')
    const { x, y, z } = rig.camera.position
    this.sound.frame(dt, { x, y, z, yaw: rig.yaw }, { life: this.world.life.at(player.shown.x, player.shown.z, GRASS), height: y - this.world.heightAt(x, z), speed: player.mover.speed, night: this.air.night, storm: this.storm })
    this.world.terrain.follow(x, z)
    inkGlobals.uTime.value = time
    this.pipeline.setUniform('uTime', time)
    this.pipeline.setUniform('uStorm', this.storm)
    if (this.drawing) {
      this.pipeline.render(this.world.scene, rig.camera)
      this.anchors.update(rig.camera)
    }
    this.input.endFrame()
    if (this.loop.isRunning) this.adapt(dt)
  }

  private updateHud(): void {
    const mode: HudMode = this.desk.open ? 'console' : this.held ? 'talk' : this.rig.inShot ? 'scene' : 'roam'
    const s = hud.getState()
    const { yaw } = this.rig
    if (mode !== this.mode || s.mode !== mode || s.device !== this.input.device || Math.abs(s.heading - yaw) > 0.012) {
      this.mode = mode
      setHud({ mode, device: this.input.device, heading: yaw })
    }
    const target = s.objective?.target
    if (target) {
      const d = Math.round(Math.hypot(target.x - this.player.shown.x, target.z - this.player.shown.z) / 5) * 5
      if (d !== s.objective?.distance) setHud({ objective: { ...(s.objective as NonNullable<typeof s.objective>), distance: d } })
    }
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

  /** Puts the player somewhere at once and the camera behind them. */
  arrive(x: number, z: number, yaw: number): void {
    this.player.place(x, z, yaw)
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
    for (const g of [...this.stages.keys()]) this.lower(g)
    for (const r of this.residents) r.dispose?.()
    this.residents.clear()
    this.interactions.clear()
    this.input.dispose()
    this.player.dispose()
    this.sound.dispose()
    this.pipeline.dispose()
    resetHud()
  }
}
