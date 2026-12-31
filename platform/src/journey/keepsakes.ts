import type { Text } from '@/i18n/text'
import type { StoryId } from '@/quests/model'
import type { StationId } from '@/science/evidence'
import { STATIONS } from '@/stations'
import type { Echo } from '@/stations/contract'
import type { Keepsake, VisitRecord } from './model'

/**
 * What Plume, the scribe, remembers of a road: the first gate, the first cup, a decision of the night.
 *
 * Small choices with no right answer, each out of a short list written beforehand, told only once
 * the last counted place is behind. How well anything went is not among them. Every place brings its
 * own line along (`echo` in stations/contract.ts); the nights stand here.
 */

/** The small decision of a night: two ways, no consequence, and how Plume tells it afterwards. */
export interface Night {
  line: Text
  plain: Text
  /** What can be chosen, and what is chosen when somebody is asked. */
  ways: readonly { id: string; say: Text; told: Text }[]
}

export const NIGHTS: Record<StoryId, Night> = {
  'first-water': {
    line: { en: 'That night you sent the water {x}. The lettuces were told in time.', fr: 'Cette nuit-là, vous avez envoyé l’eau {x}. Les salades ont été prévenues à temps.' },
    plain: { en: 'That night the water waited in front of a garden. The lettuces were told in time.', fr: 'Cette nuit-là, l’eau a attendu devant un petit jardin. Les salades ont été prévenues à temps.' },
    ways: [
      { id: 'through', say: { en: 'Through the garden.', fr: 'À travers le jardin.' }, told: { en: 'through the garden', fr: 'à travers le jardin' } },
      { id: 'round', say: { en: 'Round the garden.', fr: 'Autour du jardin.' }, told: { en: 'round the garden', fr: 'autour du jardin' } },
    ],
  },
  bell: {
    line: { en: 'That night you chose where the bell will hang: {x}. Half of the town is pleased.', fr: 'Cette nuit-là, vous avez choisi où pendre la cloche : {x}. La moitié de la ville est contente.' },
    plain: { en: 'That night nobody could agree where the bell will hang. Half of the town is pleased.', fr: 'Cette nuit-là, personne n’était d’accord sur la place de la cloche. La moitié de la ville est contente.' },
    ways: [
      { id: 'gate', say: { en: 'At the gate.', fr: 'À la porte.' }, told: { en: 'at the gate', fr: 'à la porte' } },
      { id: 'spring', say: { en: 'At the spring.', fr: 'À la source.' }, told: { en: 'at the spring', fr: 'à la source' } },
    ],
  },
  'missing-hour': {
    line: { en: 'That night you put {x} beside the empty one. I noted it in ink, so it is official.', fr: 'Cette nuit-là, vous avez posé {x} à côté de la tasse vide. Je l’ai noté à l’encre, donc c’est officiel.' },
    plain: { en: 'That night the empty cup stood there on its own. I noted it in ink, so it is official.', fr: 'Cette nuit-là, la tasse vide est restée toute seule à sa place. Je l’ai noté à l’encre, donc c’est officiel.' },
    ways: [
      { id: 'question', say: { en: 'A pebble.', fr: 'Un caillou.' }, told: { en: 'a pebble', fr: 'un caillou' } },
      { id: 'cup', say: { en: 'A full cup.', fr: 'Une tasse pleine.' }, told: { en: 'a full cup', fr: 'une tasse pleine' } },
    ],
  },
  'long-table': {
    line: { en: 'That night you put the empty chair {x}. There is a plate in front of it.', fr: 'Cette nuit-là, vous avez mis la chaise vide {x}. Il y a une assiette devant.' },
    plain: { en: 'That night one chair stayed empty, and nobody took it away. There is a plate in front of it.', fr: 'Cette nuit-là, une chaise est restée vide, et personne ne l’a enlevée. Il y a une assiette devant.' },
    ways: [
      { id: 'end', say: { en: 'At the end, facing the road.', fr: 'Au bout, face à la route.' }, told: { en: 'at the end, facing the road', fr: 'au bout, face à la route' } },
      { id: 'middle', say: { en: 'In the middle, among the others.', fr: 'Au milieu, entre les autres.' }, told: { en: 'in the middle, among the others', fr: 'au milieu, entre les autres' } },
    ],
  },
  'before-wind': {
    line: { en: 'That night you left one lamp burning {x}. There was oil for one.', fr: 'Cette nuit-là, vous avez laissé une lampe allumée {x}. Il y avait de l’huile pour une.' },
    plain: { en: 'That night one lamp was left burning in the wind. There was oil for one.', fr: 'Cette nuit-là, une lampe est restée allumée dans le vent. Il y avait de l’huile pour une.' },
    ways: [
      { id: 'door', say: { en: 'At the door.', fr: 'À la porte.' }, told: { en: 'at the door', fr: 'à la porte' } },
      { id: 'roof', say: { en: 'On the roof.', fr: 'Sur le toit.' }, told: { en: 'on the roof', fr: 'sur le toit' } },
    ],
  },
  handover: {
    line: { en: 'That night you chose the old habit that stays: {x}. Nobody has told the old keeper.', fr: 'Cette nuit-là, vous avez choisi l’habitude qui reste : {x}. Personne ne l’a dit à l’ancien.' },
    plain: { en: 'That night one old habit was kept, out of a very long list. Nobody has told the old keeper.', fr: 'Cette nuit-là, une vieille habitude a été gardée, sur une longue liste. Personne ne l’a dit à l’ancien.' },
    ways: [
      { id: 'greeting', say: { en: 'Greeting every gate.', fr: 'Saluer chaque vanne.' }, told: { en: 'greeting every gate', fr: 'saluer chaque vanne' } },
      { id: 'detour', say: { en: 'The long way round.', fr: 'Le grand détour.' }, told: { en: 'the long way round', fr: 'le grand détour' } },
    ],
  },
  barge: {
    line: { en: 'That night you left {x} behind in the sand. It took sixty years, and then a minute.', fr: 'Cette nuit-là, vous avez laissé {x} dans le sable. Cela a pris soixante ans, et puis une minute.' },
    plain: { en: 'That night something heavy stayed behind in the sand. It took sixty years, and then a minute.', fr: 'Cette nuit-là, une chose lourde est restée dans le sable. Cela a pris soixante ans, et puis une minute.' },
    ways: [
      { id: 'anchor', say: { en: 'The anchor stays here.', fr: 'L’ancre reste ici.' }, told: { en: 'the anchor', fr: 'l’ancre' } },
      { id: 'piano', say: { en: 'The piano stays here.', fr: 'Le piano reste ici.' }, told: { en: 'the piano', fr: 'le piano' } },
    ],
  },
  'blank-map': {
    line: { en: 'That night you chose {x} for the corner of the white patch. Since then it is not quite white.', fr: 'Cette nuit-là, vous avez choisi {x} pour un coin de la tache blanche. Depuis, elle n’est plus tout à fait blanche.' },
    plain: { en: 'That night something was drawn in the corner of the white patch. Since then it is not quite white.', fr: 'Cette nuit-là, on a dessiné quelque chose dans un coin de la tache blanche. Depuis, elle n’est plus tout à fait blanche.' },
    ways: [
      { id: 'fish', say: { en: 'A fish.', fr: 'Un poisson.' }, told: { en: 'a fish', fr: 'un poisson' } },
      { id: 'chair', say: { en: 'A chair.', fr: 'Une chaise.' }, told: { en: 'a chair', fr: 'une chaise' } },
    ],
  },
}

/** What a place lets Plume remember, or null when this platform does not have the place. */
export function echoOf(id: StationId): Echo<unknown> | null {
  return Object.hasOwn(STATIONS, id) ? STATIONS[id].echo : null
}

/** What Plume keeps of a visit, or null. Only what was chosen, never what came of it. */
export function keepsakeOf({ station, actions }: Pick<VisitRecord, 'station' | 'actions'>): Keepsake | null {
  const echo = echoOf(station)
  const value = echo?.of(actions.map(([, a]) => a)) ?? null
  return value !== null && echo?.values[value] ? { station, value } : null
}
