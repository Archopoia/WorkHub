import * as THREE from 'three'
import type { Figure } from '@/engine/figure/Figure'
import { still, type Assembly, type Vec } from '@/engine/kit/furnishing/craft'
import type { LocalSolid, Prop } from '@/engine/kit/prop'

/** How a thing travels: before the chest in both arms, on a shoulder, from one hand, or rolled like a wheel. */
export type Carry = 'front' | 'shoulder' | 'hand' | 'roll'

/** What it is made of, for what is heard and thrown up when it lands. */
export type Stuff = 'stone' | 'wood' | 'metal' | 'clay' | 'cloth' | 'rope' | 'sand' | 'water'

/** What the hands of the game ask of a thing. Spread it: `ctx.item({ id, x, z, ...thing.item })`. */
export interface InHand {
  /** What places and people know it by. */
  kind: string
  object: THREE.Object3D
  carry: Carry
  /** Half its width where the hands are, metres. */
  radius: number
  height: number
  stuff: Stuff
  /** 0 a letter, 1 a boulder. */
  weight: number
  /** Turns long things so that they point ahead on a shoulder. */
  turn?: THREE.Euler
}

/** Where a thing sits on whoever holds it in its own way: the place of its origin, from between the feet, and its turn. The body looks along -z. */
export interface Stance {
  at: THREE.Vector3
  turn: THREE.Euler
}

/**
 * Something hands can take. It rests on y = 0 with its origin in the middle of its base and shows its telling side to +z.
 * Whoever holds it stands on that side, their right hand at its +x.
 */
export interface Thing extends Prop {
  readonly item: InHand
  /** Where the palms close on it, in its own axes. Things for one hand have no left one. */
  readonly grips: { readonly right: THREE.Vector3; readonly left: THREE.Vector3 | null }
  /** The point that lies on the line, hook or rail it hangs from, in its own axes. */
  readonly hook: THREE.Vector3
  /** For things with a way of their own to be held: instruments, a tray, a fan. */
  readonly stance?: Stance
}

/** What is noted down about a kind of thing. */
export interface Card {
  carry: Carry
  radius: number
  height: number
  stuff: Stuff
  weight: number
  /** The right palm, and the left one if it takes both. */
  grips: readonly [Vec, Vec?]
  /** The right palm unless it says otherwise. */
  hook?: Vec
  turn?: Vec
  stance?: { at: Vec; turn: Vec }
  solids?: LocalSolid[]
}

/** Turns something built into a thing, with whatever moves on it. */
export function asThing<Moves extends object>(kind: string, object: THREE.Object3D, card: Card, moves: Moves): Thing & Moves {
  const { carry, radius, height, stuff, weight, grips, hook = grips[0], turn, stance, solids = [] } = card
  object.name = kind
  const base: Thing = {
    object,
    solids,
    item: { kind, object, carry, radius, height, stuff, weight, ...(turn ? { turn: new THREE.Euler(...turn) } : {}) },
    grips: { right: new THREE.Vector3(...grips[0]), left: grips[1] ? new THREE.Vector3(...grips[1]) : null },
    hook: new THREE.Vector3(...hook),
    ...(stance ? { stance: { at: new THREE.Vector3(...stance.at), turn: new THREE.Euler(...stance.turn) } } : {}),
  }
  return Object.assign(base, moves)
}

/** One rigid piece of a thing. It is built once for each set of options, and all copies share it. */
export function piece(name: string, options: object, build: (a: Assembly) => void): THREE.Object3D {
  return still(`goods.${name}`, options, [], build).object
}

/** A thing without moving parts. */
export function thing(kind: string, options: object, card: Card, build: (a: Assembly) => void): Thing {
  return asThing(kind, piece(kind, options, build), card, {})
}

