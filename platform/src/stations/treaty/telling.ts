import { plural, trBoth, type Text } from '@/i18n/text'
import type { Count, Fact } from '@/science/evidence'
import type { FacetId } from '@/science/taxonomy'
import { count, toneOf } from '../common'
import { HOME, type Ford } from './dealing'
import { aim, alike, CAMPS, THINGS, walks, type Camp, type Halt, type Thing, type Walk } from './elders'
import { fitting, isChoice, sure, type Choice, type Shown } from './listening'
import type { FordLog } from './rules'
import { CAMP_NAMES, GOODS, LOADS, PAIRS, SIDES, SOMEBODY, type Named, type Pair } from './story'

/** What a ford leaves to tell, once something has been proposed there. */
export interface Seen {
  /** Which ford of the visit it was. It says who sat there. */
  at: number
  ford: Ford
  log: FordLog
  /** Whether both sat at the end; null if the ford was left before the last cup. */
  sat: boolean | null
  /** Three pairs of things were settled on either side before the first proposal. */
  heard: boolean
  /** The first proposal gave both most of what could be hoped for; null if a side had chosen nothing yet. */
  fits: boolean | null
}

/** A small scene out of one ford, if it holds one of that kind. */
type Scene = (x: Seen) => Text | undefined

/** One count with both its sides: a scene of something that worked, and one of something that did not. */
interface Told {
  fact: Fact
  worked: Text | undefined
  open: Text | undefined
}

/** The counted sentences of a visit, each with one small scene that really took place. */
export function tell(list: readonly Seen[]): Fact[] {
  const closed = list.filter((x) => x.sat !== null)
  const answered = list.filter((x) => x.fits !== null)
  return withScenes([
    ...told('share', 'negotiation', closed, (x) => x.sat === true, agreeing, parting, ({ hits, of }) => ({
      en: `Found an arrangement both sides could live with in ${hits} of ${of} ${plural(of, 'dispute', 'disputes')}.`,
      fr: `A trouvé un arrangement acceptable pour les deux camps dans ${hits} ${plural(hits, 'différend', 'différends', 'fr')} sur ${of}.`,
    })),
    ...told('ask', 'briefing', list, (x) => x.heard, hearing, guessing, ({ hits, of }) => ({
      en: `Had both sides show what matters to them before the first proposal in ${hits} of ${of} ${plural(of, 'dispute', 'disputes')}.`,
      fr: `A amené les deux camps à montrer ce qui compte pour eux avant la première proposition dans ${hits} ${plural(hits, 'différend', 'différends', 'fr')} sur ${of}.`,
    })),
    ...told('weigh', 'empathy', answered, (x) => x.fits === true, matching, missing, ({ hits, of }) => ({
      en: `Made a first proposal that gave both sides most of what they could hope for, going by what they had shown, in ${hits} of ${of} ${plural(of, 'dispute', 'disputes')}.`,
      fr: `A fait une première proposition qui donnait aux deux camps l’essentiel de ce qu’ils pouvaient espérer, d’après ce qu’ils avaient montré, dans ${hits} ${plural(hits, 'différend', 'différends', 'fr')} sur ${of}.`,
    })),
  ])
}

function told(id: string, facet: FacetId, list: readonly Seen[], hit: (x: Seen) => boolean, worked: Scene, open: Scene, text: (count: Count) => Text): Told[] {
  const so = list.reduce<Count | undefined>((sum, x) => count(sum, hit(x)), undefined)
  if (!so) return []
  const first = (side: boolean, scene: Scene): Text | undefined => list.filter((x) => hit(x) === side).map(scene).find((x) => x !== undefined)
  return [{ fact: { id: `treaty.${id}`, facet, text: text(so), tone: toneOf(so.hits / so.of), count: so }, worked: first(true, worked), open: first(false, open) }]
}

