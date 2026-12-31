import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { strangerLook } from '@/engine/figure/look'
import { stairs } from '@/engine/kit/architecture'
import { PAINT } from '@/engine/kit/paint'
import { steppedPool, type SteppedPool } from '@/engine/kit/terraces/pool'
import { gardenTerrace, type GardenTerrace } from '@/engine/kit/terraces/terrace'
import { basin, channel, sluice, type Basin, type Channel, type Sluice } from '@/engine/kit/works'
import { Ropes } from '@/engine/kit/works/stream'
import type { HandsOn } from '@/engine/player/stance'
import type { Actor } from '@/game/Actor'
import { Beats } from '@/game/Beats'
import type { Haul } from '@/game/hands/Haul'
import type { Fold } from '@/game/herd/Herd'
import type { Stage, StageBuilder } from '@/game/stage'
import { trBoth, type Text } from '@/i18n/text'
import { lerp, smoothstep } from '@/world/noise'
import { PRACTICE_GOES } from '../common'
import { Crew } from './crew'
import { Greens } from './garden'
import { around, BACK, BAR, BEAM, BEDS, COIL, CROWN, FRONT, HALF, ID, layOf, MASTHEAD, PORCH, poursInto, PULLEY, RIM_Z, RISE, RUNNER, SAND, STAIRS, upstairs, WALL_Z, YOKE, type Lay, type Spot } from './layout'
import { beds, cliffs, curtains, handle, scaled, throat, wicket, witheredBeds } from './masonry'
import { actOn, arrive, comparePlans, reached, type Action, type Form, type State, type Terrace } from './rules'
import { gardensOf, lessonPools } from './scene'
import { bigOnlyFrench, gateName, KEEPERS, poolName, SAY, type Garden } from './story'
import { TerraceWorks, TRICKLE, type Brain, type Ctx } from './TerraceWorks'

/** Stone of a terrace, by what grows there. */
const TRIMS: Record<Garden['id'], string> = { figs: PAINT.coral, reeds: PAINT.jade, herbs: PAINT.lavender, vines: PAINT.terracotta, palms: PAINT.gold, night: PAINT.mauve }

/** What there is to do, as it stands in the goal. */
const DO = {
  climb: { en: 'Go up the steps to the keeper', fr: 'Montez les marches, quelqu’un vous attend' },
  watch: { en: 'Watch and listen', fr: 'Regardez et écoutez' },
  gate: { en: 'Open a gate, work the pump, see which pool moves', fr: 'Ouvrez une vanne, pompez, voyez quel bassin bouge' },
  pump: { en: 'Find out which gate feeds which pool: open a gate, then pump', fr: 'Trouvez quelle vanne alimente quel bassin : ouvrez une vanne, puis pompez' },
  rope: { en: 'Show what you found: lead a rope from the gate to its pool', fr: 'Montrez ce que vous avez trouvé : menez une corde de la vanne à son bassin' },
  beam: { en: 'Close the gate with its beam', fr: 'Bloquez la vanne avec sa poutre' },
  crew: { en: 'All pipes roped? Tell the crew to dig', fr: 'Toutes les cordes en place ? Dites à l’équipe de creuser' },
  steer: { en: 'Bring each pool to the step where its turtles wait: set the gates, then pump', fr: 'Amenez chaque bassin à la marche où attendent ses tortues : réglez les vannes, puis pompez' },
  up: { en: 'Take the stairs to the next terrace', fr: 'Prenez l’escalier vers la terrasse suivante' },
  great: { en: 'Pull the great rope together', fr: 'Tirez ensemble la grande corde' },
} satisfies Record<string, Text>

/** Seconds during which the crew can still be called back. */
const SECOND_THOUGHTS = 1.5
/** Where two pairs of hands take the great rope, from the middle of its bar. */
const TOGETHER = 0.62

export const build: StageBuilder<Form, State, Action> = (ctx) => new HangingGarden(ctx)

