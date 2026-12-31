import { useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { createRng } from '@/core/rng'
import { TRAVELLER } from '@/engine/figure/look'
import { FIRST_MOUNT } from '@/engine/player/Mount'
import { World } from '@/engine/World'
import { Game } from '@/game/Game'
import { hud, setHud } from '@/game/hud'
import { PilotHands } from '@/game/pilot'
import { settings } from '@/game/settings'
import type { StageRunner } from '@/game/StageRunner'
import { setLang } from '@/i18n/text'
import { averagePerson, drawPerson, present } from '@/science/people'
import { DOMAINS } from '@/science/taxonomy'
import type { Band, Deal, Station } from '@/stations/contract'
import { Beginning } from '@/ui/play/Beginning'
import { useStill } from '@/ui/play/hooks'
import { Lost } from '@/ui/play/Lost'
import { PausePage } from '@/ui/play/Pause'
import { PlayHud } from '@/ui/play/PlayHud'
import { Waiting } from '@/ui/play/Waiting'
import '@/ui/base.css'
import { atmosphereOf, facing, type Hour } from '@/world/atmosphere'
import { bakeWorld } from '@/world/bake'
import { RIVER } from '@/world/land'
import { placeById } from './place'
import { yard } from './yard'

/**
 * One station on its own, for building and rehearsing it.
 * stage.html?station=cistern&seed=4&band=2&hour=noon&lang=en&auto=1 (add &skill=1.2 to rehearse as
 * somebody skilled, &family=1 for the second set of rules, &words=1 to read what people mean, &live=1
 * to play it yourself). station=yard is a test ground for everything hands can do.
 * &page=pause opens the page that lies over the world (add &open for the one of the open land);
 * page=beginning, page=waiting&progress=0.4, page=gone and page=none those that stand in its place.
 */
const q = new URLSearchParams(location.search)
const num = (k: string, d: number): number => Number(q.get(k) ?? d)
setLang(q.get('lang') === 'fr' ? 'fr' : 'en')
settings.setState({ words: q.has('words'), keys: !q.has('nokeys') })
const id = q.get('station') ?? 'cistern'
const seed = num('seed', 4)
const deal: Deal = { seed, band: num('band', 2) as Band, family: num('family', 0), free: q.has('free') }

const root = document.getElementById('root') as HTMLElement
const canvas = document.getElementById('c') as HTMLCanvasElement
const angle = (num('turn', 25) * Math.PI) / 180
const road = (d: number): [number, number] => [Math.sin(angle) * d, Math.cos(angle) * d]
const clear = num('clear', 45)
/** The bed of the river goes round the place, as it does on the land. */
const ring = clear + 8
const baked = await bakeWorld({
  seed: num('land', 7),
  radius: 900,
  clearings: [{ x: 0, z: 0, radius: clear, falloff: 44 }],
  tracks: [
    { width: RIVER, points: Array.from({ length: 73 }, (_, i): [number, number] => [Math.sin((i / 36) * Math.PI) * ring, Math.cos((i / 36) * Math.PI) * ring]) },
    { width: RIVER, points: [road(ring), road(ring + 60), road(ring + 160), road(ring + 360)] },
  ],
})
const world = new World(baked, DOMAINS.map((d) => d.color))
const game = new Game({ canvas, world, look: { figure: TRAVELLER, mount: FIRST_MOUNT }, keepPicture: true })
game.setAir(facing(atmosphereOf((q.get('hour') as Hour | null) ?? 'noon', null), angle), 0)
const fit = (): void => game.resize(window.innerWidth, window.innerHeight)
window.addEventListener('resize', fit)
fit()
setHud({ mode: 'play' })

const place = (id === 'yard' ? yard : await placeById(id)) as Station
type Cover = 'pause' | 'beginning' | 'waiting' | 'gone' | 'none'

/** What lies over the world: the little that is drawn while somebody plays, and the page that covers it. */
function Over(): React.ReactElement {
  const [cover, setCover] = useState(q.get('page') as Cover | null)
  useStill(game, cover !== null)
  const pause = (): void => setCover('pause')
  game.onPause = pause
  const open = (): void => setCover(null)
  const plain = (): void => location.assign(`plain.html?station=${id}&seed=${seed}&band=${deal.band}`)
  return (
    <>
      <PlayHud anchors={game.anchors} input={game.input} onPause={pause} />
      {cover === 'pause' && <PausePage station={q.has('open') ? null : place} family={deal.family} counted={!deal.free} onResume={open} onPlain={plain} onLeave={() => location.reload()} />}
      {cover === 'beginning' && <Beginning onReady={open} onPlain={plain} />}
      {cover === 'waiting' && <Waiting progress={num('progress', 0.4)} />}
      {(cover === 'gone' || cover === 'none') && <Lost loss={cover} onRetry={open} onPlain={plain} />}
    </>
  )
}
// At once: a key pressed during the first pictures, which take long on a slow machine, already finds the page it opens.
flushSync(() => createRoot(root).render(<Over />))

const [sx, sz] = road(num('start', 36))
game.arrive(sx, sz, Math.atan2(-sx, sz))
game.road = () => [{ x: 0, z: 0 }]
const runner = (await game.raise(
  place,
  { x: 0, z: 0, yaw: angle },
  deal,
  { house: { en: 'House Aster', fr: 'la Maison Aster' }, role: { en: 'water engineer', fr: 'ingénierie de l’eau' }, act: 'middle', seed },
)) as StageRunner<unknown, unknown, unknown>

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

const notes: string[] = []
let expected: unknown[] = []
if (q.get('auto')) {
  const rng = createRng(seed + 99)
  const skill = q.has('skill') ? num('skill', 0) : null
  const person = skill === null ? drawPerson(rng) : averagePerson(Object.fromEntries(place.observables.flatMap((o) => Object.keys(o.loads).map((f) => [f, skill]))))
  const form = place.rules.deal(deal)
  const actions = place.policy(form, present(person, place.id, 0, rng.fork('day')), rng.fork('hands'))
  expected = actions.map((x) => x.a)
  const hands = new PilotHands(game, () => game.clock.wait(0.05))
  hands.onNote = (text) => notes.push(`${game.clock.time.toFixed(1)} ${text}`)
  const local = {
    at: (x: number, z: number) => {
      const [wx, wz] = runner.world2(x, z)
      return { x: wx, z: wz }
    },
  }
  place
    .pilot()
    .then(async (p) => {
      await p.before?.(hands, form, local)
      for (const { a } of actions) await p.act(a, hands, form, local)
      await p.after?.(hands, form, local)
      await hands.until('the scene to end', () => status !== 'running', 60)
    })
    .catch((e: unknown) => {
      status = `pilot ${String(e)}`
    })
}

const api = {
  game,
  runner,
  hud,
  notes,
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