/** A scene goes with the tone of its fact. Where the count lies in between, it tells of the side that would be missing otherwise. */
function withScenes(list: readonly Told[]): Fact[] {
  const between = list.some((x) => x.fact.tone === 'open' && x.open) && !list.some((x) => x.fact.tone === 'strong' && x.worked) ? 'worked' : 'open'
  return list.map(({ fact, worked, open }) => {
    const side = fact.tone === 'strong' ? 'worked' : fact.tone === 'open' ? 'open' : between
    const moment = side === 'worked' ? (worked ?? open) : (open ?? worked)
    return moment ? { ...fact, moment } : fact
  })
}

const goods = (thing: Thing): Named => GOODS[thing] as Named
const other = (c: Camp): Camp => (c === 0 ? 1 : 0)
/** Within a hollow of the end where a camp lives. */
const near = (c: Camp, halt: Halt | undefined): boolean => halt !== undefined && Math.abs(halt - HOME[c]) <= 1
/** Whether a camp wants a thing at its own end, and not wherever another one stands. */
const atHome = ({ ford }: Seen, c: Camp, thing: Thing): boolean => typeof ford.wish[c]?.[thing] === 'number'

/** The two who sat there: a for the potters, b for the weavers. */
const both = ({ at }: Seen): Record<'a' | 'b', Text> => {
  const [a, b] = (PAIRS[at] as Pair).names
  return { a, b }
}
/** The same two, seen from one of them: `mine` for `camp`, on the side called `here`, and `yours` for `camp2`. */
function facing({ at }: Seen, c: Camp): Record<'mine' | 'camp' | 'here' | 'yours' | 'camp2' | 'there', Text> {
  const { names } = PAIRS[at] as Pair
  const d = other(c)
  return { mine: names[c], camp: CAMP_NAMES[c], here: SIDES[c], yours: names[d], camp2: CAMP_NAMES[d], there: SIDES[d] }
}
const strolling = ({ camp, from, to }: Walk): Record<string, Text> => ({ who: SOMEBODY[camp], from: goods(from).the, of: goods(from).of, to: goods(to).the, at: goods(to).at, load: LOADS[Math.min(from, to)] as Text })

/** What an elder pulled at when they left the carpet over an arrangement; undefined if they stayed. */
function pulled({ shown }: FordLog, c: Camp, halts: readonly Halt[]): Thing | undefined {
  return shown[c]?.flatMap((x) => (!isChoice(x) && alike(x.halts, halts) ? [x.hurts] : []))[0]
}

/** How it came about that both sat down. */
function agreeing(x: Seen): Text {
  const end = x.log.end ?? []
  const line = walks(x.ford.wish).find(({ from, to }) => end[from] === end[to])
  if (line) return trBoth(SCENES.inLine, { ...both(x), ...strolling(line) })
  const [mine, yours] = CAMPS.map((c) => x.log.shown[c]?.filter(isChoice).at(-1)?.dear)
  const [left, right] = CAMPS.map((c) => THINGS.find((t) => near(c, end[t])))
  if (mine !== undefined && mine === yours && end[mine] === 2 && left !== undefined && right !== undefined) return trBoth(SCENES.shared, { ...both(x), the: goods(mine).the, left: goods(left).the, right: goods(right).the })
  const settled = (c: Camp, thing: Thing): boolean => atHome(x, c, thing) && near(c, end[thing])
  if (mine !== undefined && yours !== undefined && settled(0, mine) && settled(1, yours)) return trBoth(SCENES.traded, { ...both(x), the: goods(mine).the, at: goods(mine).at, that: goods(yours).the, there: goods(yours).at })
  return trBoth(SCENES.sat, both(x))
}

/** How the wish of one side cost the other, or who was still pulling when the traveller drank. */
function parting(x: Seen): Text {
  const { meetings, end } = x.log
  for (const [i, before] of meetings.entries()) {
    const after = meetings[i + 1]
    const c = CAMPS.find((camp) => !before.stay[camp] && before.stay[other(camp)] && after?.stay[camp] && !after.stay[other(camp)])
    const thing = c === undefined ? undefined : pulled(x.log, c, before.halts)
    if (!after || c === undefined || thing === undefined) continue
    const [was, is] = [before.halts[thing] as Halt, after.halts[thing] as Halt]
    if (is !== was && Math.sign(is - was) === Math.sign(aim(x.ford.wish, c, thing, before.halts) - was)) return trBoth(SCENES.turned, { ...facing(x, c), the: goods(thing).the })
  }
  const last = meetings.at(-1)
  if (!last) return trBoth(SCENES.apart, both(x))
  const moved = THINGS.find((t) => last.halts[t] !== end?.[t])
  if (moved !== undefined) return trBoth(SCENES.late, { the: goods(moved).the })
  const [a, b] = CAMPS.map((c) => pulled(x.log, c, last.halts))
  if (a !== undefined && b !== undefined) return trBoth(a === b ? SCENES.same : SCENES.neither, { ...both(x), the: goods(a).the, that: goods(b).the })
  return trBoth(SCENES.half, { ...facing(x, a === undefined ? 1 : 0), the: goods(a ?? b ?? 0).the })
}

