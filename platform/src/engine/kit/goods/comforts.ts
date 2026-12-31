import * as THREE from 'three'
import { CLOTH, FLAT, type Assembly, type Vec } from '@/engine/kit/furnishing/craft'
import { blade, curve, hoop, pillow as stuffed, plate, rod, tube } from '@/engine/kit/furnishing/forms'
import { PAINT } from '@/engine/kit/paint'
import { bent, collar, cushion, cut, disc, glazed, hole, inside, limb, ringed, seam, sheeting, trunk, vessel, type Profile, type Stripe } from './shapes'
import { thing, type Card, type Thing } from './thing'

/** What people cannot sleep without, and, `spoiled`, what the night has left of it. The parasol is in `canopy`. */

interface Spoil {
  spoiled?: boolean
}

/** A pillow with ears at its corners. Spoiled it is as flat as a pancake. */
export function pillow({ spoiled = false, color = PAINT.azure }: Spoil & { color?: string } = {}): Thing {
  const card: Card = spoiled
    ? { carry: 'front', radius: 0.3, height: 0.2, stuff: 'cloth', weight: 0.05, grips: [[0.36, 0.17, 0], [-0.36, 0.17, 0]], hook: [0.42, 0.2, 0] }
    : { carry: 'front', radius: 0.3, height: 0.66, stuff: 'cloth', weight: 0.1, grips: [[0.36, 0.3, 0.06], [-0.36, 0.3, 0.06]], hook: [0.38, 0.62, 0] }
  const strips = 11
  const ticking = (_: THREE.Vector3, face: number): string => (seam(face, strips) % 2 ? color : PAINT.cream)
  return thing('pillow', { spoiled, color }, card, (a) => {
    if (spoiled) {
      // Two hands could hold it up; its middle would still reach the ground.
      a.add(sheeting(0.84, 0.5, strips, 4, 0.03, (p) => p.set(p.x, 0.2 - 0.17 * Math.cos((p.x / 0.42) * Math.PI * 0.5), -p.y - 0.25)), ticking, CLOTH)
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) a.add(limb([[sx * 0.4, 0.19, sz * 0.23], [sx * 0.46, 0.15, sz * 0.25], [sx * 0.47, 0.03, sz * 0.25]], 0.028, 0.034, 6, 5), PAINT.gold)
      for (const [x, z, t] of [[0.1, 0.34, 0.5], [-0.24, 0.36, -0.9]] as const) a.add(blade(0.13, 0.05, 0.3, 0.2, 4), PAINT.bone, CLOTH, { at: [x, 0.01, z], turn: [0.9, 0, t] })
      return
    }
    a.add(
      cushion(0.86, 0.62, 0.4, strips, 10, (p) => {
        // Somebody has set it up with the edge of a hand.
        const up = (p.y - 0.31) / 0.31
        p.y -= 0.12 * Math.max(0, up) * Math.exp(-((p.x / 0.17) ** 2))
        p.x *= 1 - 0.07 * (1 - up * up)
      }),
      ticking,
      CLOTH,
    )
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      const at: Vec = [sx * 0.38, 0.31 + sy * 0.265, 0]
      a.add(limb([at, [sx * 0.44, at[1] + sy * 0.035, 0], [sx * 0.5, at[1] + (sy > 0 ? 0.075 : -0.015), 0.01]], 0.03, 0.052, 7, 5), PAINT.gold)
      a.add(new THREE.SphereGeometry(0.036, 8, 6), PAINT.crimson, FLAT, { at: [sx * 0.41, at[1] + sy * 0.018, 0] })
    }
  })
}

