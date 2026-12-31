import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Vector3 } from 'three'
import { FIRST_MOUNT } from '@/engine/player/Mount'
import { cardOf, QUALITIES } from '@/engine/render/Governor'
import type { Game } from '@/game/Game'
import { lang, type Lang, setLang, type Text } from '@/i18n/text'
import { FIRST_OUTFIT, outfitLook } from '@/journey/wardrobe'
import { catalogue } from '@/quests/catalogue'
import { atlasFor, chart } from '@/realm/chart'
import { Realm } from '@/realm/Realm'
import { onward, routeOf } from '@/realm/route'
import { station } from '@/stations'
import { exampleOffers } from '@/store/examples'
import '@/ui/base.css'
import { useLang, useText } from '@/ui/hooks'
import { Actions, Button } from '@/ui/kit/Button'
import { Facts } from '@/ui/kit/Facts'
import { Notice } from '@/ui/kit/Notice'
import { Page } from '@/ui/kit/Page'
import { Table } from '@/ui/kit/Table'
import { CopyButton } from '@/ui/kit/take'
import '@/ui/play/hud.css'
import { bakeWorld } from '@/world/bake'
import { LAND } from '@/world/land'
import { BLOOM, DAMP, GRASS } from '@/world/LifeField'
import './bench.css'

/**
 * How quickly a machine draws the world, for anybody with a phone or a laptop. Three views, each in the
 * four qualities the governor chooses from, while the governor itself has no say. It ends in one table,
 * and nothing leaves the machine. bench.html?seconds=2 for a quick look.
 */

/** Seconds each view is measured at each scale. */
const SECONDS = Number(new URLSearchParams(location.search).get('seconds') ?? 10)
/**
 * What is drawn before anything is noted, seconds and at least so many pictures: the first ones still get things
 * ready, and the traveller sets out. A new place is waited for a little longer, until it has been made ready to be seen from afar.
 */
const SETTLE = { seconds: 2, pictures: 5, most: 20 }
/** Longest piece of world time in one picture, seconds, as in the game. */
const MOST = 0.1

/** Something worth looking at for ten seconds. */
interface View {
  name: Text
  show(): void
}

/** One line of the table. Times in milliseconds. */
interface Row {
  view: Text
  scale: number
  /** Pixels really drawn. */
  size: readonly [number, number]
  /** Time from one picture to the next. */
  median: number
  late: number
  longest: number
  /** Work the processor and the graphics card had with a picture. Not every browser tells the second. */
  processor: number
  card: number | null
}

interface Findings {
  card: string
  browser: string
  /** Size of the window, and how many pixels of the screen lie along one of its own. */
  window: readonly [number, number, number]
  /** Pictures a second the screen shows when there is nothing to draw. */
  beats: number
  rows: readonly Row[]
}

