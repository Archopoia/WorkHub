import { STUFFS, type Stuff } from './contacts'
import { POOL_LEVELS } from './pools'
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
/** So little stray that nobody hears another note, only that it is not the same blow again. */
const HARDLY = 0.004
const FAR: Manner = { stray: 0, room: 0.9, reach: 70 }
/** Big enough to be followed across a yard. */
const WIDE: Manner = { reach: 11 }
/** Pages have no place in the world, so no echo either. */
const FLAT: Manner = { stray: 0.012, room: 0 }

/** Glass notes of each pigment: always A B D E, never the same shape. */
const PIGMENTS: ReadonlyArray<readonly number[]> = [[81, 88, 93], [83, 88, 95], [86, 93, 98], [88, 95, 100], [81, 86, 88, 93], [83, 86, 93, 95], [86, 88, 95, 98], [88, 93, 95, 100]]
/** The four notes all regions share, where a string, a bell and a creaking frame have them. */
const SHARED = [57, 59, 62, 64, 69, 71, 74, 76] as const

/** The same four over three octaves, for stones one can climb. */
const STAIR = [57, 59, 62, 64, 69, 71, 74, 76, 81, 83, 86, 88] as const

/** Heard four times a second for hours: the quietest thing the body does. */
const TREAD: Record<Surface, number> = { sand: 0.14, stone: 0.16, wood: 0.18, grass: 0.12, water: 0.15, metal: 0.16 }

function steps(run: boolean): Record<Surface, Piece> {
  return Object.fromEntries(SURFACES.map((surface) => [surface, piece('footfall', { surface, run }, 6, TREAD[surface], { room: 0.35 })])) as Record<Surface, Piece>
}

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i)

/** What answers the body of the player and the things that are held and turned. */
export const KIT = {
  walk: steps(false),
  run: steps(true),
  thud: piece('thud', {}, 4, 0.37),
  cloth: piece('flap', { flaps: 3, seconds: 0.55, hz: 620 }, 4, 0.2),
  leap: piece('flap', { flaps: 1, seconds: 0.4, hz: 760 }, 3, 0.16),
  unfold: piece('unfold', {}, 3, 0.26),
  seat: piece('clunk', { weight: 0.75 }, 4, 0.32),
  detent: piece('clunk', { weight: 0.1 }, 4, 0.18),
  lens: { on: piece('telescope', { open: true }, 2, 0.24), off: piece('telescope', { open: false }, 2, 0.21) },
  drop: piece('drop', {}, 8, 0.2, { stray: 0.12, room: 1 }),
} as const

/** A sound that is asked for by its name, and what the strength it is asked with does to it. */
export interface Word {
  /** From light to heavy or from low to high; the strength picks one. */
  readonly pieces: readonly Piece[]
  /** Loudness at strength 0; at strength 1 it is as loud as the piece. Where the strength is a height it changes nothing here. */
  readonly least: number
  /** Seconds in which the same name is not heard again: the feet of a herd are one sound, not a thousand. */
  readonly gap: number
  /** The strength that means the first of the pieces. */
  readonly from: number
}

function word(pieces: Piece | readonly Piece[], least = 0.4, gap = 0): Word {
  return { pieces: 'takes' in pieces ? [pieces] : pieces, least, gap, from: 0 }
}

/** One of two answers. Both are equally loud, however firmly a place asks for one of them. */
function answer<R extends Recipe>(recipe: R, params: Params<R>, gain: number): Word {
  return word(piece(recipe, params, 3, gain, { ...WIDE, stray: HARDLY }), 1)
}

/** The strength is a height, not a force: the same loudness from the lowest to the highest. */
function scale(pieces: readonly Piece[], from = 0): Word {
  return { pieces, least: 1, gap: 0, from }
}

