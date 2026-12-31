import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { dropLamp } from './fittings'
import { blend, joined, limb, lump, polar, revolve, ring, Skin, TAU, type Point } from './forms'
import { FINISH, Mason, type Finish } from './Mason'
import { raiseRoof, type RoofKind } from './roofs'

/** Size, number of herons and roof of a pavilion. */
export interface PavilionOptions {
  radius?: number
  /** Number of herons that hold the roof. */
  sides?: number
  roof?: RoofKind | 'petals'
  body?: string
  roofColor?: string
  trim?: string
}

/** Height of the floor, and of a heron from the floor to the tip of its beak when it has its usual size. */
const FLOOR = 0.18
const HERON = 4
/** How far the beak reaches ahead of the standing leg. */
const AHEAD = 0.84

/**
 * A roof that a ring of stone herons hold up in their beaks. All look the same way round, each
 * stands on one leg and keeps itself awake with a pebble in the other foot. Open on all sides,
 * with a round bench between them; the gap in front is free.
 */
export function pavilion(options: PavilionOptions = {}): Prop {
  const { radius = 4, sides = 6, roof = 'petals', body = PAINT.cream, roofColor = PAINT.coral, trim = PAINT.gold } = options
  const m = new Mason()
  const pale = blend(body, PAINT.bone, 0.6)
  const earth = blend(body, PAINT.terracotta, 0.5)
  const track = radius * 0.92
  const high = 3.2 + radius * 0.2
  const size = high / HERON
  const ahead = Math.atan((AHEAD * size) / track)
  m.set(revolve([[radius + 0.75, -1.5], [radius + 0.7, FLOOR - 0.01], [radius + 0.62, FLOOR]], { sides: 40 }), earth, FINISH.plain)
  m.set(revolve([[radius + 0.62, FLOOR], [0, FLOOR]], { sides: 40 }), body, FINISH.paving, { flat: true })
  m.post(0, 0, radius + 0.7, FLOOR, { walkable: true })
  for (let i = 0; i < sides; i++) {
    const a = ((i + 0.5) / sides) * TAU
    const lift = roof === 'petals' ? petalLift(i, sides) : 0
    heron(m, polar(track, a, FLOOR), a + Math.PI / 2, high + lift, { stone: pale, wing: blend(pale, roofColor, 0.42), leg: earth, trim })
  }
  const seat = Math.max(1, sides - 2)
  for (let i = 1; i <= seat; i++) {
    const a0 = ((i + 0.7) / sides) * TAU
    const a1 = ((i + 1.3) / sides) * TAU
    m.set(ring({ inner: track - 0.24, outer: track + 0.24, bottom: 0.5, top: 0.63, from: a0, to: a1, sides: 6 }), roofColor)
    m.set(ring({ inner: track - 0.13, outer: track + 0.13, bottom: 0.1, top: 0.52, from: a0 + 0.06, to: a1 - 0.06, sides: 6 }), earth)
    m.curb(track, 0.46, a0, a1, 0.63, { walkable: true })
  }
  const eaves = FLOOR + high
  if (roof === 'petals') petals(m, eaves, radius, { sides, turn: ahead, holdAt: Math.hypot(track, AHEAD * size), roofColor, trim })
  else {
    m.set(revolve([[track - 0.2, eaves - 0.16], [track + 0.36, eaves - 0.16], [track + 0.44, eaves + 0.24], [track - 0.28, eaves + 0.24], [track - 0.2, eaves - 0.16]], { sides: sides * 6 }), pale)
    m.post(0, 0, track + 0.44, eaves + 0.24, { bottom: eaves - 0.16, walkable: true })
    raiseRoof(m, roof, eaves + 0.24, track + 0.24, { color: roofColor, trim, body: pale }, 0.6)
  }
  return { object: m.raise('pavilion'), solids: m.solids }
}

interface HeronPaint {
  stone: string
  wing: string
  leg: string
  trim: string
}

