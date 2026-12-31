import * as THREE from 'three'
import { strangerLook } from '@/engine/figure/look'
import { barrel, bunting, campfire, lantern, tent } from '@/engine/kit/furnishing'
import { PAINT } from '@/engine/kit/paint'
import { basin } from '@/engine/kit/works'
import type { Actor } from '@/game/Actor'
import type { Haul } from '@/game/hands/Haul'
import type { Item } from '@/game/hands/Item'
import type { Stage, StageBuilder, StageContext } from '@/game/stage'
import { trBoth, type Text } from '@/i18n/text'
import { drape, group, lets, piece, pullRope, put, spotOf } from '../shared/scenery'
import { forkedStick, loadOf, lying, trunk } from './goods'
import { APART, BEHIND, frameOf, HAUL, ID, PERSON, personSpot, POST, ROPE, sign, stickSpot, THING, thingSpot, TRUNK } from './layout'
import { LAMPS, SIDES, type Action, type Form, type Person, type Side, type State } from './rules'
import { amiss, castOf, PRACTICE, proofOf, reach, roundOf, walkOn } from './scene'
import { BESIDE, ENDING, KETTLE, NEIGHBOURS, OPENING, PEOPLE, SNUFFER } from './story'

type Ctx = StageContext<Form, State, Action>

const SAY = {
  hoist: { en: 'Hoist the lantern', fr: 'Hisser la lanterne' },
  ask: { en: 'Touch their sleeve', fr: 'Toucher sa manche' },
  stick: { en: 'Take the stick', fr: 'Prendre le bâton' },
  trunk: { en: 'Haul the trunk away', fr: 'Tirer la malle plus loin' },
  sit: { en: 'Sit down', fr: 'S’asseoir' },
  ready: { en: 'Say you are done', fr: 'Dire que c’est fait' },
  seeFine: { en: 'I touch their sleeve. They let go, it stays. All is well here.', fr: 'Je touche sa manche. La personne lâche, cela tient. Ici, tout va bien.' },
  seeStuck: [
    { en: 'And here it comes down. This one needs a stick.', fr: 'Et là, ça descend. Ici, il faut un bâton.' },
    { en: 'And this one bumps into the trunk. It has to go.', fr: 'Et là, ça cogne contre la malle. Il faut l’enlever.' },
  ],
  fell: [
    { en: 'The wind has knocked the sticks about again. Now you. Tell me when you are done.', fr: 'Le vent a encore renversé les bâtons. À vous. Dites-moi quand c’est fait.' },
    { en: 'The trunks have slid again. Now you. Tell me when you are done.', fr: 'Les malles ont encore glissé. À vous. Dites-moi quand c’est fait.' },
  ],
  missing: { en: '{name} is still stuck.', fr: '{name} est toujours en difficulté.' },
  needless: { en: '{name} was fine already.', fr: '{name} n’avait besoin de rien.' },
  right: { en: 'That is it.', fr: 'C’est ça.' },
  on: { en: 'I run ahead and light the next lantern. You pull.', fr: 'Je cours allumer la lanterne suivante. Vous tirez.' },
  hey: { en: 'Hey-oh!', fr: 'Ohé !' },
} as const

const GOAL = {
  first: { en: 'Go to the first lantern and pull its rope', fr: 'Allez à la première lanterne et tirez sa corde' },
  watch: { en: 'Watch what Snuffer does', fr: 'Regardez faire Éteignoir' },
  practise: [
    { en: 'Give a stick to whoever has none, then tell Snuffer', fr: 'Donnez un bâton à qui n’en a pas, puis dites-le à Éteignoir' },
    { en: 'Clear the way for whoever a trunk blocks, then tell Snuffer', fr: 'Écartez la malle qui bloque quelqu’un, puis dites-le à Éteignoir' },
  ],
  lamp: [
    { en: 'Help only those who are stuck, then hoist the next lantern', fr: 'N’aidez que les gens en difficulté, puis hissez la lanterne suivante' },
    { en: 'Clear the way only for those who are stuck, then hoist the next lantern', fr: 'Ne dégagez que les gens bloqués, puis hissez la lanterne suivante' },
  ],
  last: { en: 'When you are done here, take the last place on the bench', fr: 'Quand vous avez fini ici, prenez la dernière place sur le banc' },
} as const