/** A flight of terraces that dried up forty years ago, and the people who still sweep it. */
class HangingGarden implements Stage {
  private readonly list: readonly Terrace[]
  private readonly lays: readonly Lay[]
  private readonly gardens: readonly Garden[]
  private readonly works: readonly TerraceWorks[]
  /** The terraces' stone, with the crown behind the last one. */
  private readonly decks: readonly GardenTerrace[]
  /** The wicket at the head of the stairs of every terrace: opens it within so many seconds. */
  private readonly doors: ReadonlyArray<(seconds: number) => void>
  private readonly greens: Greens
  private readonly leaves: readonly THREE.Object3D[]
  private readonly stumps: readonly THREE.Object3D[]
  private readonly crew: Crew
  private readonly keeper: Actor
  private readonly words: (typeof KEEPERS)[number]
  private readonly beats = new Beats()
  private readonly frog: Sluice
  private readonly race: Channel
  private readonly troughs: readonly Basin[]
  private readonly drinking: Fold
  private readonly resting: Fold
  private readonly great: Haul
  /** Hands of the one who helps at the great rope. */
  private readonly helping: readonly THREE.Object3D[]
  /** Where the keeper is, in local coordinates of the place. */
  private keeperAt: Spot
  /** Terrace on which work goes on; the one after the last is the crown. */
  private k = 0
  /** When the crew begins, once it has been beckoned. */
  private called: number | null = null
  private refused = 0
  /** A place that is next for reasons of the story; while there is work, what is next follows from the work. */
  private point: { x: number; z: number; y: number } | null = null
  private pointSays: Text = DO.up

  constructor(private readonly ctx: Ctx) {
    const { form, tale } = ctx
    const seed = tale.seed
    const rng = createRng(seed).fork('hanging garden')
    this.list = [form.lesson, ...form.terraces]
    this.lays = this.list.map((t, k) => layOf(k, t.pools, t.gates))
    const [grown, last] = [gardensOf(seed, this.list.length), this.list.length - 1]
    this.gardens = [grown[last] as Garden, ...grown.slice(0, last)]

    // Stone, from the road upwards.
    const pools = this.list.map((t) => t.rest.map(() => steppedPool()))
    const decks = this.lays.map((lay, k) => this.deck(lay, pools[k] as SteppedPool[], this.lays[k - 1], TRIMS[(this.gardens[k] as Garden).id]))
    const top = this.lays[last] as Lay
    const crown = gardenTerrace({
      half: HALF, front: CROWN.front, back: CROWN.back, foot: CROWN.top, drop: RISE, pools: [], sand: CROWN.back - 0.6,
      gaps: [[STAIRS.x * top.up, STAIRS.gap]], taps: top.gates, pours: poursInto(top), trim: PAINT.gold,
    })
    ctx.put(crown, 0, CROWN.z, 0, CROWN.top)
    ctx.set(throat(), 0, CROWN.z, 0, CROWN.top)
    this.decks = [...decks, crown]
    ctx.set(cliffs(seed), 0, 0)
    const first = this.lays[0] as Lay
    ctx.set(stairs({ width: PORCH.width, height: first.top }), 0, first.z + FRONT)
    for (const lay of this.lays) ctx.set(stairs({ width: STAIRS.width, height: RISE, trim: PAINT.gold }), STAIRS.x * lay.up, lay.z + WALL_Z, 0, lay.top)
    this.doors = this.lays.map((lay) => this.door(lay))

    // What grew here, and what will.
    this.stumps = this.lays.map((lay, k) => {
      const spots = [-1, 1].flatMap((s) => Array.from({ length: 6 }, (_, i): Spot => [s * (HALF - 1.02 + rng.range(-0.3, 0.3)), BEDS[0] + 1 + i * 1.75 + rng.range(-0.5, 0.5)]))
      const dead = witheredBeds(seed + k, spots)
      ctx.add(dead, 0, lay.z, lay.top)
      ctx.set(beds(BEDS[0], BEDS[1]), 0, lay.z, 0, lay.top)
      return dead
    })
    this.leaves = this.decks.map((_, k) => {
      const lay = this.lays[k]
      const xs = k === 0 ? [-16.4, -13.4, -10.4, 10.4, 13.4, 16.4] : [-12.4, -9.9, 9.9, 12.4]
      const hanging = curtains(xs, RISE - 0.2, seed + k, k)
      ctx.add(hanging, 0, lay ? lay.z + FRONT + 0.1 : CROWN.z + CROWN.front + 0.1, lay ? lay.top : CROWN.top)
      return hanging
    })
    this.greens = new Greens(seed, this.lays.map((lay, k) => ({ lay, garden: (this.gardens[k] as Garden).id, wish: (this.list[k] as Terrace).wish })))
    ctx.add(this.greens.object, 0, 0)
    for (let k = 0; k <= this.lays.length; k++) this.green(k, 0)

    // The water at the top, and where it arrives at the bottom.
    this.frog = ctx.put(scaled(sluice({ color: PAINT.crimson }), 3), 0, CROWN.z + CROWN.frog, 0, CROWN.top).prop
    const [from, to] = [CROWN.frog + 1, CROWN.front - 1.2]
    this.race = ctx.put(channel({ length: to - from, width: 3.2, seed }), 0, CROWN.z + (from + to) / 2, 0, CROWN.top).prop
    const shore = first.z + FRONT
    this.troughs = [-7.2, 7.2].map((x) => ctx.put(basin({ radius: 2, height: 0.5 }), x, shore + 1.9).prop)
    this.drinking = ctx.fold({ id: 'cistern.trough', x: 7.2, z: shore + 1.9, radius: 2.65, manner: 'drink', open: () => false })
    this.resting = ctx.fold({ id: 'cistern.shade', x: 12.5, z: shore + 3.4, radius: 1.7, manner: 'rest' })

    // Everything that moves on the terraces. The practice is played by the same rules, but nobody keeps its record.
    let lesson = arrive([form.lesson])
    this.works = this.lays.map((lay, k) => {
      const t = this.list[k] as Terrace
      const brain: Brain = k === 0
        ? { t, state: () => lesson, act: (a) => void (lesson = actOn([form.lesson], lesson, a, 0)) }
        : { t, state: () => ctx.state(), act: (a) => void ctx.act(a) }
      ctx.vista({ x: 0, z: lay.z + 7.8, half: [18.5, 3.8], y: lay.top, to: [0, lay.z - 1], back: 9, rise: 2.4, pitch: -0.38 })
      for (const x of lay.pumps) ctx.perch({ x, z: lay.z + PULLEY.z, y: lay.top + PULLEY.high + 0.24 })
      return new TerraceWorks(ctx, brain, decks[k] as GardenTerrace, pools[k] as SteppedPool[], lay, this.decks[k + 1] as GardenTerrace, { siphons: form.siphons, pours: poursInto(lay), seed: seed + k })
    })
    const rope = this.rope()
    this.great = rope.grip
    this.helping = rope.helping

    // The people.
    this.words = KEEPERS[seed % KEEPERS.length] as (typeof KEEPERS)[number]
    this.keeperAt = [1.4, shore - 1.9]
    this.keeper = ctx.cast({
      id: this.words.id, name: this.words.name,
      look: { ...strangerLook(rng), headwear: 'brim', headColor: PAINT.lemon, headTrim: PAINT.crimson, garment: 'coat', garmentColor: PAINT.jade, garmentTrim: PAINT.gold, scarf: PAINT.coral, cape: null, pack: 'satchel' },
      x: this.keeperAt[0], z: this.keeperAt[1], lift: first.top + 0.2, face: [0, shore + 20],
    })
    this.crew = new Crew(ctx, seed, this.lays, this.lays[ctx.known ? 1 : 0] as Lay)
    ctx.ask(this.crew.foreman, { willing: () => this.trying(), asked: () => this.asked() })
    ctx.onTick((dt) => this.beats.tick(dt))
    ctx.onFrame(() => this.lead())
  }

