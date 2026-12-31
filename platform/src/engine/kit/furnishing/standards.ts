import * as THREE from 'three'
import type { EmblemId } from '@/data/emblems'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { assemble, CLOTH, FLAT, still, type Vec } from './craft'
import { emblemFace } from './emblem'
import { band, blade, board, cellOf, cord, crescent, hoop, plate, rod, stone, subdivided, sunburst, surface, thrown } from './forms'
import { even, gust, WindCloth, windOn, type Piece } from './wind'

/** Cloth colour, colour of hem and emblem, the emblem itself, and the height of the pole in metres. */
export interface BannerOptions {
  color?: string
  trim?: string
  emblem?: EmblemId
  height?: number
}

const OIL_JAR: ReadonlyArray<readonly [number, number]> = [[0.22, -0.3], [0.25, 0], [0.35, 0.14], [0.37, 0.3], [0.29, 0.46], [0.32, 0.52], [0.26, 0.52], [0.25, 0.46], [0, 0.46]]

/** Tall standard, planted in an old oil jar. Its cloth hangs from a yard, moves in the wind and shows the emblem on both sides. */
export function banner({ color = PAINT.azure, trim = PAINT.gold, emblem = 'wave', height = 5 }: BannerOptions = {}): Prop {
  const width = height * 0.25
  const length = height * 0.5
  const yard = height - 0.62
  const hem = 0.1
  const object = still('banner', { color, trim, height }, [], (a) => {
    a.add(rod([0, 0.1, 0], [0, height - 0.28, 0], 0.062, 0.046, 10), PAINT.bark)
    a.add(thrown(OIL_JAR, 20), PAINT.terracotta)
    a.add(band(OIL_JAR.slice(0, 5), 0.18, 0.31, 0.01, 20), (_, f) => (f % 2 ? PAINT.cream : PAINT.navy))
    a.add(thrown([[0.27, 0.47], [0.12, 0.52], [0, 0.54]], 14), PAINT.sand)
    a.add(rod([-width * 0.56, yard + 0.03, 0.11], [width * 0.56, yard + 0.03, 0.11], 0.034), PAINT.wood)
    for (const s of [-1, 1]) {
      a.add(new THREE.SphereGeometry(0.062, 10, 8), trim, FLAT, { at: [s * width * 0.57, yard + 0.03, 0.11] })
      a.add(cord([s * width * 0.5, yard + 0.05, 0.11], [0, height - 0.34, 0.03], 0.03, 0.013, 4), PAINT.crimson)
    }
    a.add(board(0.13, 0.11, 0.2), PAINT.crimson, FLAT, { at: [0, yard + 0.03, 0.03] })
    a.add(crescent(0.21, 0.05), trim, FLAT, { at: [0, height - 0.12, 0] })
    a.add(new THREE.SphereGeometry(0.075, 12, 8), PAINT.coral, FLAT, { at: [0, height - 0.06, 0] })
  }).object

  // Cut in a swallowtail: below the lower band the middle runs out sooner than the points.
  const across = [0, hem, width * 0.3, width * 0.5, width * 0.7, width - hem, width]
  const down = [0, 0.04, 0.08, 0.16, 0.24, 0.32, 0.4, 0.48, 0.56, 0.64, 0.7, 0.74, 0.8, 0.86, 0.92, 0.96, 1].map((v) => v * length)
  const tail = length * 0.74
  const rows = down.length - 1
  const sheet = surface(
    (u, v) => {
      const x = across[Math.round(u * 6)] as number
      const y = down[Math.round(v * rows)] as number
      return [x, y > tail ? -tail - (y - tail) * (0.3 + 0.7 * Math.abs((x / width) * 2 - 1)) : -y, 0]
    },
    6,
    rows,
  )
  const paintSheet = (_: THREE.Vector3, face: number): string => {
    const [column, row] = cellOf(face, 6)
    return column === 0 || column === 5 || row === 1 || row === 10 || row === rows - 1 ? trim : color
  }
  const mark = subdivided(emblemFace(emblem, width * 0.76), 0.2).translate(width / 2, -length * 0.4, 0)
  const cloth = new WindCloth(across, down, [
    { geometry: sheet, color: paintSheet },
    { geometry: mark, color: trim, lift: 0.02 },
    { geometry: mark, color: trim, lift: -0.02 },
  ])
  cloth.mesh.position.set(0, yard, 0.16)
  const wind = new THREE.Vector2()
  const update = (_dt: number, time: number): void => {
    windOn(object, wind)
    const at = object.matrixWorld.elements
    const phase = (at[12] as number) * 0.37 + (at[14] as number) * 0.23
    const force = gust(time, phase)
    cloth.hang((x, y, out) => {
      const u = x / width - 0.5
      const v = y / length
      const ripple = Math.sin(v * 7.2 - time * 4.4 + phase + u * 2.2) * (0.02 + 0.085 * v) + Math.sin(u * 7 + time * 3.1 + phase) * 0.03 * v
      let z = wind.y * force * length * (0.07 * v + 0.2 * v * v) + ripple * (0.5 + 0.5 * force)
      const side = x - width / 2 + wind.x * force * length * 0.13 * v * v
      // Blown backwards, the cloth lies against the pole and only flies past it on both sides.
      const free = THREE.MathUtils.smoothstep(Math.abs(side), 0.26, width * 0.62)
      if (z < 0) z = Math.max(z, -0.05) * (1 - free) + z * free
      out.set(side, -y * (1 - 0.05 * v * force * wind.y * wind.y), z)
    })
  }
  update(0, 0)
  object.add(cloth.mesh)
  return { object, solids: [{ x: 0, z: 0, radius: 0.36, top: 0.52 }, { x: 0, z: 0, radius: 0.08, top: height }], update }
}