/** Seconds nobody does anything before the camp goes on by itself. */
const PATIENCE = 100
/** Seconds of having a thing in view before it counts as seen. */
const SEEN = 1.5
/** Overhead, where the hands close. */
const HIGH = 1.95

/** Somebody with both hands full, what they hold, and what would help them. */
class Bearer {
  readonly who: Actor
  private readonly load: THREE.Object3D
  private readonly prop = forkedStick()
  private readonly extra: THREE.Object3D[] = []
  /** How far it has come down, 0 to 1, and how far it wants to. */
  private low = 0
  private sinks = 0
  /** Along the line on which somebody carries their load. */
  private along = 0
  private busy = false
  helped = false
  gone = false
  private person: Person

  constructor(
    private readonly ctx: Ctx,
    private readonly lamp: number,
    readonly side: Side,
    person: Person,
    name: Text,
    private readonly act: { open(): boolean; ask(): void; hand(): void },
  ) {
    this.person = person
    const { family } = ctx.form
    const f = frameOf(lamp)
    const s = sign(side)
    const [x, z] = personSpot(lamp, side)
    const [fx, fz] = spotOf(f, ROPE, s * APART)
    this.who = ctx.cast({ id: ID.person(lamp, side), name, look: { ...strangerLook(ctx.rng), cape: null, pack: 'none' }, x, z, face: [fx, fz] })
    this.load = loadOf(family, person.what)
    this.load.rotation.y = ctx.turn(f.a)
    ctx.add(this.load, x, z, HIGH)
    ctx.ask(this.who, {
      says: SAY.ask, busy: true, reach: 2,
      willing: () => act.open() && !this.helped,
      asked: () => {
        act.ask()
        if (!this.busy) lets(() => this.shows())
        return null
      },
    })
    if (family === 0) this.withStick(f.a)
    else this.withTrunk(f.a)
    ctx.onFrame((dt) => this.frame(dt))
    if (person.calls)
      lets(async () => {
        for (;;) {
          await ctx.story.wait(7 + ctx.rng.next() * 6)
          if (!act.open() || this.helped || this.busy || !ctx.near(x, z, 14)) continue
          this.who.gesture('footwave')
          await ctx.story.say(this.who, SAY.hey, { tone: 'shout' })
        }
      })
    if (family === 1 && person.view === 'open') lets(() => this.paces())
  }

  private withStick(a: number): void {
    const { ctx, lamp, side, person } = this
    const s = sign(side)
    const f = frameOf(lamp)
    // The end of the load that points to the middle rests on the stick, or on nothing.
    const [px, pz] = spotOf(f, PERSON, s * (APART - 0.75))
    ctx.add(this.prop, px, pz)
    this.prop.visible = person.stuck === false
    for (const out of person.view === 'open' ? [] : person.view === 'turned' ? [0.4] : [0.4, -0.4]) {
      const cloth = drape(0.95, HIGH - 0.02, PAINT.lavender)
      cloth.rotation.y = ctx.turn(a)
      const [cx, cz] = spotOf(f, PERSON + out, s * (APART - 0.75))
      ctx.add(cloth, cx, cz, HIGH)
      this.extra.push(cloth)
    }
    const [lx, lz] = stickSpot(lamp, side)
    const loose = forkedStick()
    this.loose = ctx.item({ id: ID.stick(lamp, side), kind: `stick${lamp}`, says: SAY.stick, object: loose, carry: 'shoulder', radius: 0.12, height: 1.8, stuff: 'wood', weight: 0.2, x: lx, z: lz, enabled: () => loose.visible && this.act.open() })
    ctx.receiver(this.who, (it) => it.kind === `stick${lamp}` && this.act.open() && !this.helped, (it) => {
      it.object.visible = false
      this.help()
    })
  }

