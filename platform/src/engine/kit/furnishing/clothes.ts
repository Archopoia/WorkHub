import * as THREE from 'three'
import { PAINT } from '@/engine/kit/paint'
import { CLOTH, FLAT, type Assembly, type Fit } from './craft'
import { board, curve, hoop, plate, rod, thrown, tube } from './forms'

/** Hats worn along the trade roads. */
export type HatShape = 'cone' | 'wide' | 'turban' | 'fez' | 'bowl'

/** A hat without a head in it; the brim lies at y = 0. */
export function hat(a: Assembly, fit: Fit, shape: HatShape, color: string, trim: string): void {
  const p = a.within(fit)
  if (shape === 'cone') {
    p.add(new THREE.CylinderGeometry(0.21, 0.23, 0.025, 20), color, CLOTH)
    p.add(tube(curve([[0, 0, 0], [0.01, 0.16, 0], [0.05, 0.32, 0.01], [0.15, 0.42, 0.03]], 8), (t) => 0.135 * (1 - t) + 0.012, 12), color, CLOTH)
    p.add(hoop(0.125, 0.022, 5, 14), trim, FLAT, { at: [0, 0.035, 0] })
  } else if (shape === 'wide') {
    p.add(thrown([[0.33, 0.03], [0.24, 0], [0.13, 0.02], [0.12, 0.13], [0.07, 0.17], [0, 0.175]], 22), color, CLOTH)
    p.add(thrown([[0.135, 0.02], [0.128, 0.075]], 18), trim, CLOTH)
  } else if (shape === 'turban') {
    for (const [r, y, t] of [[0.13, 0.05, 0.12], [0.145, 0.12, -0.16], [0.115, 0.19, 0.1]] as const) p.add(hoop(r, 0.055, 6, 14), y === 0.12 ? trim : color, CLOTH, { at: [0, y, 0], turn: [t, 0, t * 0.7] })
    p.add(new THREE.SphereGeometry(0.1, 10, 6), color, CLOTH, { at: [0, 0.2, 0] })
    p.add(new THREE.SphereGeometry(0.035, 8, 6), PAINT.gold, FLAT, { at: [0, 0.13, 0.2] })
  } else if (shape === 'fez') {
    p.add(thrown([[0.14, 0], [0.115, 0.22], [0, 0.225]], 18), color, CLOTH)
    p.add(rod([0, 0.22, 0], [0.1, 0.24, 0.06], 0.012, 0.012, 5), trim)
    p.add(rod([0.1, 0.24, 0.06], [0.15, 0.08, 0.09], 0.014, 0.03, 6), trim)
  } else {
    p.add(thrown([[0.21, 0.035], [0.17, 0], [0.13, 0.01], [0.125, 0.1], [0.08, 0.17], [0, 0.19]], 20), color, CLOTH)
    p.add(thrown([[0.137, 0.01], [0.133, 0.055]], 18), trim, CLOTH)
  }
}

/** A long coat on a hook at the origin, front to +z. */
export function coat(a: Assembly, fit: Fit, color: string, trim: string, length = 1.2): void {
  const p = a.within(fit)
  const l = length
  p.add(thrown([[0.27, -l], [0.262, -l + 0.12], [0.2, -l * 0.55], [0.17, -l * 0.36], [0.21, -0.2], [0.2, -0.13], [0.08, -0.07], [0.07, -0.05]], 14, 0.9), (c) => (c.y < -l + 0.12 ? trim : color), CLOTH, { size: [1.1, 1, 0.5] })
  for (const s of [-1, 1]) {
    p.add(tube([[s * 0.18, -0.15, 0], [s * 0.28, -0.3, 0.02], [s * 0.3, -0.56, 0.04], [s * 0.31, -0.7, 0.05]], (t) => 0.062 + 0.02 * t, 8), color, CLOTH)
    p.add(tube([[s * 0.308, -0.64, 0.045], [s * 0.31, -0.715, 0.05]], 0.09, 8), trim, CLOTH)
  }
  p.add(board(0.07, l * 0.86, 0.03, 0.004), trim, CLOTH, { at: [0, -0.1 - l * 0.43, 0.115], turn: [-0.035, 0, 0] })
  p.add(hoop(0.085, 0.034, 5, 10), trim, CLOTH, { at: [0, -0.07, 0], size: [1.1, 1, 0.8] })
  p.add(plate([[-0.24, -0.12], [0, -0.03], [0.24, -0.12], [0, -0.075]], 0.03), PAINT.bark)
  p.add(rod([0, -0.05, 0], [0, 0.03, 0], 0.013, 0.013, 5), PAINT.night)
}
