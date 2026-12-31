import { useEffect, useRef, useState, type ReactNode } from 'react'
import { trBoth, type Text } from '@/i18n/text'
import { useText } from '@/ui/hooks'
import { Act, Grid, Live, Says } from '@/ui/plain/parts'
import { PRACTICE_GOES } from '../common'
import type { PlainProps } from '../contract'
import { BREATH, type Where } from './layout'
import { ROPES, stands, tie, tread, untouched, type Lean, type Row, type Site, type Span, type Tried } from './piles'
import { BAYS, POTS, STEPS, type Action, type Bay, type Form, type State } from './rules'
import { climbed, costs, findsOf, LESSONS, potsFirst } from './scene'
import { CRACKS, ENDING, FIRST_BLOCK, GROVES, PEOPLE, PILES, PLACE, SAY, TOLD } from './story'

const T = {
  practice: { en: 'First a small one', fr: 'D’abord une petite' },
  unnoted: { en: 'Nothing is noted here yet.', fr: 'Ici, rien n’est encore noté.' },
  noted: { en: 'From here on, what you do is noted.', fr: 'À partir d’ici, ce que vous faites est noté.' },
  enough: { en: 'Plume puts the quill away: nothing is noted any more. The way across and the end of the story are still to come, if you like.', fr: 'Plume range sa plume : plus rien n’est noté. Il reste le passage et la fin de l’histoire, si vous en avez envie.' },
  curtain: { en: 'Give it the pot', fr: 'Lui donner le pot' },
  begin: { en: 'Walk on to the first span', fr: 'Aller à la première travée' },
  next: { en: 'Walk on to the next span', fr: 'Aller à la travée suivante' },
  bay: { en: 'Span {n} of {all}', fr: 'Travée {n} sur {all}' },
  crack: { en: 'The crack behind span {n}', fr: 'La fissure derrière la travée {n}' },
  known: { en: 'What is known of the piles', fr: 'Ce qu’on sait des pieux' },
  row: { en: 'Row', fr: 'Rangée' },
  state: { en: 'So far', fr: 'Jusqu’ici' },
  trough: { en: 'Trough', fr: 'Auge' },
  far: { en: 'Far side', fr: 'Autre bord' },
  beyond: { en: 'Not in reach yet.', fr: 'Pas encore à portée.' },
  inReach: { en: 'In reach.', fr: 'À portée.' },
  piles: { en: '{n} piles in reach.', fr: '{n} pieux à portée.' },
  untried: { en: 'Not tried yet.', fr: 'Pas encore essayé.' },
  bears: { en: '{which} bears.', fr: '{which} tient.' },
  gone: { en: 'Gone: {which}.', fr: 'Cassé : {which}.' },
  upright: { en: 'Stands.', fr: 'Droit.' },
  roped: { en: 'Stands, with {ropes} on the {side}.', fr: 'Droit, avec {ropes} à {side}.' },
  leans: { en: 'Leans to the {side}.', fr: 'Penche vers la {side}.' },
  leansRoped: { en: 'Leans to the {side}, with {ropes} on the other side.', fr: 'Penche vers la {side}, avec {ropes} de l’autre côté.' },
  drawn: { en: 'Drawn up by {ropes} on the {side}.', fr: 'Redressé par {ropes} à {side}.' },
  slack: { en: 'Slack on the {side}: {ropes}.', fr: 'Sans effet à {side} : {ropes}.' },
  one: { en: 'one rope', fr: 'une corde' },
  two: { en: 'two ropes', fr: 'deux cordes' },
  and: { en: '{a} and {b}', fr: '{a} et {b}' },
  dry: { en: '{n} steps of the stair are dry.', fr: '{n} marches de l’escalier sont au sec.' },
  dryOne: { en: 'One step of the stair is dry.', fr: 'Une marche de l’escalier est au sec.' },
  trees: { en: 'Willows that stand: {n} of {all}.', fr: 'Saules debout : {n} sur {all}.' },
  partly: { en: 'Pots at the foot of the next: {n} of 3.', fr: 'Pots au pied du suivant : {n} sur 3.' },
  now: { en: 'What you can do', fr: 'Ce que vous pouvez faire' },
  gutter: { en: 'Take a gutter', fr: 'Prendre une rigole' },
  rope: { en: 'Take a rope', fr: 'Prendre une corde' },
  pot: { en: 'Take a pot', fr: 'Prendre un pot' },
  last: { en: 'Lay the last gutter', fr: 'Poser la dernière rigole' },
  again: { en: 'Walk onto the pile again', fr: 'Remonter sur le pieu' },
  back: { en: 'Put it back', fr: 'La remettre à sa place' },
  which: { en: 'Which pile do you lay the gutter to?', fr: 'Vers quel pieu posez-vous la rigole ?' },
  side: { en: 'On which side do you tie the rope?', fr: 'De quel côté attachez-vous la corde ?' },
  onLeft: { en: 'On the left', fr: 'À gauche' },
  onRight: { en: 'On the right', fr: 'À droite' },
  sit: { en: 'Sit on the edge for a while', fr: 'S’asseoir un moment au bord' },
  insideWide: { en: 'Begin on the basin side, where it is wide', fr: 'Commencer côté bassin, là où c’est large' },
  insideNarrow: { en: 'Begin on the basin side, where it is narrow', fr: 'Commencer côté bassin, là où c’est étroit' },
  outsideWide: { en: 'Begin on the wall side, where it is wide', fr: 'Commencer côté mur, là où c’est large' },
  outsideNarrow: { en: 'Begin on the wall side, where it is narrow', fr: 'Commencer côté mur, là où c’est étroit' },
} satisfies Record<string, Text>

