import { plural, trBoth, type Text } from '@/i18n/text'
import type { Count, Fact } from '@/science/evidence'
import type { FacetId } from '@/science/taxonomy'
import { toneOf } from '../common'
import type { Lapse, Matter } from './evening'
import { DROPPINGS, THINGS } from './story'

/** How it stood with the bed the guests went to. */
export type End =
  /** Both lookouts had told all of it, or every other bed was ruled out. */
  | 'told'
  | 'left-over'
  /** Something was still open: nobody asked, one of the two not asked, a hand still in the sack, a doubt, another bed. */
  | 'unasked'
  | 'half-asked'
  | 'doubtful'
  | 'sagging'
  | 'open'

/** What an evening leaves to tell once it is closed. */
export interface Seen {
  family: 0 | 1
  /** It was known which bed is the right one. */
  known: boolean
  /** Null when the right bed was known and the guests went to another. */
  end: End | null
  /** Misunderstandings that had shown themselves, with the thing they were about. */
  lapses: readonly Slip[]
  /** Answers about beds, and those among them from a lookout who knew who wanted to sleep. */
  asked: number
  told: number
  /** A lookout was shown the guests before the first question; a lookout was asked without. */
  shownFirst: boolean
  askedBlind: boolean
  /** On an evening that stayed open: animals that lay as what was known suggests, and the beds they lay by. */
  herd: { fitting: number; of: number; beds: number } | null
}

export interface Slip {
  lapse: Lapse
  matter: Matter
  family: 0 | 1
  /** Whether the lookout turned out to be right. */
  so: boolean
  mended: boolean
}

/** Something that had dropped out of a nest, and whether it was handed up. */
export interface Dropped {
  scene: number
  lacks: boolean
  calls: boolean
  brought: boolean
}

/** Two sides of one count: a scene of something that worked, and one of something that did not. */
interface Scenes {
  worked: Text | null
  open: Text | null
}

interface Told {
  fact: Fact
  scenes: Scenes
}

const total = <T>(list: readonly T[], of: (x: T) => number): number => list.reduce((sum, x) => sum + of(x), 0)
const joined = (parts: readonly Text[]): Text => ({ en: parts.map((x) => x.en).join(' '), fr: parts.map((x) => x.fr).join(' ') })
const s = (n: number): string => plural(n, '', 's', 'fr')

/** The counted sentences of a visit, each with one small scene that really took place. */
export function tell(evenings: readonly Seen[], dropped: readonly Dropped[]): Fact[] {
  const slips = evenings.flatMap((x) => x.lapses)
  const herds = evenings.flatMap((x) => (x.herd ? [x.herd] : []))
  const all: Told[] = [
    fact('draw', 'sharing', { hits: evenings.filter((x) => x.known).length, of: evenings.length }, ({ hits, of }) => ({
      en: `Got enough out of three lookouts to know the right bed on ${hits} of ${of} evenings.`,
      fr: `A appris assez de trois guetteurs pour connaître le bon lit ${hits} soir${s(hits)} sur ${of}.`,
    }), drawing(evenings)),
    fact('mend', 'sharing', { hits: slips.filter((x) => x.mended).length, of: slips.length }, ({ hits, of }) => ({
      en: `Cleared up ${hits} of ${of} misunderstandings.`,
      fr: `A levé ${hits} malentendu${s(hits)} sur ${of}.`,
    }), mending(slips)),
    fact('tell', 'sharing', { hits: total(evenings, (x) => x.told), of: total(evenings, (x) => x.asked) }, ({ hits, of }) => ({
      en: `Got ${hits} of ${of} answers from a lookout who had been told who wanted to sleep.`,
      fr: `A obtenu ${hits} réponse${s(hits)} sur ${of} d’un guetteur qui savait qui voulait dormir.`,
    }), { worked: evenings.some((x) => x.shownFirst) ? SCENES.shown : null, open: evenings.some((x) => x.askedBlind) ? SCENES.blind : null }),
    fact('hand', 'support', { hits: dropped.filter((x) => x.brought === x.lacks).length, of: dropped.length }, () => handed(dropped), handing(dropped)),
    fact('weigh', 'judgement', { hits: total(herds, (x) => x.fitting), of: total(herds, (x) => x.of) }, ({ hits, of }) => ({
      en: `With the right bed still open, spread ${hits} of ${of} animals by how likely each bed was.`,
      fr: `Le bon lit restant incertain, a réparti ${hits} bête${s(hits)} sur ${of} selon les chances de chaque lit.`,
    }), weighing(herds)),
  ]
  return withScenes(all.filter(({ fact: { count } }) => count !== undefined && count.of > 0))
}

