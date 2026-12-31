import * as THREE from 'three'
import { FLAT, type Vec } from '@/engine/kit/furnishing/craft'
import { rod, stone, tube } from '@/engine/kit/furnishing/forms'
import { PAINT } from '@/engine/kit/paint'
import { Cloth, cutOut, fields, type Cut, type Drape } from './cloth'
import { limb, seam, trunk } from './shapes'
import { asThing, piece, thing, type Thing } from './thing'

const row = (from: number, to: number, count: number): number[] => Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count)

/** An iron bed without anything on it: one arch higher than the other, brass balls, and springs that still sing. */
export function bedFrame({ color = PAINT.navy, trim = PAINT.gold }: { color?: string; trim?: string } = {}): Thing {
  const [half, deep] = [0.92, 0.4]
  return thing('bedFrame', { color, trim }, { carry: 'shoulder', radius: 0.9, height: 0.84, stuff: 'metal', weight: 0.45, grips: [[0.3, 0.36, deep], [-0.3, 0.36, deep]], hook: [0, 0.38, deep], turn: [-Math.PI / 2, Math.PI / 2, 0], solids: [{ x: 0, z: 0, half: [half, deep], top: 0.42, walkable: true }] }, (a) => {
    for (const [x, high] of [[-half, 0.76], [half, 0.54]] as const) {
      for (const z of [-deep, deep]) {
        a.add(rod([x, 0, z], [x, high, z], 0.028, 0.026, 8), color)
        a.add(new THREE.SphereGeometry(0.058, 10, 8), trim, FLAT, { at: [x, high + 0.03, z] })
      }
      // The arch and its bars lean outwards, so that they show from the side as well.
      const out = Math.sign(x) * 0.1
      a.add(limb([[x, high - 0.06, -deep], [x + out * 0.6, high + 0.02, -deep * 0.5], [x + out, high + 0.05, 0], [x + out * 0.6, high + 0.02, deep * 0.5], [x, high - 0.06, deep]], 0.022, 0.022, 7, 14), color)
      for (const z of [-0.2, 0, 0.2]) a.add(limb([[x, 0.33, z], [x + out * 0.8, (high + 0.33) / 2, z], [x + out * (1 - Math.abs(z)), high + 0.03, z]], 0.016, 0.016, 6, 6), color)
      a.add(rod([x, 0.32, -deep], [x, 0.32, deep], 0.022, 0.022, 7), color)
    }
    for (const z of [-deep, deep]) for (const y of [0.22, 0.4]) a.add(rod([-half, y, z], [half, y, z], 0.02, 0.02, 7), color)
    // Springs between the rails; one has had enough and stands up.
    for (let i = 0; i < 5; i++) {
      const x = -0.68 + i * 0.34
      for (const z of [-deep, deep]) {
        const free = i === 3 && z > 0
        const top = free ? 0.66 : 0.39
        const turns = free ? 5 : 3
        const coil = Array.from({ length: turns * 8 + 1 }, (_, k): Vec => {
          const t = k / (turns * 8)
          return [x + Math.sin(t * turns * Math.PI * 2) * 0.05 + (free ? t * t * 0.1 : 0), 0.23 + t * (top - 0.23), z + Math.cos(t * turns * Math.PI * 2) * 0.05]
        })
        a.add(tube(coil, 0.011, 4), trim)
      }
    }
    for (const x of row(-0.75, 0.75, 6)) a.add(rod([x, 0.4, -deep], [x, 0.4, deep], 0.012, 0.012, 5), PAINT.iron)
  })
}

