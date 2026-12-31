import { Refusal } from '@/journey/refusal'
import { OwnKey } from '@/net/parcels'
import type { Shelf } from './db'
import { UNDELETED } from './keeping'

/**
 * The private halves of keys, each under its public half. Only the post opens this ring. They are
 * in no state that a page shows, and a key is never replaced: applications sealed to an older one
 * may still arrive.
 */
export interface KeyRing {
  get(publicKey: string): Promise<JsonWebKey | null>
  put(keys: ReadonlyMap<string, JsonWebKey>): Promise<void>
  all(): Promise<Map<string, JsonWebKey>>
  forget(): Promise<void>
}

export function keyRing(shelf: Shelf): KeyRing {
  const all = async (): Promise<Map<string, JsonWebKey>> => {
    const { records } = await shelf.read()
    return new Map([...records].flatMap(([publicKey, raw]) => {
      const key = OwnKey.safeParse(raw)
      return key.success ? [[publicKey, key.data] as const] : []
    }))
  }
  return {
    all,
    forget: () =>
      shelf.clear().catch(() => {
        throw new Refusal(UNDELETED)
      }),
    get: async (publicKey) => (await all()).get(publicKey) ?? null,
    async put(keys) {
      // Another window may add a key at the same moment; then we look again and add ours.
      for (let written: number | null = null; written === null; ) written = await shelf.write(keys, (await shelf.read()).turn)
    },
  }
}
