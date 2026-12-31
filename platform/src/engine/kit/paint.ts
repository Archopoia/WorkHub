/**
 * The paint box. Everything in the world is coloured from these pots so scenes built
 * by different hands still belong to the same album.
 */
export const PAINT = {
  bone: '#f4ead6',
  cream: '#f1dcb6',
  sand: '#e9c79c',
  ochre: '#dba65f',
  clay: '#d98f74',
  terracotta: '#c56f56',
  coral: '#ec8d7a',
  rose: '#eebfb4',
  crimson: '#c4343f',
  gold: '#f0c04f',
  lemon: '#f7e08a',
  olive: '#a9a865',
  moss: '#7fa56f',
  leaf: '#9cc08a',
  jade: '#5f9f92',
  turquoise: '#4fb7b9',
  sky: '#9bd3d6',
  azure: '#4a8fb5',
  navy: '#2f4a6d',
  plum: '#7a4b78',
  lavender: '#b9a5cf',
  mauve: '#b9727a',
  wood: '#c08a5b',
  bark: '#8c6350',
  iron: '#6b7486',
  slate: '#4b5469',
  night: '#2a2740',
  skinA: '#f0c3a0',
  skinB: '#d99f78',
  skinC: '#a86f50',
  skinD: '#74493a',
} as const

export type PaintName = keyof typeof PAINT