/** A mattress whose one end has never given up being rolled up. It keeps a pebble there and throws it at people. */
export function mattress({ color = PAINT.azure, ground = PAINT.cream, curl = 1 }: { color?: string; ground?: string; curl?: number } = {}): Thing & {
  /** 1 as it wants to lie, 0 flat, as it lies on a frame. */
  curl(k: number): void
} {
  const [half, wide, thick] = [0.9, 0.72, 0.17]
  const cuts: Cut[] = [{ flat: fields(row(-half, half, 18), row(wide / 2, -wide / 2, 4)), color: (_, face) => (seam(face, 18) % 3 === 1 ? color : ground) }]
  for (const x of [-0.65, -0.25, 0.15]) for (const y of [-0.16, 0.16]) cuts.push({ flat: new THREE.CircleGeometry(0.028, 7).translate(x, y, 0), color: PAINT.crimson, on: true })
  const cloth = new Cloth(cuts, { thick, hem: 0.055 })
  const root = new THREE.Group()
  root.add(cloth.mesh)
  let rolled = -1
  let toss = 0
  // The last third runs up a circle.
  const start = 0.32
  const lie: Drape = (x, y, _, out) => {
    const over = Math.max(0, x - start)
    const r = 0.17 / Math.max(0.05, rolled * (1 + 0.12 * toss))
    const a = over / r
    const dent = 0.012 * Math.sin(x * 9) * Math.cos(y * 8)
    out.set(Math.min(x, start) + Math.sin(a) * r, thick / 2 + 0.005 + (1 - Math.cos(a)) * r + dent, -y)
  }
  const pebble = piece('mattress.pebble', {}, (a) => a.add(stone(3, 0.09, 0.075, 0.08), PAINT.mauve, FLAT))
  root.add(pebble)
  const settle = (k: number): void => {
    if (Math.abs(k - rolled) < 0.001 && toss === 0) return
    rolled = k
    cloth.drape(lie)
  }
  settle(curl)
  pebble.position.set(0.36, 0.2, 0.05)
  pebble.visible = curl > 0.5
  return asThing('mattress', root, { carry: 'shoulder', radius: 0.8, height: 0.46, stuff: 'cloth', weight: 0.35, grips: [[0.28, 0.1, 0.36], [-0.34, 0.1, 0.36]], hook: [-0.86, 0.1, 0], turn: [Math.PI / 2, Math.PI / 2, 0], solids: [{ x: 0, z: 0, half: [0.7, 0.34], top: 0.2, walkable: true }] }, {
    curl(k: number) {
      settle(k)
      pebble.visible = k > 0.5
    },
    update(_dt: number, time: number) {
      if (rolled < 0.5) return
      // It tenses, throws the pebble up and catches it, every four seconds.
      const t = time % 4
      const flight = THREE.MathUtils.clamp((t - 2.6) / 0.95, 0, 1)
      const kick = t > 2.2 && t < 3 ? Math.sin(((t - 2.2) / 0.8) * Math.PI) : 0
      if (kick !== toss) {
        toss = kick
        cloth.drape(lie)
      }
      pebble.position.set(0.36 - 0.05 * Math.sin(flight * Math.PI), 0.2 + 0.62 * 4 * flight * (1 - flight), 0.05)
      pebble.rotation.set(flight * 9, 0, flight * 4)
    },
  })
}

const CARPET = { wide: 1.5, long: 2.4 }

/** How a carpet lies when it is not rolled up. */
export interface Carpet extends Thing {
  /** 0 rolled up, 1 flat. It rolls away from its origin towards +z, 2.4 m. */
  unroll(k: number): void
  /** Flat with its middle at the origin, its length along z. What is farther than `over` from the middle hangs down at the sides: over a bed, a beam, a back. */
  lay(over?: number): void
  /** Full of warm air, `k` 0 slack to 1 tight: a dome with its corners at the origin's height. */
  billow(k: number, time?: number): void
  /** Where a corner is now (0 to 3, round the edge), in its own axes: that is where its tassels are, and whatever is tied to them. */
  corner(i: number, out: THREE.Vector3): THREE.Vector3
}

