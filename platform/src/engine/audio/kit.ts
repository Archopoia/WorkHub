import { order, type Order, type Params, type Recipe } from './recipes'
import { SURFACES, type Surface } from './steps'

/** One thing that can be heard at a touch, in several takes so that it never sounds pasted. */
export interface Piece {
  readonly takes: readonly Order[]
  readonly gain: number
  /** Share by which speed and loudness may stray from take to take. */
  readonly stray: number
  /** Share sent to the reverb. */
  readonly room: number
  /** Metres at which it is half as loud. */
  readonly reach: number
}

/** What a piece may differ in from an everyday sound at arm's length. */
type Manner = Partial<Omit<Piece, 'takes' | 'gain'>>

function piece<R extends Recipe>(recipe: R, params: Params<R>, takes: number, gain: number, { stray = 0.045, room = 0.45, reach = 5 }: Manner = {}): Piece {
  return { takes: Array.from({ length: takes }, (_, i) => order(recipe, params, i)), gain, stray, room, reach }
}

/** Tuned things keep their pitch and are heard from afar. */
const TUNED: Manner = { stray: 0, room: 0.6, reach: 24 }
const FAR: Manner = { stray: 0, room: 0.9, reach: 70 }
/** The interface has no place in the world, so no echo either. */
const FLAT: Manner = { stray: 0.012, room: 0 }

/** Glass notes of each pigment: always A B D E, never the same shape. */
const PIGMENTS: ReadonlyArray<readonly number[]> = [[81, 88, 93], [83, 88, 95], [86, 93, 98], [88, 95, 100], [81, 86, 88, 93], [83, 86, 93, 95], [86, 88, 95, 98], [88, 93, 95, 100]]
/** How many pigments, alarms and bells there are to choose from. */
export const PIGMENT_COLORS = PIGMENTS.length
export const ALARM_KINDS = 6
export const BELL_STEPS = 8

const WALK: Record<Surface, number> = { sand: 0.2, stone: 0.24, wood: 0.27, grass: 0.17, water: 0.22, metal: 0.24 }

function steps(run: boolean): Record<Surface, Piece> {
  return Object.fromEntries(SURFACES.map((surface) => [surface, piece('footfall', { surface, run }, 6, WALK[surface], { room: 0.35 })])) as Record<Surface, Piece>
}

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i)

/** Everything that must answer at once. Listed in the order in which it is baked. */
export const KIT = {
  focus: piece('touch', { kind: 'focus' }, 3, 0.09, FLAT),
  confirm: piece('touch', { kind: 'confirm' }, 2, 0.17, FLAT),
  back: piece('touch', { kind: 'back' }, 2, 0.17, FLAT),
  page: piece('rustle', { big: false }, 4, 0.22, FLAT),
  walk: steps(false),
  run: steps(true),
  thud: piece('thud', {}, 4, 0.37),
  cloth: piece('flap', { flaps: 3, seconds: 0.55, hz: 620 }, 4, 0.2),
  leap: piece('flap', { flaps: 1, seconds: 0.4, hz: 760 }, 3, 0.16),
  unfold: piece('unfold', {}, 3, 0.26),
  notch: piece('notch', {}, 8, 0.29),
  seat: piece('clunk', { weight: 0.75 }, 4, 0.32),
  detent: piece('clunk', { weight: 0.1 }, 4, 0.18),
  ratchet: piece('pawl', {}, 8, 0.29),
  stone: piece('setDown', { stuff: 'stone' }, 4, 0.27),
  wood: piece('setDown', { stuff: 'wood' }, 4, 0.33),
  metal: piece('setDown', { stuff: 'metal' }, 4, 0.22),
  sand: piece('sandfall', {}, 3, 0.2),
  chalk: piece('scrawl', {}, 5, 0.17),
  paper: piece('rustle', { big: true }, 3, 0.24),
  lens: { on: piece('telescope', { open: true }, 2, 0.24), off: piece('telescope', { open: false }, 2, 0.21) },
  shutter: piece('slats', {}, 4, 0.25),
  flash: piece('gleam', {}, 2, 0.2, { stray: 0, reach: 12 }),
  splash: range(4).map((i) => piece('splash', { size: i / 3 }, 3, 0.2 + 0.03 * i)),
  drop: piece('drop', {}, 8, 0.2, { stray: 0.12, room: 1 }),
  rope: range(5).map((i) => piece('strain', { tension: i / 4 }, 2, 0.24)),
  door: { open: piece('hinge', { open: true }, 2, 0.25, { reach: 7 }), close: piece('hinge', { open: false }, 2, 0.29, { reach: 9 }) },
  pigment: PIGMENTS.map((notes) => piece('sparkle', { notes }, 1, 0.2, { stray: 0, reach: 8 })),
  bell: range(BELL_STEPS).map((step) => piece('bowl', { step }, 1, 0.19, TUNED)),
  alarm: range(ALARM_KINDS).map((kind) => piece('alarmCall', { kind }, 1, [0.3, 0.13, 0.16, 0.16, 0.3, 0.16][kind] as number, { ...TUNED, room: 0.35 })),
  whistle: piece('whistleCall', {}, 3, 0.07, { ...FAR, stray: 0.015 }),
  horn: piece('hornCall', {}, 1, 0.15, FAR),
  gong: piece('gongStroke', {}, 1, 0.27, FAR),
}

type Tree = Piece | readonly Tree[] | { readonly [name: string]: Tree }

/** Every take of the kit, most urgent first. */
export function takesOf(tree: Tree = KIT): Order[] {
  if ('takes' in tree) return [...(tree as Piece).takes]
  return Object.values(tree as Record<string, Tree>).flatMap((t) => takesOf(t))
}
