import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { CLOTH, FLAT, still, TIMBER } from './craft'
import { cellOf, cord, hoop, rod, stone, surface, thrown } from './forms'
import { even, gust, WindCloth, windOn } from './wind'

/** Clear width between the posts, metres. */
const GATE = 3.6
const POST = 3.5
const BAR = 2.95
const STRIPS = 5
const DROP = 1.15

/** Two posts with a cloth hung between them, cut into strips one walks through. */
export interface Threshold extends Prop {
  /** Somebody is passing at `x` metres from the middle: the strips there swing out of the way, towards `way` (1 = to the front). */
  pass(x: number, way: 1 | -1): void
}

/**
 * The way into a place. It looks the same everywhere, so that everybody knows after the first one
 * where the open land ends and a place begins. Its front (+z) is where people come from.
 */
export function threshold(): Threshold {
  const half = GATE / 2 + 0.16
  const object = still('threshold', {}, [], (a) => {
    for (const s of [-1, 1]) {
      a.add(rod([s * half, -0.9, 0], [s * (half - 0.05), POST, 0], 0.13, 0.09, 10), PAINT.bark, TIMBER)
      a.add(thrown([[0.42, -0.5], [0.4, 0.06], [0.3, 0.16], [0.18, 0.2]], 16, 0.5), PAINT.clay, FLAT, { at: [s * half, 0, 0] })
      a.add(hoop(0.115, 0.05, 6, 16), PAINT.bone, FLAT, { at: [s * (half - 0.04), 2.45, 0], turn: [Math.PI / 2, 0, 0] })
      a.add(new THREE.SphereGeometry(0.15, 14, 10), PAINT.bone, FLAT, { at: [s * (half - 0.05), POST + 0.08, 0] })
      a.add(cord([s * (half - 0.05), BAR + 0.3, 0], [s * (half - 0.62), BAR, 0], 0.02, 0.02, 4), PAINT.wood)
      a.add(stone(s + 3, 0.5, 0.34, 0.42), PAINT.mauve, FLAT, { at: [s * (half + 0.5), 0.08, 0.2] })
    }
    a.add(rod([-half - 0.45, BAR + 0.04, 0], [half + 0.45, BAR + 0.04, 0], 0.075, 0.075, 9), PAINT.wood, TIMBER)
  }).object
  const width = GATE - 0.24
  const strip = width / STRIPS
  const across = Array.from({ length: STRIPS }, (_, i) => [i * strip + 0.02, (i + 0.5) * strip, (i + 1) * strip - 0.02]).flat()
  const down = even(DROP, 6)
  const cloth = new WindCloth(
    across,
    down,
    Array.from({ length: STRIPS }, (_, i) => ({
      geometry: surface((u, v) => [across[i * 3 + Math.round(u * 2)] as number, -(down[Math.round(v * 6)] as number), 0], 2, 6),
      color: (_: THREE.Vector3, face: number): string => (cellOf(face, 2)[1] >= 5 ? PAINT.slate : PAINT.bone),
    })),
    CLOTH,
  )
  cloth.mesh.position.set(-width / 2, BAR, 0)
  object.add(cloth.mesh)
  /** How far each strip has swung out, radians, and how fast it is moving. */
  const swing = Array.from({ length: STRIPS }, () => ({ angle: 0, speed: 0 }))
  const wind = new THREE.Vector2()
  const update = (dt: number, time: number): void => {
    windOn(object, wind)
    const at = object.matrixWorld.elements
    const phase = (at[12] as number) * 0.31 + (at[14] as number) * 0.17
    const force = gust(time, phase)
    for (const s of swing) {
      s.speed += (-s.angle * 26 - s.speed * 3.2) * Math.min(dt, 0.05)
      s.angle += s.speed * Math.min(dt, 0.05)
    }
    cloth.hang((x, y, out) => {
      const i = Math.min(STRIPS - 1, Math.floor(x / strip))
      const v = y / DROP
      const angle = wind.y * force * (0.1 + 0.16 * v) + (swing[i]?.angle ?? 0) + 0.06 * Math.sin(time * 3.4 + i * 1.7 + v * 3 + phase) * (0.3 + v)
      out.set(x + 0.03 * Math.sin(time * 2.2 + i + v * 4) * v, -Math.cos(angle) * y, Math.sin(angle) * y)
    })
  }
  update(0, 0)
  return {
    object,
    solids: [-1, 1].map((s) => ({ x: s * half, z: 0, radius: 0.22, top: POST })),
    update,
    pass: (x, way) => {
      swing.forEach((s, i) => {
        const near = 1 - Math.min(1, Math.abs((i + 0.5) * strip - width / 2 - x) / 0.9)
        s.speed += way * near * 9
      })
    },
  }
}

