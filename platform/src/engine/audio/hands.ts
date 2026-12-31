import type { Rng } from '@/core/rng'
import { balance, BRIGHT, bubble, bump, contour, ease, Filter, finish, grains, hertz, lay, mix, resonate, shape, strike, swell, take, tape, type Mode, type Take } from './dsp'
import { body, doubled, MATTER } from './matter'
import { breeze } from './steps'

const R = BRIGHT

/** Stick and slip: a chain of tiny jerks, `pace` of them per second, that makes old things groan. */
function jerks(rng: Rng, rate: number, seconds: number, pace: (t: number) => number, force: (t: number) => number): Float32Array {
  const out = tape(rate, seconds)
  let t = 0.002
  while (t < seconds) {
    const gap = rng.range(0.78, 1.25) / Math.max(4, pace(t))
    const x = t * rate
    const i = Math.floor(x)
    const level = force(t) * rng.range(0.55, 1)
    if (i + 1 < out.length) {
      out[i] = (out[i] as number) + level * (1 - (x - i))
      out[i + 1] = (out[i + 1] as number) + level * (x - i)
    }
    t += gap
  }
  return out
}

/** A handful of short resonances around a pitch: the wooden or hempen throat of a creak. */
function throat(rng: Rng, hz: number, ring: number): Mode[] {
  return [1, 1.68, 2.55, 3.9, 5.8].map((ratio, i) => ({ hz: hz * ratio * rng.range(0.94, 1.06), ring: ring / (1 + i * 0.45), gain: rng.range(0.6, 1) / (1 + i * 0.35) }))
}

/** A groaning stretch, scaled so its loudest jerk is `peak`. */
function groan(rng: Rng, seconds: number, pace: (t: number) => number, force: (t: number) => number, hz: number, ring: number): Float32Array {
  const sung = resonate(jerks(rng, R, seconds, pace, force), R, throat(rng, hz, ring))
  // Dry fibre and old hinges have no glitter.
  new Filter('low', R, 4600, 0.6).over(sung)
  let top = 0
  for (const v of sung) top = Math.max(top, Math.abs(v))
  if (top > 0) for (let i = 0; i < sung.length; i++) sung[i] = (sung[i] as number) / top
  return sung
}

/** One tooth of a valve wheel: bronze on bronze with a short rub of the stem. */
export function notch(_: object, rng: Rng): Take {
  const out = tape(R, 0.34)
  const at = 0.045
  lay(out, R, 0, groan(rng, 0.1, () => rng.range(120, 150), (t) => bump(t, 0.035, 0.018), 320, 0.02), 0.26)
  strike(out, R, at, body(MATTER.bronze, rng.range(505, 560), rng, 0.05, 0.07), 0.00022, 0.6)
  strike(out, R, at, body(MATTER.iron, rng.range(186, 214), rng, 0.05, 0.3), 0.0007, 0.55)
  strike(out, R, at + rng.range(0.012, 0.018), body(MATTER.bronze, rng.range(610, 680), rng, 0.05, 0.05), 0.00018, 0.22)
  strike(out, R, at, body(MATTER.edge, rng.range(2100, 2500), rng, 0.08), 0.0001, 0.34)
  lay(out, R, 0, breeze(rng, 0.3, 1700, 0.8, (t) => 0.5 * bump(t, 0.03, 0.014) + 0.3 * swell(t - at, 0.002, 0.02), 5000), 0.4)
  return take(R, finish(out, R, 1, 0.003, 0.08))
}

