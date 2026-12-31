import * as THREE from 'three'
import { clamp, lerp } from '@/world/noise'
import type { InputFrame } from './input/Input'
import { MOVEMENT, wrap, type Ground, type SolidIndex } from './player/Mover'
import { Sight, WALL } from './sight'

export interface CameraSubject {
  position: THREE.Vector3
  yaw: number
  speed: number
  skiffing: boolean
}

export interface CameraShot {
  position: THREE.Vector3
  lookAt: THREE.Vector3
  fov?: number
  /** Seconds to travel there. 0 cuts. */
  ease?: number
}

/**
 * How a place wants to be seen while somebody works there: the camera steps back, rises and
 * turns to what the work is about. Whoever turns the camera themselves keeps their own view.
 */
export interface Outlook {
  /** World point the view turns to. */
  to: THREE.Vector3
  /** Length of the boom, metres; a longer one the player has chosen stays. */
  back: number
  /** How far the camera's pivot rises above the eyes, metres. */
  rise: number
  /** Tilt it settles at, radians; negative looks down. */
  pitch: number
}

const EYE = 1.62
/** Seconds the camera takes to step back for an outlook, and to come close again. */
const STEP_BACK = 1.4
/** Fastest turn the camera ever makes by itself, radians per second, and how soon it gets there. */
const EASY_TURN = 0.7
const EASY_START = 2.5
/** Tangent of half the widest view: 70 degrees from top to bottom. Narrow screens step back instead of going wider. */
const WIDEST = Math.tan((35 * Math.PI) / 180)
/** Width-to-height ratio of the area that must stay in view while roaming, and in a composed shot. */
const ROAM_SPAN = 0.8
const SHOT_SPAN = 1.25
/**
 * On upright screens the view is tilted down a little, radians for every unit by which a picture is
 * less wide than high: the sky needs no half of it, and thumbs lie over its lower end. An outlook
 * has a tilt of its own.
 */
const BOW = 0.2
/** Where the eye rests: right of the head, and a little above it, metres. */
const SHOULDER = 0.45
const ABOVE = 0.25
/** Other ways past a wall or a trunk, metres right of the head. */
const SIDES = [SHOULDER, 0.2, -0.05, -SHOULDER, 0.95, -0.95]
/** Seconds a way must have been free before the camera goes back out: a row of columns does not pump. */
const HOLD = 0.5
/** So many seconds ahead of the subject the camera begins to come in for a wall. */
const FORESIGHT = 0.3
/** From this tilt on somebody looks up, and the eye comes down to the ground behind them, radians. */
const UP = 0.05
/** How fast the eye rises over a low wall, radians per second around the head. It travels there; the view turns after it. */
const RISING = 1.4
/** Looking down this far in one go is meant, radians. */
const NOD = 0.1

interface Turn {
  yaw: number
  pitch: number
}

/** A view that is left behind, and what it takes to leave it. */
interface View {
  position: THREE.Vector3
  quaternion: THREE.Quaternion
  fov: number
}

const PIVOT = new THREE.Vector3()
const EYE_AT = new THREE.Vector3()

/** The way somebody looks, as a vector. */
function facing(yaw: number, pitch: number, out: THREE.Vector3): THREE.Vector3 {
  return out.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
}

/** Seconds a glide has to last so that nobody is whirled round; what would take longer than `most` is cut instead. */
function unhurried(from: THREE.Quaternion, to: THREE.Quaternion, least: number, most: number): number {
  const seconds = Math.max(least, (1.5 * from.angleTo(to)) / EASY_TURN)
  return seconds > most ? 0 : seconds
}

/**
 * Third-person boom by default, first person when zoomed all the way in,
 * a narrow lens for close inspection, and composed pictures for the few moments that deserve one.
 */