  private get current(): TerraceWorks {
    return this.works[Math.min(this.k, this.works.length - 1)] as TerraceWorks
  }

  /** The player may still find out things here. */
  private trying(): boolean {
    const w = this.current
    return this.k < this.works.length && w.open && w.calm && w.brain.state().phase === 'try'
  }

  // The story -------------------------------------------------------------------------------

  async play(): Promise<void> {
    const { ctx, keeper } = this
    const { herd, story } = ctx
    const [, z] = this.keeperAt
    ctx.mood('calm')
    if (ctx.known) this.wake(0)
    // The animals lie down in the shade of the wall and wait for water.
    herd.dwell(this.resting, ctx.signal)
    this.next({ x: 0, z, y: 1.2 + RISE }, DO.climb)
    await story.until(() => ctx.near(0, z, 24))
    void story.say(keeper, this.words.hail, { gesture: 'wave', tone: 'shout' })
    await story.until(() => this.works[0]?.here() !== null)
    if (ctx.known) this.lets(() => this.goAhead(0))
    else await this.practise()
    for (let k = 1; k < this.list.length; k++) await this.terrace(k)
    await this.release()
  }

  awake(): void {
    this.works.forEach((_, k) => this.wake(k))
    this.flood(1)
    this.green(this.lays.length, 1)
    this.crew.seatAt(this.lays[1] as Lay)
  }