function fact(id: string, facet: FacetId, count: Count, text: (count: Count) => Text, scenes: Scenes): Told {
  return { fact: { id: `heliograph.${id}`, facet, text: text(count), tone: toneOf(count.hits / Math.max(1, count.of)), count }, scenes }
}

/** A scene has to go with the tone of its fact. Where the count lies in between it tells of the side that would be missing. */
function withScenes(told: readonly Told[]): Fact[] {
  const has = (tone: Fact['tone'], side: keyof Scenes): boolean => told.some(({ fact: f, scenes }) => f.tone === tone && scenes[side] !== null)
  const between: keyof Scenes = has('open', 'open') && !has('strong', 'worked') ? 'worked' : 'open'
  return told.map(({ fact: f, scenes }) => {
    const moment = f.tone === 'strong' ? scenes.worked : f.tone === 'open' ? scenes.open : (scenes[between] ?? scenes[between === 'open' ? 'worked' : 'open'])
    return moment ? { ...f, moment } : f
  })
}

function handed(dropped: readonly Dropped[]): Text {
  const lacking = dropped.filter((x) => x.lacks)
  const spare = dropped.filter((x) => !x.lacks)
  const [a, b] = [lacking.length, spare.length]
  const given = lacking.filter((x) => x.brought).length
  const left = spare.filter((x) => !x.brought).length
  if (b === 0) return { en: `Handed up ${given} of ${a} dropped things to people who had no other.`, fr: `A rendu ${given} objet${s(given)} tombé${s(given)} sur ${a} à qui n’en avait pas d’autre.` }
  if (a === 0) return { en: `Left ${left} of ${b} dropped things lying where there was another already.`, fr: `A laissé ${left} objet${s(left)} tombé${s(left)} sur ${b} là où il y en avait déjà un autre.` }
  return {
    en: `Handed up ${given} of ${a} dropped things to people who had no other, and left ${left} of ${b} where there was another already.`,
    fr: `A rendu ${given} objet${s(given)} tombé${s(given)} sur ${a} à qui n’en avait pas d’autre, et en a laissé ${left} sur ${b} là où il y en avait déjà un.`,
  }
}

function drawing(evenings: readonly Seen[]): Scenes {
  const first = (ends: readonly End[]): Seen | undefined => ends.map((end) => evenings.find((x) => x.end === end)).find((x) => x !== undefined)
  const worked = first(['told', 'left-over'])
  const open = first(['half-asked', 'doubtful', 'sagging', 'unasked', 'open'])
  return { worked: worked ? (worked.end === 'told' ? TOLD[worked.family] : SCENES.leftOver) : null, open: open?.end ? (OPEN[open.end] ?? null) : null }
}

/** The kinds of misunderstanding, those first that are easiest to picture. */
const VIVID: readonly Lapse[] = ['conflict', 'misheard', 'hearsay', 'unsure', 'quiet']

function mending(slips: readonly Slip[]): Scenes {
  const scene = (mended: boolean): Text | null => {
    const slip = VIVID.flatMap((lapse) => slips.filter((x) => x.lapse === lapse && x.mended === mended))[0]
    const thing = slip && THINGS[slip.family][slip.matter]?.name
    if (!slip || !thing) return null
    const { shows, so, notSo, left } = SLIPS[slip.lapse]
    return trBoth(joined([shows, mended ? (slip.so ? so : notSo) : left]), { thing })
  }
  return { worked: scene(true), open: scene(false) }
}

/** What fell, what one saw of its owner, and what the traveller did. */
function handing(dropped: readonly Dropped[]): Scenes {
  // Something that is lacking though nobody waves says most, then a wave that leads astray.
  const telling = [...dropped.filter((x) => x.lacks && !x.calls), ...dropped.filter((x) => !x.lacks && x.calls), ...dropped.filter((x) => x.lacks === x.calls)]
  const scene = (right: boolean): Text | null => {
    const x = telling.find(({ brought, lacks }) => (brought === lacks) === right)
    const dropping = x && DROPPINGS[x.scene]
    if (!dropping) return null
    const { thing, lacks, has } = dropping
    return trBoth(joined([SCENES.falls, x.lacks ? lacks : has, ...(x.calls ? [SCENES.waves] : []), x.brought ? SCENES.returned : SCENES.passed]), { thing, who: SCENES.somebody })
  }
  return { worked: scene(true), open: scene(false) }
}

