import data from '@/data/frames.json'
import type { Text } from '@/i18n/text'
import type { StoryId } from '@/quests/model'
import type { StationId } from '@/science/evidence'

/**
 * What is said on a road, around its places and never inside them. Everybody who takes the same
 * road hears the same lines, however their places went.
 */
export interface Frame {
  /** At the hub, before setting out. {House} is the name of the company, {role} the job. */
  call: readonly Text[]
  /** In passing, on the way. */
  road: readonly Text[]
  /** The evening at the camp, its two ways, and the one answer to both. */
  turn: { lines: readonly Text[]; choice: readonly { id: string; say: Text }[]; answer: Text }
  /** When the last water arrives at the House. */
  release: Text
  supper: Text
  /** Why this story leads through a certain place. */
  reasons: Partial<Record<StationId, Text>>
}

export const FRAMES: Record<StoryId, Frame> = data
