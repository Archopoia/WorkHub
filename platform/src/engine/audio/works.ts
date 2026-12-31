import type { Rng } from '@/core/rng'
import { balance, BRIGHT, bump, contour, ease, Filter, finish, grains, hertz, lay, MELLOW, mix, pink, readWave, shape, strike, swell, take, tape, wander, wave, type Mode, type Take } from './dsp'
import { groan } from './hands'
import { body, doubled, MATTER } from './matter'
import { breeze } from './steps'

/** What people build, and what the wind does to it. */

const R = BRIGHT
const TURN = Math.PI * 2

/** Hollow cane: a clear short tok, one of the friendliest noises there is. */
function cane(hz: number): Mode[] {
  return [{ hz, ring: 0.07, gain: 1 }, { hz: hz * 2.63, ring: 0.034, gain: 0.55 }, { hz: hz * 4.9, ring: 0.016, gain: 0.3 }, { hz: hz * 0.5, ring: 0.05, gain: 0.3 }]
}

/** One dry surface turning on another: a thin voice that slips from pitch to pitch and never quite holds it. */
function rub(rng: Rng, seconds: number, hz: (t: number) => number, press: (t: number) => number, rough: number): Float32Array {
  const out = tape(R, seconds)
  const thread = wave((h) => h ** -1.15 * (h % 2 ? 1 : 0.7), 9, null)
  const slip = wander(rng, R, 46)
  const catches = wander(rng, R, 73)
  let phase = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / R
    phase += (hz(t) * (1 + rough * 0.05 * slip())) / R
    phase -= Math.floor(phase)
    out[i] = readWave(thread, phase) * press(t) * (1 - rough * (0.5 + 0.5 * catches()))
  }
  new Filter('low', R, 4200).over(out)
  return out
}

/** A small gate of canes swings on its thong and falls shut. */
export function wicket(_: object, rng: Rng): Take {
  const out = tape(R, 0.62)
  const shut = 0.19
  lay(out, R, 0.004, rub(rng, 0.18, (t) => mix(520, 690, ease(0, 0.15, t)), (t) => bump(t, 0.07, 0.036), 0.8), 0.1)
  lay(out, R, 0, breeze(rng, 0.2, 760, 0.7, (t) => bump(t, 0.09, 0.045), 2600), 0.25)
  strike(out, R, 0.008, cane(rng.range(660, 720)), 0.0004, 0.3)
  const own = rng.range(480, 560)
  for (const [late, force, up] of [[0, 1, 1], [0.017, 0.5, 1.21], [0.036, 0.36, 0.9], [0.098, 0.34, 1.02], [0.125, 0.16, 1.24]] as const) strike(out, R, shut + late * rng.range(0.85, 1.15), cane(own * up), 0.0004, force)
  return take(R, balance(finish(out, R, 1, 0.002, 0.14), R, 0.2))
}

/** A hub that has not seen oil for years: up and down again, once round. */
export function squeak(_: object, rng: Rng): Take {
  const own = rng.range(690, 790)
  const out = tape(R, 0.62)
  lay(out, R, 0.004, rub(rng, 0.24, (t) => own * mix(0.86, 1.32, ease(0, 0.2, t)), (t) => ease(0, 0.03, t) * (1 - ease(0.15, 0.23, t)), 0.7), 0.7)
  lay(out, R, 0.3, rub(rng, 0.26, (t) => own * mix(1.12, 0.74, ease(0, 0.22, t)), (t) => ease(0, 0.04, t) * (1 - ease(0.12, 0.25, t)), 0.8), 0.45)
  lay(out, R, 0, groan(rng, 0.6, () => 52, (t) => bump(t, 0.12, 0.05) + 0.7 * bump(t, 0.42, 0.06), 260, 0.03), 0.16)
  return take(R, balance(finish(out, R, 1, 0.006, 0.08), R, 0.2))
}

