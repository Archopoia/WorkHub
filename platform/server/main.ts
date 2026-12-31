import { existsSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { fileURLToPath } from 'node:url'
import { api } from './api.ts'
import { Guard, TurnedDown } from './guard.ts'
import { site } from './site.ts'
import { Store } from './store.ts'

/** The mailbox: serves the built site and keeps sealed applications until the other side comes by. See README.md. */

const beside = (path: string): string => fileURLToPath(new URL(path, import.meta.url))

const { HOST = '127.0.0.1', PORT = '8787', SITE = beside('../../play'), MAILBOX = beside('mailbox.db'), KEEP_DAYS = '183', MEGABYTES = '1024', HOUSES = '' } = process.env

/** What a page may do. The site carries the same policy itself; from here it also covers being put into other people's pages. */
const HEADERS = {
  'content-security-policy':
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; worker-src 'self'; media-src 'self' blob:; manifest-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-ancestors 'none'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'no-referrer',
  'permissions-policy': 'camera=(), microphone=(), geolocation=()',
}

const HOUR = 3_600_000

/** Says what is wrong with the way it was started, and stops. */
function giveUp(why: string): never {
  console.error(why)
  process.exit(1)
}

function number(name: string, value: string): number {
  const n = Number(value)
  return value.trim() !== '' && Number.isFinite(n) && n >= 0 ? n : giveUp(`${name} has to be a number, and it is "${value}".`)
}

function openFile(megabytes: number): Store {
  try {
    return new Store(MAILBOX, megabytes)
  } catch (error) {
    return giveUp(`The mailbox cannot use the file ${MAILBOX}: ${error instanceof Error ? error.message : error}`)
  }
}

// The files of the mailbox can be read by nobody else on this machine.
process.umask(0o077)

const keepDays = number('KEEP_DAYS', KEEP_DAYS)
const store = openFile(number('MEGABYTES', MEGABYTES))
const guard = new Guard()
const ask = api(store, guard, new Set(HOUSES.split(',').map((key) => key.trim()).filter(Boolean)))
const page = site(SITE)

async function answer(request: IncomingMessage, response: ServerResponse): Promise<void> {
  const path = decodeURIComponent((request.url ?? '/').split('?', 1)[0] ?? '/')
  if (path.startsWith('/api/')) {
    const given = await ask(request, path.slice('/api/'.length))
    const bytes = given instanceof Uint8Array
    send(response, 200, { 'cache-control': 'no-store', 'content-type': bytes ? 'application/octet-stream' : 'application/json' }, bytes ? given : JSON.stringify(given))
    return
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') throw new TurnedDown(405)
  const { headers, content } = await page(request, path)
  send(response, content === null ? 304 : 200, headers, content)
}

function turnDown(error: unknown, response: ServerResponse): void {
  // Whoever has gone in the meantime needs no answer. That is no mistake of ours either.
  if (response.destroyed) return
  const full = error instanceof Error && 'errcode' in error && error.errcode === 13
  const status = error instanceof TurnedDown ? error.status : error instanceof URIError ? 400 : full ? 507 : 500
  // Only our own mistakes are written down, and never who asked.
  if (status === 500) console.error(error)
  if (response.headersSent) response.destroy()
  else send(response, status, { 'cache-control': 'no-store', 'content-type': 'text/plain; charset=utf-8' }, `${status}\n`)
}

function send(response: ServerResponse, status: number, headers: Record<string, string>, content: string | Uint8Array | null): void {
  response.statusCode = status
  response.setHeaders(new Map(Object.entries(headers)))
  response.end(content)
}

const server = createServer({ requestTimeout: 60_000, headersTimeout: 10_000 }, (request, response) => {
  response.setHeaders(new Map(Object.entries(HEADERS)))
  if (request.headers['x-forwarded-proto'] === 'https') response.setHeader('strict-transport-security', 'max-age=31536000')
  answer(request, response).catch((error: unknown) => turnDown(error, response))
})

/** Lets go of whatever has had its time. If that does not work now, it will in an hour: nobody should lose the mailbox over it. */
function tidy(): void {
  guard.forget()
  try {
    store.purge(Date.now(), keepDays)
  } catch (error) {
    console.error(error)
  }
}

tidy()
const hourly = setInterval(tidy, HOUR)

server.listen(number('PORT', PORT), HOST, () => {
  const { port } = server.address() as AddressInfo
  console.log(`The mailbox is open at http://${HOST.includes(':') ? `[${HOST}]` : HOST}:${port}/`)
  console.log(`It keeps its file at ${MAILBOX} and deletes everything about a job ${keepDays} days after it closed.`)
  if (!existsSync(`${SITE}/index.html`)) console.log(`There is no site in ${SITE} yet. Run "npm run build" in the platform folder, then reload the page.`)
})

server.once('error', (error) => giveUp(`The mailbox could not open: ${error.message}`))

for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.once(signal, () => {
    clearInterval(hourly)
    server.close(() => store.close())
    server.closeIdleConnections()
  })
