import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { assemble, CLOTH, FLAT, still, surfaceOf } from './craft'
import { board, cellOf, cord, feather, hoop, pillow, plate, radiusAt, rod, sunburst, surface, thrown } from './forms'
import { pad } from './furniture'

export interface Spyglass extends Prop {
  /** Points the tube, in radians: `yaw` like rotation.y (0 looks along +z), `pitch` upwards. */
  aim(yaw: number, pitch: number): void
}

/** Telescope on three legs. With its crest and its painted eyes it looks at the horizon like a bird. */
export function spyglass({ color = PAINT.coral, trim = PAINT.gold }: { color?: string; trim?: string } = {}): Spyglass {
  const object = new THREE.Group()
  const height = 1.52
  const legs = still('spyglass', { color, trim }, [], (a) => {
    for (let i = 0; i < 3; i++) {
      const t = (i / 3) * Math.PI * 2 + Math.PI
      const [s, c] = [Math.sin(t), Math.cos(t)]
      a.add(rod([s * 0.58, 0.02, c * 0.58], [s * 0.07, 1.26, c * 0.07], 0.034, 0.045), PAINT.wood)
      a.add(rod([s * 0.32, 0.66, c * 0.32], [0, 0.6, 0], 0.02), PAINT.bark)
      a.add(hoop(0.05, 0.022, 6, 12), PAINT.crimson, FLAT, { at: [s * 0.32, 0.66, c * 0.32] })
      pad(a, s * 0.58, c * 0.58, PAINT.bark, 0.08)
    }
    a.add(thrown([[0, 1.16], [0.09, 1.18], [0.12, 1.24], [0.1, 1.3], [0, 1.3]], 16), trim)
    a.add(new THREE.SphereGeometry(0.07, 12, 8), PAINT.turquoise, FLAT, { at: [0, 0.6, 0] })
  })
  const yoke = assemble('spyglass:yoke', (a) => {
    a.add(board(0.3, 0.06, 0.12), PAINT.bark, FLAT, { at: [0, -0.19, 0] })
    a.add(rod([0, -0.26, 0], [0, -0.18, 0], 0.05), PAINT.bark)
    for (const s of [-1, 1]) {
      a.add(plate([[-0.06, -0.2], [0.06, -0.2], [0.05, 0.02], [0, 0.07], [-0.05, 0.02]], 0.04).rotateY(Math.PI / 2), PAINT.bark, FLAT, { at: [s * 0.135, 0, 0] })
      a.add(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 12).rotateZ(Math.PI / 2), trim, FLAT, { at: [s * 0.17, 0, 0] })
    }
  })
  const tube = assemble('spyglass:tube', (a) => {
    const along = (profile: ReadonlyArray<readonly [number, number]>): THREE.BufferGeometry => thrown(profile, 18, 0.6).rotateX(Math.PI / 2)
    a.add(along([[0, -0.7], [0.075, -0.7], [0.085, -0.64], [0.052, -0.58], [0.052, -0.36]]), PAINT.navy)
    a.add(along([[0.05, -0.4], [0.078, -0.4], [0.078, 0.02], [0.05, 0.02]]), PAINT.cream)
    a.add(along([[0.07, -0.04], [0.108, -0.04], [0.11, 0.42], [0.145, 0.66], [0.145, 0.72], [0.12, 0.72], [0.11, 0.62]]), color)
    for (const [z, r] of [[-0.4, 0.084], [-0.03, 0.114], [0.42, 0.117], [0.69, 0.15]] as const) a.add(hoop(r, 0.018, 5, 18).rotateX(Math.PI / 2), trim, FLAT, { at: [0, 0, z] })
    a.add(new THREE.CircleGeometry(0.125, 20), PAINT.sky, FLAT, { at: [0, 0, 0.66] })
    for (const s of [-1, 1]) {
      a.add(new THREE.CylinderGeometry(0.066, 0.066, 0.03, 16).rotateZ(Math.PI / 2), PAINT.cream, FLAT, { at: [s * 0.108, 0.03, 0.27] })
      a.add(new THREE.CylinderGeometry(0.036, 0.036, 0.045, 12).rotateZ(Math.PI / 2), PAINT.night, FLAT, { at: [s * 0.108, 0.03, 0.285] })
    }
    for (const [k, tint] of [PAINT.turquoise, PAINT.gold, PAINT.crimson].entries()) a.add(feather(0.3 - k * 0.04, 0.09, 0).rotateY(Math.PI / 2), tint, CLOTH, { at: [0, 0.1, 0.12 - k * 0.07], turn: [-0.75 - k * 0.32, 0, 0] })
  })
  yoke.position.y = tube.position.y = height
  tube.rotation.order = 'YXZ'
  object.add(legs.object, yoke, tube)
  const aim = (yaw: number, pitch: number): void => {
    yoke.rotation.y = yaw
    tube.rotation.set(-pitch, yaw, 0)
  }
  aim(0, 0.1)
  return { object, solids: [{ x: 0, z: 0, radius: 0.42, top: 1.5 }], aim }
}

