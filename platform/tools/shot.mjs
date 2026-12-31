/**
 * Screenshots of any page of the dev server in headless Chromium (software GL).
 * node tools/shot.mjs <out.png> <path?query> [width] [height] [waitTitlePrefix]
 */
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const [out, path, width = '1280', height = '720', prefix = 'ready'] = process.argv.slice(2)
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } })
page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.log(`[${m.type()}]`, m.text().slice(0, 1500)) })
page.on('pageerror', (e) => console.log('[pageerror]', e.message))
await page.goto(`http://localhost:5173/${path}`)
await page.waitForFunction((p) => document.title.startsWith(p), prefix, { timeout: 120000 }).catch(() => console.log('timeout waiting for title'))
console.log(await page.title())
await page.screenshot({ path: out })
await browser.close()
