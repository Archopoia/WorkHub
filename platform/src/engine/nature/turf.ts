/**
 * The ragged edge of the lawn, exactly as the ground shader draws it (see the "life" block
 * in render/Terrain.ts), so that plants stand on the green patches and not beside them.
 */

function hash12(x: number, y: number): number {
  let a = x * 0.1031
  let b = y * 0.1031
  a -= Math.floor(a)
  b -= Math.floor(b)
  const d = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33)
  const v = (a + d + (b + d)) * (a + d)
  return v - Math.floor(v)
}

function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  let fx = x - ix
  let fy = y - iy
  fx = fx * fx * (3 - 2 * fx)
  fy = fy * fy * (3 - 2 * fy)
  const a = hash12(ix, iy)
  const b = hash12(ix + 1, iy)
  const c = hash12(ix, iy + 1)
  const d = hash12(ix + 1, iy + 1)
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy
}

function fbm(x: number, y: number): number {
  let sum = 0
  let gain = 0.5
  let px = x
  let py = y
  for (let i = 0; i < 4; i++) {
    sum += gain * valueNoise(px, py)
    px = px * 2.03 + 19.1
    py = py * 2.03 + 19.1
    gain *= 0.5
  }
  return sum
}

/** Added to the grass channel before it is compared with LAWN; roughly -0.3..0.3. */
export function turf(x: number, z: number): number {
  return (fbm(x / 5.5, z / 5.5) - 0.5) * 0.55 + (valueNoise(x * 0.9, z * 0.9) - 0.5) * 0.12
}

/** Value of grass plus turf at which the ground turns green. */
export const LAWN = 0.35