/** A heron on one leg, looking along its +z, that holds something at `height` above `at` in its beak. */
function heron(m: Mason, at: Point, yaw: number, height: number, { stone, wing, leg, trim }: HeronPaint): void {
  const s = height / HERON
  const own = new Mason()
  const put = (geometry: Parameters<Mason['set']>[0], color: string, finish: Finish = FINISH.plain): void => own.set(geometry, color, finish, { scale: s })
  const upright: Point = [1, 0, 0]

  // One line from the tail over the back and up the neck to the head.
  put(limb([[0, 1.92, -1.12], [0, 2.2, -0.66], [0, 2.36, -0.14], [0, 2.46, 0.26], [0, 2.7, 0.56], [0, 2.98, 0.5], [0, 3.22, 0.3], [0, 3.44, 0.32], [0, 3.56, 0.5]], [0.03, 0.26, 0.4, 0.33, 0.17, 0.115, 0.1, 0.12, 0.12], { sides: 10, steps: 15, side: upright, flat: 0.86 }), stone)
  put(limb([[0, 3.5, 0.44], [0, 3.72, 0.62], [0, 4.02, AHEAD]], [0.1, 0.075, 0.045], { sides: 6, steps: 2 }), trim)
  put(limb([[0, 3.58, 0.44], [0, 3.6, 0.16], [0, 3.44, -0.16]], [0.04, 0.05, 0.012], { sides: 5, steps: 4 }), trim)
  for (const x of [1, -1]) {
    put(lump([0.03, 0.045, 0.045], 1, { sides: 5, rows: 3, bumps: 0 }).translate(x * 0.1, 3.52, 0.47), PAINT.night)
    put(limb([[x * 0.2, 2.6, 0.34], [x * 0.33, 2.42, -0.1], [x * 0.25, 2.14, -0.66], [x * 0.08, 1.8, -1.28]], [0.08, 0.27, 0.2, 0.02], { sides: 6, steps: 6, side: [1, 0, x * 0.2], flat: 0.3 }), wing)
    put(limb([[x * 0.22, 2.62, 0.36], [x * 0.38, 2.5, 0.02], [x * 0.35, 2.3, -0.42]], [0.08, 0.2, 0.02], { sides: 6, steps: 4, side: [1, 0, x * 0.2], flat: 0.3 }), stone)
  }

  // It stands on one leg; the heel of the other points back, and its toes hold the pebble.
  const toes = [-0.6, 0, 0.6, Math.PI].map((a) => limb([[0, 0.3, 0], [Math.sin(a) * 0.36, 0.24, Math.cos(a) * 0.36]], [0.06, 0.04], { sides: 4, steps: 1 }))
  put(joined(limb([[0, 0.2, 0], [0, 1.02, -0.03], [0, 1.16, -0.03], [0, 1.32, -0.02], [0, 1.9, 0]], [0.075, 0.062, 0.062, 0.115, 0.066, 0.066, 0.07], { sides: 9, steps: 8 }), ...toes), leg)
  put(limb([[0, 1.62, 0], [0, 1.86, 0], [0, 2.24, 0.02]], [0.07, 0.17, 0.27], { sides: 9, steps: 3 }), stone)
  put(limb([[-0.1, 2.44, 0.2], [-0.2, 2.06, 0.18], [-0.21, 1.7, 0.02]], [0.18, 0.19, 0.07], { sides: 9, steps: 3 }), stone)
  const claws = [-0.9, 0, 0.9].map((a) => limb([[-0.21, 1.84, 0.62], [-0.21 + 0.13 * Math.sin(a), 1.8, 0.78], [-0.21 + 0.11 * Math.sin(a), 1.64, 0.8 + 0.05 * Math.cos(a)]], [0.045, 0.045, 0.03], { sides: 4, steps: 2 }))
  put(joined(limb([[-0.21, 1.76, -0.02], [-0.21, 1.67, 0.03], [-0.21, 1.72, 0.2], [-0.21, 1.85, 0.64]], [0.07, 0.085, 0.055, 0.055], { sides: 9, steps: 6 }), ...claws), leg)
  put(lump([0.13, 0.12, 0.13], 2, { sides: 8, rows: 4, bumps: 0.03 }).translate(-0.21, 1.68, 0.74), PAINT.turquoise)
  put(revolve([[0.52, -0.1], [0.54, 0.1], [0.46, 0.22], [0, 0.23]], { sides: 13 }), leg)
  m.annex(own, at, yaw)
  const [x, y, z] = at
  m.post(x, z, 0.5 * s, y + 0.23 * s, { walkable: true })
  m.post(x, z, 0.16 * s, y + 2 * s)
  for (const [ahead, half, low, top] of [[-0.55, 0.3, 1.95, 2.5], [0.15, 0.4, 2, 2.9], [0.55, 0.28, 1.6, 1.95]] as const) m.post(x + Math.sin(yaw) * ahead * s, z + Math.cos(yaw) * ahead * s, half * s, y + top * s, { bottom: y + low * s })
}