/** A small thing, one for two hands, one for two arms. */
const WEIGHTS = [0.12, 0.45, 1] as const
const CONTACT: Record<Stuff, readonly [number, number, number]> = {
  stone: [0.34, 0.36, 0.39],
  wood: [0.39, 0.4, 0.42],
  metal: [0.3, 0.33, 0.35],
  clay: [0.4, 0.42, 0.45],
  cloth: [0.27, 0.28, 0.31],
  rope: [0.26, 0.25, 0.27],
  sand: [0.25, 0.26, 0.28],
}

function contactWith(stuff: Stuff): Word {
  // Paws in the sand come by the dozen.
  return word(WEIGHTS.map((weight, i) => piece('contact', { stuff, weight }, 3, CONTACT[stuff][i] as number, { reach: 7 })), stuff === 'sand' ? 0.3 : 0.2, stuff === 'sand' ? 0.07 : 0.03)
}

const pool = (up: boolean): Word => scale(range(POOL_LEVELS).map((level) => piece('poolStep', { level, up }, 2, 0.3, { stray: 0, room: 0.7, reach: 11 })), 0.35)

/**
 * Everything the game can ask for by name, in the order in which it is baked. What each name
 * means and what one sees at that moment is written down in `game/SoundBoard.ts`.
 */
