import { bedroll, campfire, cookingPot, sack, tent } from '@/engine/kit/furnishing'
import { PAINT } from '@/engine/kit/paint'
import type { World } from '@/engine/World'
import type { Game } from '@/game/Game'
import type { SceneContext } from '@/game/stage'
import type { Scene } from '@/game/StageRunner'
import { atmosphereOf, facing } from '@/world/atmosphere'
import { bedDistance } from '@/world/heightfield'
import { LAND } from '@/world/land'
import type { Road, Standing } from '../chart'
import { FRAMES } from './frames'
import { TURNS, type Turn } from './turns'
import type { Witness } from './Witness'

/** How far beside the middle of the bed people camp, metres. */
const BESIDE = 19
/** Ground a camp needs around its fire, metres. */
const ROOM = 13
/** Somebody who sits by the fire this long goes to sleep, seconds. */
const DROWSY = 2.2
/** Whoever has ridden on this far after all does without the fire, metres. */
const GONE = 90

/** Where people camp on the way to a stop: beside the river, about a third of the way along, where the ground is most even. The same for everybody on that road. */
export function campSite(world: Pick<World, 'heightAt'>, road: Road, index: number): Standing {
  const from = road.reaches[index - 1] as number
  const to = road.reaches[index] as number
  let best: Standing | null = null
  let least = Number.POSITIVE_INFINITY
  for (let share = 0.26; share < 0.52; share += 0.02) {
    const { x, z, dx, dz } = road.water.at(from + (to - from) * share)
    for (const side of [-1, 1]) {
      const cx = x - dz * side * BESIDE
      const cz = z + dx * side * BESIDE
      const heights = [world.heightAt(cx, cz)]
      let bed = bedDistance(LAND, cx, cz)
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2
        const [px, pz] = [cx + Math.cos(a) * ROOM, cz + Math.sin(a) * ROOM]
        heights.push(world.heightAt(px, pz))
        bed = Math.min(bed, bedDistance(LAND, px, pz))
      }
      const cost = Math.max(...heights) - Math.min(...heights) + Math.abs(share - 0.36) * 4 + (bed < 4 ? 20 : 0)
      if (cost >= least) continue
      least = cost
      best = { x: cx, z: cz, yaw: Math.atan2(x - cx, z - cz) }
    }
  }
  return best as Standing
}

/** A night beside the road: a fire, somebody who cannot make up their mind, and sleep. */
export interface Night {
  readonly scene: Scene
  /** From the first word by the fire until everybody sleeps and the curtain is drawn. Resolves with what was decided. */
  run(witness: Witness): Promise<string>
  /** Morning: the curtain opens, and people pack up. */
  morning(): Promise<void>
}

export function openNight(game: Game, road: Road, site: Standing): Night {
  const { story } = road.job.quest
  const frame = FRAMES[story]
  let ctx!: SceneContext
  let turn!: Turn
  let way: string | null = null
  const scene = game.open(`night:${story}`, site, (c) => {
    ctx = c
    c.put(campfire({ lit: true, seed: 5 }), 0, 0)
    c.set(cookingPot(), 1.7, -0.9)
    c.set(tent({ style: 'ridge', radius: 2, color: PAINT.lavender, trim: PAINT.bone }), -6.4, -4.2, 0.7)
    c.set(bedroll({ color: PAINT.coral }), -2.9, -1.2, 0.5)
    c.set(bedroll({ color: PAINT.turquoise }), 0.4, 3.1, 1.5)
    c.set(sack({ color: PAINT.ochre }), -4.2, 0.9)
    c.fold({ id: 'night:herd', x: 0, z: 0, radius: 5.2, slots: 6, manner: 'rest', reach: 6 })
    turn = TURNS[story](c, (chosen) => {
      way = chosen
    })
  })
  return {
    scene,
    async run(witness) {
      const { story: told, player } = ctx
      ctx.mood('rest')
      ctx.lead({ x: 0, z: 2, y: 1 }, { en: 'Stop at the fire for the night', fr: 'Arrêtez-vous près du feu pour la nuit' })
      await told.until(() => ctx.near(0, 0, 15))
      void witness.sit(ctx.at(-1.9, 0.9), ctx.at(0, 0))
      const [first, second] = frame.turn.lines
      if (first) await witness.say(first)
      await told.wait(0.8)
      if (second && way === null) await witness.say(second, { gesture: 'sweep', to: () => ctx.at(turn.first.x ?? 0, turn.first.z ?? 0, 1) })
      ctx.lead(turn.first, { en: 'Your choice: there is no wrong one', fr: 'À vous de choisir : il n’y a pas de mauvais choix' })
      await told.until(() => way !== null)
      ctx.lead(null)
      await told.wait(0.9)
      witness.actor.gesture('nod')
      await witness.say(frame.turn.answer)
      // Whoever comes back to the fire and stays there sits down; whoever rides on has decided to do without sleep.
      ctx.lead({ x: 0.4, z: 1.6, y: 0.8 }, { en: 'Rest at the fire until morning', fr: 'Reposez-vous près du feu jusqu’au matin' })
      let still = 0
      const undo = ctx.onTick((dt) => {
        still = ctx.near(0, 0, 4.4) && player.mover.speed < 0.4 && !player.hold ? still + dt : 0
      })
      await told.until(() => still > DROWSY || !ctx.near(0, 0, GONE))
      undo()
      ctx.lead(null)
      if (still > DROWSY) {
        const me = player.position
        const fire = ctx.at(0, 0)
        player.mover.yaw = Math.atan2(fire.x - me.x, -(fire.z - me.z))
        player.sit(0.12)
        for (const beast of ctx.herd.beasts) {
          const bed = ctx.herd.foldNear(fire)
          if (bed?.room) ctx.herd.send(beast, bed)
        }
        const [x, z] = ctx.me()
        const l = Math.hypot(x, z) || 1
        told.picture({ from: [(x / l) * 8.4 + (z / l) * 3.4, 2.1, (z / l) * 8.4 - (x / l) * 3.4], to: [0, 1.5, 0], fov: 46, ease: 5 })
        await told.wait(7)
      }
      await told.curtain(true, 2.4)
      told.picture(null)
      return way as string
    },
    async morning() {
      ctx.herd.call()
      ctx.player.board(null)
      ctx.mood('travel')
      await ctx.story.curtain(false, 2.6)
    },
  }
}

/** Night falls over a camp. */
export function nightfall(game: Game, site: Standing, seconds = 14): void {
  game.setAir(facing(atmosphereOf('night', null), site.yaw), seconds)
}