/** A blanket held up by its two upper corners, or hung there. Spoiled there are more holes than blanket. */
export function blanket({ spoiled = false, color = PAINT.crimson, trim = PAINT.gold }: Spoil & { color?: string; trim?: string } = {}): Thing {
  return thing('blanket', { spoiled, color, trim }, { carry: 'front', radius: 0.3, height: 0.9, stuff: 'cloth', weight: 0.1, grips: [[0.4, 0.87, 0.01], [-0.4, 0.87, 0.01]], hook: [0.41, 0.88, 0] }, (a) => {
    const fold = (p: THREE.Vector3): void => {
      // The upper edge sags between the hands, and everything below falls in three folds.
      const u = p.x / 0.43
      const down = -p.y
      p.y = 0.88 + p.y - (1 - u * u) * 0.13 * Math.max(0, 1 - down * 1.1)
      p.z += Math.sin(u * 5.2) * (0.02 + 0.05 * down)
    }
    const strips: ReadonlyArray<readonly [from: number, to: number, color: string]> = [[0, 0.09, color], [0.09, 0.17, trim], [0.17, 0.57, color], [0.57, 0.66, PAINT.cream], [0.66, 0.75, color]]
    for (const [from, to, tint] of strips) {
      const wide = to - from > 0.3
      const holes = spoiled && wide ? [hole(-0.25, -0.12, 0.13, 0.085), hole(0.06, -0.1, 0.11, 0.075), hole(0.31, -0.15, 0.075, 0.1), hole(-0.08, -0.29, 0.13, 0.085), hole(0.2, -0.31, 0.09, 0.07), hole(-0.33, -0.31, 0.07, 0.065)] : []
      // Moths have been at the edges too.
      const bite = spoiled && wide ? [[-0.43, -0.17], [-0.38, -0.21], [-0.43, -0.26]] as Array<[number, number]> : []
      const outline: Array<[number, number]> = [[0.43, 0.004], [-0.43, 0.004], ...bite, [-0.43, from - to - 0.004], [0.43, from - to - 0.004]]
      a.add(bent(plate(outline, spoiled ? 0.03 : 0.06, holes).translate(0, -from, 0), 0.13, fold), tint, CLOTH)
    }
    for (let i = 0; i < 8; i++) {
      if (spoiled && (i === 2 || i === 5)) continue
      const x = -0.38 + i * 0.1085
      const top = new THREE.Vector3(x, -0.74, 0)
      fold(top)
      a.add(trunk([[x, top.y, top.z], [x, top.y - 0.06, top.z], [x, top.y - 0.13, top.z]], [0.016, 0.03, 0.036], 7, 4), trim)
    }
    if (spoiled) a.add(limb([[-0.02, 0.36, 0.03], [-0.05, 0.27, 0.05], [0.0, 0.22, 0.05], [-0.05, 0.14, 0.05]], 0.012, 0.012, 5, 8), color)
  })
}

const AMPHORA: Profile = [[0, 0], [0.12, 0], [0.15, 0.03], [0.235, 0.2], [0.27, 0.4], [0.235, 0.58], [0.14, 0.7], [0.12, 0.76], [0.17, 0.87], [0.185, 0.89]]