/** One bulb from its neck to its wide end: radius, distance from the neck. */
const BULB: ReadonlyArray<readonly [number, number]> = [[0.045, 0], [0.075, 0.05], [0.19, 0.15], [0.3, 0.29], [0.325, 0.42], [0.27, 0.55], [0.2, 0.62]]
const REACH = 0.62
/** Share of the bulb below each level, for 41 levels. */
const VOLUME = ((): number[] => {
  const sums = [0]
  for (let i = 1; i <= 40; i++) sums.push((sums[i - 1] as number) + radiusAt(BULB, ((i - 0.5) / 40) * REACH) ** 2)
  return sums.map((v) => v / (sums[40] as number))
})()

/** How far from the neck sand of a given share of the bulb reaches. */
function level(share: number): number {
  const i = Math.max(1, VOLUME.findIndex((v) => v >= share))
  const from = VOLUME[i - 1] as number
  return ((i - 1 + (share - from) / Math.max(1e-6, (VOLUME[i] as number) - from)) / 40) * REACH
}

export interface Hourglass extends Prop {
  /** Sand left in the upper bulb, 1 (just turned) to 0 (time is up). */
  setFraction(fraction: number): void
}

/** Floor-standing hourglass, hung between a sun and the night. */
export function hourglass({ fraction = 1, color = PAINT.turquoise, trim = PAINT.gold }: { fraction?: number; color?: string; trim?: string } = {}): Hourglass {
  const object = new THREE.Group()
  const neck = 0.86
  const gap = 0.03
  const stand = still('hourglass', { color, trim }, [], (a) => {
    for (const s of [-1, 1]) a.add(thrown((s > 0 ? BULB : [...BULB].reverse()).map(([r, y]) => [r, s * (y + gap)] as const), 24, 1.1), PAINT.sky, FLAT, { at: [0, neck, 0] })
    a.add(hoop(0.06, 0.035, 6, 14), trim, FLAT, { at: [0, neck, 0] })
    const low = neck - REACH - gap
    const high = neck + REACH + gap
    a.add(thrown([[0.44, low - 0.1], [0.5, low - 0.08], [0.5, low - 0.02], [0.44, low], [0, low]], 26, 0.5), PAINT.navy)
    a.add(thrown([[0.27, low - 0.01], [0.25, low + 0.05], [0, low + 0.05]], 20), color)
    a.add(thrown([[0, high - 0.05], [0.25, high - 0.05], [0.27, high + 0.01]], 20), color)
    a.add(sunburst(0.62, 0.45, 0.08, 12).rotateX(-Math.PI / 2), trim, FLAT, { at: [0, high + 0.04, 0] })
    a.add(thrown([[0.36, high + 0.07], [0.33, high + 0.13], [0, high + 0.15]], 22, 0.5), PAINT.coral)
    for (let i = 0; i < 3; i++) {
      const t = (i / 3) * Math.PI * 2 + Math.PI / 3
      const [x, z] = [Math.sin(t) * 0.41, Math.cos(t) * 0.41]
      a.add(rod([x, low - 0.02, z], [x, high + 0.02, z], 0.036, 0.036, 9), color)
      for (const y of [low + 0.16, neck, high - 0.16]) a.add(hoop(0.042, 0.022, 5, 10), trim, FLAT, { at: [x, y, z] })
      a.add(new THREE.SphereGeometry(0.085, 14, 9), trim, FLAT, { at: [Math.sin(t) * 0.4, low - 0.14, Math.cos(t) * 0.4], size: [1, 0.85, 1] })
    }
  })
  object.add(stand.object)
  const sides = 24
  const rows = 9
  const sand = [1, -1].map((s) => {
    const mesh = new THREE.Mesh(surface(() => [0, 0, 0], sides, rows), surfaceOf(FLAT))
    mesh.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array((mesh.geometry.getAttribute('position') as THREE.BufferAttribute).count * 3), 3))
    tint(mesh.geometry, PAINT.gold)
    mesh.position.y = neck
    mesh.receiveShadow = true
    object.add(mesh)
    return { mesh, s }
  })
  const setFraction = (value: number): void => {
    const left = Math.min(1, Math.max(0, value))
    for (const { mesh, s } of sand) {
      // Seven tenths of a bulb hold all the sand: above the neck in one, against the floor in the other.
      const from = s > 0 ? 0 : REACH
      const to = s > 0 ? level(left * 0.7) : level(1 - (1 - left) * 0.7)
      mesh.visible = Math.abs(to - from) > 0.004
      const position = mesh.geometry.getAttribute('position') as THREE.BufferAttribute
      for (let j = 0; j <= rows; j++) {
        const y = s > 0 ? to + ((from - to) * j) / rows : to + ((from - to) * j) / rows
        const r = radiusAt(BULB, y) + 0.007
        for (let i = 0; i <= sides; i++) {
          const t = (i / sides) * Math.PI * 2
          position.setXYZ(j * (sides + 1) + i, Math.sin(t) * r, s * (y + gap), Math.cos(t) * r)
        }
      }
      position.needsUpdate = true
      mesh.geometry.computeVertexNormals()
      mesh.geometry.computeBoundingSphere()
    }
  }
  setFraction(fraction)
  return { object, solids: [{ x: 0, z: 0, radius: 0.5, top: 1.64 }], setFraction }
}