/** What a side had shown before the first proposal. */
const before = ({ log }: Seen, c: Camp): readonly Shown[] => log.shown[c]?.slice(0, log.first?.told[c]) ?? []
const asked = (x: Seen, c: Camp): readonly Choice[] => before(x, c).filter(isChoice)

/** Cup after cup for either side. Somebody can also have learnt as much from who pulled at what; that is another scene. */
const hearing: Scene = (x) => (CAMPS.every((c) => asked(x, c).length > 1) ? trBoth(SCENES.heard, both(x)) : undefined)

/** What nobody had asked yet when the first proposal was made. */
function guessing(x: Seen): Text | undefined {
  const silent = CAMPS.find((c) => asked(x, c).length === 0)
  if (silent !== undefined) {
    const cups = asked(x, other(silent)).length
    return cups === 0 ? trBoth(SCENES.nobody, both(x)) : trBoth(cups > 1 ? SCENES.oneSide : SCENES.oneCup, facing(x, other(silent)))
  }
  const [open] = CAMPS.flatMap((c) => {
    const rows = fitting(x.ford.wish, c, before(x, c))
    return THINGS.flatMap((a) => THINGS.filter((b) => b > a && !sure(rows, a, b)).map((b) => ({ ...facing(x, c), the: goods(a).the, that: goods(b).the })))
  })
  return open && trBoth(SCENES.few, { ...both(x), ...open })
}

/** A choice that shows in the first proposal, the way it was made or the other way round. */
function choiceIn(x: Seen, kept: boolean): Record<string, Text> | undefined {
  const halts = x.log.first?.halts ?? []
  for (const c of CAMPS)
    for (const { dear, less, twice } of asked(x, c)) {
      const [mine, yours] = kept ? [dear, less] : [less, dear]
      if (atHome(x, c, dear) && atHome(x, c, less) && near(c, halts[mine]) && near(other(c), halts[yours])) return { ...facing(x, c), dear: goods(dear).the, less: goods(less).the, at: trBoth(twice ? SCENES.arms : SCENES.hand, { the: goods(dear).the, of: goods(dear).of }) }
    }
  return undefined
}

/** Something that had been shown and can be seen again in the first proposal. */
function matching(x: Seen): Text | undefined {
  const halts = x.log.first?.halts ?? []
  const line = walks(x.ford.wish).find(({ from, to }) => halts[from] === halts[to])
  if (line) return trBoth(SCENES.noticed, strolling(line))
  const choice = choiceIn(x, true)
  return choice && trBoth(SCENES.followed, choice)
}

/** Something that had been shown and cannot be found in the first proposal. */
function missing(x: Seen): Text | undefined {
  const halts = x.log.first?.halts ?? []
  if (halts.every((halt) => halt === 2)) return trBoth(SCENES.halves, both(x))
  const apart = walks(x.ford.wish).find(({ from, to }) => Math.abs((halts[from] as Halt) - (halts[to] as Halt)) > 1)
  if (apart) return trBoth(SCENES.passedBy, strolling(apart))
  const choice = choiceIn(x, false)
  return choice && trBoth(SCENES.reversed, choice)
}