/** A lever thrown home: a dry slide, then iron falling into a wooden seat. `weight` 0..1. */
export function clunk({ weight }: { weight: number }, rng: Rng): Take {
  const out = tape(R, 0.62)
  const home = 0.075
  lay(out, R, 0, breeze(rng, 0.12, 1250, 0.9, (t) => bump(t, 0.045, 0.02), 4200), 0.45)
  lay(out, R, 0, groan(rng, 0.12, (t) => mix(70, 150, t / 0.1), (t) => bump(t, 0.05, 0.024), 260, 0.025), 0.2)
  const land = (at: number, force: number): void => {
    strike(out, R, at, body(MATTER.wood, mix(168, 104, weight) * rng.range(0.96, 1.04), rng, 0.05, 1.15), 0.0008, 0.9 * force)
    strike(out, R, at + 0.001, body(MATTER.iron, mix(520, 330, weight) * rng.range(0.96, 1.04), rng, 0.05, 0.34), 0.00022, 0.42 * force)
    strike(out, R, at + 0.001, body(MATTER.edge, rng.range(1700, 2000), rng, 0.08), 0.00012, 0.3 * force)
    lay(out, R, at, breeze(rng, 0.09, 420, 0.7, (t) => swell(t, 0.001, 0.014), 2600), 1.1 * force)
  }
  land(home, 1)
  land(home + rng.range(0.05, 0.064), 0.2)
  strike(out, R, home, [{ hz: mix(84, 58, weight), ring: 0.16, gain: 1 }], 0.008, 0.6 * weight + 0.2)
  return take(R, finish(out, R, 1, 0.003, 0.15))
}

/** One pawl dropping behind a tooth of a winch: tk-chk. */
export function pawl(_: object, rng: Rng): Take {
  const out = tape(R, 0.24)
  const click = (at: number, force: number, hz: number): void => {
    strike(out, R, at, body(MATTER.iron, hz, rng, 0.05, 0.13), 0.00015, 0.5 * force)
    strike(out, R, at, body(MATTER.wood, rng.range(215, 250), rng, 0.05, 0.6), 0.0007, 0.62 * force)
    strike(out, R, at, body(MATTER.edge, hz * 2.6, rng, 0.08), 0.0001, 0.16 * force)
    lay(out, R, at - 0.002, breeze(rng, 0.03, 2600, 0.8, (t) => swell(t - 0.002, 0.0006, 0.004), 7000), 0.4 * force)
  }
  click(0.012, 0.5, rng.range(1020, 1120))
  click(0.012 + rng.range(0.02, 0.027), 1, rng.range(820, 900))
  return take(R, finish(out, R, 1, 0.003, 0.05))
}

/** A load of sand let go: it rushes away, thins out, and the last grains trickle after it. */
export function sandfall(_: object, rng: Rng): Take {
  const seconds = rng.range(1.75, 1.95)
  const out = tape(R, seconds)
  const full = rng.range(0.36, 0.48)
  const rush = contour([[0, 0], [0.14, 0.7], [full, 1], [full + 0.5, 0.36], [full + 0.95, 0.06], [seconds, 0]])
  grains(out, R, rng, (t) => 6200 * rush(t) + 130 * ease(0, 0.3, t) * (1 - ease(full + 0.9, seconds, t)), 6400, { low: 700, high: 5200, short: 0.0003, long: 0.0016, gain: 0.3, spread: 2.6 })
  lay(out, R, 0, breeze(rng, seconds, 1150, 0.5, rush, 5200), 0.7)
  // What slides below the surface is heard as weight.
  lay(out, R, 0, breeze(rng, seconds, 260, 0.7, (t) => rush(t) ** 1.6, 900), 0.8)
  return take(R, balance(finish(out, R, 1, 0.02, 0.3), R, 0.2))
}

type Stuff = 'stone' | 'wood' | 'metal'

