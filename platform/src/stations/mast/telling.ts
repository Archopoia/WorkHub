import { plural, trBoth, type Text } from '@/i18n/text'
import type { Count, Fact } from '@/science/evidence'
import { count, toneOf } from '../common'
import type { Law } from './crews'
import type { LineKind } from './song'

/** Where help was: at the rope that has lost most, at one that has lost less, at a tight one, or nowhere. */
export type Where = 'most' | 'less' | 'tight' | 'nowhere'

/** What one line of the song leaves to tell. */
export interface LineSeen {
  kind: LineKind
  at: Where
  /** Whoever was helped was waving. */
  waved: boolean
  /** Where help was when another rope ran out later; null if none did. */
  before: Where | null
  /** Help went elsewhere after that. */
  moved: boolean
  /** Second set: whether the helper could be spared; null if nobody was sent, or sent to the one rope that needs nobody. */
  spared: boolean | null
}

/** What one pull leaves to tell. */
export interface PullSeen {
  /** Nobody could have been placed so that more came in. */
  best: boolean
  changes: number
  /** Somebody stood where they bring in more than anybody else, and was changed all the same. */
  parted: boolean
  /** The same person was led to one new work after another. */
  watched: boolean
  /** When the song began, somebody stood where they bring in nothing. */
  barren: boolean
  lines: readonly LineSeen[]
}

/** The counted sentences of a visit, each with one small scene that really took place. */
export function tell(law: Law, pulls: readonly PullSeen[]): Fact[] {
  const facts: Fact[] = []
  const say = (fact: Omit<Fact, 'tone' | 'count' | 'text'>, text: Text, n: Count | undefined, scene: (open: boolean) => Text | undefined): void => {
    if (!n) return
    const tone = toneOf(n.hits / n.of)
    const moment = scene(tone === 'open')
    facts.push({ ...fact, text: filled(text, n), tone, count: n, ...(moment ? { moment } : {}) })
  }
  const lines = pulls.flatMap((x) => x.lines)
  const later = lines.filter((x) => x.before !== null)
  const at = lines.filter((x) => x.before === null)
  const sent = lines.filter((x) => x.spared !== null)

  say({ id: 'mast.plan', facet: 'leading' }, SAID.plan, tally(pulls, (x) => x.best), (open) => placing(pulls, open))
  say({ id: 'mast.need', facet: 'support' }, SAID.need[law], tally(at, (x) => x.at === 'most'), (open) => first(at, (x) => ((x.at === 'most') !== open ? helping(x, law) : undefined)))
  say({ id: 'mast.watch', facet: 'leading' }, SAID.watch[law], tally(later, (x) => x.at === 'most'), (open) => first(later, (x) => ((x.at === 'most') !== open ? watching(x, law) : undefined)))
  say({ id: 'mast.spare', facet: 'leading' }, SAID.spare, tally(sent, (x) => x.spared === true), (open) => first(sent, (x) => (x.spared !== open ? (x.spared ? SPARED : BEHIND) : undefined)))
  return facts
}

function tally<X>(list: readonly X[], hit: (x: X) => boolean): Count | undefined {
  return list.reduce<Count | undefined>((so, x) => count(so, hit(x)), undefined)
}

function first<X>(list: readonly X[], scene: (x: X) => Text | undefined): Text | undefined {
  for (const x of list) {
    const found = scene(x)
    if (found) return found
  }
  return undefined
}

function filled(text: Text, { hits, of }: Count): Text {
  return trBoth(text, { hits, of, times: { en: plural(hits, 'time', 'times'), fr: 'fois' }, crews: { en: plural(of, 'crew', 'crews'), fr: plural(hits, 'équipe', 'équipes', 'fr') } })
}

const SAID = {
  plan: {
    en: 'Placed {hits} of {of} {crews} so that no other way of spreading the four people over the four ropes would have brought in more.',
    fr: 'A placé {hits} {crews} sur {of} de sorte qu’aucune autre répartition des quatre personnes sur les quatre cordes n’aurait ramené davantage.',
  },
  need: {
    all: {
      en: 'While a crew was hauling, held the rope that had slipped farthest {hits} {times} out of {of}, whoever was waving.',
      fr: 'Pendant qu’une équipe tirait, a retenu la corde qui avait le plus glissé {hits} {times} sur {of}, quelle que soit la personne qui faisait signe.',
    },
    least: {
      en: 'While a crew was hauling, sent help to the rope that had slipped farthest {hits} {times} out of {of}, whoever was waving.',
      fr: 'Pendant qu’une équipe tirait, a envoyé du renfort à la corde qui avait le plus glissé {hits} {times} sur {of}, quelle que soit la personne qui faisait signe.',
    },
  },
  watch: {
    all: {
      en: 'When a second rope slipped a little later, was holding the one that had slipped farthest {hits} {times} out of {of}.',
      fr: 'Quand une deuxième corde glissait un peu plus tard, a fini par retenir celle qui avait le plus glissé {hits} {times} sur {of}.',
    },
    least: {
      en: 'When a second rope slipped a little later, had help at the one that had slipped farthest {hits} {times} out of {of}.',
      fr: 'Quand une deuxième corde glissait un peu plus tard, a fini par envoyer le renfort à celle qui avait le plus glissé {hits} {times} sur {of}.',
    },
  },
  spare: {
    en: 'Fetched the helper from a rope that held without them {hits} {times} out of {of}.',
    fr: 'A pris la personne envoyée en renfort à une corde qui tenait sans elle {hits} {times} sur {of}.',
  },
} satisfies Record<string, Text | Record<Law, Text>>

