import * as THREE from 'three'
import { clamp, lerp } from '@/world/noise'
import type { InputFrame } from './input/Input'
import { covers, MOVEMENT, wrap, type Ground, type SolidIndex } from './player/Mover'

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
/** Fastest turn the camera ever makes by itself in an outlook, radians per second. */
const EASY_TURN = 0.7
/** Width-to-height ratio of the area that must stay in view while roaming, and in a composed shot. */
const ROAM_SPAN = 0.8
const SHOT_SPAN = 1.25
/** Things up to this far above eye level are looked over instead of stopping the camera. */
const LOW = 0.9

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
  private boom = 6.2
  private fov = 55
  private readonly focus = new THREE.Vector3()
  private shotNow: CameraShot | null = null
  private shotFrom: { position: THREE.Vector3; quaternion: THREE.Quaternion; fov: number } | null = null
  private shotTime = 0
  private readonly tmp = new THREE.Vector3()
  private readonly tmpQ = new THREE.Quaternion()
  private readonly m = new THREE.Matrix4()
  private readonly up = new THREE.Vector3(0, 1, 0)
  private width = 1
  private height = 1
  private idleLook = 0
  /** Extra downward angle that carries the camera over low things behind the subject. */
  private over = 0
  /** Heading of a body that is hard at work; the view swings round far enough to see it. */
  brace: number | null = null
  /** Set every frame while the player stands where a place wants to be seen as a whole. */
  outlook: Outlook | null = null
  /** The last outlook, for coming back from it. */
  private lookout: Outlook = { to: new THREE.Vector3(), back: 6.2, rise: 0, pitch: -0.12 }
  /** 0 close behind the player, 1 fully stepped back. */
  private wide = 0
  /** Tilt before an outlook changed it; given back afterwards unless the player has tilted it themselves. */
  private tilted: number | null = null
  /** The player has turned the camera since this outlook began. */
  private own = false
  private knock = { strength: 0, time: 0 }
  private glanceAt: { point: THREE.Vector3; left: number } | null = null
  /** Where a composed shot ended; the view glides back from there. */
  private back: { position: THREE.Vector3; quaternion: THREE.Quaternion; fov: number; time: number } | null = null

  constructor(
    private readonly ground: Ground,
    private readonly solids: SolidIndex,
  ) {
    this.camera.rotation.order = 'YXZ'
  }

  get firstPerson(): boolean {
    return this.distance < 1.4
  }

  get inShot(): boolean {
    return this.shotNow !== null
  }

  /** Horizontal forward of the view, for camera-relative walking. */
  forward(out: THREE.Vector3): THREE.Vector3 {
    return out.set(Math.sin(this.yaw), 0, -Math.cos(this.yaw))
  }

  /** Size of the picture in CSS pixels. */
  resize(width: number, height: number): void {
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    this.camera.aspect = this.width / this.height
    this.applyLens(this.fov, ROAM_SPAN)
  }

  /** Sets the lens; on tall or narrow screens the angle widens until `span`, a width-to-height ratio, stays in view. */
  private applyLens(fov: number, span: number): void {
    const { width, height, camera } = this
    const half = Math.tan(THREE.MathUtils.degToRad(fov) / 2)
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.min(1.9, Math.max(half, (half * span * height) / width))))
    camera.updateProjectionMatrix()
  }

  /** Frames a composed shot; the player keeps control of nothing but the story. */
  shot(shot: CameraShot): void {
    this.shotFrom = { position: this.camera.position.clone(), quaternion: this.camera.quaternion.clone(), fov: this.fov }
    this.shotNow = shot
    this.shotTime = 0
  }

  /** Gives the view back to the player, gliding from the composed shot to a place behind them. */
  release(): void {
    if (this.shotNow) this.back = { position: this.camera.position.clone(), quaternion: this.camera.quaternion.clone(), fov: this.fov, time: 0 }
    this.shotNow = null
    this.shotFrom = null
  }

  /** A small knock that settles at once: two heavy things have met. `strength` 0..1. */
  kick(strength: number): void {
    if (this.calm || strength <= 0) return
    this.knock = { strength: Math.min(0.11, 0.11 * strength), time: 0 }
  }

  /** Turns the eyes towards something for a moment. Looking around oneself ends it at once. */
  glance(point: THREE.Vector3, seconds = 2.2): void {
    this.glanceAt = { point: point.clone(), left: seconds }
  }

  /** Puts the camera behind the subject at once (after a teleport). */
  snap(subject: CameraSubject): void {
    this.yaw = subject.yaw
    this.focus.copy(subject.position)
    this.boom = this.distance
    this.back = null
    this.update(1 / 60, subject, { moveX: 0, moveY: 0, lookX: 0, lookY: 0, zoom: 0 })
  }

  update(dt: number, subject: CameraSubject, input: InputFrame): void {
    if (this.shotNow) {
      this.updateShot(dt)
      return
    }
    if (this.back?.time === 0) {
      this.yaw = subject.yaw
      this.pitch = -0.12
      this.focus.copy(subject.position)
      this.boom = Math.min(this.distance, 5)
    }
    const gain = this.lens ? 0.45 : 1
    this.yaw = wrap(this.yaw + input.lookX * gain)
    this.pitch = clamp(this.pitch - input.lookY * gain, -1.25, 1.1)
    this.distance = clamp(this.distance * Math.exp(input.zoom * 0.14), 1, 13)
    this.idleLook = input.lookX !== 0 || input.lookY !== 0 ? 0 : this.idleLook + dt
    const first = this.firstPerson || this.lens

    const k = this.stepBack(dt, subject, input)
    if (this.glanceAt) this.turnTo(this.glanceAt, input, dt)
    else if (this.outlook && k > 0) this.settleInto(this.outlook, subject.speed > 0.5 || this.brace !== null, dt)
    else if (this.brace !== null && !this.calm && !first && this.idleLook > 0.25) {
      const off = wrap(this.yaw - this.brace)
      const most = 0.62
      if (Math.abs(off) > most) this.yaw = wrap(this.yaw - (off - Math.sign(off) * most) * (1 - Math.exp(-2.6 * dt)))
    }

    // After a moment without touching the camera it drifts behind the direction of travel.
    if (!this.calm && !this.glanceAt && !this.outlook && this.brace === null && this.idleLook > 1.1 && subject.speed > 2 && !first) {
      const pull = (subject.skiffing ? 1.7 : 0.55) * Math.min(1, (this.idleLook - 1.1) * 1.4)
      this.yaw = wrap(this.yaw + wrap(subject.yaw - this.yaw) * (1 - Math.exp(-pull * dt)))
      if (subject.skiffing) this.pitch = lerp(this.pitch, -0.16, 1 - Math.exp(-0.8 * dt))
    }

    const follow = 1 - Math.exp(-(subject.skiffing ? 16 : 22) * dt)
    this.focus.x = lerp(this.focus.x, subject.position.x, follow)
    this.focus.z = lerp(this.focus.z, subject.position.z, follow)
    this.focus.y = lerp(this.focus.y, subject.position.y, 1 - Math.exp(-12 * dt))
    if (this.focus.distanceToSquared(subject.position) > 90) this.focus.copy(subject.position)

    const rush = this.calm ? 0 : clamp((subject.speed - MOVEMENT.run) / 20, 0, 1) * 13
    this.fov = lerp(this.fov, this.lens ? 22 : 55 + rush, 1 - Math.exp(-9 * dt))
    this.applyLens(this.fov, ROAM_SPAN)

    const eyeY = this.focus.y + EYE + (subject.skiffing ? 0.35 : 0) + (first ? 0 : this.lookout.rise * k)
    // On narrow screens it takes more distance to show as much.
    const back = this.lookout.back * clamp(1.6 / this.camera.aspect, 1, 1.45)
    let want = first ? 0 : lerp(this.distance, Math.max(this.distance, back), k) * (subject.skiffing ? 1.25 : 1)
    this.over = lerp(this.over, first ? 0 : this.overLowThings(this.focus.x, eyeY, this.focus.z, want), 1 - Math.exp(-7 * dt))
    const pitch = this.pitch - this.over
    const cp = Math.cos(pitch)
    const dir = this.tmp.set(Math.sin(this.yaw) * cp, Math.sin(pitch), -Math.cos(this.yaw) * cp)
    if (!first) want = this.clearBoom(this.focus.x, eyeY, this.focus.z, dir, want)
    // Come in fast when something blocks the view, drift back out slowly.
    this.boom = want < this.boom ? lerp(this.boom, want, 1 - Math.exp(-26 * dt)) : lerp(this.boom, want, 1 - Math.exp(-4.5 * dt))
    const side = first ? 0 : Math.min(0.45, this.boom * 0.08)
    const px = this.focus.x - dir.x * this.boom + Math.cos(this.yaw) * side
    const pz = this.focus.z - dir.z * this.boom + Math.sin(this.yaw) * side
    let py = eyeY - dir.y * this.boom + (first ? 0 : 0.25)
    py = Math.max(py, this.ground.heightAt(px, pz) + 0.35)
    this.knock.time += dt
    py -= this.knock.strength * Math.exp(-9 * this.knock.time) * Math.sin(36 * this.knock.time)
    this.camera.position.set(px, py, pz)
    this.camera.rotation.set(pitch, -this.yaw, 0)
    if (this.back) this.glideBack(this.back, dt)
  }

  /** How far the camera has stepped back for an outlook, 0 to 1. */
  private stepBack(dt: number, subject: CameraSubject, input: InputFrame): number {
    const { outlook } = this
    if (outlook) this.lookout = outlook
    const on = outlook !== null && !this.firstPerson && !this.lens && !subject.skiffing
    this.wide = clamp(this.wide + ((on ? 1 : -1) * dt) / STEP_BACK, 0, 1)
    if (!outlook) this.own = false
    else if (input.lookX !== 0 || input.lookY !== 0) this.own = true
    if (input.lookY !== 0) this.tilted = null
    if (!outlook && this.tilted !== null) {
      this.pitch = lerp(this.pitch, this.tilted, 1 - Math.exp(-2.4 * dt))
      if (Math.abs(this.pitch - this.tilted) < 0.01) this.tilted = null
    }
    const u = this.wide
    return u * u * (3 - 2 * u)
  }

  /** Turns gently to what an outlook is about. Somebody who has turned the camera themselves keeps their view until they get back to work. */
  private settleInto({ to, pitch }: Outlook, busy: boolean, dt: number): void {
    if (this.calm || this.idleLook < (this.own ? 4 : 0.9) || (this.own && !busy)) return
    const k = 1 - Math.exp(-1.8 * dt)
    const off = wrap(Math.atan2(to.x - this.focus.x, -(to.z - this.focus.z)) - this.yaw)
    this.yaw = wrap(this.yaw + clamp(off * k, -EASY_TURN * dt, EASY_TURN * dt))
    this.tilted ??= this.pitch
    this.pitch = lerp(this.pitch, pitch, k)
  }

  private turnTo(glance: { point: THREE.Vector3; left: number }, input: InputFrame, dt: number): void {
    glance.left -= dt
    if (glance.left <= 0 || input.lookX !== 0 || input.lookY !== 0 || this.lens) {
      this.glanceAt = null
      return
    }
    const dx = glance.point.x - this.focus.x
    const dz = glance.point.z - this.focus.z
    const k = 1 - Math.exp(-(this.calm ? 1.6 : 3.2) * dt)
    this.yaw = wrap(this.yaw + wrap(Math.atan2(dx, -dz) - this.yaw) * k)
    const pitch = Math.atan2(glance.point.y - this.focus.y - EYE, Math.hypot(dx, dz) + this.boom)
    this.pitch = lerp(this.pitch, clamp(pitch - 0.05, -0.7, 0.5), k)
  }

  private glideBack(back: NonNullable<CameraRig['back']>, dt: number): void {
    back.time += dt
    const u = clamp(back.time / 0.8, 0, 1)
    const k = u * u * (3 - 2 * u)
    this.camera.position.lerpVectors(back.position, this.tmp.copy(this.camera.position), k)
    this.camera.quaternion.slerpQuaternions(back.quaternion, this.tmpQ.copy(this.camera.quaternion), k)
    this.applyLens(lerp(back.fov, this.fov, k), lerp(SHOT_SPAN, ROAM_SPAN, k))
    if (u >= 1) this.back = null
  }

  /** How far the view must tip to look over waist-high things behind the subject. */
  private overLowThings(x: number, y: number, z: number, want: number): number {
    const cp = Math.cos(this.pitch)
    const sp = Math.sin(this.pitch)
    const ux = Math.sin(this.yaw)
    const uz = -Math.cos(this.yaw)
    let tip = this.pitch
    for (let d = 0.8; d <= want; d += 0.4) {
      const px = x - ux * cp * d
      const pz = z - uz * cp * d
      const py = y - sp * d
      this.solids.near(px, pz, (s) => {
        if (s.top > y + LOW || py > s.top + 0.25 || py < s.bottom || !covers(s, px, pz, 0.25)) return
        tip = Math.min(tip, Math.asin(clamp((y - s.top - 0.4) / d, -0.95, 1)))
      })
    }
    return Math.min(this.pitch - tip, 0.75)
  }

  private clearBoom(x: number, y: number, z: number, dir: THREE.Vector3, want: number): number {
    let best = want
    for (let d = 0.6; d <= want; d += 0.35) {
      const px = x - dir.x * d
      const pz = z - dir.z * d
      const py = y - dir.y * d
      let hit = py < this.ground.heightAt(px, pz) + 0.2
      if (!hit) {
        this.solids.near(px, pz, (s) => {
          if (hit || s.top <= y + LOW || py > s.top + 0.2 || py < s.bottom - 0.2) return
          hit = covers(s, px, pz, 0.2)
        })
      }
      if (hit) {
        best = Math.max(0.5, d - 0.4)
        break
      }
    }
    return best
  }

  private updateShot(dt: number): void {
    const shot = this.shotNow as CameraShot
    const from = this.shotFrom
    this.shotTime += dt
    const ease = shot.ease ?? 1.1
    const u = ease <= 0 ? 1 : clamp(this.shotTime / ease, 0, 1)
    const k = u * u * (3 - 2 * u)
    this.m.lookAt(shot.position, shot.lookAt, this.up)
    this.tmpQ.setFromRotationMatrix(this.m)
    if (from) {
      this.camera.position.lerpVectors(from.position, shot.position, k)
      this.camera.quaternion.slerpQuaternions(from.quaternion, this.tmpQ, k)
      this.fov = lerp(from.fov, shot.fov ?? 40, k)
      this.applyLens(this.fov, lerp(ROAM_SPAN, SHOT_SPAN, k))
    }
  }
}