  /** The lowest terrace: the keeper shows every gesture once, then steps aside. Nothing here is recorded. */
  private async practise(): Promise<void> {
    const { ctx, keeper, words } = this
    const { story, form } = ctx
    const w = this.current
    const { lay } = w
    const { lesson, siphons } = form
    const { a, b, c } = lessonPools(lesson)
    const pool = (o: number) => (): THREE.Vector3 => w.world(lay.pools[o] as number, 0, -0.4)
    this.point = null
    ctx.mood('work')
    await story.say(keeper, words.opening[0], { gesture: 'sweep', to: pool(1) })

    // First a stroke with every gate shut.
    void story.say(keeper, words.opening[1])
    await this.strokes(w, [0, 0])
    void story.say(keeper, trBoth(SAY.quiet, { a: poolName(lesson, a), b: poolName(lesson, b) }), { gesture: 'point', to: pool(a) })
    await story.wait(1.6)
    if (siphons) {
      // What one loses, the other gains.
      await story.say(keeper, SAY.runs, { gesture: 'point', to: pool(b) })
      await this.tie(w, ID.runner(0, a), b, (lay.pools[a] as number) + RUNNER, RIM_Z)
    } else {
      const telling = async (): Promise<void> => {
        await story.say(keeper, SAY.damp, { gesture: 'here', to: pool(a) })
        await story.wait(1.2)
        await story.say(keeper, SAY.fresh, { gesture: 'point', to: pool(b) })
      }
      await Promise.all([this.crew.plant(w, 'tree', a), this.crew.plant(w, 'jar', b), telling()])
    }

    // Then one gate alone, wide open, and a rope along the pipe this shows.
    await this.strokes(w, [2, 0])
    void story.say(keeper, trBoth(SAY.alone, { gate: gateName(lesson, 0), c: bigOnlyFrench(poolName(lesson, c)) }), { gesture: 'point', to: pool(c) })
    await story.wait(1.4)
    await this.tie(w, ID.coil(0, 0), c, (lay.gates[0] as number) + COIL.beside, COIL.z)

    // And its beam, before anybody climbs into the sand.
    void story.say(keeper, SAY.latch, { gesture: 'point', to: () => w.world(lay.gates[0] as number, BEAM.z, BEAM.high) })
    await this.bar(w, 0)
    await story.wait(1.2)

    // The other gate is the player's.
    const gate = lay.gates[1] as number
    const bar = (): THREE.Vector3 => w.world(gate, BAR.z, BAR.high)
    void story.say(keeper, SAY.yours, { gesture: 'point', to: bar })
    await story.wait(1)
    w.open = true
    this.lets(() => this.walk([-lay.up * 9.2, lay.z - 6.6]))
    const proven = await this.proof(w, bar, a)
    ctx.proven(proven)
    await this.dig()
    void story.say(keeper, SAY.steer, { gesture: 'sweep', to: pool(1) })
    await this.steer()
    void story.say(keeper, reached(lesson, w.brain.state().level) ? SAY.there : SAY.close, { gesture: 'clap', tone: 'joy', to: pool(1) })
    await story.wait(2.4)
    void story.say(keeper, SAY.upwards, { gesture: 'point', to: () => w.world(lay.up * STAIRS.x, WALL_Z, RISE + 1) })
    await story.wait(0.8)
    this.lets(() => this.goAhead(0))
  }

  /** The diggers of the practice know where its pipes run, and only dig once the ropes say so too and every gate is barred. After a few goes the keeper lends a hand; then this place measures nobody. */
  private async proof(w: TerraceWorks, bar: () => THREE.Vector3, pool: number): Promise<boolean> {
    const { ctx, keeper } = this
    const { story, form } = ctx
    for (let go = 1; go < PRACTICE_GOES; go++) {
      await story.until(() => this.called !== null || this.refused >= go)
      if (this.called !== null) return true
      void story.say(keeper, SAY.notYet, { gesture: 'point', tone: 'refusal', to: bar })
    }
    await story.until(() => this.called !== null || this.refused >= PRACTICE_GOES)
    if (this.called !== null) return true
    w.open = false
    void story.say(keeper, trBoth(SAY.letMe, { gate: bigOnlyFrench(gateName(form.lesson, 1)), a: poolName(form.lesson, pool) }))
    if (!w.coils[1]?.tied.includes(ID.post(0, pool))) await this.tie(w, ID.coil(0, 1), pool, (w.lay.gates[1] as number) + COIL.beside, COIL.z)
    for (const [j, beam] of w.beams.entries()) if (beam.value < 1) await this.bar(w, j)
    this.crew.ready(true)
    this.called = ctx.clock()
    return false
  }

