import type { Leg } from '@/quests/model'
import { toBase64 } from './base64'

/**
 * A chain of fingerprints that grows with a visit: the first stands for the place and how it was
 * dealt, and every action adds one that depends on all before it. While somebody plays, a mailbox
 * notes when it saw the newest one. Nobody can write such a record afterwards and have it fit.
 *
 * The fingerprints are made with the applicant's reply key, which only they and, later, the House
 * know. So the mailbox cannot try out actions until one fits: it learns that something was done
 * and when, never what or where.
 */
export class Chain {
  /** Every fingerprint so far. The first belongs to the deal, number n to the nth action. */
  readonly links: string[] = []
  private readonly key: CryptoKey
  private last: Uint8Array = new Uint8Array(0)

  private constructor(key: CryptoKey) {
    this.key = key
  }

  static async start(replyKey: string, application: string, { station, deal: { seed, band, family } }: Leg): Promise<Chain> {
    const chain = new Chain(await crypto.subtle.importKey('raw', encoded(replyKey), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']))
    await chain.add([application, station, seed, band, family])
    return chain
  }

  /** Adds the actions that are new since the last time and returns the newest fingerprint. */
  async follow(actions: readonly unknown[]): Promise<string> {
    for (const action of actions.slice(this.links.length - 1)) await this.add(action)
    return this.links.at(-1) ?? ''
  }

  private async add(what: unknown): Promise<void> {
    this.last = new Uint8Array(await crypto.subtle.sign('HMAC', this.key, encoded(toBase64(this.last) + JSON.stringify(what))))
    this.links.push(toBase64(this.last))
  }
}

function encoded(text: string): Uint8Array<ArrayBuffer> {
  return new TextEncoder().encode(text)
}
