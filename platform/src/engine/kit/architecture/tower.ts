import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { arcade, round, type Opening } from './arches'
import { collar, dropDoor, dropLamp, dropWindow, eyeWindow, onWall } from './fittings'
import { blend, limb, lump, polar, revolve, ring, Skin, TAU, type Point } from './forms'
import { FINISH, Mason } from './Mason'
import { raiseRoof, type RoofKind } from './roofs'

export interface TowerOptions {
  /** Ground to eaves, 8 to 45 m. */
  height?: number
  /** Radius at the ground without the roots; follows the height when left out. */
  radius?: number
  roof?: RoofKind
  body?: string
  roofColor?: string
  trim?: string
  /** How many windows wind up the shaft. */
  windows?: number
  balcony?: boolean
  /** An outside stair winding up to the balcony; every step can be walked. */
  stair?: boolean
  seed?: number
}

export interface Tower extends Prop {
  /** Tip of the roof. */
  top: THREE.Vector3
  /** In front of the door. */
  door: THREE.Vector3
  /** Somewhere to stand on the balcony, or null without one. */
  lookout: THREE.Vector3 | null
}

/** Radius of the shaft along its height: rooted foot, slim waist, a neck that opens like a cup. */
const BONE = [
  [0, 1.2],
  [0.08, 1.02],
  [0.2, 0.84],
  [0.4, 0.7],
  [0.62, 0.64],
  [0.78, 0.68],
  [0.88, 0.82],
  [0.95, 1.08],
  [1, 1.5],
] as const

function bone(t: number): number {
  const x = Math.min(1, Math.max(0, t))
  let i = 0
  while (i < BONE.length - 2 && x > (BONE[i + 1] as readonly [number, number])[0]) i++
  const [t0, r0] = BONE[i] as readonly [number, number]
  const [t1, r1] = BONE[i + 1] as readonly [number, number]
  const slope = (k: number): number => {
    const a = BONE[Math.max(0, k - 1)] as readonly [number, number]
    const b = BONE[Math.min(BONE.length - 1, k + 1)] as readonly [number, number]
    return (b[1] - a[1]) / (b[0] - a[0])
  }
  const f = (x - t0) / (t1 - t0)
  const w = t1 - t0
  const f2 = f * f
  const f3 = f2 * f
  return (2 * f3 - 3 * f2 + 1) * r0 + (f3 - 2 * f2 + f) * w * slope(i) + (3 * f2 - 2 * f3) * r1 + (f3 - f2) * w * slope(i + 1)
}

/**
 * A tower grown like a bone: roots of fired earth, a slim pale shaft with windows winding
 * up, a neck that opens into a balcony, an open lantern room and one of five heads.
 */