  /** One terrace that counts. The keeper says the same whatever comes out of it. */
  private async terrace(k: number): Promise<void> {
    const { ctx, keeper } = this
    const { story } = ctx
    const w = this.works[k] as TerraceWorks
    const garden = this.gardens[k] as Garden
    await story.until(() => w.here() !== null)
    this.k = k
    this.point = null
    if (k > 1) ctx.act({ do: 'climb' })
    ctx.mood('work')
    w.open = true
    const dry = story.say(keeper, garden.dry, { gesture: 'sweep', to: () => w.world(-w.lay.up * HALF, 2, 0.5) })
    // Whoever has been here before has had no practice: what was agreed is said once.
    if (k === 1 && ctx.known) this.lets(async () => {
      await dry
      await story.say(this.crew.foreman, SAY.asAlways, { gesture: 'nod' })
    })
    await story.until(() => this.called !== null)
    await this.dig()
    await this.steer()
    void story.say(keeper, garden.green, { gesture: 'clap', tone: 'joy', to: () => w.world(0, 0) })
    await story.wait(1.8)
    this.lets(() => this.goAhead(k))
  }

  /** The crew has been beckoned and gets up. While it can still be called back, nothing is settled. */
  private async dig(): Promise<void> {
    const { ctx } = this
    const { story } = ctx
    const w = this.current
    await story.until(() => this.called !== null && ctx.clock() >= this.called)
    this.called = null
    w.open = false
    w.brain.act({ do: 'dig' })
    // The keeper steps out of the sand and to the foot of the stairs, whatever becomes of the water.
    this.lets(() => this.walk([w.lay.up * 13.2, w.lay.z - 6.2]))
    await this.crew.dig(w)
    w.open = true
  }

  /** Until the strokes are spent or the water stands where it should; then the terrace turns green in any case. */
  private async steer(): Promise<void> {
    const { ctx } = this
    const { story } = ctx
    const w = this.current
    const { lay } = w
    await story.until(() => w.log?.ended !== null)
    w.open = false
    await story.until(() => w.calm)
    await story.wait(0.9)
    w.finish()
    ctx.mood('wonder')
    const { k } = this
    this.beats.over(5.5, (u) => this.green(k, u), 0.7)
    ctx.bloom(0, lay.z, 34, 0.5)
    ctx.pigment(-lay.up * 15.5, lay.z + 1, lay.top + 0.9)
  }

  /** The great rope at the top, too heavy for one; then all the water comes down through the garden and out into the desert. */
  private async release(): Promise<void> {
    const { ctx, keeper, words, great } = this
    const { story, herd } = ctx
    const deck = (x: number, z: number, y = 0): THREE.Vector3 => ctx.at(x, CROWN.z + z, CROWN.top + y)
    this.k = this.lays.length
    this.next({ x: CROWN.rope, z: CROWN.z + 1.5, y: CROWN.top + 1 }, DO.great)
    await story.until(() => Math.abs(ctx.me()[1] - CROWN.z) < 8 && ctx.player.position.y > deck(0, 0, -0.5).y)
    ctx.mood('tension')
    void story.say(keeper, words.closing[0], { to: () => deck(0, 14, -2) })
    // One pair of hands is not enough, and the keeper shows it.
    await this.walk([CROWN.rope - TOGETHER, CROWN.z + haulFrom(0)])
    const helper: HandsOn = {
      pose: ({ figure }) => {
        for (const [i, side] of (['right', 'left'] as const).entries()) figure.reach[side] = (this.helping[i] as THREE.Object3D).getWorldPosition(new THREE.Vector3())
        figure.motion.strain = -1
      },
    }
    keeper.busy = helper
    const drop = ctx.onTick(() => {
      const p = ctx.at(CROWN.rope - TOGETHER, CROWN.z + haulFrom(great.value))
      keeper.hold = { x: p.x, z: p.z, yaw: -ctx.turn(0) }
    })
    await story.wait(1.6)
    void story.say(keeper, words.closing[1], { gesture: 'nod', tone: 'question' })
    await story.until(() => great.value > 0.995)
    drop()
    keeper.hold = null
    keeper.busy = null
    ctx.contact(deck(0, CROWN.frog + 1, 1), { weight: 1, stuff: 'water', lands: true })
    ctx.mood('wonder')
    // The water breaks out between the two of them; then, once, the whole garden from above, with the desert behind it.
    story.picture({ from: [8.5, CROWN.top + 3, CROWN.z + 6.5], to: [0.4, CROWN.top + 2.9, CROWN.z + CROWN.frog], fov: 60, ease: 0.9 })
    this.beats.after(2.6, () => story.picture({ from: [-7, CROWN.top + 24, CROWN.z - 11], to: [1, 5, -1], fov: 60, ease: 4.2 }))
    this.beats.over(7, (u) => this.flood(u), 0.4)
    this.beats.over(4, (u) => this.green(this.lays.length, u), 1)
    for (const b of herd.beasts) herd.send(b, this.drinking)
    ctx.bloom(0, 0, 90, 1)
    keeper.gesture('cheer')
    await story.wait(11)
    story.picture(null)
    keeper.gesture('bow')
    ctx.pigment(0, CROWN.z + 5, CROWN.top + 1)
    this.point = null
    await story.wait(1.5)
  }