/** Tuned wood on tuned wood: a frame that turns and creaks on one of the shared notes. */
export function creak({ pitch }: { pitch: number }, rng: Rng): Take {
  const hz = hertz(pitch)
  const out = tape(R, 0.7)
  lay(out, R, 0.004, rub(rng, 0.62, (t) => hz * (1 - 0.055 * Math.exp(-t / 0.03) + 0.004 * Math.sin(TURN * 5 * t)), (t) => ease(0, 0.045, t) * (1 - ease(0.3, 0.6, t)), 0.32), 1)
  lay(out, R, 0, groan(rng, 0.5, (t) => mix(24, 60, t / 0.5), (t) => bump(t, 0.14, 0.09), 230, 0.03), 0.2)
  return take(R, balance(finish(out, R, 1, 0.006, 0.14), R, 0.2))
}

/** Something round and heavy on its way. No beginning and no end, so that several in a row become one long roll. */
export function roll(_: object, rng: Rng): Take {
  const seconds = 1.15
  const way = (t: number): number => ease(0, 0.26, t) * (1 - ease(0.8, seconds, t))
  const turning = rng.range(6.4, 7.6)
  const start = rng.next()
  const out = shape(breeze(rng, seconds, 150, 0.6, way, 620), R, (t) => 0.62 + 0.38 * Math.sin(TURN * (turning * t + start)))
  for (let i = 0; i < out.length; i++) out[i] = (out[i] as number) * 2.4
  for (let t = rng.range(0.03, 0.1); t < seconds - 0.1; t += (rng.range(0.75, 1.25) * 0.5) / turning) strike(out, R, t, body(MATTER.clay, rng.range(150, 230), rng, 0.08, 0.5), 0.003, 0.32 * way(t))
  grains(out, R, rng, (t) => 700 * way(t), 700, { low: 700, high: 3600, short: 0.0006, long: 0.003, gain: 0.2, spread: 3 })
  return take(R, balance(finish(out, R, 1, 0.02, 0.1), R, 0.2))
}

/** One knock on something hollow; `weight` 0 a knuckle, 1 a mallet that drives a wedge. */
export function knock({ weight }: { weight: number }, rng: Rng): Take {
  const out = tape(R, 0.42)
  const hz = mix(430, 172, weight) * rng.range(0.95, 1.05)
  strike(out, R, 0.006, body(MATTER.wood, hz, rng, 0.05, mix(1.1, 1.5, weight)), mix(0.0009, 0.0006, weight), 0.95)
  strike(out, R, 0.006, [{ hz: hz * 0.5, ring: 0.09, gain: 1 }], 0.003, 0.3)
  lay(out, R, 0.004, breeze(rng, 0.05, mix(900, 1500, weight), 0.7, (t) => swell(t - 0.002, 0.0008, 0.007), 4200), 0.6)
  strike(out, R, 0.006, [{ hz: 78, ring: 0.1, gain: 1 }], 0.006, 0.5 * weight)
  return take(R, balance(finish(out, R, 1, 0.001, 0.12), R, 0.2))
}

/** What answers behind a knock on stone: a tongue of bronze that trembles for a while, or nothing at all. Both knocks are equally strong. */
export function tap({ rings }: { rings: boolean }, rng: Rng): Take {
  const rate = MELLOW
  const out = tape(rate, rings ? 2.1 : 0.4)
  strike(out, rate, 0.006, body(MATTER.stone, rng.range(330, 390), rng, 0.07, 1.4), 0.0005, 0.7)
  strike(out, rate, 0.006, body(MATTER.wood, rng.range(205, 240), rng, 0.05, rings ? 0.7 : 1), 0.0009, 0.6)
  const hiss = pink(rng)
  for (let i = 0; i < 0.05 * rate; i++) out[Math.round(0.004 * rate) + i] = (out[Math.round(0.004 * rate) + i] as number) + hiss() * swell(i / rate, 0.0008, 0.006) * 0.5
  if (rings) {
    const hz = hertz(74)
    strike(out, rate, 0.012, doubled([{ hz, ring: 2.6, gain: 1 }, { hz: hz * 2.76, ring: 1.1, gain: 0.34 }, { hz: hz * 5.4, ring: 0.4, gain: 0.14 }], rng, 5.2, 6.4), 0.0012, 0.34)
  }
  return take(rate, balance(finish(out, rate, 1, 0.001, rings ? 0.7 : 0.1), rate, 0.2))
}