export function tower(options: TowerOptions = {}): Tower {
  const { height = 20, roof = 'dome', body = PAINT.cream, roofColor = PAINT.turquoise, trim = PAINT.gold, balcony = height >= 12, stair = false, seed = 1 } = options
  const radius = options.radius ?? 1.25 + height * 0.058
  const windows = options.windows ?? Math.round(height / 4)
  const rng = createRng(seed)
  const m = new Mason()
  const lantern = height >= 13 ? Math.min(3.8, 2.1 + height * 0.04) : 0
  const deck = height - lantern
  const pale = blend(body, PAINT.bone, 0.6)
  const earth = blend(body, PAINT.terracotta, 0.5)
  const lipScale = balcony || lantern ? 1 : 0.8
  const shaft = (y: number): number => radius * (y / deck > 0.85 ? 0.75 + (bone(y / deck) - 0.75) * lipScale : bone(y / deck))
  const lip = shaft(deck)

  // Roots of fired earth.
  const roots = rng.int(4, 6)
  const swing = rng.range(0, TAU)
  const foot = Math.min(deck * 0.17, 1.1 + radius * 0.75)
  const lobe = (a: number, y: number): number => 1 + 0.42 * Math.pow(Math.max(0, 1 - Math.max(y, 0) / foot), 1.8) * Math.pow(0.5 + 0.5 * Math.cos((a - swing) * roots), 1.6)
  const base = new Skin()
  base.loft(
    [-2.4, 0, foot * 0.22, foot * 0.55, foot].map((y) => Array.from({ length: 40 }, (_, i) => polar((shaft(y) + 0.06) * (y < 0 ? 1.06 : 1) * lobe((i / 40) * TAU, y), (i / 40) * TAU, y))),
    { closed: true },
  )
  m.set(base.build(0.9), earth, FINISH.bricks)
  m.set(collar(shaft(foot), 0.17, 0.42), pale, FINISH.plain, { at: [0, foot, 0] })
  m.post(0, 0, shaft(0.7) * 1.1, foot)

  // The pale shaft.
  const neck = deck * 0.8
  const levels = [0, 0.12, 0.28, 0.46, 0.64, 0.82, 1].map((t) => foot + (neck - foot) * t)
  m.set(revolve([...levels.map((y) => [shaft(y), y] as const)], { sides: 28, angle: 0.9 }), body, FINISH.earth)
  for (const t of [0.985, 0.94]) m.set(collar(shaft(neck * t), 0.13, 0.32), trim, FINISH.plain, { at: [0, neck * t, 0] })
  m.post(0, 0, shaft(foot * 1.4), neck, { bottom: 0 })

  // The cup under the balcony, fluted like the underside of a mushroom.
  const flutes = 12
  const cup = new Skin()
  const rise = [0, 0.25, 0.5, 0.75, 0.93, 1]
  cup.loft(
    rise.map((t, j) =>
      Array.from({ length: flutes * 4 }, (_, i) => {
        const a = (i / (flutes * 4)) * TAU
        const depth = 0.13 * Math.sin(Math.PI * Math.min(1, t * 1.02)) * (j === rise.length - 1 ? 0 : 1)
        return polar(shaft(neck + (deck - neck) * t) * (1 - depth * (0.5 + 0.5 * Math.cos(a * flutes))), a, neck + (deck - neck) * t)
      }),
    ),
    { closed: true },
  )
  m.set(cup.build(0.5), pale, FINISH.plain)
  m.post(0, 0, shaft(deck * 0.95), deck - 0.1, { bottom: deck * 0.92 })

  dropDoor(m, polar(shaft(0.6) * 1.12, 0), 0, { trim: pale, leaf: roofColor, depth: 0.7, width: 1.3, height: 2.6 })

  const flight = stair && balcony ? ribbonStair(m, { from: 0.75, deck, lip, shaft, body: pale, tread: earth, trim }) : null
  const podAt = rng.range(0.9, 5.2)
  for (let k = 0; k < windows; k++) {
    const y = foot + 0.9 + ((neck - foot - 2.6) * (k + 0.4)) / Math.max(1, windows)
    const a = flight ? flight.angleAt(y + 1.2) + Math.PI : 0.5 + k * 1.3
    dropWindow(m, polar(shaft(y + 0.6) - 0.06, a, y), a, { trim: pale, lit: rng.chance(0.35), width: 0.6, height: 1.4 })
  }
  if (height > 15 && !flight) bud(m, shaft, neck * rng.range(0.52, 0.66), podAt, radius * 0.42, body, roofColor, trim)

  // Balcony: a plain bright band with a line of colour.
  if (balcony) {
    const gap = flight ? 1.7 / lip : 0
    const from = flight ? flight.end + gap : 0
    const to = flight ? flight.end + TAU : TAU
    m.set(
      revolve(
        [
          [lip - 0.02, -0.12],
          [lip + 0.16, 0.05],
          [lip + 0.2, 0.98],
          [lip + 0.02, 0.98],
          [lip - 0.02, 0],
        ],
        { sides: 40, from, to },
      ),
      body,
      FINISH.plain,
      { at: [0, deck, 0] },
    )
    m.set(ring({ inner: lip - 0.03, outer: lip + 0.27, bottom: 0.92, top: 1.06, sides: 40, from, to }), trim, FINISH.plain, { at: [0, deck, 0] })
    m.curb(lip + 0.1, 0.24, from, to, deck + 1.06, { bottom: deck - 0.5, walkable: true })
  }
  m.set(ring({ inner: 0, outer: lip + 0.02, bottom: -0.2, top: 0, sides: 40 }), earth, FINISH.paving, { at: [0, deck, 0] })
  m.curb(lip * 0.76, lip * 0.5, 0, TAU, deck, { bottom: deck - 0.5, walkable: true, count: 14 })

  let eaves = lip * 0.86
  if (lantern) {
    const line = Math.min(lip - 1.25, lip * 0.68)
    const arches = 6
    const each = (TAU * line) / arches
    const openings: Opening[] = Array.from({ length: arches }, (_, i) => ({ at: -Math.PI * line + each * (i + 0.5), width: each * 0.64, spring: lantern * 0.34, rise: lantern * 0.46 }))
    m.set(arcade({ length: TAU * line, height: lantern, foot: -0.1, thickness: 0.3, closed: true, course: round(line), openings, detail: 8, step: 0.8 }), body, FINISH.earth, { at: [0, deck, 0] })
    dropLamp(m, [0, height - 0.3, 0], 0.9, trim, true)
    m.post(0, 0, line + 0.17, height, { bottom: deck - 0.2 })
    eaves = line + 0.15
  }
  const top = raiseRoof(m, roof, height, eaves, { color: roofColor, trim, body: pale }, podAt + 2.4)

  return {
    object: m.raise('tower'),
    solids: m.solids,
    top: new THREE.Vector3(0, top, 0),
    door: new THREE.Vector3(0, 0, shaft(0.6) + 1.6),
    lookout: balcony ? new THREE.Vector3(...polar(lip - 0.55, flight ? flight.end + 0.2 : 0, deck)) : null,
  }
}

