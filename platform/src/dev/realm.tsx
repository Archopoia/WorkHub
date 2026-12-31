import { createRoot } from 'react-dom/client'
import { createRng } from '@/core/rng'
import { FIRST_MOUNT } from '@/engine/player/Mount'
import { hud, setHud } from '@/game/hud'
import { PilotHands } from '@/game/pilot'
import { settings } from '@/game/settings'
import { setLang } from '@/i18n/text'
import { beginCandidacy, settlePlot } from '@/journey/candidacy'
import { newJourney } from '@/journey/journey'
import { NOTICE_EDITION } from '@/journey/notice'
import { FIRST_OUTFIT, outfitLook } from '@/journey/wardrobe'
import type { Journey } from '@/journey/model'
import type { Job } from '@/hiring/model'
import { redrawAtlas } from '@/quests/atlas'
import { catalogue } from '@/quests/catalogue'
import type { StoryId } from '@/quests/model'
import { chart } from '@/realm/chart'
import { Quest } from '@/realm/Quest'
import { Realm } from '@/realm/Realm'
import { averagePerson, present } from '@/science/people'
import { station } from '@/stations'
import type { Band } from '@/stations/contract'
import { exampleOffers } from '@/store/examples'
import '@/ui/base.css'
import { PlayHud } from '@/ui/play/PlayHud'
import { atmosphereOf, type Hour } from '@/world/atmosphere'
import { bakeWorld } from '@/world/bake'
import { LAND } from '@/world/land'
import { travel } from './traveller'

/**
 * The whole land with the example Houses on it, for building and rehearsing.
 * realm.html?at=x,z,yaw puts the visitor somewhere (yaw in degrees), &job=0 starts an application for
 * the first open job, &done=1 with its first place behind the visitor, &hour=dusk, &live=1 to play.
 * &quest runs the road of that job; &auto=1 travels it like a person (&skill=1 plays the places well),
 * &stops=2 makes it longer, &story=bell tells another story, &known passes the places by an earlier visit.
 */
const q = new URLSearchParams(location.search)
setLang(q.get('lang') === 'fr' ? 'fr' : 'en')
settings.setState({ words: q.has('words'), keys: !q.has('nokeys') })
const now = '2027-01-04T09:00:00.000Z'
const places = catalogue()
const wanted = q.has('job') || q.has('quest') ? Number(q.get('job') ?? 0) : null
const offers = exampleOffers(places, now).map((offer, i) => {
  if (i !== wanted) return offer
  const { job } = offer
  const stops = Array.from({ length: Number(q.get('stops') ?? job.quest.stops.length) }, (_, k) => job.quest.stops[k % job.quest.stops.length] as Job['quest']['stops'][number])
  const quest = { ...job.quest, stops, story: (q.get('story') ?? job.quest.story) as StoryId, nightAfter: Number(q.get('night') ?? (stops.length > 1 ? 1 : 0)) }
  return { ...offer, job: { ...job, quest } }
})
const chosen = wanted === null ? null : (offers[wanted] as (typeof offers)[number])
const atlas = redrawAtlas(new Map(), offers.map(({ job }) => ({ id: job.id, needs: job.needs, stops: job.quest.stops })))
let journey: Journey = newJourney(now)
if (chosen) {
  const { house, job } = chosen
  if (q.has('known'))
    for (const [k, { station: id, band }] of job.quest.stops.entries()) {
      const place = station(id)
      const deal = { seed: 100 + k, band: band as Band, family: 0, free: false }
      const form = place.rules.deal(deal)
      const rng = createRng(k)
      const record = place.policy(form, present(averagePerson(), id, 0, rng.fork('day')), rng.fork('hands'))
      journey.visits.push({
        id: `v-earlier00000${k}`, station: id, edition: place.edition, deal, startedOn: `2026-1${k}-02T10:00:00.000Z`, seconds: 500, purpose: 'explore', application: null, route: 'world',
        actions: record.map(({ t, a }) => [t, a]), reading: place.rules.read(form, record), conditions: { frameTime: 0.016, device: 'keyboard', lang: 'en', away: 0, grasp: 'shown' }, familiar: 0, dose: 1, counted: true,
      })
    }
  const begun = await beginCandidacy(journey, house, job, { edition: NOTICE_EDITION, on: now, lang: 'en' }, new Uint8Array(32).fill(7), now, places)
  const plot = atlas.quests.get(job.id)
  journey = plot ? settlePlot(begun.journey, begun.candidacy.id, plot) : begun.journey
  const done = Number(q.get('done') ?? 0)
  journey = { ...journey, candidacies: journey.candidacies.map((c) => ({ ...c, visits: c.visits.map((v, i) => (i < done ? `visit-${i}` : v)) })) }
}

const canvas = document.getElementById('c') as HTMLCanvasElement
const from = performance.now()
const baked = await bakeWorld(LAND)
const bakedIn = performance.now() - from
const asked: string[] = []
const realm = new Realm({
  canvas, baked, chart: chart(journey.candidacies, offers, atlas), look: { figure: outfitLook(FIRST_OUTFIT), mount: FIRST_MOUNT }, keepPicture: true,
  onJob: (job) => asked.push(job),
})
const { game } = realm
game.setAir(atmosphereOf((q.get('hour') as Hour | null) ?? 'noon', null), 0)
const fit = (): void => game.resize(window.innerWidth, window.innerHeight)
window.addEventListener('resize', fit)
fit()
setHud({ mode: 'play' })
createRoot(document.getElementById('root') as HTMLElement).render(<PlayHud anchors={game.anchors} input={game.input} onPause={() => {}} />)

const notes: string[] = []
let status = 'open'
let home: string | null = null
const quest = q.has('quest')
  ? new Quest(
      realm,
      {
        journey: () => journey,
        change: async (step) => {
          journey = step(journey)
        },
        watch: () => () => {},
        now: () => now,
      },
      {
        onGate: async ({ says }) => {
          notes.push(`${game.clock.time.toFixed(1)} second gate: ${says.en}`)
          return q.has('known')
        },
        onPaper: ({ station }) => Promise.reject(new Error(`${station} has no landscape yet`)),
        onHome: (application) => {
          home = application
          status = 'home'
        },
      },
    )
  : null
if (quest) {
  await quest.open()
  void quest.run().catch((e: unknown) => {
    status = `quest ${String(e)}`
    console.error(e)
  })
}
if (!quest || q.has('at')) {
  const [x = 0, z = 40, yaw = 0] = (q.get('at') ?? '0,40,0').split(',').map(Number)
  game.arrive(x, z, (yaw * Math.PI) / 180)
  realm.nearby.settle()
}
if (quest && q.has('auto')) {
  const hands = new PilotHands(game, () => game.clock.wait(0.05))
  hands.onNote = (text) => notes.push(`${game.clock.time.toFixed(1)} ${text}`)
  void travel(realm, quest, hands, () => home !== null, q.has('skill') ? Number(q.get('skill')) : null).catch((e: unknown) => {
    status = `pilot ${String(e)}`
    console.error(e)
  })
}

const api = {
  realm, game, hud, offers, atlas, quest, asked, notes, bakedIn,
  get journey() {
    return journey
  },
  get status() {
    return status
  },
  run: (seconds: number) => game.run(seconds),
}
declare global {
  interface Window {
    realm: typeof api
  }
}
window.realm = api
if (q.has('live')) game.start()
else await game.run(0.5)
document.title = 'ready'
