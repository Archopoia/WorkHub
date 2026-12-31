import * as THREE from 'three'
import { strangerLook, type FigureLook } from '@/engine/figure/look'
import { PAINT } from '@/engine/kit/paint'
import { basin } from '@/engine/kit/works'
import type { Actor } from '@/game/Actor'
import type { Stage, StageBuilder, StageContext } from '@/game/stage'
import { drape, group, piece } from '../shared/scenery'
import { COLORS, RopeArc } from './arc'
import { hingeSpot, ID, MAST, POLE, type Arc } from './layout'
import { act as play, begin, lineOf, over, toCome, type Action, type Form, type State } from './pull'
import { again, lookedAt, pedlarsOf, PRACTICE, stands } from './scene'
import { HINGE, PRACTISING, SAY } from './story'

type Ctx = StageContext<Form, State, Action>

const WORDS = {
  sing: { en: 'Tell Hinge to sing', fr: 'Dire à Charnière de chanter' },
  heave: { en: 'Heave, and ho!', fr: 'Oh, hisse !' },
  colour: { en: 'Everybody has a colour. The balls at a rope show how much each of them brings in there.', fr: 'Chacun a sa couleur. Les boules près d’une corde montrent ce que chacun y ramène.' },
  law: {
    all: { en: 'What they all bring in together lifts it.', fr: 'C’est ce qu’ils ramènent tous ensemble qui le lève.' },
    least: { en: 'It hangs in a ring, and a ring jams: it only rises as far as the weakest rope brings in.', fr: 'Elle tient à un anneau, et un anneau se coince : elle ne monte que d’autant que la corde la plus faible.' },
  },
  low: { en: 'Not enough. Down it comes. Again.', fr: 'Pas assez. Ça redescend. On recommence.' },
  look: {
    nothing: { en: 'Look there: nothing comes in at that rope. Somebody else, perhaps.', fr: 'Regardez là : il ne vient rien à cette corde. Quelqu’un d’autre, peut-être.' },
    little: { en: 'Look there: little comes in at that rope. Somebody else, perhaps.', fr: 'Regardez là : il vient peu à cette corde. Quelqu’un d’autre, peut-être.' },
    hanging: { en: 'That rope hung lowest, and nobody held it.', fr: 'C’est cette corde qui pendait le plus, et personne ne l’a retenue.' },
    left: { en: 'You took somebody away there. Take whoever’s rope is wound round its post.', fr: 'Vous avez pris quelqu’un là. Prenez celui dont la corde est enroulée autour du poteau.' },
  },
  next: { en: 'One sits down, one gets up. The others run back to the work they like. What you have seen still hangs there.', fr: 'L’un s’assied, un autre se lève. Les autres retournent au poste qui leur plaît. Ce qu’on a vu pend toujours.' },
} as const

const GOAL = {
  come: { en: 'Go and see Hinge', fr: 'Allez voir Charnière' },
  place: { en: 'Put everybody where they bring in most, then tell Hinge to sing', fr: 'Placez chacun là où l’équipe ramène le plus, puis dites à Charnière de chanter' },
  help: {
    all: { en: 'Ropes run out: hold the one that hangs lowest', fr: 'Des cordes filent : retenez celle qui pend le plus' },
    least: { en: 'Ropes run out: bring a helper to the one that hangs lowest. Take whoever’s rope is wound round its post', fr: 'Des cordes filent : amenez de l’aide à celle qui pend le plus. Prenez celui dont la corde est enroulée au poteau' },
  },
} as const

/** Seconds before the crew hauls although nobody came to help; after help has come; and to change one's mind once another rope has run out. */
const PATIENCE = { all: 16, least: 24 } as const
const SETTLES = 1.6
const SECOND = { all: 9, least: 14 } as const
/** Goes at the small pole before Hinge moves on anyway. */
const GOES = 3

const look = (rng: Ctx['rng'], who: number): FigureLook => ({ ...strangerLook(rng), garmentColor: COLORS[who % COLORS.length] as string, headColor: COLORS[who % COLORS.length] as string, cape: null, pack: 'none' })

