import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { trBoth, type Text } from '@/i18n/text'
import { useText } from '@/ui/hooks'
import { Act, Grid, Live, Says } from '@/ui/plain/parts'
import type { PlainProps } from '../contract'
import { sideOf } from './layout'
import { actOn, arrive, isUp, type Action, type Camp, type Form, type Hat, type Part, type State } from './rules'
import { betweenBowls, leastOf, practiceOf, type Round } from './scene'
import { bare, BASKETS, BOWLS, capital, CLIMBING, full, GOODS, named, numbered, ofThe, PEOPLE, PULLS, RAISED, SAY, SIDES, type Words } from './story'
import './hats.css'

const T = {
  camp: {
    en: 'A sock lies on the stairs, and higher up noodles hang in a hedge. At the top ten striped hats, each big enough to hide under, stand in a ring round a new well. Under them is everything the camp lives on. A round cloth lies over the well, and nine people sit on its edge with their backs to a little wind, the way one ignores a child who wants to play.',
    fr: 'Une chaussette traîne sur l’escalier ; plus haut, des nouilles pendent dans une haie. Tout en haut, dix chapeaux rayés, assez grands pour qu’on s’y cache, forment un cercle autour d’un puits tout neuf. Dessous, il y a tout ce dont vit le campement. Une toile ronde recouvre le puits, et neuf personnes sont assises au bord, le dos tourné à un petit vent, comme on ignore un enfant qui veut jouer.',
  },
  winds: {
    en: 'Whenever somebody pulls at a rope, the little wind jumps on the cloth, once. When nobody pulls, it sits still. The big red wind goes round the camp on this page: nothing moves until you pull, from the first bowl to the last.',
    fr: 'Chaque fois que quelqu’un tire sur une corde, le petit vent saute sur la toile, une fois. Quand personne ne tire, il reste assis. Le grand vent rouge, lui, contourne le campement sur cette page : du premier bol au dernier, rien ne bouge tant que vous ne tirez pas.',
  },
  practice: { en: 'To practise', fr: 'Pour s’exercer' },
  unnoted: { en: 'Nothing is noted here yet.', fr: 'Ici, rien n’est encore noté.' },
  one: { en: 'One hat', fr: 'Un chapeau' },
  several: { en: 'Several at once', fr: 'Plusieurs à la fois' },
  others: { en: 'Several others', fr: 'Plusieurs autres' },
  turn: { en: 'Sponge has a turn', fr: 'Au tour d’Éponge' },
  again: { en: 'Two new rounds', fr: 'Deux nouveaux tours' },
  free: { en: 'The free place', fr: 'La place libre' },
  begin: { en: 'Go and sit down there', fr: 'Aller s’y asseoir' },
  bowl: { en: 'Bowl {n} of {all}', fr: 'Bol {n} sur {all}' },
  herd: {
    en: 'At the edge of the cloth your herd has lain down and left room for one.',
    fr: 'Au bord de la toile, vos bêtes se sont couchées en laissant une place.',
  },
  bowlFirst: {
    en: 'You sit down among your animals, and somebody hands you a bowl. Nothing happens, and it is pleasant. When the bowl is empty, hats come up.',
    fr: 'Vous vous asseyez au milieu de vos bêtes, et on vous tend un bol. Il ne se passe rien, et c’est agréable. Quand le bol est vide, des chapeaux se lèvent.',
  },
  noted: { en: 'From here on, what you do is noted.', fr: 'À partir d’ici, ce que vous faites est noté.' },
  over: {
    en: 'No hat is up any more. The little wind falls asleep and snores sand. People stand up, shake out their trousers, pick the hedge clean and hang the ropes back on their pegs.',
    fr: 'Plus aucun chapeau n’est levé. Le petit vent s’endort et ronfle du sable. Les gens se redressent, secouent leur pantalon, vont cueillir ce qui pend dans la haie et raccrochent les cordes à leurs piquets.',
  },
  bowlNext: { en: 'Then everybody sits down again, and somebody hands you a full bowl.', fr: 'Puis tout le monde se rassoit, et on vous tend un bol plein.' },
  empty: { en: 'Empty the bowl', fr: 'Vider le bol' },
  ring: { en: 'The camp', fr: 'Le campement' },
  how: { en: 'How to read the table', fr: 'Comment lire le tableau' },
  hats: { en: 'Hats that have come up', fr: 'Les chapeaux qui se sont levés' },
  hat: { en: 'Hat', fr: 'Chapeau' },
  baskets: { en: 'Baskets', fr: 'Paniers' },
  rope: { en: 'Rope', fr: 'Corde' },
  take: { en: 'Take', fr: 'Saisir' },
  takeWhat: { en: 'the rope of {the}', fr: 'la corde {the}' },
  pull: { en: 'Pull', fr: 'Tirer' },
  pullWhat: { en: 'at the rope of {the}', fr: 'sur la corde {the}' },
  isNew: { en: 'new', fr: 'nouveau' },
  begun: { en: '{n} to go', fr: 'encore {n}' },
  sits: { en: 'sits', fr: 'posé' },
  flown: { en: 'flown off', fr: 'envolé' },
  none: { en: '–', fr: '–' },
  took: { en: '{side} you take the rope of {the}. It is {n} away from its peg.', fr: '{side}, vous saisissez la corde {the}. Elle est à {n} du piquet.' },
  toGo: { en: '{what}: {n} to go.', fr: '{what} : encore {n}.' },
  down: { en: '{what}: the hat sits.', fr: '{what} : le chapeau est posé.' },
  cameUp: { en: 'New: {list}.', fr: 'En plus : {list}.' },
  fresh: { en: '{what} ({baskets}, {needs})', fr: '{what} ({baskets}, {needs})' },
  flew: { en: '{what} ({baskets})', fr: '{what} ({baskets})' },
  quiet: { en: 'Quiet', fr: 'Le calme' },
  end: { en: 'No hat is up any more. Nobody else gets up either.', fr: 'Plus aucun chapeau n’est levé. Personne ne se lève non plus.' },
  water: {
    en: 'Then, without any wind, the cloth swells from below. Everybody thinks the little one has got under it after all, and sits down harder. The cloth lifts nine people, six animals and you. Sponge pulls up the edge to scold it, and it is water.',
    fr: 'Alors, sans le moindre vent, la toile se gonfle par en dessous. Tout le monde pense que le petit a fini par s’y glisser, et s’assoit de tout son poids. La toile soulève neuf personnes, six bêtes et vous. Éponge relève le bord pour le gronder, et c’est de l’eau.',
  },
  turning: {
    en: 'It runs along the lane that you have trodden round the camp until both ends meet. All ten hats come off, wherever they were, land upside down on the water and turn there. After all that time of keeping them on, nobody minds.',
    fr: 'Elle court dans le sentier que vos pas ont tracé autour du campement, jusqu’à ce que les deux bouts se rejoignent. Les dix chapeaux s’envolent, où qu’ils soient, se posent à l’envers sur l’eau et se mettent à tourner. On les a pourtant retenus tout ce temps, et personne n’y trouve à redire.',
  },
} satisfies Record<string, Text>

