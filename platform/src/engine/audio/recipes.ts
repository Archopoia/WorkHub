import { createRng, type Rng } from '@/core/rng'
import { birdsong, dune, thunder } from './creatures'
import type { Take } from './dsp'
import { clunk, drop, gleam, hinge, notch, pawl, rustle, scrawl, setDown, slats, sparkle, splash, strain, telescope } from './hands'
import { dust, note, stillness } from './instruments'
import { murmur } from './murmur'
import { room } from './rooms'
import { alarmCall, bowl, gongStroke, hornCall, touch } from './signals'
import { flap, footfall, thud, unfold } from './steps'
import { air, canvas, drift, embers, flow, foliage, insects, pouring } from './textures'

/** Everything the foundry can bake, by name. */
const RECIPES = {
  footfall, thud, flap, unfold,
  notch, clunk, pawl, setDown, scrawl, rustle, telescope, sparkle, hinge, strain, slats, gleam, splash, drop,
  hornCall, gongStroke, bowl, alarmCall, touch,
  air, drift, flow, pouring, embers, foliage, canvas, insects,
  birdsong, dune, thunder,
  murmur, note, stillness, dust, room,
}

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

export function bake(o: Order): Take {
  return (RECIPES[o.recipe] as (params: object, rng: Rng) => Take)(o.params, createRng(nameOf(o)))
}