/** Where a string of flags hangs and which colours it repeats. */
export interface BuntingOptions {
  /** Both ends of the rope, in the coordinates of the prop. */
  from?: Vec
  to?: Vec
  colors?: readonly string[]
}

/** A rope of flags between two points; hang it from poles, roofs or masts. */
export function bunting({ from = [-3, 3, 0], to = [3, 3, 0], colors = [PAINT.coral, PAINT.cream, PAINT.turquoise, PAINT.gold] }: BuntingOptions = {}): Prop {
  const a = new THREE.Vector3(...from)
  const b = new THREE.Vector3(...to)
  const length = a.distanceTo(b)
  const sag = length * 0.07
  const drop = 0.74
  const object = still('bunting', { from, to }, [], (p) => {
    p.add(cord(from, to, sag, 0.026, Math.max(6, Math.round(length * 1.6))), PAINT.crimson, { line: 0.6 })
    for (const end of [from, to]) p.add(hoop(0.06, 0.026, 6, 12), PAINT.crimson, FLAT, { at: end, turn: [Math.PI / 2, 0, 0] })
  }).object
  const flags = Math.max(2, Math.round(length / 0.72))
  const step = length / flags
  const pieces = Array.from({ length: flags }, (_, i): Piece[] => {
    const x = (i + 0.5) * step
    const w = step * 0.44
    const color = colors[i % colors.length] as string
    // Every third flag is a swallowtail with a spot in the colour of the flag after next; the others are plain pennants.
    if (i % 3 !== 1) return [{ geometry: front(plate([[-w, 0], [0, -drop], [w, 0]], 0)).translate(x, 0, 0), color }]
    const spot = new THREE.CircleGeometry(step * 0.17, 12).translate(x, -drop * 0.36, 0)
    return [
      { geometry: front(plate([[-w, 0], [-w, -drop], [0, -drop * 0.72], [w, -drop], [w, 0]], 0)).translate(x, 0, 0), color },
      ...[0.012, -0.012].map((lift) => ({ geometry: spot, color: colors[(i + 2) % colors.length] as string, lift })),
    ]
  })
  const cloth = new WindCloth(even(length, flags * 2), even(drop, 3), pieces.flat())
  const beside = new THREE.Vector3(0, 1, 0).cross(b.clone().sub(a)).normalize()
  const wind = new THREE.Vector2()
  const update = (_dt: number, time: number): void => {
    windOn(object, wind)
    const push = wind.x * beside.x + wind.y * beside.z
    cloth.hang((x, y, out) => {
      const t = x / length
      const v = y / drop
      // Heavy enough to hang: the wind lifts mostly the points, so the flags never stand edge-on.
      const angle = push * gust(time, x * 0.35) * (0.16 + 0.2 * v) + (0.1 * Math.sin(time * 5.2 - x * 1.9) + 0.09 * Math.sin(time * 8.1 + x * 3.3 - v * 4)) * (0.4 + v)
      out.copy(a).lerp(b, t)
      out.y -= sag * 4 * t * (1 - t) + Math.cos(angle) * y
      out.addScaledVector(beside, Math.sin(angle) * y)
    })
  }
  update(0, 0)
  object.add(cloth.mesh)
  return { object, solids: [], update }
}