/** A round room that has budded from the side of the shaft, with one eye. */
function bud(m: Mason, shaft: (y: number) => number, y: number, angle: number, size: number, body: string, color: string, trim: string): void {
  const at = polar(shaft(y) + size * 0.25, angle, y)
  m.set(lump([size, size * 1.12, size], 0, { sides: 20, rows: 12, bumps: 0 }), body, FINISH.earth, { at, yaw: angle })
  m.set(revolve([[size * 0.95, 0], [size * 0.88, size * 0.42], [size * 0.62, size * 0.86], [size * 0.2, size * 1.16], [0.02, size * 1.62]], { sides: 18, angle: 1 }), color, FINISH.plain, { at: [at[0], at[1] + size * 0.42, at[2]] })
  eyeWindow(m, onWall(at, angle, [0, -size * 0.02, size * 0.9]), angle, { radius: size * 0.42, trim, lit: true })
  m.set(limb([onWall(at, angle, [0, -size * 0.8, 0.1]), onWall(at, angle, [0, -size * 1.7, -size * 0.15]), onWall(at, angle, [0, -size * 2.6, -size * 0.3])], [size * 0.62, size * 0.3, size * 0.08], { sides: 12, steps: 8 }), body, FINISH.earth)
}

interface Flight {
  /** Angle where the stair arrives. */
  end: number
  /** Direction in which the stair passes a given height. */
  angleAt(y: number): number
}

