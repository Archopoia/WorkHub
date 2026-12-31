import { createStore, type StoreApi } from 'zustand/vanilla'
import { newJourney } from '@/journey/journey'
import type { Journey } from '@/journey/model'
import { deviceShelf, type Shelf } from './db'
import { journeyShape } from './journeyShape'
import { keep, type Keeper } from './keep'
import { askToStay } from './stay'

/** Everything the person who plays owns. `journey` is null until something was done. */
export interface JourneyState {
  journey: Journey | null
  ready: boolean
}

export interface JourneyStore extends StoreApi<JourneyState>, Omit<Keeper<Journey | null>, 'change'> {
  /**
   * The only way to change a journey: it shows at once and is written right after, in order. The
   * first change begins a journey. A step may run a second time, on what another window has written
   * in between, so it must do nothing but give back a new journey. A Refusal it throws comes
   * straight back, and nothing has changed.
   */
  change(step: (journey: Journey) => Journey): Promise<void>
}

/** A visit counts as finished from here on; the last step out of a place is not always recorded. */
const WHOLE = 0.99

const finished = (journey: Journey | null): boolean => journey?.visits.some((v) => v.dose >= WHOLE) ?? false

/** A journey on a shelf. The page uses `journeyStore`; tests bring a shelf of their own. */
export function makeJourneyStore(shelf: Shelf): JourneyStore {
  const store = createStore<JourneyState>(() => ({ journey: null, ready: false }))
  const { change, ...keeper } = keep('journey', shelf, journeyShape, (journey) => store.setState({ journey, ready: true }))
  return Object.assign(store, keeper, {
    change(step: (journey: Journey) => Journey): Promise<void> {
      let first = false
      return change((before) => {
        const journey = step(before ?? newJourney(new Date().toISOString()))
        first = !finished(before) && finished(journey)
        return journey
      }).then(() => {
        if (first) void askToStay()
      })
    },
  })
}

export const journeyStore: JourneyStore = makeJourneyStore(deviceShelf('journey'))