/** Something heavy set down: it touches, rocks, and settles. */
export function setDown({ stuff }: { stuff: Stuff }, rng: Rng): Take {
  const out = tape(R, stuff === 'metal' ? 0.95 : 0.5)
  const again = 0.02 + rng.range(0.05, 0.078)
  if (stuff === 'stone') {
    strike(out, R, 0.02, body(MATTER.stone, rng.range(225, 275), rng, 0.09, 1.5), 0.0008, 0.8)
    strike(out, R, again, body(MATTER.stone, rng.range(290, 340), rng, 0.09, 1.3), 0.0007, 0.38)
    strike(out, R, 0.02, [{ hz: rng.range(66, 76), ring: 0.15, gain: 1 }], 0.007, 0.7)
    lay(out, R, 0, breeze(rng, 0.4, 900, 0.6, (t) => 0.5 * swell(t - 0.02, 0.001, 0.02) + 0.5 * bump(t, again + 0.03, 0.026), 4500), 0.75)
    grains(out, R, rng, (t) => 900 * bump(t, again + 0.02, 0.035), 900, { low: 900, high: 5200, short: 0.0005, long: 0.0024, gain: 0.26, spread: 2.2 })
  } else if (stuff === 'wood') {
    strike(out, R, 0.02, body(MATTER.wood, rng.range(162, 194), rng, 0.06, 1.2), 0.0004, 0.9)
    strike(out, R, again, body(MATTER.wood, rng.range(205, 235), rng, 0.06), 0.0004, 0.36)
    lay(out, R, 0, breeze(rng, 0.3, 1100, 0.7, (t) => 0.5 * swell(t - 0.02, 0.001, 0.009) + 0.2 * swell(t - again, 0.001, 0.012), 4200), 0.7)
    strike(out, R, 0.02, [{ hz: 84, ring: 0.1, gain: 1 }], 0.007, 0.35)
  } else {
    strike(out, R, 0.02, doubled(body(MATTER.iron, rng.range(268, 312), rng, 0.06, 1.7), rng, 1, 7), 0.00022, 0.75)
    strike(out, R, 0.02, body(MATTER.edge, rng.range(2200, 2700), rng, 0.08), 0.0001, 0.2)
    strike(out, R, again, body(MATTER.iron, rng.range(330, 380), rng, 0.06, 1), 0.00018, 0.3)
    strike(out, R, again + rng.range(0.03, 0.045), body(MATTER.iron, rng.range(330, 380), rng, 0.06, 0.8), 0.00018, 0.14)
    lay(out, R, 0, breeze(rng, 0.2, 2400, 0.8, (t) => 0.4 * swell(t - 0.02, 0.0006, 0.007), 6500), 0.6)
    strike(out, R, 0.02, [{ hz: 92, ring: 0.12, gain: 1 }], 0.006, 0.4)
  }
  return take(R, finish(out, R, 1, 0.003, 0.12))
}

/** Chalk on stone: two or three strokes, dry and grainy, each with a small squeal in it. */
export function scrawl(_: object, rng: Rng): Take {
  const strokes = rng.int(2, 3)
  const out = tape(R, 0.24 + strokes * 0.22)
  let at = 0.02
  for (let k = 0; k < strokes; k++) {
    const length = rng.range(0.11, 0.18)
    const lean = rng.range(0.25, 0.45) * length
    const press = (t: number): number => ease(0, lean, t) ** 0.6 * (1 - ease(length * 0.55, length, t))
    const squeal = rng.range(1550, 1950) * (k % 2 ? 1.15 : 1)
    strike(out, R, at, body(MATTER.clay, rng.range(420, 520), rng, 0.08, 0.35), 0.0006, 0.34)
    lay(out, R, at, breeze(rng, length + 0.03, squeal * 1.35, 0.9, press, 6200), 0.62)
    lay(out, R, at, groan(rng, length + 0.03, (t) => mix(210, 330, t / length) * (k % 2 ? 1.2 : 1), press, squeal, 0.016), 0.55)
    grains(out, R, rng, (t) => (t > at && t < at + length ? 520 * press(t - at) : 0), 520, { low: 1800, high: 6200, short: 0.0003, long: 0.0014, gain: 0.34, spread: 2.2 })
    at += length + rng.range(0.05, 0.085)
  }
  return take(R, finish(out, R, 1, 0.003, 0.06))
}

/** Paper handled: a slide, a crumple, the sheet settling. `big` for a map, small for a page. */
export function rustle({ big }: { big: boolean }, rng: Rng): Take {
  const seconds = big ? 0.95 : 0.5
  const out = tape(R, seconds)
  const middle = seconds * rng.range(0.36, 0.46)
  const slide = (t: number): number => 0.7 * bump(t, middle * 0.45, seconds * 0.075) + bump(t, middle, seconds * 0.06) + 0.45 * bump(t, seconds * 0.68, seconds * 0.06)
  lay(out, R, 0, breeze(rng, seconds, 2100, 0.7, slide, 7500), 0.42)
  lay(out, R, 0, breeze(rng, seconds, 620, 0.8, (t) => 0.8 * bump(t, middle, seconds * 0.035) + bump(t, seconds * 0.7, seconds * 0.028), 1600), 0.75)
  const folds = Array.from({ length: big ? 9 : 5 }, () => ({ at: rng.range(0.12, 0.8) * seconds, width: rng.range(0.006, 0.02), level: rng.range(0.3, 1) }))
  grains(out, R, rng, (t) => 160 * slide(t) + 2100 * folds.reduce((s, f) => s + f.level * bump(t, f.at, f.width), 0), 3000, { low: 1100, high: 6200, short: 0.0003, long: 0.0016, gain: 0.5, spread: 3.2 })
  return take(R, balance(finish(out, R, 1, 0.006, seconds * 0.22), R, 0.2))
}

