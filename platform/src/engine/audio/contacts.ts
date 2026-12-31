import type { Rng } from '@/core/rng'
import { balance, BRIGHT, bump, ease, finish, grains, lay, mix, shape, strike, swell, take, tape, type Take } from './dsp'
import { groan } from './hands'
import { body, doubled, MATTER } from './matter'
import { breeze } from './steps'

/**
 * Things meeting: whatever is set down, let go or touched by the hands of the game. What it is
 * made of decides the colour, its weight the pitch, the length and how much of it is felt in
 * the belly. Water is not here, it answers with a splash.
 */
export const STUFFS = ['stone', 'wood', 'metal', 'clay', 'cloth', 'rope', 'sand'] as const
export type Stuff = (typeof STUFFS)[number]

const R = BRIGHT
/** Moment of the touch: early enough to feel immediate, late enough for a soft start. */
const HIT = 0.008

/** Pitch of something of this weight, between a small one and a large one of its kind. */
function pitched(small: number, large: number, weight: number, rng: Rng): number {
  return small * (large / small) ** weight ** 0.8 * rng.range(0.93, 1.07)
}

/** What the floor gives back: felt more than heard. */
function floor(out: Float32Array, rng: Rng, hz: number, gain: number): void {
  strike(out, R, HIT, [{ hz: hz * rng.range(0.94, 1.06), ring: 0.14, gain: 1 }], 0.007, gain)
}

