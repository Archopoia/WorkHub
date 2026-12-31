import * as THREE from 'three'
import { JOINTS, type Bones, type JointName } from './skeleton'

const Q = new THREE.Quaternion()
const Q2 = new THREE.Quaternion()
const V = new THREE.Vector3()
const V2 = new THREE.Vector3()
const V3 = new THREE.Vector3()

export interface StrandOptions {
  joints: readonly JointName[]
  /** Length of the last segment, metres. */
  tail: number
  /** How much the wind takes it. */
  drag: number
  /** Pull back to the rest shape per second. */
  stiffness: number
  gravity: number
  /** Keep the cloth at least this far behind the back, metres. */
  clearance: number
}

/**
 * A hanging strip of cloth: a short chain of points pulled by gravity, wind and speed,
 * translated into joint rotations. Purely decorative.
 */
export class Strand {
  private readonly points: THREE.Vector3[] = []
  private readonly before: THREE.Vector3[] = []
  private readonly rest: THREE.Vector3[] = []
  private readonly lengths: number[] = []
  private started = false

  constructor(
    private readonly bones: Bones,
    private readonly options: StrandOptions,
  ) {
    const { joints, tail } = options
    joints.forEach((name, i) => {
      const at = JOINTS[name].at
      const next = joints[i + 1]
      const to = next ? JOINTS[next].at : null
      const dir = to ? new THREE.Vector3(to[0] - at[0], to[1] - at[1], to[2] - at[2]) : new THREE.Vector3(0, -tail, tail * 0.05)
      this.lengths.push(dir.length())
      this.rest.push(dir.normalize())
      this.points.push(new THREE.Vector3())
      this.before.push(new THREE.Vector3())
    })
  }

  reset(): void {
    this.started = false
  }

  /** `air` is the velocity of the air relative to the wearer, m/s, world space. */
  update(dt: number, air: THREE.Vector3, time: number, seed: number): void {
    const { joints, drag, stiffness, gravity, clearance } = this.options
    const first = this.bones[joints[0] as JointName]
    const anchorBone = first.parent as THREE.Object3D
    anchorBone.updateWorldMatrix(true, false)
    const anchorQ = anchorBone.getWorldQuaternion(new THREE.Quaternion())
    const scale = anchorBone.matrixWorld.getMaxScaleOnAxis()
    const anchor = V3.copy(first.position).applyMatrix4(anchorBone.matrixWorld)
    if (!this.started) {
      let from = anchor
      this.rest.forEach((dir, i) => {
        const p = this.points[i] as THREE.Vector3
        p.copy(dir).applyQuaternion(anchorQ).multiplyScalar((this.lengths[i] as number) * scale).add(from)
        ;(this.before[i] as THREE.Vector3).copy(p)
        from = p
      })
      this.started = true
    }
    const h = Math.min(dt, 1 / 30)
    const damp = Math.exp(-2.6 * h)
    const back = V2.set(0, 0, 1).applyQuaternion(anchorQ)
    let from = anchor
    this.points.forEach((p, i) => {
      const prev = this.before[i] as THREE.Vector3
      const vx = (p.x - prev.x) * damp
      const vy = (p.y - prev.y) * damp
      const vz = (p.z - prev.z) * damp
      prev.copy(p)
      const flutter = Math.sin(time * (6.1 + i * 0.7) + seed + i * 1.3) * 0.35 + Math.sin(time * 2.3 + seed * 1.7 + i) * 0.5
      const gust = drag * (1 + 0.35 * flutter)
      p.x += vx + (air.x * gust - air.z * 0.12 * drag * flutter) * h * h * 60
      p.y += vy + (air.y * gust - gravity) * h * h * 1.0 + Math.abs(flutter) * drag * Math.hypot(air.x, air.z) * 0.12 * h * h * 60
      p.z += vz + (air.z * gust + air.x * 0.12 * drag * flutter) * h * h * 60
      const L = (this.lengths[i] as number) * scale
      V.copy(this.rest[i] as THREE.Vector3).applyQuaternion(anchorQ).multiplyScalar(L).add(from)
      p.lerp(V, 1 - Math.exp(-stiffness * h))
      const behind = (p.x - anchor.x) * back.x + (p.y - anchor.y) * back.y + (p.z - anchor.z) * back.z
      const least = clearance * scale
      if (behind < least) p.addScaledVector(back, least - behind)
      V.copy(p).sub(from).normalize()
      p.copy(from).addScaledVector(V, L)
      from = p
    })
    // Turn segments into rotations, root to tip.
    const parentQ = Q.copy(anchorQ)
    from = V3.copy(first.position).applyMatrix4(anchorBone.matrixWorld)
    joints.forEach((name, i) => {
      const p = this.points[i] as THREE.Vector3
      const dir = V.copy(p).sub(from).normalize()
      const restWorld = V2.copy(this.rest[i] as THREE.Vector3).applyQuaternion(anchorQ)
      const worldQ = Q2.setFromUnitVectors(restWorld, dir).multiply(anchorQ)
      this.bones[name].quaternion.copy(parentQ.clone().invert().multiply(worldQ))
      parentQ.copy(worldQ)
      from = p
    })
  }
}
