import type * as THREE from 'three'
import { said, type Phrase } from '@/core/schema'
import { strangerLook, type FigureLook } from '@/engine/figure/look'
import { housePost, type BuildingStyle } from '@/engine/kit/architecture'
import { bench, bowl, campfire, cookingPot, jar, lanternPost, pennant, table, tent } from '@/engine/kit/furnishing'
import { PAINT } from '@/engine/kit/paint'
import type { Actor } from '@/game/Actor'
import type { Game } from '@/game/Game'
import type { SceneContext } from '@/game/stage'
import type { Scene } from '@/game/StageRunner'
import type { FrontId } from '@/hiring/model'
import type { Text } from '@/i18n/text'
import { atmosphereOf, facing } from '@/world/atmosphere'
import type { Road, Standing } from '../chart'
import { FRAMES } from '../company/frames'
import { envoy, type Names, type OnJob, type Witness } from '../company/Witness'

/** The building language in which a House of each kind settles. */
const STYLE: Record<FrontId, BuildingStyle> = {
  loom: 'cluster', observatory: 'spire', infirmary: 'garden', depot: 'dock', inn: 'cluster', yard: 'dock',
  forge: 'spire', school: 'garden', archive: 'spire', market: 'cluster', press: 'shell', hall: 'shell',
}

/** How far the House stands back from the middle of its island, so that its basin lies there, metres. */
const BACK = -7.4
/** The long table for supper, beside the forecourt. */
const TABLE = { x: 12.5, z: 5.5 }
/** From the middle of the table to a bench, and how high one sits there, metres. */
const BENCH = { away: 1.35, high: 0.47 }
/** Where the fire and its pot are, seen from the table. */
const FIRE = { x: 4, z: -4.2 }
/** The tents of further Houses at the same spring. */
const TENTS = [0, 1, 2, 3].map((i) => ({ side: i % 2 === 0 ? -1 : 1, x: (i % 2 === 0 ? -1 : 1) * (17 + 4 * (i >> 1)), z: -4 - 9 * (i >> 1) }))

/** Said in both languages. */
const both = (phrase: Phrase): Text => ({ en: said(phrase, 'en'), fr: said(phrase, 'fr') })

/** Ground of a camp on which something stands or people walk, in the coordinates of the camp. Everywhere else its garden may grow. */
export function trodden(x: number, z: number, houses: number): boolean {
  return (
    Math.hypot(x, z + 8) < 17 ||
    Math.hypot(x - TABLE.x - 1, z - TABLE.z + 1) < 8.5 ||
    (Math.abs(x) < 6 && z > 0) ||
    Math.hypot(x + 11, z - 7) < 2.5 ||
    TENTS.slice(0, houses - 1).some((t) => Math.hypot(x - t.x, z - t.z - 1.5) < 6.5)
  )
}

/** A House at its spring: a front, a dry basin, a pennant, and the people who wait for water and for somebody to work with. */
export interface Camp {
  readonly scene: Scene
  /** Whoever speaks for the House. */
  readonly host: Actor
  /** The last water has arrived: the basin fills, everybody comes to see it, and the land around turns green. */
  arrive(witness: Witness): Promise<void>
  /** Evening at the long table, and one true day of the job, told by somebody who does it. */
  supper(witness: Witness): Promise<void>
}

export interface CampOptions {
  /** The water of a road has already come here. */
  full: boolean
  /** Somebody asks a House about its job. */
  onJob: OnJob
}

