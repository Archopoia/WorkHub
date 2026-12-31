import type { Rng } from '@/core/rng'
import { DARK, ease, Filter, finish, hertz, lay, MELLOW, mix, pink, swell, take, tape, wander, type Take } from './dsp'

/** Living things and rare voices of the land. Each call is baked anew, so none is ever heard twice. */

const TURN = Math.PI * 2

/** One syllable of a bird: a whistled line from pitch to pitch. */
interface Syllable {
  at: number
  length: number
  from: number
  to: number
  /** Extra height in the middle, as a share of the pitch. */
  arch?: number
  force: number
  /** Flutters per second. */
  flutter?: number
}

function whistle(out: Float32Array, rate: number, rng: Rng, s: Syllable, husk = 0): void {
  const from = Math.round(s.at * rate)
  const n = Math.round(s.length * rate)
  const breath = pink(rng)
  const throat = new Filter('band', rate, s.from, 5)
  let phase = 0
  for (let i = 0; i < n && from + i < out.length; i++) {
    const x = i / n
    const hz = s.from * (s.to / s.from) ** ease(0, 1, x) * (1 + (s.arch ?? 0) * Math.sin(Math.PI * x)) * (1 + (s.flutter ? 0.035 * Math.sin((TURN * s.flutter * i) / rate) : 0))
    phase += hz / rate
    const level = s.force * Math.sin(Math.PI * x ** 0.7) ** 1.3
    const a = TURN * phase
    out[from + i] = (out[from + i] as number) + level * (Math.sin(a) + 0.09 * Math.sin(2 * a) + 0.03 * Math.sin(3 * a) + (husk ? husk * throat.run(breath()) : 0))
  }
}

/** Who sings where the land is green; only the owl does so at night. */
export const BIRDS = ['fluter', 'warbler', 'dove', 'hoopoe', 'swift', 'owl'] as const
export type Bird = (typeof BIRDS)[number]

/** Notes shared by all regions, high up where birds sing. */
const PERCH = [81, 83, 86, 88, 93, 95]

const SONGS: Record<Bird, (out: Float32Array, rate: number, rng: Rng) => void> = {
  // Slow clear notes with a careless twitter at the end.
  fluter(out, rate, rng) {
    let at = 0.02
    let k = rng.int(1, 3)
    for (let i = rng.int(2, 4); i > 0; i--) {
      const next = Math.max(0, Math.min(PERCH.length - 1, k + rng.pick([-2, -1, 1, 2])))
      const length = rng.range(0.16, 0.34)
      whistle(out, rate, rng, { at, length, from: hertz(PERCH[k] as number), to: hertz(rng.chance(0.35) ? (PERCH[next] as number) : (PERCH[k] as number)), arch: rng.range(-0.015, 0.02), force: rng.range(0.7, 1) }, 0.1)
      at += length + rng.range(0.02, 0.09)
      k = next
    }
    for (let i = rng.int(2, 5); i > 0; i--) {
      whistle(out, rate, rng, { at, length: 0.05, from: rng.range(2900, 4300), to: rng.range(2400, 5200), force: rng.range(0.2, 0.42) })
      at += rng.range(0.055, 0.085)
    }
  },
  // A run of quick falling notes that slows down.
  warbler(out, rate, rng) {
    const n = rng.int(7, 14)
    const top = rng.range(4300, 5200)
    let at = 0.02
    for (let i = 0; i < n; i++) {
      const hz = top * (1 - (0.34 * i) / n)
      whistle(out, rate, rng, { at, length: 0.052, from: hz * 1.16, to: hz * 0.86, force: 0.4 + 0.6 * Math.sin((Math.PI * (i + 0.6)) / n) })
      at += 0.062 + 0.055 * (i / n)
    }
  },
  // Hoo-HOO-hoo, all breath.
  dove(out, rate, rng) {
    const hz = rng.range(410, 480)
    const beat = [0.22, 0.42, 0.3]
    let at = 0.02
    beat.forEach((length, i) => {
      whistle(out, rate, rng, { at, length, from: hz * [1, 1.12, 0.98][i]!, to: hz * [1.06, 1.08, 0.92][i]!, arch: 0.02, force: [0.6, 1, 0.7][i]!, flutter: i === 1 ? 22 : 0 }, 0.5)
      at += length + [0.05, 0.13, 0][i]!
    })
  },
  // Three round knocks on an empty gourd.
  hoopoe(out, rate, rng) {
    const hz = rng.range(520, 590)
    const n = rng.int(3, 4)
    for (let i = 0; i < n; i++) whistle(out, rate, rng, { at: 0.02 + i * 0.185, length: 0.115, from: hz * 0.97, to: hz, arch: 0.03, force: i === 0 ? 0.8 : 1 }, 0.22)
  },
  // High quick chatter passing by.
  swift(out, rate, rng) {
    let at = 0.02
    for (let i = rng.int(5, 9); i > 0; i--) {
      whistle(out, rate, rng, { at, length: rng.range(0.035, 0.07), from: rng.range(5200, 6900), to: rng.range(4600, 6200), arch: rng.range(-0.05, 0.08), force: rng.range(0.4, 1), flutter: 95 })
      at += rng.range(0.055, 0.12)
    }
  },
  // The night's single soft note, asked two or three times.
  owl(out, rate, rng) {
    const hz = hertz(rng.pick([86, 88]))
    const n = rng.int(2, 3)
    for (let i = 0; i < n; i++) whistle(out, rate, rng, { at: 0.02 + i * 1.9, length: 0.27, from: hz * 1.015, to: hz * 0.93, arch: 0.02, force: 1 - i * 0.12 }, 0.16)
  },
}

