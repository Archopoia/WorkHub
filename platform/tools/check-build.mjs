/**
 * Builds the platform into a temporary folder and opens every address of it the way a stranger does:
 * from plain files, under a sub-path, with the policy on and nothing in the browser's cache.
 *
 *   node tools/check-build.mjs
 *
 * It prints what every page loaded and ends with an error when a page
 *   - reports a mistake, misses a file, breaks the policy or asks another host for anything,
 *   - brings three.js along although it is not the world,
 *   - needs more than 350 kB until it stands (any page but the world can be somebody's first),
 *   - links to an address or to a file that does not exist.
 *
 * Addresses with a name in them, such as /job/:id, are opened with what the other pages link to, and
 * once with a name nobody has given, because links get cut short on their way.
 */
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { dirname, extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { tsImport } from 'tsx/esm/api'
import { build } from 'vite'
import { launch } from './chrome.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const { ADDRESSES, href, readAddress } = await tsImport('../src/ui/kit/address.ts', import.meta.url)

/** Where the files would lie on GitHub Pages. An address that begins with a slash misses them there. */
const UNDER = '/WorkHub/play/'
const MOST = 350_000
/** How many pages of one kind are opened. A list of thirty jobs shows the same page thirty times. */
const ALIKE = 12
const WORLD = '/play'
const NOWHERE = '#/nowhere/at/all'

const TEXT = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.txt': 'text/plain' }
const OTHER = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg' }

/** Every built file as a static host sends it: text packed with gzip, the rest as it is. */
function filesIn(folder) {
  const files = new Map()
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    const kind = extname(entry.name)
    const plain = readFileSync(path)
    files.set(relative(folder, path).replaceAll('\\', '/'), {
      body: kind in TEXT ? gzipSync(plain) : plain,
      packed: kind in TEXT,
      type: kind in TEXT ? `${TEXT[kind]}; charset=utf-8` : (OTHER[kind] ?? 'application/octet-stream'),
      // three.js writes this name into the window as soon as it runs, so it survives every build.
      three: kind === '.js' && plain.includes('__THREE__'),
    })
  }
  return files
}

async function serve(files) {
  const server = createServer((question, answer) => {
    const { pathname } = new URL(question.url, 'http://localhost')
    const file = pathname.startsWith(UNDER) ? files.get(pathname.slice(UNDER.length) || 'index.html') : undefined
    if (!file) {
      answer.writeHead(404, { 'content-type': 'text/plain' }).end('nothing here')
      return
    }
    answer.writeHead(200, { 'content-type': file.type, 'content-length': file.body.length, ...(file.packed ? { 'content-encoding': 'gzip' } : {}) }).end(file.body)
  })
  await new Promise((ready) => server.listen(0, '127.0.0.1', ready))
  return { base: `http://127.0.0.1:${server.address().port}${UNDER}`, close: () => server.close() }
}