  private withTrunk(a: number): void {
    const { ctx, lamp, side, person } = this
    const s = sign(side)
    const f = frameOf(lamp)
    // In the way, beside it, or so near that it could be either.
    const off = (): number => (person.view === 'covered' ? 0.75 : this.person.stuck ? 0 : 1.15)
    const chest = trunk()
    chest.rotation.y = ctx.turn(a)
    const handle = [0.18, -0.18].map((x) => put(new THREE.Object3D(), x, 0.86, -0.4))
    chest.add(...handle)
    const at = (v: number): [number, number] => spotOf(f, PERSON - off() - v, s * (APART + TRUNK))
    ctx.add(chest, ...at(0))
    this.chest = ctx.grip({
      id: ID.trunk(lamp, side), says: SAY.trunk, right: handle[0] as THREE.Object3D, left: handle[1] as THREE.Object3D, effort: 'pull', value: 0, min: 0, max: 1.6, notches: [0, 1.6], speed: 1, stuff: 'wood', weight: 0.5,
      enabled: () => this.act.open() && !this.helped,
      stance: (v) => {
        const [x, z] = spotOf(f, PERSON - off() - v - 0.95, s * (APART + TRUNK))
        return { x, z, yaw: a + Math.PI }
      },
      moved: (v) => {
        const [x, z] = at(v)
        chest.position.copy(ctx.at(x, z))
      },
      arrived: (v, by) => {
        if (v > 1 && by === ctx.player && !this.helped) this.help()
      },
    })
    if (person.view === 'turned') {
      const sheet = drape(2.2, 1.25, PAINT.lavender)
      sheet.rotation.y = ctx.turn(a)
      const [x, z] = spotOf(f, PERSON + 0.75, s * (APART + TRUNK))
      ctx.add(sheet, x, z, 1.25)
      const line = piece(new THREE.CylinderGeometry(0.02, 0.02, 2.4, 6).rotateZ(Math.PI / 2), PAINT.bark)
      line.rotation.y = ctx.turn(a)
      ctx.add(line, x, z, 1.27)
    }
  }

  /** The loose stick beside them, for the practice to lay back. */
  loose: Item | null = null

  /** The practice deals again. */
  reset(person: Person): void {
    this.person = person
    this.helped = false
    this.prop.visible = this.ctx.form.family === 0 && !person.stuck
    this.chest?.set(0)
    lets(() => this.goes(APART))
  }
  private chest: Haul | null = null

  get spec(): Person {
    return this.person
  }

  private help(): void {
    const { ctx } = this
    this.helped = true
    this.act.hand()
    this.prop.visible = ctx.form.family === 0
    this.sinks = 0
    lets(async () => {
      if (ctx.form.family === 1) await this.goes(APART + TRUNK * 2)
      this.who.gesture('nod')
    })
  }

  /** Lets go for a moment, or sets off once more: whoever watches sees how it is. */
  async shows(): Promise<void> {
    const { ctx, person } = this
    const { story, form } = ctx
    this.busy = true
    if (form.family === 0) {
      this.who.gesture('open')
      this.sinks = person.stuck ? 1 : 0
      ctx.hear(person.stuck ? 'murmur-no' : 'murmur-yes', this.who.position, 0.5)
      await story.wait(1.8)
      this.sinks = 0
      await story.wait(0.5)
    } else await this.tries()
    this.busy = false
  }

  /** There and back, or as far as the trunk. */
  private async tries(): Promise<void> {
    const { story } = this.ctx
    if (this.person.stuck && !this.helped) {
      await this.goes(APART + TRUNK - 0.75)
      this.ctx.contact(this.who.position, { weight: 0.2, stuff: 'wood' })
      this.who.gesture('bow')
      await story.wait(1.2)
    } else await this.goes(APART + TRUNK * 2)
    if (!this.helped) await this.goes(APART)
  }

  private async goes(to: number): Promise<void> {
    const f = frameOf(this.lamp)
    const [x, z] = spotOf(f, PERSON, sign(this.side) * to)
    const p = this.ctx.at(x, z)
    await this.who.walkTo({ x: p.x, z: p.z }, 1.4, 0.35)
  }

