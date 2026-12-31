import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { turned } from '@/engine/kit/shapes'
import { dropSlab } from './arches'
import { armColor, bearing, COMPASS_COLORS, onArm, pointer } from './compass'
import { basin, dropLamp, pool } from './fittings'
import { blend, polar, revolve, ring, Skin, type Point } from './forms'
import { FINISH, Mason } from './Mason'
import { green, shrub, tree } from './planting'

/** Size and colours of the hub floor. */
export interface CompassPlazaOptions {
  radius?: number
  /** Colours of the eight arms, clockwise from north. */
  colors?: readonly string[]
  body?: string
  /** False leaves the middle flat, for a star pool or something else to stand on. */
  basin?: boolean
}

/** The hub floor with the places where its roads begin. */
export interface CompassPlaza extends Prop {
  /** Height of the floor in the middle. */
  level: number
  /** Where the eight roads leave, clockwise from north. */
  roads: THREE.Vector3[]
  setWater(on: boolean): void
}

const STEP = 0.13

/** The hub floor: a compass rose of eight coloured arms on three low, wide steps around a basin. */
export function compassPlaza(options: CompassPlazaOptions = {}): CompassPlaza {
  const { radius = 34, colors = COMPASS_COLORS, body = PAINT.cream, basin: wet = true } = options
  const m = new Mason()
  const k = radius / 34
  const earth = blend(body, PAINT.terracotta, 0.45)
  const pale = blend(body, PAINT.bone, 0.7)
  const rosy = blend(body, PAINT.rose, 0.6)

  // Three wide steps, each a different stone.
  const levels = [
    { inner: 25.5 * k, outer: radius, y: STEP, color: rosy, finish: FINISH.floor },
    { inner: 13.5 * k, outer: 25.5 * k, y: STEP * 2, color: pale, finish: FINISH.inlay },
    { inner: 0, outer: 13.5 * k, y: STEP * 3, color: rosy, finish: FINISH.floor },
  ] as const
  for (const { inner, outer, y, color, finish } of levels) {
    m.set(revolve([[outer - 0.2 * k, y], [Math.max(0, inner - 0.3), y]], { sides: 72 }), color, finish, { flat: true })
    m.set(revolve([[outer + 0.05, -1.2], [outer + 0.05, y + 0.012], [outer - 0.42 * k, y + 0.012], [outer - 0.42 * k, y - 0.03]], { sides: 72 }), earth, FINISH.inlay, { flat: true })
    m.post(0, 0, outer, y, { walkable: true })
  }
  const heightAt = (r: number): number => levels.find((l) => r >= l.inner && r <= l.outer)?.y ?? STEP

  /** A flat strip let into the floor, straddling an arm between two radii. */
  const strip = (arm: number, from: number, to: number, width: (r: number) => readonly [number, number], color: string, proud: number): void => {
    const cuts = [from, ...levels.map((l) => l.outer).filter((r) => r > from && r < to), to].sort((a, b) => a - b)
    for (let i = 0; i + 1 < cuts.length; i++) {
      const [r0, r1] = [cuts[i] as number, cuts[i + 1] as number]
      const y = heightAt((r0 + r1) / 2)
      const [a0, b0] = width(r0)
      const [a1, b1] = width(r1)
      const plan = (h: number): Point[] => [onArm(arm, r0, a0, h), onArm(arm, r0, b0, h), onArm(arm, r1, b1, h), onArm(arm, r1, a1, h)]
      const skin = new Skin()
      skin.loft([plan(y - 0.02), plan(y + proud)], { closed: true })
      skin.fan(plan(y + proud))
      m.set(skin.build(0.3), color, FINISH.inlay, { flat: true })
    }
  }

  // The rose: every arm folded along its middle, one half in the light.
  const [root, belly, tip] = [6.2 * k, 11.5 * k, 31 * k]
  const half = (r: number): number => (r < belly ? 1.95 * k + ((r - root) / (belly - root)) * 1.15 * k : Math.max(0, ((tip - r) / (tip - belly)) * 3.1 * k))
  for (let arm = 0; arm < 8; arm++) {
    const color = armColor(colors, arm)
    for (const [from, to] of [[root, belly], [belly, tip]] as const) {
      strip(arm, from, to, (r) => [0, half(r)], blend(color, PAINT.bone, 0.3), 0.05)
      strip(arm, from, to, (r) => [-half(r), 0], blend(color, PAINT.navy, 0.12), 0.05)
    }
    strip(arm + 0.5, 14.6 * k, 24.6 * k, (r) => [-0.05 * k - (24.6 * k - r) * 0.075, 0.05 * k + (24.6 * k - r) * 0.075], earth, 0.045)
  }

  // Scale around the rim, one gold star for north.
  for (let i = 0; i < 72; i++) {
    if (i % 9 === 0) continue
    const long = i % 9 === 3 || i % 9 === 6
    strip(i / 9, (long ? 28 : 28.6) * k, 29.4 * k, () => [-0.13 * k, 0.13 * k], earth, 0.04)
  }
  m.set(revolve([[29.95 * k, STEP - 0.02], [29.95 * k, STEP + 0.045], [29.6 * k, STEP + 0.045], [29.6 * k, STEP - 0.02]], { sides: 72 }), earth, FINISH.inlay, { flat: true })
  for (const turn of [0, 1, 2, 3]) m.set(pointer(turn * 2, 0.24 * k, (turn ? 1.05 : 1.95) * k, 0.42 * k, 0, 0.12, PAINT.gold), '#ffffff', FINISH.plain, { at: onArm(0, 32.05 * k, 0, STEP + 0.02), flat: true })

  // Between two roads: a curved bench around a planter.
  const gate = 3.1 / radius
  const line = radius - 0.75
  const roads: THREE.Vector3[] = []
  for (let arm = 0; arm < 8; arm++) {
    const color = armColor(colors, arm)
    const a = bearing(arm)
    roads.push(new THREE.Vector3(...polar(radius + 1.5, a)))
    const middle = a - Math.PI / 8
    for (const [from, to] of [[a - Math.PI / 4 + gate + 0.03, middle - 0.062], [middle + 0.062, a - gate - 0.03]] as const) {
      m.set(ring({ inner: line - 0.34, outer: line + 0.34, bottom: -1, top: STEP + 0.34, from, to, sides: 4 }), pale, FINISH.fine)
      m.set(ring({ inner: line - 0.5, outer: line + 0.46, bottom: STEP + 0.33, top: STEP + 0.46, from: from - 0.004, to: to + 0.004, sides: 4 }), earth, FINISH.fine)
      m.curb(line, 0.96, from, to, STEP + 0.46, { walkable: true })
    }
    const at = polar(line, middle, STEP)
    planter(m, at, 1.7 * k, { body: pale, trim: blend(color, armColor(colors, arm + 1), 0.5), tall: arm % 2 ? 4.4 : 5.4, seed: arm + 1 })
    for (const s of [1, -1]) beacon(m, polar(line, a + s * gate, STEP), a, color, pale)
  }

  let water: THREE.Object3D | null = null
  if (wet) {
    const r = 5 * k
    const y = STEP * 3
    basin(m, [0, y, 0], { radius: r, height: 0.44, depth: -0.04, body: pale, trim: blend(PAINT.jade, PAINT.cream, 0.3), lobes: 8, sides: 64 })
    // A bronze bud opens in the middle.
    for (let i = 0; i < 8; i++) {
      const a = bearing(i)
      m.set(dropSlab(0.92, 1.85, 0.16, 10), i % 2 ? PAINT.gold : blend(PAINT.gold, PAINT.bone, 0.4), FINISH.plain, { at: polar(0.74, a, y - 0.05), yaw: a, pitch: 0.36 })
    }
    m.set(turned([[0.75, -0.2], [0.62, 0.5], [0.34, 1.1], [0.42, 1.3]], 16), blend(PAINT.jade, PAINT.cream, 0.3), FINISH.plain, { at: [0, y, 0] })
    dropLamp(m, [0, y + 1.25, 0], 1.05, PAINT.gold)
    m.post(0, 0, 1.2, y + 2)
    const own = new Mason()
    own.set(pool(r - 0.04, 8, 64), PAINT.turquoise, FINISH.water, { at: [0, y + 0.3, 0], flat: true })
    water = own.raise('water')
  }
  const object = m.raise('compassPlaza')
  if (water) object.add(water)
  return {
    object,
    solids: m.solids,
    level: STEP * 3,
    roads,
    setWater(on) {
      if (water) water.visible = on
    },
  }
}