export class CameraRig {
  readonly camera = new THREE.PerspectiveCamera(55, 1, 0.25, 5200)
  yaw = 0
  pitch = -0.12
  /** Wanted boom length in metres; below 1.4 the view becomes first person. */
  distance = 6.2
  /** Narrow view through the lens. */
  lens = false
  /** Turns off speed-dependent field of view and automatic turning. */
  calm = false
  /** Heading of a body that is hard at work; the view swings round far enough to see it. */
  brace: number | null = null
  /** Set every frame while the player stands where a place wants to be seen as a whole. */
  outlook: Outlook | null = null
  private readonly sight: Sight
  private readonly focus = new THREE.Vector3()
  /** Eyes of the subject, and the point the boom hangs on; an outlook raises it above them. */
  private readonly head = new THREE.Vector3()
  private readonly mast = new THREE.Vector3()
  private readonly pivot = new THREE.Vector3()
  /** How far the subject gets within the camera's foresight. */
  private readonly ahead = new THREE.Vector3()
  /** Along the boom, now and once the eye has risen as far as it is going to. */
  private readonly dir = new THREE.Vector3()
  private readonly way = new THREE.Vector3()
  private readonly tmp = new THREE.Vector3()
  private readonly tmpQ = new THREE.Quaternion()
  private readonly m = new THREE.Matrix4()
  private readonly up = new THREE.Vector3(0, 1, 0)
  private boom = 6.2
  /** Longest boom there has been room for lately, and for how long there has been more. */
  private limit = Number.POSITIVE_INFINITY
  private freeFor = 0
  /** The shoulder the eye looks over, and the one it is on its way to. */
  private side = SHOULDER
  private aim = SHOULDER
  /** Seconds that way has been in trouble, and seconds the usual one has been free again. */
  private hidden = 0
  private open = 0
  /** Step aside for a trunk the eye is just passing, metres. */
  private dodge = 0
  private fov = 55
  /** How far the view is tilted down on this screen, radians. */
  private bow = 0
  /** How many times farther back the eye has to stand on this screen to show as much as on a wide one. */
  private narrow = 1
  private width = 1
  private height = 1
  private shotNow: CameraShot | null = null
  private shotFrom: View | null = null
  private shotTime = 0
  private idleLook = 0
  /** Turning by itself, radians per second. */
  private readonly spin: Turn = { yaw: 0, pitch: 0 }
  /** Angle the eye has risen by over low things behind the subject, the angle the view has turned after it, and how fast that goes. */
  private lift = 0
  private over = 0
  private tipping = 0
  /** How far the player has looked down in one go. */
  private nod = 0
  /** The last outlook, for coming back from it. */
  private lookout: Outlook = { to: new THREE.Vector3(), back: 6.2, rise: 0, pitch: -0.12 }
  /** 0 close behind the player, 1 fully stepped back. */
  private wide = 0
  /** Tilt before an outlook changed it; given back afterwards unless the player has tilted it themselves. */
  private tilted: number | null = null
  /** The player has turned the camera since this outlook began. */
  private own = false
  private knock = { strength: 0, time: 0 }
  private glanceAt: { point: THREE.Vector3; left: number; patience: number } | null = null
  /** Where a composed shot ended; the view glides back from there. */
  private back: (View & { time: number; seconds: number }) | null = null

  constructor(
    private readonly ground: Ground,
    solids: SolidIndex,
  ) {
    this.sight = new Sight(ground, solids)
    this.camera.rotation.order = 'YXZ'
  }

  get firstPerson(): boolean {
    return this.distance < 1.4
  }

  get inShot(): boolean {
    return this.shotNow !== null
  }

  /** Size of the picture in CSS pixels. */
  resize(width: number, height: number): void {
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    this.camera.aspect = this.width / this.height
    this.narrow = this.applyLens(this.fov, ROAM_SPAN)
  }