/** A brass lens slides out (or home) in two tubes and the glass answers softly. */
export function telescope({ open }: { open: boolean }, rng: Rng): Take {
  const out = tape(R, 0.95)
  const tubes = open ? [0.02, 0.125] : [0.02, 0.105]
  tubes.forEach((at, k) => {
    const rising = open ? 1 + k * 0.22 : 1.2 - k * 0.22
    lay(out, R, at, breeze(rng, 0.1, 2300 * rising, 1.3, (t) => ease(0, 0.03, t) * (1 - ease(0.055, 0.08, t)), 6500), 0.55)
    lay(out, R, at, groan(rng, 0.1, () => 230 * rising, (t) => bump(t, 0.045, 0.018), 900 * rising, 0.012), 0.12)
    strike(out, R, at + 0.08, body(MATTER.bronze, 980 * rising, rng, 0.05, 0.045), 0.0005, 0.5)
    strike(out, R, at + 0.08, body(MATTER.wood, 330 * rising, rng, 0.05, 0.4), 0.001, 0.42)
  })
  if (open) strike(out, R, 0.215, doubled(body(MATTER.glass, 1760, rng, 0.02, 0.65), rng, 1, 4), 0.0022, 0.3)
  return take(R, finish(out, R, 1, 0.004, 0.3))
}

/**
 * Glass that sparkles: a few small bells close together with fine dust on top.
 * `notes` are MIDI pitches in the order they are touched.
 */
export function sparkle({ notes }: { notes: readonly number[] }, rng: Rng): Take {
  const out = tape(R, 1.9)
  let at = 0.012
  notes.forEach((pitch, i) => {
    const hz = hertz(pitch)
    const level = (0.72 + 0.28 * (i / Math.max(1, notes.length - 1))) * rng.range(0.92, 1)
    const ring = 1.5 * (1000 / hz) ** 0.35
    strike(out, R, at, doubled([{ hz, ring, gain: 1 }, { hz: hz * 2.01, ring: ring * 0.4, gain: 0.12 }, { hz: hz * 2.76, ring: ring * 0.42, gain: 0.3 }, { hz: hz * 5.4, ring: ring * 0.16, gain: 0.12 }], rng, 1.2, 3.4), 0.0011, level)
    at += rng.range(0.062, 0.078) * (1 + i * 0.22)
  })
  grains(out, R, rng, (t) => 240 * swell(t - 0.03, 0.05, 0.22) * (1 - ease(0.4, 0.8, t)), 200, { low: 4200, high: 9800, short: 0.004, long: 0.02, gain: 0.06, spread: 2 })
  return take(R, finish(out, R, 1, 0.002, 0.5))
}