/** A bowl with a tree. */
function planter(m: Mason, at: Point, radius: number, { body, trim, tall, seed }: { body: string; trim: string; tall: number; seed: number }): void {
  const [x, y, z] = at
  m.set(revolve([[radius * 0.62, -0.5], [radius * 0.66, 0.1], [radius * 0.92, 0.5], [radius, 0.86], [radius * 0.84, 0.86], [radius * 0.8, 0.7]], { sides: 24, gores: 8, tints: [body, blend(body, trim, 0.35)] }), '#ffffff', FINISH.plain, { at })
  m.set(revolve([[radius * 0.9, 0.72], [0, 0.9]], { sides: 18 }), PAINT.leaf, FINISH.plain, { at, flat: true })
  tree(m, [x, y + 0.6, z], tall, green(seed), seed)
  for (let i = 0; i < 2; i++) {
    const p = polar(radius * 0.5, seed + i * 2.6)
    shrub(m, [x + p[0], y + 0.66, z + p[2]], radius * (0.38 - i * 0.08), i === 0 ? trim : green(seed + i), seed + i)
  }
  m.post(x, z, radius * 0.98, y + 0.86)
}

/** One of two lamps that mark a road; its colour is the colour of the arm. */
function beacon(m: Mason, at: Point, yaw: number, color: string, body: string): void {
  const [x, y, z] = at
  m.set(turned([[0.46, -0.6], [0.44, 0.2], [0.24, 0.5], [0.17, 1.5], [0.42, 2.72]], 10), body, FINISH.plain, { at })
  m.set(turned([[0.38, 2.68], [0.52, 2.8], [0.5, 2.98], [0.3, 3.06]], 10), color, FINISH.plain, { at })
  m.set(dropSlab(0.62, 1.1, 0.1, 5), color, FINISH.plain, { at: [x + Math.sin(yaw) * -0.3, y + 0.75, z + Math.cos(yaw) * -0.3], yaw })
  dropLamp(m, [x, y + 3, z], 0.5, color)
  m.post(x, z, 0.42, y + 3)
}