/** A stair wound around the shaft like a ribbon, with a solid parapet. */
function ribbonStair(m: Mason, options: { from: number; deck: number; lip: number; shaft: (y: number) => number; body: string; tread: string; trim: string }): Flight {
  const { from, deck, lip, shaft, body, tread, trim } = options
  const count = Math.round(deck / 0.22)
  const rise = deck / count
  const ease = (y: number): number => {
    const t = Math.min(1, Math.max(0, (y - (deck - 7)) / 4.4))
    return t * t * (3 - 2 * t)
  }
  const innerAt = (y: number): number => shaft(y) - 0.12
  const outerAt = (y: number): number => Math.max(shaft(y), shaft(y) + (lip - shaft(y)) * ease(y)) + 1.35
  const landing = 5
  const angles: number[] = [from]
  for (let k = 0; k < count + landing; k++) {
    const y = Math.min(deck, k * rise)
    angles.push((angles[k] as number) + 0.46 / (outerAt(y) - 0.75))
  }
  const treads = new Skin()
  const heightAt = (k: number): number => Math.min(deck, k * rise)
  for (let k = 0; k < count + landing; k++) {
    const y = Math.min(deck, (k + 1) * rise)
    const [a0, a1] = [angles[k] as number, angles[k + 1] as number]
    const inner = Math.min(innerAt(y), y > deck - 0.01 ? lip - 0.05 : Infinity)
    const outer = outerAt(y) - 0.1
    treads.quad(polar(outer, a0, y), polar(outer, a1, y), polar(inner, a1, y), polar(inner, a0, y))
    treads.quad(polar(inner, a0, y - rise), polar(outer, a0, y - rise), polar(outer, a0, y), polar(inner, a0, y))
    const mid = (a0 + a1) / 2
    const [x, , z] = polar((inner + outer) / 2, mid)
    m.crate(x, z, [((a1 - a0) * outer) / 2 + 0.05, (outer - inner) / 2], y, { yaw: mid, bottom: y - 0.6, walkable: true })
    if (k % 2 === 0) {
      const [px, , pz] = polar(outer + 0.02, a1)
      m.crate(px, pz, [(a1 - a0) * outer + 0.05, 0.12], y + 0.95, { yaw: a1, bottom: y - 0.6 })
    }
  }
  m.set(treads.build(0.3), tread, FINISH.treads)
  const line = (r: (y: number) => number, lift: number): Point[] => angles.map((a, k) => polar(r(heightAt(k)), a, heightAt(k) + lift))
  const band = new Skin()
  const rows = [line((y) => innerAt(y), -0.85), line(outerAt, -0.5), line(outerAt, 0.98), line((y) => outerAt(y) - 0.16, 0.98), line((y) => outerAt(y) - 0.16, -0.3)]
  band.loft(rows)
  const cap = (i: number): Point[] => rows.map((row) => row[i] as Point)
  const [a, b, c, d, e] = cap(0) as [Point, Point, Point, Point, Point]
  band.quad(e, b, c, d)
  band.triangle(a, b, e)
  const last = angles.length - 1
  const [f, g, h, i, j] = cap(last) as [Point, Point, Point, Point, Point]
  band.quad(g, j, i, h)
  band.triangle(g, f, j)
  // A short wall closes the landing.
  const end = angles[last] as number
  band.quad(polar(lip + 0.2, end, deck - 0.4), polar(lip + 1.35, end, deck - 0.4), polar(lip + 1.35, end, deck + 0.98), polar(lip + 0.2, end, deck + 0.98))
  band.quad(polar(lip + 1.35, end + 0.03, deck - 0.4), polar(lip + 0.2, end + 0.03, deck - 0.4), polar(lip + 0.2, end + 0.03, deck + 0.98), polar(lip + 1.35, end + 0.03, deck + 0.98))
  band.quad(polar(lip + 0.2, end, deck + 0.98), polar(lip + 1.35, end, deck + 0.98), polar(lip + 1.35, end + 0.03, deck + 0.98), polar(lip + 0.2, end + 0.03, deck + 0.98))
  m.set(band.build(0.6), body, FINISH.earth)
  const rail = new Skin()
  const lifted = (r: (y: number) => number, lift: number): Point[] => line(r, lift)
  rail.loft([lifted((y) => outerAt(y) + 0.06, 0.9), lifted((y) => outerAt(y) + 0.06, 1.06), lifted((y) => outerAt(y) - 0.22, 1.06), lifted((y) => outerAt(y) - 0.22, 0.9)])
  m.set(rail.build(0.6), trim)
  const [ex, , ez] = polar(lip + 0.75, end)
  m.crate(ex, ez, [0.12, 0.65], deck + 1, { yaw: end, bottom: deck - 0.6 })
  return {
    end: (angles[count] as number) - 0.1,
    angleAt: (y) => angles[Math.min(count, Math.max(0, Math.round(y / rise)))] as number,
  }
}
