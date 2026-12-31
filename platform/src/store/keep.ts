import type { z } from 'zod'
import type { Text } from '@/i18n/text'
import { Refusal } from '@/journey/refusal'
import type { Shelf, ShelfName } from './db'
import { keepingStore, UNDELETED } from './keeping'

/**
 * Keeps something a person owns on a shelf, by itself and in order.
 *
 * A change shows at once and is written right after. If another window has written in between, the
 * newest state is read, the changes that are not written yet are made again on top of it, and that
 * is written. So both windows end up with the same, and nothing is lost: where both changed the
 * very same thing, the later one stays.
 *
 * What is kept is taken apart into small records. One that is damaged is put aside with a sentence
 * about what it was, and everything else opens as usual.
 */
export interface Shape<T> {
  /** What there is before anything was kept. */
  nothing: T
  split(value: T): Map<string, unknown>
  join(read: Reader): T
  /** What a record was that cannot be read, as far as it still tells. */
  tell(key: string, raw: unknown): Text
}

/** Gives checked records to a shape and remembers which could not be read. */
export interface Reader {
  one<R>(key: string, schema: z.ZodType<R>): R | null
  /** Every readable record of a list, in order. */
  all<R>(list: string, schema: z.ZodType<R>): R[]
  /** The lists that lie inside another, such as the desks of a House. */
  under(list: string): string[]
  /** Puts aside whatever lies here, because what it belonged to is gone. */
  lose(list: string): void
}

export interface Keeper<T> {
  /** Reads the shelf. Calling it again changes nothing, so every page may do it. */
  load(): Promise<void>
  /**
   * Makes a change. It shows at once; the promise is fulfilled when it is kept. A step gets the
   * newest state and gives back a new one, and it may run a second time on a newer state, so it
   * must not do anything else. If it throws, nothing has happened and the promise is broken with
   * what it threw.
   */
  change(step: (value: T) => T): Promise<void>
  /** Lets go of the damaged records, once the person has them as a file or does not want them. */
  dropAside(): Promise<void>
  /** Deletes everything on the shelf, in every window, together with changes that were still waiting. Throws a Refusal when the browser does not allow it. */
  forget(): Promise<void>
}

const T = {
  unkept: {
    en: 'The last changes could not be kept on this device. It may be full. They are still in this window: save everything as a file before you close it.',
    fr: 'Les derniers changements n’ont pas pu être gardés sur cet appareil. Il est peut-être plein. Ils sont encore dans cette fenêtre : enregistrez tout dans un fichier avant de la fermer.',
  },
  overtaken: {
    en: 'Something was changed in another window at the same time, and your last step no longer made sense there. Please look again.',
    fr: 'Quelque chose a été changé dans une autre fenêtre au même moment, et votre dernier geste n’avait plus de sens. Veuillez regarder à nouveau.',
  },
}

const ASIDE = 'aside/'

/** Names a record of a list so that names sort like numbers. */
export function nth(list: string, index: number): string {
  return `${list}/${String(index).padStart(6, '0')}`
}