/** A slab with a note of its own, under a foot or set down in its row: a clear tone, a dry tick, and it is gone. */
export function soundingStone({ pitch }: { pitch: number }, rng: Rng): Take {
  const rate = MELLOW
  const out = tape(rate, 1.05)
  const hz = hertz(pitch)
  const ring = 0.95 * (330 / hz) ** 0.4
  strike(out, rate, 0.006, [{ hz, ring, gain: 1 }, { hz: hz * 1.0045, ring: ring * 0.7, gain: 0.34 }, { hz: hz * 2.76, ring: ring * 0.34, gain: 0.36 }, { hz: hz * 5.4, ring: ring * 0.14, gain: 0.2 }], 0.0006, 0.75)
  strike(out, rate, 0.006, body(MATTER.stone, rng.range(560, 640), rng, 0.07, 1.1), 0.0004, 0.36)
  strike(out, rate, 0.006, [{ hz: 118, ring: 0.09, gain: 1 }], 0.005, 0.2)
  return take(rate, balance(finish(out, rate, 1, 0.001, 0.25), rate, 0.2))
}

/** A bung jumps out of its hole: the air behind it says one round syllable that ends higher than it began. */
export function pop(_: object, rng: Rng): Take {
  const out = tape(R, 0.42)
  const low = rng.range(150, 175)
  let phase = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / R
    phase += (low * mix(1, 2.7, ease(0, 0.055, t))) / R
    out[i] = (Math.sin(TURN * phase) + 0.42 * Math.sin(2 * TURN * phase) + 0.2 * Math.sin(3 * TURN * phase)) * swell(t - 0.004, 0.006, 0.036)
  }
  lay(out, R, 0, breeze(rng, 0.42, 900, 0.6, (t) => swell(t - 0.018, 0.004, 0.05), 3800), 1)
  strike(out, R, 0.006, body(MATTER.wood, rng.range(240, 290), rng, 0.06, 0.7), 0.0009, 0.42)
  return take(R, balance(finish(out, R, 1, 0.001, 0.1), R, 0.2))
}

/** A flare is let go: it leaps up with a rush, opens far above with a soft knock, and glows on its way down. */
export function flare(_: object, rng: Rng): Take {
  const seconds = 3
  const out = tape(R, seconds)
  const opens = 1.15
  const climb = (t: number): number => ease(0, 0.03, t) * mix(1, 0.24, ease(0.1, opens, t)) * (1 - ease(opens - 0.05, opens + 0.04, t))
  const hiss = pink(rng)
  const tail = new Filter('band', R, 900, 1.2)
  for (let i = 0; i < out.length; i++) {
    const t = i / R
    if (i % 32 === 0) tail.tune(mix(720, 2500, ease(0, opens, t)), 1.2)
    out[i] = 2.2 * tail.run(hiss()) * climb(t)
  }
  strike(out, R, 0.006, [{ hz: 105, ring: 0.14, gain: 1 }], 0.004, 0.5)
  strike(out, R, opens, [{ hz: 132, ring: 0.3, gain: 1 }, { hz: 208, ring: 0.2, gain: 0.7 }, { hz: 330, ring: 0.12, gain: 0.4 }], 0.004, 0.5)
  lay(out, R, opens, breeze(rng, 0.5, 620, 0.6, (t) => swell(t, 0.004, 0.09), 2200), 0.8)
  const glow = (t: number): number => ease(opens, opens + 0.1, t) * (1 - ease(1.6, 2.85, t))
  grains(out, R, rng, (t) => 330 * glow(t), 330, { low: 1700, high: 6400, short: 0.0008, long: 0.005, gain: 0.3, spread: 2.4 })
  lay(out, R, 0, breeze(rng, seconds, 3400, 0.7, glow, 8000), 0.16)
  return take(R, balance(finish(out, R, 1, 0.002, 0.3), R, 0.2))
}