/** A jar of water for the night, two ears and a cup on a cord. Spoiled it lies there in two halves. */
export function waterJar({ spoiled = false, color = PAINT.terracotta, trim = PAINT.cream }: Spoil & { color?: string; trim?: string } = {}): Thing {
  const wall = 0.028
  const stripes: readonly Stripe[] = [[0.28, 0.48, trim], [0.76, 0.9, PAINT.azure]]
  const body = ringed(AMPHORA, stripes)
  const glaze = glazed(body, wall, color, PAINT.bark, stripes)
  if (spoiled) {
    return thing('waterJar', { spoiled, color, trim }, { carry: 'front', radius: 0.32, height: 0.56, stuff: 'clay', weight: 0.3, grips: [[0.33, 0.24, 0.08], [-0.42, 0.22, 0.08]], hook: [0.2, 0.5, 0] }, (a) => {
      // The lower half still stands, with an edge like an eggshell; the upper one lies beside it and keeps its ears up.
      const low = body.filter(([, y]) => y <= 0.4)
      const jag = (p: THREE.Vector3): void => {
        if (p.y < 0.36) return
        const t = Math.round((Math.atan2(p.x, p.z) / (Math.PI * 2)) * 18)
        p.y += t % 2 ? 0.1 : -0.035
      }
      a.add(vessel(low, wall, 18, 0.5, jag), glaze, FLAT, { at: [-0.25, 0, 0], turn: [0, 0.2, 0] })
      const high = body.filter(([, y]) => y >= 0.48)
      const back = inside([[0, 0], ...high], wall).slice(0, -1)
      const neck = a.within({ at: [-0.02, 0.215, 0.06], turn: [0.12, 0.25, -Math.PI / 2 - 0.16] })
      neck.add(collar([...high, ...back, high[0] as [number, number]], 18, 0.5, (p, corner) => {
        if (p.y < 0.5) p.y += corner % 2 ? 0.09 : -0.03
      }), (c) => (c.y < 0.52 && Math.hypot(c.x, c.z) < 0.225 ? PAINT.bark : c.y > 0.76 ? PAINT.azure : color))
      for (const s of [-1, 1]) neck.add(ear(s), PAINT.azure)
      for (const [x, z, r] of [[-0.02, 0.28, 0.07], [-0.12, 0.34, 0.045], [0.12, 0.36, 0.05]] as const) a.add(plate([[-r, -r * 0.6], [r * 0.9, -r], [r * 0.4, r]], 0.03).rotateX(-Math.PI / 2), color, FLAT, { at: [x, 0.02, z], turn: [0, x * 9, 0] })
    })
  }
  return thing('waterJar', { spoiled, color, trim }, { carry: 'front', radius: 0.27, height: 0.89, stuff: 'clay', weight: 0.5, grips: [[0.265, 0.36, 0.08], [-0.265, 0.36, 0.08]], hook: [0.33, 0.8, 0], solids: [{ x: 0, z: 0, radius: 0.27, top: 0.89 }] }, (a) => {
    a.add(vessel(body, wall, 22), glaze)
    a.add(new THREE.CylinderGeometry(0.15, 0.14, 0.02, 18), PAINT.sky, FLAT, { at: [0, 0.855, 0] })
    for (const s of [-1, 1]) a.add(ear(s), PAINT.azure)
    // The cup swings on its cord, so nobody has to look for it in the dark.
    a.add(limb([[0.3, 0.79, 0.04], [0.33, 0.62, 0.12], [0.3, 0.5, 0.16]], 0.01, 0.01, 5, 5), PAINT.bark)
    a.add(vessel([[0, 0], [0.04, 0], [0.06, 0.05], [0.062, 0.1]], 0.012, 12), PAINT.gold, FLAT, { at: [0.3, 0.4, 0.17], turn: [0, 0, -0.35] })
  })
}

/** One of the two round ears of the jar. */
function ear(s: number): THREE.BufferGeometry {
  return limb([[s * 0.115, 0.76, 0], [s * 0.25, 0.85, 0], [s * 0.345, 0.76, 0], [s * 0.31, 0.62, 0], [s * 0.2, 0.6, 0]], 0.034, 0.03, 8, 12)
}

/** A fan made of a single pleated leaf, large enough for two. Spoiled only its stalk is left. */
export function palmFan({ spoiled = false }: Spoil = {}): Thing {
  return thing('palmFan', { spoiled }, { carry: 'hand', radius: 0.4, height: 0.98, stuff: 'wood', weight: 0.05, grips: [[0, 0.17, 0]], hook: [0, 0.04, 0] }, (a) => {
    a.add(limb([[0, 0, 0], [0.01, 0.25, 0.01], [0, 0.5, 0]], 0.03, 0.022, 8, 6), PAINT.wood)
    for (const y of [0.1, 0.16, 0.22]) a.add(hoop(0.03, 0.013, 5, 10), PAINT.crimson, FLAT, { at: [0.005, y, 0] })
    a.add(hoop(0.033, 0.016, 5, 10), PAINT.gold, FLAT, { at: [0, 0.03, 0] })
    const pleats = spoiled ? 5 : 17
    for (let i = 0; i < pleats; i++) {
      const t = spoiled ? [-1.5, -0.7, 0.05, 0.8, 1.7][i] as number : -2.45 + (i / (pleats - 1)) * 4.9
      const long = spoiled ? [0.09, 0.05, 0.44, 0.07, 0.11][i] as number : 0.46 - 0.07 * Math.abs(t / 2.45) ** 2
      if (spoiled) {
        a.add(limb([[0, 0.48, 0], [Math.sin(t) * long * 0.5, 0.48 + Math.cos(t) * long * 0.5, 0], [Math.sin(t) * long + (i === 2 ? 0.09 : 0), 0.48 + Math.cos(t) * long, 0]], 0.02, 0.008, 6, 5), i === 2 ? PAINT.moss : PAINT.bark)
        continue
      }
      const w = long * 0.175
      a.add(plate([[0, 0], [w * 0.8, long * 0.62], [w * 0.95, long * 0.8], [0, long], [-w * 0.95, long * 0.8], [-w * 0.8, long * 0.62]], 0.022), i % 2 ? PAINT.leaf : PAINT.moss, FLAT, { at: [0, 0.5, i % 2 ? 0.012 : -0.004], turn: [0, 0, -t] })
    }
    if (!spoiled) a.add(cut([[-0.06, 0.46], [0, 0.42], [0.06, 0.46], [0.045, 0.58], [0, 0.62], [-0.045, 0.58]], 0.05), PAINT.gold)
  })
}