/** A short song or call of one bird. */
export function birdsong({ bird }: { bird: Bird }, rng: Rng): Take {
  const out = tape(MELLOW, bird === 'owl' ? 4.4 : 2.3)
  SONGS[bird](out, MELLOW, rng)
  return take(MELLOW, finish(out, MELLOW, 1, 0.004, 0.05))
}

/** Dunes that sing: sand sliding far away sets the whole slope humming. */
export function dune(_: object, rng: Rng): Take {
  const rate = DARK
  const seconds = 13
  const out = tape(rate, seconds)
  const hz = rng.pick([73.4, 82.4, 98])
  const sway = wander(rng, rate, 0.7)
  const grit = wander(rng, rate, 5)
  let phase = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / rate
    phase += (hz * (1 + 0.006 * sway())) / rate
    const a = TURN * phase
    const level = ease(0, 5, t) * (1 - ease(6.5, 12.6, t)) * (0.86 + 0.14 * grit())
    out[i] = level * (Math.sin(a) + 0.5 * Math.sin(2 * a + 0.6) + 0.26 * Math.sin(3 * a + 1.9) + 0.11 * Math.sin(4 * a) + 0.05 * Math.sin(5 * a))
  }
  const slide = pink(rng)
  const band = new Filter('band', rate, 520, 0.6)
  for (let i = 0; i < out.length; i++) out[i] = (out[i] as number) + band.run(slide()) * 0.5 * ease(0, 4, i / rate) * (1 - ease(6, 12.4, i / rate))
  return take(rate, finish(out, rate, 1, 0.5, 1))
}

/** Thunder without rain, rolling around the horizon. */
export function thunder(_: object, rng: Rng): Take {
  const rate = DARK
  const seconds = 8
  const out = tape(rate, seconds)
  const claps = Array.from({ length: rng.int(6, 9) }, (_, i) => ({ at: 0.08 + (i ? rng.next() ** 1.4 * 4 : 0), force: i ? rng.range(0.3, 0.9) : 1, fall: rng.range(0.22, 1), far: i ? rng.range(0.25, 1) : 0 }))
  for (const c of claps) {
    const roll = tape(rate, seconds - c.at)
    const hiss = pink(rng)
    // Near claps still have an edge; far ones are only weight.
    const deep = new Filter('low', rate, mix(210, 95, c.far), 0.6)
    const middle = new Filter('band', rate, mix(420, 190, c.far), 0.5)
    const shake = wander(rng, rate, 11)
    for (let i = 0; i < roll.length; i++) {
      const t = i / rate
      const n = hiss()
      const tremble = 0.6 + 0.4 * shake()
      roll[i] = (deep.run(n) * swell(t, 0.05, c.fall) + middle.run(n) * mix(1.5, 0.7, c.far) * swell(t, mix(0.012, 0.09, c.far), c.fall * 0.5)) * tremble
    }
    lay(out, rate, c.at, roll, c.force)
  }
  return take(rate, finish(out, rate, 1, 0.02, 1.5, 34))
}