type Side = -1 | 1
const BOTH: readonly Side[] = [-1, 1]
const SIDES: Record<Side, Text> = { [-1]: { en: 'left', fr: 'gauche' }, 1: { en: 'right', fr: 'droite' } }

/** Piles in reach, from the left, where three or four of them stand. */
const ONES: Record<number, readonly Text[]> = {
  3: [{ en: 'the left one', fr: 'celui de gauche' }, { en: 'the middle one', fr: 'celui du milieu' }, { en: 'the right one', fr: 'celui de droite' }],
  4: [{ en: 'the far left one', fr: 'celui tout à gauche' }, { en: 'the left one', fr: 'celui de gauche' }, { en: 'the right one', fr: 'celui de droite' }, { en: 'the far right one', fr: 'celui tout à droite' }],
}
const NUMBERS: Record<number, Text> = { 2: { en: 'two', fr: 'deux' }, 3: { en: 'three', fr: 'trois' }, 4: { en: 'four', fr: 'quatre' }, 5: { en: 'five', fr: 'cinq' }, 6: { en: 'six', fr: 'six' }, 7: { en: 'seven', fr: 'sept' } }

const capital = (x: Text): Text => ({ en: x.en.charAt(0).toUpperCase() + x.en.slice(1), fr: x.fr.charAt(0).toUpperCase() + x.fr.slice(1) })
const joined = (list: readonly Text[]): Text => ({ en: list.map((x) => x.en).join(' '), fr: list.map((x) => x.fr).join(' ') })
const listed = (list: readonly Text[]): Text => list.slice(1).reduce((a, b) => trBoth(T.and, { a, b }), list[0] as Text)
const oneOf = (among: number, pile: number): Text => (ONES[among] as readonly Text[])[pile] as Text
const inWords = (n: number): Text => capital(NUMBERS[n] as Text)
const ropes = (n: number): Text => (n === 1 ? T.one : T.two)
const dry = (step: number): Text => (STEPS - step === 1 ? T.dryOne : trBoth(T.dry, { n: inWords(STEPS - step) }))