/** The same thing larger or smaller. What hands know about it grows along. */
export function sized<T extends Thing>(of: T, factor: number): T {
  of.object.scale.multiplyScalar(factor)
  of.item.radius *= factor
  of.item.height *= factor
  of.solids = of.solids.map((s) => ({
    ...s,
    x: s.x * factor,
    z: s.z * factor,
    top: s.top * factor,
    ...(s.bottom === undefined ? {} : { bottom: s.bottom * factor }),
    ...(s.radius === undefined ? {} : { radius: s.radius * factor }),
    ...(s.half === undefined ? {} : { half: [s.half[0] * factor, s.half[1] * factor] as const }),
  }))
  return of
}

/** Hangs a thing up. What is returned goes where the line, hook or rail is; turning it lets the thing swing. */
export function hung(of: Thing): THREE.Group {
  const pivot = new THREE.Group()
  pivot.name = `${of.item.kind} hung up`
  of.object.position.copy(of.hook).multiply(of.object.scale).negate()
  pivot.add(of.object)
  return pivot
}

/**
 * How a person holds a thing: before the `chest`; `away` at arm's length, as one holds what one cannot stand;
 * `high` over the head on both palms; on the `shoulder`; at the `side`, from one hand; on the `head`; on the `back`;
 * or in the `own` way of things that have one.
 */
export type Way = 'chest' | 'away' | 'high' | 'shoulder' | 'side' | 'head' | 'back' | 'own'

/** Where the middle of the palms goes, for a person of size 1 who looks along -z. No arm reaches farther than .56 m. */
const PALMS: Record<'chest' | 'away' | 'high' | 'side', Vec> = {
  chest: [0, 1.06, -0.34],
  away: [0.05, 1.25, -0.5],
  high: [0, 1.9, -0.06],
  side: [0.28, 0.88, -0.05],
}

const P = new THREE.Vector3()
const Q = new THREE.Quaternion()
const palms = new WeakMap<Thing, { right: THREE.Vector3; left: THREE.Vector3 }>()
const depths = new WeakMap<Thing, number>()

/** How far a thing reaches towards its back, metres. */
function behind(of: Thing): number {
  let depth = depths.get(of)
  if (depth === undefined) {
    const { object } = of
    const [p, q] = [object.position.clone(), object.quaternion.clone()]
    object.position.set(0, 0, 0)
    object.quaternion.identity()
    depths.set(of, (depth = -new THREE.Box3().setFromObject(object).min.z))
    object.position.copy(p)
    object.quaternion.copy(q)
  }
  return depth
}

/**
 * Puts a thing into the hands of a person and the hands on the thing. Both must live in the same space.
 * Call it on every frame, after the person has been placed and before `figure.update`.
 */
export function hold(figure: Figure, of: Thing, way: Way): void {
  const { object, grips, item, stance } = of
  const body = figure.object
  const size = body.scale.x
  object.quaternion.copy(body.quaternion)
  if (way === 'own' && stance) {
    P.copy(stance.at)
    object.quaternion.multiply(Q.setFromEuler(stance.turn))
  } else if (way === 'head') P.set(0, 1.79, 0)
  else if (way === 'back') P.set(0, 1.44 - item.height / size, 0.15 + behind(of) / size)
  else if (way === 'shoulder') {
    P.set(0.23, 1.49, 0)
    if (item.turn) object.quaternion.multiply(Q.setFromEuler(item.turn))
  } else {
    // The thing goes where its grips meet the palms.
    P.copy(grips.right)
    if (grips.left) P.add(grips.left).multiplyScalar(0.5)
    P.multiply(object.scale).divideScalar(-size)
    const [x, y, z] = PALMS[way === 'own' ? 'chest' : way]
    P.set(P.x + x, P.y + y, P.z + z)
  }
  object.position.copy(P.multiplyScalar(size).applyQuaternion(body.quaternion).add(body.position))
  object.updateMatrix()
  if (way === 'back') {
    figure.reach.right = figure.reach.left = null
    return
  }
  let palm = palms.get(of)
  if (!palm) palms.set(of, (palm = { right: new THREE.Vector3(), left: new THREE.Vector3() }))
  figure.reach.right = palm.right.copy(grips.right).applyMatrix4(object.matrix)
  figure.reach.left = grips.left ? palm.left.copy(grips.left).applyMatrix4(object.matrix) : null
}