/** A pole that turns about its foot, or a ring that climbs up a pole that stands; at its end a wheel of cloth. */
class Lifted {
  private readonly pole: THREE.Object3D
  private readonly wheel: THREE.Group
  private shown = 0
  want = 0
  open = 0
  private spread = 0

  constructor(ctx: Ctx, arc: Arc, private readonly law: Form['law'], length: number, radius: number) {
    const blades = Array.from({ length: 8 }, (_, i) => {
      const b = drape(radius * 0.55, radius, [PAINT.crimson, PAINT.cream][i % 2] as string)
      b.rotation.set(-Math.PI / 2, 0, 0)
      const arm = new THREE.Group()
      arm.rotation.y = (i / 8) * Math.PI * 2
      arm.add(b)
      return arm
    })
    this.wheel = group(piece(new THREE.TorusGeometry(0.35, 0.12, 8, 16).rotateX(Math.PI / 2), PAINT.gold), ...blades)
    this.pole = group(piece(new THREE.CylinderGeometry(length * 0.012, length * 0.022, length, 10).translate(0, length / 2, 0), PAINT.ochre), this.wheel)
    this.pole.rotation.order = 'YXZ'
    this.pole.rotation.y = ctx.turn(0)
    ctx.add(this.pole, arc.x, arc.z, 0.3)
    ctx.set({ object: piece(new THREE.CylinderGeometry(length * 0.05, length * 0.08, 0.6, 12).translate(0, 0.3, 0), PAINT.slate), solids: [{ x: 0, z: 0, radius: length * 0.08, top: 0.6 }] }, arc.x, arc.z)
    // The rope from the gin to the head follows wherever that goes.
    ctx.onFrame((dt) => {
      this.shown += (this.want - this.shown) * Math.min(1, dt * 1.6)
      this.spread += (this.open - this.spread) * Math.min(1, dt * 1.2)
      const up = law === 'all' ? this.shown : 1
      this.pole.rotation.x = -(1 - up) * 1.36
      this.wheel.position.y = law === 'all' ? length * 0.93 : 0.6 + (length * 0.93 - 0.6) * this.shown
      this.wheel.scale.set(0.16 + 0.84 * this.spread, 1, 0.16 + 0.84 * this.spread)
      this.wheel.rotation.y += dt * this.spread * 0.7
    })
  }

  get standing(): boolean {
    return this.law === 'least'
  }
}

class Mast implements Stage {
  private readonly hinge: Actor
  private readonly arc: RopeArc
  private readonly small: RopeArc
  private readonly mast: Lifted
  private readonly pole: Lifted
  private readonly stair
  /** Hinge has been told to begin. */
  private told = false
  /** People may be changed about; ropes may be helped. */
  private placing: Arc | null = null
  private open: Arc | null = null
  private trial: State

