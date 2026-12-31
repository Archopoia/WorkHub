import { useSyncExternalStore } from 'react'

/**
 * Every address of the platform, how to write one and how to read one.
 *
 * An address stands behind the # of the page. No server ever sees that part, so a job that travels
 * inside its link stays between the people who share the link, and the same files work anywhere.
 */
export const ADDRESSES = [
  '/',
  '/play',
  '/jobs',
  '/job/:id',
  '/q/:code',
  '/apply/:application',
  '/me',
  '/me/:part',
  '/house',
  '/house/:part',
  '/house/job/:id',
  '/house/job/:id/:application',
  '/observatory',
  '/observatory/:part',
] as const
export type Address = (typeof ADDRESSES)[number]

type NamesIn<A extends string> = A extends `${string}:${infer Name}/${infer Rest}` ? Name | NamesIn<Rest> : A extends `${string}:${infer Name}` ? Name : never

/** What has to be filled into an address: `{ id: string }` for '/job/:id', nothing for '/jobs'. */
export type Params<A extends Address> = { [Name in NamesIn<A>]: string }

/** An address ready for a link, as `href` writes it. A plain string such as "/jobs" does not pass, so no link can be mistyped. */
export type Way = `#/${string}`

/** Writes an address for a link: `href('/job/:id', { id })` gives "#/job/j-lantern-porter". */
export function href<A extends Address>(address: A, ...[params]: NamesIn<A> extends never ? [] : [params: Params<A>]): Way {
  const values: Readonly<Record<string, string>> = params ?? {}
  const path = address.replace(/:(\w+)/g, (_, name: string) => encodeURIComponent(values[name] ?? ''))
  return `#/${path.slice(1)}`
}

/** Goes to an address when no link was clicked: after a form was sent, after a file was read. */
export function go(way: Way): void {
  window.location.hash = way
}

/** Where somebody is. `address` is null when nothing stands there. */
export interface Here {
  address: Address | null
  params: Readonly<Record<string, string>>
  /** As it stands behind the #, for example "/job/j-lantern-porter". */
  path: string
}

/** Reads what stands behind the #. */
export function readAddress(hash: string): Here {
  const path = (hash.replace(/^#/, '') || '/').replace(/(.)\/+$/, '$1')
  const pieces = path.split('/')
  for (const address of ADDRESSES) {
    const params = fits(address.split('/'), pieces)
    if (params) return { address, params, path }
  }
  return { address: null, params: {}, path }
}

function fits(wanted: readonly string[], pieces: readonly string[]): Record<string, string> | null {
  if (wanted.length !== pieces.length) return null
  const params: Record<string, string> = {}
  for (const [i, want] of wanted.entries()) {
    const piece = pieces[i] ?? ''
    if (!want.startsWith(':')) {
      if (want !== piece) return null
      continue
    }
    const value = decoded(piece)
    if (!value) return null
    params[want.slice(1)] = value
  }
  return params
}

function decoded(piece: string): string | null {
  try {
    return decodeURIComponent(piece)
  } catch {
    return null
  }
}

/* Each step of the browser's history gets a number, so that going back lands where one had read to. */
const readTo = new Map<number, number>()
let step = 0
let newest = Date.now()
let current = readAddress('')
const followers = new Set<() => void>()

function numbered(): number {
  const state: unknown = window.history.state
  if (typeof state === 'object' && state !== null && 'step' in state && typeof state.step === 'number') return state.step
  newest += 1
  window.history.replaceState({ step: newest }, '')
  return newest
}

function arrive(): void {
  step = numbered()
  current = readAddress(window.location.hash)
}

if (typeof window !== 'undefined') {
  window.history.scrollRestoration = 'manual'
  arrive()
  window.addEventListener('hashchange', () => {
    readTo.set(step, window.scrollY)
    arrive()
    for (const tell of followers) tell()
  })
}

/** How far down this page was when it was left, in pixels; 0 when it was not open before. */
export function lastScroll(): number {
  return readTo.get(step) ?? 0
}

/** The address now, outside of components. */
export function here(): Here {
  return current
}

/** The address, for components that follow it. */
export function useHere(): Here {
  return useSyncExternalStore((tell) => {
    followers.add(tell)
    return () => followers.delete(tell)
  }, here)
}
