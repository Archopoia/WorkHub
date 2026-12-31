import * as THREE from 'three'

/** A full page colouring: every value is a painted sRGB colour. */
export interface Palette {
  skyTop: string
  skyMid: string
  skyLow: string
  cloud: string
  cloudShade: string
  sun: string
  moon: string
  /** Colour of the light itself, multiplied into everything that does not glow. */
  light: string
  /** Multiplied into anything that falls in shade: coloured shadows, never black. */
  shade: string
  ink: string
  /** Contour colour of distant things. */
  inkFar: string
  haze: string
  sand: string
  sandAlt: string
  rock: string
  rockAlt: string
  grass: string
  grassAlt: string
  water: string
}

export type PaletteKey = keyof Palette

/** Neutral midday page; regions and hours blend away from it. */
export const NOON: Palette = {
  skyTop: '#4fa3b8',
  skyMid: '#a9d6cd',
  skyLow: '#fbe7c6',
  cloud: '#fff8ea',
  cloudShade: '#f3cdb8',
  sun: '#fff6d6',
  moon: '#f2c9b0',
  light: '#ffffff',
  shade: '#bd98b8',
  ink: '#1d1826',
  inkFar: '#5b6a86',
  haze: '#f7ddc0',
  sand: '#f3d3a2',
  sandAlt: '#eab98a',
  rock: '#d98f74',
  rockAlt: '#b9727a',
  grass: '#9cc08a',
  grassAlt: '#5f9f92',
  water: '#4fb7b9',
}

/** Painted colours travel through the renderer untouched, so parsing must not convert them. */
export function paint(hex: string): THREE.Color {
  return new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace)
}

export function mixPalettes(a: Palette, b: Palette, t: number): Palette {
  const out = {} as Palette
  for (const key of Object.keys(a) as PaletteKey[]) {
    out[key] = `#${paint(a[key]).lerp(paint(b[key]), t).getHexString(THREE.LinearSRGBColorSpace)}`
  }
  return out
}
