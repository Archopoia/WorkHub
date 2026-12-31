import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import type { Prop } from '@/engine/kit/prop'
import { CLOTH, FLAT, still, TIMBER, type Assembly, type Fit } from './craft'
import { arc, board, curve, hoop, pillow, plate, rod, surface, tube } from './forms'
import { handTool } from './goods'
import { pad } from './furniture'

/** Spade standing on the tip of its blade, face to +z. */
function buildSpade(a: Assembly, fit: Fit, color: string, trim: string): void {
  const p = a.within(fit)
  const half = [[0.05, 0.42], [0.155, 0.4], [0.165, 0.26], [0.13, 0.1], [0, 0]] as const
  p.add(plate([...half.map(([x, y]) => [-x, y] as const), ...half.slice(0, 4).map(([x, y]) => [x, y] as const).reverse()], 0.035), color)
  p.add(plate([[-0.035, 0.12], [0.035, 0.12], [0.03, 0.42], [-0.03, 0.42]], 0.06), trim)
  p.add(rod([0, 0.38, 0], [0, 1.24, 0], 0.03, 0.025), PAINT.wood)
  p.add(hoop(0.032, 0.02, 6, 12), PAINT.crimson, FLAT, { at: [0, 0.45, 0] })
  p.add(rod([-0.11, 1.26, 0], [0.11, 1.26, 0], 0.03), trim)
}

/** Pick with a crescent head, standing on its handle, points to either side. */
function buildPick(a: Assembly, fit: Fit, color: string, trim: string): void {
  const p = a.within(fit)
  p.add(rod([0, 0, 0], [0, 1.06, 0], 0.034, 0.028), PAINT.wood)
  const outer = curve([[-0.42, 0.84, 0], [-0.24, 0.99, 0], [0, 1.05, 0], [0.24, 0.99, 0], [0.42, 0.84, 0]], 12)
  const inner = curve([[0.42, 0.84, 0], [0.22, 0.9, 0], [0, 0.93, 0], [-0.22, 0.9, 0], [-0.42, 0.84, 0]], 12)
  p.add(plate([...outer, ...inner.slice(1, -1)].map(([x, y]) => [x, y] as const).reverse(), 0.06), color)
  p.add(board(0.12, 0.17, 0.11), trim, FLAT, { at: [0, 0.98, 0] })
  for (const y of [0.2, 0.3]) p.add(hoop(0.032, 0.018, 6, 12), PAINT.crimson, FLAT, { at: [0, y, 0] })
}

function mound(a: Assembly, radius: number): void {
  a.add(pillow(radius * 2, radius * 0.7, radius * 1.7, 0), PAINT.sand, FLAT)
}

/** Spade left standing in the sand. */
export function spade({ color = PAINT.azure, trim = PAINT.gold }: { color?: string; trim?: string } = {}): Prop {
  return still('spade', { color, trim }, [{ x: 0, z: 0, radius: 0.14, top: 1.1 }], (a) => {
    buildSpade(a, { at: [0, -0.2, 0], turn: [-0.14, 0.2, 0.1] }, color, trim)
    mound(a, 0.2)
  })
}

/** Pick with one point sunk in the ground. */
export function pick({ color = PAINT.coral, trim = PAINT.navy }: { color?: string; trim?: string } = {}): Prop {
  return still('pick', { color, trim }, [{ x: 0.05, z: 0, radius: 0.3, top: 0.7 }], (a) => {
    buildPick(a.within({ at: [0.55, 0.92, 0.04], turn: [0.12, 0.1, 2.32] }), {}, color, trim)
    mound(a, 0.17)
  })
}

/** Rack for a work gang: spades, picks and small tools, each on its painted peg. */
export function toolRack({ color = PAINT.plum, trim = PAINT.gold }: { color?: string; trim?: string } = {}): Prop {
  return still('toolRack', { color, trim }, [{ x: 0, z: 0, half: [1.02, 0.3], top: 1.6 }], (a) => {
    for (const s of [-1, 1]) {
      a.add(rod([s * 0.95, 0.02, 0.34], [s * 0.95, 1.62, -0.1], 0.05, 0.042), color)
      a.add(rod([s * 0.95, 0.02, -0.4], [s * 0.95, 1.56, 0.02], 0.05, 0.042), color)
      a.add(hoop(0.075, 0.034, 6, 14), PAINT.crimson, FLAT, { at: [s * 0.95, 1.46, -0.03], turn: [Math.PI / 2, 0, Math.PI / 2] })
      pad(a, s * 0.95, 0.34, PAINT.bark)
      pad(a, s * 0.95, -0.4, PAINT.bark)
    }
    a.add(board(2.2, 0.2, 0.07), color, FLAT, { at: [0, 1.36, 0.02] })
    a.add(board(1.96, 0.13, 0.07), color, FLAT, { at: [0, 0.4, 0.19] })
    const pegs = [-0.72, -0.4, -0.05, 0.32, 0.72]
    for (const x of pegs) {
      a.add(rod([x, 1.36, 0.04], [x, 1.39, 0.24], 0.028), trim)
      a.add(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 14).rotateX(Math.PI / 2), trim, FLAT, { at: [x, 1.36, 0.06] })
    }
    buildSpade(a, { at: [-0.72, 0.04, 0.36], turn: [-0.18, 0, 0.02] }, PAINT.azure, trim)
    buildPick(a, { at: [-0.36, 0.05, 0.4], turn: [-0.24, 0.25, -0.03] }, PAINT.coral, PAINT.navy)
    handTool(a, { at: [-0.05, 1.22, 0.1], turn: [Math.PI / 2, 0, 0.06] }, 'mallet', PAINT.iron)
    handTool(a, { at: [0.32, 1.23, 0.08], turn: [Math.PI / 2, 0, 0] }, 'coil', PAINT.crimson)
    handTool(a, { at: [0.72, 0.86, 0.12], turn: [Math.PI / 2, Math.PI, 0] }, 'saw', PAINT.turquoise)
    a.add(surface((u, v) => [-0.98 + u * 0.24, 1.44 - v * 0.62 - 0.05 * Math.sin(u * 3), 0.075 + 0.03 * Math.sin(v * 6 + u * 3)], 4, 6), PAINT.cream, CLOTH)
    a.add(board(0.9, 0.05, 0.3), PAINT.wood, TIMBER, { at: [0.42, 0.47, 0.02] })
    a.add(tube(arc(0.42, 0.62, 0.12, 0, Math.PI, 8).map(([x, y]) => [x, y, 0.02] as const), 0.02, 6), PAINT.bark)
    a.add(board(0.62, 0.16, 0.22), PAINT.jade, FLAT, { at: [0.42, 0.57, 0.02] })
  })
}
