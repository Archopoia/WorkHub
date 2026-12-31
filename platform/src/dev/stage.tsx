import { createRoot } from 'react-dom/client'
import { createRng } from '@/core/rng'
import { TRAVELLER } from '@/engine/figure/look'
import { FIRST_MOUNT } from '@/engine/player/Mount'
import { World } from '@/engine/World'
import { Game } from '@/game/Game'
import { hud } from '@/game/hud'
import { PilotHands } from '@/game/pilot'
import type { StageRunner } from '@/game/StageRunner'
import { setLang } from '@/i18n/text'
import type { StationId } from '@/science/evidence'
import { averagePerson, drawPerson, present } from '@/science/people'
import { station as stationById } from '@/stations'
import type { Band, Deal } from '@/stations/contract'
import { PlayHud } from '@/ui/play/PlayHud'
import { SHEETS } from '@/ui/play/sheets'
import '@/ui/base.css'
import type { Hour } from '@/world/atmosphere'
import { bakeWorld } from '@/world/bake'
import { DOMAINS } from '@/science/taxonomy'

/**
 * One station on its own, for building and rehearsing it.
 * stage.html?station=cistern&seed=4&band=2&hour=noon&lang=en&auto=1 (add &skill=1.2 to rehearse as somebody skilled, &family=1 for the second set of rules)
 */
const q = new URLSearchParams(location.search)
const num = (k: string, d: number): number => Number(q.get(k) ?? d)
setLang(q.get('lang') === 'fr' ? 'fr' : 'en')
const id = (q.get('station') ?? 'cistern') as StationId
const seed = num('seed', 4)
const deal: Deal = { seed, band: num('band', 2) as Band, family: num('family', 0), free: q.has('free') }

const root = document.getElementById('root') as HTMLElement
const canvas = document.getElementById('c') as HTMLCanvasElement
const angle = (num('turn', 25) * Math.PI) / 180
const road = (d: number): [number, number] => [Math.sin(angle) * d, Math.cos(angle) * d]
const baked = await bakeWorld({
  seed: num('land', 7),
  radius: 900,
  clearings: [{ x: 0, z: 0, radius: num('clear', 30), falloff: 34 }],
  tracks: [{ width: 3.4, points: [road(0), road(60), road(200), road(420)] }],
})
const world = new World(baked, DOMAINS.map((d) => d.color))
const game = new Game({ canvas, world, look: { figure: TRAVELLER, mount: FIRST_MOUNT }, keepPicture: true, hour: (q.get('hour') as Hour | null) ?? 'noon' })
const fit = (): void => game.resize(window.innerWidth, window.innerHeight)
window.addEventListener('resize', fit)
fit()
createRoot(root).render(<PlayHud anchors={game.anchors} input={game.input} onPage={() => {}} onFollow={() => game.followRoad()} sheets={SHEETS} />)

const place = stationById(id)
const [sx, sz] = road(num('start', 26))
game.arrive(sx, sz, Math.atan2(-sx, sz))
game.road = () => [{ x: 0, z: 0 }]
const runner = (await game.raise(
  place,
  { x: 0, z: 0, yaw: angle },
  deal,
  { house: { en: 'House Aster', fr: 'la Maison Aster' }, role: { en: 'water engineer', fr: 'ingénierie de l’eau' }, act: 'middle', seed },
)) as unknown as StageRunner<unknown, unknown, unknown>

const pilotName = q.get('auto')
let status = 'running'
let result: unknown = null
if (q.has('awake')) runner.awake()
else
  void runner.run({ familiar: 0, counts: false }).then(
    (r) => {
      status = 'done'
      result = r
    },
    (e: unknown) => {
      status = `failed: ${String(e)}`
      console.error(e)
    },
  )

const wait = (): Promise<void> => game.clock.wait(0.05)
let rehearsal: Promise<void> | null = null
let expected: unknown[] = []
if (pilotName) {
  const rng = createRng(seed + 99)
  const skill = q.has('skill') ? num('skill', 0) : null
  const person = skill === null ? drawPerson(rng) : averagePerson(Object.fromEntries(place.observables.flatMap((o) => Object.keys(o.loads).map((f) => [f, skill]))))
  const form = place.rules.deal(deal)
  const actions = place.policy(form, present(person, id, 0, rng.fork('day')), rng.fork('hands'))
  expected = actions.map((x) => x.a)
  const hands = new PilotHands(game, wait)
  rehearsal = place.pilot().then(async (p) => {
    await p.before?.(hands, form)
    for (const { a } of actions) await p.act(a, hands, form)
    await p.after?.(hands, form)
    await hands.until('the scene to end', () => status !== 'running', 60)
  })
  rehearsal.catch((e: unknown) => {
    status = `pilot ${String(e)}`
  })
}

const api = {
  game,
  runner,
  hud,
  get status() {
    return status
  },
  get result() {
    return result
  },
  /** True when the place recorded exactly what the pilot set out to do. */
  get faithful() {
    const seen = (result as { record?: { actions: Array<{ a: unknown }> } } | null)?.record?.actions.map((x) => x.a)
    return seen !== undefined && JSON.stringify(seen) === JSON.stringify(expected)
  },
  run: (seconds: number) => game.run(seconds),
  at: () => ({ x: game.player.shown.x, z: game.player.shown.z }),
}
declare global {
  interface Window {
    wh: typeof api
  }
}
window.wh = api
if (q.has('live')) game.start()
else await game.run(0.5)
document.title = 'ready'