const wordsOf = (climbing: boolean): Words => (climbing ? CLIMBING : RAISED)
const goodsOf = (part: Part, hat: number): Text => GOODS[(part.hats[hat] as Hat).goods] as Text
const listed = (list: readonly Text[]): Text => ({ en: list.map((x) => x.en).join(', '), fr: list.map((x) => x.fr).join(', ') })
const spoken = (list: readonly Text[]): Text => ({ en: list.map((x) => x.en).join(' '), fr: list.map((x) => x.fr).join(' ') })

/** What there is to see after somebody has taken a rope, or pulled at the one they hold. */
function told(climbing: boolean, part: Part, before: Camp, after: Camp, a: Action): Text | null {
  if (a.do === 'take') return trBoth(T.took, { side: capital(SIDES[sideOf(a.hat)]), the: ofThe(goodsOf(part, a.hat)), n: numbered(after.halts[a.hat] as number, PULLS) })
  const hat = before.hands
  if (hat === null) return null
  const words = wordsOf(climbing)
  const own = named(goodsOf(part, hat))
  const all = part.hats.map((x, i) => ({ i, at: x.at, needs: x.joints ?? x.halts, count: x.baskets, what: bare(goodsOf(part, i)), baskets: numbered(x.baskets, BASKETS) }))
  const fresh = all.filter(({ i, at }) => at > before.jolts && isUp(part, after, i))
  const gone = all.filter(({ i }) => (climbing ? after.flown[i] && !before.flown[i] : isUp(part, before, i)))
  const what = climbing ? listed(gone.map((x) => trBoth(T.flew, { what: x.what, baskets: x.baskets }))) : numbered(gone.reduce((sum, x) => sum + x.count, 0), BOWLS)
  return spoken([
    after.hands === null ? trBoth(T.down, { what: own }) : trBoth(T.toGo, { what: own, n: numbered(after.halts[hat] as number, PULLS) }),
    ...(fresh.length > 0 ? [trBoth(T.cameUp, { list: listed(fresh.map((x) => trBoth(T.fresh, { what: x.what, baskets: x.baskets, needs: numbered(x.needs, words.needs) }))) })] : []),
    ...(gone.length > 0 ? [trBoth(words.gone, { what })] : []),
  ])
}

