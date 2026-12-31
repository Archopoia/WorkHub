import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import { hull, pipe, sheet } from '@/engine/kit/shapes'
import { shadows } from '@/engine/kit/bake'
import { ink } from '@/engine/render/InkMaterial'
import { clamp, lerp } from '@/world/noise'

/**
 * What carries the player across the dunes. Styles differ in looks only: speed, grip and
 * handling live in MOVEMENT and are the same whatever is ridden.
 */
export type MountStyle = 'skiff' | 'ray' | 'board'

export interface MountLook {
  style: MountStyle
  hull: string
  sail: string
  trim: string
}

export const FIRST_MOUNT: MountLook = { style: 'skiff', hull: PAINT.wood, sail: PAINT.coral, trim: PAINT.gold }

export class Mount {
  readonly object = new THREE.Group()
  /** Height of the deck above the sand. */
  deck = 0.42
  /** Where somebody who comes along sits: at the very back, legs over the edge, looking at the land that is left behind. */
  readonly seat = new THREE.Object3D()
  private readonly body = new THREE.Group()
  private readonly wings: THREE.Object3D[] = []
  private sail: THREE.Object3D | null = null
  private shown = 0
  private time = 0
  private readonly basis = new THREE.Matrix4()
  private readonly q = new THREE.Quaternion()

  constructor(readonly look: MountLook) {
    this.object.add(this.body)
    this.object.visible = false
    if (look.style === 'ray') this.buildRay()
    else if (look.style === 'board') this.buildBoard()
    else this.buildSkiff()
    shadows(this.object)
    this.seat.position.set(0, this.deck - 0.36, 1.02)
    this.seat.rotation.y = Math.PI
    this.body.add(this.seat)
  }

  /** `present` unfolds or folds the mount; the rest only bends its pose. */
  update(dt: number, present: boolean, position: THREE.Vector3, yaw: number, normal: THREE.Vector3, lean: number, speed: number): void {
    this.time += dt
    this.shown = lerp(this.shown, present ? 1 : 0, 1 - Math.exp(-(present ? 9 : 14) * dt))
    this.object.visible = this.shown > 0.03
    if (!this.object.visible) return
    this.object.position.copy(position)
    const f = new THREE.Vector3(Math.sin(yaw), 0, -Math.cos(yaw))
    const r = new THREE.Vector3().crossVectors(f, normal).normalize()
    const back = new THREE.Vector3().crossVectors(r, normal).normalize()
    this.basis.makeBasis(r, normal, back)
    this.q.setFromRotationMatrix(this.basis)
    this.object.quaternion.slerp(this.q, 1 - Math.exp(-14 * dt))
    const s = this.shown
    this.body.scale.set(s, s, lerp(0.4, 1, s))
    this.body.rotation.z = -lean * clamp(speed / 14, 0, 1) * 0.42
    this.body.position.y = Math.sin(this.time * 11) * 0.012 * clamp(speed / 10, 0, 1)
    if (this.sail) this.sail.rotation.y = -0.12 - lean * 0.35 + Math.sin(this.time * 3.1) * 0.025
    const beat = Math.sin(this.time * (2.2 + speed * 0.16))
    this.wings.forEach((w, i) => {
      w.rotation.z = (i === 0 ? -1 : 1) * (0.12 + beat * 0.24)
    })
  }

  private add(geometry: THREE.BufferGeometry, material: THREE.Material, parent: THREE.Object3D = this.body): THREE.Mesh {
    const mesh = new THREE.Mesh(geometry, material)
    parent.add(mesh)
    return mesh
  }

