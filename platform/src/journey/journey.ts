import { newId } from '@/core/schema'
import type { Journey } from './model'
import { FIRST_OUTFIT } from './wardrobe'

/** Somebody who has just arrived: the same clothes as everybody, empty pockets, nothing kept, nothing agreed to. */
export function newJourney(now: string): Journey {
  return {
    person: newId('person'),
    madeOn: now,
    outfit: { ...FIRST_OUTFIT },
    belongings: { purse: {}, shapes: [], dyes: [], things: [], finds: [] },
    visits: [],
    candidacies: [],
    research: { agreed: false, on: null, background: {} },
    notes: [],
  }
}
