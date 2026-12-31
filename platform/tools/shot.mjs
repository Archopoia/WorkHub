/**
 * Screenshots of any page of the dev server in headless Chromium (software GL).
 * node tools/shot.mjs <out.png> <path?query> [width] [height] [waitTitlePrefix]
 * Waits up to two minutes for the title, but only 15 seconds more once the page has thrown an error.
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const [out, path, width = '1280', height = '720', prefix = 'ready'] = process.argv.slice(2)
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } })
let limit = Date.now() + 120_000
const seen = new Set()
const report = (kind, text) => {
  const line = `[${kind}] ${text}`.slice(0, 1500)
  if (seen.has(line) || text.includes('GPU stall due to ReadPixels')) return
  seen.add(line)
  console.log(line)
}
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) report(m.type(), m.text()) })
page.on('pageerror', (e) => {
  report('pageerror', `${e.message}\n${(e.stack ?? '').split('\n').slice(1, 4).join('\n')}`)
  limit = Math.min(limit, Date.now() + 15_000)
})
await page.goto(`http://localhost:5173/${path}`)
let title = await page.title()
while (!title.startsWith(prefix) && Date.now() < limit) {
  await page.waitForTimeout(100)
  title = await page.title().catch(() => '')
}
if (!title.startsWith(prefix)) {
  console.log('gave up waiting for the title')
  process.exitCode = 1
}
console.log(title)
await page.screenshot({ path: out })
await browser.close()
