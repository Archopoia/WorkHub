/**
 * A browser and a server of its own for scripts that look at pages or walk through them.
 * Nobody else's edits reload the page while a script runs, and several scripts can run side by side.
 *
 *   import { openPages } from './browser.mjs'
 *   const { open, close } = await openPages()
 *   const { page, problems } = await open('index.html#/house', { width: 1280, height: 800, lang: 'fr' })
 *   ...
 *   await close()
 *
 * From the shell, to take one picture (add "full" for the whole page):
 *   node tools/browser.mjs out.png "index.html#/house" [width] [height] [en|fr] [full]
 */
import { mkdirSync, mkdtempSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')

/** Playwright from this project if it is there, else the one installed on the machine. */
function playwright() {
  const require = createRequire(import.meta.url)
  try {
    return require('playwright')
  } catch {
    return createRequire(join(process.env.NODE_PATH ?? '/opt/node22/lib/node_modules', 'x.js'))('playwright')
  }
}

export async function openPages() {
  const server = await createServer({
    configFile: join(root, 'vite.config.ts'),
    root,
    cacheDir: mkdtempSync(join(tmpdir(), 'vite-')),
    logLevel: 'error',
    server: { port: 0, strictPort: false, hmr: false, watch: null },
  })
  await server.listen()
  const base = server.resolvedUrls.local[0]
  const browser = await playwright().chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })

  /** Opens a path in a fresh profile. `problems` collects errors, warnings and failed requests. */
  async function open(path, { width = 1280, height = 800, lang = 'en', touch = false, calm = false, scale = 1, context = {} } = {}) {
    const ctx = await browser.newContext({ viewport: { width, height }, locale: lang === 'fr' ? 'fr-CH' : 'en-GB', hasTouch: touch, reducedMotion: calm ? 'reduce' : 'no-preference', deviceScaleFactor: scale, ...context })
    const page = await ctx.newPage()
    const problems = new Set()
    page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !m.text().includes('ReadPixels') && problems.add(`[${m.type()}] ${m.text().slice(0, 500)}`))
    page.on('pageerror', (e) => problems.add(`[pageerror] ${e.message}`))
    page.on('requestfailed', (r) => problems.add(`[request] ${r.url()} ${r.failure()?.errorText ?? ''}`))
    await page.goto(base + path)
    return { page, problems, ctx }
  }

  return {
    base,
    browser,
    open,
    async close() {
      await browser.close()
      await server.close()
    },
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [out, path, width = '1280', height = '800', lang = 'en', full = ''] = process.argv.slice(2)
  const pages = await openPages()
  const { page, problems } = await pages.open(path, { width: Number(width), height: Number(height), lang })
  await page.waitForLoadState('networkidle').catch(() => {})
  await page.waitForTimeout(800)
  mkdirSync(dirname(resolve(out)), { recursive: true })
  await page.screenshot({ path: out, fullPage: full === 'full' })
  for (const p of problems) console.log(p)
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  if (wide > 1) console.log(`the page is ${wide} px wider than the screen`)
  await pages.close()
}