  private buildSkiff(): void {
    const { hull: wood, sail, trim } = this.look
    const planks = ink({ color: wood, pattern: 'plank', scale: 0.14, local: true })
    const dark = ink({ color: PAINT.bark, local: true })
    const metal = ink({ color: trim, local: true })
    this.add(
      hull([
        { z: -2.35, w: 0.03, top: 0.98, bottom: 0.9 },
        { z: -2.05, w: 0.11, top: 0.72, bottom: 0.5 },
        { z: -1.55, w: 0.26, top: 0.52, bottom: 0.27 },
        { z: -0.8, w: 0.4, top: 0.44, bottom: 0.19 },
        { z: 0.1, w: 0.44, top: 0.42, bottom: 0.17 },
        { z: 0.85, w: 0.38, top: 0.44, bottom: 0.2 },
        { z: 1.3, w: 0.24, top: 0.56, bottom: 0.33 },
        { z: 1.5, w: 0.05, top: 0.72, bottom: 0.6 },
      ]),
      planks,
    )
    for (const s of [1, -1]) {
      this.add(
        hull(
          [
            { z: -1.75, w: 0.02, top: 0.36, bottom: 0.32, x: 0.95 * s },
            { z: -1.4, w: 0.055, top: 0.15, bottom: 0.05, x: 0.95 * s },
            { z: 0.1, w: 0.065, top: 0.12, bottom: 0, x: 0.95 * s },
            { z: 1.0, w: 0.05, top: 0.14, bottom: 0.04, x: 0.95 * s },
            { z: 1.25, w: 0.02, top: 0.26, bottom: 0.21, x: 0.95 * s },
          ],
          8,
        ),
        metal,
      )
      this.add(pipe([[0.3 * s, 0.36, -0.85], [0.62 * s, 0.38, -0.86], [0.95 * s, 0.1, -0.88]], 0.028, 7), dark)
      this.add(pipe([[0.3 * s, 0.36, 0.55], [0.62 * s, 0.38, 0.56], [0.95 * s, 0.1, 0.58]], 0.028, 7), dark)
    }
    const mast = this.add(new THREE.CylinderGeometry(0.03, 0.045, 3.3, 9), dark)
    mast.position.set(0, 2.0, -0.95)
    mast.rotation.x = 0.1
    const rig = new THREE.Group()
    rig.position.set(0, 0, -0.95)
    this.body.add(rig)
    const v = (y: number, z: number): THREE.Vector3 => new THREE.Vector3(0, y, z)
    this.add(sheet([v(3.5, 0.16), v(1.0, 0.02), v(0.92, -1.42), v(2.35, -0.72)], 0.34, 12), ink({ color: sail, pattern: 'cloth', scale: 0.3, local: true, side: THREE.DoubleSide }), rig)
    this.add(sheet([v(3.5, 0.17), v(3.0, 0.13), v(2.62, -0.5), v(2.9, -0.44)], 0.1, 6), ink({ color: trim, local: true, side: THREE.DoubleSide }), rig)
    this.add(pipe([[0, 3.52, 0.18], [0, 2.3, -0.76], [0, 0.88, -1.46]], 0.022, 7), dark, rig)
    this.sail = rig
    const bar = this.add(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8), metal)
    bar.rotation.z = Math.PI / 2
    bar.position.set(0, 1.36, -0.62)
    this.add(pipe([[0, 0.42, -0.86], [0, 0.95, -0.74], [0, 1.36, -0.62]], 0.022, 7), metal)
    const lamp = this.add(new THREE.SphereGeometry(0.075, 12, 9), ink({ color: PAINT.lemon, glow: 1, local: true }))
    lamp.position.set(0, 1.02, -2.4)
  }

  private buildRay(): void {
    const { hull: skin, sail, trim } = this.look
    const hide = ink({ color: skin, pattern: 'bone', scale: 0.35, local: true })
    this.add(
      hull(
        [
          { z: -1.75, w: 0.16, top: 0.5, bottom: 0.34 },
          { z: -1.35, w: 0.42, top: 0.56, bottom: 0.24 },
          { z: -0.5, w: 0.56, top: 0.5, bottom: 0.16 },
          { z: 0.5, w: 0.48, top: 0.46, bottom: 0.18 },
          { z: 1.3, w: 0.22, top: 0.46, bottom: 0.26 },
          { z: 1.8, w: 0.06, top: 0.44, bottom: 0.34 },
        ],
        14,
      ),
      hide,
    )
    this.add(pipe([[0, 0.4, 1.7], [0.08, 0.46, 2.5], [-0.05, 0.56, 3.4]], 0.028, 6), hide)
    for (const s of [-1, 1]) {
      const wing = new THREE.Group()
      wing.position.set(0.38 * s, 0.4, 0)
      const P = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(x * s, 0, z)
      this.add(sheet(s > 0 ? [P(0, -1.3), P(0, 1.0), P(1.9, 0.25), P(1.5, -0.35)] : [P(0, 1.0), P(0, -1.3), P(1.5, -0.35), P(1.9, 0.25)], 0.12, 10), ink({ color: sail, pattern: 'cloth', scale: 0.34, local: true, side: THREE.DoubleSide }), wing)
      this.body.add(wing)
      this.wings.push(wing)
      const eye = this.add(new THREE.SphereGeometry(0.07, 10, 8), ink({ color: trim, glow: 1, local: true }))
      eye.position.set(0.3 * s, 0.52, -1.42)
      const horn = this.add(pipe([[0.14 * s, 0.4, -1.65], [0.24 * s, 0.36, -2.0], [0.16 * s, 0.4, -2.3]], 0.05, 7), hide)
      horn.name = 'horn'
    }
    const saddle = this.add(new THREE.TorusGeometry(0.4, 0.045, 7, 22), ink({ color: trim, local: true }))
    saddle.rotation.x = Math.PI / 2
    saddle.position.set(0, 0.5, 0)
    this.deck = 0.48
  }

  private buildBoard(): void {
    const { hull: wood, sail, trim } = this.look
    this.add(
      hull(
        [
          { z: -1.7, w: 0.05, top: 0.62, bottom: 0.57 },
          { z: -1.35, w: 0.22, top: 0.34, bottom: 0.27 },
          { z: -0.7, w: 0.34, top: 0.22, bottom: 0.13 },
          { z: 0.5, w: 0.35, top: 0.2, bottom: 0.11 },
          { z: 1.15, w: 0.24, top: 0.26, bottom: 0.18 },
          { z: 1.35, w: 0.08, top: 0.34, bottom: 0.29 },
        ],
        10,
      ),
      ink({ color: wood, pattern: 'plank', scale: 0.12, local: true }),
    )
    const stripe = this.add(new THREE.BoxGeometry(0.1, 0.012, 1.5), ink({ color: sail, local: true }))
    stripe.position.set(0, 0.226, -0.1)
    const fin = this.add(new THREE.ConeGeometry(0.09, 0.34, 4), ink({ color: trim, local: true }))
    fin.position.set(0, 0.42, 1.12)
    fin.scale.x = 0.25
    this.deck = 0.215
  }
}

