import { plural, type Text } from '@/i18n/text'
import type { Count, Fact } from '@/science/evidence'
import { toneOf } from '../common'
import { fit, fits, guestsIn, hangs, mouths, RIPENS, todayOnly, treeOnly, within, type Life, type Planting, type Thing } from './moons'
import { THINGS } from './story'

/** What a life leaves to tell. */
export interface Seen {
  life: Life
  /** The plantings that tell, in order. */
  told: readonly Planting[]
  /** All plantings, and melons on the plait at the start and after each moon; the latter is empty if the life was not finished. */
  planted: readonly number[]
  plait: readonly number[]
  /** The moons whose plait was the traveller's own doing. */
  moons: readonly number[]
  thing: (Thing & { mended: boolean }) | null
}

type Told = { x: Seen; p: Planting }
type Hung = { x: Seen; moon: number }
type Passed = NonNullable<Seen['thing']>

/** A scene can be about something that worked or about something that did not. */
type Side = 'worked' | 'not'

/** The counted sentences of a visit, each with one small scene that really took place. */
export function tell(lives: readonly Seen[]): Fact[] {
  const told = lives.flatMap((x) => x.told.map((p) => ({ x, p })))
  const hung = lives.flatMap((x) => x.moons.map((moon) => ({ x, moon })))
  const passed = lives.flatMap((x) => (x.thing ? [x.thing] : []))
  const facts = [
    { fact: underway(told), scene: (side: Side) => planting(side === 'worked' ? told.filter(({ p }) => fits(p)) : missed(told)) },
    { fact: reach(hung), scene: (side: Side) => (side === 'worked' ? reached(hung) : beyond(hung)) },
    { fact: need(passed), scene: (side: Side) => passing(passed.filter((x) => handled(x) === (side === 'worked'))) },
  ].filter(({ fact }) => (fact.count?.of ?? 0) > 0)

  // What went one way is told by such a scene; what lies between shows the side that nothing else has shown yet.
  const shown = new Set(facts.flatMap(({ fact }) => sideOf(fact) ?? []))
  return facts.map(({ fact, scene }) => {
    const own = sideOf(fact)
    const order: readonly Side[] = own ? [own] : shown.has('worked') ? ['not', 'worked'] : ['worked', 'not']
    const found = order.map((side) => ({ side, moment: scene(side) })).find((x) => x.moment)
    if (!found?.moment) return fact
    shown.add(found.side)
    return { ...fact, moment: found.moment }
  })
}

const sideOf = ({ tone }: Fact): Side | null => (tone === 'strong' ? 'worked' : tone === 'open' ? 'not' : null)

const factOf = (id: string, facet: Fact['facet'], count: Count, text: Text): Fact => ({ id, facet, text, tone: toneOf(count.hits / Math.max(1, count.of)), count })

function underway(told: readonly Told[]): Fact {
  const [hits, of] = [told.filter(({ p }) => fits(p)).length, told.length]
  return factOf('oasis.underway', 'systems', { hits, of }, {
    en: `Planted what would be needed four moons later, give or take one melon, in ${hits} of ${of} ${plural(of, 'planting', 'plantings')} that depended on what was already on its way.`,
    fr: `A planté ce qu’il faudrait quatre lunes plus tard, à un melon près, dans ${hits} ${plural(hits, 'plantation', 'plantations', 'fr')} sur ${of} où comptait ce qui était déjà en route.`,
  })
}

function reach(hung: readonly Hung[]): Fact {
  const [hits, of] = [hung.filter(({ x, moon }) => within(at(x, moon))).length, hung.length]
  return factOf('oasis.reach', 'resources', { hits, of }, {
    en: `Kept a village’s spare melons within reach of its people and out of reach of its goats in ${hits} of ${of} ${plural(of, 'moon', 'moons')}.`,
    fr: `A gardé les melons en réserve d’un village à portée des gens et hors de portée des chèvres pendant ${hits} ${plural(hits, 'lune', 'lunes', 'fr')} sur ${of}.`,
  })
}

/** What is out of order was put right, or what only looks odd was left alone. */
const handled = ({ wrong, mended }: Passed): boolean => mended === wrong

function need(passed: readonly Passed[]): Fact {
  const parts = passed.toSorted((a, b) => Number(b.wrong) - Number(a.wrong)).map((x, i) => (x.wrong ? putRight(x) : leftAlone(x, i === 0)))
  const big = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)
  return factOf('oasis.need', 'initiative', { hits: passed.filter(handled).length, of: passed.length }, {
    en: `${big(parts.map((x) => x.en).join(', and '))}.`,
    fr: `${big(parts.map((x) => x.fr).join(', et '))}.`,
  })
}

const putRight = ({ mended }: Passed): Text =>
  mended
    ? { en: 'put right the one thing beside the path that was out of order, without being asked', fr: 'a remis en ordre, sans qu’on le lui demande, la seule chose qui n’allait pas au bord du chemin' }
    : { en: 'did not touch the one thing beside the path that was out of order', fr: 'a laissé telle quelle la seule chose qui n’allait pas au bord du chemin' }