/** What anybody can see of a row from the last pile that holds. */
function seenOf(span: Span, site: Site, r: number): Text {
  if (r > site.gold) return T.beyond
  const { broken, left, right, leant } = site.rows[r] as Tried
  const holds = r < site.gold
  if (span.set === 'old') {
    const { reach, sound } = span.rows[r] as Row
    const gone = [...broken].sort((a, b) => a - b).map((i) => oneOf(reach.length, i))
    return joined([holds ? trBoth(T.bears, { which: capital(oneOf(reach.length, sound)) }) : trBoth(T.piles, { n: inWords(reach.length) }), ...(gone.length > 0 ? [trBoth(T.gone, { which: listed(gone) })] : [])])
  }
  if (!holds && leant < 0) return T.untried
  const { side } = span.rows[r] as Lean
  const [held, slack] = side > 0 ? [left, right] : [right, left]
  const pulls = { ropes: ropes(held), side: SIDES[side > 0 ? -1 : 1] }
  const stance = (): Text => {
    if (holds) return held > 0 ? trBoth(T.roped, pulls) : T.upright
    if (held > leant) return trBoth(T.drawn, pulls)
    return trBoth(held > 0 ? T.leansRoped : T.leans, { ropes: ropes(held), side: SIDES[side] })
  }
  return joined([stance(), ...(slack > 0 ? [trBoth(T.slack, { side: SIDES[side], ropes: ropes(slack) })] : [])])
}

/** What becomes of a pile under somebody's weight. */
function stoodOn(span: Span, before: Site, after: Site, pile: number | null): Text {
  const holds = after.gold > before.gold
  if (span.set === 'old') return trBoth(holds ? TOLD.bears : TOLD.breaks, { which: capital(oneOf((span.rows[before.gold] as Row).reach.length, pile as number)) })
  const fresh = (before.rows[before.gold] as Tried).leant < 0
  if (holds) return fresh ? TOLD.straight : TOLD.held
  return trBoth(fresh ? TOLD.leans : TOLD.leansAgain, { side: SIDES[(span.rows[before.gold] as Lean).side] })
}

/** One more rope on one side of the pile that leans, or null where no more fit. */
function roped(site: Site, side: Side): { left: number; right: number } | null {
  const { left, right } = site.rows[site.gold] as Tried
  const next = side < 0 ? { left: left + 1, right } : { left, right: right + 1 }
  return Math.max(next.left, next.right) > ROPES ? null : next
}

const draws = (span: Span, site: Site, side: Side): boolean => (span.rows[site.gold] as Lean).side !== side

/** Something a press has brought up. The button is gone, so the keyboard goes on from here. */
function Fresh({ children }: { children: ReactNode }): React.ReactElement {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => box.current?.focus({ preventScroll: true }), [])
  return (
    <div ref={box} tabIndex={-1}>
      {children}
    </div>
  )
}

/** Buttons that come and go. When the one just pressed is gone, the keyboard goes on from the box around them. */
function Choices({ label, children }: { label: Text; children: ReactNode }): React.ReactElement {
  const say = useText()
  const box = useRef<HTMLDivElement>(null)
  const pressed = useRef(false)
  useEffect(() => {
    if (pressed.current && document.activeElement === document.body) box.current?.focus({ preventScroll: true })
    pressed.current = false
  })
  return (
    <div ref={box} role="group" aria-label={say(label)} tabIndex={-1} onClick={() => (pressed.current = true)}>
      {children}
    </div>
  )
}

function Known({ span, site, end }: { span: Span; site: Site; end: Text }): React.ReactElement {
  const say = useText()
  return <Grid caption={T.known} head={[say(T.row), say(T.state)]} rows={[...span.rows.map((_, r) => [r + 1, say(seenOf(span, site, r))]), [say(end), say(stands(span, site) ? T.inReach : T.beyond)]]} />
}

interface Offer {
  label: Text
  onClick: () => void
  disabled?: boolean
}