/** Cloth wing that opens between the hands while gliding. Decorative: the fall speed is a constant. */
export class Glider {
  readonly object = new THREE.Group()
  private open = 0

  constructor(color: string, trim: string) {
    const cloth = ink({ color, pattern: 'cloth', scale: 0.4, local: true, side: THREE.DoubleSide })
    const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z)
    for (const s of [1, -1]) {
      const nose = v(0, 0.12, -0.85)
      const tip = v(2.15 * s, 0.28, 0.55)
      const mid = v(1.05 * s, 0.1, 0.62)
      const tail = v(0, 0, 0.82)
      const g = s > 0 ? sheet([nose, tip, mid, tail], -0.18, 10) : sheet([nose, tail, mid, tip], -0.18, 10)
      this.object.add(new THREE.Mesh(g, cloth))
      this.object.add(new THREE.Mesh(pipe([[0, 0.12, -0.86], [1.15 * s, 0.26, -0.18], [2.17 * s, 0.28, 0.56]], 0.022, 6), ink({ color: trim, local: true })))
    }
    this.object.add(new THREE.Mesh(pipe([[0, 0.13, -0.88], [0, 0.08, 0], [0, 0, 0.84]], 0.022, 6), ink({ color: trim, local: true })))
    this.object.visible = false
    shadows(this.object)
  }

  update(dt: number, gliding: boolean, position: THREE.Vector3, yaw: number, bank: number, time: number): void {
    this.open = lerp(this.open, gliding ? 1 : 0, 1 - Math.exp(-(gliding ? 10 : 16) * dt))
    this.object.visible = this.open > 0.04
    if (!this.object.visible) return
    this.object.position.set(position.x, position.y + 1.86, position.z)
    this.object.rotation.set(-0.1 + Math.sin(time * 2.1) * 0.03, -yaw, -bank * 0.3, 'YXZ')
    this.object.scale.set(this.open, lerp(0.3, 1, this.open), lerp(0.5, 1, this.open))
  }
}