function leftAlone({ mended }: Passed, alone: boolean): Text {
  const which: Text = alone
    ? { en: 'the one thing beside the path that only looked odd', fr: 'l’unique chose, au bord du chemin, qui paraissait seulement étrange' }
    : { en: 'the one that only looked odd', fr: 'celle qui paraissait seulement étrange' }
  return mended ? { en: `changed ${which.en}`, fr: `a changé ${which.fr}` } : { en: `left alone ${which.en}`, fr: `n’a pas touché à ${which.fr}` }
}

const joined = (...list: readonly Text[]): Text => ({ en: list.map((x) => x.en).join(' '), fr: list.map((x) => x.fr).join(' ') })
const at = (x: Seen, moon: number): number => x.plait[moon] as number

/** Plantings that did not fit: the clear ones, or the near ones if there are no others. */
function missed(told: readonly Told[]): Told[] {
  const clear = told.filter(({ p }) => fit(p) === 0)
  return clear.length > 0 ? clear : told.filter(({ p }) => !fits(p))
}

/** The planting that told most, among those of one side. */
function planting(list: readonly Told[]): Text | null {
  const tells = ({ x: { life }, p: { look, right } }: Told): number => Math.max(Math.abs(treeOnly(life, look) - right), Math.abs(todayOnly(life, look) - right))
  const best = list.reduce<Told | null>((most, x) => (most && tells(most) >= tells(x) ? most : x), null)
  return best && (arriving(best) ?? standing(best))
}

/** Somebody has just come or gone, and the number planted shows what the traveller made of it. */
function arriving({ x: { life, planted }, p }: Told): Text | null {
  const { t } = p.look
  const before = planted[t - 1]
  const guests = guestsIn(life, t + RIPENS) > 0 && guestsIn(life, t + RIPENS - 1) === 0
  const by = guests ? 1 : life.change?.after === t ? life.change.by : 0
  if (before === undefined || by === 0) return null
  // Only where the news alone explains the number to somebody who does not see the rows.
  const followed = Math.sign(p.plants - before) === by
  if (followed !== fits(p) || (!followed && Math.sign(p.right - p.plants) !== by)) return null
  return joined(guests ? NEWS.guests : by > 0 ? NEWS.came : NEWS.left, p.plants > before ? MORE.more : p.plants < before ? MORE.fewer : MORE.same)
}

/** How things stood before a planting: the plait, the rows, and what was put into the bare one. */
function standing({ x: { life }, p: { look, plants } }: Told): Text {
  const growing = look.way.reduce((n, ripe) => n + ripe, 0)
  const eaten = look.way.reduce((n, _, k) => n + mouths(life, look.t, look.t + 1 + k), 0)
  return joined(HANGS[hangs(look.plait)], growing > eaten ? ROWS.more : growing < eaten ? ROWS.fewer : ROWS.same, plants === 0 ? DID.none : plants <= 3 ? DID.few : plants <= 6 ? DID.half : DID.most)
}

/** A moon in which hands reached the plait, best of all the first after some in which they did not. */
function reached(hung: readonly Hung[]): Text | null {
  // The row that comes down in a moon was planted four moons earlier.
  const good = hung.filter(({ x, moon }) => within(at(x, moon))).map(({ x, moon }) => ({ before: hangs(at(x, moon - 1)), ripe: x.planted[moon - RIPENS] ?? 0 }))
  if (good.some(({ before, ripe }) => before === 'high' && ripe > 0)) return MOONS.down
  if (good.some(({ before }) => before === 'low')) return MOONS.up
  return good.some(({ ripe }) => ripe > 0) ? MOONS.steady : null
}

/** A moon in which they did not, of the sort there were more of. */
function beyond(hung: readonly Hung[]): Text | null {
  const [high, low] = [hung.filter(({ x, moon }) => hangs(at(x, moon)) === 'high'), hung.filter(({ x, moon }) => hangs(at(x, moon)) === 'low')]
  if (high.length + low.length === 0) return null
  if (low.length > high.length) return MOONS.low
  return high.some(({ x, moon }) => at(x, moon - 1) + (x.planted[moon - RIPENS] as number) < mouths(x.life, moon - 1, moon)) ? MOONS.bare : MOONS.high
}

/** Something beside the path; what was really out of order comes first. */
function passing(list: readonly Passed[]): Text | null {
  const x = list.find((y) => y.wrong) ?? list[0]
  if (!x) return null
  const thing = THINGS[x.what]
  return joined(x.wrong ? thing.wrong : thing.odd, x.mended ? thing.did : { en: 'You see it and leave it as it is.', fr: 'Vous passez devant et vous laissez les choses comme elles sont.' })
}