/** Whoever reads these has never been at the carpet, so every scene says who stands for whom. */
const SCENES = {
  inLine: {
    en: 'All day long {who} walks from {from} to {to} and back, {load}. You haul the two into line, and the walker can rest between them. Soon {a}, for the potters, and {b}, for the weavers, are sitting on the carpet together.',
    fr: 'Toute la journée, {who} va {of} {at} et revient, {load}. Vous mettez les deux en ligne, et on peut enfin se reposer au milieu. Peu après, {a}, pour les potiers, et {b}, pour les tisserands, s’assoient ensemble sur le tapis.',
  },
  shared: {
    en: '{a}, for the potters, and {b}, for the weavers, both hold on to {the}. You haul things to and fro until it stands halfway, with {left} on the potters’ side and {right} on the weavers’. Both of them sit down on the carpet.',
    fr: '{a}, pour les potiers, et {b}, pour les tisserands, s’accrochent au même objet : {the}. Vous déplacez les choses jusqu’à ce qu’il soit à mi-chemin, {left} du côté des potiers, {right} du côté des tisserands. Les deux s’assoient sur le tapis.',
  },
  traded: {
    en: '{a}, for the potters, holds on to {the}, and {b}, for the weavers, to {that}. You see to it that each of these stands on the side where it is wanted, and set out tea. Both of them sit down on the carpet.',
    fr: '{a}, pour les potiers, s’accroche {at}, et {b}, pour les tisserands, {there}. Vous faites en sorte que chaque chose soit du côté où on la veut, et vous servez le thé. Les deux s’assoient sur le tapis.',
  },
  sat: {
    en: 'You set out tea for two. {a}, for the potters, and {b}, for the weavers, step onto the carpet, drink, look for a while at the four things they have been pulling at, and sit down.',
    fr: 'Vous servez deux tasses de thé. {a}, pour les potiers, et {b}, pour les tisserands, montent sur le tapis, boivent, regardent un moment les quatre choses sur lesquelles on tirait des deux côtés, puis s’assoient.',
  },
  turned: {
    en: '{mine}, for {camp}, leaves the carpet and pulls at {the}. You haul it the same way and pour more tea. This time it is {yours}, for {camp2}, who leaves.',
    fr: '{mine}, pour {camp}, quitte le tapis et va tirer sur {the}. Vous tirez dans le même sens et resservez du thé. Cette fois, c’est {yours}, pour {camp2}, qui s’en va.',
  },
  half: {
    en: 'In the end {yours}, for {camp2}, is sitting on the carpet, and {mine}, for {camp}, is pulling at {the}. You drink your own cup, and that is how things stay.',
    fr: 'À la fin, {yours}, pour {camp2}, est sur le tapis, et {mine}, pour {camp}, tire sur {the}. Vous buvez votre tasse, et les choses en restent là.',
  },
  neither: {
    en: 'In the end both cushions are empty. {a}, for the potters, is pulling at {the}, and {b}, for the weavers, at {that}. You drink your own cup, and that is how things stay.',
    fr: 'À la fin, les deux coussins sont vides. {a}, pour les potiers, tire sur {the}, et {b}, pour les tisserands, sur {that}. Vous buvez votre tasse, et les choses en restent là.',
  },
  same: {
    en: 'In the end both cushions are empty. {a}, for the potters, and {b}, for the weavers, are pulling at the same thing, {the}. You drink your own cup, and that is how things stay.',
    fr: 'À la fin, les deux coussins sont vides. {a}, pour les potiers, et {b}, pour les tisserands, tirent sur la même chose, {the}. Vous buvez votre tasse, et les choses en restent là.',
  },
  late: {
    en: 'When you haul {the} one last time, there is not enough tea left to bring the two camps together once more. You drink your own cup, and that is how things stay.',
    fr: 'Quand vous déplacez {the} une dernière fois, il ne reste plus assez de thé pour réunir encore les deux camps. Vous buvez votre tasse, et les choses en restent là.',
  },
  apart: {
    en: 'All the tea goes into questions, and {a}, for the potters, and {b}, for the weavers, never meet on the carpet. You haul things to where you think best and drink your own cup.',
    fr: 'Tout le thé part en questions, et {a}, pour les potiers, et {b}, pour les tisserands, ne se retrouvent jamais sur le tapis. Vous tirez les choses là où il vous semble bon et buvez votre tasse.',
  },
  heard: {
    en: 'Before you propose anything, you set down cup after cup, some for {a}, of the potters, some for {b}, of the weavers. Each time one of them comes, drinks, looks back at the thing they were holding, and stays with the one that matters more.',
    fr: 'Avant de proposer quoi que ce soit, vous posez tasse après tasse, tantôt pour {a}, côté potiers, tantôt pour {b}, côté tisserands. Chaque fois, on vient, on boit, on jette un regard vers la chose qu’on tenait, et on reste auprès de celle qui compte le plus.',
  },
  nobody: {
    en: '{a}, for the potters, and {b}, for the weavers, are at odds over where four things should stand. You change how they stand and set out tea for both. Neither of them has been asked anything yet.',
    fr: '{a}, pour les potiers, et {b}, pour les tisserands, se disputent la place de quatre choses. Vous changez leur disposition et servez le thé aux deux. On ne leur a encore rien demandé.',
  },
  oneSide: {
    en: 'You set down cup after cup for {mine} and see what matters more to {camp}. {yours}, for {camp2}, stands by and has not been asked anything when you make your proposal.',
    fr: 'Vous posez tasse après tasse pour {mine}, et vous voyez ce qui compte le plus pour {camp}. {yours}, pour {camp2}, attend à côté, et vous faites votre proposition sans lui avoir rien demandé.',
  },
  oneCup: {
    en: 'You set down a cup for {mine} and see which of two things matters more to {camp}. {yours}, for {camp2}, stands by and has not been asked anything when you make your proposal.',
    fr: 'Vous posez une tasse pour {mine}, et vous voyez laquelle de deux choses compte le plus pour {camp}. {yours}, pour {camp2}, attend à côté, et vous faites votre proposition sans lui avoir rien demandé.',
  },
  few: {
    en: 'You set down tea for {a}, of the potters, and for {b}, of the weavers, and then you make your proposal. Whether {the} or {that} matters more to {camp}, nobody has seen yet.',
    fr: 'Vous servez du thé à {a}, côté potiers, et à {b}, côté tisserands, puis vous faites votre proposition. Entre {the} et {that}, on n’a pas encore vu ce qui compte le plus pour {camp}.',
  },
  noticed: {
    en: 'All day long {who} walks from {from} to {to} and back, {load}, and nobody says a word about it. In your first proposal the two stand in line.',
    fr: 'Toute la journée, {who} va {of} {at} et revient, {load}, et personne n’en dit un mot. Dans votre première proposition, les deux sont en ligne.',
  },
  hand: { en: 'stays with {the}', fr: 'reste auprès {of}' },
  arms: { en: 'throws both arms round {the}', fr: 'serre {the} dans ses bras' },
  followed: {
    en: 'Over a cup of tea {mine}, for {camp}, compares {dear} with {less} and {at}. In your first proposal {dear} stands {here} and {less} {there}.',
    fr: 'Devant une tasse de thé, {mine}, pour {camp}, compare {dear} et {less}, et {at}. Dans votre première proposition, {dear} est {here} et {less} {there}.',
  },
  halves: {
    en: '{a}, for the potters, and {b}, for the weavers, have both shown what matters more to them and what matters less. In your first proposal everything stands halfway.',
    fr: '{a}, pour les potiers, et {b}, pour les tisserands, ont montré ce qui compte plus et ce qui compte moins. Dans votre première proposition, tout est à mi-chemin.',
  },
  passedBy: {
    en: 'All day long {who} walks from {from} to {to} and back, {load}. In your first proposal the two stand far apart.',
    fr: 'Toute la journée, {who} va {of} {at} et revient, {load}. Dans votre première proposition, les deux sont loin l’un de l’autre.',
  },
  reversed: {
    en: 'Over a cup of tea {mine}, for {camp}, compares {dear} with {less} and {at}. In your first proposal {less} stands {here} and {dear} {there}.',
    fr: 'Devant une tasse de thé, {mine}, pour {camp}, compare {dear} et {less}, et {at}. Dans votre première proposition, {less} est {here} et {dear} {there}.',
  },
} satisfies Record<string, Text>