/** A crust, a shell or a gourd gives way: a few dry snaps so close together that they are one. */
export function crack(_: object, rng: Rng): Take {
  const out = tape(R, 0.36)
  let at = 0.006
  const snaps = rng.int(5, 7)
  const own = rng.range(330, 420)
  for (let k = 0; k < snaps; k++) {
    const force = k === 0 ? 0.8 : k === 2 ? 1 : rng.range(0.25, 0.6)
    strike(out, R, at, body(MATTER.edge, rng.range(1500, 2500), rng, 0.1), 0.0001, 0.42 * force)
    strike(out, R, at, body(MATTER.clay, own * rng.range(0.9, 1.4), rng, 0.08, 0.4), 0.0003, 0.8 * force)
    lay(out, R, at - 0.001, breeze(rng, 0.03, 2300, 0.7, (t) => swell(t - 0.001, 0.0004, 0.004), 7000), 0.5 * force)
    at += rng.range(0.005, 0.026)
  }
  strike(out, R, at, [{ hz: own * 0.55, ring: 0.09, gain: 1 }], 0.0016, 0.45)
  grains(out, R, rng, (t) => 520 * bump(t, at + 0.05, 0.04), 520, { low: 1200, high: 5200, short: 0.0004, long: 0.002, gain: 0.22, spread: 2 })
  return take(R, balance(finish(out, R, 1, 0.001, 0.09), R, 0.2))
}

/** Loose stones and earth on their way down: the big ones first, the dust last. */
export function crumble(_: object, rng: Rng): Take {
  const seconds = 1.35
  const out = tape(R, seconds)
  let at = 0.01
  for (let k = 0; at < 0.95; k++) {
    const force = (k === 0 ? 1 : rng.range(0.35, 0.9)) * (1 - 0.75 * ease(0.2, 0.95, at))
    strike(out, R, at, body(MATTER.stone, 210 * 3.6 ** rng.next(), rng, 0.09, 1.3), 0.0009, 0.8 * force)
    strike(out, R, at, [{ hz: rng.range(80, 130), ring: 0.07, gain: 1 }], 0.005, 0.4 * force)
    at += rng.range(0.022, 0.075) * (1 + 1.6 * at)
  }
  const slope = contour([[0, 0], [0.09, 1], [0.4, 0.55], [0.9, 0.12], [seconds, 0]])
  grains(out, R, rng, (t) => 3000 * slope(t), 3000, { low: 700, high: 4600, short: 0.0004, long: 0.0018, gain: 0.3, spread: 2.6 })
  lay(out, R, 0, breeze(rng, seconds, 620, 0.5, slope, 3200), 0.75)
  return take(R, balance(finish(out, R, 1, 0.002, 0.25), R, 0.2))
}

/** A disc of shell and bronze touched with a soft mallet; round, warm, gone in three seconds. */
export function shellGong(_: object, rng: Rng): Take {
  const rate = MELLOW
  const out = tape(rate, 3)
  const hz = hertz(57)
  const modes: Mode[] = [[1, 2.6, 1], [1.5, 2.2, 0.7], [2.0, 1.9, 0.8], [2.67, 1.5, 0.5], [3.4, 1.2, 0.42], [4.3, 0.9, 0.3], [5.6, 0.6, 0.2], [7.1, 0.4, 0.12]].map(([ratio, ring, gain]) => ({ hz: hz * (ratio as number) * rng.range(0.996, 1.004), ring: ring as number, gain: gain as number }))
  strike(out, rate, 0.006, doubled(modes, rng, 0.7, 2.6), 0.0011, 0.6)
  // The metal needs a moment to wake.
  strike(out, rate, 0.006, modes.slice(3).flatMap((m) => [{ ...m, hz: m.hz * 1.007, gain: m.gain * 0.7 }, { ...m, hz: m.hz * 1.007, ring: 0.12, gain: -m.gain * 0.7 }]), 0.0005, 0.6)
  strike(out, rate, 0.006, body(MATTER.wood, 150, rng, 0.05, 0.8), 0.003, 0.4)
  return take(rate, balance(finish(out, rate, 1, 0.002, 0.8), rate, 0.2))
}

