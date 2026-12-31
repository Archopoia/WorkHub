import * as THREE from 'three'
import type { Waypoint } from '@/engine/player/Guide'
import type { Scene, StageRunner } from '@/game/StageRunner'
import { isSceneLeft } from '@/game/Clockwork'
import { setHud } from '@/game/hud'
import type { SceneContext, Tale } from '@/game/stage'
import { said } from '@/core/schema'
import { choose, reusable, reuse, settlePlot, settleStop, takeUp, write, type NextStop } from '@/journey/candidacy'
import { candidacyOf, keepVisit, termsFor, type Terms } from '@/journey/ledger'
import type { Candidacy, Journey } from '@/journey/model'
import type { Leg } from '@/quests/model'
import type { StationId } from '@/science/evidence'
import { station } from '@/stations'
import { atmosphereOf, facing, type Hour } from '@/world/atmosphere'
import { ringOf, spot } from '@/world/land'
import { siteOf, wet, type Road, type Standing } from './chart'
import { FRAMES } from './company/frames'
import { campSite, nightfall, openNight, type Night } from './company/Night'
import { askAtTable, askReuse } from './company/hiring'
import { Witness } from './company/Witness'
import { COMPANY } from './company/witnesses'
import { trBoth, type Text } from '@/i18n/text'
import { namesOf } from './houses/Camp'
import { headOf } from './hub/Hub'
import type { Realm } from './Realm'
import type { Flow } from './river/River'
import { ahead, lookAhead, resumeAt, routeOf, stopsOf } from './route'
import { crossing, onBridge, POSTS, REACH } from './sites/crossings'

/** What a road writes down, and where. */
export interface Diary {
  journey(): Journey
  /** `step` has no other effect than what it returns; it may be run twice. */
  change(step: (journey: Journey) => Journey): Promise<void>
  /** Has a visit confirmed by somebody else while it is being played, where a House has asked for that. */
  watch(candidacy: Candidacy, leg: Leg, actions: () => readonly unknown[]): () => void
  now(): string
}

/** What a road asks of whoever shows it. */
export interface Outside {
  /** Sends the application and says where it is then. */
  send(application: string): Promise<Text>
  /** It has been sent: this road is over, and the land may be drawn anew. */
  onSent(): void
}

const GOAL = {
  start: { en: 'Listen to {who}, then follow the river', fr: 'Écoutez {who}, puis suivez la rivière' },
  ride: { en: 'Follow the river to: {place}', fr: 'Suivez la rivière jusqu’à : {place}' },
  back: { en: '{house} still has questions: go back to the table', fr: '{house} a encore des questions : retournez à la table' },
  home: { en: 'Follow the water to {house}', fr: 'Suivez l’eau : {house} vous attend' },
} satisfies Record<string, Text>

/** Rides are told by their light: morning, day, evening. */
const RIDES: readonly Hour[] = ['dawn', 'noon', 'noon']
/** Metres ahead at which the scribe sits down when somebody has lost the way. */
const AHEAD = 24
/** How far before the camp of a night it grows dark, metres. */
const DUSK = 150
/** How close to a stop the water of the last stretch has to be before the House sees it, metres. */
const HOME = 46

/** A road from the call at the hub to supper at the House, for one application. */
export class Quest {
  /** The place that is being played, or the next one; null once all are behind. */
  runner: StageRunner<unknown, unknown, unknown> | null = null
  /** On what terms that place is played. */
  terms: Terms | null = null
  /** A place is being played right now. */
  playing = false
  private readonly road: Road
  private readonly application: string
  private witness!: Witness
  private company: Scene | null = null
  private ctx!: SceneContext
  private before: Scene | null = null
  private flow: Flow | null = null
  private way: Waypoint[] = []

  constructor(
    private readonly realm: Realm,
    private readonly diary: Diary,
    private readonly outside: Outside,
  ) {
    const road = realm.chart.travelled
    if (!road?.candidacy) throw new Error('there is no road to travel')
    this.road = road
    this.application = road.candidacy.id
  }

  private get candidacy(): Candidacy {
    return candidacyOf(this.diary.journey(), this.application)
  }