/** A heavy door: latch, groaning hinge, and the frame it comes to rest against. */
export function hinge({ open }: { open: boolean }, rng: Rng): Take {
  const latch = (out: Float32Array, at: number, force: number): void => {
    strike(out, R, at, body(MATTER.iron, rng.range(410, 460), rng, 0.05, 0.3), 0.00022, 0.5 * force)
    strike(out, R, at + rng.range(0.028, 0.036), body(MATTER.iron, rng.range(520, 580), rng, 0.05, 0.22), 0.00018, 0.34 * force)
    strike(out, R, at, body(MATTER.edge, rng.range(1900, 2300), rng, 0.08), 0.0001, 0.24 * force)
    strike(out, R, at, body(MATTER.wood, 210, rng, 0.05, 0.8), 0.0007, 0.4 * force)
  }
  if (open) {
    const out = tape(R, 2)
    latch(out, 0.02, 0.8)
    const pace = contour([[0, 16], [0.25, 34], [0.5, 25], [0.85, 52], [1.15, 20], [1.3, 12]])
    lay(out, R, 0.14, groan(rng, 1.3, pace, contour([[0, 0.2], [0.12, 0.9], [0.45, 0.55], [0.85, 1], [1.2, 0.35], [1.3, 0]]), 236, 0.055), 0.62)
    lay(out, R, 0.1, breeze(rng, 1.6, 210, 0.6, contour([[0, 0], [0.5, 0.5], [1, 0.6], [1.6, 0]]), 800), 0.4)
    strike(out, R, 1.42, body(MATTER.wood, 92, rng, 0.06, 1.3), 0.004, 0.42)
    return take(R, finish(out, R, 1, 0.003, 0.4))
  }
  const out = tape(R, 1.45)
  lay(out, R, 0.02, groan(rng, 0.42, contour([[0, 26], [0.2, 44], [0.42, 70]]), contour([[0, 0], [0.12, 0.8], [0.34, 0.5], [0.42, 0]]), 250, 0.05), 0.24)
  lay(out, R, 0, breeze(rng, 0.5, 260, 0.6, (t) => ease(0.1, 0.42, t) * (1 - ease(0.43, 0.46, t)), 900), 0.35)
  strike(out, R, 0.44, body(MATTER.wood, 74, rng, 0.06, 1.9), 0.002, 1)
  strike(out, R, 0.44, [{ hz: 47, ring: 0.34, gain: 1 }], 0.01, 0.8)
  lay(out, R, 0.438, breeze(rng, 0.4, 230, 0.6, (t) => swell(t, 0.002, 0.045), 1800), 1.8)
  latch(out, 0.485, 0.55)
  return take(R, finish(out, R, 1, 0.003, 0.4))
}

/** Rope under load: hemp groans higher and faster the tighter it is. */
export function strain({ tension }: { tension: number }, rng: Rng): Take {
  const out = tape(R, 0.85)
  let at = 0.01
  const pitch = mix(210, 390, tension) * rng.range(0.94, 1.06)
  for (let k = 0; k < 3 && at < 0.62; k++) {
    const length = rng.range(0.13, 0.26)
    const quick = mix(26, 74, tension) * rng.range(0.85, 1.15)
    lay(out, R, at, groan(rng, length, (t) => quick * (0.7 + 0.9 * Math.sin((Math.PI * t) / length)), (t) => Math.sin((Math.PI * t) / length), pitch * (1 + k * 0.07), 0.03), [1, 0.7, 0.45][k] as number)
    at += length + rng.range(0.03, 0.09)
  }
  grains(out, R, rng, (t) => 300 * swell(t, 0.05, 0.35), 260, { low: 900, high: 3800, short: 0.0006, long: 0.003, gain: 0.12, spread: 2.4 })
  return take(R, finish(out, R, 1, 0.004, 0.2))
}

/** The slats of a signal shutter falling open one after another. */
export function slats(_: object, rng: Rng): Take {
  const out = tape(R, 0.42)
  let at = 0.01
  for (let k = 0; k < 6; k++) {
    strike(out, R, at, body(MATTER.wood, 385 * 1.07 ** k, rng, 0.05, 0.34), 0.0004, 0.5)
    strike(out, R, at, body(MATTER.iron, 1250 * 1.05 ** k, rng, 0.05, 0.06), 0.00018, 0.2)
    lay(out, R, at - 0.002, breeze(rng, 0.03, 2300, 0.8, (t) => swell(t - 0.002, 0.0005, 0.004), 6500), 0.26)
    at += rng.range(0.0125, 0.0165) * (1 - k * 0.05)
  }
  strike(out, R, at + 0.012, body(MATTER.wood, 218, rng, 0.05, 0.9), 0.0011, 0.85)
  strike(out, R, at + 0.012, doubled(body(MATTER.iron, 640, rng, 0.04, 0.7), rng, 3, 9), 0.0008, 0.09)
  return take(R, finish(out, R, 1, 0.003, 0.12))
}

