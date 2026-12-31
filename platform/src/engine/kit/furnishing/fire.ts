import * as THREE from 'three'
import { createRng } from '@/core/rng'
import { PAINT } from '@/engine/kit/paint'
import type { LocalSolid, Prop } from '@/engine/kit/prop'
import { ink } from '@/engine/render/InkMaterial'
import { assemble, CLOTH, FLAT, LIGHT, still, type Assembly } from './craft'
import { Flame } from './flame'
import { arc, blade, board, curve, hoop, rod, stone, surface, thrown, tube } from './forms'
import { pad } from './furniture'

/** A lamp that can be switched. */
export interface Lamp extends Prop {
  setOn(on: boolean): void
}

/** A fire that can be lit and put out. */
export interface Fire extends Prop {
  setLit(lit: boolean): void
  update(dt: number, time: number): void
}

const GLASS: ReadonlyArray<readonly [number, number]> = [[0.085, 0.09], [0.14, 0.13], [0.165, 0.22], [0.155, 0.31], [0.1, 0.38], [0.085, 0.39]]

/** The glass changes between drawn light and pale daylight; the frame around it stays. */
function lampGlass(on: boolean): { mesh: THREE.Mesh; setOn(on: boolean): void } {
  const lit = ink({ color: PAINT.lemon, glow: 1, local: true })
  const unlit = ink({ color: PAINT.sky, local: true })
  const mesh = new THREE.Mesh(thrown(GLASS, 18, 1), on ? lit : unlit)
  mesh.castShadow = true
  mesh.receiveShadow = true
  return {
    mesh,
    setOn: (value) => {
      mesh.material = value ? lit : unlit
    },
  }
}

function lampFrame(a: Assembly, color: string, trim: string): void {
  a.add(thrown([[0, 0], [0.17, 0], [0.18, 0.03], [0.12, 0.06], [0.1, 0.1], [0, 0.1]], 18), color)
  a.add(thrown([[0, 0.37], [0.12, 0.37], [0.18, 0.4], [0.16, 0.44], [0.09, 0.48], [0.07, 0.53], [0.03, 0.57], [0, 0.57]], 18), color)
  for (let i = 0; i < 4; i++) {
    const t = (i / 4) * Math.PI * 2 + Math.PI / 4
    a.add(tube(GLASS.map(([r, y]) => [Math.sin(t) * (r + 0.014), y, Math.cos(t) * (r + 0.014)] as const), 0.016, 6), trim)
  }
}

/** Hand lantern, 0.7 m with its ring. */
export function lantern({ on = false, color = PAINT.coral, trim = PAINT.navy }: { on?: boolean; color?: string; trim?: string } = {}): Lamp {
  const object = new THREE.Group()
  const glass = lampGlass(on)
  const frame = still('lantern', { color, trim }, [], (a) => {
    lampFrame(a, color, trim)
    a.add(hoop(0.075, 0.018, 6, 16), trim, FLAT, { at: [0, 0.635, 0], turn: [Math.PI / 2, 0, 0.12] })
  })
  object.add(frame.object, glass.mesh)
  return { object, solids: [], setOn: glass.setOn }
}

/** Street lamp grown like a fern: the stalk uncurls and lets a lantern hang. */
export function lanternPost({ on = false, color = PAINT.jade, trim = PAINT.gold }: { on?: boolean; color?: string; trim?: string } = {}): Lamp {
  const object = new THREE.Group()
  const glass = lampGlass(on)
  const post = still('lanternPost', { color, trim }, [], (a) => {
    const spiral = Array.from({ length: 21 }, (_, i) => {
      const t = i / 20
      const turn = Math.PI - t * Math.PI * 2.35
      const r = 0.6 - 0.46 * Math.pow(t, 0.8)
      return [0, 2.72 + Math.sin(turn) * r, 0.52 + Math.cos(turn) * r] as const
    })
    a.add(tube([[0, -0.9, 0], [0, 0.3, 0.01], [0, 1.1, 0.03], [0, 1.9, 0], ...spiral.map(([x, y, z]) => [x, y, z - 0.02] as const)], (t) => 0.085 - 0.045 * t, 10), color)
    a.add(thrown([[0.3, -0.7], [0.27, 0.02], [0.2, 0.16], [0.13, 0.2], [0.1, 0.3], [0.08, 0.3]], 18, 0.5), PAINT.cream)
    for (const y of [0.42, 1.42, 2.1]) a.add(hoop(0.075, 0.03, 6, 16), trim, FLAT, { at: [0, y, y > 1.5 ? -0.02 : 0.02] })
    for (const [y, t, l] of [[1.44, 1.2, 0.5], [2.12, -1.4, 0.42]] as const) a.add(blade(l, 0.2, 0.9, 0.3), color, CLOTH, { at: [0, y, 0], turn: [0.5, t, 0] })
    a.add(rod([0, 2.44, 0.5], [0, 2.02, 0.5], 0.02), PAINT.navy)
    a.add(surface((u, v) => [0.03 + u * 0.1 + v * 0.09, 1.4 - v * 0.42 - u * 0.05, 0.09 + 0.03 * Math.sin(v * 5)], 2, 5), PAINT.crimson, CLOTH)
    lampFrame(a.within({ at: [0, 1.47, 0.5] }), PAINT.coral, PAINT.navy)
  })
  glass.mesh.position.set(0, 1.47, 0.5)
  object.add(post.object, glass.mesh)
  return { object, solids: [{ x: 0, z: 0, radius: 0.24, top: 2.9 }], setOn: glass.setOn }
}

