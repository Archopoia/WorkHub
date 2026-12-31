/**
 * Lets the pilot travel one whole road in a real browser, from the call at the hub to supper at
 * the House, and keeps pictures of it.
 *   node tools/rehearse-road.mjs "job=0&stops=2&story=bell" out/dir [secondsBetweenPictures=20] [maxSeconds=2400] [width=1280] [height=720] [fromSecond=0]
 * Pictures begin at `fromSecond`; before that the world only runs. `known` in the query passes every
 * place by an earlier visit, so that the road itself can be seen in a few minutes.
 */
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { createServer } from 'vite'
import { launch } from './chrome.mjs'

const [query = '', out = 'shots', every = '20', max = '2400', width = '1280', height = '720', from = '0'] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
// A server of its own, deaf to file changes, so that other people's edits cannot reload the page.
const server = await createServer({
  configFile: resolve(import.meta.dirname, '../vite.config.ts'),
  root: resolve(import.meta.dirname, '..'),
  cacheDir: resolve(import.meta.dirname, '../node_modules/.vite-road'),
  logLevel: 'error',
  server: { port: 5900 + (process.pid % 90), strictPort: false, hmr: false, watch: null },
  optimizeDeps: { entries: ['realm.html'] },
})
await server.listen()
const browser = await launch()
const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } })
const problems = []
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !m.text().includes('ReadPixels') && !m.text().includes('GL Driver') && problems.push(`[${m.type()}] ${m.text().slice(0, 900)}`))
page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`))
await page.goto(`${server.resolvedUrls.local[0]}realm.html?quest&auto=1&${query}`)
await page.waitForTimeout(1500)
await page.waitForFunction(() => document.title === 'ready', null, { timeout: 150000 })
const started = Date.now()
const look = () =>
  page.evaluate(() => {
    const { game, realm, quest, status, notes } = window.realm
    const p = game.player.position
    const { calls, triangles } = game.pipeline.renderer.info.render
    return { status, x: Math.round(p.x), z: Math.round(p.z), mode: game.player.mover.mode, playing: quest.playing, calls, triangles, along: Math.round(realm.chart.travelled.water.beside(p.x, p.z).along), said: window.realm.hud.getState().said?.at?.(-1)?.text ?? '', note: notes.at(-1) }
  })
let t = 0
let n = 0
let now = await look()
while (now.status === 'open' && t < Number(max)) {
  await page.evaluate((s) => window.realm.run(s), Number(every))
  t += Number(every)
  now = await look()
  if (t < Number(from)) continue
  const name = `road-${String(n++).padStart(3, '0')}`
  await page.screenshot({ path: `${out}/${name}.png` })
  console.log(name, `t=${t}`, `at=${now.x},${now.z}`, `along=${now.along}`, now.mode, now.playing ? 'playing' : '', `calls=${now.calls}`, `tris=${Math.round(now.triangles / 1000)}k`, now.note ?? '')
}
const { notes, journey } = await page.evaluate(() => ({ notes: window.realm.notes, journey: window.realm.journey }))
console.log(JSON.stringify({ status: now.status, worldSeconds: t, wallSeconds: Math.round((Date.now() - started) / 1000), notes: notes.slice(-40), candidacy: journey.candidacies.map(({ state, visits, choice, keepsakes, plot }) => ({ state, visits, choice, keepsakes, plot })) }, null, 1))
for (const p of [...new Set(problems)].slice(0, 12)) console.log(p)
await browser.close()
await server.close()
process.exit(now.status === 'home' ? 0 : 1)
