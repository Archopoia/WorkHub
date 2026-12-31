import { plural, trBoth, type Text } from '@/i18n/text'
import type { Fact } from '@/science/evidence'
import { toneOf } from '../common'

/** Somebody has just come down, or begun a bay after a span that stayed open: what they turn to next is one chance. */
export interface Turn {
  bay: number
  /** 1: that go had got farther than any before it on this span; 2: it had not; 3: a new bay begins. */
  level: 1 | 2 | 3
  /** Rows that held at that moment. */
  gold: number
  /** Pots given before the next pile was tried, or until it ended. */
  pots: number
  /** How it ended: another try; the cloud came first; it came after about a minute in which nothing was touched; the record stops. */
  end: 'back' | 'late' | 'still' | 'left'
  /** On with the span, at the latest after a short break, or over to the willows. Null if it was never settled. */
  went: boolean | null
}

/** What a visit leaves to tell. */
export interface Seen {
  set: 'old' | 'leaning'
  turns: readonly Turn[]
  /** Bay by bay, whether the last gutter reached the rock. */
  over: readonly boolean[]
  /** Whether somebody began at the wide end, at every crack at which they chose one. */
  ends: readonly boolean[]
}

/** The counted sentences of a visit, each with one small scene that really took place. */
export function tell(seen: Seen): Fact[] {
  const { turns, ends } = seen
  const facts: Fact[] = []
  const settled = turns.filter((x) => x.went !== null)
  if (settled.length > 0) {
    const count = { hits: settled.filter((x) => x.went).length, of: settled.length }
    const tone = toneOf(count.hits / count.of)
    const moment = comingUp(seen, tone)
    facts.push({ id: 'spans.back', facet: 'persistence', text: returns(turns), tone, count, ...(moment ? { moment } : {}) })
  }
  if (ends.length > 0) {
    const count = { hits: ends.filter(Boolean).length, of: ends.length }
    facts.push({ id: 'spans.harder', facet: 'challenge', text: sides(count.hits, count.of), tone: toneOf(count.hits / count.of), count, moment: atTheCrack(ends) })
  }
  return facts
}

