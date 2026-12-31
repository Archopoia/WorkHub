/** The four hours a landscape can have. Each room of the platform keeps one, so that people see where they are. */
export const HOUR_IDS = ['dawn', 'noon', 'dusk', 'night'] as const
export type Hour = (typeof HOUR_IDS)[number]

/** Every colour of one hour. They follow the light of the world in src/world/atmosphere.ts, flattened for paper. */
export interface Light {
  /** From the top of the sky down to the horizon, in flat steps. */
  sky: readonly string[]
  moon: string
  moonShade: string
  cloud: string
  cloudShade: string
  ink: string
  /** Ink of things far away. */
  farInk: string
  /** The plain, from the horizon towards us. */
  ground: readonly [far: string, middle: string, near: string]
  sand: string
  sandShade: string
  rock: string
  rockShade: string
  farRock: string
  farRockShade: string
  grass: string
  grassDeep: string
  water: string
  waterShine: string
  /** What the bed looks like while the river is away. */
  bed: string
  /** Shadows thrown on the ground. */
  shadow: string
  /** Mixed into every coloured thing, a little by day and a lot by night. */
  veil: readonly [color: string, share: number]
}

export const LIGHT: Readonly<Record<Hour, Light>> = {
  dawn: {
    sky: ['#7fa9c6', '#9cb7c8', '#bcc3c5', '#dcc8be', '#f2cfba', '#f9dcb8', '#fdebc8'],
    moon: '#f7d9c6',
    moonShade: '#e8b9b4',
    cloud: '#fff1df',
    cloudShade: '#eeb8a8',
    ink: '#1d1826',
    farInk: '#8a6f93',
    ground: ['#f6d9c4', '#f7dcbd', '#f5d3ae'],
    sand: '#f9dfbf',
    sandShade: '#dfa79c',
    rock: '#dc9581',
    rockShade: '#a86a78',
    farRock: '#e6b7a9',
    farRockShade: '#c893a0',
    grass: '#a9c795',
    grassDeep: '#6fa694',
    water: '#6fc0c0',
    waterShine: '#fff1df',
    bed: '#fcebd2',
    shadow: '#c08d9c',
    veil: ['#e9a99b', 0.08],
  },
  noon: {
    sky: ['#5fb0bf', '#78bcc6', '#92c8cb', '#acd3cd', '#c8dccb', '#e3e3c8', '#f8e8c8'],
    moon: '#f3d7bd',
    moonShade: '#e2b7a5',
    cloud: '#fff8ea',
    cloudShade: '#f0bfa9',
    ink: '#1d1826',
    farInk: '#6a7690',
    ground: ['#f3dcb4', '#f2d2a0', '#eec48c'],
    sand: '#f6d9a8',
    sandShade: '#d9956f',
    rock: '#d98f74',
    rockShade: '#9c5a5a',
    farRock: '#dcaf97',
    farRockShade: '#b98a8f',
    grass: '#9cc08a',
    grassDeep: '#5f9f92',
    water: '#4fb7b9',
    waterShine: '#e6f6ec',
    bed: '#fbe8c4',
    shadow: '#b98587',
    veil: ['#fff8ea', 0],
  },
  dusk: {
    sky: ['#4f4f86', '#74609a', '#9f7199', '#c98190', '#e6967f', '#f4b179', '#fbd07c'],
    moon: '#f9dca6',
    moonShade: '#eab487',
    cloud: '#ffd9a8',
    cloudShade: '#d27a7a',
    ink: '#1d1826',
    farInk: '#74507f',
    ground: ['#f2b880', '#eda874', '#e0936b'],
    sand: '#f6bd80',
    sandShade: '#b9657a',
    rock: '#cd6f5d',
    rockShade: '#7f4468',
    farRock: '#cf8a86',
    farRockShade: '#a1668a',
    grass: '#a3b070',
    grassDeep: '#5c8a80',
    water: '#6fa9b8',
    waterShine: '#ffe3b0',
    bed: '#f9cf9b',
    shadow: '#9a5674',
    veil: ['#c96f78', 0.14],
  },
  night: {
    sky: ['#131b38', '#18254a', '#1e335b', '#26446b', '#31577b', '#3f6c89', '#558399'],
    moon: '#fdf3cf',
    moonShade: '#d9d6b8',
    cloud: '#6f93ad',
    cloudShade: '#40607f',
    ink: '#0b0d1a',
    farInk: '#22345a',
    ground: ['#5f86a0', '#527695', '#43648a'],
    sand: '#6c91ad',
    sandShade: '#35507c',
    rock: '#56749b',
    rockShade: '#2c416d',
    farRock: '#4d7391',
    farRockShade: '#3a5b80',
    grass: '#4f8a8c',
    grassDeep: '#2f6377',
    water: '#8fc6cf',
    waterShine: '#fdf3cf',
    bed: '#7fa2b8',
    shadow: '#2d4470',
    veil: ['#24406e', 0.42],
  },
}

/** Lays one flat colour over another; share 0 leaves the first, 1 gives the second. */
export function mix(a: string, b: string, share: number): string {
  const part = (hex: string, i: number): number => Number.parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
  return `#${[0, 1, 2]
    .map((i) =>
      Math.round(part(a, i) + (part(b, i) - part(a, i)) * share)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}
