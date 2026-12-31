import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'

/** Corners of a thing and the triangles they make. */
export interface Shape {
  /** x, y and z of every corner in the axes of the thing. */
  readonly position: Float32Array
  /** Direction of every corner in four bytes, the last one spare. */
  readonly normal: Int8Array
  /** Colour of every corner in four bytes, the last one spare. */
  readonly color: Uint8Array
  /** Number of the part a corner belongs to. */
  readonly part: Float32Array
  /** For things that bend: three numbers that tell which bones a corner follows. Corners that follow the same ones have the same numbers. */
  readonly pull: Float32Array | null
  /** Three corners for every triangle. */
  readonly index: Uint32Array
  /** Metres in one unit of its axes. */
  readonly scale: number
}

/** The same thing in fewer and fewer triangles. All lists are made of the corners the thing has already. */
export interface Carving {
  /** Every triangle as it was; only corners that are alike have become one, so that the graphics card works each out once. */
  readonly whole: Uint32Array
  /** For the eye, one list for every entry of OFF.seen: outlines, parts and colours keep their places. */
  readonly seen: readonly Uint32Array[]
  /** For shadow maps, one list for every entry of OFF.shade: they know nothing but outlines. */
  readonly shade: readonly Uint32Array[]
}

/** How far a simpler shape may lie from the thing itself, metres. */
export const OFF = { seen: [0.02, 0.06, 0.2], shade: [0.02, 0.08] } as const

/** Corners closer together than this are one, in units of the thing. */
const GRID = 1e-4
/** Directions and colours that differ by less than this are the same, of 127 and 255. */
const ALIKE = { normal: 3, color: 2 }
/** How much a wrong direction, a wrong colour and a corner at the wrong bone count against a wrong place. Lighter directions make stains on flat walls. */
const WEIGHTS = { normal: 0.35, color: 1, pull: 1 }
/** A body that would keep less of its surface than this melts away. A line may not get thinner; the bits that people, beasts and shadows consist of may. */
const KEEP = { line: 0.9, bit: 0.65 }
/** Whatever is so many errors long is a line to the eye: that is twelve pixels. */
const LONG = 25
/** Only what is shorter than the error, or thinner than this share of it, may go altogether: that is a sixth of a pixel. */
const THIN = 0.35
/** What melts is carved more gently, with these shares of the error. */
const GENTLY = [1, 0.6, 0.36]
/** meshoptimizer: this corner lies where two colours or two parts meet. */
const PROTECT = 2

/** Carves simpler shapes out of a thing. Takes many milliseconds for a large one, so it belongs into a worker. */
export async function carve(shape: Shape): Promise<Carving> {
  await MeshoptSimplifier.ready
  const { normal, color, part, pull, index, scale } = shape
  const position = shape.position.map((x) => Math.round(x / GRID) * GRID)
  const count = part.length
  const near = (list: ArrayLike<number>, wide: number, a: number, b: number, by: number): boolean => {
    for (let k = 0; k < 3; k++) if (Math.abs((list[a * wide + k] as number) - (list[b * wide + k] as number)) > by) return false
    return true
  }
  const here = (a: number, b: number): boolean => near(position, 3, a, b, GRID / 2) && (!pull || near(pull, 3, a, b, 1e-3))
  const dyed = (a: number, b: number): boolean => part[a] === part[b] && near(color, 4, a, b, ALIKE.color)
  const place = unite(position, here)
  const first = unite(position, (a, b) => here(a, b) && dyed(a, b) && near(normal, 4, a, b, ALIKE.normal))

  // Where colours or parts meet, the ink draws a line or the eye sees an edge: neither may wander off.
  const guard = new Uint8Array(count)
  for (let i = 0; i < count; i++) if (!dyed(i, place[i] as number)) guard[place[i] as number] = PROTECT
  for (let i = 0; i < count; i++) guard[i] = guard[place[i] as number] as number

  const wide = pull ? 9 : 6
  const traits = new Float32Array(count * wide)
  for (let i = 0; i < count; i++) {
    for (let k = 0; k < 3; k++) {
      traits[i * wide + k] = (normal[i * 4 + k] as number) / 127
      traits[i * wide + 3 + k] = (color[i * 4 + k] as number) / 255
      if (pull) traits[i * wide + 6 + k] = pull[i * 3 + k] as number
    }
  }
  const three = (weight: number): number[] => [weight / scale, weight / scale, weight / scale]
  const weights = [...three(WEIGHTS.normal), ...three(WEIGHTS.color), ...(pull ? three(WEIGHTS.pull) : [])]

  const whole = index.map((i) => first[i] as number)
  const seen = new Bodies(sound(whole), place, position)
  // Light does not care which side of a leaf it meets.
  const flat = sound(index.map((i) => place[i] as number))
  const twins = twinsOf(flat, place)
  const shade = new Bodies(pick(flat, (t) => (twins[t / 3] as number) < t / 3), place, position)
  return {
    whole,
    seen: seen.descend(OFF.seen, scale, pull ? KEEP.bit : KEEP.line, (list, off) => MeshoptSimplifier.simplifyWithAttributes(list, seen.apart, 3, traits, wide, weights, guard, 0, off, ['ErrorAbsolute', 'Permissive', 'Sparse'])[0]),
    shade: shade.descend(OFF.shade, scale, KEEP.bit, (list, off) =>
      pull
        ? MeshoptSimplifier.simplifyWithAttributes(list, shade.apart, 3, pull, 3, three(WEIGHTS.pull), null, 0, off, ['ErrorAbsolute', 'Sparse'])[0]
        : MeshoptSimplifier.simplify(list, shade.apart, 3, 0, off, ['ErrorAbsolute', 'Sparse'])[0],
    ),
  }
}

