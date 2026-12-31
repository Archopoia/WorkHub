/**
 * How fast a station really runs: plays it live with the pilot and measures every frame.
 *   node tools/pace.mjs cistern "seed=4&band=2" [seconds=30] [width=1920] [height=1080]
 * Only means something on a machine with a graphics card. Prints the share of frames that came
 * late, the slow end, and what the renderer reports.
 */
import { launch, onCard } from './chrome.mjs'
import { createServer } from 'vite'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const [station, query = '', seconds = '30', width = '1920', height = '1080'] = process.argv.slice(2)
const root = resolve(import.meta.dirname, '..')
const server = await createServer({ configFile: join(root, 'vite.config.ts'), root, cacheDir: mkdtempSync(join(tmpdir(), 'vite-')), logLevel: 'error', server: { port: 0, hmr: false, watch: null }, optimizeDeps: { entries: ['stage.html'] } })
await server.listen()
const browser = await launch({ free: true })
const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } })
page.on('pageerror', (e) => console.log(`[pageerror] ${e.message}`))
await page.goto(`${server.resolvedUrls.local[0]}stage.html?station=${station}&live=1&auto=1&${query}`)
await page.waitForTimeout(1500)
await page.waitForFunction(() => document.title === 'ready', undefined, { timeout: 90000 })
const out = await page.evaluate(async (ms) => {
  const gl = window.wh.game.pipeline.renderer.getContext()
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const frames = []
  await new Promise((done) => {
    const from = performance.now()
    let last = from
    const tick = (now) => {
      frames.push(now - last)
      last = now
      if (now - from < ms) requestAnimationFrame(tick)
      else done()
    }
    requestAnimationFrame(tick)
  })
  frames.splice(0, 30)
  const sorted = [...frames].sort((a, b) => a - b)
  const at = (p) => Math.round((sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0) * 100) / 100
  const { calls, triangles } = window.wh.game.pipeline.renderer.info.render
  return {
    card: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown',
    frames: frames.length,
    perSecond: Math.round(1000 / (frames.reduce((s, x) => s + x, 0) / frames.length)),
    ms: { half: at(0.5), slow5: at(0.95), slow1: at(0.99), worst: at(1) },
    over16: `${((frames.filter((f) => f > 16.7).length / frames.length) * 100).toFixed(1)}%`,
    calls,
    triangles,
    canvas: [gl.drawingBufferWidth, gl.drawingBufferHeight],
    heap: performance.memory ? `${Math.round(performance.memory.usedJSHeapSize / 1e6)} MB` : undefined,
    status: window.wh.status,
  }
}, Number(seconds) * 1000)
console.log(JSON.stringify({ onCard, ...out }, null, 1))
await browser.close()
await server.close()
process.exit(0)