/** A hearth lies in its own shade: it is hatched sparingly, or a cold one would turn into a black hole. */
function fire(name: string, solids: LocalSolid[], lit: boolean, at: number, flame: Flame, cold: (a: Assembly) => void, hot: (a: Assembly) => void): Fire {
  const object = new THREE.Group()
  const glow = assemble(`${name}:embers`, hot)
  glow.traverse((o) => (o.castShadow = false))
  flame.mesh.position.y = at
  object.add(still(name, {}, [], (a) => cold(a.shaded())).object, glow, flame.mesh)
  const setLit = (value: boolean): void => {
    flame.mesh.visible = value
    glow.visible = value
  }
  setLit(lit)
  return {
    object,
    solids,
    setLit,
    update: (_dt, time) => {
      if (flame.mesh.visible) flame.update(time)
    },
  }
}

function embers(a: Assembly, radius: number, y: number): void {
  for (let i = 0; i < 7; i++) {
    const t = i * 0.9 + 0.4
    a.add(new THREE.IcosahedronGeometry(0.07, 0), i % 2 ? PAINT.gold : PAINT.coral, LIGHT, { at: [Math.sin(t) * radius, y, Math.cos(t) * radius], turn: [t, t * 2, 0], size: [1.1, 0.65, 0.9] })
  }
}

/** Camp fire in a ring of stones; it also fits under the cooking pot. */
export function campfire({ lit = true, seed = 1 }: { lit?: boolean; seed?: number } = {}): Fire {
  return fire(
    'campfire',
    [{ x: 0, z: 0, radius: 0.66, top: 0.5 }],
    lit,
    0.08,
    new Flame(0.34, 1.05, seed),
    (a) => {
      const rng = createRng(4)
      const tints = [PAINT.clay, PAINT.mauve, PAINT.bone, PAINT.clay, PAINT.rose]
      for (let i = 0; i < 9; i++) {
        const t = (i / 9) * Math.PI * 2
        a.add(stone(40 + i, rng.range(0.27, 0.36), rng.range(0.24, 0.32), rng.range(0.22, 0.28)), tints[i % 5] as string, FLAT, { at: [Math.sin(t) * 0.56, 0.05, Math.cos(t) * 0.56], turn: [0, t, 0] })
      }
      a.add(thrown([[0.5, 0], [0.4, 0.05], [0, 0.08]], 18), PAINT.bone)
      for (let i = 0; i < 5; i++) {
        const t = (i / 5) * Math.PI * 2 + 0.35
        const s = Math.sin(t)
        const c = Math.cos(t)
        a.add(rod([s * 0.46, 0.07, c * 0.46], [s * 0.1, 0.31, c * 0.1], 0.066, 0.06, 9), PAINT.bark)
        a.add(rod([s * 0.1, 0.305, c * 0.1], [s * 0.03, 0.355, c * 0.03], 0.066, 0.045, 9), PAINT.slate)
      }
    },
    (a) => {
      embers(a, 0.27, 0.09)
    },
  )
}

