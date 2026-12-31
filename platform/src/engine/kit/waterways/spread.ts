/** Finds out when water gets where, over ground of any shape. Pure numbers; nothing here is drawn. */

/** Reading of the clock that never comes: the water does not get there. */
export const NEVER = 1e6

/** How much longer than a level metre one uphill takes for every metre it climbs, and how much shorter one down. */
const CLIMB = 6
const SLIDE = 1.8

/** Ground that water can run over, cut into triangles. */
export interface Bed {
  /** x, y and z of every corner. */
  readonly at: Float32Array
  /** Three corners for every triangle, counted against the clock seen from above. */
  readonly faces: Uint32Array
  /** For how many metres a level one counts at this corner: 1 is a clear run, more is slower. */
  readonly drag: Float32Array
  /** Metres the water hesitates before it comes to this corner. */
  readonly pause: Float32Array
  /** Metres it takes to fill the basin this corner lies in, before any of it runs on; 0 outside of basins. */
  readonly fill: Float32Array
  /** Where it gets from one corner to another without ground between them: from, to, metres. */
  readonly leaps: ReadonlyArray<readonly [from: number, to: number, metres: number]>
}

/** Corners in the order in which the water gets to them. */
class Queue {
  private keys = new Float64Array(1024)
  private ids = new Int32Array(1024)
  size = 0

  push(key: number, id: number): void {
    if (this.size === this.keys.length) this.grow()
    const { keys, ids } = this
    let i = this.size++
    while (i > 0) {
      const up = (i - 1) >> 1
      const other = keys[up] as number
      if (other <= key) break
      keys[i] = other
      ids[i] = ids[up] as number
      i = up
    }
    keys[i] = key
    ids[i] = id
  }

  /** Takes out the corner that comes first. */
  pop(): number {
    const { keys, ids } = this
    const first = ids[0] as number
    const n = --this.size
    const key = keys[n] as number
    const id = ids[n] as number
    let i = 0
    for (;;) {
      let down = i * 2 + 1
      if (down >= n) break
      if (down + 1 < n && (keys[down + 1] as number) < (keys[down] as number)) down++
      const other = keys[down] as number
      if (other >= key) break
      keys[i] = other
      ids[i] = ids[down] as number
      i = down
    }
    keys[i] = key
    ids[i] = id
    return first
  }

  private grow(): void {
    const keys = new Float64Array(this.keys.length * 2)
    const ids = new Int32Array(keys.length)
    keys.set(this.keys)
    ids.set(this.ids)
    this.keys = keys
    this.ids = ids
  }
}

const OPEN = 0
const WET = 1
const DONE = 2

/**
 * The way of water over a bed. The front crosses a triangle as a straight line, so it stays straight in a channel,
 * bends round corners and stones, and spreads from a gap in circles. Built once; asking again costs a few
 * milliseconds for ten thousand corners and leaves nothing behind.
 */
export class Spread {
  /** Corners of the bed. */
  readonly count: number
  /** Triangles round every corner: where its row begins in `around`, and there three times the triangle plus which of its corners it is. */
  private readonly first: Uint32Array
  private readonly around: Uint32Array
  private readonly state: Uint8Array
  private readonly queue = new Queue()
  private readonly stack: number[] = []
  private readonly leaps = new Map<number, Array<readonly [number, number]>>()

  constructor(readonly bed: Bed) {
    const { faces, leaps } = bed
    const n = (this.count = bed.at.length / 3)
    this.first = new Uint32Array(n + 1)
    this.around = new Uint32Array(faces.length)
    this.state = new Uint8Array(n)
    for (const v of faces) this.first[v + 1] = (this.first[v + 1] as number) + 1
    for (let v = 0; v < n; v++) this.first[v + 1] = (this.first[v + 1] as number) + (this.first[v] as number)
    const next = this.first.slice()
    faces.forEach((v, i) => {
      const k = next[v] as number
      this.around[k] = i
      next[v] = k + 1
    })
    for (const [from, to, metres] of leaps) {
      const list = this.leaps.get(from)
      if (list) list.push([to, metres])
      else this.leaps.set(from, [[to, metres]])
    }
  }

  /**
   * Works out anew when the water comes to every corner that is still dry at `now`; it goes on from the wet ones and
   * begins at `seeds`. To a corner that is `shut` it comes, but not past it. With `fed` only wet corners marked there
   * count as a beginning.
   */
  solve(comes: Float32Array, now: number, seeds: Iterable<number>, shut: Uint8Array, fed?: Uint8Array): void {
    const { state, queue, count } = this
    queue.size = 0
    for (let v = 0; v < count; v++) {
      if ((comes[v] as number) <= now) state[v] = WET
      else {
        state[v] = OPEN
        comes[v] = NEVER
      }
    }
    for (let v = 0; v < count; v++) if (state[v] === WET && (!fed || fed[v]) && this.bordersDry(v)) queue.push(comes[v] as number, v)
    for (const v of seeds) {
      if (state[v] !== OPEN) continue
      comes[v] = now
      queue.push(now, v)
    }
    while (queue.size > 0) {
      const v = queue.pop()
      if (state[v] === DONE) continue
      state[v] = DONE
      if (!shut[v]) this.pass(comes, now, v, shut)
    }
  }

