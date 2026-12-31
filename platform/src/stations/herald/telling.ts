import { plural, trBoth, type Text } from '@/i18n/text'
import type { Count, Fact } from '@/science/evidence'
import { count, toneOf } from '../common'
import { ASKED, BENCH, BLANKET, HOUSE, NOT_TOLD, ON_A_PATH, ON_THAT_PATH, PASSES, SCENES, SHOWN_AFTER, TOLD, TRUSTED, type Turn } from './moments'
import type { Doubt, Kind, Lost } from './road'
import { LOSSES, sentences, WORDS } from './story'

/** What became of one place on the road. */
export interface SeenPlace {
  kind: Kind
  doubt: Doubt | null
  lost: Lost | null
  needed: boolean
  /** It looked otherwise as long as the family sat. */
  disguised: boolean
  /** Whether something lies there, and at the bad one of the three or at another. */
  lies: 'there' | 'beside' | null
  /** It lay there before the family had got up. */
  early: boolean
  /** It lay there before the bad one had been shown. */
  blind: boolean
  /** The story had been heard when somebody was first taken there or, if nobody was, when the thing was laid down. */
  told: boolean
  /** The first person who was taken there. */
  asked: 'source' | 'other' | null
  /** The bad one was shown in the end, by whomever it took. */
  shown: boolean
  /** Whose word it lies by. */
  believed: 'teller' | 'rival' | null
}

/** A ledge that speaks. */
export interface Seen {
  lack: boolean
  places: SeenPlace[]
}

type Told = SeenPlace & { lack: boolean }

/** Small scenes behind one counted sentence, those that went one way and those that went the other, the most telling first. */
interface Story {
  fact: Fact & { count: Count }
  worked: Scene[]
  open: Scene[]
}

interface Scene {
  kind: Kind
  text: Text
}

/** The counted sentences of a visit, each with one small scene that really took place. */
export function tell(seen: readonly Seen[]): Fact[] {
  const all = seen.flatMap(({ lack, places }) => places.map((p) => ({ ...p, lack })))
  const left = all.filter((p) => p.lies !== null)
  const stories = [matters(all), source(left.filter((p) => p.doubt !== null)), exact(left.filter((p) => p.shown))].filter((x) => x !== null)
  const used = new Set<Kind>()
  const ways = choose(stories)
  return stories.map(({ fact, ...scenes }, i) => {
    const list = scenes[ways[i] as Way]
    // Each scene from another place, where the visit holds enough of them.
    const scene = list.find((x) => !used.has(x.kind)) ?? list[0]
    if (!scene) return fact
    used.add(scene.kind)
    return { ...fact, moment: scene.text }
  })
}

type Way = 'worked' | 'open'

/** Which side of each count is told: the one that prevails, but not the same one throughout if there are several and the visit holds both. */
function choose(stories: readonly Story[]): Way[] {
  const share = ({ fact: { count: c } }: Story): number => c.hits / c.of
  const ways = stories.map((x): Way => (x.worked.length === 0 || (x.fact.tone === 'open' && x.open.length > 0) ? 'open' : 'worked'))
  if (stories.length < 2 || new Set(ways).size !== 1) return ways
  const other: Way = ways[0] === 'open' ? 'worked' : 'open'
  const sign = other === 'open' ? 1 : -1
  const [at] = stories.map((_, i) => i).filter((i) => (stories[i] as Story)[other].length > 0).sort((a, b) => sign * (share(stories[a] as Story) - share(stories[b] as Story)))
  return ways.map((way, i) => (i === at ? other : way))
}

const tally = (list: readonly Told[], hit: (p: Told) => boolean): Count => list.reduce((sum, p) => count(sum, hit(p)), { hits: 0, of: 0 })

/** Scenes in the order in which they are worth telling. */
function scenes(list: readonly Told[], first: (p: Told) => number, text: (p: Told) => Text): Scene[] {
  return list.toSorted((a, b) => first(b) - first(a)).map((p) => ({ kind: p.kind, text: text(p) }))
}

function matters(all: readonly Told[]): Story | null {
  if (all.length === 0) return null
  const hit = (p: Told): boolean => (p.lies !== null) === p.needed
  const c = tally(all, hit)
  const tooMany = all.filter((p) => !p.needed && p.lies !== null).length
  const missing = all.filter((p) => p.needed && p.lies === null).length
  const rest = amiss(tooMany, missing)
  const telling = (p: Told): number => (p.disguised ? 2 : 0) + (p.needed ? 1 : 0)
  return {
    fact: {
      id: 'herald.matters',
      facet: 'briefing',
      text: {
        en: `At ${c.hits} of ${c.of} places on a road, left what the people coming after needed there, and nothing else${rest.en}.`,
        fr: `Sur une route, à ${c.hits} ${plural(c.hits, 'endroit', 'endroits', 'fr')} sur ${c.of}, a laissé ce dont les gens qui passaient ensuite avaient besoin, et rien d’autre${rest.fr}.`,
      },
      tone: toneOf(c.hits / c.of),
      count: c,
    },
    // Something that lies beside the right spot is told by `exact`, if at all.
    worked: scenes(all.filter((p) => hit(p) && p.lies !== 'beside'), telling, family),
    open: scenes(all.filter((p) => !hit(p)), telling, family),
  }
}

