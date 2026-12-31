import { createStore, type StoreApi } from 'zustand/vanilla'
import type { Result } from '@/hiring/desk-state'
import type { Desk } from '@/hiring/model'
import type { Text } from '@/i18n/text'
import { Refusal } from '@/journey/refusal'
import { makeKeys } from '@/net/seal'
import { deviceShelf, type Shelf } from './db'
import { houseShape, type Household } from './houseShape'
import { keep, type Keeper } from './keep'
import { keepingStore } from './keeping'
import { keyRing, type KeyRing } from './keys'
import { letGo } from './letGo'
import { askToStay } from './stay'

/** A House in this browser, with the people who decide and one desk for each job. */
export interface HouseState extends Household {
  ready: boolean
}

/** Everything the pages of a desk need, whether the desk is a real one or the example. */
export interface DeskStore extends StoreApi<HouseState>, Pick<Keeper<Household>, 'load' | 'change'> {
  /**
   * Does one step of hiring/desk.ts at the desk of a job. If the step refuses, nothing changes and
   * its reason comes back. If somebody worked at the same desk in another window, the step is done
   * again on the newest state, so that nobody's rating is lost.
   */
  step(job: string, act: (desk: Desk) => Result<Desk>): Promise<Result<Desk>>
}

export interface HouseStore extends DeskStore, Keeper<Household> {}

const T = {
  gone: { en: 'This job is not on this device any more.', fr: 'Ce poste n’est plus sur cet appareil.' },
} satisfies Record<string, Text>

/** Runs a step at one desk against anything that keeps desks, and gives back what came of it in the end. */
export async function stepAt(change: Keeper<Household>['change'], job: string, act: (desk: Desk) => Result<Desk>): Promise<Result<Desk>> {
  let done: Result<Desk> = { ok: false, why: T.gone }
  try {
    await change((household) => {
      const desk = household.desks.find((d) => d.job.id === job)
      const result: Result<Desk> = desk ? act(desk) : { ok: false, why: T.gone }
      done = result
      // Thrown, so that whoever keeps the desks changes nothing.
      if (!result.ok) throw new Refusal(result.why)
      return { ...household, desks: household.desks.map((d) => (d === desk ? result.value : d)) }
    })
  } catch (error) {
    if (!(error instanceof Refusal)) throw error
  }
  return done
}

/** A House on a shelf. The page uses `houseStore`; tests bring shelves of their own. */
export function makeHouseStore(shelf: Shelf, keys: KeyRing): HouseStore {
  const store = createStore<HouseState>(() => ({ house: null, members: [], desks: [], ready: false }))
  const keeper = keep('house', shelf, houseShape, (household) => store.setState({ ...household, ready: true }))

  let making: Promise<void> | null = null
  /** A House gets its key by itself, as soon as it exists: without one, nobody could apply. */
  const giveKey = async (): Promise<void> => {
    try {
      const { publicKey, privateKey } = await makeKeys()
      // The private half first: a House must never be known by a key that nobody holds.
      await keys.put(new Map([[publicKey, privateKey]]))
      await keeper.change((h) => (h.house && !h.house.key ? { ...h, house: { ...h.house, key: publicKey } } : h))
    } catch (error) {
      if (!(error instanceof Refusal)) throw error
      keepingStore.setState({ trouble: error.text })
    } finally {
      making = null
    }
  }

  const change = async (step: (household: Household) => Household): Promise<void> => {
    const now = new Date().toISOString()
    let first = false
    await keeper.change((before) => {
      const household = letGo(step(before), now)
      first = before.desks.length === 0 && household.desks.length > 0
      return household
    })
    if (first) void askToStay()
    const { house } = store.getState()
    if (house && !house.key) await (making ??= giveKey())
  }

  let opening: Promise<void> | null = null
  return Object.assign(store, keeper, {
    // Changes nothing, except for what was promised to be gone by today.
    load: (): Promise<void> => (opening ??= change((household) => household)),
    change,
    step: (job: string, act: (desk: Desk) => Result<Desk>) => stepAt(change, job, act),
  })
}

/** The ring that opens what is sent to this House. */
export const houseKeys: KeyRing = keyRing(deviceShelf('keys'))

export const houseStore: HouseStore = makeHouseStore(deviceShelf('house'), houseKeys)
