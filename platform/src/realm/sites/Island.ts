import * as THREE from 'three'
import { bridge } from '@/engine/kit/architecture'
import { bench, threshold, type Threshold } from '@/engine/kit/furnishing'
import { PAINT } from '@/engine/kit/paint'
import type { Game } from '@/game/Game'
import type { Scene } from '@/game/StageRunner'
import { BED } from '@/world/heightfield'
import type { Arm } from '@/world/land'
import { armId, ringOf, spot } from '@/world/land'
import type { Standing } from '../chart'
import { crossing, onBridge, POSTS, REACH, type Crossing } from './crossings'

/** How high the bridges rise over the banks, metres: whoever stands on top looks over the whole place, and boats pass underneath. */
const RISE = 2.5

/**
 * What belongs to an island whatever stands on it: a small bridge beside the mouth of every arm a
 * road uses, and at the way in the two posts with the cloth. Outside them is the open land, inside
 * is the place; the one thing both have in common is that everybody passes here on foot.
 */
export class Island {
  readonly scene: Scene
  /** Where whoever comes along waits: a seat beside the posts, in world space. */
  readonly seat: { x: number; z: number; face: THREE.Vector3 } | null
  private gate: Threshold | null = null
  private inside = false
  /** Told every time the player passes the posts. */
  onPass: (inwards: boolean) => void = () => {}

  /** `arrival` is the arm by which people come to a place; without one the island has no posts, like the hub. */
  constructor(game: Game, id: string, site: Standing, arms: readonly Arm[], arrival: Arm | null) {
    const at = spot(id)
    const ring = ringOf(at)
    const { world } = game
    let seat: Island['seat'] = null
    this.scene = game.open(`island:${id}`, site, (ctx) => {
      const local = (angle: number): number => Math.PI / 2 - angle - site.yaw
      const high = (c: Crossing, out: number): number => {
        const { x, z } = onBridge(id, c, out)
        return world.heightAt(x, z)
      }
      const used = new Map(arms.map((arm) => [armId(arm), crossing(id, arm)]))
      for (const c of used.values()) {
        const a = local(c.angle)
        // Its two ends lie wherever the banks are.
        const [outer, inner] = [high(c, REACH), high(c, -REACH)]
        ctx.set(bridge({ length: REACH * 2, width: 2.6, rise: RISE, lean: inner - outer, bed: BED.deep, rail: false, body: PAINT.cream, trim: PAINT.bark }), Math.sin(a) * ring, Math.cos(a) * ring, a, (outer + inner) / 2 - high(c, 0) - 0.05)
      }
      if (!arrival) return
      const c = crossing(id, arrival)
      const a = local(c.angle)
      const spotAt = (out: number, aside: number): [number, number] => [Math.sin(a) * (ring + out) + Math.cos(a) * aside, Math.cos(a) * (ring + out) - Math.sin(a) * aside]
      this.gate = threshold()
      const [gx, gz] = spotAt(POSTS, 0)
      ctx.put(this.gate, gx, gz, a)
      // The seat is on the side away from the river, and looks at whoever comes out again.
      const aside = c.angle > c.mouth ? -4.4 : 4.4
      const [bx, bz] = spotAt(POSTS + 0.6, aside)
      ctx.set(bench(), bx, bz, a - Math.sign(aside) * 0.5)
      const [sx, sz] = spotAt(POSTS + 1, aside)
      const sit = ctx.at(sx, sz)
      seat = { x: sit.x, z: sit.z, face: ctx.at(...spotAt(-REACH, 0)) }
      ctx.onTick(() => this.watch(game, id, c))
    })
    this.seat = seat
    this.inside = Math.hypot(game.player.position.x - at.x, game.player.position.z - at.z) < ring + POSTS
  }

  /** Notices who walks through the cloth. */
  private watch(game: Game, id: string, over: Crossing): void {
    const at = spot(id)
    const { x, z } = game.player.position
    const inside = Math.hypot(x - at.x, z - at.z) < ringOf(at) + POSTS
    if (inside === this.inside) return
    this.inside = inside
    const p = onBridge(id, over, POSTS)
    const aside = Math.cos(over.angle) * (z - p.z) - Math.sin(over.angle) * (x - p.x)
    if (Math.abs(aside) < 2.2) this.gate?.pass(-aside, inside ? -1 : 1)
    this.onPass(inside)
  }
}

