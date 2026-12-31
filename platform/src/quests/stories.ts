import { hashString } from '@/core/rng'
import stories from '@/data/stories.json'
import type { FrontId } from '@/hiring/model'
import type { Text } from '@/i18n/text'
import { least } from './choose'
import { STORY_IDS, type Stop, type StoryId } from './model'

/**
 * What travels along with whoever plays a quest, and ties its places together.
 *
 * In the world a story is told with things and gestures. These words are for the quest page, the
 * letter, and people who ask for words. Every story ends the same way for everybody who gets to the
 * end: nothing in it depends on how a place went.
 */
export interface Story {
  id: StoryId
  name: Text
  /** What travels. */
  thread: Text
  /** Who comes along. */
  witness: Text
  opening: Text
  /** The evening at the camp and its small question. Only quests with a night tell it; what can be answered is kept in journey/keepsakes.ts. */
  night: Text
  ending: Text
  /** Fronts of Houses it goes well with, by id. A House may still choose any of the eight. */
  suits: readonly string[]
}

/** The eight stories. Any of them carries any places, in any order. */
export const STORIES = Object.fromEntries(STORY_IDS.map((id): [StoryId, Story] => [id, { id, ...stories[id] }])) as Record<StoryId, Story>

/**
 * The story a House is offered first. `taken` holds the stories of the quests that are open already.
 *
 * Somebody who applies for several jobs should not meet the same bell every time, so the story used
 * least comes first; one that does not suit the front counts as if it were used once more. What is
 * still equal is settled by the places of the quest, and the same job gets the same offer every time.
 */
export function storyFor(job: { front: FrontId; stops: readonly Stop[] }, taken: readonly StoryId[]): StoryId {
  const turn = hashString(job.stops.map((s) => s.station).join(' ')) % STORY_IDS.length
  const [story = STORY_IDS[0]] = least([...STORY_IDS.slice(turn), ...STORY_IDS.slice(0, turn)], (id) => [taken.filter((t) => t === id).length + (STORIES[id].suits.includes(job.front) ? 0 : 1)])
  return story
}