/** Opens one address in a fresh profile and tells what came, what went wrong and where its links lead. */
async function visit(browser, base, files, hash) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, locale: 'en-GB' })
  const page = await context.newPage()
  const problems = new Set()
  const loaded = new Map()
  page.on('console', (message) => message.type() === 'error' && problems.add(message.text().slice(0, 400)))
  page.on('pageerror', (error) => problems.add(error.message))
  page.on('requestfailed', (request) => problems.add(`${request.url()} did not come: ${request.failure()?.errorText ?? 'no reason given'}`))
  page.on('response', (response) => {
    const url = response.url()
    if (/^(data|blob):/.test(url)) return
    if (!url.startsWith(base)) problems.add(`asked for ${url}, which does not belong to the build`)
    else if (response.status() >= 400) problems.add(`${url} is missing`)
    else {
      const name = url.slice(base.length).replace(/[?#].*/, '') || 'index.html'
      const file = files.get(name)
      if (file) loaded.set(name, file)
    }
  })
  await page.goto(base + hash)
  await page.waitForSelector('h1, canvas', { timeout: 60_000 }).catch(() => problems.add('shows neither a title nor the world after a minute'))
  await page.waitForLoadState('networkidle', { timeout: 60_000 }).catch(() => problems.add('still loads after a minute'))
  const { title, links } = await page.evaluate(() => ({ title: document.querySelector('h1')?.textContent ?? '', links: [...document.links].map((link) => link.href) }))
  return { hash, title, links, loaded, problems, page, close: () => context.close() }
}

/** True when the policy really stops something: a picture from elsewhere is refused before anybody is asked for it. */
function refuses(page) {
  return page.evaluate(
    () =>
      new Promise((tell) => {
        document.addEventListener('securitypolicyviolation', () => tell(true), { once: true })
        setTimeout(() => tell(false), 3000)
        new Image().src = 'https://somewhere.invalid/picture.png'
      }),
  )
}

const weight = (loaded) => [...loaded.values()].reduce((sum, file) => sum + file.body.length, 0)
const kilo = (bytes) => (bytes / 1000).toFixed(bytes < 10_000 ? 1 : 0)
const short = (name) => name.replace(/^assets\//, '').replace(/-[\w-]{8}(?=\.\w+$)/, '')
const listed = (loaded) => [...loaded].map(([name, file]) => `${short(name)} ${kilo(file.body.length)}`).join(', ')

/** Walks from page to page along their links. Returns what was seen and every complaint, each with the page it belongs to. */
async function walk(browser, base, files) {
  const complaints = []
  const pages = []
  const see = async (hash) => {
    const found = await visit(browser, base, files, hash)
    for (const problem of found.problems) complaints.push(`${hash}: ${problem}`)
    const { address } = readAddress(hash)
    if (address !== WORLD) {
      if ([...found.loaded.values()].some((file) => file.three)) complaints.push(`${hash}: brings three.js along`)
      if (weight(found.loaded) > MOST) complaints.push(`${hash}: needs ${kilo(weight(found.loaded))} kB, more than ${kilo(MOST)}`)
    }
    pages.push({ ...found, address })
    return found
  }

  const nowhere = await see(NOWHERE)
  if (!(await refuses(nowhere.page))) complaints.push('the policy does not stop a picture from another host')
  await nowhere.close()

  const made = ADDRESSES.map((address) => href(address, Object.fromEntries([...address.matchAll(/:(\w+)/g)].map(([, name]) => [name, 'nobody-made-this']))))
  const waiting = [...made]
  const known = new Set(made)
  const alike = new Map()
  const left = new Map()
  const checked = new Set()
  for (let hash = waiting.shift(); hash !== undefined; hash = waiting.shift()) {
    const found = await see(hash)
    await found.close()
    for (const link of found.links) {
      if (!link.startsWith(base)) continue
      const [file, to = ''] = link.slice(base.length).split('#')
      if (file !== '' && file !== 'index.html') {
        if (!checked.has(file) && !files.has(file)) complaints.push(`${hash}: links to the file ${file}, which is not in the build`)
        checked.add(file)
        continue
      }
      const next = `#${to || '/'}`
      if (known.has(next)) continue
      known.add(next)
      const { address } = readAddress(next)
      if (!address) {
        complaints.push(`${hash}: links to ${next}, where there is no page`)
        continue
      }
      const count = (alike.get(address) ?? 0) + 1
      alike.set(address, count)
      if (count <= ALIKE) waiting.push(next)
      else left.set(address, count - ALIKE)
    }
  }
  return { pages, complaints, left }
}

function report({ pages, complaints, left }, files) {
  const everywhere = [...(pages[0]?.loaded ?? [])].filter(([name]) => pages.every((page) => page.loaded.has(name)))
  const shared = new Map(everywhere)
  const all = [...files.values()].reduce((sum, file) => sum + file.body.length, 0)
  console.log(`The build has ${files.size} files, ${kilo(all)} kB as they are sent.`)
  console.log(`Every page loads ${kilo(weight(shared))} kB: ${listed(shared)}`)
  console.log('\n     kB  page, and what it loads besides')
  for (const page of pages) {
    const own = new Map([...page.loaded].filter(([name]) => !shared.has(name)))
    console.log(`${kilo(weight(page.loaded)).padStart(7)}  ${page.hash}  ${listed(own)}`)
  }
  for (const [address, count] of left) console.log(`         ${count} more like ${address} were not opened`)
  console.log(complaints.length === 0 ? `\nAll ${pages.length} pages opened without a complaint.` : `\n${complaints.length} complaints:\n${complaints.map((c) => `  ${c}`).join('\n')}`)
}

const folder = mkdtempSync(join(tmpdir(), 'workhub-build-'))
try {
  await build({ root, configFile: join(root, 'vite.config.ts'), logLevel: 'warn', build: { outDir: folder, emptyOutDir: true } })
  const files = filesIn(folder)
  const page = files.has('index.html') ? readFileSync(join(folder, 'index.html'), 'utf8') : ''
  const host = await serve(files)
  const browser = await launch()
  try {
    const result = await walk(browser, host.base, files)
    // What stands before the policy in the head is not covered by it.
    if (!/<head>\s*<meta http-equiv="Content-Security-Policy"/.test(page)) result.complaints.unshift('the policy is not the first thing in the head of index.html')
    report(result, files)
    process.exitCode = result.complaints.length === 0 ? 0 : 1
  } finally {
    await browser.close()
    host.close()
  }
} finally {
  rmSync(folder, { recursive: true, force: true })
}
