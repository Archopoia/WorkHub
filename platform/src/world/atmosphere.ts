import { mixPalettes, NOON, type Palette } from '@/engine/render/palette'

/** Hours an adventure can take place in. Purely a matter of mood. */
export type Hour = 'dawn' | 'noon' | 'dusk' | 'night'

export interface Atmosphere {
  palette: Palette
  /**
   * Direction towards the sun or, at night, the moon, in the axes of a place whose road arrives from +z:
   * light falls over the shoulder of whoever comes in, onto what they walk up to.
   */
  sun: readonly [number, number, number]
  night: number
  haze: number
}

const HOURS: Record<Hour, Atmosphere> = {
  noon: { palette: NOON, sun: [-0.64, 0.6, 0.48], night: 0, haze: 0.0011 },
  dawn: {
    palette: {
      ...NOON,
      skyTop: '#6f9fc4',
      skyMid: '#f0c4b8',
      skyLow: '#fde3b0',
      cloud: '#fff1df',
      cloudShade: '#e9a99b',
      sun: '#fff0b8',
      moon: '#e8b6b4',
      light: '#fff3e2',
      shade: '#a58fc4',
      haze: '#f8d3b4',
      inkFar: '#75698f',
    },
    sun: [-0.8, 0.3, 0.46],
    night: 0,
    haze: 0.0014,
  },
  dusk: {
    palette: {
      ...NOON,
      skyTop: '#5b5a94',
      skyMid: '#e88f7c',
      skyLow: '#fbd07c',
      cloud: '#ffd9a8',
      cloudShade: '#c96f78',
      sun: '#ffe08a',
      moon: '#f3cf9f',
      light: '#ffe2c4',
      shade: '#9477ac',
      haze: '#f3b187',
      inkFar: '#6d5480',
    },
    sun: [0.82, 0.26, 0.42],
    night: 0,
    haze: 0.0014,
  },
  night: {
    palette: {
      ...NOON,
      skyTop: '#16213f',
      skyMid: '#24476a',
      skyLow: '#4c7c92',
      cloud: '#5d86a0',
      cloudShade: '#395a7c',
      sun: '#fdf3cf',
      moon: '#f7e9c4',
      light: '#8fa9d6',
      shade: '#8d86bd',
      ink: '#0b0d1a',
      inkFar: '#1d2c4a',
      haze: '#3b6480',
    },
    sun: [-0.46, 0.66, 0.44],
    night: 1,
    haze: 0.0012,
  },
}

/** Light tint each compass region lays over the sand; index k is the region at k * 45 degrees. */
export const REGION_TINTS: readonly string[] = ['#e9e2f4', '#f7e8cf', '#e6e8e6', '#f2cdbd', '#f8dfc0', '#e3efdf', '#f6d3da', '#dfe6f7']

/** Sky accent of each region, blended into the hour. */
const REGION_SKIES: ReadonlyArray<Partial<Palette>> = [
  { skyTop: '#5b8fc0', skyMid: '#b9cfe2', cloudShade: '#c9b9dc' },
  { skyTop: '#4fa3b8', skyMid: '#bfe0c8', skyLow: '#fdeebc' },
  { skyTop: '#6aa9a5', skyMid: '#c6dccb', skyLow: '#f6ead2' },
  { skyTop: '#8a7fb0', skyMid: '#f0b9a6', skyLow: '#fddcae', cloudShade: '#dd8f86' },
  { skyTop: '#e39a6a', skyMid: '#f7cf9a', skyLow: '#fdeac6', cloudShade: '#e2a283' },
  { skyTop: '#4f9f98', skyMid: '#a9d8bf', skyLow: '#fbeec6', cloudShade: '#d7c7a0' },
  { skyTop: '#a27ab0', skyMid: '#f0bcc4', skyLow: '#fde3cf', cloudShade: '#d58aa4' },
  { skyTop: '#4d79b8', skyMid: '#b0b8e4', skyLow: '#f6dcea', cloudShade: '#b59ad0' },
]

export function atmosphereOf(hour: Hour, region: number | null, strength = 0.75): Atmosphere {
  const base = HOURS[hour]
  if (region === null || hour === 'night') return base
  const accent = { ...base.palette, ...REGION_SKIES[((region % 8) + 8) % 8] }
  const k = hour === 'noon' ? strength : strength * 0.35
  return { ...base, palette: mixPalettes(base.palette, accent, k) }
}

const ROUND: readonly Hour[] = ['dawn', 'noon', 'dusk', 'night']

/** The air at any time of a day: 0 dawn, 1 noon, 2 dusk, 3 night, 4 dawn again, and everything in between. */
export function airAt(time: number, region: number | null = null): Atmosphere {
  const from = Math.floor(time)
  const hour = (i: number): Atmosphere => atmosphereOf(ROUND[((i % 4) + 4) % 4] as Hour, region)
  return from === time ? hour(from) : mixAtmospheres(hour(from), hour(from + 1), time - from)
}

/** Moves smoothly from one mood to another. */
export function mixAtmospheres(a: Atmosphere, b: Atmosphere, t: number): Atmosphere {
  const m = (x: number, y: number): number => x + (y - x) * t
  return {
    palette: mixPalettes(a.palette, b.palette, t),
    sun: [m(a.sun[0], b.sun[0]), m(a.sun[1], b.sun[1]), m(a.sun[2], b.sun[2])],
    night: m(a.night, b.night),
    haze: m(a.haze, b.haze),
  }
}

/** The same air with its light turned for a place that is itself turned by `yaw`. */
export function facing(air: Atmosphere, yaw: number): Atmosphere {
  const [x, y, z] = air.sun
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)]
  return { ...air, sun: [x * c + z * s, y, z * c - x * s] }
}
