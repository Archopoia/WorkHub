import * as THREE from 'three'
import type { FigureLook } from '@/engine/figure/look'
import { cart } from '@/engine/kit/furnishing'
import { PAINT } from '@/engine/kit/paint'
import type { Actor } from '@/game/Actor'
import type { Haul } from '@/game/hands/Haul'
import type { SceneContext } from '@/game/stage'
import type { Text } from '@/i18n/text'
import { cordBetween, drape, group, lets, piece, pullRope, put, spotOf } from '../shared/scenery'
import { BESIDE, HAUL, ID, spot, type Arc } from './layout'
import { waving, lineOf, type Action, type Form, type State } from './pull'

/** Every person has a colour: what they brought in hangs in it beside the rope. */
export const COLORS = [PAINT.crimson, PAINT.azure, PAINT.gold, PAINT.leaf, PAINT.plum, PAINT.coral, PAINT.bone] as const

const SAY = {
  come: { en: 'Bring along', fr: 'Emmener' },
  swap: { en: 'Change places', fr: 'Échanger les places' },
  help: { en: 'Leave a helper here', fr: 'Laisser quelqu’un ici' },
  back: { en: 'Send back', fr: 'Renvoyer' },
  hold: { en: 'Hold this rope', fr: 'Retenir cette corde' },
} as const

export interface ArcSpec {
  arc: Arc
  form: Form
  names: readonly Text[]
  looks: readonly FigureLook[]
  state(): State
  act(a: Action): void
  /** People may be changed about, or helped, at this moment. */
  placing(): boolean
  singing(): boolean
  /** Where somebody waits who is not at work. */
  waits(who: number): [number, number]
}

/** Ropes that fan out from a gin, people who haul at them, and what everybody brought in, hung up for all to see. */
export class RopeArc {
  readonly people: Actor[]
  private readonly ropes: Array<{ sag: number; want: number }>
  private readonly loose: Haul[] = []
  private readonly rows: THREE.Object3D[][]
  /** Whoever comes along with the player. */
  private along: number | null = null
  private readonly stands: Array<string | null>
  private readonly wraps: THREE.Object3D[] = []

  constructor(
    private readonly ctx: SceneContext,
    private readonly spec: ArcSpec,
  ) {
    const { arc, form, names, looks } = spec
    this.stands = names.map(() => null)
    const self = this
    this.people = form.can.map((_, who) => {
      const [x, z] = spec.waits(who)
      const a = ctx.cast({ id: ID.person(arc, who), name: names[who] as Text, look: looks[who] as FigureLook, x, z, face: [arc.x, arc.z] })
      ctx.ask(a, {
        get says() {
          return self.word(who)
        },
        reach: 2.2,
        busy: true,
        willing: () => this.asks(who),
        asked: () => {
          this.asked(who)
          return 'nod'
        },
      })
      return a
    })
    this.gin()
    this.ropes = arc.angles.map(() => ({ sag: 0, want: 0 }))
    arc.angles.forEach((_, work) => this.rope(work))
    this.rows = form.can.map((row, who) => row.map((n, work) => this.row(who, work, n)))
  }

  private word(who: number): Text {
    if (this.along === null) return SAY.come
    if (this.along === who) return SAY.back
    return this.spec.singing() ? SAY.help : SAY.swap
  }

  private asks(who: number): boolean {
    const { spec, along } = this
    if (!spec.state().posts.includes(who)) return false
    if (spec.placing()) return along !== who || !this.somebodyNear(who)
    return spec.singing() && spec.form.law === 'least' && (along !== who || !this.somebodyNear(who))
  }

  /** Whoever comes along steps back while there is somebody else to turn to. */
  private somebodyNear(but: number): boolean {
    const p = this.ctx.player.position
    return this.spec.state().posts.some((w) => w !== but && (this.people[w] as Actor).position.distanceTo(p) < 3.4)
  }

  private asked(who: number): void {
    const { spec, along } = this
    if (along === null) {
      this.along = who
      this.stands[who] = null
      ;(this.people[who] as Actor).follow(this.ctx.player, 1, 1.4)
      return
    }
    this.along = null
    const work = spec.state().posts.indexOf(who)
    if (along !== who) spec.act(spec.singing() ? { do: 'lend', who: along, rope: work } : { do: 'lead', who: along, work })
    this.sync()
  }