export const WORDS = {
  // Pages.
  focus: word(piece('touch', { kind: 'focus' }, 3, 0.09, FLAT)),
  confirm: word(piece('touch', { kind: 'confirm' }, 2, 0.17, FLAT)),
  back: word(piece('touch', { kind: 'back' }, 2, 0.17, FLAT)),
  page: word(piece('rustle', { big: false }, 4, 0.22, FLAT)),
  // Hands.
  grip: word(piece('grip', {}, 4, 0.23)),
  lift: word(piece('lift', {}, 3, 0.25)),
  notch: word(piece('pawl', {}, 8, 0.36)),
  rope: word(piece('slide', {}, 3, 0.19)),
  creak: word(range(5).map((i) => piece('strain', { tension: i / 4 }, 2, 0.26)), 0.6),
  quill: word(piece('scribble', {}, 4, 0.18), 0.4, 0.3),
  paper: word(piece('rustle', { big: true }, 3, 0.2)),
  chalk: word(piece('scrawl', {}, 4, 0.17)),
  // Things meeting.
  ...(Object.fromEntries(STUFFS.map((stuff) => [`contact-${stuff}`, contactWith(stuff)])) as Record<`contact-${Stuff}`, Word>),
  'contact-water': word([0.2, 0.22, 0.24, 0.25].map((gain, i) => piece('splash', { size: i / 3 }, 3, gain, { reach: 8 })), 0.4, 0.03),
  // Water.
  drop: word(KIT.drop),
  pour: word(piece('outpour', {}, 3, 0.22, WIDE)),
  channel: word(piece('runnel', {}, 3, 0.2, WIDE)),
  spill: word(piece('overflow', {}, 3, 0.2, WIDE)),
  water: word(piece('surge', {}, 2, 0.31, { reach: 20 })),
  'pool-up': pool(true),
  'pool-down': pool(false),
  heron: answer('dipper', { dry: false }, 0.27),
  'heron-dry': answer('dipper', { dry: true }, 0.31),
  eel: word(piece('gulps', {}, 3, 0.2, WIDE)),
  ladle: word(piece('ladle', {}, 3, 0.26, WIDE)),
  // Works.
  wicket: word(piece('wicket', {}, 3, 0.32, WIDE)),
  gate: word(piece('hinge', { open: true }, 2, 0.25, WIDE)),
  'gate-shut': word(piece('hinge', { open: false }, 2, 0.29, WIDE)),
  squeak: word(piece('squeak', {}, 3, 0.18)),
  roll: word(piece('roll', {}, 3, 0.3, WIDE)),
  clack: word([KIT.detent, KIT.seat], 0.5),
  knock: word(range(3).map((i) => piece('knock', { weight: i / 2 }, 3, 0.31, WIDE)), 0.4),
  tock: answer('tap', { rings: false }, 0.3),
  ring: answer('tap', { rings: true }, 0.3),
  pop: word(piece('pop', {}, 3, 0.3, WIDE)),
  crack: word(piece('crack', {}, 3, 0.28, WIDE)),
  crumble: word(piece('crumble', {}, 2, 0.25, WIDE)),
  sandfall: word(piece('sandfall', {}, 3, 0.21)),
  shutter: word(piece('slats', {}, 4, 0.22, WIDE)),
  flare: word(piece('flare', {}, 2, 0.26, { reach: 30 })),
  flash: word(piece('gleam', {}, 2, 0.12, { stray: 0, reach: 12 })),
  mirror: scale(SHARED.slice(0, 7).map((pitch) => piece('creak', { pitch: pitch + 12 }, 2, 0.21, { stray: 0, reach: 9 }))),
  string: scale(SHARED.map((pitch) => piece('note', { instrument: 'pluck', pitch, length: 1, force: 0.7 }, 1, 0.25, TUNED))),
  'sounding-stone': scale(STAIR.map((pitch) => piece('soundingStone', { pitch }, 1, 0.24, { stray: 0, room: 0.7, reach: 14 }))),
  drum: word([piece('jarDrum', { low: false }, 3, 0.31, WIDE), piece('jarDrum', { low: true }, 3, 0.31, WIDE)], 0.5),
  broom: word(piece('sweep', {}, 3, 0.16, WIDE)),
  bell: word(piece('camelBell', {}, 2, 0.25, { ...TUNED, stray: HARDLY })),
  'goat-bell': word(piece('goatBell', {}, 5, 0.2, { ...WIDE, stray: HARDLY })),
  gong: word(piece('shellGong', {}, 2, 0.29, TUNED)),
  pigment: scale(PIGMENTS.map((notes) => piece('sparkle', { notes }, 1, 0.11, { stray: 0, reach: 8 }))),
  // Tables and ovens.
  kettle: word(piece('kettle', {}, 1, 0.17, FAR)),
  sigh: word(piece('sigh', {}, 3, 0.24, WIDE)),
  // Creatures.
  chew: word(piece('chew', {}, 3, 0.22, WIDE)),
  bleat: word(piece('bleat', {}, 7, 0.26, { stray: 0.06, reach: 16 })),
  hoof: word(piece('hoof', {}, 8, 0.2, { stray: 0.09, reach: 9 }), 0.4, 0.04),
  wings: word(piece('wings', {}, 4, 0.2)),
  bird: word((['fluter', 'dove', 'hoopoe'] as const).map((bird) => piece('birdsong', { bird }, 1, 0.075, TUNED)), 0.4),
  geese: word(piece('geese', {}, 2, 0.24, FAR)),
  snore: word(piece('snore', {}, 2, 0.26, { reach: 16 })),
  sneeze: word(piece('sneeze', {}, 2, 0.31, WIDE)),
  // People.
  whistle: word(piece('whistleCall', {}, 3, 0.09, { ...FAR, stray: 0.015 })),
  tongue: word(piece('tongue', {}, 3, 0.2, WIDE)),
  throat: word(piece('ahem', {}, 3, 0.24)),
  sip: word(piece('sip', {}, 3, 0.13)),
  slap: word(piece('slap', {}, 4, 0.28, WIDE)),
  heave: word(piece('heave', {}, 3, 0.27, WIDE)),
  // Weather.
  gust: word(piece('gust', {}, 2, 0.31, { reach: 40 })),
  sail: word(piece('sail', {}, 3, 0.36, { reach: 14 })),
  leaves: word(piece('leaves', {}, 3, 0.15)),
} as const satisfies Record<string, Word>

/** A name of the vocabulary. */
export type SoundName = keyof typeof WORDS

type Tree = Piece | Word | readonly Tree[] | { readonly [name: string]: Tree }

/** Every take of these pieces, most urgent first. */
export function takesOf(tree: Tree): Order[] {
  if ('takes' in tree) return [...(tree as Piece).takes]
  if ('pieces' in tree) return takesOf((tree as Word).pieces)
  return Object.values(tree as Record<string, Tree>).flatMap((t) => takesOf(t))
}
