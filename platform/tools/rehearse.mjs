/**
 * Lets the pilot play one station in a real browser and keeps pictures of it.
 *   node tools/rehearse.mjs cistern "seed=4&band=2&skill=0.5" out/dir [secondsBetweenPictures=20] [maxSeconds=1500] [width=1280] [height=720]
 * Prints how it ended, whether the place recorded exactly what the pilot did, and any error.
 */
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { createServer } from 'vite'
import { launch } from './chrome.mjs'

const [station, query = '', out = 'shots', every = '20', max = '1500', width = '1280', height = '720'] = process.argv.slice(2)
mkdirSync(out, { recursive: true })
// A server of its own, deaf to file changes, so that other people's edits cannot reload the page.
const server = await createServer({
  configFile: resolve(import.meta.dirname, '../vite.config.ts'),
  root: resolve(import.meta.dirname, '..'),
  cacheDir: resolve(import.meta.dirname, '../node_modules/.vite-rehearse'),
  logLevel: 'error',
  server: { port: 5200 + (process.pid % 700), strictPort: false, hmr: false, watch: null },
  optimizeDeps: { entries: ['stage.html'] },
})
await server.listen()
const home = server.resolvedUrls.local[0]
const browser = await launch()
const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } })
const problems = []
page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !m.text().includes('ReadPixels') && problems.push(`[${m.type()}] ${m.text().slice(0, 600)}`))
page.on('pageerror', (e) => problems.push(`[pageerror] ${e.message}`))
await page.goto(`${home}stage.html?station=${station}&auto=1&${query}`)
// The very first visit may reload once while dependencies are being prepared.
await page.waitForTimeout(1500)
// Give up at the first error instead of waiting for a page that will never be ready.
const crashed = new Promise((_, reject) => page.once('pageerror', (e) => reject(new Error(`the page crashed while loading: ${e.message}`))))
await Promise.race([page.waitForFunction(() => document.title === 'ready', null, { timeout: 25000 }), crashed])
// The pictures are for the place: what tells a visitor about the keys only hides it.
await page.addStyleTag({ content: '.keybar, .grab { display: none }' })
const started = Date.now()
let t = 0
let n = 0
let status = 'running'
while (status === 'running' && t < Number(max)) {
  await page.evaluate((s) => window.wh.run(s), Number(every))
  t += Number(every)
  status = await page.evaluate(() => window.wh.status)
  await page.screenshot({ path: `${out}/${station}-${String(n++).padStart(3, '0')}.png` })
}
await page.evaluate(() => {
  // Where the two lists part, a few steps of each.
  window.difference = (did, meant) => {
    const [a, b] = [did, meant].map((l) => l.map((x) => JSON.stringify(x)))
    const i = a.findIndex((x, k) => x !== b[k])
    return { at: i, did: a.slice(Math.max(0, i - 1), i + 4), meant: b.slice(Math.max(0, i - 1), i + 4), more: [...new Set(a)].filter((x) => !b.includes(x)), missing: b.filter((x) => !a.includes(x)) }
  }
})
const end = await page.evaluate(() => ({
  status: window.wh.status,
  faithful: window.wh.faithful,
  seconds: window.wh.result?.record?.seconds,
  differs: window.wh.status === 'done' && !window.wh.faithful ? difference(window.wh.result.record.actions.map((x) => x.a), window.wh.meant) : undefined,
  notes: window.wh.status === 'done' ? undefined : [...window.wh.notes.slice(-12), JSON.stringify(window.wh.runner.report().record.actions.map((x) => x.a).slice(-12))],
  facts: window.wh.result?.reading?.facts.map((f) => `${f.tone}: ${f.text.en}`),
  flags: window.wh.result?.reading?.flags,
  build: Math.round(window.wh.runner.buildTime),
  calls: window.wh.game.pipeline.renderer.info.render.calls,
  triangles: window.wh.game.pipeline.renderer.info.render.triangles,
}))
console.log(JSON.stringify({ ...end, pictures: n, worldSeconds: t, wallSeconds: Math.round((Date.now() - started) / 1000) }, null, 1))
for (const p of [...new Set(problems)].slice(0, 12)) console.log(p)
await browser.close()
await server.close()
process.exit(end.status === 'done' && end.faithful ? 0 : 1)