const TOUCH: Record<Stuff, (out: Float32Array, weight: number, rng: Rng) => void> = {
  stone(out, w, rng) {
    const hz = pitched(1150, 240, w, rng)
    const again = HIT + mix(0.03, 0.078, w) * rng.range(0.85, 1.1)
    strike(out, R, HIT, body(MATTER.stone, hz, rng, 0.09, mix(0.9, 1.5, w)), mix(0.00025, 0.0008, w), 0.8)
    strike(out, R, again, body(MATTER.stone, hz * 1.28, rng, 0.09, mix(0.8, 1.3, w)), mix(0.00025, 0.0007, w), 0.38)
    floor(out, rng, 71, 0.72 * w)
    lay(out, R, 0, breeze(rng, out.length / R, mix(2100, 900, w), 0.6, (t) => 0.5 * swell(t - HIT, 0.001, mix(0.006, 0.02, w)) + 0.5 * bump(t, again + 0.02, mix(0.01, 0.026, w)), mix(7000, 4500, w)), 0.75)
    grains(out, R, rng, (t) => 900 * bump(t, again + 0.015, mix(0.014, 0.035, w)), 900, { low: 900, high: 5200, short: 0.0005, long: 0.0024, gain: 0.26, spread: 2.2 })
  },
  wood(out, w, rng) {
    const hz = pitched(760, 168, w, rng)
    const again = HIT + mix(0.034, 0.07, w) * rng.range(0.85, 1.12)
    strike(out, R, HIT, body(MATTER.wood, hz, rng, 0.06, mix(0.75, 1.2, w)), mix(0.00025, 0.0005, w), 0.9)
    strike(out, R, again, body(MATTER.wood, hz * 1.24, rng, 0.06, mix(0.7, 1, w)), mix(0.00025, 0.0005, w), 0.36)
    lay(out, R, 0, breeze(rng, out.length / R, mix(1900, 1100, w), 0.7, (t) => 0.5 * swell(t - HIT, 0.001, 0.008) + 0.2 * swell(t - again, 0.001, 0.012), 4400), 0.7)
    floor(out, rng, 84, 0.38 * w)
  },
  metal(out, w, rng) {
    const hz = pitched(1650, 290, w, rng)
    const again = HIT + mix(0.036, 0.066, w) * rng.range(0.85, 1.12)
    strike(out, R, HIT, doubled(body(MATTER.iron, hz, rng, 0.06, mix(0.9, 1.7, w)), rng, 1, 7), 0.00022, 0.75)
    strike(out, R, HIT, body(MATTER.edge, rng.range(2200, 2700), rng, 0.08), 0.0001, 0.2)
    strike(out, R, again, body(MATTER.iron, hz * 1.22, rng, 0.06, mix(0.7, 1, w)), 0.00018, 0.3)
    strike(out, R, again + rng.range(0.024, 0.045), body(MATTER.iron, hz * 1.22, rng, 0.06, 0.7), 0.00018, 0.14)
    lay(out, R, 0, breeze(rng, 0.2, 2400, 0.8, (t) => 0.4 * swell(t - HIT, 0.0006, 0.007), 6500), 0.6)
    floor(out, rng, 92, 0.42 * w)
  },
  // A jar answers twice: its wall, and the air inside it.
  clay(out, w, rng) {
    const hz = pitched(960, 245, w, rng)
    const again = HIT + mix(0.04, 0.085, w) * rng.range(0.85, 1.12)
    strike(out, R, HIT, body(MATTER.clay, hz, rng, 0.05, mix(0.7, 1.25, w)), mix(0.0003, 0.0007, w), 0.8)
    strike(out, R, HIT, [{ hz: hz * 0.47, ring: mix(0.06, 0.16, w), gain: 1 }], 0.002, 0.5)
    strike(out, R, again, body(MATTER.clay, hz * 1.12, rng, 0.05, mix(0.5, 1, w)), 0.0006, 0.34)
    lay(out, R, 0, breeze(rng, out.length / R, 1700, 0.7, (t) => 0.4 * swell(t - HIT, 0.0008, 0.007) + 0.2 * bump(t, again + 0.01, 0.012), 5200), 0.6)
    grains(out, R, rng, (t) => 420 * bump(t, again + 0.01, 0.02), 420, { low: 1300, high: 5000, short: 0.0005, long: 0.002, gain: 0.16, spread: 2 })
    floor(out, rng, 78, 0.4 * w)
  },
  // A bundle, a sack, somebody's coat: all air and no edge.
  cloth(out, w, rng) {
    const fall = mix(0.016, 0.05, w)
    lay(out, R, 0, breeze(rng, out.length / R, mix(620, 230, w), 0.6, (t) => swell(t - HIT + 0.004, 0.004, fall), mix(2600, 1300, w)), 1.8)
    lay(out, R, 0, breeze(rng, out.length / R, 1500, 0.6, (t) => 0.5 * swell(t - HIT, 0.004, fall * 0.8) + 0.42 * bump(t, HIT + fall * 2.6, fall * 0.8), 4200), 0.7)
    floor(out, rng, 72, 0.7 * w)
  },
  // The turns of a coil arrive one after another.
  rope(out, w, rng) {
    const turns = Math.round(mix(2, 6, w))
    let at = HIT
    for (let k = 0; k < turns; k++) {
      const force = (k === 0 ? 1 : rng.range(0.45, 0.8)) * (1 - (0.4 * k) / turns)
      lay(out, R, at - 0.003, breeze(rng, 0.12, rng.range(620, 900), 0.8, (t) => swell(t - 0.003, 0.002, 0.014), 3600), 1.5 * force)
      strike(out, R, at, body(MATTER.wood, rng.range(210, 290), rng, 0.08, 0.35), 0.002, 0.34 * force)
      at += rng.range(0.028, 0.055)
    }
    grains(out, R, rng, (t) => 900 * bump(t, HIT + 0.05, 0.05), 900, { low: 900, high: 3800, short: 0.0006, long: 0.0026, gain: 0.2, spread: 2.2 })
    floor(out, rng, 80, 0.35 * w)
  },
  // A paw, a spade, a sack of it: the same grains, longer and deeper the more there are.
  sand(out, w, rng) {
    const long = mix(0.008, 0.042, w)
    const roll = (t: number): number => bump(t, HIT + long, t < HIT + long ? long * 0.45 : long) + 0.22 * w * bump(t, HIT + long * 3.4, long * 1.8)
    grains(out, R, rng, (t) => 5200 * roll(t), 5600, { low: 640, high: 4700, short: 0.0004, long: 0.0017, gain: 0.34, spread: 2.6 })
    lay(out, R, 0, breeze(rng, out.length / R, mix(1500, 980, w), 0.55, roll, 5200), 0.95)
    lay(out, R, 0, breeze(rng, out.length / R, 300, 0.7, roll, 900), 0.9 * w)
    floor(out, rng, 66, 0.4 * w)
  },
}

