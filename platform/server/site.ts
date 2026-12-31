import type { IncomingMessage } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { extname, join, resolve, sep } from 'node:path'
import { TurnedDown } from './guard.ts'

export interface Page {
  headers: Record<string, string>
  /** Null: the browser still has it. */
  content: Buffer | string | null
}

const TYPES: Readonly<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.glb': 'model/gltf-binary',
}

/** Tells the page that a mailbox stands behind it. On a static host this line is missing, and the page never looks for one. */
const MARK = '<meta name="workhub-mailbox" content="api/" />'

/** Serves the built site from a folder, and nothing that lies outside it. */
export function site(folder: string): (request: IncomingMessage, path: string) => Promise<Page> {
  const root = resolve(folder)
  return async (request, path) => {
    const file = join(root, path.endsWith('/') ? `${path}index.html` : path)
    const type = TYPES[extname(file)]
    // No way out of the folder, no hidden files, and no kind of file that a site is not made of.
    if (!file.startsWith(root + sep) || /[\\/]\./.test(path) || !type) throw new TurnedDown(404)
    const found = await stat(file).catch(() => null)
    if (!found?.isFile()) throw new TurnedDown(404)
    // Vite writes a fingerprint of the content into these names, so they never change.
    if (/^\/assets\/.+-[\w-]{8}\.\w+$/.test(path)) return { headers: { 'content-type': type, 'cache-control': 'public, max-age=31536000, immutable' }, content: await readFile(file) }
    const etag = `"${found.size.toString(36)}-${Math.round(found.mtimeMs).toString(36)}"`
    const headers = { 'content-type': type, 'cache-control': 'no-cache', etag }
    if (request.headers['if-none-match'] === etag) return { headers, content: null }
    const content = await readFile(file)
    return { headers, content: type.startsWith('text/html') ? content.toString().replace('<head>', `<head>${MARK}`) : content }
  }
}
