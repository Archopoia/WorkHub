import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { clamp, fbm2, smoothstep } from '@/world/noise'
import { armColor, COMPASS_COLORS, pointer } from './compass'
import { collar, dropLamp } from './fittings'
import { blend, limb, polar, revolve, ring, Skin, TAU, type Point } from './forms'
import { FINISH, Mason } from './Mason'

export interface TableOfWatersOptions {
  radius?: number
  body?: string
  trim?: string
  /** Colours of the eight directions on the rim, clockwise from north. */
  colors?: readonly string[]
  /** Height of the carved land, 0..1; u runs east, v runs south, both -1..1. Below 0.16 lies water. */
  relief?: (u: number, v: number) => number
}

export interface TableOfWaters extends Prop {
  /** A point on the carved land for a marker; u runs east (+x), v runs south (+z), both -1..1. */
  topAt(u: number, v: number): THREE.Vector3
}

const TOP = 0.94
const DEPTH = 0.13
/** Heights at which the carver changed his stone. */
const LAYERS = [0, 0.16, 0.34, 0.5, 0.66, 0.82, 1.01] as const

/** A dry basin with a river, a lake, some tablelands and a rim of mountains. */
function desert(u: number, v: number): number {
  const far = Math.hypot(u, v)
  const land = 0.4 + 0.42 * fbm2(u * 2.1 + 4.2, v * 2.1 - 1.3, 11, 3) + 0.3 * smoothstep(0.6, 1, far)
  const mesa = 0.32 * smoothstep(0.16, 0.24, fbm2(u * 2.7 - 7, v * 2.7 + 2.6, 5, 2))
  const river = Math.abs(v - 0.3 * Math.sin(u * 3.1 + 0.6) - 0.08 * Math.sin(u * 8.3))
  const lake = Math.hypot((u + 0.3) * 0.8, v - 0.02)
  const dry = Math.min(smoothstep(0.012, 0.13, river), smoothstep(0.14, 0.3, lake))
  return clamp(0.08 + (Math.max(0.2, land) + mesa) * dry, 0, 1)
}