/** A carpet. `upright` stands the roll on its end. */
export function carpet({ color = PAINT.crimson, field = PAINT.navy, trim = PAINT.gold, upright = false }: { color?: string; field?: string; trim?: string; upright?: boolean } = {}): Carpet {
  const { wide, long } = CARPET
  const rows = 26
  const paint = (_: THREE.Vector3, face: number): string => {
    const [c, r] = [seam(face, 6), Math.floor(face / 12)]
    if (c === 0 || c === 5 || r === 0 || r === rows - 1) return color
    if (r === 1 || r === rows - 2) return trim
    // Steps of colour that run through the field like dunes.
    const step = (r + (c === 1 || c === 4 ? 2 : 0)) % 8
    return step === 2 || step === 3 ? color : step === 5 ? trim : field
  }
  const fringe = (y: number, away: number): Cut => {
    const out: Array<[number, number]> = [[wide / 2, y], [-wide / 2, y]]
    for (let i = 0; i <= 20; i++) out.push([-wide / 2 + (i / 20) * wide, y + away * (i % 2 ? 0.1 : 0.03)])
    return { flat: cutOut(out, 1.6), color: trim }
  }
  const cloth = new Cloth([{ flat: fields([-0.75, -0.62, -0.31, 0, 0.31, 0.62, 0.75], row(0, -long, rows)), color: paint }, fringe(0, 1), fringe(-long, -1)], { thick: 0.034, hem: 0.03 })
  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)
  body.add(cloth.mesh)
  const [core, layer] = [0.05, 0.046]
  const outer = (left: number): number => Math.sqrt(core * core + (left * layer) / Math.PI)
  let flat = 0
  let over = 9
  let air = 0
  let beat = 0
  const rolls: Drape = (x, y, _, out) => {
    const d = -y
    const u = flat * long
    const lift = 0.02 + 0.012 * Math.sin(d * 7 + x * 3) * flat
    if (d <= u) {
      out.set(x, lift, d)
      return
    }
    const left = long - u
    const r0 = outer(left)
    const r = outer(Math.max(0, long - d))
    // The way along a spiral that loses one layer with every turn.
    const a = ((r0 - r) * 2 * Math.PI) / layer
    // The core has slipped a little to one side.
    out.set(x + 0.05 * Math.min(1, a / 14), 0.02 + r0 - Math.cos(a) * r, u + Math.sin(a) * r)
  }
  const lies: Drape = (x, y, _, out) => {
    const beyond = Math.max(0, Math.abs(x) - over)
    const bend = Math.min(1, beyond / 0.12)
    out.set(Math.sign(x) * (Math.min(Math.abs(x), over) + 0.06 * bend), 0.02 - Math.max(0, beyond - 0.05), -y - long / 2)
  }
  const swells: Drape = (x, y, _, out) => {
    const [u, v] = [(x / wide) * 2, (-y / long) * 2 - 1]
    const dome = Math.max(0, 1 - Math.abs(u) ** 2.4) ** 0.6 * Math.max(0, 1 - Math.abs(v) ** 2.4) ** 0.6
    const edge = Math.max(0, 1 - Math.min(1, dome * 3))
    const breath = 1 + 0.05 * Math.sin(beat * 1.7 + u * 2)
    out.set((u * wide * (0.42 + 0.16 * dome * air)) * breath, dome * 0.95 * air * breath + edge * 0.05 * Math.sin(beat * 4 + u * 5 + v * 4), v * long * (0.36 + 0.14 * dome * air) * breath)
  }
  let pose: Drape = rolls
  const ties = piece('carpet.ties', { trim }, (a) => {
    const r = outer(long) + 0.03
    for (const x of [-0.42, 0.42]) {
      a.add(new THREE.TorusGeometry(r, 0.02, 7, 20).rotateY(Math.PI / 2), trim, FLAT, { at: [x, r - 0.005, 0] })
      a.add(trunk([[x, r + 0.1, r * 0.9], [x + 0.03, r - 0.05, r + 0.08], [x + 0.02, r - 0.18, r + 0.1]], [0.014, 0.03, 0.05], 8, 6), trim, FLAT)
    }
  })
  body.add(ties)
  const tassels = [0, 1, 2, 3].map(() => {
    const t = piece('carpet.tassel', { trim }, (a) => {
      a.add(new THREE.SphereGeometry(0.035, 8, 6), trim, FLAT)
      a.add(trunk([[0, -0.02, 0], [0, -0.07, 0], [0, -0.15, 0]], [0.02, 0.034, 0.042], 8, 4), trim, FLAT)
    })
    body.add(t)
    return t
  })
  const CORNERS = [[1, 0], [-1, 0], [-1, 1], [1, 1]] as const
  const corner = (i: number, out: THREE.Vector3): THREE.Vector3 => {
    const [side, end] = CORNERS[((i % 4) + 4) % 4] as readonly [number, number]
    pose((side * wide) / 2, -end * long, 1, out)
    return out
  }
  const settle = (): void => {
    cloth.drape(pose)
    ties.visible = pose === rolls && flat < 0.01
    tassels.forEach((t, i) => {
      corner(i, t.position)
      t.visible = pose === swells
    })
  }
  if (upright) {
    body.rotation.z = Math.PI / 2
    body.position.set(outer(long), wide / 2, 0)
  }
  settle()
  const r = outer(long)
  return asThing<Omit<Carpet, keyof Thing>>('carpet', root, upright
    ? { carry: 'front', radius: r, height: wide, stuff: 'cloth', weight: 0.35, grips: [[r, 0.62, 0.04], [-r, 0.62, 0.04]], hook: [0, wide, 0], solids: [{ x: 0, z: 0, radius: r, top: wide }] }
    : { carry: 'shoulder', radius: wide / 2, height: r * 2, stuff: 'cloth', weight: 0.35, grips: [[0.24, r, r], [-0.24, r, r]], hook: [0.42, r * 2 + 0.03, 0], turn: [0, Math.PI / 2, 0], solids: [{ x: 0, z: 0, half: [wide / 2, r], top: r * 2, walkable: true }] }, {
    unroll(k: number) {
      flat = THREE.MathUtils.clamp(k, 0, 1)
      pose = rolls
      settle()
    },
    lay(beyond = 9) {
      over = beyond
      pose = lies
      settle()
    },
    billow(k: number, time = 0) {
      air = k
      beat = time
      pose = swells
      settle()
    },
    corner,
  })
}