/** Colour of the cloth and of its border, height of the pole and length of the flag in metres. */
export interface PennantOptions {
  color?: string
  trim?: string
  height?: number
  length?: number
}

/** A long pennant on a thin pole, flying downwind: seen across a valley, it says that somebody is there. */
export function pennant({ color = PAINT.coral, trim = PAINT.bone, height = 7, length = 3.4 }: PennantOptions = {}): Prop {
  const object = still('pennant', { trim, height }, [], (a) => {
    a.add(rod([0, -0.9, 0], [0, height, 0], 0.085, 0.05, 9), PAINT.bark)
    a.add(thrown([[0.4, -0.4], [0.36, 0.08], [0.24, 0.2], [0.12, 0.26]], 14, 0.5), PAINT.clay)
    for (const y of [0.34, 0.6, 0.86]) a.add(hoop(0.09, 0.035, 6, 14), trim, FLAT, { at: [0, y * height, 0], turn: [Math.PI / 2, 0, 0] })
    a.add(new THREE.SphereGeometry(0.13, 12, 9), PAINT.gold, FLAT, { at: [0, height + 0.06, 0] })
  }).object
  const wide = length * 0.27
  const columns = 9
  const across = even(length, columns)
  const down = [0, 0.14, 0.5, 0.86, 1].map((v) => v * wide)
  const cloth = new WindCloth(across, down, [
    {
      geometry: surface((u, v) => [u * length, -(down[Math.round(v * 4)] as number), 0], columns, 4),
      color: (_, face) => {
        const [column, row] = cellOf(face, columns)
        return row === 0 || row === 3 || column === 0 ? trim : color
      },
    },
  ])
  object.add(cloth.mesh)
  const wind = new THREE.Vector2()
  const update = (_dt: number, time: number): void => {
    windOn(object, wind)
    const at = object.matrixWorld.elements
    const phase = (at[12] as number) * 0.29 + (at[14] as number) * 0.19
    const l = Math.hypot(wind.x, wind.y)
    const [ax, az] = l > 0.05 ? [wind.x / l, wind.y / l] : [1, 0]
    const force = gust(time, phase)
    cloth.hang((x, y, out) => {
      const u = x / length
      // It narrows towards its end, droops a little, and lets every wave run out along it.
      const v = y - wide / 2
      const wave = Math.sin(u * 7.5 - time * 6.2 + phase) * 0.3 * u + Math.sin(u * 15 - time * 9 + phase) * 0.06 * u
      const fall = (1.15 - Math.min(1, force * 0.75)) * u * u * length * 0.42
      out.set(ax * x * 0.97 - az * wave, height - 0.18 - wide / 2 - v * (1 - 0.72 * u) - fall + 0.1 * Math.sin(u * 5 - time * 4), az * x * 0.97 + ax * wave)
    })
  }
  update(0, 0)
  return { object, solids: [{ x: 0, z: 0, radius: 0.3, top: 0.3 }, { x: 0, z: 0, radius: 0.09, top: height }], update }
}