  /** Sets everything up where the road was left, and puts the traveller there. Nothing is seen yet. */
  async open(): Promise<void> {
    const { road, realm } = this
    const { game } = realm
    if (!this.candidacy.plot) await this.diary.change((j) => settlePlot(j, this.application, road))
    const start = road.done === 0 ? null : resumeAt(road)
    if (start) game.arrive(start.x, start.z, start.yaw)
    else {
      const from = headOf(road, 14)
      const to = headOf(road)
      game.arrive(from.x, from.z, Math.atan2(to.x - from.x, -(to.z - from.z)))
    }
    realm.nearby.settle()
    this.company = game.open('company', { x: 0, z: 0, yaw: 0 }, (ctx) => {
      this.ctx = ctx
      const at = start ? { x: start.x + Math.cos(start.yaw) * 2.4, z: start.z + Math.sin(start.yaw) * 2.4 } : headOf(road)
      this.witness = new Witness(ctx, road, at.x, at.z, start ? [start.x, start.z] : [at.x * 0.2, at.z * 0.2], namesOf(road))
    })
    game.setAir(facing(atmosphereOf(RIDES[Math.min(road.done, RIDES.length - 1)] as Hour, null), start ? -start.yaw : 0), 0)
    const next = await takeUp(this.candidacy)
    if (next) await this.prepare(next)
    this.lead(road.done)
  }

  /** Travels the road from where it was left to its end. Ends quietly when the land is left. */
  async run(): Promise<void> {
    try {
      await this.travel()
    } catch (e) {
      if (isSceneLeft(e)) return
      // Whatever has gone wrong, nobody is left standing in the dark.
      setHud({ curtain: 0 })
      throw e
    }
  }

  /** Leaves the road where it is. What has been done stays done. */
  dispose(): void {
    if (this.company) this.realm.game.lower(this.company)
  }

  private async travel(): Promise<void> {
    const { road } = this
    let next = await takeUp(this.candidacy)
    if (next?.index === 0) await this.call()
    else this.witness.join()
    while (next) {
      if (next.night && !this.candidacy.choice) await this.night(next)
      else this.ride(next.index)
      await this.visit(next)
      const following: NextStop | null = await takeUp(this.candidacy)
      await this.release(next.index, following)
      next = following
    }
    await this.home(road.spots.length)
  }

  // The call --------------------------------------------------------------------------------

  /** At the hub, somebody waits at the head of a dry channel. They say what they came for while the traveller comes near, and come along. */
  private async call(): Promise<void> {
    const { ctx, witness, road } = this
    const { story } = ctx
    ctx.mood('calm')
    this.realm.game.goal = { says: trBoth(GOAL.start, { who: COMPANY[road.job.quest.story].name }), at: () => witness.actor.crown() }
    const edge = Math.hypot(headOf(road).x, headOf(road).z) + 9
    const gone = (): boolean => Math.hypot(...this.me()) > edge
    const near = (r: number): boolean => witness.actor.position.distanceTo(this.realm.game.player.position) < r
    await story.until(() => near(16) || gone())
    for (const line of FRAMES[road.job.quest.story].call) {
      if (gone()) break
      await witness.say(line, line === FRAMES[road.job.quest.story].call.at(-1) ? { gesture: 'here' } : {})
      await story.wait(0.7)
    }
    witness.join()
  }

  // On the way ------------------------------------------------------------------------------

  /** Everything that shows the way to a stop: the road itself, the noses of the herd, and the scribe for whoever is lost. */
  private lead(index: number): void {
    const { game } = this.realm
    this.way = routeOf(this.road, index)
    const goal = spot(stopsOf(this.road)[index + 1] as string)
    const rest = (): Waypoint[] => ahead(this.road, index, this.way, ...this.me())
    game.road = rest
    game.next = () => {
      const to = lookAhead(rest(), ...this.me(), AHEAD)
      return new THREE.Vector3(to.x, this.realm.world.heightAt(to.x, to.z) + 1, to.z)
    }
    const at = index < this.road.spots.length ? trBoth(GOAL.ride, { place: station(goal.station as StationId).name }) : trBoth(GOAL.home, { house: this.road.house.name })
    game.goal = { says: at, at: game.next }
    game.herd.scent = new THREE.Vector3(goal.x, this.realm.world.heightAt(goal.x, goal.z) + 1, goal.z)
  }

  private me(): [number, number] {
    const { x, z } = this.realm.game.player.position
    return [x, z]
  }

  /** Metres the traveller has come along the river since the last stop, 0 to 1. */
  private share(index: number): number {
    const { road } = this
    const from = index === 0 ? 0 : (road.reaches[index - 1] as number)
    const to = road.reaches[index] as number
    return (road.water.beside(...this.me()).along - from) / (to - from)
  }