/** Bronze flower on three legs that holds a fire. */
export function brazier({ lit = true, seed = 1 }: { lit?: boolean; seed?: number } = {}): Fire {
  return fire(
    'brazier',
    [{ x: 0, z: 0, radius: 0.42, top: 1.05 }],
    lit,
    0.82,
    new Flame(0.29, 0.95, seed + 11),
    (a) => {
      for (let i = 0; i < 3; i++) {
        const leg = a.within({ turn: [0, (i * Math.PI * 2) / 3, 0] })
        leg.add(tube(curve([[0, 0.72, 0.1], [0, 0.52, 0.045], [0, 0.3, 0.11], [0, 0.11, 0.29], [0, 0.03, 0.4]]), (t) => 0.045 - 0.012 * t, 8), PAINT.jade)
        pad(leg, 0, 0.4, PAINT.gold, 0.08)
      }
      a.add(hoop(0.085, 0.032, 6, 16), PAINT.gold, FLAT, { at: [0, 0.5, 0] })
      a.add(thrown([[0, 0.6], [0.12, 0.62], [0.27, 0.74], [0.34, 0.88], [0.31, 0.88], [0, 0.8]], 22, 0.6), PAINT.jade)
      for (let i = 0; i < 8; i++) {
        const petal = a.within({ turn: [0, (i * Math.PI) / 4 + 0.2, 0] })
        petal.add(blade(0.44, 0.3, 0.12, -0.2), i % 2 ? PAINT.gold : PAINT.coral, CLOTH, { at: [0, 0.64, 0.19], turn: [0.74, 0, 0] })
      }
      a.add(thrown([[0.31, 0.84], [0.18, 0.88], [0, 0.89]], 16), PAINT.bone)
      for (const [x, z] of [[0, 0.02], [0.15, 0.08], [-0.13, 0.12], [0.05, -0.17], [-0.16, -0.08]] as const) a.add(stone(Math.round(x * 90 + z * 40) + 60, 0.15, 0.1, 0.13), PAINT.slate, FLAT, { at: [x, 0.9, z] })
    },
    (a) => {
      embers(a, 0.2, 0.89)
    },
  )
}

/** Soup kettle on a tripod, wide enough to stand over the camp fire. */
export function cookingPot({ color = PAINT.navy, trim = PAINT.coral }: { color?: string; trim?: string } = {}): Prop {
  return still('cookingPot', { color, trim }, [{ x: 0, z: 0, radius: 0.72, top: 1.2 }], (a) => {
    for (let i = 0; i < 3; i++) {
      const t = (i / 3) * Math.PI * 2 + 0.35
      const s = Math.sin(t)
      const c = Math.cos(t)
      a.add(rod([s * 0.84, -0.2, c * 0.84], [-s * 0.09, 1.9, -c * 0.09], 0.036, 0.03), PAINT.wood)
    }
    a.add(hoop(0.07, 0.034, 6, 14), PAINT.crimson, FLAT, { at: [0, 1.69, 0], turn: [0.1, 0, 0.1] })
    a.add(hoop(0.06, 0.03, 6, 14), PAINT.crimson, FLAT, { at: [0, 1.75, 0], turn: [-0.2, 0, 0.1] })
    a.add(rod([0, 1.72, 0], [0, 1.36, 0], 0.014, 0.014, 6), PAINT.iron)
    a.add(tube(arc(0, 1.02, 0.33, 0, Math.PI, 12).map(([x, y]) => [x, y + (y - 1.02) * 0.05, 0] as const), 0.02, 6), PAINT.iron)
    a.add(thrown([[0, 0.6], [0.16, 0.61], [0.31, 0.72], [0.36, 0.86], [0.32, 0.99], [0.35, 1.04], [0.31, 1.05], [0.29, 0.98], [0, 0.97]], 24, 0.7), color)
    a.add(thrown([[0.35, 0.79], [0.372, 0.82], [0.372, 0.9], [0.35, 0.93]], 24, 1), trim, CLOTH)
    a.add(thrown([[0.29, 0.985], [0.14, 1.0], [0, 1.005]], 18), PAINT.ochre)
    for (const [x, z, c] of [[0.1, 0.12, PAINT.coral], [-0.13, 0.05, PAINT.moss], [0.02, -0.15, PAINT.lemon]] as const) a.add(new THREE.SphereGeometry(0.055, 8, 6), c, FLAT, { at: [x, 1.0, z] })
    a.add(rod([-0.05, 0.98, 0.1], [-0.36, 1.46, 0.24], 0.022), PAINT.wood)
    a.add(board(0.07, 0.07, 0.05), PAINT.gold, FLAT, { at: [-0.375, 1.48, 0.246], turn: [0, 0, 0.6] })
  })
}