  // What the hands ask for ------------------------------------------------------------------

  /** The player beckons the foreman: up they get, or down again within a moment. */
  private asked(): 'nod' | 'refuse' | 'shrug' {
    const { crew } = this
    const w = this.current
    if (this.called !== null) {
      this.called = null
      crew.ready(false)
      return 'shrug'
    }
    const plan = w.log?.plan
    // Without a rope nobody knows where to dig.
    if (!plan?.pipe.some((row) => row.some(Boolean))) return 'shrug'
    if (this.k === 0) {
      if (!comparePlans(w.brain.t, plan).exact) {
        this.refused++
        return 'refuse'
      }
      // Forgetting the beam costs no go: it is said until it lies across.
      const free = w.beams.findIndex((b) => b.value < 1)
      if (free >= 0) {
        void this.ctx.story.say(this.keeper, SAY.latchFirst, { gesture: 'point', tone: 'refusal', to: () => w.world(w.lay.gates[free] as number, BEAM.z, BEAM.high) })
        return 'refuse'
      }
    }
    this.called = this.ctx.clock() + SECOND_THOUGHTS
    crew.ready(true)
    return 'nod'
  }

  private next(point: { x: number; z: number; y: number }, says: Text): void {
    this.point = point
    this.pointSays = says
  }

  /** Where the mark hangs and what it says: never a solution, only what one can do next. */
  private lead(): void {
    const { ctx } = this
    const w = this.current
    if (this.point) {
      ctx.lead(this.point, this.pointSays)
      return
    }
    if (this.k >= this.works.length || !w.open) {
      ctx.lead(null, DO.watch)
      return
    }
    const { lay, log } = w
    const on = (x: number, z: number, y: number, says: Text): void => ctx.lead({ x, z: lay.z + z, y: lay.top + y }, says)
    const gate = lay.gates[1] as number
    // The keeper has seen to the first gate of the practice; the second is the player's.
    const roped = (row: readonly boolean[]): boolean => (this.k === 0 ? row[1] === true : row.some(Boolean))
    if (!log || w.brain.state().phase === 'steer') on(lay.pumps[0] as number, YOKE.z, YOKE.high, DO.steer)
    else if (this.k === 0 && log.tries.length < 3) on(gate, BAR.z, BAR.high, DO.gate)
    else if (log.tries.length === 0) on(lay.pumps[0] as number, YOKE.z, YOKE.high, DO.pump)
    else if (!log.plan.pipe.some(roped)) on(gate + COIL.beside, COIL.z, 0.8, DO.rope)
    else if (this.k === 0 && !log.barred[1]) on(gate + BEAM.side, BEAM.z, BEAM.high + BEAM.hand, DO.beam)
    else ctx.lead({ at: () => this.crew.foreman.crown() }, DO.crew)
  }

  // The keeper ------------------------------------------------------------------------------

  /** Something that goes on beside the story, and ends with it. */
  private lets(play: () => Promise<void>): void {
    this.ctx.story.aside(play)
  }

