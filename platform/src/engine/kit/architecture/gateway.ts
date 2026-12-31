import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { arcade, lined, surround, type Opening } from './arches'
import { dropLamp } from './fittings'
import { blend, boat, boatPoint, coil, limb, revolve, scallop, stretchOf, type Point } from './forms'
import { FINISH, Mason } from './Mason'
import { lily, needle, pod, STYLE_COLORS, type BuildingStyle, type StyleColors } from './motifs'

/** Size, building language and colours of a gateway. */
export interface GatewayOptions {
  /** Clear width and height of the passage. */
  width?: number
  height?: number
  style?: BuildingStyle
  body?: string
  trim?: string
  accent?: string
}

/** A free-standing gate in one of the five building languages; the passage runs along z. */
export function gateway(options: GatewayOptions = {}): Prop {
  const { width = 4.6, height = 6, style = 'shell' } = options
  const own = STYLE_COLORS[style]
  const colors: StyleColors = { main: options.body ?? own.main, second: options.trim ?? own.second, accent: options.accent ?? own.accent }
  const m = new Mason()
  BUILDERS[style](m, width, height, colors)
  return { object: m.raise('gateway'), solids: m.solids }
}

const BUILDERS: Record<BuildingStyle, (m: Mason, w: number, h: number, colors: StyleColors) => void> = {
  /** A fan shell stands up behind the arch, two snails hold its feet. */
  shell(m, w, h, { main, second, accent }) {
    const band = 1.05
    const o: Opening = { at: 0, width: w, spring: h * 0.42, rise: h * 0.58 }
    const pale = blend(main, PAINT.bone, 0.6)
    m.set(surround(o, { border: band, depth: 1.8, off: -0.9, detail: 20, free: true, tints: [main, pale] }), '#ffffff')
    const hub = h * 0.46
    const inner = w / 2 + band * 0.55
    m.set(scallop({ radius: inner + 2.5, hinge: inner, spread: 3.7, ribs: 15, cup: 0.9, fold: 0.34, thickness: 0.3, tints: [second, blend(second, PAINT.bone, 0.45)] }), '#ffffff', FINISH.plain, { at: [0, hub, -0.25], scale: [1, (h - hub + band * 0.6) / inner, 1] })
    const snail = coil({ mouth: 0.62, reach: 0.95, spire: 0.75, turns: 2.4, decay: 0.42, ribs: 11, groove: 0.1, sides: 14, flare: 0.25, tints: [pale, pale, blend(second, PAINT.bone, 0.35)] })
    for (const s of [1, -1]) {
      m.set(snail, '#ffffff', FINISH.plain, { at: [s * (w / 2 + band), 1.15, 0.72], pitch: Math.PI / 2, roll: 0, scale: [s * 1.15, 1.15, 1.15] })
      m.post(s * (w / 2 + band + 0.15), 0.55, 1.2, 2.5)
      m.crate(s * (w / 2 + band / 2), 0, [band / 2, 0.9], h * 0.8)
      m.crate(s * (inner + 1.5), 0.1, [1.05, 0.45], h, { bottom: 0.4 })
    }
    dropLamp(m, [0, h - 0.12, 0], 0.7, accent, true)
    m.crate(0, 0, [w / 2 + band, 0.9], h + band, { bottom: h * 0.72 })
  },

  /** A ring stands between two needles, like thread in an eye. */
  spire(m, w, h, colors) {
    const { main, second, accent } = colors
    const r = (h * h + (w * w) / 4) / (2 * h)
    const y = h - r
    m.set(revolve([[r, -0.55], [r + 0.62, -0.42], [r + 0.74, 0], [r + 0.62, 0.42], [r, 0.55], [r - 0.06, 0], [r, -0.55]], { sides: 56, gores: 14, tints: [blend(second, PAINT.azure, 0.4), blend(second, PAINT.azure, 0.7)], angle: 0.5 }), '#ffffff', FINISH.plain, { at: [0, y, 0], pitch: Math.PI / 2 })
    const x = r + 1.25
    const tips = [2.35 * h, 1.85 * h] as const
    for (const [i, s] of ([-1, 1] as const).entries()) {
      const tall = tips[i] as number
      const radius = 0.85 + h * 0.03
      needle(m, [s * x, 0, 0], tall, radius, colors, [y / tall, (h * 1.18) / tall])
      m.post(s * x, 0, radius * 1.25, h * 1.2)
      m.set(limb([[s * (x - radius * 0.5), y, 0], [s * (r + 0.4), y, 0]], [0.5, 0.36], { sides: 10, steps: 3 }), accent)
      m.crate(s * (w / 2 + x) * 0.5, 0, [(x - w / 2) / 2 - 0.12, 0.5], h * 0.8)
    }
    const high = h * 1.42
    const path: Point[] = [[-x, high, 0], [-x * 0.45, high + 0.75, 0], [x * 0.45, high + 0.75, 0], [x, high, 0]]
    m.set(limb(path, [0.2, 0.13, 0.2], { sides: 8, steps: 18, side: [0, 0, 1], flat: 1.5 }), main)
    m.set(limb([[0, high + 0.85, 0], [0, h + 1.9, 0]], [0.03, 0.03], { sides: 5, steps: 2 }), PAINT.bark)
    dropLamp(m, [0, h + 1.95, 0], 0.85, accent, true)
    m.crate(0, 0, [r * 0.62, 0.5], h + 0.7, { bottom: h - r * 0.22 })
  },

  /** Two lily pads meet over the path. */
  garden(m, w, h, colors) {
    const pad = w * 0.62 + 0.9
    const x = w / 2 + 0.75
    lily(m, [-x, 0, -0.25], h + 1.5, pad * 1.06, colors, { seed: 2, tree: 3.6, vines: 5 })
    lily(m, [x, 0, 0.35], h + 0.35, pad * 0.94, colors, { seed: 5, vines: 6 })
    lily(m, [x + pad * 0.7, 0, -1.6], h * 0.52, pad * 0.5, colors, { seed: 8, vines: 3 })
  },

  /** A boat lies keel up on four bent ribs. */
  dock(m, w, h, { main, second, accent }) {
    const length = w * 2.05 + 1.6
    const shape = { length, beam: 3.7, depth: 1.7, sheer: 0.85 }
    m.set(boat({ ...shape, tints: [second, blend(second, PAINT.bone, 0.32)], lining: PAINT.bone, thickness: 0.14 }), '#ffffff', FINISH.plain, { at: [0, h + 0.35, 0], pitch: Math.PI })
    const keel = Array.from({ length: 15 }, (_, k): Point => {
      const [x, y] = boatPoint(shape, k / 7 - 1, 0)
      return [x * 1.01, h + 0.35 - y, 0]
    })
    m.set(limb(keel, [0.13, 0.17, 0.17, 0.17, 0.13], { sides: 8, steps: 30, side: [0, 0, 1], flat: 1.2 }), accent)
    for (const sx of [1, -1]) {
      for (const sz of [1, -1]) {
        const foot = w / 2 + 0.85
        const rib: Point[] = [[sx * foot, -1, sz * 1.75], [sx * (foot + 0.25), h * 0.36, sz * 1.62], [sx * (foot + 0.05), h * 0.75, sz * 1.36], [sx * (foot - 0.75), h * 1.06, sz * 0.95]]
        m.set(limb(rib, [0.42, 0.33, 0.28, 0.2], { sides: 10, steps: 14 }), main)
        m.set(limb(stretchOf(rib, 0.44, 0.51), [0.42], { sides: 10, steps: 2 }), accent)
        m.post(sx * (foot + 0.18), sz * 1.66, 0.4, h)
      }
      m.set(limb([[sx * (w / 2 + 0.95), h * 0.8, -1.5], [sx * (w / 2 + 0.95), h * 0.84, 0], [sx * (w / 2 + 0.95), h * 0.8, 1.5]], [0.13, 0.15, 0.13], { sides: 8, steps: 6 }), main)
    }
    m.set(limb([[0, h + 1.2, 0], [0, h - 0.35, 0]], [0.035, 0.035], { sides: 5, steps: 2 }), PAINT.bark)
    dropLamp(m, [0, h - 0.3, 0], 0.8, accent, true)
    m.crate(0, 0, [length * 0.42, 1.5], h + 1.6, { bottom: h + 0.1 })
  },

  /** A swollen earth arch that people went on living in. */
  cluster(m, w, h, { main, second, accent }) {
    const side = 2.3
    const length = w + side * 2
    const o: Opening = { at: 0, width: w, spring: h * 0.42, rise: h * 0.58 }
    const top = (u: number): number => h * 0.72 + h * 0.52 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(u) / (length * 0.53), 3)))
    m.set(arcade({ length, height: top, thickness: 2.7, batter: 1.3, openings: [o], detail: 16, step: 0.4, foot: -2 }), main, FINISH.earth)
    m.set(surround(lined(o), { border: 0.46, depth: 3.5, off: -1.75, detail: 16, free: true }), second)
    const pale = blend(main, PAINT.bone, 0.45)
    const rose = blend(main, PAINT.gold, 0.4)
    // Rooms hug both legs and sit on the crown: x, y, z, radius, height, colour, window, chimney.
    const rooms: ReadonlyArray<readonly [number, number, number, number, number, string, number, boolean]> = [
      [-w / 2 - 2.05, 0, 0.95, 1.9, h * 0.76, rose, 0.15, false],
      [w / 2 + 1.95, 0, 1.0, 1.75, h * 0.56, pale, -0.1, false],
      [w / 2 + 3.5, 0, 0.5, 1.15, h * 0.34, rose, 0.7, false],
      [-w / 2 - 1.85, 0, -1.15, 1.7, h * 0.58, pale, 3.3, false],
      [w / 2 + 3.4, 0, -1.2, 1.85, h * 0.72, rose, 2.9, true],
      [-w * 0.34, h * 1.1, 0.8, 1.45, 2.7, pale, 0.12, true],
      [w * 0.25, h * 1.19, -0.05, 1.1, 2, rose, 0.1, false],
      [w / 2 + 1.05, h * 1.0, -0.1, 1.05, 2.1, main, 0.4, false],
    ]
    for (const [i, [x, y, z, r, tall, body, window, chimney]] of rooms.entries()) {
      pod(m, [x, y, z], r, tall, { body, cap: accent, trim: second, window, lit: i % 2 === 0, chimney, seed: i + 2 })
      if (y === 0) m.post(x, z, r, tall)
    }
    for (const s of [1, -1]) m.crate(s * (w / 2 + side / 2 - 0.06), 0, [side / 2 + 0.06, 1.9], h)
    m.crate(0, 0, [length * 0.4, 1.4], h * 1.24, { bottom: h * 0.8 })
  },
}