  /** Everybody goes where they stand now, and what they bring in there is hung up. */
  sync(quick = false): void {
    const { spec } = this
    const { arc } = spec
    const s = spec.state()
    this.people.forEach((actor, who) => {
      if (who === this.along) return
      const work = s.posts.indexOf(who)
      const helps = s.help?.from === work && work >= 0 ? s.help.rope : null
      const slack = helps === null && work >= 0 ? Math.min(3, s.out[work] ?? 0) * 0.75 : 0
      const [x, z] = work < 0 ? spec.waits(who) : helps === null ? spot(arc, work, arc.worker - slack) : spot(arc, helps, arc.worker + 0.4, BESIDE)
      const key = `${x.toFixed(1)} ${z.toFixed(1)}`
      if (this.stands[who] === key) return
      this.stands[who] = key
      const p = this.ctx.at(x, z)
      const c = this.ctx.at(arc.x, arc.z)
      if (quick) actor.teleport(p.x, p.z)
      lets(async () => {
        if (!quick) await actor.walkTo({ x: p.x, z: p.z }, slack > 0 ? 3 : 3.4, 0.4)
        if (this.stands[who] !== key) return
        actor.face(c)
        if (work >= 0) this.hang()
        if (work < 0) actor.sit()
        else actor.gesture('carry', true)
      })
    })
    this.hang()
    s.out.forEach((out, rope) => {
      const held = s.help?.rope === rope
      const left = s.help?.from === rope && lineOf(spec.form, s)?.free !== rope
      const r = this.ropes[rope]
      if (r) r.want = held ? 0 : left ? 2.4 : out * 0.9
    })
    const free = lineOf(spec.form, s)?.free ?? null
    this.wraps.forEach((w, rope) => (w.visible = rope === free))
  }

  private hang(): void {
    const { shown } = this.spec.state()
    this.rows.forEach((row, who) => row.forEach((o, work) => (o.visible = shown[who]?.[work] ?? false)))
  }

  /** Those who want something, or only think so, wave. */
  waves(): void {
    const s = this.spec.state()
    const line = lineOf(this.spec.form, s)
    if (!line) return
    for (const rope of waving(line, s)) (this.people[s.posts[rope] as number] as Actor).gesture('wave')
  }

  heave(): void {
    const s = this.spec.state()
    for (const who of s.posts) (this.people[who] as Actor).gesture('bow')
    const [x, z] = spot(this.spec.arc, 1, this.spec.arc.worker)
    this.ctx.hear('heave', this.ctx.at(x, z, 1.2), 1)
  }

  /** The next line begins with every loose end lying where it was. */
  reset(): void {
    this.along = null
    for (const g of this.loose) {
      g.letGo()
      g.set(0)
    }
    for (const who of this.spec.state().posts) if (this.stands[who] === null) (this.people[who] as Actor).stop()
  }

  private gin(): void {
    const { ctx, spec } = this
    const { arc } = spec
    const leg = (side: number): THREE.Object3D => {
      const m = piece(new THREE.CylinderGeometry(0.1, 0.16, Math.hypot(arc.gin, arc.gin * 0.35), 8).translate(0, Math.hypot(arc.gin, arc.gin * 0.35) / 2, 0), PAINT.bark)
      m.position.x = side * arc.gin * 0.35
      m.rotation.z = side * Math.atan(0.35)
      return m
    }
    ctx.set({ object: group(leg(1), leg(-1)), solids: [-1, 1].map((s) => ({ x: s * arc.gin * 0.35, z: 0, radius: 0.3, top: 3 })) }, arc.x, arc.z + arc.gin * 0.22)
  }

  private rope(work: number): void {
    const { ctx, spec } = this
    const { arc } = spec
    const a = arc.angles[work] as number
    const [px, pz] = spot(arc, work, arc.post)
    const post = piece(new THREE.CylinderGeometry(0.1, 0.14, 1.5, 8).translate(0, 0.75, 0), PAINT.bark)
    ctx.set({ object: post, solids: [{ x: 0, z: 0, radius: 0.16, top: 1.5 }] }, px, pz)
    const wrap = piece(new THREE.CylinderGeometry(0.3, 0.3, 0.7, 12), PAINT.gold)
    wrap.visible = false
    this.wraps.push(wrap)
    ctx.add(wrap, px, pz, 1)
    this.machine(work, a)

    const top = ctx.at(arc.x, arc.z + arc.gin * 0.22, arc.gin)
    const fork = ctx.at(px, pz, 1.5)
    const [far, near, tail] = [cordBetween(PAINT.cream, 0.035), cordBetween(PAINT.cream, 0.035), cordBetween(PAINT.cream, 0.035)]
    for (const c of [far, near, tail]) ctx.add(c.object, px, pz)
    const middle = new THREE.Vector3()
    const hands = new THREE.Vector3()
    ctx.onFrame((dt) => {
      const r = this.ropes[work] as { sag: number; want: number }
      r.sag += (r.want - r.sag) * Math.min(1, dt * 4)
      middle.lerpVectors(top, fork, 0.6)
      middle.y = Math.max(fork.y - 1.1, middle.y - r.sag)
      far.span(top, middle)
      near.span(middle, fork)
      const s = spec.state()
      const who = this.people[s.posts[work] as number] as Actor
      const [wx, wz] = spot(arc, work, arc.worker - 0.5)
      hands.copy(ctx.at(wx, wz, 1.05))
      if (who.position.distanceTo(hands) < 2.8) hands.set(who.shown.x + (fork.x - who.shown.x) * 0.1, who.shown.y + 1.1, who.shown.z + (fork.z - who.shown.z) * 0.1)
      else hands.y = ctx.at(wx, wz).y + 0.05
      tail.span(fork, hands)
    })
    // The second set needs a pair of feet that does not slide: there a rope is held by one of the crew.
    if (spec.form.law !== 'all') return
    const [fx, fz] = spot(arc, work, arc.post, BESIDE * 0.5)
    this.loose[work] = pullRope(ctx, {
      id: ID.loose(arc, work), says: SAY.hold, at: spot(arc, work, arc.loose, BESIDE), yaw: a, length: HAUL, from: [fx, fz, 1],
      enabled: () => spec.singing() && spec.state().help?.rope !== work,
      arrived: (v, mine) => {
        if (v < 1 || !mine || !spec.singing()) return
        this.loose.forEach((g, i) => i !== work && g.set(0))
        spec.act({ do: 'hand', rope: work })
        this.sync()
      },
    })
  }

