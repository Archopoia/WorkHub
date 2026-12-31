import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { strangerLook } from '@/engine/figure/look'
import { bellPost, bench, bookStack, jar, lanternPost, scrollRack } from '@/engine/kit/furnishing'
import { PAINT } from '@/engine/kit/paint'
import { basin, channel, valve } from '@/engine/kit/works'
import type { Actor } from '@/game/Actor'
import type { ConsoleHandle, SheetHandle, StageBuilder } from '@/game/stage'
import { trBoth } from '@/i18n/text'
import { Bay, DEPTH } from './Bay'
import type { NotebookProps } from './Notebook'
import { blankPlan, flow, NOTCHES, reached, STEER_ROUNDS, truePlan, TRY_ROUNDS, type Action, type Form, type Own, type Plan, type Round, type State } from './rules'
import { BASINS, KEEPERS, LEVERS, PURPOSES, SAY } from './story'

const RING = 8.4
const COLORS = [PAINT.lavender, PAINT.coral, PAINT.jade, PAINT.gold, PAINT.azure]

/** The hall of engines: one small bay to learn on, the others to bring back to life. */
export const build: StageBuilder<Form, State, Action> = (ctx) => {
  const { form, story, tale, sound } = ctx
  const keeperStory = KEEPERS[tale.seed % KEEPERS.length]!
  const purposes = createRng(tale.seed).fork('purposes').shuffle(PURPOSES).slice(0, form.engines.length)

  // The place ---------------------------------------------------------------------------
  const count = form.engines.length + 1
  const span = Math.min(68, 236 / (count - 1)) * (count - 1)
  const bays = [form.lesson, ...form.engines].map((e, i) => {
    const a = THREE.MathUtils.degToRad(span / 2 - (i * span) / (count - 1))
    return new Bay(ctx, e, Math.sin(a) * RING, -Math.cos(a) * RING, -a, COLORS[i % COLORS.length]!)
  })
  const pool = ctx.put(basin({ radius: 1.9 }), 0, 0)
  const wheel = ctx.put(valve({ radius: 0.62, color: PAINT.crimson }), 0, 2.9)
  const away = [0, 1, 2].map((k) => ctx.put(channel({ length: 6, width: 1, seed: 20 + k }), 2.3, 5 + k * 6))
  const bell = ctx.put(bellPost(), -2.6, 2.6, 0.5)
  // Furniture stands against the wall on both sides of the entrance, out of every bay's view.
  const against = (degrees: number, r: number): [number, number, number] => {
    const a = THREE.MathUtils.degToRad(degrees)
    return [Math.sin(a) * r, -Math.cos(a) * r, -a]
  }
  ctx.put(scrollRack({ seed: 3 }), ...against(122, 11.1))
  ctx.put(bookStack({ seed: 5 }), ...against(133, 10.4))
  ctx.put(bench(), ...against(-124, 10.6))
  ctx.put(jar({ shape: 'round', color: PAINT.azure }), ...against(-136, 10.9))
  for (const side of [-1, 1]) ctx.put(lanternPost({ on: true }), side * 3.9, 10.4)

  let filled = 0
  let poolWanted = 0
  let turned = 0
  let out = 0
  let outWanted = 0
  ctx.onFrame((dt) => {
    filled += (poolWanted - filled) * (1 - Math.exp(-0.9 * dt))
    pool.prop.setLevel(filled)
    out += (outWanted - out) * (1 - Math.exp(-0.7 * dt))
    away.forEach((c, k) => c.prop.setFlow(Math.max(0, Math.min(1, out * 1.6 - k * 0.28))))
    wheel.prop.setAngle(turned)
  })

  const keeper = ctx.cast({ id: keeperStory.id, name: keeperStory.name, look: strangerLook(createRng(keeperStory.id)), x: -1.9, z: 4.4, face: [0, 12] })

  // Helpers -----------------------------------------------------------------------------
  const leverName = (j: number): { lever: (typeof LEVERS)[number]['name'] } => ({ lever: LEVERS[j]!.name })
  const basinName = (o: number): { basin: (typeof BASINS)[number]['name'] } => ({ basin: BASINS[o]!.name })

  const ring = async (bay: Bay, before: readonly number[], after: readonly number[]): Promise<void> => {
    bell.prop.ring()
    sound.play('bell', { x: bell.object.position.x, z: bell.object.position.z })
    keeper.gesture('work')
    bay.hideChange()
    await story.wait(0.45)
    bay.setLevel(after, 1.5)
    sound.play('pour', { x: ctx.at(bay.x, bay.z).x, z: ctx.at(bay.x, bay.z).z, strength: 0.7 })
    await story.wait(1.55)
    bay.showChange(before, after)
  }

  const shotOf = (bay: Bay): { from: [number, number, number]; to: [number, number, number]; fov: number; ease: number } => {
    const [fx, fz] = bay.spot(1.15, 5.7)
    const [tx, tz] = bay.spot(0, -0.9)
    return { from: [fx, 4.15, fz], to: [tx, 1.42, tz], fov: 43, ease: 1 }
  }
  const standAt = (bay: Bay, j: number): { x: number; z: number; face: [number, number] } => {
    const [x, z] = bay.spot(bay.leverX(j) - 0.16, DEPTH.person)
    const [fx, fz] = bay.spot(bay.leverX(j) - 0.16, DEPTH.columns)
    return { x, z, face: [fx, fz] }
  }
  const besides = async (bay: Bay): Promise<void> => {
    const [x, z] = bay.spot(-2.55, 1.5)
    const [fx, fz] = bay.spot(0, -1)
    const w = ctx.at(x, z)
    await keeper.walkTo({ x: w.x, z: w.z })
    keeper.face(ctx.at(fx, fz))
  }

  /** Hands on one engine: keeps levers, notebook and buttons in step with one another. */
  const open = (bay: Bay, plan: () => Plan, rounds: () => Round[], edit: NotebookProps['edit'], start?: number[]): Hands => new Hands(ctx, bay, plan, rounds, edit, shotOf(bay), (j) => standAt(bay, j), start)

  // The lesson --------------------------------------------------------------------------
  const learnTogether = async (bay: Bay): Promise<void> => {
    const e = bay.engine
    let level = e.start.slice()
    let plan = blankPlan(e)
    const rounds: Round[] = []
    const desk = open(bay, () => plan, () => rounds, {
      pipe: (o, j, sign) => {
        plan = { ...plan, pipe: plan.pipe.map((row, i) => (i === o ? row.map((v, k) => (k === j ? sign : v)) : row)) }
        desk.refresh()
      },
      own: (o, own) => {
        plan = { ...plan, own: plan.own.map((v, i) => (i === o ? own : v)) }
        desk.refresh()
      },
      join: () => {},
    })
    const stroke = async (wanted: readonly number[], hint: () => Promise<void>): Promise<void> => {
      for (;;) {
        await desk.pressed('ring')
        if (desk.levers.every((u, j) => Math.abs(u) === Math.abs(wanted[j] as number))) break
        await hint()
      }
      const after = flow(e, level, desk.levers)
      rounds.push({ levers: desk.levers.slice(), before: level, after })
      await ring(bay, level, after)
      level = after
      desk.refresh()
    }
    const truth = truePlan(e)
    const order = [0, 1].map((o) => ({ o, j: (truth.pipe[o] as number[]).findIndex((v) => v !== 0) })).sort((a, b) => a.o - b.o)
    for (const [n, { o, j }] of order.entries()) {
      story.bark(keeper, trBoth(n === 0 ? SAY.lessonOne : SAY.lessonOther, leverName(j)), 60)
      await stroke([0, 1].map((k) => (k === j ? NOTCHES : 0)), async () => story.bark(keeper, trBoth(SAY.notYet, leverName(j)), 6))
      story.bark(keeper, trBoth(SAY.lessonDraw, basinName(o)), 60)
      await story.until(() => plan.pipe[o]?.[j] === truth.pipe[o]?.[j])
      sound.play('chalk')
    }
    story.bark(keeper, SAY.lessonWait, 60)
    await stroke([0, 0], async () => story.bark(keeper, SAY.notStill, 6))
    const leaking = truth.own.indexOf('leaks')
    story.bark(keeper, trBoth(SAY.lessonLeak, basinName(leaking)), 60)
    await story.until(() => plan.own[leaking] === 'leaks')
    sound.play('chalk')
    desk.close()
    bay.hideChange()
    bay.reveal()
    await story.say(keeper, SAY.lessonDone, { gesture: 'point' })
    bay.release(0.5)
  }

  // One engine --------------------------------------------------------------------------
  const work = async (bay: Bay, index: number): Promise<void> => {
    const e = bay.engine
    const log = (): State['logs'][number] => ctx.state().logs[index]!
    await story.say(keeper, purposes[index]!.intro)
    const desk = open(bay, () => log().plan, () => log().tries, {
      pipe: (o, j, sign) => {
        ctx.act({ do: 'pipe', basin: o, lever: j, sign })
        sound.play('chalk')
        desk.refresh()
      },
      own: (o, own: Own) => {
        ctx.act({ do: 'own', basin: o, own })
        sound.play('chalk')
        desk.refresh()
      },
      join: (from, to, on) => {
        ctx.act({ do: 'join', from, to, on })
        sound.play('chalk')
        desk.refresh()
      },
    })
    desk.offer('try')
    for (;;) {
      const action = await desk.pressed('ring', 'settle', 'plan')
      if (action === 'settle') {
        const s = ctx.act({ do: 'settle' })
        bay.hideChange()
        bay.setLevel(s.level, 0.9)
        sound.play('pour', { strength: 0.4 })
        continue
      }
      if (action === 'plan') {
        const seals = await story.seal(SAY.sure)
        ctx.act({ do: 'plan', seals })
        break
      }
      if (log().tries.length >= TRY_ROUNDS) {
        story.bark(keeper, SAY.empty)
        continue
      }
      const before = ctx.state().level
      const s = ctx.act({ do: 'ring', levers: desk.levers.slice() })
      desk.busy(true)
      await ring(bay, before, s.level)
      desk.busy(false)
      if (log().tries.length === TRY_ROUNDS - 2) story.bark(keeper, SAY.low)
      if (log().tries.length === TRY_ROUNDS) story.bark(keeper, SAY.empty)
    }

    bay.hideChange()
    story.bark(keeper, SAY.reveal)
    keeper.gesture('work')
    desk.rest()
    bay.setLevel(ctx.state().level, 1.2)
    await story.wait(0.7)
    bay.reveal()
    sound.play('sand')
    await story.wait(1.7)
    desk.truth(truePlan(e))
    bay.ribbons(true)
    story.bark(keeper, index === 0 ? SAY.steer : SAY.steerAgain, 9)
    desk.offer('steer', STEER_ROUNDS)
    while (log().ended === null) {
      await desk.pressed('ring')
      const before = ctx.state().level
      const s = ctx.act({ do: 'ring', levers: desk.levers.slice() })
      desk.busy(true)
      await ring(bay, before, s.level)
      desk.offer('steer', STEER_ROUNDS - log().steering.length)
      desk.busy(false)
    }
    const { level } = ctx.state()
    const there = reached(e, level)
    await story.wait(0.5)
    desk.close()
    bay.hideChange()
    if (!there) bay.setLevel(e.target, 1.6)
    sound.play(there ? 'confirm' : 'valve')
    await story.say(keeper, there ? SAY.there : SAY.near, { gesture: there ? 'cheer' : 'work' })
    bay.release(1)
    poolWanted = (index + 1) / form.engines.length
    ctx.bloom(bay.x, bay.z, 4.5, 0.6)
    ctx.pigment(...bay.spot(2.1, 2.4))
    ctx.act({ do: 'next' })
    await story.say(keeper, purposes[index]!.thanks)
  }

  // The whole visit ---------------------------------------------------------------------
  const greet = async (k: Actor): Promise<void> => {
    let greeted = false
    ctx.interact({ id: 'keeper', x: -1.9, z: 4.4, y: 1.5, label: SAY.talk, kind: 'talk', reach: 3.2, enabled: () => !greeted, use: () => (greeted = true), priority: 2 })
    await story.until(() => ctx.player.shown.distanceTo(k.position) < 17)
    story.bark(k, keeperStory.hail)
    k.gesture('wave')
    await story.until(() => greeted)
    story.frame(k)
    await story.say(k, keeperStory.opening[0])
    await story.say(k, keeperStory.opening[1])
    await story.say(k, keeperStory.opening[2], { gesture: 'point' })
    story.look(null)
  }

  const stepUp = async (bay: Bay): Promise<void> => {
    const [x, z] = bay.spot(0, DEPTH.person)
    let ready = false
    const gone = ctx.interact({ id: `bay${bays.indexOf(bay)}`, x, z, y: 1.5, label: SAY.stepUp, kind: 'hand', reach: 2.4, enabled: () => !ready, use: () => (ready = true), priority: 1 })
    const walking = besides(bay)
    const tag = ctx.tag(() => ctx.at(x, z, 2.3), SAY.stepUp, 'goal')
    await story.until(() => ready)
    tag.remove()
    gone()
    await walking
  }

  return {
    play: async () => {
      await greet(keeper)
      sound.mood('work')
      await stepUp(bays[0]!)
      await learnTogether(bays[0]!)
      for (let i = 0; i < form.engines.length; i++) {
        const bay = bays[i + 1]!
        if (i > 0) story.bark(keeper, SAY.next)
        await stepUp(bay)
        await work(bay, i)
      }
      const w = ctx.at(-1.6, 4.4)
      await keeper.walkTo({ x: w.x, z: w.z })
      keeper.face(() => ctx.player.shown)
      keeper.curious = true
      await story.say(keeper, keeperStory.closing[0], { gesture: 'think' })
      await story.say(keeper, keeperStory.closing[1], { gesture: 'point' })
      let pulled = false
      const gone = ctx.interact({ id: 'wheel', x: 0, z: 3.1, y: 1.4, label: SAY.wheel, kind: 'hand', reach: 2.6, enabled: () => !pulled, stand: [0, 3.75], use: () => (pulled = true), priority: 3 })
      await story.until(() => pulled)
      gone()
      sound.mood('wonder')
      story.look({ from: [-4.2, 4.6, 13.5], to: [1.2, 0.8, 3], fov: 52, ease: 1.4 })
      ctx.stand(0, 3.72, [0, 0])
      ctx.hands(wheel.prop.grips.right, wheel.prop.grips.left)
      sound.play('valve')
      const stop = ctx.onFrame((dt) => (turned = Math.min(Math.PI * 1.5, turned + dt * 1.5)))
      await story.wait(1.4)
      outWanted = 1
      sound.play('water', { strength: 1 })
      ctx.bloom(2.3, 12, 11, 0.85)
      ctx.bloom(0, 0, 9, 0.6)
      await story.wait(3.4)
      stop()
      ctx.hands(null)
      story.look(null)
    },
    awake: () => {
      for (const b of bays) {
        b.reveal()
        b.release(1)
      }
      poolWanted = 1
      outWanted = 1
      turned = Math.PI * 1.5
    },
  }
}