  /**
   * Sets the lens; on tall or narrow screens the angle widens until `span`, a width-to-height ratio, stays in view.
   * Returns how many times farther back the eye has to go where that would take too wide an angle.
   */
  private applyLens(fov: number, span: number): number {
    const { width, height, camera } = this
    const half = Math.tan(THREE.MathUtils.degToRad(fov) / 2)
    const want = Math.max(half, (half * span * height) / width)
    const got = Math.min(want, Math.max(half, WIDEST))
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(got))
    camera.updateProjectionMatrix()
    return want / got
  }

  /** The line of sight through a point of the picture, in CSS pixels from its upper left corner. */
  ray(x: number, y: number): THREE.Ray {
    const { camera } = this
    camera.updateMatrixWorld()
    const to = new THREE.Vector3((x / this.width) * 2 - 1, 1 - (y / this.height) * 2, 0.5).unproject(camera)
    return new THREE.Ray(camera.position.clone(), to.sub(camera.position).normalize())
  }

  private view(): View {
    return { position: this.camera.position.clone(), quaternion: this.camera.quaternion.clone(), fov: this.fov }
  }

  /** Frames a composed shot; the player keeps control of nothing but the story. */
  shot(shot: CameraShot): void {
    this.shotFrom = this.view()
    this.shotNow = shot
    this.shotTime = 0
  }

  /** Gives the view back to the player, gliding from the composed shot to a place behind them. */
  release(): void {
    if (this.shotNow) this.back = { ...this.view(), time: 0, seconds: 0 }
    this.shotNow = null
    this.shotFrom = null
  }

  /** A small knock that settles at once: two heavy things have met. `strength` 0..1. */
  kick(strength: number): void {
    if (this.calm || strength <= 0) return
    this.knock = { strength: Math.min(0.11, 0.11 * strength), time: 0 }
  }

  /** Turns the eyes towards something for a moment. Looking around oneself ends it at once; a calm camera leaves it alone. */
  glance(point: THREE.Vector3, seconds = 2.2): void {
    this.glanceAt = { point: point.clone(), left: seconds, patience: 5 }
  }

  /** Puts the camera behind the subject at once (after a teleport). */
  snap(subject: CameraSubject): void {
    this.goBehind(subject, this.distance)
    this.back = null
    this.update(1 / 60, subject, { moveX: 0, moveY: 0, lookX: 0, lookY: 0, zoom: 0 })
  }

  private goBehind(subject: CameraSubject, boom: number): void {
    this.yaw = subject.yaw
    this.focus.copy(subject.position)
    this.boom = boom
    this.side = this.aim = SHOULDER
    this.dodge = this.lift = this.over = this.tipping = 0
    this.limit = Number.POSITIVE_INFINITY
    this.halt()
  }

  /** Stops whatever turning goes on by itself. */
  private halt(): void {
    this.spin.yaw = this.spin.pitch = 0
  }

  update(dt: number, subject: CameraSubject, input: InputFrame): void {
    if (this.shotNow) {
      this.updateShot(dt)
      this.shake(dt)
      return
    }
    if (this.back?.time === 0) {
      this.pitch = -0.12
      this.goBehind(subject, Math.min(this.distance, 5))
    }
    const looks = input.lookX !== 0 || input.lookY !== 0
    if (looks) this.lookAround(input, this.lens ? 0.45 : 1)
    this.distance = clamp(this.distance * Math.exp(input.zoom * 0.14), 1, 13)
    // Slow machines draw fewer pictures. In between, the view goes the same way as everywhere else.
    const steps = Math.max(1, Math.ceil(dt * 60 - 1e-3))
    for (let i = 0; i < steps; i++) this.advance(dt / steps, subject, looks, Math.hypot(input.moveX, input.moveY) > 0.1)
    this.place()
    if (this.back) this.glideBack(this.back, dt)
    this.shake(dt)
  }

  /** The player's own hand on the view: at once, and as fast as they like. */
  private lookAround({ lookX, lookY }: InputFrame, gain: number): void {
    this.idleLook = 0
    this.glanceAt = null
    this.halt()
    if (this.outlook) this.own = true
    this.yaw = wrap(this.yaw + lookX * gain)
    if (lookY === 0) return
    this.tilted = null
    this.nod = lookY > 0 ? this.nod + lookY * gain : 0
    if (this.nod > NOD && this.over > 0) {
      // What a low wall has added is part of what they see, and from here on part of their own view.
      this.pitch -= this.over
      this.lift -= this.over
      this.over = 0
    }
    this.pitch = clamp(this.pitch - lookY * gain, -1.25, 1.1)
  }

  private get inside(): boolean {
    return this.firstPerson || this.lens
  }

  /** A sixtieth of a second, or less. */
  private advance(dt: number, subject: CameraSubject, looks: boolean, steers: boolean): void {
    const { focus, head, mast, dir, way, sight, inside } = this
    if (!looks) this.idleLook += dt
    const k = this.stepBack(dt, subject)

    this.ahead.copy(focus)
    const follow = 1 - Math.exp(-(subject.skiffing ? 16 : 22) * dt)
    focus.x = lerp(focus.x, subject.position.x, follow)
    focus.z = lerp(focus.z, subject.position.z, follow)
    focus.y = lerp(focus.y, subject.position.y, 1 - Math.exp(-12 * dt))
    if (focus.distanceToSquared(subject.position) > 90) focus.copy(subject.position)
    this.ahead.sub(focus).multiplyScalar(-FORESIGHT / dt).clampLength(0, 2)

    const rush = this.calm ? 0 : clamp((subject.speed - MOVEMENT.run) / 20, 0, 1) * 13
    this.fov = lerp(this.fov, this.lens ? 22 : 55 + rush, 1 - Math.exp(-9 * dt))
    this.narrow = this.applyLens(this.fov, ROAM_SPAN)
    this.bow = lerp(this.bow, inside ? 0 : BOW * clamp(1 - this.camera.aspect, 0, 0.5) * (1 - k), 1 - Math.exp(-9 * dt))

    // On narrow screens it takes more distance to show as much.
    const near = this.distance * (inside ? 1 : this.narrow)
    const back = this.lookout.back * clamp(1.6 / this.camera.aspect, 1, 1.45)
    const want = inside ? 0 : lerp(near, Math.max(near, back), k) * (subject.skiffing ? 1.25 : 1)
    const up = this.pitch > UP
    head.set(focus.x, focus.y + EYE + (subject.skiffing ? 0.35 : 0), focus.z)
    sight.gather(head, this.yaw, want + 1.5, up)
    this.raise(inside ? 0 : this.lookout.rise * k + ABOVE)
    const climb = inside || up ? 0 : this.climb(want)
    this.turn(dt, looks ? null : this.wish(dt, subject, steers, k), looks && !up ? this.over : climb)
    this.lift += clamp((climb - this.lift) * 7, -RISING, RISING) * dt

    facing(this.yaw, this.pitch - this.lift, dir)
    facing(this.yaw, this.pitch - climb, way)
    if (!inside) this.chooseSide(want, dt)
    // No farther to the side than there is room beside the head, here and where the subject is about to be.
    const beside = Math.min(this.beside(mast), this.beside(EYE_AT.addVectors(mast, this.ahead)))
    this.side += clamp((this.aim * beside - this.side) * 5, -1.6, 1.6) * dt
    this.stretch(want, dt)
    this.pass(dt)
  }

  /** How far the eye has to rise or dip here, or where the subject is about to be. */
  private climb(want: number): number {
    const { sight, mast, ahead } = this
    const now = sight.climb(mast, this.yaw, this.pitch, want)
    const soon = sight.climb(EYE_AT.addVectors(mast, ahead), this.yaw, this.pitch, want)
    return now > 0 || soon > 0 ? Math.max(now, soon) : Math.min(now, soon)
  }

  /** Lifts the point the boom hangs on above the head, as far as nothing hangs over it. */
  private raise(height: number): void {
    const { head, mast, sight } = this
    mast.copy(head)
    mast.y += height
    mast.y = head.y + height * sight.clear(head, mast)
  }

  /** How the view would turn if it were left to itself, radians per second. */
  private wish(dt: number, subject: CameraSubject, steers: boolean, k: number): Turn | null {
    const { glanceAt, outlook, brace, calm, idleLook } = this
    if (calm) {
      this.glanceAt = null
      return null
    }
    if (glanceAt) {
      const turn = this.towards(glanceAt.point, 3)
      // It counts from the moment it is seen.
      if (Math.abs(turn.yaw) < 1) glanceAt.left -= dt
      glanceAt.patience -= dt
      if (glanceAt.left <= 0 || glanceAt.patience <= 0 || this.lens) this.glanceAt = null
      return turn
    }
    if (outlook && k > 0) {
      // Somebody who has turned the camera themselves keeps their view until they get back to work.
      const busy = subject.speed > 0.5 || brace !== null
      if (idleLook < (this.own ? 4 : 0.9) || (this.own && !busy)) return null
      this.tilted ??= this.pitch
      return { yaw: this.towards(outlook.to, 1.8).yaw, pitch: (outlook.pitch - this.pitch) * 1.8 }
    }
    const pitch = !outlook && this.tilted !== null ? (this.tilted - this.pitch) * 2.4 : 0
    if (this.inside) return { yaw: 0, pitch }
    if (brace !== null) {
      const off = wrap(brace - this.yaw)
      return { yaw: idleLook > 0.25 ? Math.sign(off) * Math.max(0, Math.abs(off) - 0.62) * 2.6 : 0, pitch }
    }
    // After a moment without touching the camera it drifts behind the direction of travel.
    if (outlook || idleLook < 1.1 || subject.speed < 2) return { yaw: 0, pitch }
    const off = wrap(subject.yaw - this.yaw)
    // Whoever walks towards the camera wants to go there; the view would chase them round in a circle.
    const away = steers && !subject.skiffing ? clamp((Math.PI - Math.abs(off)) / 1.05, 0, 1) : 1
    return { yaw: off * (subject.skiffing ? 1.7 : 0.55) * Math.min(1, (idleLook - 1.1) * 1.4) * away, pitch: pitch + (subject.skiffing ? (-0.16 - this.pitch) * 0.8 : 0) }
  }

  private towards(point: THREE.Vector3, rate: number): Turn {
    const dx = point.x - this.focus.x
    const dz = point.z - this.focus.z
    const pitch = Math.atan2(point.y - this.focus.y - EYE, Math.hypot(dx, dz) + this.boom)
    return { yaw: wrap(Math.atan2(dx, -dz) - this.yaw) * rate, pitch: (clamp(pitch - 0.05, -0.7, 0.5) - this.pitch) * rate }
  }

  /** Turns without the player's hand: gently, never fast, and never with a jerk. `climb`: how far the eye has to rise. */
  private turn(dt: number, wish: Turn | null, climb: number): void {
    let yaw = wish?.yaw ?? 0
    let pitch = wish?.pitch ?? 0
    // A steady camera only turns as far as it takes to keep the subject in the picture.
    let over = (this.calm ? climb - clamp(climb, -0.3, 0.3) - this.over : climb - this.over) * 5
    const slow = Math.min(1, EASY_TURN / Math.max(1e-6, Math.hypot(yaw, pitch - over)))
    yaw *= slow
    pitch *= slow
    over *= slow
    const most = EASY_START * dt
    this.spin.yaw += clamp(yaw - this.spin.yaw, -most, most)
    this.spin.pitch += clamp(pitch - this.spin.pitch, -most, most)
    this.tipping += clamp(over - this.tipping, -most, most)
    this.yaw = wrap(this.yaw + this.spin.yaw * dt)
    this.pitch = clamp(this.pitch + this.spin.pitch * dt, -1.25, 1.1)
    this.over += this.tipping * dt
    if (this.tilted !== null && !this.outlook && Math.abs(this.pitch - this.tilted) < 0.01) this.tilted = null
  }

  /** How far the camera has stepped back for an outlook, 0 to 1. */
  private stepBack(dt: number, subject: CameraSubject): number {
    const { outlook } = this
    if (outlook) this.lookout = outlook
    else this.own = false
    const on = outlook !== null && !this.inside && !subject.skiffing
    this.wide = clamp(this.wide + ((on ? 1 : -1) * dt) / STEP_BACK, 0, 1)
    const u = this.wide
    return u * u * (3 - 2 * u)
  }

  /** Share of the step to the wanted shoulder that a wall leaves room for. */
  private beside(from: THREE.Vector3): number {
    const { sight, aim, yaw } = this
    const to = PIVOT.set(Math.cos(yaw) * aim, 0, Math.sin(yaw) * aim).add(from)
    return Math.min(sight.clear(from, to, WALL), sight.freeOfLow(from, to, WALL))
  }

  /**
   * Longest boom there is room for behind a shoulder, metres; leaves in PIVOT where it is fixed.
   * What counts is the way the eye really takes: beside the head, back from there, and in sight of the head.
   * `soon`: whether to look at the walls where the subject is about to be. Over the ground the eye rises by itself.
   */
  private room(side: number, want: number, soon = false): number {
    const { head, mast, dir, way, sight } = this
    EYE_AT.set(Math.cos(this.yaw) * side, 0, Math.sin(this.yaw) * side).add(mast)
    PIVOT.lerpVectors(mast, EYE_AT, Math.min(sight.clear(mast, EYE_AT), sight.freeOfLow(mast, EYE_AT)))
    EYE_AT.copy(PIVOT).addScaledVector(dir, -want)
    let share = soon ? sight.clear(PIVOT, EYE_AT) : sight.free(PIVOT, EYE_AT)
    share = Math.min(share, sight.freeOfLow(PIVOT, EYE_AT.copy(PIVOT).addScaledVector(way, -want)))
    let boom = want * share
    for (let i = 0; i < 3; i++) {
      const seen = sight.clear(head, EYE_AT.copy(PIVOT).addScaledVector(dir, -boom))
      if (seen >= 1) break
      boom *= seen
    }
    return boom
  }

  /** Looks for another way past what is in the way: over the other shoulder, or a step aside. Takes its time over it. */
  private chooseSide(want: number, dt: number): void {
    const { sight, head, dir } = this
    let lost = 0
    const cost = (side: number): number => {
      const boom = this.room(side, want)
      lost = want - boom
      return lost + sight.clutter(head, EYE_AT.copy(PIVOT).addScaledVector(dir, -boom)) + 0.5 * Math.abs(side - SHOULDER)
    }
    const now = cost(this.aim)
    if (this.aim === SHOULDER && now < 0.35) {
      this.hidden = 0
      return
    }
    // A wall is dealt with at once. A post that only passes by is not worth a step.
    this.hidden += lost > 0.5 ? dt * 7 : dt
    let best = this.aim
    let least = now - 0.35
    for (const side of SIDES) {
      const c = cost(side)
      if (side === SHOULDER) this.open = c < 0.05 ? this.open + dt : 0
      if (c >= least) continue
      best = side
      least = c
    }
    if (best === this.aim) this.hidden = 0
    if (this.open > 0.8) best = SHOULDER
    else if (this.hidden < 0.35) return
    this.aim = best
    this.hidden = this.open = 0
  }

  /** Comes in when something is about to block the view; waits before it goes back out, and does so slowly. */
  private stretch(want: number, dt: number): void {
    const { inside, head, mast, ahead } = this
    let free = want
    let soon = want
    if (!inside) {
      head.add(ahead)
      mast.add(ahead)
      soon = this.room(this.side, want, true)
      head.sub(ahead)
      mast.sub(ahead)
      free = this.room(this.side, want)
    }
    this.pivot.copy(inside ? head : PIVOT)
    const room = Math.min(free, soon)
    if (room < want - 0.01 && room <= this.limit) {
      this.limit = room
      this.freeFor = 0
    } else if ((this.freeFor += dt) > HOLD) {
      this.limit = this.limit > want ? Number.POSITIVE_INFINITY : this.limit + 3 * dt
    }
    const goal = Math.min(want, this.limit)
    this.boom = Math.min(free, lerp(this.boom, goal, 1 - Math.exp(-(inside ? 26 : goal < this.boom ? 9 : 4.5) * dt)))
  }

  /** Steps aside for a trunk that the eye would run into. */
  private pass(dt: number): void {
    const { sight, yaw, inside } = this
    const need = inside ? 0 : sight.aside(this.seat(PIVOT), yaw, this.dodge)
    this.dodge += clamp((need - this.dodge) * 12, -3, 3) * dt
    if (Math.abs(this.dodge) < 0.01) return
    EYE_AT.set(Math.cos(yaw) * this.dodge, 0, Math.sin(yaw) * this.dodge).add(PIVOT)
    this.dodge *= sight.clear(PIVOT, EYE_AT)
  }

  /** Where the boom ends. */
  private seat(out: THREE.Vector3): THREE.Vector3 {
    return out.lerpVectors(this.head, this.pivot, Math.min(1, this.boom / 1.2)).addScaledVector(this.dir, -this.boom)
  }

  private place(): void {
    const { camera, yaw, dodge } = this
    const eye = this.seat(camera.position)
    eye.x += Math.cos(yaw) * dodge
    eye.z += Math.sin(yaw) * dodge
    if (!this.inside) {
      eye.lerpVectors(this.head, eye, this.sight.clear(this.head, eye))
      this.sight.keepOff(eye)
    }
    eye.y = Math.max(eye.y, this.ground.heightAt(eye.x, eye.z) + 0.35)
    camera.rotation.set(this.pitch - this.over - this.bow, -yaw, 0)
  }

  private shake(dt: number): void {
    const { knock } = this
    if (knock.strength === 0) return
    knock.time += dt
    this.camera.position.y -= knock.strength * Math.exp(-9 * knock.time) * Math.sin(36 * knock.time)
    if (knock.time > 1) knock.strength = 0
  }

  private glideBack(back: NonNullable<CameraRig['back']>, dt: number): void {
    const { camera } = this
    if (back.time === 0) back.seconds = this.calm || back.position.distanceTo(camera.position) > 16 ? 0 : unhurried(back.quaternion, camera.quaternion, 0.8, 1.8)
    back.time += dt
    const u = back.seconds > 0 ? clamp(back.time / back.seconds, 0, 1) : 1
    const k = u * u * (3 - 2 * u)
    camera.position.lerpVectors(back.position, this.tmp.copy(camera.position), k)
    camera.quaternion.slerpQuaternions(back.quaternion, this.tmpQ.copy(camera.quaternion), k)
    this.applyLens(lerp(back.fov, this.fov, k), lerp(SHOT_SPAN, ROAM_SPAN, k))
    if (u >= 1) this.back = null
  }

  private updateShot(dt: number): void {
    const shot = this.shotNow as CameraShot
    const from = this.shotFrom
    if (!from) return
    const { camera } = this
    this.m.lookAt(shot.position, shot.lookAt, this.up)
    this.tmpQ.setFromRotationMatrix(this.m)
    const ease = shot.ease ?? 1.1
    const seconds = this.calm || ease <= 0 ? 0 : unhurried(from.quaternion, this.tmpQ, ease, ease * 1.6)
    this.shotTime += dt
    const u = seconds <= 0 ? 1 : clamp(this.shotTime / seconds, 0, 1)
    const k = u * u * (3 - 2 * u)
    this.fov = lerp(from.fov, shot.fov ?? 40, k)
    const farther = this.applyLens(this.fov, lerp(ROAM_SPAN, SHOT_SPAN, k))
    // A narrow screen shows the same picture from farther back.
    this.tmp.lerpVectors(shot.lookAt, shot.position, farther)
    camera.position.lerpVectors(from.position, this.tmp, k)
    camera.quaternion.slerpQuaternions(from.quaternion, this.tmpQ, k)
  }
}