function weighing(herds: ReadonlyArray<NonNullable<Seen['herd']>>): Scenes {
  const by = ({ fitting, of }: NonNullable<Seen['herd']>): number => fitting / of
  const sorted = herds.toSorted((a, b) => by(b) - by(a))
  const scene = (herd: Seen['herd'] | undefined): Text | null => (herd ? (herd.beds > 1 ? SCENES.spread : SCENES.together) : null)
  return { worked: scene(sorted[0]), open: scene(sorted.at(-1)) }
}

const SCENES = {
  leftOver: {
    en: 'One bed after another turns out to be wrong for one of tonight’s guests, until a single bed is left. That is where you let your animals lie down.',
    fr: 'L’un après l’autre, les lits se révèlent mal choisis pour quelqu’un du campement, jusqu’à ce qu’il n’en reste qu’un. C’est là que vous faites coucher vos bêtes.',
  },
  shown: {
    en: 'Before you ask a lookout about any bed, you show them the guests. They look down at what each guest is holding and hang one of each on their rail, so as not to forget.',
    fr: 'Avant d’interroger un guetteur sur un lit, vous lui montrez les gens du campement. Il regarde ce que chacun tient à la main et en accroche un exemplaire à sa rambarde, pour ne rien oublier.',
  },
  blind: {
    en: 'You ask a lookout about a bed. Nobody has told them yet who wants to sleep there tonight, so they bring out whatever lies on top in their sack.',
    fr: 'Vous interrogez un guetteur sur un lit. Personne ne lui a encore dit qui veut y dormir ce soir : il sort donc de son sac ce qui se trouve au-dessus.',
  },
  falls: { en: 'High up on a mast, {thing} drops out of a crow’s nest.', fr: 'En haut d’un mât, {thing} tombe d’un nid-de-pie.' },
  somebody: { en: 'Somebody up there', fr: 'Quelqu’un, là-haut,' },
  waves: { en: 'An arm comes over the edge and waves.', fr: 'Un bras passe par-dessus bord et s’agite.' },
  returned: { en: 'You pick up what has fallen and hand it back.', fr: 'Vous ramassez l’objet et vous le rendez.' },
  passed: { en: 'You leave it lying and go on.', fr: 'Vous laissez l’objet par terre et vous continuez.' },
  spread: {
    en: 'It is time for bed, and more than one bed could still be the right one. You let your animals lie down by several of them.',
    fr: 'Il est l’heure de dormir, et plus d’un lit pourrait encore être le bon. Vous faites coucher vos bêtes près de plusieurs d’entre eux.',
  },
  together: {
    en: 'It is time for bed, and more than one bed could still be the right one. You let all your animals lie down by the same one.',
    fr: 'Il est l’heure de dormir, et plus d’un lit pourrait encore être le bon. Vous faites coucher toutes vos bêtes près du même.',
  },
} satisfies Record<string, Text>

/** By set of rules: two lookouts have told all there was to tell about one bed. */
const TOLD: readonly [Text, Text] = [
  {
    en: 'Two lookouts have slept in the same bed. You ask the one, then the other, until neither has anything left to say that would keep tonight’s guests awake. You let your animals lie down there.',
    fr: 'Deux guetteurs ont dormi dans le même lit. Vous interrogez l’un, puis l’autre, jusqu’à ce qu’aucun des deux n’ait plus rien à dire qui empêcherait le campement de dormir. C’est là que vous faites coucher vos bêtes.',
  },
  {
    en: 'Each of tonight’s guests needs something particular to fall asleep. You ask about the same bed until all of it lies there, and you let your animals lie down beside it.',
    fr: 'Ce soir, chacun a besoin de quelque chose de précis pour s’endormir. Vous posez vos questions sur le même lit jusqu’à ce que tout y soit, et vous faites coucher vos bêtes à côté.',
  },
]

/** What was still open at the bed the guests went to. */
const OPEN: Partial<Record<End, Text>> = {
  unasked: {
    en: 'You beckon the guests to a bed. Two lookouts have slept in it before, and neither of them has been asked about it.',
    fr: 'Vous faites signe au campement d’aller vers un lit. Deux guetteurs y ont déjà dormi, et aucun des deux n’a été interrogé.',
  },
  'half-asked': {
    en: 'You beckon the guests to a bed. Two lookouts have slept in it before, and one of them has not been asked about it.',
    fr: 'Vous faites signe au campement d’aller vers un lit. Deux guetteurs y ont déjà dormi, et l’un des deux n’a pas été interrogé.',
  },
  doubtful: {
    en: 'You beckon the guests to a bed. About one of the things that are said to be in it, nobody has looked twice.',
    fr: 'Vous faites signe au campement d’aller vers un lit. Parmi les choses qui s’y trouveraient, il y en a une que personne n’a vérifiée.',
  },
  sagging: {
    en: 'You beckon the guests to a bed. One of the lookouts who have slept in it still has a hand in the sack, as if there were more to say.',
    fr: 'Vous faites signe au campement d’aller vers un lit. L’un des guetteurs qui y ont dormi a encore une main dans son sac, comme s’il restait quelque chose à dire.',
  },
  open: {
    en: 'You beckon the guests. There is still more than one bed that could be the right one for them.',
    fr: 'Vous faites signe au campement. Il reste plus d’un lit qui pourrait être le bon.',
  },
}