  private async paces(): Promise<void> {
    const { story } = this.ctx
    for (;;) {
      await story.wait(1.6)
      if (this.busy || this.helped || this.gone || !this.act.open()) continue
      this.busy = true
      await this.tries()
      this.busy = false
    }
  }

  private frame(dt: number): void {
    const { ctx, who } = this
    if (this.gone) return
    this.low += (this.sinks - this.low) * Math.min(1, dt * 6)
    const p = who.shown
    if (ctx.form.family === 0) {
      this.load.position.y = p.y + HIGH - 0.42 * this.low
      if (!this.helped && !this.busy) this.hold('raise')
    } else {
      const yaw = who.shownYaw
      this.load.position.set(p.x - Math.sin(yaw) * -0.42, p.y + 1.15, p.z - Math.cos(yaw) * 0.42)
      this.load.rotation.y = -yaw
      if (!this.helped) this.hold('carry')
    }
  }

  private held = ''
  private hold(gesture: 'raise' | 'carry'): void {
    this.along += 1
    if (this.held === gesture && this.along % 60) return
    this.held = gesture
    this.who.gesture(gesture, true)
  }

  /** Their evening under the lamp is over: whatever they held is put down, and they go and sit. */
  leaves(): void {
    this.gone = true
    this.load.position.y = this.who.shown.y + (this.ctx.form.family === 0 ? 0.35 : 0.2)
    this.prop.visible = false
    for (const e of this.extra) e.visible = false
  }
}

class Camp implements Stage {
  private readonly bearers: Bearer[][]
  private readonly road: Bearer[]
  private readonly lanterns: THREE.Object3D[] = []
  private readonly bench = new THREE.Group()
  private readonly cushions: THREE.Object3D[]
  private readonly cork: THREE.Object3D
  private readonly pool
  private readonly snuffer: Actor
  private readonly kettle: Actor
  private seated = 0
  private tilt = 0
  /** Which lamp may be hoisted now; −1 is the one on the road. */
  private next = -1
  private practice = PRACTICE
  private trying = false
  private told = false
  private quiet = 0
  /** Seconds spent behind somebody. */
  private stays = 0

