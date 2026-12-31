import type * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { beam, bow } from './arches'
import { dropLamp } from './fittings'
import { blend, joined, limb, lump, reshape, revolve, type Point } from './forms'
import { FINISH, Mason, type Finish } from './Mason'

/** Size, bend and colours of a colonnade. */
export interface ColonnadeOptions {
  bays?: number
  /** Distance between two carriers. */
  bay?: number
  height?: number
  /** Total bend in radians; positive embraces a place in front of it (+z). */
  curve?: number
  body?: string
  trim?: string
}

/** What a hand does: it steadies the jar or rests on the hip. */
type Hand = 'jar' | 'hip'

/** Height of the gutter, and of a carrier with the jar when everything has its usual size. */
const GUTTER = 0.8
const CARRIER = 5.6

/**
 * The queue at a well that dried up long ago, turned to stone: carriers stand side by side,
 * and on the jars they balance lies a gutter. Straight along x or bent around a place.
 */
export function colonnade(options: ColonnadeOptions = {}): Prop {
  const { bays = 5, bay = 3.6, height = 6.4, curve = 0, body = PAINT.cream, trim = PAINT.coral } = options
  const m = new Mason()
  const length = bays * bay
  const course = bow(length, curve)
  const low = height - GUTTER
  const pale = blend(body, PAINT.bone, 0.6)
  const ends = length + 1.7
  const along = { length: ends, course, step: 1.2 }
  m.set(beam([[0.24, low], [0.5, low + 0.1], [0.62, low + 0.34], [0.62, height - 0.16], [0.4, height - 0.16], [0.36, height - 0.42], [-0.36, height - 0.42], [-0.4, height - 0.16], [-0.62, height - 0.16], [-0.62, low + 0.34], [-0.5, low + 0.1], [-0.24, low]], along), body, FINISH.fine)
  for (const s of [1, -1]) m.set(beam([[s * 0.55 + 0.19, height - 0.2], [s * 0.55 + 0.19, height], [s * 0.55 - 0.19, height], [s * 0.55 - 0.19, height - 0.2]], along), trim, FINISH.fine)
  for (const s of [1, -1]) {
    const [x, z] = course((s * ends) / 2, 0)
    m.set(beam([[0.3, low - 0.08], [0.62, low + 0.04], [0.78, low + 0.36], [0.78, height + 0.06], [-0.78, height + 0.06], [-0.78, low + 0.36], [-0.62, low + 0.04], [-0.3, low - 0.08]], { length: 0.24 }), trim, FINISH.plain, { at: [x, 0, z], yaw: (-s * curve * ends) / length / 2 })
  }
  for (let i = 0; i <= bays; i++) {
    const u = -length / 2 + bay * i
    const [x, z] = course(u, 0)
    const yaw = (-u * curve) / length
    const hands: readonly [Hand, Hand] = i % 2 === 0 ? ['jar', 'jar'] : i % 4 === 1 ? ['jar', 'hip'] : ['hip', 'jar']
    carrier(m, [x, 0, z], yaw, low, {
      robe: i % 2 ? body : pale,
      shawl: i % 2 ? pale : body,
      trim,
      jar: i % 3 === 1 ? blend(trim, PAINT.bone, 0.35) : trim,
      glaze: i % 3 === 1 ? trim : pale,
      hands,
      // Two in every queue have found something to talk about.
      gaze: i % 6 === 2 ? 0.9 : i % 6 === 3 ? -0.9 : 0,
    })
    if (i === bays) continue
    const middle = u + bay / 2
    const [bx, bz] = course(middle, 0)
    m.crate(bx, bz, [bay / 2 + (i === 0 || i === bays - 1 ? 0.4 : 0.05), 0.74], height, { yaw: (-middle * curve) / length, bottom: low, walkable: true })
    if (i % 2 === 0) dropLamp(m, [bx, low + 0.04, bz], 0.5, trim, true)
  }
  return { object: m.raise('colonnade'), solids: m.solids }
}

interface CarrierLook {
  robe: string
  shawl: string
  trim: string
  jar: string
  glaze: string
  hands: readonly [Hand, Hand]
  /** Where the head is turned, radians. */
  gaze: number
}

