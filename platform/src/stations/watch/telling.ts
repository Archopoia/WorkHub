import type { Text } from '@/i18n/text'
import type { Fact } from '@/science/evidence'
import { toneOf } from '../common'
import { add, needsLamp, tally, type Counts, type Load, type Row, type Tally } from './loads'
import { ruleOf, type Rule } from './scene'
import type { Form } from './rules'

/** A load the light has left, in a part of the night that counts. */
export interface Seen {
  load: Load
  row: Row
  lit: boolean
}

const FACET = { steady: 'vigilance', close: 'precision', turn: 'flexibility' } as const satisfies Record<Counts, Fact['facet']>

/** Where a share is something to be proud of and where something to talk about. Look-alikes are hard for everybody. */
const TONES: Record<Counts, readonly [strong: number, open: number]> = { steady: [0.75, 0.45], close: [0.6, 0.3], turn: [0.75, 0.45] }

/** Steady watch is told over all loads, because that is what anybody would ask; the other two over their own. */
const belongs = (id: Counts) => ({ load }: Seen): boolean => id === 'steady' || load.counts === id

function sentence(id: Counts, { found, need, wrong, rest }: Tally): Text {
  if (id === 'steady')
    return {
      en: `Lit the lamp of ${found} of the ${need} loads that would not have got through, and of ${wrong} of the ${rest} others.`,
      fr: `A allumé la lampe de ${found} des ${need} charges qui ne seraient pas passées, et de ${wrong} des ${rest} autres.`,
    }
  if (id === 'close')
    return {
      en: `Lit ${found} of the ${need} loads that hardly showed what was wrong with them, and ${wrong} of the ${rest} that only looked like them.`,
      fr: `A éclairé ${found} des ${need} charges dont le défaut se voyait à peine, et ${wrong} des ${rest} qui leur ressemblaient seulement.`,
    }
  return {
    en: `After the change of rule lit ${found} of the ${need} loads that the new way stops, and ${wrong} of the ${rest} that only the old one breaks.`,
    fr: `Après le changement de règle, a éclairé ${found} des ${need} charges que le nouveau chemin arrête, et ${wrong} des ${rest} que seul l’ancien casse.`,
  }
}

const works = ({ load, lit }: Seen): boolean => lit === needsLamp(load)

/** The counted sentences of a visit, each with one load that really lay there and what became of its lamp. */
export function tell(form: Pick<Form, 'family' | 'second'>, seen: readonly Seen[]): Fact[] {
  const told = (['steady', 'close', 'turn'] as const).flatMap((id) => {
    const mine = seen.filter(belongs(id))
    const sum = tally()
    for (const { load, lit } of mine) add(sum, load, lit)
    if (sum.need === 0) return []
    const [strong, open] = TONES[id]
    return [{ id, sum, tone: toneOf(sum.found / sum.need - (sum.rest > 0 ? sum.wrong / sum.rest : 0), strong, open) }]
  })
  // Look-alikes tell the other side of the night: something that went wrong if the watch went well, and the other way round.
  const well = told.find(({ id }) => id === 'steady')?.tone !== 'open'
  return told.map(({ id, sum, tone }) => {
    const good = id === 'steady' ? well : id === 'close' ? !well : tone !== 'open'
    const own = seen.filter(({ load }) => load.counts === id && load.kind !== 'plain')
    const at = own.find((x) => works(x) === good) ?? own[0]
    const fact: Fact = { id: `watch.${id}`, facet: FACET[id], text: sentence(id, sum), tone, count: { hits: sum.found, of: sum.need } }
    return at ? { ...fact, moment: sceneOf(form, at) } : fact
  })
}

/** One load and its lamp, told to somebody who has never been there. */
function sceneOf(form: Pick<Form, 'family' | 'second'>, { load, row, lit }: Seen): Text {
  const before = row === 0 ? WALK : load.kind === 'old' ? LATER : AFTER[form.second]
  const what = load.kind === 'old' ? OLD[ruleOf(form, 0) === 'cords' ? 'cords' : 'nests'] : looks(ruleOf(form, row), load)
  const then = lit ? LIGHT : DARK
  return { en: `${before.en} ${what.en} ${then.en}`, fr: `${before.fr} ${what.fr} ${then.fr}` }
}

function looks(rule: Rule, { kind, sign }: Load): Text {
  const { both, faintly, first, second } = LOOKS[rule]
  return kind === 'clear' ? both : kind === 'sly' ? faintly : sign === 0 ? first : second
}