/** Sunlight thrown from a mirror: a soft bright breath that opens upwards. */
export function gleam(_: object, rng: Rng): Take {
  const seconds = 1.1
  const out = tape(R, seconds)
  const glass = [76, 81, 83, 88, 93, 95].map((p) => ({ hz: hertz(p), late: rng.range(0, 0.05), level: rng.range(0.5, 1) }))
  for (const g of glass) {
    let phase = rng.next()
    for (let i = 0; i < out.length; i++) {
      const t = i / R - g.late
      if (t <= 0) continue
      phase += (g.hz * (1 + 0.004 * ease(0, 0.4, t))) / R
      out[i] = (out[i] as number) + Math.sin(phase * Math.PI * 2) * swell(t, 0.03, 0.17) * g.level * 0.2
    }
  }
  const air = breeze(rng, seconds, 5200, 0.7, () => 1, 11000)
  const opening = new Filter('band', R, 1200, 0.9)
  for (let i = 0; i < air.length; i++) {
    if (i % 32 === 0) opening.tune(1200 + 5200 * ease(0, 0.28, i / R), 0.9)
    air[i] = opening.run(air[i] as number)
  }
  lay(out, R, 0, shape(air, R, (t) => swell(t, 0.045, 0.11)), 2.6)
  return take(R, finish(out, R, 1, 0.004, 0.4))
}

/** Something falls into water; `size` 0..1 from a pebble to a person. */
export function splash({ size }: { size: number }, rng: Rng): Take {
  const seconds = mix(0.9, 1.7, size)
  const out = tape(R, seconds)
  const hit = 0.015
  const open = new Filter('low', R, 5200)
  const burst = breeze(rng, seconds, mix(1300, 560, size), 0.45, (t) => swell(t - hit, mix(0.004, 0.012, size), mix(0.035, 0.12, size)) + 0.22 * bump(t, hit + mix(0.12, 0.3, size), mix(0.04, 0.11, size)))
  for (let i = 0; i < burst.length; i++) {
    if (i % 32 === 0) open.tune(mix(5600, 1100, ease(0, mix(0.12, 0.35, size), i / R)))
    burst[i] = open.run(burst[i] as number)
  }
  lay(out, R, 0, burst, 1.1)
  // The hole in the water closes on a big bubble, then the crown falls back as drops.
  bubble(out, R, hit + mix(0.03, 0.09, size), mix(0.0055, 0.0155, size), 0.62, 0.07)
  bubble(out, R, hit + mix(0.055, 0.16, size), mix(0.004, 0.011, size), 0.34, 0.09)
  const drops = Math.round(mix(26, 130, size))
  for (let i = 0; i < drops; i++) bubble(out, R, hit + 0.02 + rng.next() ** 1.7 * seconds * 0.72, 0.0009 * mix(4, 7.5, size) ** rng.next(), rng.range(0.02, 0.15) * mix(1.1, 0.75, size), rng.range(0.02, 0.14))
  strike(out, R, hit, [{ hz: mix(120, 62, size), ring: 0.14, gain: 1 }], 0.009, 0.5 * size)
  return take(R, finish(out, R, 1, 0.003, seconds * 0.3))
}

/** One drop meeting still water: a tick, then the small round bubble it leaves behind. */
export function drop(_: object, rng: Rng): Take {
  const out = tape(R, 0.5)
  const radius = rng.range(0.0026, 0.0056)
  strike(out, R, 0.006, [{ hz: rng.range(2600, 4200), ring: 0.014, gain: 1 }], 0.0006, 0.16)
  bubble(out, R, 0.006 + rng.range(0.012, 0.022), radius, 1, rng.range(0.08, 0.14))
  if (rng.chance(0.55)) bubble(out, R, rng.range(0.07, 0.13), radius * rng.range(0.55, 0.8), 0.34, rng.range(0.06, 0.12))
  if (rng.chance(0.3)) bubble(out, R, rng.range(0.13, 0.2), radius * rng.range(0.4, 0.6), 0.16, rng.range(0.06, 0.12))
  return take(R, finish(out, R, 1, 0.002, 0.15))
}