/** A button in the table. Its row shows which hat it is about, so the visible word is short; the rest is read out all the same. */
function OnRope({ label, about, primary, onClick }: { label: Text; about: Text; primary: boolean; onClick: () => void }): React.ReactElement {
  const say = useText()
  return (
    <button type="button" className={primary ? 'act primary' : 'act'} onClick={onClick}>
      {say(label)}
      <span className="visually-hidden"> {say(about)}</span>
    </button>
  )
}

/** One hat in the table: what it is called, what stands under it, how much work it is or how long it has, and its rope. */
function rowOf(say: (text: Text) => string, climbing: boolean, part: Part, camp: Camp, i: number, act: (a: Action) => void): React.ReactNode[] {
  const { at, baskets, halts: most } = part.hats[i] as Hat
  const the = ofThe(goodsOf(part, i))
  const halts = camp.halts[i] as number
  const isHeld = camp.hands === i
  const name = say(named(goodsOf(part, i)))
  if (!isUp(part, camp, i)) return [name, say(T.none), say(T.none), say(camp.flown[i] ? T.flown : T.sits)]
  return [
    <>
      {name}
      {at > 0 && at === camp.jolts && <small>{say(T.isNew)}</small>}
      {climbing && halts < most && <small>{say(trBoth(T.begun, { n: halts }))}</small>}
    </>,
    baskets,
    climbing ? camp.joints[i] : halts,
    <OnRope label={isHeld ? T.pull : T.take} about={trBoth(isHeld ? T.pullWhat : T.takeWhat, { the })} primary={isHeld} onClick={() => act(isHeld ? { do: 'halt' } : { do: 'take', hat: i, pace: null })} />,
  ]
}

interface RingProps {
  climbing: boolean
  part: Part
  camp: Camp
  play: (a: Action) => Camp
  /** Takes the focus when it appears. */
  opens?: boolean
  /** The page has just said how the table is read. */
  isExplained?: boolean
}

