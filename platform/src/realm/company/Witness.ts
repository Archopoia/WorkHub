import type * as THREE from 'three'
import { said } from '@/core/schema'
import { PAINT } from '@/engine/kit/paint'
import type { Actor } from '@/game/Actor'
import type { SayOptions, SceneContext } from '@/game/stage'
import { trBoth, type Text } from '@/i18n/text'
import type { StoryId } from '@/quests/model'
import type { Road } from '../chart'
import { COMPANY } from './witnesses'

/** Nobody leaps further than this onto a skiff; whoever is left behind catches up first, metres. */
const LEAP = 14

/** Names of a House and of its job as the lines of a story mention them. */
export type Names = Readonly<Record<string, Text>>

/**
 * Whoever comes along on a road, sent by the House. They walk beside the traveller, ride on the
 * stern of their skiff, and sit down in front of every place until it is over.
 */
export class Witness {
  readonly actor: Actor
  private readonly thread: THREE.Object3D
  private along = false

  /** `x`, `z` and `face` are world coordinates, like everything this scene is told: it lies over the whole land. */
  constructor(
    private readonly ctx: SceneContext,
    { house, job }: Pick<Road, 'house' | 'job'>,
    x: number,
    z: number,
    face: [number, number],
    private readonly names: Names,
  ) {
    this.actor = cast(ctx, `witness:${job.id}`, job.quest.story, PAINT[house.color], x, z, face)
    this.thread = COMPANY[job.quest.story].thread().object
    this.carry()
    ctx.onTick(() => this.keepUp())
  }

  /** Comes along from now on. */
  join(): void {
    if (this.along) return
    this.along = true
    this.actor.stand()
  }

  /** Goes somewhere of their own accord and looks at something there. */
  async walk(to: THREE.Vector3, face: THREE.Vector3, pace = 2.6): Promise<void> {
    this.along = false
    this.actor.board(null)
    this.carry()
    await this.actor.walkTo({ x: to.x, z: to.z }, pace)
    this.actor.turnTo(Math.atan2(face.x - to.x, -(face.z - to.z)))
  }

  /** Goes and sits down, until asked to come along again. */
  async sit(to: THREE.Vector3, face: THREE.Vector3): Promise<void> {
    await this.walk(to, face)
    this.actor.sit()
  }

  /** Says something from wherever they are. Nobody has to wait for them. */
  say(text: Text, options?: SayOptions): Promise<void> {
    return this.ctx.story.say(this.actor, trBoth(text, this.names), options)
  }

  private keepUp(): void {
    if (!this.along) return
    const { player } = this.ctx
    const { actor } = this
    if (player.mover.mode === 'skiff') {
      if (actor.aboard || actor.position.distanceTo(player.position) > LEAP) return
      actor.board(player.mount.seat)
      player.mount.seat.add(this.thread)
      this.thread.position.set(0, 0.36, 0.42)
      return
    }
    if (actor.aboard) {
      actor.board(null)
      this.carry()
    }
    if (!actor.following) actor.follow(player, 1, 2)
  }

  /** The thing the story is about, in their hand. */
  private carry(): void {
    this.actor.figure.bones.handL.add(this.thread)
    this.thread.position.set(0, -0.62, 0)
    this.thread.rotation.set(0, 0, 0)
  }
}

function cast(ctx: SceneContext, id: string, story: StoryId, scarf: string, x: number, z: number, face: [number, number]): Actor {
  const { name, look } = COMPANY[story]
  return ctx.cast({ id, name, look: { ...look, scarf }, x, z, face })
}

/** Somebody who stands for a House has been spoken to. */
export type OnJob = (job: string, who: Actor) => void

/** Somebody who waits for travellers on behalf of a House, with the thing their story is about at their feet. Whoever beckons them hears of the job. */
export function envoy(ctx: SceneContext, { house, job }: Pick<Road, 'house' | 'job'>, x: number, z: number, face: [number, number], onJob: OnJob): Actor {
  const { story } = job.quest
  const who = cast(ctx, `envoy:${job.id}`, story, PAINT[house.color], x, z, face)
  ctx.put(COMPANY[story].thread(), x + 0.75, z + 0.15)
  ctx.ask(who, {
    reach: 3,
    asked: () => {
      onJob(job.id, who)
      return 'nod'
    },
  })
  ctx.sign(who, { en: house.name, fr: house.name }, { en: said(job.title, 'en'), fr: said(job.title, 'fr') })
  return who
}