/** How much higher a petal lies than the lowest ones, so that neighbours overlap without cutting into each other. */
function petalLift(i: number, sides: number): number {
  return 0.22 * (i === sides - 1 && sides % 2 ? 2 : i % 2)
}

interface PetalOptions {
  sides: number
  /** Direction of the first petal compared with the first heron. */
  turn: number
  /** Distance from the middle at which the beaks hold the ribs. */
  holdAt: number
  roofColor: string
  trim: string
}

/** Overlapping leaves on ribs around a light, like a flower turned towards the ground; their drip tips curl up beyond the herons. The beaks hold the ribs at height `y`. */
function petals(m: Mason, y: number, radius: number, { sides, turn, holdAt, roofColor, trim }: PetalOptions): void {
  const stations = [0, 0.12, 0.25, 0.38, 0.5, 0.6, 0.7, 0.79, 0.87, 0.94, 1]
  const rows = stations.length - 1
  const cols = 6
  const hub = 0.2
  const reach = radius * 1.12 + 1.1
  const bend = (t: number): number => radius * 0.62 * Math.pow(1 - t, 1.7) + 0.4 * Math.pow(t, 7)
  const rib = 0.16
  const base = y - bend((holdAt - hub) / reach) + rib
  for (let i = 0; i < sides; i++) {
    const a = ((i + 0.5) / sides) * TAU + turn
    const lift = petalLift(i, sides)
    const at = (t: number, u: number, under: number): Point => {
      const point = Math.max(0, (t - 0.6) / 0.4)
      const half = (TAU / sides) * 0.78 * (0.5 + 0.5 * Math.cos(Math.PI * point))
      const drop = (lift > 0 ? 0.07 : 0.34) * u * u * Math.sin(Math.PI * Math.min(1, t * 1.05))
      return polar(hub + reach * t, a + u * half, base + bend(t) - drop + lift - under * (1 - 0.8 * point))
    }
    const grid = (under: number): Point[][] => Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: cols + 1 }, (_, c) => at(stations[rows - r] as number, (c / cols) * 2 - 1, under)))
    const top = grid(0)
    const low = grid(0.1)
    const color = i % 2 ? blend(roofColor, PAINT.bone, 0.42) : roofColor
    const skin = new Skin()
    skin.loft(top, { partOf: (c) => (c < cols / 2 ? 0 : 1), tints: [color, blend(color, PAINT.bone, 0.14)] })
    skin.part = 5
    skin.tint(blend(roofColor, PAINT.bone, i % 2 ? 0.8 : 0.66))
    skin.loft(low.map((r) => r.slice().reverse()))
    const side = (c: number): [Point[], Point[]] => [low.map((r) => r[c] as Point), top.map((r) => r[c] as Point)]
    const [leftLow, leftTop] = side(0)
    const [rightLow, rightTop] = side(cols)
    skin.loft([leftLow.reverse(), leftTop.reverse()])
    skin.loft([rightLow, rightTop])
    m.set(skin.build(0.7), '#ffffff')
    m.set(limb([0.04, 0.2, 0.4, 0.6, 0.78, 0.93].map((t) => at(t, 0, rib)), [0.1, 0.1, 0.09, 0.03], { sides: 6, steps: 8 }), roofColor)
  }
  const tip = base + bend(0)
  // Whoever glides down onto the roof can walk about on it.
  m.post(0, 0, hub + reach * 0.74, tip, { bottom: y, walkable: true, relief: (x, z) => base + bend(Math.min(1, Math.max(0, Math.hypot(x, z) - hub) / reach)) })
  m.post(0, 0, 0.6, tip + 1.4, { bottom: tip - 0.3 })
  m.set(revolve([[0, -0.42], [0.46, -0.36], [0.6, -0.2], [0.52, 0.22], [0.3, 0.4]], { sides: 18 }), trim, FINISH.plain, { at: [0, tip, 0] })
  dropLamp(m, [0, tip + 0.35, 0], 0.75, trim)
  dropLamp(m, [0, tip - 0.36, 0], 0.55, trim, true)
}