const WALK: Text = { en: 'At night you walk past sleeping pack animals with a lantern.', fr: 'La nuit, vous longez des bêtes de charge endormies, une lanterne avec vous.' }
const LATER: Text = { en: 'Since midnight the animals leave by another way, and the old rule no longer holds.', fr: 'Depuis minuit, les bêtes sortent par un autre chemin, et l’ancienne règle ne vaut plus.' }
const AFTER: Record<Form['second'], Text> = {
  gap: { en: 'Since midnight the animals leave through a gap as wide as one of them.', fr: 'Depuis minuit, les bêtes sortent par une fente large comme l’une d’elles.' },
  arch: { en: 'Since midnight the animals leave under a boulder that hangs low.', fr: 'Depuis minuit, les bêtes sortent sous un bloc de pierre qui pend assez bas.' },
}
const LIGHT: Text = { en: 'You light the small lamp on its saddle.', fr: 'Vous allumez la petite lampe de sa selle.' }
const DARK: Text = { en: 'The lantern moves on, and you leave the small lamp on its saddle unlit.', fr: 'La lanterne avance, et vous laissez éteinte la petite lampe de sa selle.' }

/** What a load of the second row looks like that only the stone would have minded. */
const OLD: Record<'cords' | 'nests', Text> = {
  cords: { en: 'One of them carries three jars, the biggest on top and no cord round them, which would have fallen on the old way.', fr: 'L’une d’elles porte trois jarres, la plus grosse en haut et sans ficelle, qui seraient tombées sur l’ancien chemin.' },
  nests: { en: 'One of them carries a round jar without any straw under it, which would have rolled off on the old way.', fr: 'L’une d’elles porte une jarre ronde, sans paille dessous, qui aurait roulé par terre sur l’ancien chemin.' },
}

const LOOKS: Record<Rule, { both: Text; faintly: Text; first: Text; second: Text }> = {
  cords: {
    both: { en: 'One of them carries three jars, the biggest on top, and no cord holds them.', fr: 'L’une d’elles porte trois jarres, la plus grosse en haut, sans la moindre ficelle.' },
    faintly: { en: 'One of them carries three jars. The one on top is a little bigger than the others, and no cord holds them.', fr: 'L’une d’elles porte trois jarres. Celle du haut est un peu plus grosse que les autres, et aucune ficelle ne les tient.' },
    first: { en: 'One of them carries three jars. The one on top is a little bigger than the others, and a cord holds them.', fr: 'L’une d’elles porte trois jarres. Celle du haut est un peu plus grosse que les autres, et une ficelle les tient.' },
    second: { en: 'One of them carries three jars. No cord holds them, and the biggest is at the bottom.', fr: 'L’une d’elles porte trois jarres. Aucune ficelle ne les tient, et la plus grosse est en bas.' },
  },
  nests: {
    both: { en: 'One of them carries a big round jar, and there is no straw under it to stop it from rolling.', fr: 'L’une d’elles porte une grosse jarre ronde, sans paille dessous pour l’empêcher de rouler.' },
    faintly: { en: 'One of them carries a small round jar, and there is no straw under it to stop it from rolling.', fr: 'L’une d’elles porte une petite jarre ronde, sans paille dessous pour l’empêcher de rouler.' },
    first: { en: 'One of them carries a small round jar, and it lies in a nest of straw.', fr: 'L’une d’elles porte une petite jarre ronde, posée dans un nid de paille.' },
    second: { en: 'One of them carries a small jar without any straw under it, and the jar stands on a flat foot.', fr: 'L’une d’elles porte une petite jarre sans paille dessous, et la jarre tient sur un pied plat.' },
  },
  gap: {
    both: { en: 'One of them has a long pole lying across its back, with a jar at each end.', fr: 'L’une d’elles a une longue perche posée en travers du dos, une jarre à chaque bout.' },
    faintly: { en: 'One of them has a pole lying across its back that sticks out a little too far on both sides.', fr: 'L’une d’elles a une perche posée en travers du dos, qui dépasse un peu trop des deux côtés.' },
    first: { en: 'One of them has a long pole on its back, and it lies lengthwise.', fr: 'L’une d’elles a une longue perche sur le dos, posée dans le sens de la longueur.' },
    second: { en: 'One of them has a pole lying across its back, and it is a short one.', fr: 'L’une d’elles a une perche posée en travers du dos, et elle est courte.' },
  },
  arch: {
    both: { en: 'One of them carries a jar with a very long neck, and the jar is standing upright.', fr: 'L’une d’elles porte une jarre au col très long, et la jarre est dressée.' },
    faintly: { en: 'One of them carries a jar that stands upright, and its neck is a little too long.', fr: 'L’une d’elles porte une jarre dressée, au col un peu trop long.' },
    first: { en: 'One of them carries a jar with a long neck, and the jar is lying down.', fr: 'L’une d’elles porte une jarre à long col, et la jarre est couchée.' },
    second: { en: 'One of them carries a jar that stands upright, and its neck is short.', fr: 'L’une d’elles porte une jarre dressée, au col court.' },
  },
}