/** For every corner the first one that is the same. */
function unite(position: Float32Array, same: (a: number, b: number) => boolean): Uint32Array {
  const count = position.length / 3
  let size = 16
  while (size < count * 2) size *= 2
  const table = new Int32Array(size).fill(-1)
  const first = new Uint32Array(count)
  for (let i = 0; i < count; i++) {
    let hash = 0
    for (let k = 0; k < 3; k++) hash = Math.imul(hash ^ Math.round((position[i * 3 + k] as number) / GRID), 0x9e3779b1) ^ (hash >>> 15)
    for (let at = hash & (size - 1); ; at = (at + 1) & (size - 1)) {
      const known = table[at] as number
      if (known >= 0 && !same(known, i)) continue
      if (known < 0) table[at] = i
      first[i] = known < 0 ? i : known
      break
    }
  }
  return first
}

/** Triangles with three different corners. */
function sound(list: Uint32Array): Uint32Array {
  return pick(list, (t) => list[t] !== list[t + 1] && list[t + 1] !== list[t + 2] && list[t + 2] !== list[t])
}

/** The triangles that are wanted; `t` is the first of three corners. */
function pick(list: Uint32Array, wanted: (t: number) => boolean): Uint32Array {
  const out = new Uint32Array(list.length)
  let n = 0
  for (let t = 0; t < list.length; t += 3) {
    if (!wanted(t)) continue
    for (let k = 0; k < 3; k++) out[n++] = list[t + k] as number
  }
  return out.slice(0, n)
}

/** For every triangle another one in the same place, such as the underside of a leaf, or -1. */
function twinsOf(list: Uint32Array, place: Uint32Array): Int32Array {
  const twins = new Int32Array(list.length / 3).fill(-1)
  const alone = new Map<number, number>()
  const { length: count } = place
  for (let t = 0; t < twins.length; t++) {
    const [a, b, c] = [place[list[t * 3] as number] as number, place[list[t * 3 + 1] as number] as number, place[list[t * 3 + 2] as number] as number]
    const low = Math.min(a, b, c)
    const high = Math.max(a, b, c)
    const key = (low * count + (a + b + c - low - high)) * count + high
    const other = alone.get(key)
    if (other === undefined) {
      alone.set(key, t)
      continue
    }
    alone.delete(key)
    twins[t] = other
    twins[other] = t
  }
  return twins
}

/** The separate bodies a thing consists of: a pole, a step, one side of a leaf. */
class Bodies {
  /** The corners, every body moved a little. In one place with another body they would be taken for the same one, and neither could be carved. */
  readonly apart: Float32Array
  /** For every corner the number of its body. */
  private readonly of: Uint32Array
  private readonly surface: Float64Array
  /** Length of a body from end to end. */
  private readonly length: Float64Array