/** The bell round a camel's neck: tong, and the clapper swings back. */
export function camelBell(_: object, rng: Rng): Take {
  const rate = MELLOW
  const out = tape(rate, 1.7)
  const hz = hertz(76)
  const metal = (up: number): Mode[] => doubled([[0.5, 0.9, 0.35], [1, 1.2, 1], [1.52, 0.8, 0.5], [2.36, 0.6, 0.42], [3.41, 0.36, 0.26], [4.6, 0.22, 0.18], [6.2, 0.12, 0.1]].map(([ratio, ring, gain]) => ({ hz: hz * (ratio as number) * up, ring: ring as number, gain: gain as number })), rng, 1.5, 4)
  strike(out, rate, 0.006, metal(1), 0.00035, 0.6)
  strike(out, rate, 0.006 + rng.range(0.2, 0.27), metal(1.002), 0.0005, 0.34)
  return take(rate, balance(finish(out, rate, 1, 0.001, 0.5), rate, 0.2))
}

/** Little tin bells on something that moves: three or four, none in time, all with the one note of this goat. */
export function goatBell(_: object, rng: Rng): Take {
  const out = tape(R, 0.8)
  const own = hertz(rng.pick([86, 88, 93]))
  let at = 0.006
  for (let k = rng.int(3, 4); k > 0; k--) {
    const tin = [[1, 0.2, 1], [1.34, 0.16, 0.7], [1.72, 0.13, 0.5], [2.41, 0.09, 0.4], [3.3, 0.05, 0.25]].map(([ratio, ring, gain]) => ({ hz: own * (ratio as number), ring: ring as number, gain: gain as number }))
    strike(out, R, at, doubled(tin, rng, 5, 19), 0.0002, rng.range(0.45, 1))
    at += rng.range(0.075, 0.16)
  }
  return take(R, balance(finish(out, R, 1, 0.001, 0.2), R, 0.2))
}

/** A hand on a big jar: `low` is the palm over its mouth, otherwise fingers on its shoulder. */
export function jarDrum({ low }: { low: boolean }, rng: Rng): Take {
  const out = tape(R, low ? 0.62 : 0.3)
  if (low) {
    let phase = 0
    const hz = rng.range(76, 82)
    for (let i = 0; i < out.length; i++) {
      const t = i / R
      phase += (hz * (1 + 0.6 * Math.exp(-t / 0.045))) / R
      const x = TURN * phase
      // Small loudspeakers have no room for the first two; they tell the pitch by the others.
      out[i] = Math.sin(x) * swell(t - 0.004, 0.004, 0.13) + (0.5 * Math.sin(2 * x) + 0.42 * Math.sin(3 * x) + 0.36 * Math.sin(4 * x) + 0.2 * Math.sin(6 * x)) * swell(t - 0.004, 0.003, 0.075)
    }
    strike(out, R, 0.005, body(MATTER.clay, rng.range(290, 330), rng, 0.05, 0.9), 0.0009, 0.62)
    lay(out, R, 0.003, breeze(rng, 0.06, 820, 0.7, (t) => swell(t - 0.002, 0.001, 0.011), 2800), 1.1)
  } else {
    strike(out, R, 0.006, body(MATTER.clay, rng.range(540, 640), rng, 0.05, 0.9), 0.0005, 0.9)
    strike(out, R, 0.006, [{ hz: rng.range(168, 184), ring: 0.09, gain: 1 }], 0.0024, 0.4)
    lay(out, R, 0.004, breeze(rng, 0.03, 1900, 0.8, (t) => swell(t - 0.002, 0.0005, 0.005), 6000), 0.4)
  }
  return take(R, balance(finish(out, R, 1, 0.001, low ? 0.2 : 0.08), R, 0.2))
}

