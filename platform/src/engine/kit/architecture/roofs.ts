import { PAINT } from '@/engine/kit/paint'
import { turned } from '@/engine/kit/shapes'
import { collar, dropLamp, eyeWindow, finial } from './fittings'
import { blend, limb, polar, revolve, Skin, smoothProfile, TAU, type Point, type Profile } from './forms'
import { FINISH, type Mason } from './Mason'

/** Heads that towers, pavilions and houses can wear. */
export type RoofKind = 'dome' | 'onion' | 'cone' | 'crown' | 'shell'

interface RoofPaint {
  color: string
  trim: string
  /** Colour of the building underneath, for ribs and edges. */
  body: string
}

/** What every head fills, as cylinders for a round room of radius 1: radius, from, to. */
const BULK: Record<RoofKind, ReadonlyArray<readonly [number, number, number]>> = {
  dome: [[1.05, 0, 0.6], [0.75, 0.6, 1.1]],
  onion: [[1.2, 0, 1], [0.6, 1, 1.6]],
  cone: [[1.4, 0.1, 0.5], [0.75, 1.4, 1.75]],
  crown: [[1.2, 0, 2]],
  shell: [[1.2, 0, 1.1], [0.85, 1.1, 1.9], [0.5, 1.9, 2.8]],
}

const curve = (rows: number, f: (t: number) => readonly [number, number]): Profile => Array.from({ length: rows + 1 }, (_, i) => f(i / rows))

/**
 * Puts a head on a round room of radius `r` whose eaves are at height `y`; `facing` turns
 * its one-sided details. Returns the height of the tip.
 */
export function raiseRoof(m: Mason, kind: RoofKind, y: number, r: number, paint: RoofPaint, facing = 0): number {
  // A painted ceiling for whoever stands below; the parasols bring their own. It keeps its distance from the wall, or sunlight would seem to leak through the joint.
  if (kind !== 'cone') m.set(revolve([[0, r * 0.3], [r * 0.55, r * 0.2], [r * 1.02, -0.02]], { sides: 32, gores: 16, tints: [paint.body, blend(paint.body, paint.color, 0.3)] }), '#ffffff', FINISH.plain, { at: [0, y, 0] })
  for (const [radius, from, to] of BULK[kind]) m.post(0, 0, radius * r, y + to * r, { bottom: y + Math.max(0.35, from * r) })
  switch (kind) {
    case 'dome':
      return eyeDome(m, y, r, paint, facing)
    case 'onion':
      return waterDrop(m, y, r, paint)
    case 'cone':
      return parasols(m, y, r, paint)
    case 'crown':
      return crownOfRibs(m, y, r, paint)
    case 'shell':
      return whelk(m, y, r, paint, facing)
  }
}

/** A dome with one great lens that watches the sky. */
function eyeDome(m: Mason, y: number, r: number, { color, trim }: RoofPaint, facing: number): number {
  const w = r * 1.12
  const h = r * 1.1
  m.set(revolve([[w * 0.9, -0.16], [w * 1.05, -0.1], [w * 1.05, 0.14], ...curve(10, (t) => [w * Math.pow(Math.max(0, 1 - Math.pow(t, 2.3)), 0.5), 0.14 + h * t])], { sides: 32, gores: 8, bands: [2, 7], angle: 0.9 }), color, FINISH.plain, { at: [0, y, 0] })
  const tilt = 0.72
  const reach = r * 0.86
  const at: Point = [Math.sin(facing) * Math.cos(tilt) * reach, y + 0.1 + Math.sin(tilt) * reach, Math.cos(facing) * Math.cos(tilt) * reach]
  const barrel = turned(
    [
      [r * 0.46, -r * 0.1],
      [r * 0.42, r * 0.28],
      [r * 0.52, r * 0.34],
      [r * 0.52, r * 0.46],
      [r * 0.38, r * 0.46],
      [r * 0.36, r * 0.36],
    ],
    20,
  )
  m.set(barrel, trim, FINISH.plain, { at, yaw: facing, pitch: Math.PI / 2 - tilt })
  m.set(revolve([[r * 0.37, r * 0.36], [r * 0.2, r * 0.44], [0, r * 0.47]], { sides: 20, angle: 1 }), PAINT.lemon, FINISH.lamp, { at, yaw: facing, pitch: Math.PI / 2 - tilt, flat: true })
  return finial(m, [0, y + h + 0.05, 0], Math.max(0.6, r * 0.34), trim)
}

