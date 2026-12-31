/**
 * Starts the browser this machine has, on its graphics card where there is one.
 * Windows and macOS: the installed Edge or Chrome. Linux without a card: Chromium with software drawing.
 * WH_DRAW=software forces the slow way, to see what people without a graphics card see.
 */
import { createRequire } from 'node:module'
import { join } from 'node:path'

function playwright() {
  const here = createRequire(import.meta.url)
  const shared = createRequire(join(process.env.NODE_PATH ?? '/opt/node22/lib/node_modules', 'x.js'))
  for (const [from, name] of [[here, 'playwright'], [here, 'playwright-core'], [shared, 'playwright']]) {
    try {
      return from(name)
    } catch {
      // Not this one.
    }
  }
  throw new Error('no Playwright here: npm install --no-save playwright-core')
}

const SOFTWARE = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
const CARD = { win32: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'], darwin: ['--use-angle=metal', '--ignore-gpu-blocklist'] }

/** True when pictures come from a graphics card and times mean something. */
export const onCard = process.platform in CARD && process.env.WH_DRAW !== 'software'

/** `free` lets frames come as fast as the machine can draw them, for measuring. */
export async function launch({ free = false, args = [] } = {}) {
  const { chromium } = playwright()
  const flags = [...(onCard ? CARD[process.platform] : SOFTWARE), ...(free ? ['--disable-frame-rate-limit', '--disable-gpu-vsync'] : []), ...args]
  if (process.platform === 'linux') return chromium.launch({ args: flags })
  for (const channel of process.platform === 'win32' ? ['msedge', 'chrome'] : ['chrome', 'msedge']) {
    try {
      return await chromium.launch({ channel, args: flags })
    } catch (e) {
      if (!String(e).includes('is not found') && !String(e).includes("doesn't exist")) throw e
    }
  }
  throw new Error('neither Edge nor Chrome is installed here')
}