  constructor(private readonly ctx: Ctx) {
    const { form, tale, rng } = ctx
    const { law } = form
    const small = PRACTICE[law]
    this.trial = begin(small)
    const names = pedlarsOf(tale.seed)
    this.mast = new Lifted(ctx, MAST, law, 15, 4.5)
    this.pole = new Lifted(ctx, POLE, law, 5.6, 1.7)
    this.arc = new RopeArc(ctx, {
      arc: MAST, form, names: names.map((p) => p.name), looks: form.can.map((_, who) => look(rng, who)),
      state: () => ctx.state(), act: (a) => ctx.act(a),
      placing: () => this.placing === MAST, singing: () => this.open === MAST,
      waits: (who) => [who % 2 ? 7.6 : -7.6, -13 - who * 1.3],
    })
    this.small = new RopeArc(ctx, {
      arc: POLE, form: small, names: PRACTISING.map((p) => p.name), looks: [4, 5, 3].map((c) => ({ ...look(rng, c) })),
      state: () => this.trial, act: (a) => (this.trial = play(small, this.trial, a, ctx.clock())),
      placing: () => this.placing === POLE, singing: () => this.open === POLE,
      waits: (who) => [6 + who, 14],
    })
    this.stair = Array.from({ length: 6 }, (_, k) => {
      const b = ctx.put(basin({ radius: 1.7, height: 0.5 }), 12 + k * 3.1, -13 - k * 2.6, 0, k * 0.5)
      b.prop.setLevel(0.02)
      return b.prop
    })
    const [hx, hz] = hingeSpot(ctx.known ? MAST : POLE)
    this.hinge = ctx.cast({ id: ID.hinge, name: HINGE, look: { ...strangerLook(rng), headwear: 'brim', headColor: PAINT.navy, garmentColor: PAINT.slate, cape: null }, x: hx, z: hz, face: [0, 40] })
    ctx.ask(this.hinge, { says: WORDS.sing, reach: 2.8, willing: () => this.placing !== null, asked: () => {
      this.told = true
      return 'nod'
    } })
    const [mx, mz] = hingeSpot(MAST)
    ctx.set({ object: piece(new THREE.CylinderGeometry(0.05, 0.08, 2.2, 7).translate(0, 1.1, 0), PAINT.bark), solids: [{ x: 0, z: 0, radius: 0.1, top: 2.2 }] }, mx - 2.6, mz)
    ctx.perch({ x: mx - 2.6, z: mz, y: 2.2 })
    this.arc.sync(true)
    this.small.sync(true)
  }

  private point(arc: Arc): { x: number; z: number; y: number } {
    const [x, z] = hingeSpot(arc)
    return { x, z, y: 2 }
  }

  /** One pull: people are changed about until Hinge is told to sing, then three lines of the song. */
  private async pull(arc: Arc, form: Form, ropes: RopeArc, lifted: Lifted, state: () => State, act: (a: Action) => void, from: number, to: number): Promise<void> {
    const { ctx } = this
    const { story } = ctx
    const { law } = form
    this.told = false
    this.placing = arc
    ctx.lead(this.point(arc), GOAL.place)
    await story.until(() => this.told)
    this.placing = null
    ropes.reset()
    act({ do: 'raise' })
    const { at } = state()
    const rest = form.crews[at]?.rest ?? 1
    ctx.mood('tension')
    for (;;) {
      const line = lineOf(form, state())
      if (!line || state().at !== at) break
      const number = state().line
      ropes.reset()
      ropes.sync()
      ropes.waves()
      void story.say(this.hinge, WORDS.heave, { gesture: 'sweep', tone: 'shout' })
      ctx.lead(null, GOAL.help[law])
      this.open = arc
      const started = ctx.clock()
      await story.until(() => state().help !== null || ctx.clock() - started > PATIENCE[law])
      this.open = null
      await story.wait(state().help ? SETTLES : 0.4)
      if (toCome(line, state())) {
        act({ do: 'slip' })
        ropes.sync()
        ropes.waves()
        this.open = arc
        const first = state().help
        const since = ctx.clock()
        await story.until(() => state().help !== first || ctx.clock() - since > SECOND[law])
        this.open = null
        await story.wait(state().help !== first ? SETTLES : 0.3)
      }
      ropes.heave()
      act({ do: 'heave' })
      const log = state().logs[at]
      lifted.want = from + (to - from) * Math.min(0.96, (log?.rise ?? 0) / rest)
      await story.wait(1.8)
      if (state().at !== at || state().line === number || !lineOf(form, state())) break
    }
    ctx.mood('work')
    ropes.reset()
    ropes.sync()
  }