/** The player's hands on one engine. */
class Hands {
  readonly levers: number[]
  private readonly handle: ConsoleHandle
  private readonly page: SheetHandle
  private selected = 0
  private mode: 'lesson' | 'try' | 'steer' = 'lesson'
  private laid: Plan | null = null
  private left = 0
  private working = false

  constructor(
    private readonly ctx: Parameters<StageBuilder<Form, State, Action>>[0],
    private readonly bay: Bay,
    private readonly plan: () => Plan,
    private readonly rounds: () => Round[],
    private edit: NotebookProps['edit'],
    shot: { from: [number, number, number]; to: [number, number, number]; fov: number; ease: number },
    private readonly stand: (j: number) => { x: number; z: number; face: [number, number] },
    start?: number[],
  ) {
    this.levers = start ?? Array.from({ length: bay.engine.levers }, () => 0)
    this.page = ctx.story.sheet({ id: 'cistern', kind: 'cistern-notebook', title: SAY.notebook, dock: 'side', closable: false, props: this.pageProps() as unknown as Record<string, unknown> })
    this.handle = ctx.console({ ...this.controls(), actions: this.actions(), hint: SAY.hintTry, shot, stand: stand(0) })
    this.grab(0)
  }

  /** Waits for one of the buttons; moves levers meanwhile. */
  async pressed(...ids: string[]): Promise<string> {
    for (;;) {
      const event = await this.handle.next()
      if (event.kind === 'control') {
        const j = Number(event.id.slice(5))
        if (this.levers[j] !== event.value) this.ctx.sound.play('lever', { strength: 0.6 })
        this.levers[j] = event.value
        this.bay.setLever(j, event.value)
        this.grab(j)
      } else if (event.kind === 'action' && !this.working && ids.includes(event.id)) return event.id
    }
  }