export function keep<T>(name: ShelfName, shelf: Shelf, shape: Shape<T>, show: (value: T) => void): Keeper<T> {
  let value = shape.nothing
  /** What lies on the shelf, as far as this window knows, and since which turn. */
  let kept: ReadonlyMap<string, unknown> = new Map()
  let turn = 0
  /** Damaged records under their new names. They are written together with everything else, so none is ever missing from both places. */
  let aside: ReadonlyMap<string, unknown> = new Map()
  const dropped = new Set<string>()
  /** Changes that are not on the shelf yet, oldest first. */
  let waiting: Array<(value: T) => T> = []
  let stale = true
  /** Everything is to be deleted before anything else happens. */
  let clearing = false
  let ready = false
  let loading: Promise<void> | null = null
  let writing: Promise<void> | null = null
  /** What this shelf has last told the person. */
  let told: Text | null = null

  /** Reads the newest state and makes the waiting changes again on top of it. Gives back why one of them no longer could. */
  const lookAgain = async (): Promise<Text | null> => {
    stale = false
    const stock = await shelf.read()
    const { found, known, spoilt } = joinRecords(stock.records, shape)
    const before = [...stock.records].filter(([key]) => key.startsWith(ASIDE))
    turn = stock.turn
    kept = new Map([...known, ...spoilt, ...before])
    aside = new Map([...before, ...[...spoilt].map(([key, raw]) => [`${ASIDE}${turn}/${key}`, raw] as const)].filter(([key]) => !dropped.has(key)))
    value = found
    let why: Text | null = null
    waiting = waiting.filter((step) => {
      try {
        value = step(value)
        return true
      } catch (error) {
        why = error instanceof Refusal ? error.text : T.overtaken
        return false
      }
    })
    const records = [...aside].map(([key, raw]) => ({ shelf: name, key, says: shape.tell(key.split('/').slice(2).join('/'), raw), raw }))
    keepingStore.setState((s) => ({ kept: stock.kept, aside: [...s.aside.filter((a) => a.shelf !== name), ...records] }))
    show(value)
    return why
  }

  const write = async (): Promise<void> => {
    // Changes of the same moment are written together.
    await Promise.resolve()
    let trouble: Text | null = null
    try {
      do {
        if (clearing) {
          await shelf.clear()
          clearing = false
          stale = true
        }
        if (stale) trouble = (await lookAgain()) ?? trouble
        const line = waiting
        const steps = line.length
        const records = new Map([...shape.split(value), ...aside])
        const changes = difference(kept, records)
        const next = changes.size === 0 ? turn : await shelf.write(changes, turn)
        if (next === null) {
          stale = true
        } else {
          turn = next
          kept = records
          // If everything was deleted meanwhile, a new line has begun, and none of it is written yet.
          line.splice(0, steps)
        }
      } while (clearing || stale || waiting.length > 0)
    } catch {
      // The changes stay in line, and the next one tries again, from what is on the shelf by then.
      stale = true
      if (!clearing) trouble = T.unkept
    }
    if (trouble || told) keepingStore.setState({ trouble })
    told = trouble
    writing = null
  }

  const save = (): Promise<void> => (writing ??= write())

  const load = (): Promise<void> => {
    loading ??= (() => {
      shelf.watch((latest) => {
        if (latest === turn) return
        stale = true
        void save()
      })
      return save().then(() => {
        ready = true
      })
    })()
    return loading
  }

  const change = async (step: (value: T) => T): Promise<void> => {
    if (!ready) {
      await load()
      return change(step)
    }
    value = step(value)
    waiting.push(step)
    show(value)
    return save()
  }

  const showNoAside = (): void => keepingStore.setState((s) => ({ aside: s.aside.filter((a) => a.shelf !== name) }))

  return {
    load,
    change,
    dropAside() {
      for (const key of aside.keys()) dropped.add(key)
      aside = new Map()
      showNoAside()
      return save()
    },
    async forget() {
      waiting = []
      clearing = true
      await save()
      // What was being written just then may have gone wrong before it came to that.
      if (clearing) await save()
      if (!clearing) return
      clearing = false
      throw new Refusal(UNDELETED)
    },
  }
}

/** Reads records through their schemas. `known` holds what was read, `spoilt` what could not be; a record nobody asks for is left where it is. */
export function joinRecords<T>(records: ReadonlyMap<string, unknown>, shape: Shape<T>): { found: T; known: Map<string, unknown>; spoilt: Map<string, unknown> } {
  const known = new Map<string, unknown>()
  const spoilt = new Map<string, unknown>()
  const names = [...records.keys()].sort()
  const inside = (list: string): string[] => names.filter((key) => key.startsWith(`${list}/`))
  const one = <R>(key: string, schema: z.ZodType<R>): R | null => {
    if (!records.has(key)) return null
    const read = schema.safeParse(records.get(key))
    if (!read.success) {
      spoilt.set(key, records.get(key))
      return null
    }
    known.set(key, read.data)
    return read.data
  }
  const found = shape.join({
    one,
    all: (list, schema) => inside(list).flatMap((key) => one(key, schema) ?? []),
    under: (list) => [...new Set(inside(list).map((key) => key.split('/').slice(0, list.split('/').length + 1).join('/')))],
    lose: (list) => {
      for (const key of inside(list)) {
        known.delete(key)
        spoilt.set(key, records.get(key))
      }
    },
  })
  return { found, known, spoilt }
}

/** What has to be written so that `before` becomes `now`. Unchanged records are recognised without looking into them. */
function difference(before: ReadonlyMap<string, unknown>, now: ReadonlyMap<string, unknown>): Map<string, unknown> {
  const changes = new Map<string, unknown>()
  for (const [key, value] of now) if (!alike(before.get(key), value)) changes.set(key, value)
  for (const key of before.keys()) if (!now.has(key)) changes.set(key, undefined)
  return changes
}

/** The same thing, or two wrappings of the same things: nothing is ever changed in place. */
function alike(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null || Array.isArray(a) !== Array.isArray(b)) return false
  const [left, right] = [Object.entries(a), new Map(Object.entries(b))]
  return left.length === right.size && left.every(([key, v]) => right.has(key) && right.get(key) === v)
}
