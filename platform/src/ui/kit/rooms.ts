import type { Text } from '@/i18n/text'
import { href, type Address, type Way } from './address'
import type { Landmark } from './landscape/buildings'
import type { Hour } from './landscape/hours'

/**
 * The three rooms of the platform. Each has a door in the header, an hour of the day and something to
 * walk to, so that one sees at once where one is: noon and open desert for people who look for work,
 * dawn and a House for those who hire, night and an observatory for science.
 */
export const ROOM_IDS = ['work', 'hire', 'science'] as const
export type RoomId = (typeof ROOM_IDS)[number]

export interface Room {
  /** On its door in the header. */
  name: Text
  /** Where the door leads. */
  door: Way
  hour: Hour
  landmark?: Landmark
}

export const ROOMS: Readonly<Record<RoomId, Room>> = {
  work: { name: { en: 'Work', fr: 'Travailler' }, door: href('/jobs'), hour: 'noon' },
  hire: { name: { en: 'Hire', fr: 'Recruter' }, door: href('/house'), hour: 'dawn', landmark: 'house' },
  science: { name: { en: 'Science', fr: 'Science' }, door: href('/observatory'), hour: 'night', landmark: 'observatory' },
}

/** The room an address lies in; null for the front door and for addresses where nothing stands. */
export function roomOf(address: Address | null): RoomId | null {
  if (address === null || address === '/') return null
  if (address.startsWith('/house')) return 'hire'
  return address.startsWith('/observatory') ? 'science' : 'work'
}