/** What hands can do at a span, with whatever else there is to do beside it as its equal. */
function Hands({ span, site, stand, rope, last, beside, besideFirst = false }: { span: Span; site: Site; stand: (pile: number | null) => void; rope: (side: Side) => void; last: () => void; beside?: Offer; besideFirst?: boolean }): React.ReactElement {
  const say = useText()
  const [taken, setTaken] = useState<'gutter' | 'rope' | null>(null)
  const all = stands(span, site)
  const row = site.rows[site.gold]
  const leaning = span.set === 'leaning' && row !== undefined && row.leant >= 0
  const walks = leaning && tread(span, site, null) !== site
  // Where there is nothing else to turn to, the next thing is in one's hands already.
  const held = all ? null : (taken ?? (beside ? null : span.set === 'old' ? 'gutter' : leaning && !walks ? 'rope' : null))
  const lay = (offer: Offer): Offer => ({
    ...offer,
    onClick: () => {
      setTaken(null)
      offer.onClick()
    },
  })

  if (held) {
    const offers: Offer[] =
      span.set === 'old'
        ? (span.rows[site.gold]?.reach ?? []).flatMap((_, i, reach) => (row?.broken.includes(i) ? [] : [{ label: capital(oneOf(reach.length, i)), onClick: () => stand(i) }]))
        : BOTH.map((side) => ({ label: side < 0 ? T.onLeft : T.onRight, onClick: () => rope(side), disabled: roped(site, side) === null }))
    const question = held === 'gutter' ? T.which : T.side
    return (
      <Choices label={question}>
        <p>{say(question)}</p>
        {offers.map(lay).map((o) => (
          <Act key={o.label.en} {...o} />
        ))}
        {beside && <Act label={T.back} onClick={() => setTaken(null)} />}
      </Choices>
    )
  }
  const work: Offer[] = all
    ? [{ label: T.last, onClick: last }]
    : leaning
      ? [...(walks ? [{ label: T.again, onClick: () => stand(null) }] : []), { label: T.rope, onClick: () => setTaken('rope'), disabled: BOTH.every((side) => roped(site, side) === null) }]
      : [{ label: T.gutter, onClick: () => (span.set === 'old' ? setTaken('gutter') : stand(null)) }]
  const offers = beside ? (besideFirst ? [beside, ...work] : [...work, beside]) : work
  return (
    <Choices label={T.now}>
      {offers.map((o) => (
        <Act key={o.label.en} {...o} />
      ))}
    </Choices>
  )
}

/** A crack, crossed pile by pile. Nothing of it is noted, so it keeps its own books. After so many goes others lay the rest. */
function Crossing({ span, goes, onAcross, children }: { span: Span; goes: number; onAcross?: (helped: boolean) => void; children: ReactNode }): React.ReactElement {
  const [site, setSite] = useState(() => untouched(span))
  const [heard, setHeard] = useState<Text | null>(null)
  const [across, setAcross] = useState(false)
  const spent = useRef(0)
  const end = (told: readonly Text[], helped: boolean): void => {
    setHeard(joined(told))
    setAcross(true)
    onAcross?.(helped)
  }
  /** A go that has brought nobody any farther. */
  const missed = (told: readonly Text[]): void => {
    spent.current++
    if (spent.current >= goes) end([...told, CRACKS.rest], true)
    else setHeard(joined(told))
  }
  const stand = (pile: number | null): void => {
    const next = tread(span, site, pile)
    if (next === site) return
    setSite(next)
    const told = stoodOn(span, site, next, pile)
    if (next.gold > site.gold) setHeard(told)
    else missed([told, TOLD.upHere])
  }
  const rope = (side: Side): void => {
    const next = roped(site, side)
    if (!next) return
    setSite(tie(span, site, next.left, next.right))
    if (draws(span, site, side)) setHeard(trBoth(TOLD.drawn, { side: SIDES[side] }))
    else missed([trBoth(TOLD.slack, { side: SIDES[side] })])
  }
  return (
    <>
      {!across && <Known span={span} site={site} end={T.far} />}
      <Live>{heard}</Live>
      {across ? <Fresh>{children}</Fresh> : <Hands span={span} site={site} stand={stand} rope={rope} last={() => end([CRACKS.across], false)} />}
    </>
  )
}