/** Sets up the camp of one or several Houses that share a spring. The first has its front there, the others pitch tents beside it. */
export function openCamp(game: Game, id: string, roads: readonly Road[], site: Standing, { full, onJob }: CampOptions): Camp {
  const road = roads[0] as Road
  const { house } = road
  const main = PAINT[house.color]
  let ctx!: SceneContext
  let host!: Actor
  const crew: Actor[] = []
  const post = housePost({ style: STYLE[house.front], main, water: full, seed: house.name.length + house.name.charCodeAt(0) })
  let filled = full
  const scene = game.open(`camp:${id}`, site, (c) => {
    ctx = c
    const { rng } = c
    c.put(post, 0, BACK)
    c.put(pennant({ color: main, height: 9 }), -11, 7)
    const { x, z } = TABLE
    c.set(table({ width: 4.6, depth: 1.3, color: PAINT.wood, trim: main }), x, z, Math.PI / 2)
    for (const side of [-1, 1]) for (const along of [-1.1, 1.1]) c.set(bench(), x + side * BENCH.away, z + along, side > 0 ? -Math.PI / 2 : Math.PI / 2)
    for (const [dx, dz] of [[-0.2, -1.5], [0.25, -0.5], [-0.25, 0.6], [0.2, 1.6]] as const) c.set(bowl({ color: rng.pick([PAINT.coral, PAINT.turquoise, PAINT.lemon]) }), x + dx, z + dz, 0, 0.78)
    c.put(campfire({ lit: true, seed: 3 }), x + FIRE.x, z + FIRE.z)
    c.set(cookingPot(), x + FIRE.x, z + FIRE.z - 2.4)
    c.set(jar({ shape: 'tall', color: main }), x - 2.6, z - 3.1)
    c.set(jar({ shape: 'round' }), x - 2, z - 3.5)
    c.put(lanternPost(), x - 2.6, z + 3.4)
    const look = (): FigureLook => ({ ...strangerLook(rng), garmentColor: main, garmentTrim: PAINT.bone, sash: PAINT.bark })
    host = c.cast({ id: `${id}:host`, name: { en: house.name, fr: house.name }, look: { ...look(), scarf: PAINT.gold }, x: 2.6, z: 5.2, face: [0, 14] })
    crew.push(
      c.cast({ id: `${id}:a`, name: { en: house.name, fr: house.name }, look: look(), x: -3.4, z: 3.6, face: [0, 0] }),
      c.cast({ id: `${id}:b`, name: { en: house.name, fr: house.name }, look: look(), x: x + FIRE.x - 0.6, z: z + FIRE.z - 1.2, face: [x + FIRE.x, z + FIRE.z - 2.4] }),
    )
    roads.slice(1, 1 + TENTS.length).forEach((r, i) => {
      const { side, x: tx, z: tz } = TENTS[i] as (typeof TENTS)[number]
      c.set(tent({ style: 'bell', radius: 2.6, color: PAINT[r.house.color], trim: PAINT.bone }), tx, tz)
      c.put(pennant({ color: PAINT[r.house.color], height: 7 }), tx + side * 3.4, tz + 3)
      if (!r.candidacy) envoy(c, r, tx - side * 1.2, tz + 4.6, [tx * 0.4, tz + 16], onJob)
    })
    if (!road.candidacy) envoy(c, road, -1.8, 9.4, [0, 24], onJob)
    c.fold({ id: `${id}:basin`, ...above(post.spring), radius: 3.4, slots: 6, manner: 'drink', open: () => filled })
  })

  const fill = (): void => {
    if (filled) return
    filled = true
    post.setWater(true)
    ctx.hear('water-arrives', ctx.at(0, 0, 0.6))
    ctx.bloom(0, 0, 64, 1)
  }

  return {
    scene,
    host,
    async arrive(witness) {
      const { story } = ctx
      ctx.mood('wonder')
      fill()
      story.picture({ from: [15, 5.2, 24], to: [0, 1.7, 0], fov: 44, ease: 2.6 })
      const [first] = crew
      void first?.walkTo(world(ctx.at(-2.6, 3.2)), 2.4).then(() => first.gesture('drink'))
      host.watch(ctx.at(0, 0, 0.6))
      await witness.walk(ctx.at(-1.2, 4.6), ctx.at(0, 0))
      await story.wait(2.2)
      host.gesture('cheer')
      await witness.say(FRAMES[road.job.quest.story].release)
      await story.wait(3.4)
      story.picture(null)
      host.watch(null)
    },
    async supper(witness) {
      const { story } = ctx
      const { x, z } = TABLE
      const { herd } = ctx
      const basin = herd.foldNear(ctx.at(0, 0))
      for (const beast of herd.beasts) if (basin?.room) herd.send(beast, basin)
      void witness.say(FRAMES[road.job.quest.story].supper)
      ctx.mood('rest')
      // They go and sit down; whoever comes to the table finds a place left for them.
      void host.walkTo(world(ctx.at(x - 2.9, z - 0.4)), 2).then(() => host.gesture('beckon'))
      ctx.lead({ x: x - 2.4, z: z + 1, y: 1 }, { en: 'Go to the long table', fr: 'Allez à la grande table' })
      await story.until(() => ctx.near(x, z, 6.5))
      ctx.lead(null)
      await story.curtain(true, 0.9)
      // While the curtain is down it has become evening, and the garden has grown.
      game.setAir(facing(atmosphereOf('dusk', null), site.yaw), 0)
      ctx.world.life.settle()
      ctx.world.refreshLife()
      const [first, second] = crew
      const seats: ReadonlyArray<[who: Actor | undefined, side: 1 | -1, along: number]> = [[witness.actor, -1, 1.55], [host, -1, 0.35], [second, -1, -1.3], [first, 1, -0.9]]
      const facingAcross = (side: 1 | -1): number => ctx.turn(side > 0 ? -Math.PI / 2 : Math.PI / 2)
      for (const [who, side, along] of seats) {
        if (!who) continue
        const at = ctx.at(x + side * BENCH.away, z + along)
        who.place(at.x, at.z, facingAcross(side), BENCH.high)
      }
      const place = ctx.at(x + BENCH.away, z + 1)
      game.seat(place.x, place.z, facingAcross(1), BENCH.high)
      // Over the shoulder of whoever has come all this way: the table, the people, and the House behind them.
      story.picture({ from: [x + 5.3, 2.35, z + 4.9], to: [x - 2.4, 1.2, z - 1.6], fov: 44, ease: 0 })
      await story.curtain(false, 1.6)
      await story.wait(1.2)
      for (const sentence of road.job.ordinaryDay) {
        await story.say(host, both(sentence), { gesture: 'here' })
        await story.wait(1.3)
      }
      witness.actor.gesture('nod')
      await story.wait(3.2)
    },
  }

  /** The basin, in the coordinates of the camp. */
  function above(spring: THREE.Vector3): { x: number; z: number; y: number } {
    return { x: spring.x, z: spring.z + BACK, y: 0.3 }
  }
}

const world = ({ x, z }: THREE.Vector3): { x: number; z: number } => ({ x, z })

/** Names of a House and its job as the lines of a story use them. */
export function namesOf({ house, job }: Pick<Road, 'house' | 'job'>): Names {
  const own: Text = { en: house.name, fr: house.name }
  return { House: own, house: own, role: both(job.title) }
}

