import type { Rng } from '@/core/rng'
import { balance, BRIGHT, bubble, bump, contour, ease, Filter, finish, grains, hertz, lay, mix, pink, shape, strike, swell, take, tape, wander, type Take } from './dsp'
import { body, MATTER } from './matter'
import { breeze } from './steps'

/** What cooks, what rises in an oven and what is eaten. */

const R = BRIGHT
const TURN = Math.PI * 2
/** The long note of the whistle that calls the flock. */
const CALL = 98

/** A kettle comes to the boil: it hums, its lid begins to dance, and it whistles on the note that calls the flock. */
export function kettle(_: object, rng: Rng): Take {
  const seconds = 4.4
  const out = tape(R, seconds)
  const heat = contour([[0, 0], [1.5, 0.5], [2.1, 1], [3.5, 1], [seconds, 0]])
  const steam = contour([[0, 0], [1.4, 0.12], [2.2, 1], [3.4, 1], [3.9, 0.3], [seconds, 0]])
  const pitch = contour([[0, CALL - 24], [1.55, CALL - 12], [2.25, CALL], [3.45, CALL], [seconds, CALL - 9]])
  const hiss = pink(rng)
  const slit = new Filter('band', R, 1000, 5)
  const cloud = new Filter('band', R, 5200, 0.6)
  const unsteady = wander(rng, R, 9)
  let phase = 0
  for (let i = 0; i < out.length; i++) {
    const t = i / R
    const hz = hertz(pitch(t) + 0.12 * unsteady())
    if (i % 32 === 0) slit.tune(hz, 5)
    phase += hz / R
    const p = steam(t)
    const n = hiss()
    out[i] = p * (0.5 * Math.sin(TURN * phase) + 0.04 * Math.sin(2 * TURN * phase) + 0.7 * slit.run(n) + 0.12 * cloud.run(n))
  }
  // The water below: small bubbles first, then all of it at once.
  const belly = tape(R, seconds)
  for (let t = 0.05; t < seconds - 0.2; t += -Math.log(1 - rng.next()) / mix(18, 60, heat(t))) bubble(belly, R, t, mix(0.0036, 0.0085, rng.next() ** 1.6), 0.42 * heat(t) * rng.range(0.4, 1), 0.1, 1.6)
  lay(belly, R, 0, breeze(rng, seconds, 210, 0.7, heat, 700), 1.1)
  lay(out, R, 0, belly, 0.6)
  // The lid is lifted a little, and drops, and again.
  for (let t = 1.3; t < 3.7; t += rng.range(0.05, 0.12)) strike(out, R, t, body(MATTER.iron, rng.range(1350, 1500), rng, 0.04, 0.4), 0.00025, 0.13 * heat(t) * rng.range(0.4, 1))
  return take(R, balance(finish(out, R, 1, 0.03, 0.4), R, 0.2))
}

/** Something light and hollow gives in and sinks: a soft breath through a crust that cracks a little. */
export function sigh(_: object, rng: Rng): Take {
  const seconds = 1
  const out = tape(R, seconds)
  const give = (t: number): number => ease(0, 0.08, t) * Math.exp(-Math.max(0, t - 0.08) / 0.26) * (1 - ease(0.7, seconds, t))
  const hiss = pink(rng)
  const mouth = new Filter('band', R, 900, 1.3)
  const crust = new Filter('band', R, 2400, 1.1)
  const from = rng.range(1050, 1250)
  for (let i = 0; i < out.length; i++) {
    const t = i / R
    if (i % 32 === 0) {
      mouth.tune(mix(from, 330, ease(0.02, 0.7, t)), 1.3)
      crust.tune(mix(2500, 1100, ease(0.02, 0.6, t)), 1.1)
    }
    const n = hiss()
    out[i] = give(t) * (2.2 * mouth.run(n) + 0.45 * crust.run(n))
  }
  grains(out, R, rng, (t) => 420 * bump(t, 0.05, 0.04) + 90 * give(t), 460, { low: 900, high: 3600, short: 0.0005, long: 0.0022, gain: 0.34, spread: 2.2 })
  return take(R, balance(finish(out, R, 1, 0.012, 0.2), R, 0.2))
}

/** Somebody with big teeth chews: three times round, with a mouth that is not quite closed. */
export function chew(_: object, rng: Rng): Take {
  const out = tape(R, 1.3)
  let at = 0.02
  for (const force of [1, 0.8, 0.7]) {
    const bite = (t: number): number => bump(t, at + 0.05, 0.022) + 0.5 * bump(t, at + 0.15, 0.036)
    // What is being eaten breaks between the teeth …
    grains(out, R, rng, (t) => 2300 * bite(t), 2400, { low: 700, high: 4200, short: 0.0005, long: 0.0026, gain: 0.42 * force, spread: 2.4 })
    lay(out, R, 0, breeze(rng, 1.3, 1250, 0.6, bite, 4800), 0.55 * force)
    // … inside a large head.
    strike(out, R, at + 0.045, [{ hz: rng.range(225, 265), ring: 0.08, gain: 1 }, { hz: rng.range(520, 600), ring: 0.05, gain: 0.6 }], 0.004, 0.42 * force)
    lay(out, R, at + 0.2, shape(breeze(rng, 0.1, 700, 1.2, (t) => swell(t, 0.004, 0.02), 2600), R, () => 1), 0.4 * force)
    at += rng.range(0.38, 0.44)
  }
  return take(R, balance(finish(out, R, 1, 0.008, 0.14), R, 0.2))
}