  constructor(private readonly ctx: Ctx) {
    const { form, tale, rng } = ctx
    const names = castOf(tale.seed)
    this.pool = ctx.put(basin({ radius: 2.3, height: 0.5 }), -5.4, 0)
    this.pool.prop.setLevel(0.05)
    this.cork = barrel({ color: PAINT.wood, trim: PAINT.coral }).object
    ctx.add(this.cork, -5.4, 0, 0.35)
    ctx.put(campfire({ lit: true }), 1.5, -6)
    ctx.put(campfire({ lit: true }), 1.5, 6)

    // The pole of the cart is the bench: it stands up into the dark until enough people sit on it.
    const wood = piece(new THREE.BoxGeometry(9.4, 0.2, 0.34).translate(3.9, 0, 0), PAINT.crimson, { pattern: 'plank', scale: 0.2, local: true })
    this.bench.add(wood)
    this.cushions = Array.from({ length: 20 }, (_, i) => {
      const [x, side] = [1.1 + Math.floor(i / 2) * 0.74, i % 2 ? -1 : 1]
      const pad = piece(new THREE.BoxGeometry(0.6, 0.12, 0.42), [PAINT.gold, PAINT.azure, PAINT.leaf, PAINT.rose][i % 4] as string)
      this.bench.add(put(pad, x, 0.16, side * 0.36))
      return put(new THREE.Object3D(), x, -0.32, side * 0.62, side > 0 ? Math.PI : 0)
    })
    this.bench.add(...this.cushions)
    this.bench.rotation.order = 'YZX'
    this.bench.rotation.y = ctx.turn(0)
    ctx.add(this.bench, -3.2, 0, 0.8)
    ctx.set({ object: piece(new THREE.CylinderGeometry(0.3, 0.45, 0.8, 10).translate(0, 0.4, 0), PAINT.slate), solids: [{ x: 0, z: 0, radius: 0.45, top: 0.8 }] }, -3.2, 0)
    ctx.onFrame((dt) => {
      const wants = ((20 - this.seated) / 20) * 0.4
      this.tilt += (wants - this.tilt) * Math.min(1, dt * 1.5)
      this.bench.rotation.z = this.tilt
    })

    this.kettle = ctx.cast({ id: 'kettle', name: KETTLE, look: { ...strangerLook(rng), headwear: 'turban', garmentColor: PAINT.crimson, cape: null }, x: 2.8, z: 6.4, face: [1.5, 6] })
    const [sx, sz] = spotOf(frameOf(-1), POST - 0.4, 3)
    this.snuffer = ctx.cast({ id: ID.snuffer, name: SNUFFER, look: { ...strangerLook(rng), headwear: 'brim', headColor: PAINT.gold, garmentColor: PAINT.azure, cape: null }, x: sx, z: sz, face: [0, 34] })

    for (let k = -1; k < LAMPS; k++) this.post(k)
    const neighbour = (side: Side): Person => ({ what: side === 0 ? 4 : 7, stuck: form.lesson.shown.stuck[side], view: 'open', calls: false })
    this.road = SIDES.map((side) => new Bearer(ctx, -1, side, neighbour(side), NEIGHBOURS[side], {
      open: () => this.trying,
      ask: () => (this.practice = reach(this.practice, 'asked', side)),
      hand: () => (this.practice = reach(this.practice, 'hand', side)),
    }))
    this.bearers = form.lamps.map((pair, lamp) => SIDES.map((who) => new Bearer(ctx, lamp, who, pair[who], names[lamp]?.[who] ?? (PEOPLE[0] as Text), {
      open: () => ctx.state().lit.length - 1 === lamp && !ctx.state().come,
      ask: () => this.does({ do: 'ask', lamp, who }),
      hand: () => this.does({ do: 'hand', lamp, who }),
    })))
    form.things.forEach((_, k) => this.thing(k))
    for (let k = 0; k < 6; k++) {
      const a = ((k + 0.5) / 6) * Math.PI * 2 + 0.35
      if (Math.abs(Math.sin(a)) * 31 < 6 && Math.cos(a) > 0) continue
      ctx.set(tent({ style: 'bell', color: [PAINT.cream, PAINT.rose, PAINT.sky][k % 3] as string }), Math.sin(a) * 31, Math.cos(a) * 31, a + Math.PI)
    }
    ctx.put(bunting({ from: [-4.5, 3.4, 0], to: [4.5, 3.4, 0] }), 0, 33)
    ctx.ask(this.snuffer, { says: SAY.ready, reach: 2.8, willing: () => this.trying, asked: () => {
      this.told = true
      return 'nod'
    } })
    ctx.seat({
      id: ID.bench, says: SAY.sit, on: this.cushions[19] as THREE.Object3D, reach: 3.4,
      enabled: () => ctx.state().lit.length === LAMPS,
      taken: () => {
        if (!ctx.state().come) this.does({ do: 'come' })
      },
    })
    const low = put(new THREE.Object3D(), 0.35, -0.32, 0.62, Math.PI)
    this.bench.add(low)
    ctx.seat({ id: ID.low, says: SAY.sit, on: low, enabled: () => ctx.state().lit.length > 0, taken: () => this.does({ do: 'sit' }) })
    ctx.onTick((dt) => this.watch(dt))
  }

  private does(a: Action): void {
    this.quiet = 0
    this.ctx.act(a)
  }