  /** Marks all wet corners to which water gets from `seeds` without passing one that is shut. */
  feed(fed: Uint8Array, comes: Float32Array, now: number, seeds: Iterable<number>, shut: Uint8Array): void {
    const { stack, first, around } = this
    const { faces } = this.bed
    fed.fill(0)
    stack.length = 0
    const mark = (v: number): void => {
      if (fed[v] || (comes[v] as number) > now) return
      fed[v] = 1
      stack.push(v)
    }
    for (const v of seeds) mark(v)
    for (let v = stack.pop(); v !== undefined; v = stack.pop()) {
      if (shut[v]) continue
      for (let k = first[v] as number; k < (first[v + 1] as number); k++) {
        const base = (around[k] as number) - ((around[k] as number) % 3)
        for (let c = 0; c < 3; c++) mark(faces[base + c] as number)
      }
      for (const [to] of this.leaps.get(v) ?? []) mark(to)
    }
  }

  private bordersDry(v: number): boolean {
    const { first, around, state } = this
    const { faces } = this.bed
    for (let k = first[v] as number; k < (first[v + 1] as number); k++) {
      const base = (around[k] as number) - ((around[k] as number) % 3)
      for (let c = 0; c < 3; c++) if (state[faces[base + c] as number] === OPEN) return true
    }
    for (const [to] of this.leaps.get(v) ?? []) if (state[to] === OPEN) return true
    return false
  }

  /** The water has come to a corner and goes on to those around it. */
  private pass(comes: Float32Array, now: number, v: number, shut: Uint8Array): void {
    const { first, around } = this
    const { faces, pause } = this.bed
    for (let k = first[v] as number; k < (first[v + 1] as number); k++) {
      const i = around[k] as number
      const base = i - (i % 3)
      const a = faces[base + ((i + 1) % 3)] as number
      const b = faces[base + ((i + 2) % 3)] as number
      this.reach(comes, now, v, b, a, shut)
      this.reach(comes, now, v, a, b, shut)
    }
    for (const [to, metres] of this.leaps.get(v) ?? []) this.arrive(comes, now, to, (comes[v] as number) + metres + (pause[to] as number) + this.filling(v, to))
  }

  /** Water runs out of a basin only when that is full. */
  private filling(from: number, to: number): number {
    const { fill } = this.bed
    return (fill[to] as number) > 0 ? 0 : (fill[from] as number)
  }

  private arrive(comes: Float32Array, now: number, v: number, at: number): void {
    if (this.state[v] !== OPEN) return
    const when = Math.max(at, now)
    if (when >= (comes[v] as number)) return
    comes[v] = when
    this.queue.push(when, v)
  }

  /** When the water comes to c from a, or as a straight front from a and b together. */
  private reach(comes: Float32Array, now: number, a: number, b: number, c: number, shut: Uint8Array): void {
    if (this.state[c] !== OPEN) return
    const { at, drag, pause } = this.bed
    const cx = at[c * 3] as number
    const cy = at[c * 3 + 1] as number
    const cz = at[c * 3 + 2] as number
    const ax = (at[a * 3] as number) - cx
    const ay = (at[a * 3 + 1] as number) - cy
    const az = (at[a * 3 + 2] as number) - cz
    const ta = comes[a] as number
    const aa = ax * ax + ay * ay + az * az
    const far = Math.sqrt(aa)
    let when = ta + far * ((drag[a] as number) + (drag[c] as number)) * 0.5 * slope(far > 0 ? -ay / far : 0)
    if (this.state[b] === DONE && !shut[b]) {
      const bx = (at[b * 3] as number) - cx
      const by = (at[b * 3 + 1] as number) - cy
      const bz = (at[b * 3 + 2] as number) - cz
      const tb = comes[b] as number
      const bb = bx * bx + by * by + bz * bz
      const ab = ax * bx + ay * by + az * bz
      const det = aa * bb - ab * ab
      if (det > 1e-9) {
        const middle = Math.sqrt((ax + bx) ** 2 + (ay + by) ** 2 + (az + bz) ** 2) / 2
        const slow = (((drag[a] as number) + (drag[b] as number) + (drag[c] as number)) / 3) * slope(middle > 0 ? -(ay + by) / 2 / middle : 0)
        const q11 = bb / det
        const q22 = aa / det
        const q12 = -ab / det
        const alpha = q11 + 2 * q12 + q22
        const beta = q11 * ta + q12 * (ta + tb) + q22 * tb
        const gamma = q11 * ta * ta + 2 * q12 * ta * tb + q22 * tb * tb - slow * slow
        const root = beta * beta - alpha * gamma
        if (root >= 0) {
          const t = (beta + Math.sqrt(root)) / alpha
          // Only a front that comes from inside the triangle has crossed it.
          if (q11 * (ta - t) + q12 * (tb - t) < 0 && q12 * (ta - t) + q22 * (tb - t) < 0) when = Math.min(when, t)
        }
      }
    }
    this.arrive(comes, now, c, when + (pause[c] as number) + this.filling(a, c))
  }
}

/** How much longer a metre takes that rises by `rise` of its length. */
function slope(rise: number): number {
  return rise > 0 ? 1 + CLIMB * rise : 1 / (1 - SLIDE * rise)
}