const NEWS = {
  guests: { en: 'Guests come up the road. They sit down at the end of the bare row, to eat from it when it is ripe.', fr: 'Des hôtes arrivent par la route. Ils s’assoient au bout du rang nu, pour y manger quand il sera mûr.' },
  came: { en: 'In the night somebody has come to stay, and there is one more stool under the tree.', fr: 'Dans la nuit, quelqu’un est venu s’installer, et il y a un tabouret de plus sous l’arbre.' },
  left: { en: 'In the night somebody has moved away, and there is one stool fewer under the tree.', fr: 'Dans la nuit, quelqu’un a déménagé, et il y a un tabouret de moins sous l’arbre.' },
} satisfies Record<string, Text>

const MORE = {
  more: { en: 'You plant more melons than in the moon before.', fr: 'Vous plantez plus de melons qu’à la lune précédente.' },
  same: { en: 'You plant as many melons as in the moon before.', fr: 'Vous plantez autant de melons qu’à la lune précédente.' },
  fewer: { en: 'You plant fewer melons than in the moon before.', fr: 'Vous plantez moins de melons qu’à la lune précédente.' },
} satisfies Record<string, Text>

const HANGS: Record<ReturnType<typeof hangs>, Text> = {
  high: { en: 'A village hangs its spare melons from a tree on a plait. There are so few of them that people climb on stools to reach it.', fr: 'Un village suspend ses melons en réserve à un arbre, sur une tresse. Il en reste si peu que les gens grimpent sur des tabourets pour l’atteindre.' },
  well: { en: 'A village hangs its spare melons from a tree on a plait. People reach it with both feet on the ground.', fr: 'Un village suspend ses melons en réserve à un arbre, sur une tresse. Les gens l’atteignent les deux pieds par terre.' },
  low: { en: 'A village hangs its spare melons from a tree on a plait. There are so many of them that it hangs down to the goats.', fr: 'Un village suspend ses melons en réserve à un arbre, sur une tresse. Il y en a tant qu’elle descend jusqu’aux chèvres.' },
}

const ROWS = {
  more: { en: 'In the rows that will be ripe next, more is growing than will be eaten.', fr: 'Dans les rangs qui seront bientôt mûrs, il en pousse plus qu’on n’en mangera.' },
  same: { en: 'In the rows that will be ripe next, as much is growing as will be eaten.', fr: 'Dans les rangs qui seront bientôt mûrs, il en pousse autant qu’on en mangera.' },
  fewer: { en: 'In the rows that will be ripe next, less is growing than will be eaten.', fr: 'Dans les rangs qui seront bientôt mûrs, il en pousse moins qu’on n’en mangera.' },
} satisfies Record<string, Text>

const DID = {
  none: { en: 'You leave the bare row bare and let a moon pass.', fr: 'Vous laissez nu le rang qui l’est, et une lune passe.' },
  few: { en: 'You put a few plants into the bare row and let a moon pass.', fr: 'Vous mettez quelques plants dans le rang nu, et une lune passe.' },
  half: { en: 'You plant about half of the bare row and let a moon pass.', fr: 'Vous plantez à peu près la moitié du rang nu, et une lune passe.' },
  most: { en: 'You plant nearly the whole bare row and let a moon pass.', fr: 'Vous plantez presque tout le rang nu, et une lune passe.' },
} satisfies Record<string, Text>

const MOONS = {
  down: { en: 'For a while people have climbed on stools for every spare melon. Then a row that you planted rolls down to them, and in the morning they reach the plait with both feet on the ground.', fr: 'Pendant un temps, les gens ont grimpé sur des tabourets pour chaque melon en réserve. Puis un rang que vous avez planté roule jusqu’à eux, et au matin ils atteignent la tresse les deux pieds par terre.' },
  up: { en: 'The plait of spare melons hung down to the goats, who licked at it. Now less comes in than people eat, and its end is back where only hands can reach it.', fr: 'La tresse des melons en réserve descendait jusqu’aux chèvres, qui la léchaient. Maintenant, il en arrive moins qu’on n’en mange, et son bout n’est plus à portée que des mains.' },
  steady: { en: 'A ripe row rolls down to the tree, and everybody takes a melon. Afterwards hands reach the end of the plait with the spare ones, and the goats underneath do not.', fr: 'Un rang mûr roule jusqu’à l’arbre, et chaque personne prend un melon. Ensuite, les mains atteignent le bout de la tresse où pend la réserve, et les chèvres, dessous, n’y arrivent pas.' },
  bare: { en: 'The plait of spare melons is used up. Whoever came last goes home with an empty bowl.', fr: 'La tresse des melons en réserve est épuisée. La dernière personne arrivée rentre chez elle avec un bol vide.' },
  high: { en: 'The plait of spare melons hangs too high. For each melon somebody climbs on a heap of stools, and somebody else holds the heap.', fr: 'La tresse des melons en réserve pend trop haut. Pour chaque melon, quelqu’un grimpe sur un tas de tabourets, et quelqu’un d’autre tient le tas.' },
  low: { en: 'The plait of spare melons hangs down to the goats, and they lick the lowest ones. People take them all the same, with the tips of their fingers.', fr: 'La tresse des melons en réserve descend jusqu’aux chèvres, qui lèchent les derniers. Les gens les prennent quand même, du bout des doigts.' },
} satisfies Record<string, Text>