/** The value a share of all others stays below: 0.5 for the median. */
function below(share: number, values: readonly number[]): number {
  const sorted = values.toSorted((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] ?? Number.NaN
}

/** Counts the beats of the screen. Fewer than 60 a second mean that the machine is saving its battery. */
function beatsOfScreen(): Promise<number> {
  return new Promise((resolve) => {
    const gaps: number[] = []
    let last = Number.NaN
    const beat = (now: number): void => {
      if (now > last) gaps.push(now - last)
      last = now
      if (gaps.length < 60) requestAnimationFrame(beat)
      else resolve(Math.round(1000 / below(0.5, gaps)))
    }
    requestAnimationFrame(beat)
  })
}

/** Tells how long the graphics card itself works on a picture, in browsers that give this away. */
class CardClock {
  /** Milliseconds, one for each picture that is finished. */
  readonly taken: number[] = []
  private readonly timer: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null
  private readonly open: WebGLQuery[] = []

  constructor(private readonly gl: WebGL2RenderingContext) {
    this.timer = gl.getExtension('EXT_disjoint_timer_query_webgl2')
  }

  async time(draw: () => Promise<void>): Promise<void> {
    const { gl, timer, open, taken } = this
    if (!timer) return draw()
    const query = gl.createQuery()
    gl.beginQuery(timer.TIME_ELAPSED_EXT, query)
    await draw()
    gl.endQuery(timer.TIME_ELAPSED_EXT)
    open.push(query)
    // An answer comes a few pictures later. If the card did something else in between, it says nothing.
    const disturbed: unknown = gl.getParameter(timer.GPU_DISJOINT_EXT)
    for (let first = open[0]; first && gl.getQueryParameter(first, gl.QUERY_RESULT_AVAILABLE); first = open[0]) {
      if (disturbed !== true) taken.push(Number(gl.getQueryParameter(first, gl.QUERY_RESULT)) / 1e6)
      gl.deleteQuery(first)
      open.shift()
    }
  }
}

/** The land of the example Houses, with water and green along one road, its Cistern awake and a meadow in bloom. */
async function build(canvas: HTMLCanvasElement): Promise<{ game: Game; views: readonly View[] }> {
  const offers = exampleOffers(catalogue(), new Date().toISOString())
  const land = chart([], offers, atlasFor([], offers))
  const place = [...land.places.values()].find((p) => p.station === 'cistern')
  const road = land.roads.find((r) => place && r.spots.includes(place.spot))
  if (!place || !road) throw new Error('no example leads to the Cistern')
  const realm = new Realm({ canvas, baked: await bakeWorld(LAND), chart: land, look: { figure: outfitLook(FIRST_OUTFIT), mount: FIRST_MOUNT } })
  const { game, world, river } = realm
  const arrive = (x: number, z: number, dx: number, dz: number): void => {
    game.rig.release()
    game.arrive(x, z, Math.atan2(dx, -dz))
    realm.nearby.settle()
  }

  river.fill(road.water, road.water.length)
  const stop = road.spots.indexOf(place.spot)
  const way = routeOf(road, stop + 1)
  const start = road.water.at((road.reaches[stop] as number) + 60)

  const tale = { house: { en: 'House Aster', fr: 'la Maison Aster' }, role: { en: 'water engineer', fr: 'ingénierie de l’eau' }, act: 'middle', seed: 4 } as const
  const garden = await game.raise(station('cistern'), place.site, { seed: 4, band: 2, family: 0, free: false }, tale)
  garden.awake()
  const floor = world.heightAt(place.site.x, place.site.z)
  const over = (x: number, y: number, z: number): Vector3 => {
    const [wx, wz] = garden.world2(x, z)
    return new Vector3(wx, floor + y, wz)
  }

  // The widest piece of ground without a road, an island or a landmark.
  const meadow = { x: 80, z: 440 }
  world.life.bloomAt(meadow.x, meadow.z, 90, 40, { [GRASS]: 1, [DAMP]: 0.8, [BLOOM]: 1 })
  world.life.settle()
  world.refreshLife()

  const views: readonly View[] = [
    {
      name: { en: 'Road', fr: 'Route' },
      show: () => {
        arrive(start.x, start.z, start.dx, start.dz)
        void game.follow(onward(way, start.x, start.z), undefined, 6)
      },
    },
    {
      name: { en: 'Cistern', fr: 'Citerne' },
      show: () => {
        const [x, z] = garden.world2(0, 58)
        arrive(x, z, place.site.x - x, place.site.z - z)
        game.rig.shot({ position: over(16, 30, 78), lookAt: over(0, 3, 0), fov: 55, ease: 0 })
      },
    },
    {
      name: { en: 'Meadow', fr: 'Prairie' },
      show: () => {
        arrive(meadow.x, meadow.z + 20, 0, -1)
        void game.follow([{ x: meadow.x, z: meadow.z - 65 }], undefined, 1, false)
      },
    },
  ]
  return { game, views }
}

/** Draws a picture with every beat of the screen for some seconds. A page that was put away or a phone that was turned makes them start over. */
function watch(game: Game, clock: CardClock, end: AbortSignal): Promise<Omit<Row, 'view' | 'scale'>> {
  return new Promise((resolve, reject) => {
    const gaps: number[] = []
    const work: number[] = []
    const heard = new AbortController()
    let last = Number.NaN
    let since = 0
    let drawn = 0
    let noting = false
    const again = (): void => {
      gaps.length = work.length = since = drawn = 0
      last = Number.NaN
      noting = false
      game.resize(window.innerWidth, window.innerHeight)
    }
    window.addEventListener('resize', again, { signal: heard.signal })
    document.addEventListener('visibilitychange', again, { signal: heard.signal })
    const fail = (reason: unknown): void => {
      heard.abort()
      reject(reason)
    }
    const beat = (now: number): void => {
      if (heard.signal.aborted) return
      if (end.aborted) {
        fail(end.reason)
        return
      }
      requestAnimationFrame(beat)
      const gap = now - last
      last = now
      if (!(gap > 0)) return
      since += gap
      if (noting) gaps.push(gap)
      if (noting && since > SECONDS * 1000) {
        heard.abort()
        const { width, height } = game.pipeline.renderer.domElement
        const card = clock.taken.length > 0 ? below(0.5, clock.taken) : null
        resolve({ size: [width, height], median: below(0.5, gaps), late: below(0.95, gaps), longest: Math.max(...gaps), processor: below(0.5, work), card })
        return
      }
      if (!noting && drawn >= SETTLE.pictures && since > (game.world.settled ? SETTLE.seconds : SETTLE.most) * 1000) {
        noting = true
        since = clock.taken.length = 0
      }
      drawn++
      const noted = noting
      const from = performance.now()
      clock
        .time(() => game.loop.advance(Math.min(gap / 1000, MOST)))
        .then(() => {
          if (noted) work.push(performance.now() - from)
        }, fail)
    }
    again()
    requestAnimationFrame(beat)
  })
}

/** What is being looked at. */
interface Step {
  view: Text
  scale: number
  count: number
  of: number
}

/** Builds the land, shows every view at every scale and notes how long the pictures took. */
async function measure(canvas: HTMLCanvasElement, tell: (step: Step) => void, run: AbortController): Promise<Findings> {
  const lamp = await navigator.wakeLock?.request('screen').catch(() => null)
  const beats = await beatsOfScreen()
  const { game, views } = await build(canvas)
  try {
    const { renderer } = game.pipeline
    const clock = new CardClock(renderer.getContext() as WebGL2RenderingContext)
    game.onLost = () => run.abort(new Error('the graphics card was taken away'))
    const rows: Row[] = []
    for (const { name: view, show } of views)
      for (const [level, { scale }] of QUALITIES.entries()) {
        tell({ view, scale, count: rows.length + 1, of: views.length * QUALITIES.length })
        game.governor.begin({ level, half: false })
        show()
        rows.push({ view, scale, ...(await watch(game, clock, run.signal)) })
      }
    return { card: cardOf(renderer), browser: navigator.userAgent, window: [window.innerWidth, window.innerHeight, window.devicePixelRatio], beats, rows }
  } finally {
    game.dispose()
    void lamp?.release()
  }
}

/** What matters most stands first, where even a narrow phone shows it. */
const COLUMNS: readonly Text[] = [
  { en: 'View', fr: 'Vue' },
  { en: 'Scale', fr: 'Échelle' },
  { en: 'Median', fr: 'Médiane' },
  { en: '95th percentile', fr: '95e centile' },
  { en: 'Longest', fr: 'La plus longue' },
  { en: 'Processor', fr: 'Processeur' },
  { en: 'Card', fr: 'Carte' },
  { en: 'Pixels', fr: 'Pixels' },
]

function cells({ view, scale, size, median, late, longest, processor, card }: Row, language: Lang): string[] {
  const ms = new Intl.NumberFormat(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  return [view[language], new Intl.NumberFormat(language).format(scale), ...[median, late, longest, processor].map((v) => ms.format(v)), card === null ? '?' : ms.format(card), size.join(' × ')]
}

function factsOf({ card, browser, window: [width, height, ratio], beats }: Findings, language: Lang): Array<{ name: Text; is: string }> {
  return [
    { name: { en: 'Graphics card', fr: 'Carte graphique' }, is: card },
    { name: { en: 'Browser', fr: 'Navigateur' }, is: browser },
    { name: { en: 'Window', fr: 'Fenêtre' }, is: `${width} × ${height}` },
    { name: { en: 'Pixels of the screen along one of the window', fr: 'Pixels de l’écran le long d’un pixel de la fenêtre' }, is: new Intl.NumberFormat(language).format(ratio) },
    { name: { en: 'Pictures a second with nothing to draw', fr: 'Images par seconde sans rien à dessiner' }, is: String(beats) },
  ]
}

/** Everything the page has found, for a letter or a spreadsheet. */
function asText(findings: Findings, language: Lang): string {
  return [
    ...factsOf(findings, language).map(({ name, is }) => `${name[language]}\t${is}`),
    COLUMNS.map((c) => c[language]).join('\t'),
    ...findings.rows.map((row) => cells(row, language).join('\t')),
  ].join('\n')
}

type State = { is: 'waiting' } | { is: 'running' } | { is: 'done'; findings: Findings } | { is: 'broken'; why: string }

/** The world while it is measured, and a line that says how far it has come. */
function Running({ onEnd }: { onEnd: (state: State) => void }): React.ReactElement {
  const t = useText()
  const number = new Intl.NumberFormat(useLang())
  const canvas = useRef<HTMLCanvasElement>(null)
  const [step, setStep] = useState<Step | null>(null)
  useEffect(() => {
    const run = new AbortController()
    let left = false
    measure(canvas.current as HTMLCanvasElement, setStep, run).then(
      (findings) => !left && onEnd({ is: 'done', findings }),
      (e: unknown) => !left && onEnd({ is: 'broken', why: String(e) }),
    )
    return () => {
      left = true
      run.abort()
    }
  }, [onEnd])
  return (
    <div className="play">
      <canvas ref={canvas} />
      <div className="bench-pane">
        <p role="status">
          {step
            ? t({ en: '{view}, scale {scale}: {count} of {of}', fr: '{view}, échelle {scale} : {count} sur {of}' }, { ...step, scale: number.format(step.scale) })
            : t({ en: 'The land is being built.', fr: 'Le pays se construit.' })}
        </p>
        <Button label={{ en: 'Stop', fr: 'Arrêter' }} onClick={() => onEnd({ is: 'waiting' })} />
      </div>
    </div>
  )
}

/** The same page in the other language. */
function OtherLanguage(): React.ReactElement {
  const other: Lang = useLang() === 'en' ? 'fr' : 'en'
  return <Button label={other === 'en' ? 'English' : 'Français'} onClick={() => setLang(other)} />
}

const TITLE: Text = { en: 'How quickly this machine draws WorkHub', fr: 'À quelle vitesse cette machine dessine WorkHub' }

function Found({ findings, onAgain }: { findings: Findings; onAgain: () => void }): React.ReactElement {
  const t = useText()
  const language = useLang()
  const text = asText(findings, language)
  return (
    <Page title={TITLE} picture={null}>
      <Facts facts={factsOf(findings, language)} />
      <div className="bench-table">
        <Table caption={{ en: 'Milliseconds for each picture', fr: 'Millisecondes par image' }} columns={COLUMNS} rows={findings.rows.map((row, i) => ({ key: String(i), cells: cells(row, language) }))} />
      </div>
      <p>
        {t({
          en: 'At 16.7 the screen shows 60 pictures a second, at 33.3 it shows 30. Half of all pictures came at least as quickly as the median, and one in twenty took longer than the 95th percentile. “Processor” and “Card” are the medians of the work behind a picture. A question mark means that this browser does not tell.',
          fr: 'À 16,7, l’écran montre 60 images par seconde ; à 33,3, il en montre 30. La moitié des images sont venues au moins aussi vite que la médiane, et une sur vingt a pris plus que le 95e centile. « Processeur » et « Carte » sont les médianes du travail derrière une image. Un point d’interrogation veut dire que ce navigateur ne le livre pas.',
        })}
      </p>
      {/* Browsers let a page copy only when it was sent over a safe connection. */}
      {!window.isSecureContext && (
        <label className="bench-text">
          {t({ en: 'To pass the table on, copy this text:', fr: 'Pour transmettre le tableau, copiez ce texte :' })}
          <textarea readOnly rows={6} value={text} onFocus={(e) => e.target.select()} />
        </label>
      )}
      <Actions main={window.isSecureContext ? <CopyButton main label={{ en: 'Copy the table', fr: 'Copier le tableau' }} text={text} /> : null}>
        <Button label={{ en: 'Measure again', fr: 'Mesurer encore' }} onClick={onAgain} />
        <OtherLanguage />
      </Actions>
    </Page>
  )
}

const ASKED: readonly Text[] = [
  { en: 'Close other programs and other tabs, and leave this page in front.', fr: 'Fermez les autres programmes et les autres onglets, et laissez cette page devant.' },
  { en: 'Do not turn the phone and do not change the size of the window: the view would start over.', fr: 'Ne tournez pas le téléphone et ne changez pas la taille de la fenêtre : la vue recommencerait.' },
  { en: 'If the screen is about to go dark, touch it. That changes nothing.', fr: 'Si l’écran est sur le point de s’éteindre, touchez-le. Cela ne change rien.' },
  { en: 'Measure once while charging and once with the battery saver on.', fr: 'Mesurez une fois pendant la charge et une fois avec l’économiseur de batterie.' },
]

function Bench(): React.ReactElement {
  const t = useText()
  const number = new Intl.NumberFormat(useLang())
  const [state, setState] = useState<State>({ is: 'waiting' })
  const start = (): void => setState({ is: 'running' })
  if (state.is === 'running') return <Running onEnd={setState} />
  if (state.is === 'done') return <Found findings={state.findings} onAgain={start} />
  const minutes = Math.ceil((3 * QUALITIES.length * (SETTLE.seconds + SECONDS)) / 30) / 2
  return (
    <Page
      title={TITLE}
      picture={null}
      lead={t(
        {
          en: 'Three views of the land are drawn at four scales, {seconds} seconds each. After about {minutes} minutes one table is left. Nothing is sent anywhere: the table stays on this machine until you copy it.',
          fr: 'Trois vues du pays sont dessinées à quatre échelles, {seconds} secondes chacune. Après environ {minutes} minutes, il reste un tableau. Rien n’est envoyé : le tableau reste sur cette machine tant que vous ne le copiez pas.',
        },
        { seconds: number.format(SECONDS), minutes: number.format(minutes) },
      )}
    >
      {state.is === 'broken' && (
        <Notice kind="problem">
          <p>{t({ en: 'The measurement stopped: {why}', fr: 'La mesure s’est arrêtée : {why}' }, { why: state.why })}</p>
        </Notice>
      )}
      <ul className="bench-asked">
        {ASKED.map((text) => (
          <li key={text.en}>{t(text)}</li>
        ))}
      </ul>
      <Actions main={<Button main label={{ en: 'Start', fr: 'Commencer' }} onClick={start} />}>
        <OtherLanguage />
      </Actions>
    </Page>
  )
}

document.documentElement.lang = lang()
createRoot(document.getElementById('root') as HTMLElement).render(<Bench />)