/** How the crews came to stand where they stood. */
function placing(pulls: readonly PullSeen[], open: boolean): Text {
  const those = pulls.filter((x) => x.best !== open)
  if (open && those.some((x) => x.barren)) return PLACED.barren
  if (!open && those.some((x) => x.parted)) return PLACED.parted
  if (those.some((x) => x.watched)) return PLACED.watched
  return those.some((x) => x.changes > 0) ? PLACED.changed : PLACED.left
}

const PLACED = {
  parted: {
    en: 'At one of the ropes somebody brings in more than anybody else does there. You move them all the same, and when the song begins they are hauling at another rope.',
    fr: 'À l’une des cordes, quelqu’un en ramène plus que n’importe qui d’autre. Vous changez quand même cette personne de place, et quand le chant commence, elle tire à une autre corde.',
  },
  watched: {
    en: 'You take somebody by the arm and lead them to one rope after another. Each time you look how much comes in.',
    fr: 'Vous prenez quelqu’un par le bras et vous le menez d’une corde à l’autre. Chaque fois, vous regardez combien il en ramène.',
  },
  changed: {
    en: 'You let two people change places and look what comes in now. Then you wave to the singer.',
    fr: 'Vous faites changer deux personnes de place et vous regardez ce qui vient maintenant. Puis vous faites signe à la chanteuse.',
  },
  left: {
    en: 'Everybody runs to the rope they like. You leave them there and wave to the singer.',
    fr: 'Chacun court à la corde qui lui plaît. Vous laissez tout le monde où il est et vous faites signe à la chanteuse.',
  },
  barren: {
    en: 'The song begins. At one of the ropes somebody hauls with all their weight, and nothing comes in.',
    fr: 'Le chant commence. À l’une des cordes, quelqu’un tire de tout son poids, et rien ne vient.',
  },
} satisfies Record<string, Text>

/** The first set lends a hand of one's own, the second somebody else's. */
function helping({ kind, at, waved }: LineSeen, law: Law): Text | undefined {
  const go = GO[law]
  if (at === 'most') return trBoth(kind === 'one' ? HELPED.passed : kind === 'both' ? HELPED.both : HELPED.silent, { go })
  if (at === 'nowhere') return HELPED.nobody
  if (at === 'less') return waved ? trBoth(HELPED.caller, { go }) : undefined
  return trBoth(waved ? HELPED.tight : HELPED.beside, { go })
}

const GO: Record<Law, Text> = {
  all: { en: 'You go and hold', fr: 'Vous allez retenir' },
  least: { en: 'You send somebody over to hold', fr: 'Vous envoyez quelqu’un retenir' },
}

const HELPED = {
  passed: {
    en: 'A rope runs out through somebody’s hands, and they are too busy to wave. Somebody else does wave, beside a rope that is tight. {go} the one that runs out.',
    fr: 'Une corde file entre les mains de quelqu’un, trop occupé pour faire signe. Quelqu’un d’autre fait signe, à côté d’une corde bien tendue. {go} celle qui file.',
  },
  both: {
    en: 'Two people wave to you. One of them stands beside a rope that is tight, the other one’s is running out. {go} the one that runs out.',
    fr: 'Deux personnes vous font signe. L’une se tient à côté d’une corde bien tendue, celle de l’autre est en train de filer. {go} celle qui file.',
  },
  silent: {
    en: 'Rope runs out in more than one place. Whoever waves has lost less than somebody who says nothing. {go} the rope of the one who says nothing.',
    fr: 'La corde file à plus d’un endroit. La personne qui fait signe en a perdu moins qu’une autre, qui ne dit rien. {go} la corde de celle qui ne dit rien.',
  },
  tight: {
    en: 'Somebody waves to you from a rope that is tight. {go} that one. Elsewhere another rope hangs slack.',
    fr: 'Quelqu’un vous fait signe à côté d’une corde bien tendue. {go} celle-là. Ailleurs, une autre corde pend, toute molle.',
  },
  beside: {
    en: '{go} a rope that is tight. Elsewhere another one hangs slack.',
    fr: '{go} une corde bien tendue. Ailleurs, une autre pend, toute molle.',
  },
  caller: {
    en: 'Rope runs out in more than one place. {go} the one where somebody waves. Another hangs lower, and there nobody says anything.',
    fr: 'La corde file à plus d’un endroit. {go} celle où quelqu’un fait signe. Une autre pend plus bas, et là, personne ne dit rien.',
  },
  nobody: {
    en: 'A rope hangs slack. The crew hauls, and nobody has gone to hold it.',
    fr: 'Une corde pend, toute molle. L’équipe tire, et personne n’est allé la retenir.',
  },
} satisfies Record<string, Text>