const times = (n: number): Text => ({ en: n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`, fr: n === 1 ? 'une fois' : `${n} fois` })

/** What followed on every fall and on every span that stayed open. The numbers add up: what is left out would look like nothing at all. */
function returns(turns: readonly Turn[]): Text {
  const number = (which: (x: Turn) => boolean): number => turns.filter(which).length
  const often = (n: number): Text => (n > 1 && n === turns.length ? { en: 'every time', fr: 'à chaque fois' } : times(n))
  const falls = number((x) => x.level < 3)
  const open = turns.length - falls
  const back = number((x) => x.went === true)
  const away = number((x) => x.went === false)
  const after: Text[] = [
    ...(falls > 0 ? [{ en: `${falls} ${plural(falls, 'fall', 'falls')}`, fr: `${falls} ${plural(falls, 'chute', 'chutes', 'fr')}` }] : []),
    ...(open > 0 ? [{ en: `${open} ${plural(open, 'span', 'spans')} that stayed open`, fr: `${open} ${plural(open, 'travée restée ouverte', 'travées restées ouvertes', 'fr')}` }] : []),
  ]
  const went = away === 0 ? WENT.back : back === 0 ? WENT.away : WENT.both
  const unsettled = (['still', 'late', 'left'] as const).flatMap((end) => {
    const n = number((x) => x.went === null && x.end === end)
    return n > 0 ? [trBoth(NEITHER[end], { times: times(n) })] : []
  })
  const all = [trBoth(went, { after: joined(after, { en: ' and ', fr: ' et ' }), back: often(back), away: often(away) }), ...unsettled]
  return joined(all, { en: '; ', fr: ' ; ' }, '.')
}

const WENT = {
  back: { en: 'After {after}, went back to building {back}', fr: 'Après {after}, a repris l’ouvrage {back}' },
  away: { en: 'After {after}, went over to watering the willows {away}', fr: 'Après {after}, a choisi d’arroser les saules {away}' },
  both: { en: 'After {after}, went back to building {back} and over to watering the willows {away}', fr: 'Après {after}, a repris l’ouvrage {back} et choisi d’arroser les saules {away}' },
} satisfies Record<string, Text>

/** Where it was never settled which way somebody went. */
const NEITHER = {
  still: { en: '{times} nothing more was tried', fr: '{times}, plus rien n’a été tenté' },
  late: { en: '{times} the time was up first', fr: '{times}, le temps s’est écoulé avant' },
  left: { en: '{times} the visit ended there', fr: '{times}, la visite s’est arrêtée là' },
} satisfies Record<Exclude<Turn['end'], 'back'>, Text>

function joined(list: readonly Text[], by: Text, end = ''): Text {
  return { en: list.map((x) => x.en).join(by.en) + end, fr: list.map((x) => x.fr).join(by.fr) + end }
}

function sides(wide: number, of: number): Text {
  const where: Text = { en: `At ${of} ${plural(of, 'crack', 'cracks')} in the path`, fr: `Devant ${of} ${plural(of, 'fissure', 'fissures', 'fr')} du chemin` }
  const often = (n: number): Text => (n > 1 && n === of ? { en: 'every time', fr: 'à chaque fois' } : times(n))
  const narrow = of - wide
  return trBoth(narrow === 0 ? SIDES.wide : wide === 0 ? SIDES.narrow : SIDES.both, { where, wide: often(wide), narrow: often(narrow) })
}

const SIDES = {
  wide: { en: '{where}, took the wide side {wide}.', fr: '{where}, a choisi le côté large {wide}.' },
  narrow: { en: '{where}, took the narrow side {narrow}.', fr: '{where}, a choisi le côté étroit {narrow}.' },
  both: { en: '{where}, took the wide side {wide} and the narrow side {narrow}.', fr: '{where}, a choisi le côté large {wide} et le côté étroit {narrow}.' },
} satisfies Record<string, Text>

/** What somebody did when they came up out of the cloud, told by the fall that says most about the visit. */
function comingUp({ set, turns, over }: Seen, tone: Fact['tone']): Text | null {
  const scenes = COMING_UP[set]
  const falls = turns.filter((x) => x.level < 3 && x.went !== null)
  if (falls.length === 0) return null
  const away = falls.filter((x) => !x.went)
  if (tone !== 'strong' && away.length > 0) return away.some((x) => x.end !== 'back') ? scenes.stayed : scenes.later
  const several = (bay: number): boolean => falls.filter((x) => x.bay === bay).length > 1 && falls.every((x) => x.bay !== bay || x.went)
  if (over.some((done, bay) => done && several(bay))) return scenes.across
  const straight = falls.filter((x) => x.went && x.pots === 0)
  if (straight.length > 0) return straight.some((x) => x.level === 1 && x.gold > 0) ? scenes.farther : scenes.again
  return falls.some((x) => x.went) ? scenes.pause : null
}

function atTheCrack(ends: readonly boolean[]): Text {
  const turned = ends.findIndex((wide, i) => i > 0 && wide !== ends[i - 1])
  if (turned > 0) return ends[turned] ? CRACK.narrowThenWide : CRACK.wideThenNarrow
  return ends[0] ? CRACK.wide : CRACK.narrow
}

interface Scenes {
  /** The span was finished after more than one fall. */
  across: Text
  /** Down from farther out than ever before on this span, and back at once. */
  farther: Text
  /** Down as soon as before, and back at once. */
  again: Text
  /** A break first. */
  pause: Text
  /** To the willows, and there for the rest of the bay. */
  stayed: Text
  /** To the willows, and back to the span later on. */
  later: Text
}

const COMING_UP: Record<Seen['set'], Scenes> = {
  old: {
    across: {
      en: 'Piles have broken under you and dropped you into the cloud below. You carry the last gutter out and lay it into the trough on the rock, and water runs home past your shoes.',
      fr: 'Des pieux ont cassé sous vos pieds et vous ont fait tomber dans le nuage. Vous portez la dernière rigole jusqu’au rocher, vous la posez dans l’auge, et l’eau rentre en courant le long de vos chaussures.',
    },
    farther: {
      en: 'You are well out over the cloud when the pile under you breaks, and down you go. You wade to the stair, empty your shoes and take the next gutter on your shoulder.',
      fr: 'Vous êtes déjà loin du bord quand le pieu casse sous vos pieds, et vous tombez dans le nuage. Vous pataugez jusqu’à l’escalier, vous videz vos chaussures et vous prenez la rigole suivante sur l’épaule.',
    },
    again: {
      en: 'The pile breaks as soon as you stand on it, and you drop into the cloud. You wade to the stair, empty your shoes and take the next gutter on your shoulder.',
      fr: 'Le pieu casse dès que vous montez dessus, et vous tombez dans le nuage. Vous pataugez jusqu’à l’escalier, vous videz vos chaussures et vous prenez la rigole suivante sur l’épaule.',
    },
    pause: {
      en: 'You come up the stair with cloud in your shoes. You water a willow first. Then you take a gutter on your shoulder and go back out.',
      fr: 'Vous remontez l’escalier, du nuage plein les chaussures. Vous arrosez d’abord un saule. Puis vous prenez une rigole sur l’épaule et vous y retournez.',
    },
    stayed: {
      en: 'You come up the stair with cloud in your shoes. On one side lie the gutters, on the other stand the pots. You take a pot, and you water willows until the cloud comes over the rim.',
      fr: 'Vous remontez l’escalier, du nuage plein les chaussures. D’un côté il y a les rigoles, de l’autre les pots. Vous prenez un pot, et vous arrosez des saules jusqu’à ce que le nuage passe par-dessus le bord.',
    },
    later: {
      en: 'You come up the stair with cloud in your shoes and go over to the pots. You carry water to the willows for a while. Later you take a gutter on your shoulder again.',
      fr: 'Vous remontez l’escalier, du nuage plein les chaussures, et vous passez du côté des pots. Vous portez de l’eau aux saules pendant un moment. Plus tard, vous reprenez une rigole sur l’épaule.',
    },
  },
  leaning: {
    across: {
      en: 'Piles have leant over under you and tipped you into the cloud below. You carry the last gutter out and lay it into the trough on the rock, and water runs home past your shoes.',
      fr: 'Des pieux ont penché sous vos pieds et vous ont fait basculer dans le nuage. Vous portez la dernière rigole jusqu’au rocher, vous la posez dans l’auge, et l’eau rentre en courant le long de vos chaussures.',
    },
    farther: {
      en: 'You are well out over the cloud when the pile under you leans over and tips you in. You wade to the stair, fetch a rope and tie the pile back from the other side.',
      fr: 'Vous êtes déjà loin du bord quand le pieu penche sous vos pieds et vous fait basculer dans le nuage. Vous pataugez jusqu’à l’escalier, vous allez chercher une corde et vous retenez le pieu de l’autre côté.',
    },
    again: {
      en: 'The pile leans over as soon as you stand on it and tips you into the cloud. You wade to the stair, fetch a rope and tie the pile back from the other side.',
      fr: 'Le pieu penche dès que vous montez dessus et vous fait basculer dans le nuage. Vous pataugez jusqu’à l’escalier, vous allez chercher une corde et vous retenez le pieu de l’autre côté.',
    },
    pause: {
      en: 'You come up the stair with cloud in your shoes. You water a willow first. Then you fetch a rope, tie it to the pile that tipped you off, and step onto it again.',
      fr: 'Vous remontez l’escalier, du nuage plein les chaussures. Vous arrosez d’abord un saule. Puis vous allez chercher une corde, vous l’attachez au pieu qui vous a fait tomber et vous remontez dessus.',
    },
    stayed: {
      en: 'You come up the stair with cloud in your shoes. On one side lie the ropes, on the other stand the pots. You take a pot, and you water willows until the cloud comes over the rim.',
      fr: 'Vous remontez l’escalier, du nuage plein les chaussures. D’un côté il y a les cordes, de l’autre les pots. Vous prenez un pot, et vous arrosez des saules jusqu’à ce que le nuage passe par-dessus le bord.',
    },
    later: {
      en: 'You come up the stair with cloud in your shoes and go over to the pots. You carry water to the willows for a while. Later you fetch a rope for the pile that tipped you off.',
      fr: 'Vous remontez l’escalier, du nuage plein les chaussures, et vous passez du côté des pots. Vous portez de l’eau aux saules pendant un moment. Plus tard, vous allez chercher une corde pour le pieu qui vous a fait tomber.',
    },
  },
}

const CRACK = {
  wide: {
    en: 'A crack runs across the path, wide on one side and narrow on the other. Gutters lie ready at both. You carry yours to the wide side and lay it there.',
    fr: 'Une fissure coupe le chemin, large d’un côté, étroite de l’autre. Des rigoles attendent des deux côtés. Vous portez la vôtre du côté large et vous la posez là.',
  },
  narrow: {
    en: 'A crack runs across the path, wide on one side and narrow on the other. Gutters lie ready at both. You carry yours to the narrow side and lay it there.',
    fr: 'Une fissure coupe le chemin, large d’un côté, étroite de l’autre. Des rigoles attendent des deux côtés. Vous portez la vôtre du côté étroit et vous la posez là.',
  },
  wideThenNarrow: {
    en: 'A crack runs across the path, wide on one side and narrow on the other, with gutters ready at both. You lay yours on the wide side. At another crack like it you choose the narrow side.',
    fr: 'Une fissure coupe le chemin, large d’un côté, étroite de l’autre, et des rigoles attendent des deux côtés. Vous posez la vôtre du côté large. Devant une autre fissure du même genre, vous choisissez le côté étroit.',
  },
  narrowThenWide: {
    en: 'A crack runs across the path, wide on one side and narrow on the other, with gutters ready at both. You lay yours on the narrow side. At another crack like it you choose the wide side.',
    fr: 'Une fissure coupe le chemin, large d’un côté, étroite de l’autre, et des rigoles attendent des deux côtés. Vous posez la vôtre du côté étroit. Devant une autre fissure du même genre, vous choisissez le côté large.',
  },
} satisfies Record<string, Text>
