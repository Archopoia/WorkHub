import * as THREE from 'three'
import { smoothstep } from '@/world/noise'
import type { Ferry } from './stage'

/** Points nearer to each other than this are one, metres. */
const SAME = 0.01

const P = new THREE.Vector3()
const T = new THREE.Vector3()

/** One thing on its way along a smooth line, from where it is through a few points, in so many seconds. */
export class Passage {
  private readonly line: THREE.CatmullRomCurve3 | null
  private t = 0

  /** `way`: points in the world. */
  constructor(
    private readonly object: THREE.Object3D,
    way: readonly THREE.Vector3[],
    private readonly seconds: number,
    private readonly how: Ferry = {},
  ) {
    const points = [object.getWorldPosition(new THREE.Vector3())]
    for (const p of way) if (p.distanceTo(points[points.length - 1] as THREE.Vector3) > SAME) points.push(p)
    this.line = points.length > 1 ? new THREE.CatmullRomCurve3(points, false, 'centripetal') : null
  }

  get done(): boolean {
    return this.t >= 1
  }

  tick(dt: number): void {
    if (this.done) return
    this.t = this.seconds > 0 ? Math.min(1, this.t + dt / this.seconds) : 1
    const { object, line, how } = this
    if (!line) return
    const u = how.even ? this.t : smoothstep(0, 1, this.t)
    line.getPointAt(u, P)
    object.position.copy(object.parent ? object.parent.worldToLocal(P) : P)
    if (how.turn === false) return
    line.getTangentAt(u, T)
    // Something that goes straight up or down has no heading of its own.
    if (Math.hypot(T.x, T.z) > 0.05) object.rotation.y = Math.atan2(-T.x, -T.z)
  }
}
