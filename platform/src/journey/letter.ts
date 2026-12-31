import { same, trBoth, type Text } from '@/i18n/text'
import { catalogue, type PlaceCard } from '@/quests/catalogue'
import type { StoryId } from '@/quests/model'
import { STORIES } from '@/quests/stories'
import type { StationId } from '@/science/evidence'
import { echoOf, NIGHTS } from './keepsakes'
import type { Candidacy } from './model'
import { Refusal } from './refusal'

/**
 * The drawn letter: one comic page about the road somebody has travelled.
 *
 * A souvenir for the person who went, never part of an application. It is composed from the quest,
 * the story and the small choices that have no right answer. It is not given the visits, so it
 * cannot know how anything went, and everybody who takes the same quest gets as many panels.
 */
export interface Panel {
  scene: 'departure' | 'way' | 'place' | 'night' | 'water' | 'arrival'
  /** Which place is in the picture; null on the way between them. */
  station: StationId | null
  /** Where this is. */
  where: Text
  /** What is to be seen, for whoever draws it and for whoever cannot see it. */
  seen: Text
  caption: Text
}

export interface Letter {
  story: StoryId
  title: Text
  /** Five or six. */
  panels: Panel[]
}

const T = {
  ahead: { en: 'Plume draws this page at the end of the road, and some places are still ahead.', fr: 'Plume dessine cette page au bout de la route, et il reste des lieux à voir.' },
  title: { en: '{story}, on the road to {house}', fr: '{story}, en route vers {house}' },
  start: { en: 'At the start', fr: 'Au départ' },
  company: { en: 'On the road with {witness}', fr: 'En route avec {witness}' },
  way: { en: 'On the way', fr: 'En chemin' },
  waySeen: { en: 'A dry river bed between two hills, and two rows of footprints.', fr: 'Un lit de rivière à sec entre deux collines, et deux rangées de traces de pas.' },
  wayLine: { en: 'Before a place there is mostly sand. I have drawn some of it, so that the distances are right.', fr: 'Avant un lieu, il y a surtout du sable. J’en ai dessiné un peu, pour que les distances soient justes.' },
  gone: { en: 'A place that has moved on', fr: 'Un lieu parti ailleurs' },
  goneSeen: { en: 'Sand, a few stones in a row, and a gate that stands open.', fr: 'Du sable, quelques pierres alignées, et une vanne restée ouverte.' },
  goneLine: { en: 'You were here. The place has moved on since then, as places do. The gate is still open.', fr: 'Vous étiez là. Depuis, le lieu est parti ailleurs, cela arrive. La vanne est restée ouverte.' },
  camp: { en: 'At the camp', fr: 'Au camp' },
  campSeen: { en: 'A small fire under a very large sky, two blankets, and the road going on without anybody.', fr: 'Un petit feu sous un très grand ciel, deux couvertures, et la route qui continue sans personne.' },
  down: { en: 'On the way down', fr: 'En redescendant' },
  downSeen: { en: 'Water in the river bed, over the footprints of this morning.', fr: 'De l’eau dans le lit de la rivière, par-dessus les traces de pas du matin.' },
  downLine: { en: 'On the way down the water overtook us twice. We let it. It was in more of a hurry than we were.', fr: 'En redescendant, l’eau nous a dépassés deux fois. On l’a laissée faire. Elle était plus pressée que nous.' },
  houseSeen: { en: 'The front of {house}, and the basin before the door, full to the edge.', fr: 'La façade de {house}, et devant la porte le bassin, plein jusqu’au bord.' },
} satisfies Record<string, Text>

/** What Plume writes under the last picture, by story. The same for everybody who gets there. */
const ENDS: Record<StoryId, Text> = {
  'first-water': { en: 'Bucket has put the bucket down. It is full. For a moment nobody knew what to do with their hands.', fr: 'Seau a posé son seau. Il est plein. Pendant un moment, personne ne savait plus que faire de ses mains.' },
  bell: { en: 'The bell rings now. Felt asks everybody what it sounds like. I wrote down: round, with a little dust.', fr: 'La cloche sonne, maintenant. Feutre demande à tout le monde comment. J’ai noté : ronde, avec un peu de poussière.' },
  'missing-hour': { en: 'The day has twenty-four hours again. Abacus has counted them twice, and then once more for pleasure.', fr: 'La journée a de nouveau vingt-quatre heures. Boulier les a comptées deux fois, puis encore une fois, pour le plaisir.' },
  'long-table': { en: 'The table goes from the door to the road. I counted guests and plates. There is one plate too many.', fr: 'La table va de la porte jusqu’à la route. J’ai compté les invités et les assiettes. Il y a une assiette de trop.' },
  'before-wind': { en: 'The wind has gone on to somebody else. Shutter has opened every window and is looking for one more.', fr: 'Le vent est parti chez quelqu’un d’autre. Volet a ouvert toutes les fenêtres et en cherche encore une.' },
  handover: { en: 'Latch sits and watches the water arrive. Candle is on the round. About the way they still disagree.', fr: 'Loquet est sur sa chaise et regarde l’eau arriver. Bougie fait la tournée. Pour le chemin, ils ne sont toujours pas d’accord.' },
  barge: { en: 'The barge floats. The crew is still holding the rope, out of politeness. Somebody is asking about the piano.', fr: 'La barque flotte. L’équipe tient encore la corde, par politesse. Quelqu’un demande des nouvelles du piano.' },
  'blank-map': { en: 'The white patch has stairs now, and rings for ropes. Pocket folded the map, and it closed at once.', fr: 'La tache blanche a maintenant des marches, et des anneaux pour les cordes. Poche a plié la carte, elle s’est fermée aussitôt.' },
}

/**
 * Draws up the page once the road is behind somebody. Short roads get a picture of the sand and of
 * the water, long ones give up the start, then the night, so that there are always five or six.
 */
export function drawLetter({ house, job, road, visits, keepsakes, choice }: Candidacy, places: readonly PlaceCard[] = catalogue()): Letter {
  if (visits.includes(null)) throw new Refusal(T.ahead)
  const story = STORIES[road.story]
  const stops = job.quest.stops.map(({ station }): Panel => {
    const echo = echoOf(station)
    const kept = keepsakes.find((k) => k.station === station)
    const thing = kept && echo?.values[kept.value]
    return { scene: 'place', station, where: places.find((p) => p.station === station)?.name ?? T.gone, seen: echo?.seen ?? T.goneSeen, caption: !echo ? T.goneLine : thing ? trBoth(echo.line, { x: thing }) : echo.plain }
  })
  const n = stops.length
  const night = NIGHTS[road.story]
  const told = night.ways.find((w) => w.id === choice)?.told
  const only = (when: boolean, scene: Panel['scene'], where: Text, seen: Text, caption: Text): Panel[] => (when ? [{ scene, station: null, where, seen, caption }] : [])
  return {
    story: road.story,
    title: trBoth(T.title, { story: story.name, house: house.name }),
    panels: [
      ...only(n <= 3, 'departure', T.start, story.thread, trBoth(T.company, { witness: story.witness })),
      ...only(n <= 2, 'way', T.way, T.waySeen, T.wayLine),
      ...stops.slice(0, road.nightAfter),
      ...only(n <= 4 && road.nightAfter > 0, 'night', T.camp, T.campSeen, told ? trBoth(night.line, { x: told }) : night.plain),
      ...stops.slice(road.nightAfter),
      ...only(n === 1, 'water', T.down, T.downSeen, T.downLine),
      ...only(n <= 5, 'arrival', same(house.name), trBoth(T.houseSeen, { house: house.name }), ENDS[road.story]),
    ],
  }
}
