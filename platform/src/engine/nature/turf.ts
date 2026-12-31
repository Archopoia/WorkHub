/**
 * What the ground shader paints on the living land (see the "life" block in render/Terrain.ts),
 * repeated here so that plants stand on the green patches, flowers in the flower carpets and
 * grass where the drawn tufts are. Change a formula there and it has to change here.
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

/** How thickly grass grows, 0..1; above THICKET the shader draws tufts and clumps stand near the viewer. */
export function thicket(x: number, z: number): number {
  return valueNoise(x / 8 + 3, z / 8 + 3)
}

/** Value of thicket() at which grass closes into clumps. */
export const THICKET = 0.6

/** Bloom at which a flower carpet reaches a point; above 1 none ever does. */
export function carpet(x: number, z: number): number {
  return (0.495 - (fbm(x / 9 + 40, z / 9 + 40) - 0.5) * 0.95) / 0.62
}

/** Whether the carpet there is the rosy one rather than the yellow. */
export function rosy(x: number, z: number): boolean {
  return valueNoise(x / 46 + 9, z / 46 + 9) >= 0.5
}