/** A drop of water the size of a house, drawn out to a needle. */
function waterDrop(m: Mason, y: number, r: number, { color, trim }: RoofPaint): number {
  const h = r * 2.7
  const keys: Profile = [[0.98, 0], [1.16, 0.05], [1.31, 0.14], [1.32, 0.24], [1.18, 0.35], [0.92, 0.46], [0.62, 0.57], [0.38, 0.68], [0.2, 0.8], [0.09, 0.91], [0.03, 1]]
  const bulb = smoothProfile(keys.map(([a, b]) => [a * r, b * h]), 20)
  m.set(revolve(bulb, { sides: 36, gores: 12, twist: 1.1, tints: [color, color, blend(color, PAINT.bone, 0.45)], angle: 1 }), '#ffffff', FINISH.plain, { at: [0, y, 0] })
  m.set(collar(r * 0.98, 0.2, 0.4), trim, FINISH.plain, { at: [0, y, 0] })
  m.set(collar(r * 0.18, r * 0.06 + 0.12, 0.26, 16), trim, FINISH.plain, { at: [0, y + h * 0.79, 0] })
  m.set(turned([[r * 0.05, 0], [0.03, r * 0.5], [0, r]], 8, 1), trim, FINISH.plain, { at: [0, y + h * 0.96, 0] })
  return y + h * 0.96 + r
}

/** Parasols threaded on a mast: shade above, wind between. */
function parasols(m: Mason, y: number, r: number, { color, trim, body }: RoofPaint): number {
  const mast = r * 3.5
  const layers = [
    [1.72, 0.05, 0.62],
    [0.92, 1.42, 0.36],
    [0.46, 2.3, 0.2],
  ] as const
  for (const [k, [wide, base, high]] of layers.entries()) {
    const w = wide * r
    const y0 = y + base * r
    const top = high * r
    m.set(
      revolve(
        [
          [0.02, top * 0.8],
          [w * 0.2, top * 0.72],
          [w * 0.62, top * 0.18],
          [w, -0.12],
          [w * 1.015, 0.02],
          [w * 0.7, top * 0.34],
          [w * 0.36, top * 0.68],
          [w * 0.1, top],
        ],
        { sides: k === 0 ? 40 : 28, gores: k === 0 ? 10 : 7, angle: 0.4, tints: k === 0 ? [color, blend(color, PAINT.bone, 0.35)] : undefined },
      ),
      k === 0 ? '#ffffff' : k === 1 ? trim : color,
      FINISH.plain,
      { at: [0, y0, 0] },
    )
  }
  m.set(turned([[0, -0.36], [r * 0.2, -0.3], [r * 0.24, -0.12], [r * 0.12, r * 0.6], [r * 0.09, r * 2.4], [0.05, mast]], 20, 0.8), body, FINISH.plain, { at: [0, y, 0] })
  dropLamp(m, [0, y + mast - 0.1, 0], Math.max(0.45, r * 0.2), trim)
  return y + mast + 0.6
}