/** A robed figure with a jar on its head whose rim reaches up to `height`. The folds of the robe are the flutes of the column. */
function carrier(m: Mason, at: Point, yaw: number, height: number, look: CarrierLook): void {
  const s = height / CARRIER
  const own = new Mason()
  const put = (geometry: THREE.BufferGeometry, color: string, finish: Finish = FINISH.plain): void => own.set(geometry, color, finish, { scale: s })
  const { robe, shawl, trim, jar, glaze, hands, gaze } = look
  const folds = 9
  const fold = (a: number, deep: number): number => 1 - deep * Math.pow(Math.abs(Math.cos((a * folds) / 2)), 2)
  const broad = (a: number, t: number): number => 1 - 0.17 * t * Math.cos(a * 2)
  const oval = (radius: Point, spot: Point, sides: number, rows: number): THREE.BufferGeometry => lump(radius, 1, { sides, rows, bumps: 0 }).translate(...spot)

  put(revolve([[0.98, -1.4], [0.94, 0], [0.9, 0.2], [0.3, 0.22]], { sides: 18 }), blend(robe, PAINT.terracotta, 0.45))
  put(revolve([[0.81, 0.12], [0.7, 0.8], [0.56, 1.6], [0.4, 2.42], [0.45, 2.86], [0.48, 3.2], [0.36, 3.56]], { sides: folds * 3, angle: 0.5, shape: (a, t) => fold(a, 0.24 * Math.max(0, 1 - t * 1.6)) * broad(a, Math.max(0, t * 2 - 1)) }), robe)
  put(revolve([[0.41, 2.32], [0.47, 2.38], [0.46, 2.54], [0.4, 2.58]], { sides: 14 }), trim)
  for (const x of [0.22, -0.22]) put(oval([0.15, 0.1, 0.26], [x, 0.29, 0.72], 7, 4), shawl)

  // Shawl with a point in front and behind.
  const drape = revolve([[0.32, 3], [0.5, 2.9], [0.55, 3.1], [0.5, 3.4], [0.36, 3.62], [0.2, 3.74]], { sides: 16, shape: (a) => broad(a, 1) })
  put(reshape(drape, (x, y, z) => [x, y - 0.5 * Math.max(0, (3.5 - y) / 0.6) * Math.pow(z / 0.5, 4), z]), shawl)
  const turned = (geometry: THREE.BufferGeometry): THREE.BufferGeometry => geometry.rotateY(gaze)
  put(turned(revolve([[0.25, 3.68], [0.33, 3.88], [0.35, 4.12], [0.29, 4.38], [0.15, 4.52], [0, 4.54]], { sides: 14, angle: 1 })), shawl)
  const nose = limb([[0, 4.26, 0.36], [0, 4.1, 0.43], [0, 3.98, 0.46]], [0.03, 0.04, 0.07], { sides: 6, steps: 4 })
  put(turned(joined(oval([0.24, 0.36, 0.2], [0, 4.07, 0.21], 12, 6), nose)), robe, FINISH.carving)

  // The jar on its ring of cloth, glazed down to the shoulder.
  put(revolve([[0.1, 4.5], [0.22, 4.5], [0.33, 4.54], [0.33, 4.62], [0.2, 4.66]], { sides: 12 }), robe)
  put(revolve([[0.2, 4.62], [0.36, 4.72], [0.52, 4.98], [0.55, 5.12]], { sides: 14, angle: 0.8 }), jar)
  put(revolve([[0.5, 5.09], [0.57, 5.1], [0.47, 5.33], [0.26, 5.45], [0.24, 5.51], [0.36, 5.6], [0.3, 5.66]], { sides: 14, angle: 0.8 }), glaze)

  // Wide sleeves, bare forearms.
  for (const [side, hand] of [[1, hands[0]], [-1, hands[1]]] as const) {
    const path: Point[] = hand === 'jar' ? [[side * 0.36, 3.38, 0], [side * 0.72, 3.58, 0.06], [side * 1.0, 3.94, 0.1], [side * 0.88, 4.5, 0.12], [side * 0.52, 4.96, 0.06]] : [[side * 0.36, 3.38, 0], [side * 0.74, 3.12, -0.06], [side * 0.98, 2.8, -0.06], [side * 0.8, 2.6, 0.12], [side * 0.4, 2.54, 0.3]]
    const [, , elbow] = path as [Point, Point, Point]
    put(limb(path.slice(0, 3), [0.19, 0.2, 0.27], { sides: 9, steps: 3 }), robe)
    put(limb([[elbow[0] * 0.96, elbow[1] - 0.1, elbow[2]], ...path.slice(3)], [0.13, 0.1, 0.09, 0.14], { sides: 9, steps: 4 }), shawl)
  }
  m.annex(own, at, yaw)
  m.post(at[0], at[2], 0.94 * s, height)
}