  /** What tells the ropes apart from afar. */
  private machine(work: number, a: number): void {
    const { ctx, spec } = this
    const { arc } = spec
    const small = arc.gin < 5
    const [x, z] = spot(arc, work, arc.post + 1.2, -BESIDE)
    if (work === 1) {
      const drum = piece(new THREE.CylinderGeometry(0.45, 0.45, 0.9, 14).rotateZ(Math.PI / 2), PAINT.coral, { pattern: 'plank', scale: 0.2, local: true })
      ctx.set({ object: group(put(drum, 0, 0.75, 0), ...[-0.5, 0.5].map((s) => put(piece(new THREE.BoxGeometry(0.1, 1, 0.5), PAINT.bark), s, 0.5, 0))), solids: [{ x: 0, z: 0, radius: 0.6, top: 1.2 }] }, x, z, a)
    } else if (work === 2) {
      const c = cart()
      if (small) c.object.scale.setScalar(0.6)
      ctx.set({ object: c.object, solids: [{ x: 0, z: 0, radius: small ? 0.6 : 1, top: 1.2 }] }, x, z, a + Math.PI / 2)
    } else if (work === 3) {
      const arm = piece(new THREE.CylinderGeometry(0.07, 0.1, 3.4, 8).translate(0, 1.7, 0), PAINT.gold)
      arm.rotation.x = 0.9
      ctx.set({ object: group(piece(new THREE.CylinderGeometry(0.12, 0.2, 2.2, 8).translate(0, 1.1, 0), PAINT.gold), put(arm, 0, 1.7, 0)), solids: [{ x: 0, z: 0, radius: 0.25, top: 2.2 }] }, x, z, a)
    }
  }

  /** What somebody brought in here: a flag in their colour and a ball for every knot. */
  private row(who: number, work: number, n: number): THREE.Object3D {
    const { ctx, spec } = this
    const { arc, form } = spec
    const color = COLORS[who % COLORS.length] as string
    const count = form.can.length
    const flag = drape(0.34, 0.26, color)
    flag.position.set(-0.55, 0.13, 0)
    const line = piece(new THREE.CylinderGeometry(0.015, 0.015, 1.5, 5).rotateZ(Math.PI / 2), PAINT.bark)
    const balls = Array.from({ length: n }, (_, i) => put(piece(new THREE.SphereGeometry(0.115, 10, 8), color), -0.2 + i * 0.29, 0, 0.02))
    const object = group(flag, line, ...balls)
    object.rotation.y = ctx.turn(arc.angles[work] as number)
    object.visible = false
    const [x, z] = spotOf({ x: arc.x, z: arc.z, a: arc.angles[work] as number }, arc.post + 0.1, 1.5)
    ctx.add(object, x, z, 0.55 + (count - 1 - who) * 0.33)
    if (who === 0)
      for (const s of [-0.75, 0.75]) {
        const [bx, bz] = spotOf({ x: arc.x, z: arc.z, a: arc.angles[work] as number }, arc.post + 0.1, 1.5 + s)
        ctx.set({ object: piece(new THREE.CylinderGeometry(0.035, 0.045, 0.75 + count * 0.33, 6).translate(0, (0.75 + count * 0.33) / 2, 0), PAINT.bark), solids: [{ x: 0, z: 0, radius: 0.08, top: 2 }] }, bx, bz)
      }
    return object
  }
}
