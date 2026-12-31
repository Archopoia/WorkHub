import { plural, type Text } from '@/i18n/text'
import type { Fact } from '@/science/evidence'
import { toneOf } from '../common'

/** What a terrace that was dug up leaves to tell. */
export interface Seen {
  pipes: number
  found: number
  invented: number
  /** Things the water does by itself there, how many of them were marked, and marks where there was nothing. */
  hidden: number
  hiddenFound: number
  hiddenInvented: number
  /** What the water does by itself. */
  own: 'seeps' | 'wells' | 'runs' | null
  /** Every gate was opened alone at least once. */
  alone: boolean
  /** The pump was worked with every gate shut. */
  quiet: boolean
  /** A rope was taken off again after another stroke. */
  moved: boolean
  gates: number
  barred: number
  /** A beam was lifted for another stroke and laid back. */
  again: boolean
  /** Whether the water came to stand exactly where the turtles are; null if it was never brought there. */
  steered: boolean | null
}

const s = (n: number): string => (n > 1 ? 's' : '')
const total = (list: readonly Seen[], of: (x: Seen) => number): number => list.reduce((sum, x) => sum + of(x), 0)

/** The counted sentences of a visit, each with one small scene that really took place. */
export function tell(list: readonly Seen[]): Fact[] {
  if (list.length === 0) return []
  const facts: Fact[] = []
  const say = (fact: Fact, moment: Text | null): void => void facts.push(moment ? { ...fact, moment } : fact)

  const pipes = { hits: total(list, (x) => x.found), of: total(list, (x) => x.pipes) }
  const invented = total(list, (x) => x.invented + x.hiddenInvented)
  const extra: Text =
    invented === 0
      ? { en: 'and marked none that was not there', fr: 'sans en baliser de trop' }
      : { en: `and marked ${invented} that ${plural(invented, 'was', 'were')} not there`, fr: `et ${invented} en trop` }
  const mapped = toneOf(pipes.hits / pipes.of - invented / (pipes.of + 4))
  say({
    id: 'cistern.pipes',
    facet: 'cause',
    text: { en: `Found ${pipes.hits} of the ${pipes.of} hidden pipes of an unknown water garden, ${extra.en}.`, fr: `A trouvé ${pipes.hits} des ${pipes.of} conduites cachées d’un jardin d’eau inconnu, ${extra.fr}.` },
    tone: mapped,
    count: pipes,
  }, mapping(list, mapped === 'open'))

  const own = { hits: total(list, (x) => x.hiddenFound), of: total(list, (x) => x.hidden) }
  if (own.of > 0)
    say({
      id: 'cistern.drift',
      facet: 'systems',
      text: { en: `Noticed ${own.hits} of ${own.of} things the water did by itself (seeping away, welling up, running into the next pool).`, fr: `A remarqué ${own.hits} des ${own.of} mouvements que l’eau faisait seule (s’infiltrer, jaillir, couler dans le bassin voisin).` },
      tone: toneOf(own.hits / own.of),
      count: own,
    }, drifting(list, toneOf(own.hits / own.of) === 'open'))

  const steered = { hits: list.filter((x) => x.steered).length, of: list.filter((x) => x.steered !== null).length }
  if (steered.of > 0)
    say({
      id: 'cistern.steer',
      facet: 'systems',
      text: { en: `With the pipes laid bare, brought ${steered.hits} of ${steered.of} terraces exactly to the wished level, in a few strokes of the pump.`, fr: `Conduites à découvert, a amené ${steered.hits} terrasse${s(steered.hits)} sur ${steered.of} exactement au niveau voulu, en quelques coups de pompe.` },
      tone: toneOf(steered.hits / steered.of),
      count: steered,
    }, steered.hits / steered.of > 0.5 ? SCENES.exact : steered.hits < steered.of ? SCENES.beside : null)

  const bars = { hits: total(list, (x) => x.barred), of: total(list, (x) => x.gates) }
  say({
    id: 'cistern.agreed',
    facet: 'reliability',
    text: { en: `Barred ${bars.hits} of ${bars.of} gates before the diggers climbed into the trench, as agreed at the start.`, fr: `A barré ${bars.hits} vanne${s(bars.hits)} sur ${bars.of} avant que les terrassiers descendent dans la tranchée, comme convenu au départ.` },
    tone: toneOf(bars.hits / bars.of),
    count: bars,
  }, list.some((x) => x.again) ? SCENES.again : toneOf(bars.hits / bars.of) !== 'open' && list.some((x) => x.barred === x.gates) ? SCENES.barred : list.some((x) => x.barred < x.gates) ? SCENES.standing : null)
  return facts
}

/** How the ropes came to lie where they lay. */
function mapping(list: readonly Seen[], open: boolean): Text {
  if (open && list.some((x) => x.invented > 0)) return SCENES.sand
  if (open && list.some((x) => x.found < x.pipes)) return SCENES.surprise
  return list.some((x) => x.moved) ? SCENES.moved : list.some((x) => x.alone) ? SCENES.alone : SCENES.together
}

/** What became of the water's own movement on one terrace that had some. */
function drifting(list: readonly Seen[], open: boolean): Text | null {
  const at = list.find((x) => x.own !== null && (open ? x.hiddenFound < x.hidden : x.hiddenFound > 0))
  if (!at?.own) return null
  const { own, quiet } = at
  return open ? MISSED[own] : quiet ? QUIET[own] : FOUND[own]
}