/** The end of a sentence that says what lay there in vain and what was missing, or nothing if there is neither. */
function amiss(tooMany: number, missing: number): Text {
  if (tooMany + missing === 0) return { en: '', fr: '' }
  if (tooMany === 0) return { en: `: nothing too many, ${missing} ${plural(missing, 'thing', 'things')} missing`, fr: ` : rien en trop, ${missing} ${plural(missing, 'chose manquante', 'choses manquantes', 'fr')}` }
  return {
    en: `: ${tooMany} ${plural(tooMany, 'thing', 'things')} too many, ${missing || 'nothing'} missing`,
    fr: ` : ${tooMany} ${plural(tooMany, 'chose', 'choses', 'fr')} en trop, ${missing === 0 ? 'rien ne manque' : `${missing} ${plural(missing, 'manquante', 'manquantes', 'fr')}`}`,
  }
}

function source(inDoubt: readonly Told[]): Story | null {
  if (inDoubt.length === 0) return null
  const hit = (p: Told): boolean => p.asked === 'source'
  const c = tally(inDoubt, hit)
  const telling = (p: Told): number => (p.told ? 3 : 0) + { sure: 2, quarrel: 1, heard: 0 }[p.doubt ?? 'heard']
  return {
    fact: {
      id: 'herald.source',
      facet: 'sharing',
      text: {
        en: `For ${c.hits} of ${c.of} ${plural(c.of, 'thing left at a place', 'things left at places')} known only from hearsay, first asked the person it had happened to.`,
        fr: `Pour ${c.hits} ${plural(c.hits, 'chose', 'choses', 'fr')} sur ${plural(c.of, `${c.of} laissée à un endroit connu`, `les ${c.of} laissées à des endroits connus`, 'fr')} seulement par ouï-dire, a d’abord interrogé la personne à qui c’était arrivé.`,
      },
      tone: toneOf(c.hits / c.of),
      count: c,
    },
    worked: scenes(inDoubt.filter(hit), telling, asking),
    open: scenes(inDoubt.filter((p) => !hit(p)), telling, asking),
  }
}

function exact(certain: readonly Told[]): Story | null {
  if (certain.length === 0) return null
  const hit = (p: Told): boolean => p.lies === 'there'
  const c = tally(certain, hit)
  const telling = (p: Told): number => (p.blind ? 0 : 2) + (p.doubt === null ? 1 : 0)
  return {
    fact: {
      id: 'herald.exact',
      facet: 'precision',
      text: {
        en: `Of ${c.of} ${plural(c.of, 'thing', 'things')} whose spot was shown, laid ${c.hits} exactly there.`,
        fr: `Sur ${c.of} ${plural(c.of, 'chose', 'choses', 'fr')} dont l’endroit a été montré, en a posé ${c.hits} exactement là.`,
      },
      tone: toneOf(c.hits / c.of),
      count: c,
    },
    worked: scenes(certain.filter(hit), telling, laying),
    open: scenes(certain.filter((p) => !hit(p)), telling, laying),
  }
}

/** Who will pass, what lies on their way, and what the player did about it, in the order in which it happened. */
function family(p: Told): Text {
  const x = SCENES[p.kind]
  const road = trBoth(ON_THAT_PATH, { road: x.road })
  const did = p.lies === null ? x.keep : p.needed ? x.lay : x.put
  const after = p.lies !== null && !p.needed ? [x.idle] : []
  if (!p.disguised) return sentences(trBoth(PASSES, { how: p.lack ? (p.needed ? x.lacking : x.owning) : p.needed ? x.having : x.without }), road, did, ...after)
  const { sat, rose } = turn(p)
  return p.early ? sentences(sat, road, did, rose, ...after) : sentences(sat, rose, road, did, ...after)
}

/** What was not what it seemed, before and after the family got up. */
function turn(p: Told): Turn {
  const { having, stays, hidden, seeming } = SCENES[p.kind]
  if (!p.lack) return p.needed ? hidden : seeming
  const { sat, rose } = p.needed ? HOUSE : BLANKET
  const values = { having, stays, thing: WORDS[p.kind].thing }
  return { sat: trBoth(sat, values), rose: trBoth(rose, values) }
}

/** How the player heard of a place, and whom they had it shown by. */
function asking(p: Told): Text {
  const { which, put } = SCENES[p.kind]
  const { thing, mark } = WORDS[p.kind]
  const lost = p.lost ? LOSSES[p.lost] : null
  const pointed = p.told && p.doubt === 'heard'
  const elsewhere = pointed ? [] : [ASKED.elsewhere]
  const what: readonly Text[] =
    p.asked === 'source'
      ? [pointed ? ASKED.that : ASKED.found]
      : p.asked === 'other'
        ? [p.told ? ASKED.another : ASKED.anybody, ...(p.shown ? [pointed ? ASKED.thenThat : ASKED.thenFound] : elsewhere)]
        : [p.told ? trusting(p) : put, ...elsewhere]
  const opening = p.told ? TOLD[p.doubt ?? 'sure'] : NOT_TOLD
  return sentences(...[opening, ...(lost ? [trBoth(BENCH, { lost: lost.bench })] : []), ...what].map((x) => trBoth(x, { which, thing, mark: lost?.mark ?? mark })))
}

function trusting({ doubt, believed }: Told): Text {
  if (believed === null) return TRUSTED.neither
  return doubt === 'quarrel' ? TRUSTED[believed] : TRUSTED.story
}

/** Where the thing went once the spot was known, or what was known once it lay there. */
function laying(p: Told): Text {
  const { road, put, which, moved, lay, another } = SCENES[p.kind]
  const there = p.lies === 'there'
  if (p.blind) return sentences(trBoth(ON_A_PATH, { road }), put, trBoth(there ? SHOWN_AFTER.there : SHOWN_AFTER.beside, { which }))
  return sentences(moved, there ? lay : another)
}