/** The hats of one part, from the first that comes up to the last. The practice is worked in the same way as the others. */
function Ring({ climbing, part, camp, play, opens = false, isExplained = false }: RingProps): React.ReactElement {
  const say = useText()
  const words = wordsOf(climbing)
  const [heard, setHeard] = useState<Text | null>(null)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (opens) box.current?.focus()
  }, [opens])
  const act = (a: Action): void => {
    const after = play(a)
    setHeard(told(climbing, part, camp, after, a))
    // Once a hat sits, the button that has just been pressed is gone.
    if (camp.hands !== null && after.hands === null) box.current?.focus({ preventScroll: true })
  }
  // A hat keeps its row until the part is over, so that no button ever moves under a finger.
  const seen = part.hats.flatMap(({ halts, at }, i) => (halts > 0 && at <= camp.jolts ? [{ i, at }] : [])).toSorted((a, b) => a.at - b.at)
  return (
    <div ref={box} className="hats" role="group" aria-label={say(T.ring)} tabIndex={-1}>
      <p>{say(words.jolt)}</p>
      <Grid caption={T.hats} head={[say(T.hat), say(T.baskets), say(words.need), say(T.rope)]} rows={seen.map(({ i }) => rowOf(say, climbing, part, camp, i, act))} />
      {/* Below the table, because it grows and shrinks. */}
      <Live>{heard}</Live>
      {!isExplained && (
        <details>
          <summary>{say(T.how)}</summary>
          <p>{say(words.table)}</p>
        </details>
      )}
    </div>
  )
}

/** A heading takes the focus when its part begins, except where the page starts. */
function Heading({ level: Level = 'h2', first = false, children }: { level?: 'h2' | 'h3'; first?: boolean; children: Text }): React.ReactElement {
  const say = useText()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!first) heading.current?.focus()
  }, [first])
  return (
    <Level ref={heading} tabIndex={-1}>
      {say(children)}
    </Level>
  )
}

/** In the practice nobody empties a bowl: hats come up as soon as those before them sit. */
const opened = (parts: readonly Part[], s: State): State => actOn(parts, s, { do: 'start', wind: false })

/** The rounds nobody notes: one hat, then up to three goes of two rounds each, until somebody has shown that they know what is asked. */
function Practice({ climbing, seed, proven, onDone }: { climbing: boolean; seed: number; proven: (ok: boolean) => void; onDone: () => void }): React.ReactElement {
  const say = useText()
  const words = wordsOf(climbing)
  const { shown, first, goes } = useMemo(() => practiceOf(climbing, seed), [climbing, seed])
  const roundsOf = (go: number): readonly Round[] => [...(go === 0 ? [first] : []), ...(goes[go] ?? [])]
  const fresh = (go: number): State => {
    const parts = roundsOf(go).map((x) => x.part)
    return opened(parts, arrive(parts))
  }
  const [go, setGo] = useState(0)
  const [state, setState] = useState(() => fresh(0))
  const rounds = roundsOf(go)
  const isLast = go === goes.length - 1

  /** The round before the one at which somebody is now, if it could have been done with less lost. */
  const wrong = (s: State): Round | null => {
    const [round, camp] = [rounds[s.at - 1], s.camps[s.at - 1]]
    return round && round !== first && camp && camp.lost > leastOf(round) ? round : null
  }
  const play = (a: Action): Camp => {
    const parts = rounds.map((x) => x.part)
    const next = opened(parts, actOn(parts, state, a))
    setState(next)
    if (next.at > state.at && wrong(next) && isLast) proven(false)
    if (next.at === rounds.length && !wrong(next)) proven(true)
    return next.camps[state.at] as Camp
  }
  const goOn = (): void => {
    setGo(go + 1)
    setState(fresh(go + 1))
  }

  const slip = wrong(state)
  if (slip) {
    const [a, b, c] = slip.order.map((hat) => goodsOf(slip.part, hat)) as [Text, Text, Text]
    const which = slip === rounds.at(-1) ? 1 : 0
    return (
      <>
        <Heading key={`turn${go}`}>{T.turn}</Heading>
        <Says who={PEOPLE.sponge}>{[trBoth(words.again[which], { yours: (state.camps[state.at - 1] as Camp).lost, a, b, c, least: leastOf(slip) }), ...(isLast ? [SAY.enough] : [])]}</Says>
        <Act primary label={isLast ? T.begin : T.again} onClick={isLast ? onDone : goOn} />
      </>
    )
  }
  const round = rounds[state.at]
  if (!round)
    return (
      <>
        <Heading>{T.free}</Heading>
        <Says who={PEOPLE.sponge}>{SAY.back}</Says>
        <p>{say(T.herd)}</p>
        <Act primary label={T.begin} onClick={onDone} />
      </>
    )
  const isFirst = round === first
  const isSecond = round === rounds.at(-1)
  return (
    <Fragment key={`${go}.${state.at}`}>
      {isFirst && (
        <>
          <p>{say(T.camp)}</p>
          <p>{say(T.winds)}</p>
        </>
      )}
      <h2>{say(T.practice)}</h2>
      {isFirst && (
        <>
          <p>{say(T.unnoted)}</p>
          <Says who={PEOPLE.sponge}>{[SAY.daylight, ...words.shows.map((line) => trBoth(line, { a: full(goodsOf(shown.part, shown.order[0] as number)), b: full(goodsOf(shown.part, shown.order[1] as number)) })), SAY.hands]}</Says>
        </>
      )}
      <Heading level="h3" first={isFirst}>
        {isFirst ? T.one : isSecond ? T.others : T.several}
      </Heading>
      {isFirst && <p>{say(words.table)}</p>}
      {!isSecond && <Says who={PEOPLE.sponge}>{isFirst ? SAY.yours : SAY.several}</Says>}
      <Ring climbing={climbing} part={round.part} camp={state.camps[state.at] as Camp} play={play} isExplained={isFirst} />
    </Fragment>
  )
}

