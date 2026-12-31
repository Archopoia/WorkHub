import { createHash, createPublicKey, randomBytes, verify } from 'node:crypto'
import type { IncomingMessage } from 'node:http'

/** A request that is turned down. The page knows a sentence for each of these numbers. */
export class TurnedDown extends Error {
  readonly status: number

  constructor(status: number) {
    super(`turned down: ${status}`)
    this.status = status
  }
}

/** What one address may ask for: this much at once, and this much more every second. Enough for a class of thirty behind one address. */
const AT_ONCE = 300
const PER_SECOND = 5
/** Sending this many bytes costs as much as asking once. */
const PORTION = 16_384
const MOST_ADDRESSES = 50_000

/**
 * Keeps one address from taking the mailbox away from everybody else. Addresses are never written
 * down, not even here: only a fingerprint of them, mixed with a random number that is thrown away
 * together with all the fingerprints every hour.
 */
export class Guard {
  private salt = randomBytes(32)
  private readonly left = new Map<string, { asks: number; at: number }>()

  /** Counts a request that brings this many bytes. False when its address has asked for too much. */
  admits(request: IncomingMessage, bytes: number): boolean {
    if (this.left.size >= MOST_ADDRESSES) this.forget()
    const now = Date.now()
    const who = createHash('sha256').update(this.salt).update(neighbourhood(addressOf(request))).digest('base64')
    const before = this.left.get(who) ?? { asks: AT_ONCE, at: now }
    const asks = Math.min(AT_ONCE, before.asks + ((now - before.at) / 1000) * PER_SECOND)
    const cost = 1 + bytes / PORTION
    this.left.set(who, { asks: asks >= cost ? asks - cost : asks, at: now })
    return asks >= cost
  }

  forget(): void {
    this.salt = randomBytes(32)
    this.left.clear()
  }
}

/** Who asks. Behind a proxy on the same machine or network, the proxy says so; anybody else could say anything. */
function addressOf(request: IncomingMessage): string {
  const near = (request.socket.remoteAddress ?? '').replace(/^::ffff:/, '')
  const proxied = /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|::1$|f[cd])/i.test(near)
  const said = proxied ? String(request.headers['x-forwarded-for'] ?? '').split(',').at(-1)?.trim() : ''
  return said || near
}

/** A household or an office gets a whole block of the long addresses, so the block counts as one. */
function neighbourhood(address: string): string {
  return address.includes(':') ? address.split(':').slice(0, 4).join(':') : address
}

const FIVE_MINUTES = 300_000

/**
 * The public key of the House that signed a request. A signature covers what is asked, the moment
 * and the content, so that a request that was overheard is good for nothing else and not for long.
 */
export function houseOf(method: string, path: string, authorization: string | undefined, body: Uint8Array): string {
  const [, key, on, signature] = /^House ([\w-]{87})\.(\d{13})\.([\w-]{86})$/.exec(authorization ?? '') ?? []
  if (!key || !on || !signature || Math.abs(Date.now() - Number(on)) > FIVE_MINUTES) throw new TurnedDown(401)
  const text = ['workhub mailbox', method, path, on, fingerprint(body)].join('\n')
  if (!holds(text, key, signature)) throw new TurnedDown(401)
  return key
}

/** What an application is recognised by. The applicant sends a secret, the mailbox only ever keeps its fingerprint. */
export function applicantOf(authorization: string | undefined): string {
  const [, secret] = /^Applicant ([\w-]{43})$/.exec(authorization ?? '') ?? []
  if (!secret) throw new TurnedDown(401)
  return fingerprint(secret)
}

function holds(text: string, key: string, signature: string): boolean {
  const point = Buffer.from(key, 'base64url')
  const [x, y] = [point.subarray(1, 33).toString('base64url'), point.subarray(33).toString('base64url')]
  try {
    const publicKey = createPublicKey({ key: { kty: 'EC', crv: 'P-256', x, y }, format: 'jwk' })
    return verify('sha256', Buffer.from(text), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url'))
  } catch {
    // Not a point of the curve.
    return false
  }
}

function fingerprint(content: string | Uint8Array): string {
  return createHash('sha256').update(content).digest('base64url')
}