  /** The way to a stop: its light, and two remarks in passing. Nobody speaks for more than half of it. */
  private ride(index: number): void {
    const { road, realm, witness, ctx } = this
    this.lead(index)
    const last = index === road.spots.length
    const id = stopsOf(road)[index + 1] as string
    realm.game.setAir(facing(atmosphereOf(last ? 'dusk' : (RIDES[Math.min(index, RIDES.length - 1)] as Hour), this.region(id)), this.site(id).yaw), 24)
    ctx.mood('travel')
    const frame = FRAMES[road.job.quest.story]
    const reason = last ? undefined : frame.reasons[spot(id).station as keyof typeof frame.reasons]
    const lines = [reason, frame.road[index % frame.road.length]]
    void ctx.story.aside(async (step) => {
      for (const [i, line] of lines.entries()) {
        await step(ctx.story.until(() => this.share(index) > [0.16, 0.58][i]! || this.inside(id)))
        if (line && !this.inside(id)) await step(witness.say(line))
      }
    }).done
  }

  private region(id: string): number {
    const { x, z } = spot(id)
    return Math.round(((Math.atan2(x, -z) / Math.PI) * 4 + 8) % 8) % 8
  }

  private site(id: string): Standing {
    return this.realm.chart.places.get(id)?.site ?? siteOf(this.road.course, id)
  }

  /** The traveller is past the cloth that hangs at the way in. */
  private inside(id: string, more = POSTS): boolean {
    const [x, z] = this.me()
    const at = spot(id)
    return Math.hypot(x - at.x, z - at.z) < ringOf(at) + more
  }

  // The night -------------------------------------------------------------------------------

  private async night(next: NextStop): Promise<void> {
    const { road, realm, ctx, witness } = this
    const { game, world } = realm
    const { index } = next
    this.ride(index)
    const site = campSite(world, road, index)
    const night: Night = openNight(game, road, site)
    const far = (r: number): boolean => Math.hypot(this.me()[0] - site.x, this.me()[1] - site.z) < r
    const undo = realm.onFoot({ x: site.x, z: site.z, ring: 17 })
    const fire = { x: site.x, z: site.z }
    game.road = () => [...ahead(road, index, this.way, ...this.me()).filter((p) => Math.hypot(p.x - site.x, p.z - site.z) > 24 && this.comesBefore(p, fire)), fire]
    game.next = () => ctx.at(fire.x, fire.z, 1.4)
    const along = game.goal
    void ctx.story.until(() => far(DUSK)).then(() => {
      if (game.goal === along) game.goal = null
    }, () => {})
    await ctx.story.until(() => far(DUSK))
    nightfall(game, site)
    const way = await night.run(witness)
    undo()
    await this.diary.change((j) => choose(j, this.application, way))
    // Slept, or ridden on: it is morning either way.
    game.setAir(facing(atmosphereOf('dawn', null), site.yaw), 0)
    witness.join()
    this.lead(index)
    await night.morning()
    this.retire(night.scene)
  }

  /** Whether a point of the way comes before the camp. */
  private comesBefore(p: Waypoint, camp: Waypoint): boolean {
    const { water } = this.road
    return water.beside(p.x, p.z).along < water.beside(camp.x, camp.z).along
  }

  /** Takes a scene down as soon as nobody can see it any more. */
  private retire(scene: Scene): void {
    void this.ctx.story.until(() => Math.hypot(this.me()[0] - scene.site.x, this.me()[1] - scene.site.z) > 260).then(
      () => this.realm.game.lower(scene),
      () => {},
    )
  }

  // At a place --------------------------------------------------------------------------------

  /** Builds the place that comes next, so that it can be seen from afar. */
  private async prepare({ stop, leg, index }: NextStop): Promise<void> {
    const { realm, road, diary } = this
    this.terms = termsFor(diary.journey(), stop.station, leg.deal, diary.now())
    const last = this.runner
    const place = station(stop.station)
    this.runner = await realm.game.raise(place, this.site(road.spots[index] as string), leg.deal, this.tale(index, leg), { known: this.terms.known })
    if (this.before) realm.game.lower(this.before)
    this.before = last
  }

  /** What is told of the work at a place on this road. */
  private tale(index: number, leg: Leg): Tale {
    const { house, job } = this.road
    const act = index === 0 ? 'first' : index === this.road.spots.length - 1 ? 'last' : 'middle'
    return { house: { en: house.name, fr: house.name }, role: { en: said(job.title, 'en'), fr: said(job.title, 'fr') }, act, seed: leg.deal.seed }
  }

