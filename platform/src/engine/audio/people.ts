import type { Rng } from '@/core/rng'
import { balance, BRIGHT, bump, contour, ease, Filter, finish, grains, lay, MELLOW, mix, shape, strike, swell, take, tape, wander, wave, type Take } from './dsp'
import { body, MATTER } from './matter'
import { breeze } from './steps'
import { utter } from './voice'

/** What people do with their mouths and hands besides talking. */

const TURN = Math.PI * 2

/** A click of the tongue behind the teeth, twice, as one starts a camel. */
export function tongue(_: object, rng: Rng): Take {
  const out = tape(BRIGHT, 0.3)
  const hz = rng.range(1180, 1420)
  for (const [at, force, up] of [[0.006, 1, 1], [0.006 + rng.range(0.135, 0.16), 0.8, 1.12]] as const) {
    strike(out, BRIGHT, at, [{ hz: hz * up, ring: 0.026, gain: 1 }, { hz: hz * 2.1 * up, ring: 0.012, gain: 0.5 }, { hz: hz * 0.42 * up, ring: 0.03, gain: 0.5 }], 0.0003, force)
    lay(out, BRIGHT, at - 0.001, breeze(rng, 0.03, 2600, 0.9, (t) => swell(t - 0.001, 0.0005, 0.004), 6500), 0.35 * force)
  }
  return take(BRIGHT, balance(finish(out, BRIGHT, 1, 0.001, 0.05), BRIGHT, 0.2))
}

/** Somebody clears their throat: a short rough push, then a longer one that closes. */
export function ahem(_: object, rng: Rng): Take {
  const rate = MELLOW
  const again = rng.range(0.2, 0.25)
  const end = again + rng.range(0.24, 0.32)
  const push = contour([[0, 0], [0.03, 0.8], [0.1, 0.5], [0.13, 0], [again, 0], [again + 0.035, 1], [again + 0.14, 0.75], [end, 0]])
  const rough = wander(rng, rate, 31)
  const low = rng.range(98, 132)
  const out = utter(rng, rate, {
    seconds: end + 0.1,
    folds: wave((h) => h ** -1, 30, null),
    hz: (t) => low * (1.12 - 0.3 * ease(again, end, t)) * (1 + 0.11 * rough()),
    voice: (t) => push(t) * (0.62 + 0.38 * Math.sin(TURN * 34 * t)),
    air: (t) => 0.42 * push(t),
    mouth: (t) => {
      const shut = ease(again + 0.09, end - 0.02, t)
      return [[mix(640, 280, shut), 130], [mix(1250, 1150, shut), 190], [2450, 260]]
    },
  })
  new Filter('low', rate, mix(3600, 2600, rng.next())).over(out)
  return take(rate, balance(finish(out, rate, 1, 0.004, 0.08, 80), rate, 0.2))
}

/** Hot tea taken with a little air, then swallowed. */
export function sip(_: object, rng: Rng): Take {
  const seconds = 0.72
  const out = tape(BRIGHT, seconds)
  const lips = new Filter('band', BRIGHT, 1900, 1.6)
  const draw = breeze(rng, 0.42, 2600, 0.5, (t) => ease(0, 0.07, t) * (1 - ease(0.27, 0.36, t)), 8000)
  const flutter = rng.range(24, 31)
  for (let i = 0; i < draw.length; i++) {
    const t = i / BRIGHT
    if (i % 32 === 0) lips.tune(1500 + 2300 * ease(0, 0.34, t), 1.6)
    draw[i] = lips.run(draw[i] as number) * (0.35 + 0.65 * Math.sin(TURN * flutter * t) ** 2)
  }
  lay(out, BRIGHT, 0, draw, 2.2)
  // The swallow is a small closed knock that sinks.
  let phase = 0
  const at = Math.round(rng.range(0.45, 0.5) * BRIGHT)
  for (let i = 0; i < 0.1 * BRIGHT; i++) {
    const t = i / BRIGHT
    phase += mix(300, 165, ease(0, 0.07, t)) / BRIGHT
    out[at + i] = (out[at + i] as number) + 0.5 * Math.sin(TURN * phase) * swell(t, 0.004, 0.02)
  }
  return take(BRIGHT, balance(finish(out, BRIGHT, 1, 0.01, 0.12), BRIGHT, 0.2))
}