  /** Walks somewhere on the terrace the keeper is on, around its pools; x and z of the place. */
  private async walk(to: Spot, pace = 2.4): Promise<void> {
    const from = this.keeperAt
    this.keeperAt = to
    const lay = this.lays.find((l) => from[1] < l.z + FRONT && from[1] > l.z - BACK)
    const way = lay ? around(lay, [from[0], from[1] - lay.z], [to[0], to[1] - lay.z]).map(([x, z]): Spot => [x, z + lay.z]) : [to]
    await this.keeper.walkTo(way.map(([x, z]) => this.flat(x, z)), pace)
  }

  /** Opens every gate as told, then works the pump. */
  private async strokes(w: TerraceWorks, gates: readonly number[]): Promise<void> {
    const { keeper } = this
    const { lay } = w
    for (const [j, u] of gates.entries()) {
      if (u === 0) continue
      const x = lay.gates[j] as number
      await this.walk([x, lay.z + BAR.z + BAR.stand])
      await keeper.haul(w.bars[j] as Haul, u)
      this.keeperAt = [x, lay.z + BAR.z + BAR.stand + BAR.notch * u]
    }
    const x = lay.pumps[0] as number
    await this.walk([x, lay.z + YOKE.z + YOKE.stand + 0.4])
    await keeper.haul(w.yokes[0] as Haul, 1)
    this.keeperAt = [x, lay.z + YOKE.z + YOKE.stand + YOKE.pull]
    await this.ctx.story.until(() => w.calm)
  }

  /** Pulls the beam across a gate. */
  private async bar(w: TerraceWorks, j: number): Promise<void> {
    const { lay } = w
    const x = lay.gates[j] as number
    await this.walk([x + 0.5, lay.z + BEAM.z + 1.2])
    await this.keeper.haul(w.beams[j] as Haul, 1)
    this.keeperAt = [x + 0.15, lay.z + BEAM.z + BEAM.stand]
  }

  /** Leads a rope from a coil to the post of a pool. */
  private async tie(w: TerraceWorks, id: string, pool: number, x: number, z: number): Promise<void> {
    const { lay } = w
    const coil = [...w.coils, ...w.runners].find((c) => c.id === id)
    if (!coil) return
    await this.walk([x + 0.4, lay.z + z - 0.7])
    await this.keeper.tie(coil, w.posts[pool] as TerraceWorks['posts'][number], 2.4)
    this.keeperAt = [(lay.pools[pool] as number) + 0.3, lay.z + RIM_Z - 0.7]
  }

  /** Up the stairs, through the wicket, and to a place beside the arrival from where the next terrace is in view. The crew follows. */
  private async goAhead(k: number): Promise<void> {
    const { ctx, keeper } = this
    const lay = this.lays[k] as Lay
    const next = this.lays[k + 1]
    const [foot] = upstairs(lay) as [Spot]
    // On a later visit the crew is already waiting on the first terrace that counts.
    if (next && (k > 0 || !ctx.known)) this.beats.after(3, () => this.crew.climb(next))
    await this.walk([foot[0], foot[1] + lay.z], 2.8)
    await keeper.walkTo(this.flat(foot[0], lay.z + WALL_Z + 0.35), 2.6)
    keeper.gesture('sweep')
    this.doors[k]?.(0.9)
    await ctx.story.wait(0.6)
    this.next({ x: foot[0], z: lay.z + WALL_Z - 1.4, y: lay.top + RISE + 1 }, DO.up)
    const at: Spot = next ? [-next.up * 12.6, next.z + 9.7] : [CROWN.rope - TOGETHER - 1, CROWN.z + 4.6]
    await keeper.walkTo([this.flat(foot[0], lay.z + WALL_Z - 2.1), this.flat(...at)], 2.4)
    this.keeperAt = at
    keeper.face(() => ctx.player.position)
  }

  // Doors, leaves, water ----------------------------------------------------------------------

  /** A terrace as it is on a later visit. */
  private wake(k: number): void {
    this.works[k]?.awaken()
    this.green(k, 1)
    this.doors[k]?.(0)
  }

  private green(k: number, value: number): void {
    this.greens.grow(k, value)
    const hanging = this.leaves[k]
    if (hanging) {
      hanging.visible = value > 0.02
      hanging.scale.y = Math.max(0.02, smoothstep(0.1, 0.95, value))
    }
    const dead = this.stumps[k]
    if (dead) dead.visible = value < 0.22
  }