/** Keeps only the front of a cut-out, bent finely enough to flutter. */
function front(cut: THREE.BufferGeometry): THREE.BufferGeometry {
  const flat = cut.index ? cut.toNonIndexed() : cut
  const position = flat.getAttribute('position') as THREE.BufferAttribute
  const normal = flat.getAttribute('normal') as THREE.BufferAttribute
  const kept: number[] = []
  for (let i = 0; i < position.count; i += 3) {
    if (normal.getZ(i) < 0.5) continue
    for (let k = i; k < i + 3; k++) kept.push(position.getX(k), position.getY(k), 0)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(kept, 3))
  return subdivided(g, 0.34)
}

const LINE = 13
const TAIL = 5.2

/** A moth with a sun for a head, flying high downwind of the stone it is tied to. */
export function kite({ color = PAINT.coral, trim = PAINT.lemon }: { color?: string; trim?: string } = {}): Prop {
  const object = still('kite', { color, trim }, [], (a) => {
    a.add(stone(8, 0.62, 0.44, 0.5), PAINT.clay, FLAT, { at: [0, 0.12, 0] })
    a.add(hoop(0.2, 0.026, 6, 18), PAINT.crimson, FLAT, { at: [0, 0.3, 0], turn: [0.1, 0, 0.1] })
    a.add(rod([-0.2, 0.42, 0], [0.2, 0.42, 0], 0.05, 0.05, 10), PAINT.wood)
    for (const s of [-1, 1]) a.add(new THREE.CylinderGeometry(0.11, 0.11, 0.035, 14).rotateZ(Math.PI / 2), PAINT.gold, FLAT, { at: [s * 0.13, 0.42, 0] })
  }).object
  const body = assemble('kite:body', (a) => {
    for (const s of [-1, 1]) {
      // Fore wing over hind wing, both bellied by the wind and scalloped along the back.
      const wing = (span: number, chord: number, sweep: number, z: number): THREE.BufferGeometry =>
        surface(
          (u, v) => {
            const x = s > 0 ? u : 1 - u
            const lead = sweep * Math.sin(Math.PI * 0.5 * x) + 0.1
            const cut = chord * (1 - 0.72 * x * x) + 0.09 * Math.abs(Math.sin(x * Math.PI * 3)) - 0.09
            return [s * x * span, lead - v * cut, z - 0.34 * x * x + 0.12 * Math.sin(Math.PI * v) * (1 - x * 0.5)]
          },
          9,
          4,
        )
      const stripe = (c: THREE.Vector3, face: number): string => (cellOf(face, 9)[1] === 3 || Math.abs(c.x) > 1.52 ? trim : color)
      a.add(wing(1.75, 0.86, 0.62, 0), stripe, CLOTH)
      a.add(wing(1.05, 1.05, -0.3, -0.05), (_, face) => (cellOf(face, 9)[1] === 3 ? PAINT.cream : PAINT.plum), CLOTH)
      a.add(new THREE.CircleGeometry(0.2, 16), PAINT.cream, CLOTH, { at: [s * 0.86, 0.32, 0.03], turn: [0, s * 0.35, 0] })
      a.add(new THREE.CircleGeometry(0.11, 14), PAINT.navy, CLOTH, { at: [s * 0.86, 0.32, 0.05], turn: [0, s * 0.35, 0] })
      a.add(blade(0.6, 0.1, 0.5), PAINT.gold, CLOTH, { at: [s * 0.08, 0.78, 0.04], turn: [0, 0, -s * 0.5] })
    }
    a.add(sunburst(0.31, 0.21, 0.05, 10), PAINT.gold, CLOTH, { at: [0, 0.62, 0.06] })
    a.add(new THREE.CylinderGeometry(0.17, 0.17, 0.07, 16).rotateX(Math.PI / 2), trim, CLOTH, { at: [0, 0.62, 0.07] })
    a.add(rod([0, 0.6, 0.05], [0, -1.1, 0.02], 0.05, 0.03), PAINT.navy, CLOTH)
  })
  const ribbon = (x: number, tint: string): Piece => ({
    geometry: surface((u, v) => [x + (u - 0.5) * 0.4 * (1 - v * 0.35), -v * TAIL, 0], 1, 16),
    color: (_, face) => ((face >> 1) % 5 === 4 ? PAINT.cream : tint),
  })
  const tails = new WindCloth(even(1, 4), even(TAIL, 18), [ribbon(0.22, PAINT.plum), ribbon(0.78, trim)])
  // Three-sided, so it shows from everywhere, and with light contours: a single stroke of the pen that neither breaks up nor turns into a rod.
  const string = new WindCloth(even(3, 3), even(1, 12), [{ geometry: surface((u, v) => [u * 3, -v, 0], 3, 12), color: PAINT.night }], { line: 0.5, side: THREE.DoubleSide })
  string.mesh.castShadow = false
  body.scale.setScalar(1.35)
  object.add(body, tails.mesh, string.mesh)

  const wind = new THREE.Vector2()
  const tail = new THREE.Vector3()
  const hand = new THREE.Vector3(0, 0.47, 0)
  const update = (_dt: number, time: number): void => {
    windOn(object, wind)
    const heading = Math.atan2(wind.x, wind.y) + 0.16 * Math.sin(time * 0.43) + 0.05 * Math.sin(time * 1.7)
    const climb = 0.86 + 0.07 * Math.sin(time * 0.61 + 1) + 0.02 * Math.sin(time * 2.9)
    const [dx, dz] = [Math.sin(heading), Math.cos(heading)]
    body.position.set(dx * Math.cos(climb) * LINE, hand.y + Math.sin(climb) * LINE, dz * Math.cos(climb) * LINE)
    // The belly looks back along the line, down to whoever holds it.
    body.rotation.set(0.62, heading + Math.PI, 0.24 * Math.sin(time * 0.43 + 0.9), 'YXZ')
    body.updateMatrix()
    tail.set(0, -1.05, 0).applyMatrix4(body.matrix)
    tails.hang((x, y, out) => {
      const v = y / TAIL
      const swing = Math.sin(v * 5.4 - time * 3.2 + x * 2) * 0.42 * v
      // The two ribbons wind around each other, so one of them always shows its face.
      const twist = v * 3.4 + 0.5 * Math.sin(time * 0.8)
      const wide = (x - 0.5) * (0.45 + 0.9 * v)
      const flat = wide * Math.cos(twist) + swing
      const deep = wide * Math.sin(twist)
      out.set(tail.x + dx * (y * 0.62 + deep * 0.76) + dz * flat, tail.y - y * 0.72 + deep * 0.65 + 0.16 * Math.sin(v * 6 - time * 2.6 + x) * v, tail.z + dz * (y * 0.62 + deep * 0.76) - dx * flat)
    })
    string.hang((x, y, out) => {
      out.copy(hand).lerp(body.position, y)
      const around = (x / 3) * Math.PI * 2
      out.y += Math.sin(around) * 0.015 - Math.sin(Math.PI * y) * 0.55
      out.x += dz * Math.cos(around) * 0.015
      out.z -= dx * Math.cos(around) * 0.015
    })
  }
  update(0, 0)
  return { object, solids: [], update }
}