/** A crew puts its weight into it: a breath, a groan that climbs with the strain, and out. */
export function heave(_: object, rng: Rng): Take {
  const rate = MELLOW
  const out = tape(rate, 1.75)
  for (const [hz, force] of [[98, 1], [123, 0.9], [147, 0.8], [185, 0.5]] as const) {
    const own = hz * rng.range(0.96, 1.05)
    const late = rng.range(0, 0.07)
    const end = rng.range(0.98, 1.14)
    const push = contour([[0, 0], [0.09, 0.55], [0.4, 0.85], [0.78, 1], [end, 0]])
    const strain = wander(rng, rate, 23)
    const open = rng.range(0.92, 1.1)
    const voice = utter(rng, rate, {
      seconds: 1.65,
      folds: wave((h) => h ** -1.05, 30, null),
      hz: (t) => own * 2 ** ((3.4 * ease(0.05, 0.8, t) - 5 * ease(0.85, end, t) + 0.5 * strain()) / 12),
      voice: (t) => push(t) * (0.8 + 0.2 * Math.sin(TURN * 19 * t)),
      air: (t) => 0.16 * push(t) + 0.34 * bump(t, end + 0.14, 0.1),
      mouth: (t) => {
        const wide = ease(0.15, 0.8, t)
        return [[mix(380, 640, wide) * open, 100], [mix(820, 1120, wide) * open, 140], [2400 * open, 230], [3300, 300]]
      },
    })
    lay(out, rate, late, voice, force)
  }
  new Filter('low', rate, 3000).over(out)
  return take(rate, balance(finish(out, rate, 1, 0.02, 0.25, 70), rate, 0.2))
}

/** The flat of a hand on something warm and solid: a camel's flank, a table, the other hand. */
export function slap(_: object, rng: Rng): Take {
  const out = tape(BRIGHT, 0.24)
  strike(out, BRIGHT, 0.006, body(MATTER.wood, rng.range(230, 300), rng, 0.08, 0.35), 0.0009, 0.7)
  lay(out, BRIGHT, 0.004, breeze(rng, 0.16, rng.range(980, 1250), 0.6, (t) => swell(t - 0.002, 0.0005, 0.011) + 0.14 * swell(t - 0.018, 0.002, 0.026), 6500), 2)
  grains(out, BRIGHT, rng, (t) => 1600 * bump(t, 0.009, 0.004), 1600, { low: 900, high: 4200, short: 0.0004, long: 0.0016, gain: 0.3, spread: 1.6 })
  strike(out, BRIGHT, 0.006, [{ hz: 96, ring: 0.08, gain: 1 }], 0.004, 0.34)
  return take(BRIGHT, balance(finish(out, BRIGHT, 1, 0.001, 0.06), BRIGHT, 0.2))
}

/** A pen of reed on rough paper: a handful of quick strokes, each with the grain of the sheet in it. */
export function scribble(_: object, rng: Rng): Take {
  const strokes = rng.int(4, 6)
  const out = tape(BRIGHT, 0.12 + strokes * 0.14)
  let at = 0.008
  for (let k = 0; k < strokes; k++) {
    const length = rng.range(0.06, 0.115)
    const grain = rng.range(120, 210)
    const press = (t: number): number => ease(0, 0.012, t) * (1 - ease(length * 0.6, length, t))
    const ink = shape(breeze(rng, length + 0.02, rng.range(2700, 3700), 1, press, 8500), BRIGHT, (t) => 0.55 + 0.45 * Math.sin(TURN * grain * t))
    lay(out, BRIGHT, at, ink, 1)
    strike(out, BRIGHT, at, body(MATTER.wood, rng.range(620, 780), rng, 0.08, 0.3), 0.0008, 0.12)
    at += length + rng.range(0.02, 0.05)
  }
  grains(out, BRIGHT, rng, () => 160, 160, { low: 2400, high: 7000, short: 0.0003, long: 0.0012, gain: 0.12, spread: 2.4 })
  return take(BRIGHT, balance(finish(out, BRIGHT, 1, 0.003, 0.05), BRIGHT, 0.2))
}