const LENGTH: Record<Stuff, readonly [light: number, heavy: number]> = { stone: [0.22, 0.5], wood: [0.24, 0.5], metal: [0.5, 0.95], clay: [0.28, 0.6], cloth: [0.22, 0.42], rope: [0.24, 0.5], sand: [0.16, 0.5] }

/** Something is set down or touched: it lands, rocks once, and lies still. `weight` 0 a pebble, 1 as much as two arms can carry. */
export function contact({ stuff, weight }: { stuff: Stuff; weight: number }, rng: Rng): Take {
  const [light, heavy] = LENGTH[stuff]
  const seconds = mix(light, heavy, weight)
  const out = tape(R, seconds)
  TOUCH[stuff](out, weight, rng)
  return take(R, balance(finish(out, R, 1, 0.002, seconds * 0.25), R, 0.2))
}

/** A hand closes around a handle: the palm, then the fingers, then the skin takes hold. */
export function grip(_: object, rng: Rng): Take {
  const out = tape(R, 0.26)
  const pat = (at: number, force: number): void => {
    strike(out, R, at, body(MATTER.wood, rng.range(195, 240), rng, 0.06, 0.6), 0.0026, 0.9 * force)
    lay(out, R, at - 0.002, breeze(rng, 0.06, 820, 0.7, (t) => swell(t - 0.002, 0.0012, 0.011), 3200), 1.1 * force)
  }
  pat(HIT, 1)
  pat(HIT + rng.range(0.042, 0.06), 0.55)
  lay(out, R, 0, breeze(rng, 0.26, 1500, 0.9, (t) => bump(t, 0.115, 0.022), 4200), 0.32)
  return take(R, balance(finish(out, R, 1, 0.002, 0.07), R, 0.2))
}

/** Something leaves the ground: it drags a little, then hangs free while a sleeve slides along it. */
export function lift(_: object, rng: Rng): Take {
  const out = tape(R, 0.42)
  lay(out, R, 0, groan(rng, 0.14, (t) => mix(70, 140, t / 0.12), (t) => bump(t, 0.045, 0.026), rng.range(280, 330), 0.022), 0.34)
  lay(out, R, 0, breeze(rng, 0.42, 1050, 0.7, (t) => bump(t, 0.04, 0.024) + 0.55 * bump(t, 0.17, 0.05), 4200), 0.95)
  strike(out, R, 0.084, body(MATTER.wood, rng.range(230, 280), rng, 0.06, 0.6), 0.0016, 0.4)
  return take(R, balance(finish(out, R, 1, 0.006, 0.14), R, 0.2))
}

/** Rope running through two hands, strand after strand, until it is held. */
export function slide(_: object, rng: Rng): Take {
  const seconds = 0.52
  const strands = rng.range(62, 78)
  const run = (t: number): number => ease(0, 0.035, t) * (1 - ease(0.27, 0.42, t))
  const out = shape(breeze(rng, seconds, rng.range(1350, 1650), 0.9, run, 5400), R, (t) => 0.5 + 0.5 * Math.abs(Math.sin(Math.PI * strands * t * (1 + 0.5 * t))))
  lay(out, R, 0.35, groan(rng, 0.14, () => 88, (t) => bump(t, 0.05, 0.028), rng.range(300, 360), 0.028), 0.4)
  strike(out, R, 0.385, body(MATTER.wood, rng.range(190, 230), rng, 0.06, 0.5), 0.003, 0.2)
  return take(R, balance(finish(out, R, 1, 0.004, 0.09), R, 0.2))
}
