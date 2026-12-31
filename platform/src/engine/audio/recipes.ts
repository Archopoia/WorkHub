import { createRng, type Rng } from '@/core/rng'
import { birdsong, dune, thunder } from './creatures'
import { DARK, take, tape, type Take } from './dsp'
import { clunk, drop, gleam, hinge, notch, pawl, rustle, sandfall, scrawl, setDown, slats, sparkle, splash, strain, telescope } from './hands'
import { note, stillness } from './instruments'
import { murmur } from './murmur'
import { room } from './rooms'
import { alarmCall, bowl, gongStroke, hornCall, touch, whistleCall } from './signals'
import { flap, footfall, thud, unfold } from './steps'
import { air, canvas, drift, embers, flow, foliage, insects, pouring } from './textures'

/** Everything the foundry can bake, by name. */
const RECIPES = {
  footfall, thud, flap, unfold,
  notch, clunk, pawl, setDown, sandfall, scrawl, rustle, telescope, sparkle, hinge, strain, slats, gleam, splash, drop,
  whistleCall, hornCall, gongStroke, bowl, alarmCall, touch,
  air, drift, flow, pouring, embers, foliage, canvas, insects,
  birdsong, dune, thunder,
  murmur, note, stillness, room,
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