  /** One post with its lantern and its rope. */
  private post(k: number): void {
    const { ctx } = this
    const f = frameOf(k)
    const [px, pz] = spotOf(f, POST, 0)
    ctx.set({ object: group(piece(new THREE.CylinderGeometry(0.09, 0.14, 4.2, 9).translate(0, 2.1, 0), PAINT.bark), put(piece(new THREE.BoxGeometry(0.1, 0.1, 1), PAINT.bark), 0, 4.1, -0.45)), solids: [{ x: 0, z: 0, radius: 0.16, top: 4.2 }] }, px, pz, f.a)
    const lamp = lantern({ on: false })
    lamp.object.scale.setScalar(1.7)
    const [lx, lz] = spotOf(f, POST - 0.85, 0)
    ctx.add(lamp.object, lx, lz)
    this.lanterns.push(lamp.object)
    const ground = ctx.at(lx, lz).y
    ctx.perch({ x: px, z: pz, y: 4.25 })
    let lit = false
    pullRope(ctx, {
      id: ID.rope(k), says: SAY.hoist, at: spotOf(f, ROPE, 0), yaw: f.a, length: HAUL, from: [px, pz, 4.05],
      enabled: () => this.next === k && !lit,
      moved: (v) => {
        lamp.object.position.y = ground + v * 3.1
        lamp.setOn(v > 0.6)
      },
      arrived: (v, mine) => {
        if (v < 1 || lit || !mine) return
        lit = true
        if (k >= 0) this.lights(k, 'light')
        else this.next = -2
      },
    })
    this.hoisted[k + 1] = () => {
      lit = true
      lamp.object.position.y = ground + 3.1
      lamp.setOn(true)
    }
  }
  private readonly hoisted: Array<() => void> = []

  /** The jar, the lantern, the sunshade or the rug beside a rope. */
  private thing(k: number): void {
    const { ctx } = this
    const it = lying(ctx.form.things[k] ?? { kind: 0, wrong: false })
    const f = frameOf(k)
    const [x, z] = thingSpot(k)
    it.object.rotation.y = ctx.turn(f.a)
    ctx.add(it.object, x, z)
    ctx.onFrame((dt, time) => it.frame(dt, time))
    const words = BESIDE[ctx.form.things[k]?.kind ?? 0]
    const handles = [0.18, -0.18].map((dx) => put(new THREE.Object3D(), dx, 0.75, 0.2))
    it.object.add(...handles)
    const [sx, sz] = spotOf(f, THING.out + 0.9, THING.side)
    let up = false
    ctx.grip({
      id: ID.thing(k),
      get says() {
        return up ? words.back : words.mend
      },
      right: handles[0] as THREE.Object3D, left: handles[1] as THREE.Object3D, effort: 'hoist', value: 0, min: 0, max: 1, notches: [0, 1], speed: 0.9, stuff: 'wood', weight: 0.2, reach: 2.2,
      enabled: () => !ctx.state().come,
      stance: () => ({ x: sx, z: sz, yaw: f.a }),
      way: () => (up ? [-Math.sin(f.a), -Math.cos(f.a)] : [Math.sin(f.a), Math.cos(f.a)]),
      moved: (v) => it.set(v),
      arrived: (v, by) => {
        if (by !== ctx.player || v > 0.5 === up) return
        up = v > 0.5
        this.does({ do: 'mend', thing: k, on: up })
      },
    })
    let seen = 0
    ctx.onTick((dt) => {
      if (seen >= SEEN || ctx.state().lit.length !== k + 1 || !ctx.near(x, z, 7)) return
      seen += dt
      if (seen >= SEEN) this.does({ do: 'pass', thing: k })
    })
  }

  private lights(lamp: number, how: 'light' | 'wait'): void {
    this.does({ do: how, lamp })
    this.next = lamp + 1
  }

  /** Whoever has gone round behind somebody has seen what a cloth hides from the rope; and a camp does not wait for ever. */
  private watch(dt: number): void {
    const { ctx } = this
    const s = ctx.state()
    const lamp = s.lit.length - 1
    if (this.next < 0 || s.come) return
    this.quiet += dt
    if (this.quiet > PATIENCE) {
      this.lights(lamp + 1, 'wait')
      this.hoisted[lamp + 2]?.()
      return
    }
    const pair = ctx.form.lamps[lamp]
    if (!pair) return
    const [x, z] = ctx.me()
    const { a } = frameOf(lamp)
    const [out, side] = [x * Math.sin(a) + z * Math.cos(a), x * Math.cos(a) - z * Math.sin(a)]
    const behind = out < BEHIND && out > BEHIND - 2.6 ? SIDES.find((who) => pair[who].view !== 'open' && !s.looked[lamp]?.[who] && !s.hand[lamp]?.[who] && Math.abs(side - sign(who) * APART) < 1.5) : undefined
    this.stays = behind === undefined ? 0 : this.stays + dt
    // Whoever only walks by has not looked.
    if (behind === undefined || this.stays < 1) return
    this.stays = 0
    this.does({ do: 'look', lamp, who: behind })
  }