function tint(geometry: THREE.BufferGeometry, color: string): void {
  const c = new THREE.Color().setStyle(color, THREE.LinearSRGBColorSpace)
  const attribute = geometry.getAttribute('color') as THREE.BufferAttribute
  for (let i = 0; i < attribute.count; i++) attribute.setXYZ(i, c.r, c.g, c.b)
}

export interface Scales extends Prop {
  /** Weight difference, -1..1: positive lets the pan at +x sink. The beam swings there on its own. */
  setBalance(balance: number): void
  /** The pans at -x and +x; what is added to them at y = 0 lies in the pan and hangs along. */
  pans: readonly [THREE.Group, THREE.Group]
  update(dt: number, time: number): void
}

/** Market scales as tall as a man. The beam is a bird with its wings out: it banks towards the heavier side. */
export function scales({ color = PAINT.azure, trim = PAINT.gold }: { color?: string; trim?: string } = {}): Scales {
  const object = new THREE.Group()
  const height = 1.86
  const reach = 0.92
  const hang = 0.72
  const post = still('scales', { color, trim }, [], (a) => {
    a.add(thrown([[0.36, -0.4], [0.36, 0.05], [0.3, 0.1], [0.16, 0.14], [0.1, 0.26], [0.075, 0.3]], 22, 0.5), PAINT.cream)
    a.add(rod([0, 0.2, 0], [0, height - 0.08, 0], 0.062, 0.045, 12), PAINT.crimson)
    for (const y of [0.34, 0.98, height - 0.2]) a.add(hoop(0.066, 0.03, 6, 16), trim, FLAT, { at: [0, y, 0] })
    a.add(new THREE.SphereGeometry(0.1, 14, 10), trim, FLAT, { at: [0, height - 0.1, 0] })
  })
  const beam = assemble('scales:beam', (a) => {
    a.add(pillow(0.26, 0.28, 0.46, 0.1), color, FLAT, { at: [0, 0.1, 0.02], turn: [0.3, 0, 0] })
    a.add(new THREE.SphereGeometry(0.115, 14, 10), color, FLAT, { at: [0, 0.27, 0.2] })
    a.add(new THREE.ConeGeometry(0.045, 0.17, 8).rotateX(Math.PI / 2), trim, FLAT, { at: [0, 0.25, 0.36] })
    for (const s of [-1, 1]) {
      a.add(new THREE.SphereGeometry(0.026, 8, 6), PAINT.night, FLAT, { at: [s * 0.09, 0.3, 0.26] })
      a.add(feather(0.44, 0.13, s * 0.2), PAINT.cream, CLOTH, { at: [s * 0.03, 0.04, -0.2], turn: [-2.2, 0, 0] })
      // Three rows of feathers, each a colour of its own.
      const wing = surface(
        (u, v) => {
          const x = s > 0 ? u : 1 - u
          const chord = 0.4 * (1 - 0.62 * x) + (v > 0.9 ? 0.07 * Math.abs(Math.sin(x * Math.PI * 6)) : 0)
          return [s * (0.08 + x * (reach - 0.06)), 0.16 + 0.12 * Math.sin(Math.PI * x) - 0.14 * x - v * chord, 0.03 - 0.05 * Math.sin(Math.PI * v) - 0.04 * x]
        },
        18,
        6,
      )
      a.add(wing, (_, f) => [color, color, PAINT.cream, PAINT.cream, trim, trim][cellOf(f, 18)[1]] as string, CLOTH)
      a.add(rod([s * 0.06, 0.13, 0.03], [s * reach, 0.0, 0.0], 0.034, 0.022), PAINT.bark)
      a.add(hoop(0.036, 0.014, 6, 12), trim, FLAT, { at: [s * reach, -0.02, 0], turn: [Math.PI / 2, 0, 0] })
    }
  })
  beam.position.y = height
  const pan = (tone: string): THREE.Group =>
    assemble('scales:pan', (a) => {
      a.add(thrown([[0, -0.06], [0.12, -0.055], [0.27, -0.005], [0.33, 0.06], [0.31, 0.06], [0.25, 0.012], [0, 0]], 24, 0.6), tone)
      for (let i = 0; i < 3; i++) {
        const t = (i / 3) * Math.PI * 2
        a.add(cord([Math.sin(t) * 0.315, 0.05, Math.cos(t) * 0.315], [0, hang, 0], 0, 0.011, 2), PAINT.night)
      }
    })
  const pans = [pan(PAINT.coral), pan(PAINT.turquoise)] as const
  object.add(post.object, beam, ...pans)
  let angle = 0
  let speed = 0
  let target = 0
  const pose = (): void => {
    beam.rotation.z = -angle
    pans.forEach((p, i) => {
      const s = i ? 1 : -1
      p.position.set(s * reach * Math.cos(angle), height - 0.04 - s * reach * Math.sin(angle) - hang, 0)
      p.rotation.z = -speed * 0.09
    })
  }
  pose()
  return {
    object,
    solids: [{ x: 0, z: 0, radius: 0.34, top: height }, ...[-1, 1].map((s) => ({ x: s * reach, z: 0, radius: 0.3, bottom: 0.8, top: height }))],
    pans,
    setBalance(balance) {
      target = Math.min(1, Math.max(-1, balance)) * 0.3
    },
    update(dt) {
      speed += ((target - angle) * 26 - speed * 3.2) * dt
      angle += speed * dt
      pose()
    },
  }
}

