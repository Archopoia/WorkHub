/**
 * Turned and moved axes, twelve numbers each in one flat array: the x, y and z axis, then the origin.
 * Bodies of a crowd are posed with these instead of bones, so that nobody needs an object of their own.
 */
export type Frames = Float64Array

/** Parent of whatever hangs from nothing. */
export const NONE = -1

export const newFrames = (count: number): Frames => new Float64Array(count * 12)

/** Hangs frame `i` from frame `p`: at a point of the parent, turned by a matrix given in rows. */
function hang(
  f: Frames, i: number, p: number, x: number, y: number, z: number,
  a: number, b: number, c: number, d: number, e: number, g: number, h: number, k: number, l: number,
): void {
  const o = i * 12
  if (p === NONE) {
    f[o] = a; f[o + 1] = d; f[o + 2] = h
    f[o + 3] = b; f[o + 4] = e; f[o + 5] = k
    f[o + 6] = c; f[o + 7] = g; f[o + 8] = l
    f[o + 9] = x; f[o + 10] = y; f[o + 11] = z
    return
  }
  const q = p * 12
  for (let r = 0; r < 3; r++) {
    const X = f[q + r] as number
    const Y = f[q + 3 + r] as number
    const Z = f[q + 6 + r] as number
    f[o + r] = X * a + Y * d + Z * h
    f[o + 3 + r] = X * b + Y * e + Z * k
    f[o + 6 + r] = X * c + Y * g + Z * l
    f[o + 9 + r] = X * x + Y * y + Z * z + (f[q + 9 + r] as number)
  }
}

/** Turned about x, then y, then z of itself, as three.js does by default. */
export function turnXYZ(f: Frames, i: number, p: number, x: number, y: number, z: number, rx: number, ry: number, rz: number): void {
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), g = Math.sin(rz)
  hang(f, i, p, x, y, z, c * e, -c * g, d, a * g + b * e * d, a * e - b * g * d, -b * c, b * g - a * e * d, b * e + a * g * d, a * c)
}

/** The order of arms. */
export function turnZXY(f: Frames, i: number, p: number, x: number, y: number, z: number, rx: number, ry: number, rz: number): void {
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), g = Math.sin(rz)
  hang(f, i, p, x, y, z, c * e - d * b * g, -a * g, d * e + c * b * g, c * g + d * b * e, a * e, d * g - c * b * e, -a * d, b, a * c)
}

/** The order of legs. */
export function turnXZY(f: Frames, i: number, p: number, x: number, y: number, z: number, rx: number, ry: number, rz: number): void {
  const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), g = Math.sin(rz)
  hang(f, i, p, x, y, z, c * e, -g, d * e, a * c * g + b * d, a * e, a * d * g - b * c, b * c * g - a * d, b * e, b * d * g + a * c)
}

/** Frame `i` at a world of its own: origin, and the directions of its x and y axis, which must be of length 1 and square to each other. */
export function aim(f: Frames, i: number, x: number, y: number, z: number, xx: number, xy: number, xz: number, yx: number, yy: number, yz: number): void {
  const o = i * 12
  f[o] = xx; f[o + 1] = xy; f[o + 2] = xz
  f[o + 3] = yx; f[o + 4] = yy; f[o + 5] = yz
  f[o + 6] = xy * yz - xz * yy; f[o + 7] = xz * yx - xx * yz; f[o + 8] = xx * yy - xy * yx
  f[o + 9] = x; f[o + 10] = y; f[o + 11] = z
}

/** A point in space, written over again and again. */
export interface Point {
  x: number
  y: number
  z: number
}

/** Where a point of frame `i` lies in the axes of the body. */
export function pointOf(f: Frames, i: number, x: number, y: number, z: number, out: Point): Point {
  const o = i * 12
  out.x = (f[o] as number) * x + (f[o + 3] as number) * y + (f[o + 6] as number) * z + (f[o + 9] as number)
  out.y = (f[o + 1] as number) * x + (f[o + 4] as number) * y + (f[o + 7] as number) * z + (f[o + 10] as number)
  out.z = (f[o + 2] as number) * x + (f[o + 5] as number) * y + (f[o + 8] as number) * z + (f[o + 11] as number)
  return out
}

/** Frame `i` with its y axis along a line, its x axis as near to `side` (a direction) as that allows. Returns false when the two are the same. */
export function along(f: Frames, i: number, x: number, y: number, z: number, dx: number, dy: number, dz: number, sx: number, sy: number, sz: number): void {
  const l = Math.hypot(dx, dy, dz) || 1
  dx /= l; dy /= l; dz /= l
  const dot = sx * dx + sy * dy + sz * dz
  sx -= dot * dx; sy -= dot * dy; sz -= dot * dz
  const k = Math.hypot(sx, sy, sz)
  if (k < 1e-5) {
    // Any side will do.
    if (Math.abs(dy) < 0.9) aim(f, i, x, y, z, -dz / Math.hypot(dx, dz), 0, dx / Math.hypot(dx, dz), dx, dy, dz)
    else aim(f, i, x, y, z, dy / Math.hypot(dx, dy), -dx / Math.hypot(dx, dy), 0, dx, dy, dz)
    return
  }
  aim(f, i, x, y, z, sx / k, sy / k, sz / k, dx, dy, dz)
}

/**
 * Bends two joints in a row, `i` and `i + 1`, until their end is at a point; `upper` and `lower` are their lengths.
 * The middle joint goes to the side of (px, py, pz), a direction from the first.
 */
export function bend(f: Frames, i: number, upper: number, lower: number, tx: number, ty: number, tz: number, px: number, py: number, pz: number): void {
  const o = i * 12
  const x = f[o + 9] as number
  const y = f[o + 10] as number
  const z = f[o + 11] as number
  let ux = tx - x, uy = ty - y, uz = tz - z
  const far = Math.hypot(ux, uy, uz) || 1e-6
  ux /= far; uy /= far; uz /= far
  const d = Math.min(Math.max(far, 0.1), upper + lower - 0.003)
  const along = (upper * upper + d * d - lower * lower) / (2 * d)
  const out = Math.sqrt(Math.max(0, upper * upper - along * along))
  const dot = px * ux + py * uy + pz * uz
  px -= dot * ux; py -= dot * uy; pz -= dot * uz
  const k = Math.hypot(px, py, pz)
  if (k < 1e-5) { px = 0; py = -uz; pz = uy } else { px /= k; py /= k; pz /= k }
  const mx = x + ux * along + px * out, my = y + uy * along + py * out, mz = z + uz * along + pz * out
  // Both bend about the same axis, square to the plane they lie in.
  const ax = (x - mx) / upper, ay = (y - my) / upper, az = (z - mz) / upper
  const bx = (mx - x - ux * d) / lower, by = (my - y - uy * d) / lower, bz = (mz - z - uz * d) / lower
  let nx = uy * pz - uz * py, ny = uz * px - ux * pz, nz = ux * py - uy * px
  const n = Math.hypot(nx, ny, nz) || 1
  nx /= n; ny /= n; nz /= n
  aim(f, i, x, y, z, nx, ny, nz, ax, ay, az)
  aim(f, i + 1, mx, my, mz, nx, ny, nz, bx, by, bz)
}