const POT: Profile = [[0, 0.01], [0.17, 0.01], [0.19, 0.03], [0.25, 0.1], [0.285, 0.22], [0.27, 0.33], [0.24, 0.4], [0.35, 0.45], [0.355, 0.47]]

/** A pot nobody mentions, with a brim to sit on and a bow, because it was a present. Spoiled it has no bottom. */
export function chamberPot({ spoiled = false, color = PAINT.bone, trim = PAINT.rose }: Spoil & { color?: string; trim?: string } = {}): Thing {
  const wall = 0.028
  const stripes: readonly Stripe[] = [[0.17, 0.3, PAINT.turquoise], [0.4, 0.5, trim]]
  const body = ringed(POT, stripes)
  const paintwork = glazed(body, wall, color, color, stripes)
  const fittings = (a: Assembly): void => {
    a.add(limb([[0.26, 0.35, 0], [0.42, 0.37, 0], [0.47, 0.24, 0], [0.4, 0.12, 0], [0.26, 0.13, 0]], 0.036, 0.034, 8, 14), trim)
    for (const s of [-1, 1]) a.add(stuffed(0.13, 0.085, 0.05, 0, (p) => {
      p.y *= 0.35 + Math.min(1, Math.abs(p.x) / 0.05)
    }, 10), PAINT.crimson, FLAT, { at: [0.47 + s * 0.055, 0.27, 0.05], turn: [0, 0, s * 0.35] })
    a.add(new THREE.SphereGeometry(0.03, 8, 6), PAINT.crimson, FLAT, { at: [0.47, 0.26, 0.06] })
  }
  if (spoiled) {
    // It lies on its side, so that one looks right through it.
    return thing('chamberPot', { spoiled, color, trim }, { carry: 'front', radius: 0.28, height: 0.7, stuff: 'clay', weight: 0.25, grips: [[0.35, 0.33, 0.02], [-0.35, 0.33, 0.02]], hook: [0.05, 0.75, 0.2] }, (a) => {
      const p = a.within({ at: [0, 0.355, -0.16], turn: [Math.PI / 2 - 0.1, 0.35, 0] })
      const open = body.filter(([r]) => r > 0.18)
      p.add(collar([...open, ...inside([[0, 0], ...open], wall).slice(0, -1), open[0] as [number, number]]), paintwork)
      fittings(p)
    })
  }
  return thing('chamberPot', { spoiled, color, trim }, { carry: 'front', radius: 0.29, height: 0.47, stuff: 'clay', weight: 0.35, grips: [[0.27, 0.27, 0.09], [-0.27, 0.27, 0.09]], hook: [0.45, 0.32, 0], solids: [{ x: 0, z: 0, radius: 0.3, top: 0.47, walkable: true }] }, (a) => {
    a.add(vessel(body, wall, 24), paintwork)
    fittings(a)
  })
}