  /** The great sluice open, 0 to 1: the wave reaches one terrace after the other and arrives in the troughs below. */
  private flood(u: number): void {
    const n = this.decks.length
    const wave = (i: number): number => smoothstep(i / (n + 2), (i + 1.6) / (n + 2), u)
    this.frog.setOpen(1, Math.min(1, u * 5))
    this.race.setFlow(wave(0))
    this.decks.forEach((d, k) => {
      // What already trickles over the walls swells when the wave comes by.
      const i = n - 1 - k
      d.setChannel(1)
      d.setPour(i === 0 ? wave(0.6) : lerp(TRICKLE, 1, wave(i)))
    })
    for (const t of this.troughs) t.setLevel(0.9 * wave(n))
  }

  private rope(): { grip: Haul; helping: readonly THREE.Object3D[] } {
    const { ctx } = this
    const bar = handle(PAINT.gold, 2.7, 1.7)
    const line = new Ropes(2, 0.05, 60, PAINT.crimson)
    const hand = (x: number): THREE.Object3D => {
      const o = new THREE.Object3D()
      o.position.set(x, 0, 0)
      bar.object.add(o)
      return o
    }
    const yard = new THREE.Group()
    yard.add(bar.object, line.mesh)
    ctx.add(yard, 0, CROWN.z, CROWN.top)
    // The rope runs over the wheel of its post up to the reel beside the frog's eye, where the weight hangs.
    const wheel = new THREE.Vector3(CROWN.rope, MASTHEAD.high + 0.3, MASTHEAD.z)
    const reel = new THREE.Vector3(4.44, 6.06, CROWN.frog + 1)
    const end = new THREE.Vector3()
    const grip = ctx.grip({
      id: ID.great,
      stance: (v) => ({ x: CROWN.rope + TOGETHER, z: CROWN.z + haulFrom(v), yaw: 0 }),
      right: hand(TOGETHER + 0.2),
      left: hand(TOGETHER - 0.2),
      effort: 'pull',
      value: 0,
      min: 0,
      max: 1,
      speed: 0.3,
      reach: 2,
      stuff: 'wood',
      weight: 0.9,
      enabled: () => this.k >= this.works.length,
      moved: (v) => {
        bar.object.position.set(CROWN.rope, 1.02, haulFrom(v) - 0.56)
        line.span(0, end.copy(bar.object.position).setY(1.1), wheel, 0.06 * (1 - v))
        line.span(1, wheel, reel, 0.12 * (1 - v))
        this.frog.setOpen(v, smoothstep(0.35, 1, v) * 0.5)
      },
    })
    return { grip, helping: [hand(-TOGETHER + 0.2), hand(-TOGETHER - 0.2)] }
  }

  /** The wicket at the head of the stairs that lead up from a terrace. */
  private door(lay: Lay): (seconds: number) => void {
    const { ctx } = this
    const [x, z, y] = [STAIRS.x * lay.up, lay.z + WALL_Z - 0.55, lay.top + RISE]
    const { prop } = ctx.put(wicket(STAIRS.gap - 0.5), x, z, 0, y)
    const free = ctx.block({ x, z, half: [STAIRS.gap / 2, 0.12], bottom: y - 0.4, top: y + 1.1 })
    let shut = true
    return (seconds) => {
      if (!shut) return
      shut = false
      free()
      const turn = (u: number): void => prop.setOpen(smoothstep(0, 1, u))
      if (seconds === 0) {
        turn(1)
        return
      }
      this.beats.over(seconds, turn)
      ctx.hear('wicket', ctx.at(x, z, y + 0.6), 0.6)
    }
  }

  private deck(lay: Lay, pools: readonly SteppedPool[], below: Lay | undefined, trim: string): GardenTerrace {
    const deck = gardenTerrace({
      half: HALF, front: FRONT, back: BACK, foot: lay.top, drop: RISE, sand: SAND, trim,
      pools: lay.pools.map((x, o) => ({ x, pool: pools[o] as SteppedPool })),
      gaps: [below ? [STAIRS.x * below.up, STAIRS.gap] : [0, PORCH.gap]],
      taps: below?.gates ?? [],
      pours: below ? poursInto(below) : [-7.2, 7.2],
      stones: lay.gates.map((x) => [x + COIL.beside, COIL.z]),
    })
    this.ctx.put(deck, 0, lay.z, 0, lay.top)
    return deck
  }

  private flat(x: number, z: number): { x: number; z: number } {
    const p = this.ctx.at(x, z)
    return { x: p.x, z: p.z }
  }
}

/** How far from the middle of the crown one stands to pull the great rope. */
function haulFrom(value: number): number {
  return 1.4 + 2.5 * value
}
