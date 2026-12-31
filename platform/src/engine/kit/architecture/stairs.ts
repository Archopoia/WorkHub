import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { beam } from './arches'
import { blend, block, limb, loaf, revolve, smoothProfile, type Point, type Profile } from './forms'
import { FINISH, Mason, underside } from './Mason'

/** Height and depth of a comfortable step. */
export const STEP = 0.18
export const RUN = 0.36

/** Size and colours of a flight of steps. */
export interface StairsOptions {
  width?: number
  height?: number
  /** Colour of the lowest step; the steps change to `trim` on their way up. */
  body?: string
  trim?: string
}

/** A flight of steps that tells how far it comes forward. */
export interface Stairs extends Prop {
  /** How far the foot comes out from the top edge. */
  run: number
}

/**
 * A stair to be played: every step is one sounding stone, long at the foot and shorter towards
 * the top, with hollow gourds hanging below, and the two mallets stand ready beside the foot.
 * The top step ends at z = 0, to be pushed against a terrace; the foot comes out towards +z.
 */
export function stairs(options: StairsOptions = {}): Stairs {
  const { width = 3, height = 1.8, body = PAINT.cream, trim = PAINT.coral } = options
  const m = new Mason()
  const count = Math.max(1, Math.round(height / STEP))
  const rise = height / count
  const run = count * RUN
  const thick = Math.min(0.13, rise * 0.75)
  const earth = blend(body, PAINT.bark, 0.55)
  const gourd = blend(PAINT.ochre, PAINT.terracotta, 0.35)

  for (let k = 0; k < count; k++) {
    const top = (k + 1) * rise
    const z = (count - k - 0.5) * RUN
    const long = width / 2 + 0.4 * (1 - k / Math.max(1, count - 1))
    m.set(loaf(long, RUN / 2 + 0.035, 0.16, [[0.02, -thick], [0, -thick * 0.75], [0, -0.035], [0.035, 0]], { perCorner: 3, floor: true }), blend(body, trim, k / Math.max(3, count - 1)), FINISH.fine, { at: [0, top, z] })
    m.set(block(width - 0.3, rise + 0.02, 0.06), earth, FINISH.fine, { at: [0, top - thick - rise + 0.02, z + RUN / 2 - 0.1] })
    const air = top - thick
    if ((count - k) % 2 === 1 && air > 0.55) {
      const size = Math.min(0.95, air * 0.72)
      for (const x of [-0.27, 0.27]) hangingGourd(m, [x * width, air + 0.02, z], size, gourd)
    }
    const bottom = underside(air - 1)
    m.crate(0, z, [long, RUN / 2 + 0.035], top, { walkable: true, bottom })
  }

  // Two beams under the ends of the stones, on legs where they are high.
  const slope = rise / RUN
  const line = (z: number): number => Math.max(-0.4, (run - z) * slope - thick)
  for (const s of [1, -1]) {
    const x = s * (width / 2 - 0.22)
    m.set(beam([[0.1, -0.24], [0.1, 0.02], [-0.1, 0.02], [-0.1, -0.24]], { length: run + 0.1, step: 1.2, lift: (u) => line(run / 2 - u) }), earth, FINISH.planks, { at: [x, 0, run / 2], yaw: Math.PI / 2 })
    for (let z = 0.2; line(z) > 0.6; z += 2.4) {
      m.set(revolve([[0.2, -1.2], [0.17, 0.05], [0.1, 0.2], [0.09, line(z) - 0.2], [0.14, line(z) - 0.1]], { sides: 10 }), earth, FINISH.plain, { at: [x, 0, z] })
      m.post(x, z, 0.14, line(z))
    }
  }
  const tall = Math.min(2.5, Math.max(1.3, 1 + height * 0.7))
  for (const s of [1, -1]) mallet(m, [s * (width / 2 + 0.72), 0, run + 0.1], s * 0.2, tall, { stick: earth, head: trim })
  return { object: m.raise('stairs'), solids: m.solids, run }
}

/** A hollow gourd hanging from its neck. */
function hangingGourd(m: Mason, at: Point, size: number, color: string): void {
  const profile: Profile = [[0, -1], [0.22, -0.95], [0.31, -0.78], [0.24, -0.56], [0.1, -0.38], [0.07, -0.18], [0.12, 0]]
  m.set(revolve(profile.map(([r, y]) => [r * size, y * size]), { sides: 9, angle: 1.1 }), color, FINISH.plain, { at })
}

/** A mallet planted in the ground with its wound head up, leaning by `lean`. */
function mallet(m: Mason, at: Point, lean: number, height: number, { stick, head }: { stick: string; head: string }): void {
  const r = height * 0.13
  const own = new Mason()
  own.set(limb([[0, -0.8, 0], [0, height * 0.5, 0], [0, height - r, 0]], [0.07, 0.055, 0.07], { sides: 8, steps: 3 }), stick)
  own.set(revolve(smoothProfile([[0, -r * 1.05], [r * 0.7, -r * 0.8], [r, 0], [r * 0.7, r * 0.8], [0, r * 1.05]], 8), { sides: 16, angle: 1 }), head, FINISH.plain, { at: [0, height - r, 0] })
  own.set(revolve([[r * 0.97, -r * 0.34], [r * 1.08, -r * 0.24], [r * 1.08, r * 0.24], [r * 0.97, r * 0.34]], { sides: 16 }), PAINT.turquoise, FINISH.plain, { at: [0, height - r, 0] })
  own.post(0, 0, 0.12, height)
  own.post(0, 0, r, height, { bottom: 1.05 })
  m.annex(own, at, 0, [0, -lean])
}