const SCENES = {
  moved: {
    en: 'You tie a rope to one of the pools and work the pump once more. Then you take the rope off again and lead it somewhere else.',
    fr: 'Vous attachez une corde à l’un des bassins et vous actionnez encore la pompe. Puis vous reprenez la corde et vous la menez ailleurs.',
  },
  alone: {
    en: 'You open a single gate, keep the others shut and look which pool rises. That is where you lead the rope. Then you do the same with the next gate.',
    fr: 'Vous ouvrez une seule vanne, vous laissez les autres fermées et vous regardez quel bassin monte. C’est là que vous menez la corde. Puis vous recommencez avec la vanne suivante.',
  },
  together: {
    en: 'You open several gates at once, look which pools rise, and lead your ropes there.',
    fr: 'Vous ouvrez plusieurs vannes à la fois, vous regardez quels bassins montent, et vous y menez vos cordes.',
  },
  sand: {
    en: 'The diggers open the ground along one of your ropes. Under it there is sand, and no pipe.',
    fr: 'Les terrassiers ouvrent le sol le long d’une de vos cordes. Dessous, il y a du sable, et pas de conduite.',
  },
  surprise: {
    en: 'The diggers lay a pipe bare in a place where no rope was lying.',
    fr: 'Les terrassiers mettent au jour une conduite à un endroit où aucune corde n’était tendue.',
  },
  exact: {
    en: 'The pipes lie open. You let water in, look where it stands, let in some more, and it comes to rest right over the backs of the turtles.',
    fr: 'Les conduites sont à découvert. Vous laissez entrer de l’eau, vous regardez où elle s’arrête, vous en laissez entrer encore, et elle vient juste recouvrir le dos des tortues.',
  },
  beside: {
    en: 'The pipes lie open and the tower is empty. In one of the pools the water does not stand where the turtles are.',
    fr: 'Les conduites sont à découvert et la tour est vide. Dans l’un des bassins, l’eau ne s’arrête pas là où sont les tortues.',
  },
  again: {
    en: 'You lift the beam that bars a gate for another stroke of the pump. Before you wave to the diggers, you lay it back across.',
    fr: 'Vous relevez la traverse qui barre une vanne pour un nouveau coup de pompe. Avant de faire signe aux terrassiers, vous la rabattez.',
  },
  barred: {
    en: 'You go from gate to gate and lay a beam across each, so that none can open. Then you wave to the diggers.',
    fr: 'Vous passez de vanne en vanne et vous rabattez la traverse devant chacune, pour qu’aucune ne s’ouvre. Puis vous faites signe aux terrassiers.',
  },
  standing: {
    en: 'You wave to the diggers. They climb into the trench, and behind you a gate stands there without the beam that keeps it shut.',
    fr: 'Vous faites signe aux terrassiers. Ils descendent dans la tranchée, et derrière vous une vanne n’a pas la traverse qui la tient fermée.',
  },
} satisfies Record<string, Text>

type Own = NonNullable<Seen['own']>

const QUIET: Record<Own, Text> = {
  seeps: { en: 'You work the pump with every gate shut and look at the pools. One of them sinks all the same. You carry the young tree there.', fr: 'Vous actionnez la pompe, toutes les vannes fermées, et vous regardez les bassins. L’un d’eux baisse quand même. Vous y portez le jeune arbre.' },
  wells: { en: 'You work the pump with every gate shut and look at the pools. One of them rises all the same. You put the fish there.', fr: 'Vous actionnez la pompe, toutes les vannes fermées, et vous regardez les bassins. L’un d’eux monte quand même. Vous y mettez le poisson.' },
  runs: { en: 'You work the pump with every gate shut. One pool sinks and its neighbour rises. You lead a rope from one to the other.', fr: 'Vous actionnez la pompe, toutes les vannes fermées. Un bassin baisse et son voisin monte. Vous tendez une corde de l’un à l’autre.' },
}

const FOUND: Record<Own, Text> = {
  seeps: { en: 'Whatever you open, one pool ends up lower than it should. You carry the young tree there.', fr: 'Quoi que vous ouvriez, un bassin finit plus bas que prévu. Vous y portez le jeune arbre.' },
  wells: { en: 'Whatever you open, one pool ends up higher than it should. You put the fish there.', fr: 'Quoi que vous ouvriez, un bassin finit plus haut que prévu. Vous y mettez le poisson.' },
  runs: { en: 'Whatever you open, one pool ends up too low and another too high. You lead a rope from one to the other.', fr: 'Quoi que vous ouvriez, un bassin finit trop bas et un autre trop haut. Vous tendez une corde de l’un à l’autre.' },
}

const MISSED: Record<Own, Text> = {
  seeps: { en: 'At every stroke one pool loses a little water by itself. When the diggers come, no young tree stands beside it.', fr: 'À chaque coup de pompe, un bassin perd un peu d’eau tout seul. Quand les terrassiers arrivent, aucun jeune arbre n’est planté à côté.' },
  wells: { en: 'At every stroke one pool gains a little water by itself. When the diggers come, there is no fish in it.', fr: 'À chaque coup de pompe, un bassin gagne un peu d’eau tout seul. Quand les terrassiers arrivent, il n’y a pas de poisson dedans.' },
  runs: { en: 'At every stroke water runs from one pool into another. When the diggers come, no rope lies between the two.', fr: 'À chaque coup de pompe, de l’eau coule d’un bassin dans un autre. Quand les terrassiers arrivent, aucune corde ne relie les deux.' },
}