/** The first block: a pot for one willow, and a small crack to cross. Nobody walks on without both. */
function Practice({ form, proven, onDone }: { form: Form; proven: (ok: boolean) => void; onDone: () => void }): React.ReactElement {
  const say = useText()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Says who={PEOPLE.hook}>{[SAY.hush, SAY.drink, SAY.small, SAY.either]}</Says>
      <p>{say(FIRST_BLOCK.curtain)}</p>
      {!open && <Act primary label={T.curtain} onClick={() => setOpen(true)} />}
      {open && (
        <Fresh>
          <p>{say(FIRST_BLOCK.risen)}</p>
          <p>{say((PILES[form.family] as (typeof PILES)[number]).hook)}</p>
          <Crossing span={LESSONS[form.family].yours} goes={PRACTICE_GOES} onAcross={(helped) => proven(!helped)}>
            <p>{say(FIRST_BLOCK.tub)}</p>
            <p>{say(FIRST_BLOCK.breath)}</p>
            <Act primary label={T.begin} onClick={onDone} />
          </Crossing>
        </Fresh>
      )}
    </>
  )
}

/** One bay, from the first dry step to the last. Every act takes its time, and the cloud climbs meanwhile. */
function Grove({ form, state, seed, act, onClosed }: { form: Form; state: State; seed: number; act: (a: Action) => State; onClosed: (told: Text) => void }): React.ReactElement {
  const say = useText()
  const [heard, setHeard] = useState<readonly Text[]>([])
  const now = useRef<{ spent: number; where: Where }>({ spent: 0, where: 'landing' })
  const { span } = form.bays[state.bay] as Bay
  const { site } = state
  const pots = state.logs[state.bay]?.pots ?? 0

  const passes = (after: State, seconds: number, where: Where, told: readonly Text[]): void => {
    const { spent } = now.current
    now.current = { spent: spent + seconds, where }
    let s = after
    for (let i = climbed(spent, spent + seconds); i > 0; i--) s = act({ do: 'rise' })
    if (s.at === 'bay') setHeard(told)
    else onClosed(joined([...told, TOLD.closes, ...(state.logs.slice(0, state.bay).every((log) => log.over) ? [TOLD.belt] : [])]))
  }
  const does = (a: Action, told: (after: State) => readonly Text[]): void => {
    const after = act(a)
    if (after === state) return
    const { seconds, where } = costs(form, state, a, after, now.current.where)
    passes(after, seconds, where, told(after))
  }
  const stand = (pile: number | null): void =>
    does({ do: 'stand', pile }, ({ site: after }) => {
      const onwards = stands(span, after) ? TOLD.trough : TOLD.slides
      return [stoodOn(span, site, after, pile), after.gold > site.gold ? onwards : TOLD.up]
    })
  const rope = (side: Side): void => {
    const next = roped(site, side)
    if (next) does({ do: 'rope', ...next }, () => [trBoth(draws(span, site, side) ? TOLD.drawn : TOLD.slack, { side: SIDES[side] })])
  }
  const pot = (): void => does({ do: 'pot' }, () => [[TOLD.third, TOLD.twoThirds, trBoth(TOLD.tree, { find: findsOf(seed, state.bay)[Math.floor(pots / 3)] as Text })][pots % 3] as Text])
  const last = (): void => {
    act({ do: 'over' })
    onClosed(TOLD.water)
  }
  return (
    <>
      <Known span={span} site={site} end={T.trough} />
      <p>{say(joined([trBoth(T.trees, { n: Math.floor(pots / 3), all: POTS / 3 }), ...(pots % 3 > 0 ? [trBoth(T.partly, { n: pots % 3 })] : [])]))}</p>
      <Live>{joined([...heard, dry(state.step)])}</Live>
      <Hands span={span} site={site} stand={stand} rope={rope} last={last} beside={{ label: T.pot, onClick: pot, disabled: pots === POTS }} besideFirst={potsFirst(seed, state.bay)} />
      <Act label={T.sit} onClick={() => passes(state, BREATH, now.current.where, [TOLD.sits])} />
    </>
  )
}