  async play(): Promise<void> {
    const { ctx, snuffer, kettle } = this
    const { story } = ctx
    ctx.mood('calm')
    if (ctx.known) {
      this.hoisted[0]?.()
      this.next = 0
    } else await this.lesson()
    void story.say(kettle, OPENING.kettle, { tone: 'shout' })
    for (let k = 0; k < LAMPS; k++) {
      const [x, z] = spotOf(frameOf(k), ROPE, 0)
      ctx.lead({ x, z, y: 1.4 }, k === 0 ? GOAL.first : GOAL.lamp[ctx.form.family])
      const [sx, sz] = spotOf(frameOf(k), POST + 1, -3.4)
      const p = ctx.at(sx, sz)
      void snuffer.walkTo(this.around(k, p), 4.2)
      if (k === 0) void story.say(snuffer, SAY.on)
      await story.until(() => ctx.state().lit.length > k)
      ctx.mood('work')
      const before = k === 0 ? this.road : (this.bearers[k - 1] as Bearer[])
      this.sitsDown(before)
    }
    const tip = this.cushions[19] as THREE.Object3D
    ctx.lead({ at: () => tip.getWorldPosition(new THREE.Vector3()).setY(tip.getWorldPosition(new THREE.Vector3()).y + 1) }, GOAL.last)
    await story.until(() => ctx.state().come)
    await this.end()
  }

  /** People go round the bench, never through it. */
  private around(k: number, to: THREE.Vector3): Array<{ x: number; z: number }> {
    const [vx, vz] = spotOf(frameOf(k - 0.5), POST + 3, 0)
    const via = this.ctx.at(vx, vz)
    return k === 0 ? [{ x: to.x, z: to.z }] : [{ x: via.x, z: via.z }, { x: to.x, z: to.z }]
  }

  /** The two who stood under the last lamp take the next places on the bench. */
  private sitsDown(pair: readonly Bearer[]): void {
    const { ctx } = this
    for (const b of pair) {
      b.leaves()
      lets(async () => {
        const node = this.cushions[this.takes++] as THREE.Object3D
        const p = node.getWorldPosition(new THREE.Vector3())
        await b.who.walkTo({ x: p.x, z: p.z }, 2.2, 1.6)
        b.who.board(node, { high: 0.5 })
        this.seated++
        ctx.hear('contact-water', this.cork.getWorldPosition(new THREE.Vector3()), 0.6)
      })
    }
  }
  private takes = 0

  /** The first lamp stands on the road. Snuffer shows what is asked, then it is tried until it is clear; nothing of it is noted. */
  private async lesson(): Promise<void> {
    const { ctx, snuffer } = this
    const { story, form } = ctx
    const { family, lesson } = form
    const [rx, rz] = spotOf(frameOf(-1), ROPE, 0)
    ctx.lead({ x: rx, z: rz, y: 1.4 }, GOAL.first)
    await story.until(() => ctx.near(rx, rz, 14))
    void story.say(snuffer, OPENING.snuffer, { gesture: 'wave', tone: 'shout' })
    await story.until(() => this.next === -2)
    ctx.lead(null, GOAL.watch)
    // Shown once, first the one who is fine.
    const order = lesson.shown.stuck[0] ? ([1, 0] as const) : ([0, 1] as const)
    for (const side of order) {
      const b = this.road[side] as Bearer
      const [x, z] = spotOf(frameOf(-1), PERSON + 1.1, sign(side) * (APART - 0.4))
      const p = ctx.at(x, z)
      await snuffer.walkTo({ x: p.x, z: p.z }, 2.6)
      snuffer.face(b.who.position)
      snuffer.gesture('touch')
      lets(() => b.shows())
      await story.say(snuffer, b.spec.stuck ? SAY.seeStuck[family] : SAY.seeFine)
    }
    await this.back()
    let round = roundOf(lesson, this.practice)
    let first = true
    while (round) {
      const stuck = round.stuck
      for (const b of this.road) b.reset({ ...b.spec, stuck: stuck[b.side] })
      for (const side of SIDES) this.sticksBack(side)
      this.told = false
      if (first) ctx.mood('work')
      void story.say(snuffer, SAY.fell[family])
      first = false
      this.trying = true
      const [sx, sz] = [snuffer.position.x, snuffer.position.z]
      ctx.lead({ at: () => new THREE.Vector3(sx, snuffer.position.y + 1.7, sz) }, GOAL.practise[family])
      await story.until(() => this.told)
      this.trying = false
      const wrong = amiss(round, this.practice)
      for (const who of wrong) await story.say(snuffer, trBoth(round.stuck[who] ? SAY.missing : SAY.needless, { name: NEIGHBOURS[who] }), { gesture: 'point', to: () => (this.road[who] as Bearer).who.position })
      if (wrong.length === 0) await story.say(snuffer, SAY.right, { gesture: 'nod', tone: 'joy' })
      this.practice = walkOn(lesson, this.practice)
      round = roundOf(lesson, this.practice)
    }
    ctx.proven(proofOf(lesson, this.practice) === true)
    this.next = 0
  }