/** A camel somebody's grandmother sewed out of three coats. Spoiled there is no camel in it any more. */
export function ragCamel({ spoiled = false }: Spoil = {}): Thing {
  const [wool, patch, dark] = [PAINT.ochre, PAINT.turquoise, PAINT.bark]
  if (spoiled) {
    // Held up by its back everything else hangs: a camel's outline with nothing in it.
    const skin: Array<[number, number]> = [[-0.3, 0.66], [-0.17, 0.86], [-0.1, 0.68], [0.01, 0.69], [0.08, 0.86], [0.2, 0.68], [0.33, 0.67], [0.41, 0.52], [0.43, 0.27], [0.55, 0.1], [0.5, 0.02], [0.39, 0.12], [0.33, 0.28], [0.31, 0.42], [0.27, 0.4], [0.27, 0.24], [0.21, 0.02], [0.1, 0.03], [0.13, 0.25], [0.1, 0.4], [-0.1, 0.4], [-0.12, 0.22], [-0.18, 0.0], [-0.3, 0.03], [-0.25, 0.24], [-0.29, 0.44], [-0.36, 0.38], [-0.41, 0.2], [-0.45, 0.22], [-0.42, 0.48]]
    return thing('ragCamel', { spoiled }, { carry: 'front', radius: 0.3, height: 0.86, stuff: 'cloth', weight: 0.05, grips: [[0.13, 0.76, 0.02], [-0.2, 0.76, 0.02]], hook: [-0.17, 0.82, 0] }, (a) => {
      const limp = (p: THREE.Vector3): void => {
        const low = Math.max(0, 0.7 - p.y)
        p.z += 0.07 * Math.sin(p.x * 14) * low + 0.03 * Math.sin(p.y * 12 + p.x * 4) * low
      }
      a.add(bent(plate([...skin].reverse(), 0.035), 0.12, limp, 0.9), wool, CLOTH)
      a.add(bent(plate([[-0.24, 0.42], [-0.08, 0.42], [-0.06, 0.62], [-0.22, 0.64]], 0.056), 0.12, limp, 0.9), patch, CLOTH)
      a.add(bent(plate([[-0.25, 0.7], [-0.11, 0.7], [-0.165, 0.83]], 0.056), 0.12, limp, 0.9), PAINT.coral, CLOTH)
      a.add(disc(0.034, 0.02, 10), PAINT.crimson, FLAT, { at: [0.47, 0.11, 0.045], turn: [0, -0.2, 0] })
      a.add(limb([[-0.02, 0.45, 0.03], [0.04, 0.36, 0.07], [0.0, 0.24, 0.07], [0.05, 0.13, 0.08]], 0.012, 0.01, 5, 8), PAINT.crimson)
      for (let i = 0; i < 4; i++) a.add(rod([-0.05 + i * 0.055, 0.5, 0.03], [-0.03 + i * 0.055, 0.59, 0.03], 0.008, 0.008, 4), PAINT.night)
    })
  }
  return thing('ragCamel', { spoiled }, { carry: 'front', radius: 0.27, height: 0.82, stuff: 'cloth', weight: 0.15, grips: [[0.16, 0.34, 0.15], [-0.2, 0.34, 0.15]], hook: [-0.02, 0.5, 0] }, (a) => {
    a.add(cushion(0.64, 0.33, 0.34, 9, 7), (_, face) => (seam(face, 9) === 2 || seam(face, 9) === 3 ? patch : wool), CLOTH, { at: [-0.04, 0.195, 0] })
    for (const [x, h, lean] of [[-0.19, 0.3, 0.12], [0.07, 0.27, -0.1]] as const) a.add(stuffed(0.22, h, 0.2, 0, (p) => {
      p.x *= 1 - 0.35 * Math.max(0, p.y / (h / 2))
    }, 12), x < 0 ? PAINT.coral : wool, CLOTH, { at: [x, 0.52, 0], turn: [0, 0, lean] })
    a.add(trunk([[0.22, 0.38, 0], [0.33, 0.4, 0], [0.35, 0.58, 0], [0.33, 0.72, 0]], [0.1, 0.085, 0.066, 0.07], 11, 9), wool, CLOTH)
    a.add(stuffed(0.25, 0.14, 0.14, 0.2, (p) => {
      p.y -= p.x * 0.18
    }, 12), wool, CLOTH, { at: [0.4, 0.75, 0] })
    for (const s of [-1, 1]) {
      a.add(stuffed(0.05, 0.12, 0.03, 0, undefined, 8), PAINT.coral, CLOTH, { at: [0.31, 0.84, s * 0.055], turn: [s * 0.35, 0, 0.35] })
      // Two buttons for eyes, not a pair.
      a.add(disc(s > 0 ? 0.034 : 0.024, 0.02, 10), s > 0 ? PAINT.crimson : PAINT.night, FLAT, { at: [0.4, 0.785, s * 0.07], turn: [0, s > 0 ? 0 : Math.PI, 0] })
      for (const [x, tint] of [[-0.24, dark], [0.15, wool]] as const) {
        a.add(trunk([[x, 0.3, s * 0.085], [x + 0.01, 0.15, s * 0.1], [x, 0.0, s * 0.1]], [0.065, 0.05, 0.058], 9, 5), s > 0 ? tint : wool, CLOTH)
      }
    }
    a.add(limb([[-0.33, 0.42, 0], [-0.41, 0.38, 0], [-0.43, 0.25, 0]], 0.02, 0.018, 6, 6), dark)
    a.add(stuffed(0.06, 0.1, 0.06, 0, undefined, 8), PAINT.crimson, FLAT, { at: [-0.43, 0.21, 0] })
    // The seam along the belly was sewn in a hurry.
    for (let i = 0; i < 4; i++) a.add(rod([-0.02 + i * 0.05, 0.31, 0.155], [0.0 + i * 0.05, 0.4, 0.15], 0.008, 0.008, 4), PAINT.night)
  })
}

