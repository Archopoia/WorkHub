import { createStore } from 'zustand/vanilla'

/** How somebody likes to play. None of it changes what a place asks, and none of it is ever shown to a company. */
export interface Settings {
  /** Shows in writing what people say with hands and voice. */
  words: boolean
  /** One press closes the hands and the next opens them, instead of keeping a key down. */
  latch: boolean
  /** A steadier camera; null follows the setting of the machine. */
  calm: boolean | null
  /** Shows a key beside things whose use is still unknown. */
  keys: boolean
  /** Puts the round buttons of touch screens on every picture, for people who play with a mouse alone, a pen or a pointer moved by the head. */
  buttons: boolean
  sensitivity: number
  invertY: boolean
  /** Loudness, 0 to 1. */
  volume: number
  music: number
}

export const DEFAULT_SETTINGS: Settings = { words: false, latch: false, calm: null, keys: true, buttons: false, sensitivity: 1, invertY: false, volume: 0.8, music: 0.7 }

const KEY = 'workhub.settings'

function stored(): Settings {
  try {
    const raw = localStorage.getItem(KEY)
    const saved = raw ? (JSON.parse(raw) as Partial<Settings>) : {}
    const known = Object.keys(DEFAULT_SETTINGS) as Array<keyof Settings>
    return { ...DEFAULT_SETTINGS, ...Object.fromEntries(known.filter((k) => k in saved).map((k) => [k, saved[k]])) }
  } catch {
    // Storage is closed in some private windows: everything still works, nothing is kept.
    return DEFAULT_SETTINGS
  }
}

export const settings = createStore<Settings>(stored)

export function change(patch: Partial<Settings>): void {
  settings.setState(patch)
  try {
    localStorage.setItem(KEY, JSON.stringify(settings.getState()))
  } catch {
    // See above.
  }
}

/** Whether the camera should keep still, by choice or by the setting of the machine. */
export function isCalm(): boolean {
  return settings.getState().calm ?? globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
}

/** Nobody has chosen anything on this device yet. Where nothing can be kept, that is so every time. */
export function untouched(): boolean {
  try {
    return localStorage.getItem(KEY) === null
  } catch {
    return true
  }
}