/** Ribs like cupped fingers around a globe of light. */
function crownOfRibs(m: Mason, y: number, r: number, { color, trim, body }: RoofPaint): number {
  const h = r * 2.25
  const lid = Math.max(0.28, r * 0.09)
  const ribs = 9
  for (let i = 0; i < ribs; i++) {
    const a = (i / ribs) * TAU
    const at = (rr: number, yy: number): Point => polar(rr, a, y + yy)
    const long = i % 3 === 0 ? 1.16 : 1
    m.set(
      limb([at(r * 0.84, lid + r * 0.04), at(r * 1.3, h * 0.3), at(r * 1.2, h * 0.66 * long), at(r * 0.66, h * long)], [r * 0.1, r * 0.17, r * 0.13, r * 0.03], { sides: 8, steps: 12, side: [Math.cos(a), 0, -Math.sin(a)], flat: 1.6 }),
      i % 3 === 0 ? trim : body,
    )
  }
  const globe = r * 0.74
  m.set(turned(curve(10, (t) => [globe * Math.sin(Math.PI * t), globe * (1 - Math.cos(Math.PI * t))]), 24, 1), PAINT.lemon, FINISH.lamp, { at: [0, y + 0.1, 0], flat: true })
  m.set(collar(globe, 0.1, 0.24, 24), color, FINISH.plain, { at: [0, y + 0.1 + globe, 0] })
  m.set(revolve([[r * 0.95, 0], [r * 1.04, 0], [r * 1.04, lid], [0, lid]], { sides: 32 }), color, FINISH.plain, { at: [0, y, 0] })
  return y + h * 1.16
}

/** A turret shell standing on its mouth, with one round window in its first whorl. */
function whelk(m: Mason, y: number, r: number, { color, trim }: RoofPaint, facing: number): number {
  const h = r * 3.5
  const turns = 5
  const decay = 0.66
  const perTurn = 18
  const lap = 6
  const skin = new Skin()
  const at = (k: number, i: number): Point => {
    const t = i / lap
    const s = Math.pow(decay, k / perTurn)
    const next = Math.pow(decay, k / perTurn + 1)
    const rr = r * 1.1 * (s + (next - s) * t) + r * 0.24 * s * Math.sin(Math.PI * Math.pow(t, 0.75))
    return polar(rr, facing + (k / perTurn) * TAU, h * (1 - s + (s - next) * t))
  }
  const count = turns * perTurn
  for (let i = 0; i < lap; i++) {
    const line = (ii: number): Point[] => Array.from({ length: count + 1 }, (_, k) => at(k, ii))
    skin.part = i === lap - 1 ? 300 : 0
    skin.tint(i === lap - 1 ? blend(color, PAINT.bone, 0.6) : color)
    skin.loft([line(i), line(i + 1)], { partOf: (c) => Math.floor(c / 3) })
  }
  skin.part = 900
  skin.tint(color)
  skin.fan([...Array.from({ length: lap + 1 }, (_, i) => at(0, i)), polar(r * 1.02, facing, 0)])
  skin.fan([...Array.from({ length: perTurn + 1 }, (_, k) => at(count - perTurn + k, lap)), ...Array.from({ length: lap - 1 }, (_, i) => at(count, lap - 1 - i))])
  m.set(skin.build(0.7), '#ffffff', FINISH.plain, { at: [0, y, 0] })
  // The first turn climbs, so a drum closes what it leaves open underneath.
  const drum = Array.from({ length: perTurn + 1 }, (_, k) => k)
  const under = new Skin()
  under.loft([drum.map((k) => polar(r * 1.02, facing + (k / perTurn) * TAU, 0)), drum.map((k) => at(k, 0))], { partOf: (c) => Math.floor(c / 3) })
  m.set(under.build(0.7), blend(color, PAINT.navy, 0.25), FINISH.plain, { at: [0, y, 0] })
  m.set(collar(r * 1.0, 0.24, 0.42), trim, FINISH.plain, { at: [0, y, 0] })
  const window = polar(r * 1.1, facing + 0.7, y + h * 0.17)
  eyeWindow(m, window, facing + 0.7, { radius: r * 0.24, trim, lit: true, depth: r * 0.2, pitch: -0.31 })
  return finial(m, [0, y + h * 0.88, 0], Math.max(0.5, r * 0.2), trim, 1)
}
