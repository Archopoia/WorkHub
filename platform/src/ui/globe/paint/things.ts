import type { House } from '@/hiring/model'
import { FRONT_DRAWINGS } from '../draw/fronts'
import { HUB_THINGS } from '../draw/hub'
import { LANDMARK_DRAWINGS } from '../draw/landmarks'
import { PLACE_DRAWINGS } from '../draw/places'
import { dryBasin, PLANT_DRAWINGS } from '../draw/plants'
import { PAINT as P, REGIONS } from '../palette'
import type { Paper } from '../paper'
import type { Scene } from '../scene'
import { paleOf, type Motif, type Sprite, type Sprites } from '../sprites'
import { VEIL } from './course'
import { DRY, levelAt } from './river'

/** A House that stands at its spring. */
export interface Standing {
  /** The job it has open. */
  id: string
  /** Its foot, a point of the ground. */
  at: number
  front: House['front']
  color: House['color']
  size: number
  /** How much of it has come out of the ground: 1, except while it opens. */
  risen: number
}

/** What a finger or a mouse can point at. */
export interface Target {
  kind: 'job' | 'place' | 'landmark'
  /** The job, the spot of the map, or the number of the landmark; `hub` for the square in the middle. */
  id: string
}

/** Something that stands on the land and rises against the sky. */
export interface Thing {
  at: number
  motif: Motif
  target: Target | null
  risen: number
}

/** A thing and where it is on the paper. */
export interface Placed {
  thing: Thing
  sprite: Sprite
  x: number
  y: number
  z: number
  lean: number
  /** How much of it stands above the ground, up to 1. What has none is not in the picture. */
  risen: number
}

/** Everything that stands on the land while the river carries these levels. What is to be seen first comes first. */
export function thingsOf(scene: Scene, levels: Float32Array, houses: readonly Standing[], sprites: Sprites): Thing[] {
  const out: Thing[] = []
  for (const [i, draw] of LANDMARK_DRAWINGS.entries()) out.push({ at: scene.landmarks[i] ?? 0, motif: sprites.motif(`landmark ${i}`, draw, 1, false), target: { kind: 'landmark', id: String(i) }, risen: 1 })
  for (const [i, { draw }] of HUB_THINGS.entries()) out.push({ at: scene.towers[i] ?? 0, motif: sprites.motif(`hub ${i}`, draw, 1, false), target: { kind: 'landmark', id: 'hub' }, risen: 1 })
  for (const o of scene.rounds) {
    const level = levelAt(o, levels)
    if (o.spot.kind === 'spring' && level <= DRY) out.push({ at: o.at, motif: sprites.motif('dry basin', dryBasin, 1, false), target: null, risen: 1 })
    const place = o.spot.station && PLACE_DRAWINGS[o.spot.station]
    const awake = level > 0.5
    if (place) out.push({ at: o.at, motif: sprites.motif(`${o.spot.station} ${awake}`, (b) => place(b, awake), 0.92, false), target: { kind: 'place', id: o.spot.id }, risen: 1 })
  }
  for (const h of houses) out.push({ at: h.at, motif: sprites.motif(`${h.front} ${h.color}`, (b) => FRONT_DRAWINGS[h.front](b, P[h.color]), h.size, false), target: { kind: 'job', id: h.id }, risen: h.risen })
  for (const s of scene.sprouts) {
    const region = REGIONS[s.direction]
    if (region && (levels[s.level] ?? 0) >= s.needs) out.push({ at: s.at, motif: sprites.motif(`${s.kind} ${s.direction} ${s.shape}`, (b) => PLANT_DRAWINGS[s.kind](b, region), s.size, true), target: null, risen: 1 })
  }
  return out
}

/**
 * How far a thing leans to the right, in radians, by where it stands on the ball (counted in radii from
 * the middle, y up). On so small a world everything points away from the middle. In the open half of
 * the picture that only shows near the rim, and at the bottom hardly at all: nobody can read a House
 * that stands on its head.
 */
export function leanAt(x: number, y: number): number {
  const far = Math.min(1, Math.hypot(x, y))
  if (far < 1e-6) return 0
  const outwards = Math.atan2(x, Math.max(y, -Math.abs(x) * 0.15))
  const edge = far < 0.35 ? 0 : ((far - 0.35) / 0.65) ** 1.6
  return outwards * edge * (y < 0 ? Math.max(0.12, 1 + y * 1.5) : 1) * 0.86
}