  /** From the cloth at the way in until the last gesture of a place. */
  private async visit(next: NextStop): Promise<void> {
    const { realm, road, witness, ctx, diary, application } = this
    const { game } = realm
    const { index, leg, stop } = next
    const id = road.spots[index] as string
    const site = this.site(id)
    const runner = this.runner as StageRunner<unknown, unknown, unknown>
    await ctx.story.until(() => this.inside(id))
    // Everything that belongs to the road stays outside, and the light is the same for whoever comes here.
    const over = crossing(id, road.course.arms[road.course.spots.indexOf(id) - 1] as Road['course']['arms'][number])
    const seat = this.beside(id, over.angle, over.angle > over.mouth ? -4.4 : 4.4)
    const inner = onBridge(id, over, -REACH)
    void witness.sit(ctx.at(seat.x, seat.z), ctx.at(inner.x, inner.z)).catch(() => {})
    game.setAir(facing(atmosphereOf(station(stop.station).hour ?? 'noon', this.region(id)), site.yaw), 10)
    game.herd.scent = null
    game.next = null
    game.goal = null
    const offer = reusable(diary.journey(), application, diary.now())
    if (offer && (await this.unless(() => askReuse(game.talk, witness.actor, offer, ctx.signal)))) {
      await diary.change((j) => reuse(j, application, offer.visit.id, diary.now()))
      runner.awake()
      return
    }
    const terms = termsFor(diary.journey(), stop.station, leg.deal, diary.now())
    this.terms = terms
    this.playing = true
    const stopWatching = diary.watch(this.candidacy, leg, () => runner.report().record.actions)
    try {
      const { record, reading } = await runner.run(terms)
      await diary.change((j) => {
        const kept = keepVisit(j, record, reading, 'apply', application)
        const made = kept.visits.find((v) => v.startedOn === record.at && v.station === record.station)
        return made && !candidacyOf(kept, application).visits.includes(made.id) ? settleStop(kept, application, made.id) : kept
      })
    } finally {
      this.playing = false
      stopWatching()
    }
  }

  /** Somebody who walks away in the middle of a question has said no. */
  private async unless(question: () => Promise<boolean>): Promise<boolean> {
    try {
      return await question()
    } catch (e) {
      if (!isSceneLeft(e) || this.ctx.signal.aborted) throw e
      return false
    }
  }

  /** A point beside the posts with the cloth: `aside` metres to one side of them. */
  private beside(id: string, angle: number, aside: number): Waypoint {
    const p = onBridge(id, { angle }, POSTS + 1)
    return { x: p.x + Math.sin(angle) * aside, z: p.z - Math.cos(angle) * aside }
  }

  /** The place is awake: its water runs on, and what comes next is built while nobody can see it. */
  private async release(index: number, following: NextStop | null): Promise<void> {
    const { realm, road, witness, ctx } = this
    const { game, river } = realm
    const done = index + 1
    const from = index === 0 ? (road.reaches[0] as number) : wet({ ...road, done: index })
    this.flow = river.run(road.water, from, following ? wet({ ...road, done }) : road.water.length)
    game.herd.bloom = Math.min(1, done / road.spots.length)
    await ctx.story.curtain(true, 0.7)
    if (following) await this.prepare(following)
    this.lead(done)
    await ctx.story.curtain(false, 1.1)
    // Whoever has waited outside comes along again when the traveller walks out.
    const id = road.spots[index] as string
    const out = (): boolean => !this.inside(id, REACH) || witness.actor.position.distanceTo(game.player.position) < 7
    void ctx.story.until(out).then(() => witness.join(), () => {})
  }

  // Home ------------------------------------------------------------------------------------

  /** The last stretch, with the water of the whole road beside the traveller, and the evening at the House. */
  private async home(index: number): Promise<void> {
    const { realm, road, ctx, witness } = this
    const { game } = realm
    const [hx, hz] = [spot(road.spring).x, spot(road.spring).z]
    if (this.flow) this.ride(index)
    await ctx.story.until(() => Math.hypot(this.me()[0] - hx, this.me()[1] - hz) < HOME)
    // Whoever has raced ahead waits for the water; it is never far behind.
    if (this.flow) await this.flow.arrived
    const camp = realm.camp(road.spring)
    await camp.arrive(witness)
    game.goal = null
    game.next = null
    await camp.supper(witness)
    ctx.story.picture(null)
    // The House asks at the table; whoever gets up in between finds it waiting there.
    const { host } = camp
    const near = (): boolean => host.position.distanceTo(game.player.position) < 5
    for (;;) {
      const sent = await this.unless(() =>
        askAtTable(game.talk, host, {
          candidacy: () => this.candidacy,
          write: (words) => this.diary.change((j) => write(j, this.application, words)),
          send: () => this.outside.send(this.application),
          signal: ctx.signal,
        }),
      )
      if (sent) break
      // Whoever has got up is shown the way back.
      game.goal = { says: trBoth(GOAL.back, { house: this.road.house.name }), at: () => host.crown() }
      await ctx.story.until(() => !near())
      await ctx.story.until(near)
      game.goal = null
    }
    game.goal = null
    await ctx.story.curtain(true, 2.2)
    this.outside.onSent()
  }
}