  private async back(): Promise<void> {
    const [x, z] = spotOf(frameOf(-1), POST - 0.4, 3)
    const p = this.ctx.at(x, z)
    await this.snuffer.walkTo({ x: p.x, z: p.z }, 2.6)
    this.snuffer.face(null)
  }

  /** After a round of the practice the loose sticks lie where they lay. */
  private sticksBack(side: Side): void {
    const { ctx } = this
    if (ctx.form.family === 1) return
    const item = this.road[side]?.loose
    if (!item) return
    const [x, z] = stickSpot(-1, side)
    item.object.visible = true
    item.stand(ctx.at(x, z), 0)
  }
  /** The bench is level, the barrel comes out like a cork, and the basin fills. */
  private async end(): Promise<void> {
    const { ctx, kettle } = this
    const { story } = ctx
    ctx.lead(null)
    this.sitsDown(this.bearers[LAMPS - 1] as Bearer[])
    this.seated = 20
    ctx.mood('wonder')
    await story.wait(3)
    const from = this.cork.position.y
    const start = ctx.clock()
    ctx.hear('contact-water', this.cork.position, 1)
    const spray = Array.from({ length: 26 }, () => piece(new THREE.SphereGeometry(0.13, 7, 5), PAINT.sky, { hatch: 0 }))
    for (const d of spray) ctx.add(d, -5.4, 0, 0.5)
    ctx.onFrame(() => {
      const t = ctx.clock() - start
      this.cork.position.y = from + Math.max(-0.2, 9 * t - 4.9 * t * t)
      this.pool.prop.setLevel(Math.min(1, t / 5))
      spray.forEach((d, i) => {
        const u = (t * 0.7 + i / 26) % 1
        d.position.copy(ctx.at(-5.4 + Math.cos(i * 2.4) * u * 2, Math.sin(i * 2.4) * u * 2, 0.5 + 16 * u * (1 - u) * Math.min(1, t)))
      })
    })
    for (const line of ENDING.talk) await story.say(this.bearers[LAMPS - 1]?.[0]?.who ?? kettle, line)
    await story.say(kettle, ENDING.tale[ctx.form.family])
    ctx.bloom(0, 0, 34, 0.8)
    ctx.pigment(-5.4, 3.4, 1)
    await story.say(kettle, ENDING.kettle)
  }

  awake(): void {
    for (const up of this.hoisted) up()
    this.seated = 20
    this.pool.prop.setLevel(1)
    this.cork.visible = false
    this.bearers.flat().concat(this.road).slice(0, 18).forEach((b, i) => {
      b.leaves()
      if (i % 3 === 0) b.who.board(this.cushions[i] as THREE.Object3D, { high: 0.5 })
    })
    this.ctx.bloom(0, 0, 34, 0.8)
  }
}

export const build: StageBuilder<Form, State, Action> = (ctx) => new Camp(ctx)