/** The path is split behind every bay. Which end somebody begins at is noted, and how they get across is not. */
function Crack({ form, crack, wide, closing, act, onChoose }: { form: Form; crack: number; wide: boolean | null; closing: Text | null; act: (a: Action) => State; onChoose: (wide: boolean) => void }): React.ReactElement {
  const say = useText()
  const { wideInside, ...ways } = form.cracks[crack] as Form['cracks'][number]
  const last = crack === BAYS - 1
  const choose = (at: boolean): void => {
    act({ do: 'end', wide: at })
    onChoose(at)
  }
  return (
    <>
      {closing && <p>{say(closing)}</p>}
      <Says who={PEOPLE.both}>{SAY.turned}</Says>
      <p>{say(CRACKS.split)}</p>
      <p>{say((CRACKS.ends[form.family] as (typeof CRACKS.ends)[number])[wideInside ? 'inside' : 'outside'])}</p>
      {crack === 0 && <p>{say(CRACKS.table)}</p>}
      {wide === null ? (
        <Choices label={T.now}>
          <Act label={wideInside ? T.insideWide : T.insideNarrow} onClick={() => choose(wideInside)} />
          <Act label={wideInside ? T.outsideNarrow : T.outsideWide} onClick={() => choose(!wideInside)} />
        </Choices>
      ) : (
        <Fresh>
          {last && <p>{say(T.enough)}</p>}
          <p>{say(CRACKS.brought)}</p>
          <Crossing span={wide ? ways.wide : ways.narrow} goes={2}>
            {last ? ENDING.map((x) => <p key={x.en}>{say(x)}</p>) : <Act primary label={T.next} onClick={() => act({ do: 'arrive' })} />}
          </Crossing>
        </Fresh>
      )}
    </>
  )
}

/** The place as a page: the same spans, willows and cracks, worked with buttons and told in words. */
export function Plain({ form, state, act, tale, known, proven }: PlainProps<Form, State, Action>): React.ReactElement {
  const say = useText()
  const [closing, setClosing] = useState<Text | null>(null)
  const [chosen, setChosen] = useState<{ crack: number; wide: boolean } | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  /** The crack one stands at or is crossing. */
  const crack = state.at === 'crack' ? state.bay : state.at === 'bay' ? null : (chosen?.crack ?? null)
  const place = crack !== null ? 2 * crack + 1 : state.at === 'bay' ? 2 * state.bay : -1
  const first = useRef(place)
  useEffect(() => {
    if (first.current === place) return
    first.current = place
    heading.current?.focus()
  }, [place])

  if (place < 0) {
    return (
      <>
        {!known && [PLACE.cloud, PLACE.help].map((x) => <p key={x.en}>{say(x)}</p>)}
        <p>{say((PILES[form.family] as (typeof PILES)[number]).how)}</p>
        <p>{say(PLACE.breath)}</p>
        {known ? (
          <>
            <Says who={PEOPLE.hook}>{SAY.again}</Says>
            <Act primary label={T.begin} onClick={() => act({ do: 'arrive' })} />
          </>
        ) : (
          <>
            <h2>{say(T.practice)}</h2>
            <p>{say(T.unnoted)}</p>
            <Practice form={form} proven={proven} onDone={() => act({ do: 'arrive' })} />
          </>
        )}
      </>
    )
  }
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {say(crack !== null ? trBoth(T.crack, { n: crack + 1 }) : trBoth(T.bay, { n: state.bay + 1, all: BAYS }))}
      </h2>
      {crack !== null ? (
        <Crack key={place} form={form} crack={crack} wide={chosen?.crack === crack ? chosen.wide : null} closing={closing} act={act} onChoose={(wide) => setChosen({ crack, wide })} />
      ) : (
        <>
          {state.bay === 0 && <p>{say(T.noted)}</p>}
          <p>{say(GROVES[state.bay] as Text)}</p>
          <Grove key={place} form={form} state={state} seed={tale.seed} act={act} onClosed={setClosing} />
        </>
      )}
    </>
  )
}
