import { createRng, type Rng } from '@/core/rng'
import { contact, grip, lift, slide } from './contacts'
import { birdsong, bleat, dune, geese, hoof, snore, sneeze, thunder, wings } from './creatures'
import { DARK, take, tape, type Take } from './dsp'
import { clunk, drop, gleam, hinge, pawl, rustle, sandfall, scrawl, slats, sparkle, splash, strain, telescope } from './hands'
import { note, stillness } from './instruments'
import { chew, kettle, sigh } from './kitchen'
import { answer, murmur, sing } from './murmur'
import { ahem, heave, scribble, sip, slap, tongue } from './people'
import { dipper, gulps, ladle, outpour, overflow, poolStep, runnel, surge } from './pools'
import { room } from './rooms'
import { touch, whistleCall } from './signals'
import { flap, footfall, thud, unfold } from './steps'
import { air, canvas, drift, embers, flow, foliage, insects } from './textures'
import { camelBell, crack, creak, crumble, flare, goatBell, gust, jarDrum, knock, leaves, pop, roll, sail, shellGong, soundingStone, squeak, sweep, tap, wicket } from './works'

/** Everything the foundry can bake, by name. */
const RECIPES = {
  footfall, thud, flap, unfold,
  contact, grip, lift, slide,
  clunk, pawl, sandfall, scrawl, rustle, telescope, sparkle, hinge, strain, slats, gleam, splash, drop,
  camelBell, crack, creak, crumble, flare, goatBell, gust, jarDrum, knock, leaves, pop, roll, sail, shellGong, soundingStone, squeak, sweep, tap, wicket,
  chew, kettle, sigh,
  dipper, gulps, ladle, outpour, overflow, poolStep, runnel, surge,
  whistleCall, touch,
  air, drift, flow, embers, foliage, canvas, insects,
  birdsong, bleat, dune, geese, hoof, snore, sneeze, thunder, wings,
  ahem, heave, scribble, sip, slap, tongue,
  answer, murmur, sing, note, stillness, room,
}

/** Name of something that can be baked, and what has to be known for it. */
export type Recipe = keyof typeof RECIPES
export type Params<R extends Recipe> = Parameters<(typeof RECIPES)[R]>[0]

/** One sound to bake: the same order always gives the same samples. */
export interface Order {
  readonly recipe: Recipe
  readonly params: object
  readonly seed: string
}

/** Writes an order, with the recipe's own parameters checked. */
export function order<R extends Recipe>(recipe: R, params: Params<R>, seed: string | number = 0): Order {
  return { recipe, params, seed: String(seed) }
}

/** Two orders with the same name are the same sound. */
export function nameOf(o: Order): string {
  return `${o.recipe} ${JSON.stringify(o.params)} ${o.seed}`
}

/** Carries an order out; takes a few to a few hundred milliseconds. One that fails becomes a moment of silence, so that it holds up no other. */
export function bake(o: Order): Take {
  try {
    return (RECIPES[o.recipe] as (params: object, rng: Rng) => Take)(o.params, createRng(nameOf(o)))
  } catch (error) {
    console.error(`cannot bake ${nameOf(o)}`, error)
    return take(DARK, tape(DARK, 0.01))
  }
}