  async play(): Promise<void> {
    const { ctx, hinge } = this
    const { story, form } = ctx
    const { law } = form
    if (ctx.known) {
      this.pole.want = this.pole.open = 1
      await story.until(() => ctx.near(...hingeSpot(MAST), 12))
      void story.say(hinge, SAY.again[law])
    } else await this.practice()

    for (let k = 0; k < form.crews.length; k++) {
      const n = form.crews.length
      await this.pull(MAST, form, this.arc, this.mast, () => ctx.state(), (a) => ctx.act(a), k / n, (k + 1) / n)
      // The queue pushes what is missing, for everybody and without a word about it.
      this.mast.want = (k + 1) / n
      ctx.hear('knock', ctx.at(MAST.x, MAST.z, 1), 1)
      if (k + 1 < n) void story.say(hinge, k === 0 ? WORDS.next : WORDS.heave)
      await story.wait(2)
    }
    await story.until(() => over(form, ctx.state()))
    await this.end()
  }

  private async practice(): Promise<void> {
    const { ctx, hinge } = this
    const { story, form } = ctx
    const { law } = form
    const small = PRACTICE[law]
    const [x, z] = hingeSpot(POLE)
    ctx.lead({ x, z, y: 2 }, GOAL.come)
    await story.until(() => ctx.near(x, z, 7))
    await story.say(hinge, SAY.hail[law], { gesture: 'wave' })
    await story.say(hinge, SAY.small)
    void (async () => {
      await story.say(hinge, WORDS.colour, { gesture: 'point' })
      await story.say(hinge, WORDS.law[law])
    })().catch(() => {})
    let up = false
    for (let go = 0; go < GOES && !up; go++) {
      await this.pull(POLE, small, this.small, this.pole, () => this.trial, (a) => (this.trial = play(small, this.trial, a, ctx.clock())), 0, 1)
      up = stands(small, this.trial)
      if (up) break
      const why = lookedAt(small, this.trial)
      this.pole.want = 0
      await story.say(hinge, WORDS.low, { gesture: 'shrug' })
      if (why) {
        const [wx, wz] = [POLE.x + Math.sin(POLE.angles[why.work] as number) * POLE.worker, POLE.z + Math.cos(POLE.angles[why.work] as number) * POLE.worker]
        await story.say(hinge, WORDS.look[why.why], { gesture: 'point', to: () => ctx.at(wx, wz, 1.2) })
      }
      if (go + 1 < GOES) this.trial = again(small, this.trial)
      this.small.sync()
    }
    this.pole.want = this.pole.open = 1
    if (!up) await story.say(hinge, SAY.letMe)
    ctx.proven(up)
    void story.say(hinge, SAY.up, { gesture: 'cheer' })
    const [mx, mz] = hingeSpot(MAST)
    const p = ctx.at(mx, mz)
    const side = ctx.at(-9, 20)
    ctx.lead({ at: () => new THREE.Vector3(hinge.position.x, hinge.position.y + 2, hinge.position.z) }, GOAL.come)
    await hinge.walkTo([{ x: side.x, z: side.z }, { x: p.x, z: p.z }], 3.6)
    hinge.face(ctx.at(MAST.x, MAST.z))
  }

  private async end(): Promise<void> {
    const { ctx, hinge } = this
    const { story, form } = ctx
    ctx.lead(null)
    this.mast.want = 1
    story.glance(MAST.x, MAST.z, 9, 6)
    await story.wait(2.4)
    this.mast.open = 1
    ctx.mood('wonder')
    ctx.hear('sail', ctx.at(MAST.x, MAST.z, 10), 1)
    const from = ctx.clock()
    ctx.onFrame(() => this.stair.forEach((b, k) => b.setLevel(Math.min(1, Math.max(0.02, (ctx.clock() - from - k * 0.8) / 2)))))
    ctx.bloom(14, -18, 26, 0.9)
    ctx.pigment(3, 6, 1)
    await story.say(hinge, SAY.stands[form.law], { gesture: 'cheer' })
    await story.wait(3)
  }

  awake(): void {
    this.mast.want = this.mast.open = this.pole.want = this.pole.open = 1
    for (const b of this.stair) b.setLevel(1)
    this.ctx.bloom(14, -18, 26, 0.9)
  }
}

export const build: StageBuilder<Form, State, Action> = (ctx) => new Mast(ctx)
