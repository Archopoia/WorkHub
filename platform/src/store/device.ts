import type { Mailbox } from '@/net/mailbox'
import { boardStore, type BoardStore } from './board'
import { houseKeys, houseStore, type HouseStore } from './house'
import { journeyStore, type JourneyStore } from './journey'
import type { KeyRing } from './keys'
import { mailbox } from './mailbox'

/** Everything one browser keeps, and the mailbox behind its page. What concerns all of it at once is handed this; a test makes two of them and lets them write to each other. */
export interface Device {
  journeys: JourneyStore
  houses: HouseStore
  keys: KeyRing
  board: BoardStore
  box: Mailbox
}

export const thisDevice: Device = { journeys: journeyStore, houses: houseStore, keys: houseKeys, board: boardStore, box: mailbox }