/** A round stone table at waist height, the desert carved into its top in layers, a small sun hung over it. */
export function tableOfWaters(options: TableOfWatersOptions = {}): TableOfWaters {
  const { radius = 3, body = PAINT.cream, trim = PAINT.gold, colors = COMPASS_COLORS, relief = desert } = options
  const m = new Mason()
  const pale = blend(body, PAINT.bone, 0.6)
  const earth = blend(body, PAINT.terracotta, 0.5)
  const inner = radius - 0.3
  const petals = 8

  // One fluted stem opens into the table like a flower.
  m.set(revolve([[radius * 0.74, -0.8], [radius * 0.72, 0.08], [radius * 0.66, 0.16]], { sides: 40 }), earth, FINISH.plain)
  m.set(ring({ inner: 0, outer: radius * 0.68, bottom: 0, top: 0.16, sides: 40 }), earth, FINISH.plain, { flat: true })
  m.set(
    revolve(
      [[radius * 0.5, 0.1], [radius * 0.4, 0.3], [radius * 0.44, 0.48], [radius * 0.72, 0.66], [radius * 0.99, 0.76]],
      { sides: petals * 6, gores: petals, shape: (a, t) => 1 - 0.13 * (1 - Math.abs(2 * t - 1)) * Math.pow(Math.abs(Math.cos((a * petals) / 2)), 4), tints: [pale, blend(pale, body, 0.7)], angle: 0.6 },
    ),
    '#ffffff',
  )
  m.set(revolve([[radius * 0.97, 0.74], [radius + 0.04, 0.78], [radius + 0.06, TOP + 0.05], [radius - 0.04, TOP + 0.09], [inner, TOP + 0.09], [inner - 0.02, TOP - DEPTH * 0.5]], { sides: 56 }), body, FINISH.earth)
  m.post(0, 0, radius, TOP)
  m.post(0, 0, radius * 0.74, 0.16, { walkable: true })
  for (let k = 0; k < 8; k++) m.set(pointer(k, inner + 0.03, radius + (k % 2 ? -0.02 : 0.03), k % 2 ? 0.1 : 0.14, TOP + 0.085, 0.05, armColor(colors, k)), '#ffffff', FINISH.carving, { flat: true })

  // The land, sliced at every layer so that the ink draws its contour lines.
  const land = (u: number, v: number): number => clamp(relief(u, v), 0, 1)
  const heightAt = (h: number): number => TOP - DEPTH * 0.32 + DEPTH * h
  const paints = [PAINT.turquoise, blend(PAINT.sand, PAINT.gold, 0.25), PAINT.cream, PAINT.rose, PAINT.clay, PAINT.bone]
  const skins = LAYERS.slice(1).map((_, i) => {
    const skin = new Skin()
    skin.part = i
    return skin
  })
  const rings = 26
  const spokes = 84
  type Corner = readonly [number, number, number]
  const corner = (i: number, j: number): Corner => {
    const [u, , v] = polar(j / rings, (i / spokes) * TAU)
    return [u, v, j === rings ? Math.min(0.72, land(u, v)) : land(u, v)]
  }
  const slice = (a: Corner, b: Corner, c: Corner): void => {
    skins.forEach((skin, layer) => {
      const low = LAYERS[layer] as number
      const high = LAYERS[layer + 1] as number
      let shape: Corner[] = [a, b, c]
      for (const inside of [(h: number) => h - low, (h: number) => high - h]) {
        const kept: Corner[] = []
        shape.forEach((p, n) => {
          const q = shape[(n + 1) % shape.length] as Corner
          const [sp, sq] = [inside(p[2]), inside(q[2])]
          if (sp >= 0) kept.push(p)
          if (sp * sq < 0) {
            const t = sp / (sp - sq)
            kept.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t])
          }
        })
        shape = kept
      }
      // Water lies level, land rises a little at every layer.
      const lay = ([u, v, h]: Corner): Point => [u * inner, layer === 0 ? heightAt(LAYERS[1]) - 0.004 : heightAt(h), v * inner]
      for (let n = 1; n + 1 < shape.length; n++) skin.triangle(lay(shape[0] as Corner), lay(shape[n] as Corner), lay(shape[n + 1] as Corner))
    })
  }
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < spokes; i++) {
      const [p, q, r, s] = [corner(i, j), corner(i, j + 1), corner(i + 1, j + 1), corner(i + 1, j)]
      slice(p, q, r)
      if (j > 0) slice(p, r, s)
    }
  }
  skins.forEach((skin, layer) => m.set(skin.build(0.9), paints[layer] as string, layer === 0 ? FINISH.water : FINISH.carving, { flat: true }))

  // A small sun hangs over the desert on a golden bow, which leans back so that it never covers the map.
  const bow = Array.from({ length: 13 }, (_, i): Point => {
    const a = (i / 12) * Math.PI
    const rise = Math.sin(a) * radius * 0.92
    return [Math.cos(a) * (radius - 0.1), TOP + 0.02 + rise * 0.8, -rise * 0.6]
  })
  m.set(limb(bow, [0.075, 0.045, 0.045, 0.075], { sides: 8, steps: 32 }), trim)
  for (const s of [1, -1]) m.set(collar(0.08, 0.08, 0.24, 12), earth, FINISH.plain, { at: [s * (radius - 0.1), TOP + 0.14, 0] })
  const [x, y, z] = bow[5] as Point
  dropLamp(m, [x, y, z], 0.4, trim, true)

  return {
    object: m.raise('tableOfWaters'),
    solids: m.solids,
    topAt(u, v) {
      const far = Math.max(1, Math.hypot(u, v))
      const [east, south] = [u / far, v / far]
      return new THREE.Vector3(east * inner, heightAt(Math.max(LAYERS[1], land(east, south))), south * inner)
    },
  }
}