export interface TokenPileOptions {
  color?: string
  trim?: string
  count?: number
}

/** Counters in neat stacks of five, every top one marked with a sun. */
export function tokenPile({ color = PAINT.coral, trim = PAINT.cream, count = 12 }: TokenPileOptions = {}): Prop {
  const r = 0.13
  const h = 0.055
  const places = nest(Math.ceil(count / 5), r * 2.12)
  const reach = Math.max(0, ...places.map(([x, z]) => Math.hypot(x, z))) + r
  return still('tokenPile', { color, trim, count }, count > 0 ? [{ x: 0, z: 0, radius: reach, top: Math.min(5, count) * h }] : [], (all) => {
    const a = all.fine()
    places.forEach(([x, z], s) => {
      const high = Math.min(5, count - s * 5)
      for (let i = 0; i < high; i++) a.add(new THREE.CylinderGeometry(r, r, h, 18), i % 2 ? trim : color, FLAT, { at: [x + Math.sin(s * 5 + i * 2.4) * 0.008, h * (i + 0.5), z + Math.cos(s * 3 + i * 2.4) * 0.008], turn: [0, i, 0] })
      a.add(sunburst(r * 0.72, r * 0.42, 0.012).rotateX(-Math.PI / 2), high % 2 ? trim : color, FLAT, { at: [x, h * high + 0.004, z], turn: [0, s, 0] })
    })
  })
}

/** Places for `count` round things side by side: one, then ring after ring around it, with the middle of them all at 0, 0. */
function nest(count: number, gap: number): Array<readonly [number, number]> {
  const places: Array<readonly [number, number]> = count > 0 ? [[0, 0]] : []
  for (let ring = 1; places.length < count; ring++) {
    for (let i = 0; i < ring * 6 && places.length < count; i++) {
      const corner = (k: number): readonly [number, number] => [Math.cos((k * Math.PI) / 3) * ring * gap, Math.sin((k * Math.PI) / 3) * ring * gap]
      const [from, to] = [corner(Math.floor(i / ring)), corner(Math.floor(i / ring) + 1)]
      const t = (i % ring) / ring
      places.push([from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t])
    }
  }
  const middle = (axis: 0 | 1): number => (Math.min(...places.map((p) => p[axis])) + Math.max(...places.map((p) => p[axis]))) / 2
  const [x, z] = [middle(0), middle(1)]
  return places.map((p) => [p[0] - x, p[1] - z] as const)
}