/** What became of help when another rope ran out while it was already somewhere, or not yet anywhere. */
function watching({ kind, at, before, moved }: LineSeen, law: Law): Text | undefined {
  if (at === 'nowhere') return WATCHED.nobody
  const late = kind === 'late'
  if (before === 'nowhere') return at === 'most' ? (late ? WATCHED.second : WATCHED.first) : undefined
  // Whoever stood there already before it ran out has seen nothing of the kind.
  const scene = late
    ? before === 'less' && (at === 'most' ? WATCHED.moved : !moved ? WATCHED.stayed : null)
    : before === 'most' && (at === 'most' ? WATCHED.kept : at === 'less' ? WATCHED.lured : null)
  return scene ? trBoth(scene[law], { held: HELD[law] }) : undefined
}

const HELD: Record<Law, Text> = {
  all: { en: 'You are holding a rope that has run out.', fr: 'Vous retenez une corde qui a filé.' },
  least: { en: 'You have sent somebody to a rope that has run out.', fr: 'Vous avez envoyé quelqu’un à une corde qui a filé.' },
}

const WATCHED = {
  moved: {
    all: { en: '{held} Then another one runs out farther, and the person there says nothing. You let go and hold that one.', fr: '{held} Puis une autre file davantage, et la personne qui la tient ne dit rien. Vous lâchez la première et vous retenez celle-là.' },
    least: { en: '{held} Then another one runs out farther, and the person there says nothing. You send help over to that one.', fr: '{held} Puis une autre file davantage, et la personne qui la tient ne dit rien. Vous y envoyez du renfort.' },
  },
  stayed: {
    all: { en: '{held} Then another one runs out farther, and the person there says nothing. You go on holding the first.', fr: '{held} Puis une autre file davantage, et la personne qui la tient ne dit rien. Vous continuez à retenir la première.' },
    least: { en: '{held} Then another one runs out farther, and the person there says nothing. Your helper stays at the first.', fr: '{held} Puis une autre file davantage, et la personne qui la tient ne dit rien. Le renfort reste à la première.' },
  },
  kept: {
    all: { en: '{held} Then another one runs out, less far, and somebody waves beside it. You stay where you are.', fr: '{held} Puis une autre file, moins loin, et quelqu’un fait signe à côté. Vous restez où vous êtes.' },
    least: { en: '{held} Then another one runs out, less far, and somebody waves beside it. Your helper stays at the first.', fr: '{held} Puis une autre file, moins loin, et quelqu’un fait signe à côté. Le renfort reste à la première.' },
  },
  lured: {
    all: { en: '{held} Then another one runs out, less far, and somebody waves beside it. You let go of the first and hold that one.', fr: '{held} Puis une autre file, moins loin, et quelqu’un fait signe à côté. Vous lâchez la première et vous retenez celle-là.' },
    least: { en: '{held} Then another one runs out, less far, and somebody waves beside it. You send help over to that one.', fr: '{held} Puis une autre file, moins loin, et quelqu’un fait signe à côté. Vous y envoyez du renfort.' },
  },
  second: { en: 'A rope runs out. A moment later another one runs out farther, and the person there says nothing. Help goes to the second.', fr: 'Une corde file. Un instant plus tard, une autre file davantage, et la personne qui la tient ne dit rien. L’aide va à la deuxième.' },
  first: { en: 'A rope runs out. A moment later another one does, less far, and somebody waves beside it. Help goes to the first.', fr: 'Une corde file. Un instant plus tard, une autre file aussi, moins loin, et quelqu’un fait signe à côté. L’aide va à la première.' },
  nobody: { en: 'One rope runs out, then another. The crew hauls, and nobody has gone to hold either of them.', fr: 'Une corde file, puis une autre. L’équipe tire, et personne n’est allé retenir ni l’une ni l’autre.' },
}

const SPARED: Text = {
  en: 'Everybody has their hands full. Only one person sits beside their rope, which is wound round its post, and chews a straw. That is who you send to help.',
  fr: 'Tout le monde a les mains prises. Une seule personne est assise à côté de sa corde, enroulée autour du poteau, et mâchonne une paille. C’est elle que vous envoyez en renfort.',
}

const BEHIND: Text = {
  en: 'You take somebody by the arm and send them to another rope. Behind them their own rope runs out.',
  fr: 'Vous prenez quelqu’un par le bras et vous l’envoyez à une autre corde. Dans son dos, la sienne se met à filer.',
}
