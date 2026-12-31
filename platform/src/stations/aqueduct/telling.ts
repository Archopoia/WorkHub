import { plural, trBoth, type Text } from '@/i18n/text'
import type { Fact } from '@/science/evidence'
import { toneOf } from '../common'
import type { Family, Slip, Stone } from './stones'
import { named, WALL } from './story'

/**
 * How a loaf came to lie under a stone: before walking on, after coming back, as the last one of a line that had
 * been walked to its end, or taken up from under another stone. Or that it was taken out again.
 */
export type Way = 'last' | 'moved' | 'back' | 'straight' | 'taken'

/** A stone that would not go down, and what somebody did about it. */
export interface Mistake {
  stone: Stone
  clay: boolean
  /** Null when no loaf ever lay there. */
  way: Way | null
  passed: boolean
}

/** Each count is read on its own as well, by people who have never been here. */
const FOUND: Record<Family, Text> = {
  0: { en: 'In a long wall on animal feet, found {hits} of {of} {places} where {what}.', fr: 'Dans un long mur posé sur des pieds d’animaux, a trouvé {hits} {places} sur {of} où {what}.' },
  1: { en: 'In a long wall with animal-shaped doors, found {hits} of {of} {places} where {what}.', fr: 'Dans un long mur aux portes en forme d’animaux, a trouvé {hits} {places} sur {of} où {what}.' },
}

/** Mistakes that show at a first look, and those that take a second one: two counts, and no stone in both. */
const PLAIN: Record<Family, Text> = {
  0: { en: 'a shoe was missing or was plainly that of another animal', fr: 'un soulier manquait ou était visiblement celui d’un autre animal' },
  1: { en: 'a sleeper was missing or was plainly another animal', fr: 'un dormeur manquait ou était visiblement un autre animal' },
}
const NEAR: Record<Family, Text> = {
  0: { en: 'the shoe was that of an animal with almost the same foot', fr: 'le soulier était celui d’un animal au pied presque pareil' },
  1: { en: 'a look-alike slept instead of the right animal', fr: 'un sosie dormait à la place du bon animal' },
}

/** The counted sentences of a visit, each with one small scene that really took place. */
export function tell(family: Family, list: readonly Mistake[], closed: boolean): Fact[] {
  const plain = list.filter((m) => !m.stone.near)
  const near = list.filter((m) => m.stone.near)
  const counts = ([[plain, PLAIN[family]], [near, NEAR[family]]] as const).filter(([all]) => all.length > 0).map(([all, what]) => {
    const count = { hits: all.filter((m) => m.clay).length, of: all.length }
    return { all, what, count, tone: toneOf(count.hits / count.of) }
  })
  return counts.map(({ all, what, count, tone }, i): Fact => {
    const places = { en: plural(count.of, 'place', 'places'), fr: plural(count.hits, 'endroit', 'endroits', 'fr') }
    const moment = scene(family, all, tellsOfFind(tone, counts[1 - i]?.tone, i === 0), closed)
    return { id: 'aqueduct.joints', facet: 'precision', text: trBoth(FOUND[family], { ...count, places, what }), tone, count, ...(moment ? { moment } : {}) }
  })
}

/** A strong count tells of something found, an open one of something passed. One in between takes what the other leaves, so that a visit tells of both. */
function tellsOfFind(tone: Fact['tone'], other: Fact['tone'] | undefined, first: boolean): boolean {
  if (tone !== 'plain') return tone === 'strong'
  return other === undefined || other === 'plain' ? first : other === 'open'
}

/** What a pair of hands did there. Every scene begins with the wall, because each is read on its own and by people who have never seen it. */
const DID: Record<Way | 'passed', Text> = {
  last: {
    en: '{stands} You have come to its end, and there is still clay on the tray. You go back and compare once more. {what} That is where you lay it.',
    fr: '{stands} Vous voilà au bout, et il reste de l’argile sur le plateau. Vous revenez en arrière et vous comparez encore. {what} C’est là que vous la posez.',
  },
  moved: { en: '{stands} {what} You take a loaf of clay out from somewhere else and lay it here.', fr: '{stands} {what} Vous reprenez un pain d’argile posé ailleurs et vous le mettez ici.' },
  back: { en: '{stands} {what} You have already walked past. You turn round and lay a loaf of clay there.', fr: '{stands} {what} Vous étiez déjà plus loin. Vous faites demi-tour et vous y posez un pain d’argile.' },
  straight: { en: '{stands} {what} You lay a loaf of clay there before you walk on.', fr: '{stands} {what} Vous y posez un pain d’argile avant de continuer.' },
  taken: { en: '{stands} {what} You have laid a loaf of clay there. Now you take it out again.', fr: '{stands} {what} Vous y aviez posé un pain d’argile. Maintenant, vous le retirez.' },
  passed: { en: '{stands} {what} You walk on.', fr: '{stands} {what} Vous continuez votre chemin.' },
}

/** What tells more comes first: coming back before walking on, and animals before a bare brick. */
const WAYS: readonly (Way | null)[] = ['last', 'moved', 'back', 'taken', 'straight', null]
const SLIPS: readonly (Slip | null)[] = ['other', 'swap', 'twice', 'gone']
const rank = ({ way, stone }: Mistake): number => WAYS.indexOf(way) * SLIPS.length + SLIPS.indexOf(stone.slip)

function scene(family: Family, all: readonly Mistake[], found: boolean, closed: boolean): Text | null {
  const mistake = all.filter((m) => m.clay === found && m.passed).sort((a, b) => rank(a) - rank(b))[0]
  const what = mistake && named(mistake.stone, family)
  if (!what) return null
  const { stands, leaks } = WALL[family]
  const did = trBoth(DID[mistake.way ?? 'passed'], { stands, what })
  return found || !closed ? did : { en: `${did.en} ${leaks.en}`, fr: `${did.fr} ${leaks.fr}` }
}