  offer(mode: 'try' | 'steer', left = 0): void {
    this.mode = mode
    this.left = left
    if (mode === 'steer') this.edit = null
    this.refresh()
  }

  busy(on: boolean): void {
    this.working = on
    this.refresh()
  }

  /** Puts every lever back in the middle. */
  rest(): void {
    this.levers.fill(0)
    this.levers.forEach((_, j) => this.bay.setLever(j, 0))
    this.handle.update(this.controls())
  }

  /** Shows the builders' plan next to the player's own. */
  truth(truth: Plan): void {
    this.laid = truth
    this.refresh()
  }

  refresh(): void {
    this.page.update(this.pageProps() as unknown as Record<string, unknown>)
    this.handle.update({ ...this.controls(), actions: this.actions(), hint: this.mode === 'steer' ? trBoth({ en: '{hint} {n} left.', fr: '{hint} Encore {n}.' }, { hint: SAY.hintSteer, n: this.left }) : SAY.hintTry })
  }

  close(): void {
    this.handle.close()
    this.page.close()
  }

  private grab(j: number): void {
    if (j !== this.selected) {
      this.selected = j
      this.handle.update({ stand: this.stand(j) })
    }
    this.ctx.hands(this.bay.levers[j]!.prop.grips.right, this.bay.levers[j]!.prop.grips.left)
  }

  private controls(): Pick<Parameters<ConsoleHandle['update']>[0], 'controls'> {
    return {
      controls: this.levers.map((value, j) => ({
        id: `lever${j}`,
        at: this.bay.leverPoint(j),
        label: LEVERS[j]!.name,
        emblem: LEVERS[j]!.emblem,
        value,
        min: -NOTCHES,
        max: NOTCHES,
        step: 1,
        show: (v: number) => ({ en: v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0', fr: v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0' }),
      })),
    }
  }

  private actions(): NonNullable<Parameters<ConsoleHandle['update']>[0]['actions']> {
    const ring = { id: 'ring', label: SAY.ring, primary: true, disabled: this.working }
    if (this.mode !== 'try') return [ring]
    return [ring, { id: 'settle', label: SAY.settle, key: 'mark' as const, disabled: this.working }, { id: 'plan', label: SAY.planDone, disabled: this.working }]
  }

  private pageProps(): NotebookProps {
    const { levers, basins } = this.bay.engine
    return { engine: { levers, basins }, plan: this.plan(), truth: this.laid, rounds: this.rounds(), edit: this.edit }
  }
}