/** A broom of twigs: away from the body, and back again more softly. */
export function sweep(_: object, rng: Rng): Take {
  const out = tape(R, 0.98)
  const back = rng.range(0.46, 0.52)
  const stroke = (t: number): number => ease(0, 0.11, t) * (1 - ease(0.13, 0.36, t))
  const both = (t: number): number => stroke(t) + 0.55 * (t > back ? stroke(t - back) : 0)
  lay(out, R, 0, breeze(rng, 0.98, rng.range(1900, 2300), 0.5, both, 7500), 0.8)
  grains(out, R, rng, (t) => 2600 * both(t), 2700, { low: 1500, high: 6400, short: 0.0004, long: 0.002, gain: 0.3, spread: 2.6 })
  return take(R, balance(finish(out, R, 1, 0.006, 0.15), R, 0.2))
}

/** A gust comes up, is at its strongest after a second and a half, and lets go. One hears it coming. */
export function gust(_: object, rng: Rng): Take {
  const rate = MELLOW
  const seconds = 3
  const out = tape(rate, seconds)
  const swelling = contour([[0, 0], [0.35, 0.13], [1.5, 1], [2, 0.6], [seconds, 0]])
  const hiss = pink(rng)
  const deep = new Filter('low', rate, 240)
  const throat = new Filter('band', rate, 400, 1.1)
  const thread = new Filter('band', rate, 500, 9)
  const shake = wander(rng, rate, 6)
  for (let i = 0; i < out.length; i++) {
    const f = swelling(i / rate)
    if (i % 32 === 0) {
      throat.tune(mix(260, 980, f), 1.1)
      thread.tune(mix(240, 720, f), 9)
    }
    const n = hiss()
    out[i] = (deep.run(n) * 0.9 + throat.run(n) * 1.5 + thread.run(n) * 1.7) * f * (0.8 + 0.2 * shake())
  }
  return take(rate, balance(finish(out, rate, 1, 0.03, 0.5, 60), rate, 0.2))
}

/** A great cloth fills all at once: the blow, then a shiver that runs out along the hem. */
export function sail(_: object, rng: Rng): Take {
  const seconds = 1
  const out = breeze(rng, seconds, 210, 0.6, (t) => 1.3 * swell(t - 0.008, 0.006, 0.075), 1500)
  strike(out, R, 0.01, [{ hz: rng.range(70, 80), ring: 0.2, gain: 1 }], 0.006, 0.5)
  lay(out, R, 0, breeze(rng, seconds, 1300, 0.6, (t) => 0.7 * swell(t - 0.01, 0.002, 0.016), 5200), 1)
  const quick = rng.range(13, 16)
  lay(out, R, 0, breeze(rng, seconds, 760, 0.6, (t) => swell(t - 0.1, 0.05, 0.22) * (0.15 + 0.85 * Math.sin(Math.PI * quick * t * (1 + 0.4 * t)) ** 4), 3600), 1.1)
  return take(R, balance(finish(out, R, 1, 0.002, 0.3), R, 0.2))
}

/** Dry leaves shaken by a hand or by a breath of wind. */
export function leaves(_: object, rng: Rng): Take {
  const out = tape(R, 1.05)
  const stir = (t: number): number => bump(t, 0.16, t < 0.16 ? 0.055 : 0.09) + 0.6 * bump(t, 0.46, 0.09) + 0.3 * bump(t, 0.74, 0.07)
  grains(out, R, rng, (t) => 1900 * stir(t), 2000, { low: 1700, high: 6800, short: 0.0006, long: 0.0032, gain: 0.6, spread: 2.8 })
  lay(out, R, 0, breeze(rng, 1.05, 2600, 0.5, stir, 7500), 0.42)
  return take(R, balance(finish(out, R, 1, 0.006, 0.2), R, 0.2))
}