/** Where everything stands on the paper now, what is furthest away first. */
export function placed(paper: Paper, things: readonly Thing[], sprites: Sprites): Placed[] {
  const { x: cx, y: cy, r } = paper.view
  const out: Array<Placed & { order: number }> = []
  for (const thing of things) {
    const { at, motif } = thing
    const [x, y, z] = [paper.x(at), paper.y(at), paper.z(at)]
    const [px, py] = [(x - cx) / r, (cy - y) / r]
    // In the upper half and at the sides, what is tall enough can still be seen behind the rim. At the bottom things sink away before they reach it.
    const high = Math.min(1, Math.max(0, 1 + py * 3))
    if (z < (motif.small ? -0.12 : -0.4) * high) continue
    const risen = thing.risen * (high + (1 - high) * Math.min(1, z / 0.16))
    if (risen <= 0) continue
    const lean = leanAt(px, py)
    const sprite = sprites.picture(motif, lean)
    if (sprite) out.push({ thing, sprite, x, y, z, lean: motif.small ? 0 : lean, risen, order: z <= 0 ? 4 - z : px * Math.sin(lean) + py * Math.cos(lean) })
  }
  return out.sort((a, b) => b.order - a.order)
}

/** Flat shadows to the lower right. Those of plants are part of their picture. Near the rim, where the ground is seen from the side, they fade. */
export function paintShadows({ c }: Paper, all: readonly Placed[], dots: number): void {
  c.setTransform(1, 0, 0, 1, 0, 0)
  for (const { sprite: { shadow }, x, y, z, risen } of all) {
    if (!shadow || z < 0.3) continue
    c.globalAlpha = Math.min(1, (z - 0.3) * 5) * risen
    c.drawImage(shadow.image, Math.round(x * dots) - shadow.x, Math.round(y * dots) - shadow.y)
  }
  c.globalAlpha = 1
  c.setTransform(dots, 0, 0, dots, 0, 0)
}

/** Below this lean, in radians, a thing stands upright. */
const UPRIGHT = 0.012

/** How things are put on the paper. */
interface Copying {
  sprites: Sprites
  dots: number
  /** How much larger the ball is than the one the pictures were made for. Plants stay as they are, nobody notices for the second it takes. */
  ratio: number
  /** How many pixels the top of a large thing may be off because its picture was turned a moment ago. */
  slack: number
  /** How far the things have stepped back, 0 to 1, because somebody follows a quest they do not belong to. */
  veil: number
}

/** Puts all things on the paper in the order they are given. Whoever stands upright or is small is only copied; the others lean out from the ball. */
export function paintThings({ c }: Paper, all: readonly Placed[], { sprites, dots, ratio, slack, veil }: Copying): void {
  for (const { thing: { at, motif: { small } }, sprite, x, y, lean, risen } of all) {
    const image = veil === 1 || (small && veil > 0.5) ? paleOf(sprite, VEIL.tone, VEIL.share) : sprite.image
    const between = veil > 0 && veil < 1 && !small
    if (small || (ratio === 1 && risen === 1 && !between)) {
      const from = small || Math.abs(lean) < UPRIGHT ? { image, x: sprite.x, y: sprite.y } : sprites.turned(at, sprite, image, lean, slack)
      c.setTransform(1, 0, 0, 1, 0, 0)
      c.drawImage(from.image, Math.round(x * dots) - from.x, Math.round(y * dots) - from.y)
      continue
    }
    const [sin, cos] = [Math.sin(lean) * ratio, Math.cos(lean) * ratio]
    c.setTransform(cos, sin, -sin, cos, x * dots, y * dots)
    rising(c, image, sprite, risen)
    if (!between) continue
    c.globalAlpha = veil
    rising(c, paleOf(sprite, VEIL.tone, VEIL.share), sprite, risen)
    c.globalAlpha = 1
  }
  c.setTransform(dots, 0, 0, dots, 0, 0)
}

/** A picture with its foot at 0, 0. Of a House on its way up only what is above the ground can be seen, so the roof comes first. */
function rising(c: CanvasRenderingContext2D, image: HTMLCanvasElement, { x, y }: Sprite, share: number): void {
  const high = y * share
  if (share === 1) c.drawImage(image, -x, -y)
  else if (high >= 1) c.drawImage(image, 0, 0, image.width, high, -x, -high, image.width, high)
}