/** How each kind of misunderstanding shows itself, how it is settled if the lookout was right or was not, and how it looks when it is left. */
const SLIPS: Record<Lapse, { shows: Text; so: Text; notSo: Text; left: Text }> = {
  misheard: {
    shows: { en: 'You show a lookout who wants to sleep tonight. They hang {thing} on their rail, and none of the guests is holding one.', fr: 'Vous montrez à un guetteur qui veut dormir ce soir. Il accroche {thing} à sa rambarde, et personne, en bas, n’en tient.' },
    so: { en: 'You show them the guests once more. They slap their forehead and hang out something else.', fr: 'Vous les lui montrez encore une fois. Il se frappe le front et accroche autre chose.' },
    notSo: { en: 'You show them the guests once more. They slap their forehead and hang out something else.', fr: 'Vous les lui montrez encore une fois. Il se frappe le front et accroche autre chose.' },
    left: { en: 'It is still hanging there when the camp goes to bed.', fr: 'L’objet y est encore quand le campement va se coucher.' },
  },
  conflict: {
    shows: { en: 'A lookout says there was {thing} in one of the beds. The other one who has slept there shakes their head.', fr: 'Selon un guetteur, il y avait {thing} dans l’un des lits. L’autre guetteur qui y a dormi secoue la tête.' },
    so: { en: 'You ask again. The first one takes a long look through a telescope, and nods.', fr: 'Vous redemandez. Le premier regarde longuement dans une longue-vue, puis hoche la tête.' },
    notSo: { en: 'You ask again. The first one takes a long look through a telescope, and slaps their forehead.', fr: 'Vous redemandez. Le premier regarde longuement dans une longue-vue, puis se frappe le front.' },
    left: { en: 'You leave it at that.', fr: 'Vous en restez là.' },
  },
  quiet: {
    shows: { en: 'You ask a lookout about a bed. They answer, but one arm stays in their sack, as if there were something more.', fr: 'Vous interrogez un guetteur sur un lit. Il répond, mais garde un bras dans son sac, comme s’il restait quelque chose.' },
    so: { en: 'You ask again, and out comes {thing}.', fr: 'Vous redemandez, et il en sort {thing}.' },
    notSo: { en: 'You ask again, and out comes {thing}.', fr: 'Vous redemandez, et il en sort {thing}.' },
    left: { en: 'You leave it at that.', fr: 'Vous en restez là.' },
  },
  unsure: {
    shows: { en: 'You ask a lookout about a bed. There was {thing} in it, they say, and shrug.', fr: 'Vous interrogez un guetteur sur un lit. Il y avait {thing}, dit-il, et il hausse les épaules.' },
    so: { en: 'You ask again. They take a long look through a telescope, and nod.', fr: 'Vous redemandez. Il regarde longuement dans une longue-vue, puis hoche la tête.' },
    notSo: { en: 'You ask again. They take a long look through a telescope, and slap their forehead.', fr: 'Vous redemandez. Il regarde longuement dans une longue-vue, puis se frappe le front.' },
    left: { en: 'You leave it at that.', fr: 'Vous en restez là.' },
  },
  hearsay: {
    shows: { en: 'You ask a lookout about a bed. There is {thing} in it, they say, and they have it from the pelican.', fr: 'Vous interrogez un guetteur sur un lit. Il y a {thing}, dit-il, et il le tient du pélican.' },
    so: { en: 'You ask again. This time they look for themselves, through a telescope, and nod.', fr: 'Vous redemandez. Cette fois, il regarde lui-même, dans une longue-vue, et hoche la tête.' },
    notSo: { en: 'You ask again. This time they look for themselves, through a telescope, and slap their forehead.', fr: 'Vous redemandez. Cette fois, il regarde lui-même, dans une longue-vue, et se frappe le front.' },
    left: { en: 'You leave it at that.', fr: 'Vous en restez là.' },
  },
}