  constructor(
    private readonly list: Uint32Array,
    place: Uint32Array,
    private readonly position: Float32Array,
  ) {
    const count = place.length
    const triangles = list.length / 3
    const parent = Uint32Array.from({ length: triangles }, (_, t) => t)
    const root = (t: number): number => {
      let at = t
      while (parent[at] !== at) at = parent[at] = parent[parent[at] as number] as number
      return at
    }
    const at = (t: number, k: number): number => place[list[t * 3 + (k % 3)] as number] as number
    const twins = twinsOf(list, place)
    const leaf = new Uint8Array(count)
    for (let t = 0; t < triangles; t++) if ((twins[t] as number) >= 0) for (let k = 0; k < 3; k++) leaf[at(t, k)] = 1
    // What shares a place is one body, except for the two sides of a leaf: each of them holds together along its edges.
    const holder = new Int32Array(count).fill(-1)
    const edges = new Map<number, number[]>()
    for (let t = 0; t < triangles; t++) {
      for (let k = 0; k < 3; k++) {
        const [a, b] = [at(t, k), at(t, k + 1)]
        const key = leaf[a] ? (list[t * 3 + k] as number) : a
        if ((holder[key] as number) >= 0) parent[root(t)] = root(holder[key] as number)
        else holder[key] = t
        if (!leaf[a] || !leaf[b]) continue
        for (const other of edges.get(b * count + a) ?? []) if (other !== twins[t]) parent[root(t)] = root(other)
        const same = edges.get(a * count + b)
        if (same) same.push(t)
        else edges.set(a * count + b, [t])
      }
    }
    this.of = new Uint32Array(count)
    const numbers = new Map<number, number>()
    for (let t = 0; t < triangles; t++) {
      const body = numbers.get(root(t)) ?? numbers.size
      numbers.set(root(t), body)
      for (let k = 0; k < 3; k++) this.of[list[t * 3 + k] as number] = body
    }
    this.surface = this.measure(list, numbers.size)
    const low = new Float32Array(numbers.size * 3).fill(Number.POSITIVE_INFINITY)
    const high = new Float32Array(numbers.size * 3).fill(Number.NEGATIVE_INFINITY)
    this.apart = position.slice()
    for (const i of list) {
      const body = this.of[i] as number
      for (let k = 0; k < 3; k++) {
        const x = position[i * 3 + k] as number
        low[body * 3 + k] = Math.min(low[body * 3 + k] as number, x)
        high[body * 3 + k] = Math.max(high[body * 3 + k] as number, x)
        this.apart[i * 3 + k] = x + ((body * (0.618 + 0.137 * k)) % 1) * GRID * 500
      }
    }
    this.length = Float64Array.from({ length: numbers.size }, (_, b) => Math.hypot(...[0, 1, 2].map((k) => (high[b * 3 + k] as number) - (low[b * 3 + k] as number))))
  }

  /** Carves step by step. What melts even when it is carved gently stays as it was one step before. */
  descend(offs: readonly number[], scale: number, keep: number, simpler: (list: Uint32Array, off: number) => Uint32Array): Uint32Array[] {
    let before = this.list
    return offs.map((metres) => {
      const off = metres / scale
      const done: Uint32Array[] = []
      let rest = this.list
      for (const share of GENTLY) {
        const after = simpler(rest, off * share)
        const left = this.measure(after, this.surface.length)
        const melts = left.map((now, body) => {
          const [surface, length] = [this.surface[body] as number, this.length[body] as number]
          return Number(now < (length > LONG * off ? KEEP.line : keep) * surface && length > off && surface / (Math.PI * length) > THIN * off)
        })
        done.push(pick(after, (t) => melts[this.of[after[t] as number] as number] === 0))
        const all = rest
        rest = pick(all, (t) => melts[this.of[all[t] as number] as number] === 1)
        if (rest.length === 0) break
      }
      const stays = new Set(rest.map((i) => this.of[i] as number))
      done.push(pick(before, (t) => stays.has(this.of[before[t] as number] as number)))
      before = new Uint32Array(done.reduce((sum, list) => sum + list.length, 0))
      let at = 0
      for (const list of done) {
        before.set(list, at)
        at += list.length
      }
      return before
    })
  }

  /** Surface of every body in a list of triangles. */
  private measure(list: Uint32Array, bodies: number): Float64Array {
    const { position, of } = this
    const sum = new Float64Array(bodies)
    const at = (i: number, k: number): number => position[(list[i] as number) * 3 + k] as number
    for (let t = 0; t < list.length; t += 3) {
      const [ax, ay, az] = [at(t + 1, 0) - at(t, 0), at(t + 1, 1) - at(t, 1), at(t + 1, 2) - at(t, 2)]
      const [bx, by, bz] = [at(t + 2, 0) - at(t, 0), at(t + 2, 1) - at(t, 1), at(t + 2, 2) - at(t, 2)]
      const body = of[list[t] as number] as number
      sum[body] = (sum[body] as number) + Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) / 2
    }
    return sum
  }
}