/** A plaited loaf. Spoiled there is only crust, and one can look through under it. */
export function loaf({ spoiled = false }: Spoil = {}): Thing {
  const [crust, crumb] = [PAINT.ochre, PAINT.lemon]
  const half = 0.47
  const swell = (x: number): number => 0.42 + 0.58 * Math.sqrt(Math.max(0, 1 - (x / half) ** 2))
  if (spoiled) {
    // Whoever has eaten it began below and went right through.
    return thing('loaf', { spoiled }, { carry: 'front', radius: 0.3, height: 0.37, stuff: 'cloth', weight: 0.05, grips: [[0.3, 0.22, 0.08], [-0.3, 0.22, 0.08]], hook: [0, 0.34, 0] }, (a) => {
      const arch = (t: number, out: number): [number, number] => [Math.cos(Math.PI * t) * -(half - 0.055 + out), 0.05 + Math.sin(Math.PI * t) ** 0.8 * (0.235 + out)]
      for (let s = 0; s < 3; s++) {
        const line = Array.from({ length: 34 }, (_, i): Vec => {
          const t = i / 33
          const turn = (s / 3) * Math.PI * 2 + t * Math.PI * 3.4
          const [x, y] = arch(t, 0.028 * Math.sin(turn * 2))
          return [x, y, Math.sin(turn) * 0.12 * swell(x)]
        })
        a.add(tube(line, (t) => (t < 0.02 || t > 0.98 ? 0.05 : 0.072), 8), (c) => (c.y > 0.2 ? PAINT.wood : crust))
      }
      const lining = curve([0.03, 0.2, 0.5, 0.8, 0.97].map((t): Vec => [...arch(t, -0.055), 0]), 14)
      a.add(tube(lining, 0.062, 7), crumb, FLAT, { size: [1, 1, 1.9] })
      for (const [x, z, r] of [[-0.2, 0.14, 0.03], [0.05, 0.2, 0.04], [0.16, 0.08, 0.025], [-0.05, 0.02, 0.03]] as const) a.add(new THREE.IcosahedronGeometry(r), crumb, FLAT, { at: [x, r * 0.8, z] })
    })
  }
  return thing('loaf', { spoiled }, { carry: 'front', radius: 0.3, height: 0.36, stuff: 'cloth', weight: 0.15, grips: [[0.3, 0.14, 0.12], [-0.3, 0.14, 0.12]], hook: [0, 0.34, 0] }, (a) => {
    // Three strands, each a third of a turn behind the last.
    for (let s = 0; s < 3; s++) {
      const phase = (s / 3) * Math.PI * 2
      const line = Array.from({ length: 34 }, (_, i): Vec => {
        const x = -half + (i / 33) * 2 * half
        const w = swell(x)
        const t = phase + (i / 33) * Math.PI * 3.4
        return [x, 0.02 + w * (0.125 + 0.07 * Math.sin(t * 2) + 0.03), Math.sin(t) * 0.125 * w]
      })
      a.add(tube(line, (t) => 0.105 * swell(-half + t * 2 * half) * (t < 0.02 || t > 0.98 ? 0.6 : 1), 9), (c) => (c.y > 0.23 * swell(c.x) ? PAINT.wood : crust))
    }
    for (const s of [-1, 1]) a.add(stuffed(0.12, 0.1, 0.1, 0, undefined, 9), PAINT.wood, FLAT, { at: [s * (half - 0.01), 0.07, 0] })
  })
}
