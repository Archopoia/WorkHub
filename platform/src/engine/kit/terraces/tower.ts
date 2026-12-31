import * as THREE from 'three'
import { blend, limb, loaf, revolve, type Point } from '@/engine/kit/architecture/forms'
import { FINISH, Mason } from '@/engine/kit/architecture/Mason'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { shaded } from '@/engine/kit/works/parts'
import { SHINE, WATER } from '@/engine/kit/works/stream'
import { ink } from '@/engine/render/InkMaterial'
import { clamp } from '@/world/noise'

/** Height of one hand of water in the tower. */
const HAND = 0.21
const FOOT = 0.95

/** A tower that shows how much water is left, one hand for every stroke of the pump. */
export interface HandTower extends Prop {
  /** Hands of water that stand in it, in between while it moves. */
  setLevel(hands: number): void
  /** Height of the surface at a level, above the foot. */
  surface(hands: number): number
}

/** A slim tower with a slit in front; blocks in two tones along the slit let one count what is left. */
export function handTower({ hands = 14, body = PAINT.cream, roof = PAINT.jade }: { hands?: number; body?: string; roof?: string } = {}): HandTower {
  const m = new Mason()
  const high = hands * HAND
  const top = FOOT + high
  m.set(loaf(0.82, 0.62, 0.3, [[0.02, -0.6], [0, 0.1], [0.12, 0.3], [0.16, FOOT - 0.16], [0, FOOT - 0.06], [0, FOOT]]), body, FINISH.earth)
  m.set(loaf(0.56, 0.24, 0.1, [[0, 0], [0.04, high + 0.1]]), blend(body, PAINT.terracotta, 0.2), FINISH.earth, { at: [0, FOOT, -0.22] })
  m.set(new THREE.BoxGeometry(0.5, high, 0.06), PAINT.slate, { hatch: 0.2 }, { at: [0, FOOT + high / 2, 0.03] })
  for (const s of [-1, 1]) {
    m.set(limb([[0.62 * s, FOOT - 0.1, 0.02], [0.56 * s, FOOT + high * 0.5, 0.02], [0.6 * s, top + 0.12, 0.02]], [0.17, 0.13, 0.17], { sides: 10, steps: 14 }), body, FINISH.earth)
    for (let i = 0; i < hands; i++) {
      const tone = i % 2 ? blend(PAINT.sand, PAINT.coral, 0.6) : PAINT.bone
      m.set(new THREE.BoxGeometry(0.17, HAND - 0.02, 0.24), tone, { hatch: 0.4 }, { at: [0.34 * s, FOOT + HAND * (i + 0.5), 0.14] })
    }
  }
  const dome: Array<[number, number]> = [[0.8, 0], [0.86, 0.1], [0.8, 0.2], [0.68, 0.24], [0.74, 0.5], [0.56, 0.86], [0.24, 1.14], [0.1, 1.36], [0, 1.42]]
  m.set(revolve(dome.slice(0, 4), { sides: 20 }), PAINT.gold, FINISH.plain, { at: [0, top + 0.1, -0.04] })
  m.set(revolve(dome.slice(3), { sides: 20 }), roof, FINISH.plain, { at: [0, top + 0.1, -0.04] })
  const spire: Point[] = [[0, top + 1.45, -0.04], [0.02, top + 1.8, -0.04], [0.16, top + 2.0, -0.04]]
  m.set(limb(spire, [0.05, 0.035, 0.012], { sides: 6, steps: 8 }), PAINT.gold)
  m.crate(0, 0, [0.8, 0.6], top + 1.2)

  const object = new THREE.Group()
  const column = shaded(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 1, 14).translate(0, 0.5, 0), ink({ color: WATER, hatch: 0.25, local: true, glow: 0.35 })), false)
  const face = shaded(new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.045, 14), ink({ color: SHINE, hatch: 0, glow: 0.6 })), false)
  column.position.set(0, FOOT, 0.12)
  face.position.set(0, FOOT, 0.12)
  object.add(m.raise('tower'), column, face)
  const surface = (level: number): number => FOOT + clamp(level, 0, hands) * HAND
  const setLevel = (level: number): void => {
    const h = clamp(level, 0, hands) * HAND
    column.visible = face.visible = h > 0.01
    column.scale.y = Math.max(0.001, h)
    face.position.y = FOOT + h
  }
  setLevel(hands)
  return { object, solids: m.solids, setLevel, surface }
}
