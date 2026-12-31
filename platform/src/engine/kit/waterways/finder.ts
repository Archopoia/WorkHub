import type { Bed } from './spread'

/** Side of the squares in which triangles are looked up, metres. */
const CELL = 1.5

/** Finds the triangle of a bed that lies under a point. Leaves nothing behind. */
export class Finder {
  /** Corners of the triangle found last, and how much each of them counts at the point. */
  a = 0
  b = 0
  c = 0
  wa = 1
  wb = 0
  wc = 0
  private readonly x0: number
  private readonly z0: number
  private readonly wide: number
  private readonly deep: number
  private readonly first: Uint32Array
  private readonly list: Uint32Array

  constructor(private readonly bed: Bed) {
    const { at, faces } = bed
    let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity]
    for (let i = 0; i < at.length; i += 3) {
      x0 = Math.min(x0, at[i] as number)
      x1 = Math.max(x1, at[i] as number)
      z0 = Math.min(z0, at[i + 2] as number)
      z1 = Math.max(z1, at[i + 2] as number)
    }
    this.x0 = x0
    this.z0 = z0
    this.wide = Math.max(1, Math.ceil((x1 - x0) / CELL))
    this.deep = Math.max(1, Math.ceil((z1 - z0) / CELL))
    this.first = new Uint32Array(this.wide * this.deep + 1)
    const each = (visit: (cell: number, face: number) => void): void => {
      for (let f = 0; f < faces.length; f += 3) {
        const [a, b, c] = [faces[f], faces[f + 1], faces[f + 2]].map((v) => (v as number) * 3) as [number, number, number]
        const xs = [at[a], at[b], at[c]] as [number, number, number]
        const zs = [at[a + 2], at[b + 2], at[c + 2]] as [number, number, number]
        for (let j = this.row(Math.min(...zs)); j <= this.row(Math.max(...zs)); j++) for (let i = this.column(Math.min(...xs)); i <= this.column(Math.max(...xs)); i++) visit(j * this.wide + i, f)
      }
    }
    each((cell) => {
      this.first[cell + 1] = (this.first[cell + 1] as number) + 1
    })
    for (let k = 1; k < this.first.length; k++) this.first[k] = (this.first[k] as number) + (this.first[k - 1] as number)
    const next = this.first.slice()
    this.list = new Uint32Array(this.first[this.first.length - 1] as number)
    each((cell, face) => {
      const k = next[cell] as number
      this.list[k] = face
      next[cell] = k + 1
    })
  }

  private column(x: number): number {
    return Math.min(this.wide - 1, Math.max(0, Math.floor((x - this.x0) / CELL)))
  }

  private row(z: number): number {
    return Math.min(this.deep - 1, Math.max(0, Math.floor((z - this.z0) / CELL)))
  }

  /** Whether there is a bed at x, z. Where ways cross above each other the one closest to the height `y` counts, or the highest. */
  find(x: number, z: number, y = Infinity): boolean {
    const { at, faces } = this.bed
    const cell = this.row(z) * this.wide + this.column(x)
    let best = Infinity
    for (let k = this.first[cell] as number; k < (this.first[cell + 1] as number); k++) {
      const f = this.list[k] as number
      const a = faces[f] as number
      const b = faces[f + 1] as number
      const c = faces[f + 2] as number
      const ax = at[a * 3] as number
      const az = at[a * 3 + 2] as number
      const ux = (at[b * 3] as number) - ax
      const uz = (at[b * 3 + 2] as number) - az
      const vx = (at[c * 3] as number) - ax
      const vz = (at[c * 3 + 2] as number) - az
      const det = ux * vz - uz * vx
      if (Math.abs(det) < 1e-6) continue
      const wb = ((x - ax) * vz - (z - az) * vx) / det
      const wc = (ux * (z - az) - uz * (x - ax)) / det
      if (wb < -1e-4 || wc < -1e-4 || wb + wc > 1.0001) continue
      const wa = 1 - wb - wc
      const high = wa * (at[a * 3 + 1] as number) + wb * (at[b * 3 + 1] as number) + wc * (at[c * 3 + 1] as number)
      const off = y === Infinity ? -high : Math.abs(high - y)
      if (off >= best) continue
      best = off
      this.a = a
      this.b = b
      this.c = c
      this.wa = wa
      this.wb = wb
      this.wc = wc
    }
    return best < Infinity
  }

  /** The corner closest to a point, or null when none is within `reach` metres. */
  corner(x: number, z: number, reach: number, y?: number): number | null {
    const { at } = this.bed
    let best = reach
    let found: number | null = null
    for (let i = 0; i < at.length; i += 3) {
      const d = Math.hypot((at[i] as number) - x, (at[i + 2] as number) - z, y === undefined ? 0 : (at[i + 1] as number) - y)
      if (d >= best) continue
      best = d
      found = i / 3
    }
    return found
  }
}
