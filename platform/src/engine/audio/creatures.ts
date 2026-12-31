import type { Rng } from '@/core/rng'
import { balance, BRIGHT, bump, contour, DARK, ease, Filter, finish, grains, hertz, lay, MELLOW, mix, pink, strike, swell, take, tape, wander, wave, type Take } from './dsp'
import { body, MATTER } from './matter'
import { utter } from './voice'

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
    const hz = hertz(rng.pick([69, 74]))
    const beat = [0.22, 0.42, 0.3]
    let at = 0.02
    beat.forEach((length, i) => {
      whistle(out, rate, rng, { at, length, from: hz * [1, 1.12, 0.98][i]!, to: hz * [1.06, 1.08, 0.92][i]!, arch: 0.02, force: [0.6, 1, 0.7][i]!, flutter: i === 1 ? 22 : 0 }, 0.5)
      at += length + [0.05, 0.13, 0][i]!
    })
  },
  // Three round knocks on an empty gourd.
  hoopoe(out, rate, rng) {
    const hz = hertz(rng.pick([71, 74]))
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
  const hz = hertz(rng.pick([38, 40, 45]))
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

/** One of the flock says that it is there: a nasal start, then the shake every goat has in its voice. */
export function bleat(_: object, rng: Rng): Take {
  const rate = MELLOW
  const length = rng.range(0.42, 0.72)
  const own = rng.range(300, 430)
  const quake = rng.range(8.5, 11.5)
  const small = rng.range(0.95, 1.18)
  const force = contour([[0, 0], [0.03, 0.4], [0.075, 0.45], [0.12, 1], [length * 0.7, 0.8], [length, 0]])
  const out = utter(rng, rate, {
    seconds: length + 0.12,
    folds: wave((h) => h ** -0.85, 24, null),
    hz: (t) => own * (1 + 0.16 * bump(t, length * 0.3, length * 0.24) - 0.12 * ease(length * 0.6, length, t)) * (1 + 0.035 * Math.sin(TURN * quake * t)),
    voice: (t) => force(t) * (1 - 0.6 * ease(0.1, 0.2, t) * (0.5 + 0.5 * Math.sin(TURN * quake * t + 1.2))),
    air: (t) => 0.14 * force(t),
    mouth: (t) => {
      const open = ease(0.06, 0.13, t)
      return [[mix(300, 690, open) * small, 120], [mix(1150, 1720, open) * small, 170], [2650 * small, 240], [3700, 320]]
    },
  })
  return take(rate, balance(finish(out, rate, 1, 0.006, 0.08, 120), rate, 0.2))
}

/** A string of geese far up: every one of them breaks its voice, none of them at the same time. */
export function geese(_: object, rng: Rng): Take {
  const rate = MELLOW
  const seconds = 2.9
  const out = tape(rate, seconds)
  const flock = Array.from({ length: 4 }, () => ({ hz: rng.range(300, 390), force: rng.range(0.45, 1), next: rng.range(0, 0.4) }))
  for (const goose of flock) {
    for (let at = goose.next + 0.02; at < seconds - 0.4; at += rng.range(0.34, 0.95)) {
      const length = rng.range(0.15, 0.25)
      const own = goose.hz * rng.range(0.96, 1.04)
      const force = contour([[0, 0], [0.02, 0.8], [length * 0.45, 1], [length, 0]])
      lay(out, rate, at, utter(rng, rate, {
        seconds: length + 0.05,
        folds: wave((h) => h ** -0.6, 16, null),
        hz: (t) => own * mix(1, 1.62, ease(length * 0.18, length * 0.34, t)) * (1 - 0.12 * ease(length * 0.5, length, t)),
        voice: force,
        air: (t) => 0.1 * force(t),
        mouth: () => [[980, 160], [1850, 210], [2900, 280]],
      }), goose.force * (0.5 + 0.5 * Math.sin((Math.PI * at) / seconds)))
    }
  }
  new Filter('low', rate, 3400).over(out)
  return take(rate, balance(finish(out, rate, 1, 0.01, 0.2, 160), rate, 0.2))
}

/** Something very large asleep: the air rattles in and is let go with a sigh. */
export function snore(_: object, rng: Rng): Take {
  const rate = MELLOW
  const seconds = 2.7
  const pace = rng.range(24, 29)
  const inward = contour([[0, 0], [0.16, 0.5], [0.75, 1], [1.08, 0.7], [1.2, 0]])
  const outward = contour([[1.3, 0], [1.6, 0.6], [2.1, 0.35], [seconds, 0]])
  const loose = wander(rng, rate, 9)
  const out = utter(rng, rate, {
    seconds,
    folds: wave((h) => h ** -0.7, 40, null),
    // So slow that one hears every single flap of it.
    hz: (t) => pace * (1 + 0.25 * ease(0, 1, t)) * (1 + 0.16 * loose()),
    voice: (t) => 1.6 * inward(t),
    air: (t) => 0.2 * inward(t) + 0.32 * (t < 1.3 ? 0 : outward(t)),
    mouth: (t) => [[t < 1.25 ? 340 : 480, 110], [t < 1.25 ? 980 : 1250, 200], [2150, 300]],
  })
  new Filter('low', rate, 2600).over(out)
  return take(rate, balance(finish(out, rate, 1, 0.03, 0.4, 45), rate, 0.2))
}

/** A breath held back too long, and everything it sends flying. */
export function sneeze(_: object, rng: Rng): Take {
  const rate = MELLOW
  const burst = rng.range(0.3, 0.38)
  const own = rng.range(230, 290)
  const out = utter(rng, rate, {
    seconds: burst + 0.62,
    folds: wave((h) => h ** -1, 22, null),
    hz: (t) => own * (t < burst ? 1 + 0.3 * ease(0, burst, t) : 1.5 - 0.7 * ease(burst, burst + 0.24, t)),
    voice: (t) => 0.3 * bump(t, burst * 0.55, 0.07) + 0.8 * swell(t - burst, 0.004, 0.07),
    air: (t) => 0.3 * ease(0, burst * 0.8, t) * (1 - ease(burst - 0.03, burst - 0.005, t)) + 1.5 * swell(t - burst, 0.003, 0.075),
    mouth: (t) => (t < burst ? [[620, 160], [1500, 220], [2600, 300]] : [[mix(420, 300, ease(burst, burst + 0.2, t)), 160], [1750, 260], [3100, 420]]),
  })
  lay(out, rate, burst, breezeAt(rng, rate, 0.5, 2300, (t) => swell(t, 0.003, 0.06)), 0.9)
  return take(rate, balance(finish(out, rate, 1, 0.02, 0.2, 90), rate, 0.2))
}

/** A small bird takes off: soft quick strokes that hurry away. */
export function wings(_: object, rng: Rng): Take {
  const rate = MELLOW
  const seconds = 0.78
  const out = tape(rate, seconds)
  let at = 0.012
  let gap = rng.range(0.082, 0.094)
  for (let k = 0; k < 7; k++) {
    const force = (k === 0 ? 0.8 : 1) * (1 - k * 0.1) * rng.range(0.85, 1)
    lay(out, rate, at - 0.01, breezeAt(rng, rate, 0.09, rng.range(520, 760), (t) => bump(t, 0.022, t < 0.022 ? 0.007 : 0.014)), force)
    lay(out, rate, at - 0.01, breezeAt(rng, rate, 0.09, rng.range(1700, 2400), (t) => bump(t, 0.03, 0.009)), 0.34 * force)
    at += gap
    gap *= 0.965
  }
  return take(rate, balance(finish(out, rate, 1, 0.003, 0.12, 90), rate, 0.2))
}

/** A cloven hoof on stone or baked clay: two small toes, the second a moment after the first. */
export function hoof(_: object, rng: Rng): Take {
  const out = tape(BRIGHT, 0.16)
  const own = rng.range(760, 1080)
  const late = rng.range(0.009, 0.016)
  for (const [at, up, force] of [[0.004, 1, 1], [0.004 + late, 1.14, 0.55]] as const) {
    strike(out, BRIGHT, at, body(MATTER.wood, own * up, rng, 0.05, 0.42), 0.0004, 0.8 * force)
    strike(out, BRIGHT, at, body(MATTER.stone, own * 1.9 * up, rng, 0.09, 0.8), 0.0002, 0.3 * force)
  }
  strike(out, BRIGHT, 0.004, [{ hz: rng.range(150, 190), ring: 0.05, gain: 1 }], 0.003, 0.3)
  grains(out, BRIGHT, rng, (t) => 700 * bump(t, late + 0.014, 0.01), 700, { low: 1300, high: 5200, short: 0.0004, long: 0.0018, gain: 0.2, spread: 2 })
  return take(BRIGHT, balance(finish(out, BRIGHT, 1, 0.001, 0.05), BRIGHT, 0.2))
}

/** Feathered air at any rate. */
function breezeAt(rng: Rng, rate: number, seconds: number, hz: number, envelope: (t: number) => number): Float32Array {
  const out = tape(rate, seconds)
  const hiss = pink(rng)
  const band = new Filter('band', rate, hz, 0.75)
  for (let i = 0; i < out.length; i++) out[i] = band.run(hiss()) * envelope(i / rate)
  return out
}