/** What happens between two bowls, and before the first. */
function Sit({ form, at, seed, known, onEmpty }: { form: Form; at: number; seed: number; known: boolean; onEmpty: () => void }): React.ReactElement {
  const say = useText()
  const talk = useMemo(() => betweenBowls(seed), [seed])
  const { who, line } = talk[(at + talk.length - 1) % talk.length] as (typeof talk)[number]
  return (
    <>
      {at > 0 ? (
        <>
          <p>{say(T.over)}</p>
          <Says who={who}>{line}</Says>
          <p>{say(T.bowlNext)}</p>
        </>
      ) : (
        <>
          {known && (
            <>
              <p>{say(T.winds)}</p>
              <p>{say(wordsOf(form.climbing).table)}</p>
              <Says who={PEOPLE.sponge}>{SAY.asAlways}</Says>
            </>
          )}
          <p>{say(T.bowlFirst)}</p>
          <p>{say(T.noted)}</p>
        </>
      )}
      <Act primary label={T.empty} onClick={onEmpty} />
    </>
  )
}

/** The camp of hats as a page: the same hats, taken with buttons and read from a table, always in still air. */
export function Plain({ form, state, act, tale, known, proven }: PlainProps<Form, State, Action>): React.ReactElement {
  const say = useText()
  const [practising, setPractising] = useState(!known)
  const { climbing, parts } = form
  if (practising) return <Practice climbing={climbing} seed={tale.seed} proven={proven} onDone={() => setPractising(false)} />
  const [part, camp] = [parts[state.at], state.camps[state.at]]
  if (!part || !camp)
    return (
      <>
        <Heading>{T.quiet}</Heading>
        <p>{say(T.end)}</p>
        <Says who={PEOPLE.sponge}>{SAY.listen}</Says>
        <p>{say(T.water)}</p>
        <p>{say(T.turning)}</p>
        <Says who={PEOPLE.sponge}>{SAY.liked}</Says>
      </>
    )
  return (
    <>
      <Heading key={state.at} first={known && state.at === 0}>
        {trBoth(T.bowl, { n: state.at + 1, all: parts.length })}
      </Heading>
      {camp.wind === null ? (
        <Sit form={form} at={state.at} seed={tale.seed} known={known} onEmpty={() => act({ do: 'start', wind: false })} />
      ) : (
        <Ring opens climbing={climbing} part={part} camp={camp} play={(a) => act(a).camps[state.at] as Camp} />
      )}
    </>
  )
}
