import { openDB, type IDBPDatabase } from 'idb'

/**
 * Where things are kept: small records under names, on the device.
 *
 * A shelf is the least that a journey, a House and a test need of a database. Everything written
 * at once is written together or not at all. Whoever writes says which state they had seen; if
 * another window has written since, nothing is written and they have to look again. This is what
 * makes two open windows safe, and it needs no lock that a sleeping window could hold.
 */
export interface Shelf {
  read(): Promise<Stock>
  /** `undefined` takes a record away. Gives the new turn, or null when somebody else was faster. */
  write(changes: ReadonlyMap<string, unknown>, turn: number): Promise<number | null>
  /** Takes everything away. */
  clear(): Promise<void>
  /** Tells when another window has written or cleared, with the turn since then. Gives back how to stop listening. */
  watch(heard: (turn: number) => void): () => void
}

export interface Stock {
  /** Grows with every writing; 0 when there is nothing. */
  turn: number
  records: Map<string, unknown>
  /** 'window': the browser refuses to keep anything, so all of it is gone when the window closes. */
  kept: 'device' | 'window'
}

/** One database, one shelf for each subject. Keys lie apart from the House they belong to: no page ever loads them. */
export const SHELVES = ['journey', 'house', 'board', 'keys'] as const
export type ShelfName = (typeof SHELVES)[number]

const DATABASE = 'workhub'
const TURN = 'turn'

/** The clock keeps turns apart even across a deletion: after it, no old turn can come back by chance. */
const after = (turn: number): number => Math.max(turn + 1, Date.now())

/** A shelf that lasts as long as the window. Tests use it, and so do browsers that refuse to keep anything. */
export class WindowShelf implements Shelf {
  private heard: ((turn: number) => void) | null = null
  private readonly room: { turn: number; records: Map<string, unknown>; windows: Set<WindowShelf> }

  constructor(room: WindowShelf['room'] = { turn: 0, records: new Map(), windows: new Set() }) {
    this.room = room
    room.windows.add(this)
  }

  /** The same shelf seen from a second window. */
  beside(): WindowShelf {
    return new WindowShelf(this.room)
  }

  async read(): Promise<Stock> {
    return { turn: this.room.turn, records: structuredClone(this.room.records), kept: 'window' }
  }

  async write(changes: ReadonlyMap<string, unknown>, turn: number): Promise<number | null> {
    if (turn !== this.room.turn) return null
    for (const [key, value] of changes) {
      if (value === undefined) this.room.records.delete(key)
      else this.room.records.set(key, structuredClone(value))
    }
    return this.tell(after(turn))
  }

  async clear(): Promise<void> {
    this.room.records.clear()
    this.tell(0)
  }

  watch(heard: (turn: number) => void): () => void {
    this.heard = heard
    return () => {
      this.heard = null
    }
  }

  private tell(turn: number): number {
    this.room.turn = turn
    for (const window of this.room.windows) if (window !== this) window.heard?.(turn)
    return turn
  }
}

let opening: Promise<IDBPDatabase> | null = null

function database(): Promise<IDBPDatabase> {
  opening ??= openDB(DATABASE, 1, {
    upgrade(db) {
      for (const name of SHELVES) db.createObjectStore(name)
    },
    blocking(_, __, event) {
      // Somebody deletes the data of this website in the browser's settings, or a newer page rebuilds the database. Holding on would stop them.
      if (event.target instanceof IDBDatabase) event.target.close()
      opening = null
    },
    terminated() {
      opening = null
    },
  })
  opening.catch(() => {
    opening = null
  })
  return opening
}

/** A shelf of the browser's database. If the browser refuses one, everything still works, for as long as the window is open. */
export function deviceShelf(name: ShelfName): Shelf {
  let instead: WindowShelf | null = null
  let worked = false
  // Opened on first use, so that merely importing a store holds nothing open.
  let channel: BroadcastChannel | null = null
  const others = (): BroadcastChannel | null => (channel ??= typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(`${DATABASE}.${name}`))

  const read = async (): Promise<Stock> => {
    if (instead) return instead.read()
    try {
      const store = (await database()).transaction(name).store
      const [keys, values] = await Promise.all([store.getAllKeys(), store.getAll()])
      const records = new Map<string, unknown>(keys.map((key, i) => [String(key), values[i]]))
      const turn = Number(records.get(TURN) ?? 0)
      records.delete(TURN)
      worked = true
      return { turn, records, kept: 'device' }
    } catch (error) {
      // It worked a moment ago. Starting from nothing now would hide what is there.
      if (worked) throw error
      // A private window, a setting, a broken profile. What lies on the device, if anything, stays untouched.
      instead = new WindowShelf()
      return instead.read()
    }
  }

  return {
    read,
    async write(changes, turn) {
      if (instead) return instead.write(changes, turn)
      const tx = (await database()).transaction(name, 'readwrite', { durability: 'strict' })
      const latest = Number((await tx.store.get(TURN)) ?? 0)
      if (latest !== turn) {
        await tx.done
        return null
      }
      const next = after(turn)
      const writing = [...changes].map(([key, value]) => (value === undefined ? tx.store.delete(key) : tx.store.put(value, key)))
      await Promise.all([...writing, tx.store.put(next, TURN), tx.done])
      others()?.postMessage(next)
      return next
    },
    async clear() {
      // The first reading finds out whether this browser keeps anything at all.
      if (!worked) await read()
      if (instead) return instead.clear()
      // The empty database stays. Deleting it as well would have to wait for every window that sleeps in the background, and nothing could be kept until they all wake up.
      const tx = (await database()).transaction(name, 'readwrite', { durability: 'strict' })
      await Promise.all([tx.store.clear(), tx.done])
      others()?.postMessage(0)
    },
    watch(heard) {
      if (instead) return () => {}
      const listen = (event: MessageEvent<unknown>): void => heard(Number(event.data))
      others()?.addEventListener('message', listen)
      return () => channel?.removeEventListener('message', listen)
    },
  }
}
