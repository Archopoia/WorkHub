import { useEffect, useRef, useState, type RefObject } from 'react'
import { same, trBoth, type Text } from '@/i18n/text'
import { useText } from '@/ui/hooks'
import { Act, Grid, Live, Pills, Says } from '@/ui/plain/parts'
import { PRACTICE_GOES } from '../common'
import type { PlainProps } from '../contract'
import { flow, guestsIn, hangs, HOLLOWS, LAST, morning, mouths, right, RIPENS, seated, start, type Life, type Look } from './moons'
import type { Action, Form, LifeLog, State } from './rules'
import { FULL, guestsAt, lessonOf, passes, roadOf, sitting } from './scene'
import { BASKET, BROOMS, GUEST_RULE, LIVES, RESTS, RULE, SAY, THINGS, YEARS } from './story'

const T = {
  practice: { en: 'Practice', fr: 'Entraînement' },
  yours: { en: 'Your turn', fr: 'À vous' },
  unnoted: { en: 'Nothing is noted here yet.', fr: 'Ici, rien n’est encore noté.' },
  noted: { en: 'From here on, what you do is noted.', fr: 'À partir d’ici, ce que vous faites est noté.' },
  heap: {
    en: 'Three melons hang high up on the plait. Under them stands a heap of stools, with somebody on top who does not dare to stand up. Beside it waits a goat, who has time.',
    fr: 'Trois melons pendent tout en haut de la tresse. Dessous, un tas de tabourets, et au sommet quelqu’un qui n’ose pas se mettre debout. À côté attend une chèvre, qui a tout son temps.',
  },
  keeper: {
    en: 'At the bare row stands an old man in a straw hat, with a barrow. On the barrow is a basket as big as a bath, and in the basket a child with both arms full of small plants. Whoever looks after this barrow is called Basket.',
    fr: 'Au bord du rang nu, un vieil homme au chapeau de paille attend avec une brouette. Dessus, un panier grand comme une baignoire, et dans le panier, un enfant, les bras pleins de jeunes plants. Qui s’occupe de cette brouette s’appelle Panier.',
  },
  beside: { en: 'At the end of the bare row sits {who}, waiting for it to be ripe.', fr: 'Au bout du rang nu, {who} attend qu’il soit mûr.' },
  shown: { en: 'Four moons with Basket', fr: 'Quatre lunes avec Panier' },
  moon: { en: 'Moon', fr: 'Lune' },
  planted: { en: 'Planted', fr: 'Planté' },
  rolled: { en: 'Rolled down', fr: 'Arrivé à l’arbre' },
  eaten: { en: 'Eaten', fr: 'Mangé' },
  plait: { en: 'On the plait', fr: 'Sur la tresse' },
  aim: {
    en: 'The bare row is yours. In the fourth moon, when it has been eaten, people should reach the end of the plait, and the goats should not. Until then Basket plants the other rows, each with as many plants as there are people under the tree: {n}.',
    fr: 'Le rang nu est à vous. À la quatrième lune, quand on l’aura mangé, les gens devraient atteindre le bout de la tresse, et les chèvres non. D’ici là, Panier plante les autres rangs, chacun avec autant de plants qu’il y a de personnes sous l’arbre : {n}.',
  },
  came: { en: 'In the fourth moon your row gives {n}, and afterwards {plait}.', fr: 'À la quatrième lune, votre rang donne {n}, et ensuite {plait}.' },
  cameBare: { en: 'In the fourth moon your row gives nothing, and afterwards {plait}.', fr: 'À la quatrième lune, votre rang ne donne rien, et ensuite {plait}.' },
  asBefore: { en: 'Everything is as it was before.', fr: 'Tout est comme avant.' },
  hold: { en: 'The {n} people under the tree each take hold of one of the lowest melons on the plait, and wait.', fr: 'Les {n} personnes sous l’arbre attrapent chacune l’un des melons les plus bas de la tresse, et attendent.' },
  holdToo: { en: 'The {n} people under the tree and the guest each take hold of one of the lowest melons on the plait, and wait.', fr: 'Les {n} personnes sous l’arbre et leur hôte attrapent chacun l’un des melons les plus bas de la tresse, et attendent.' },
  rinds: { en: 'The child climbs out of the basket and lays an empty rind into one hollow of the bare row for everybody who will eat from it: {n} rinds.', fr: 'L’enfant descend du panier et pose, dans les creux du rang nu, une écorce vide pour chaque personne qui en mangera : {n} écorces.' },
  another: { en: 'Another year', fr: 'Une autre année' },
  tooFew: { en: 'Then a night goes over the land, and in the morning it is another year. This time the plait is too short.', fr: 'Puis une nuit passe sur le pays, et au matin c’est une autre année. Cette fois, la tresse est trop courte.' },
  ready: { en: 'The barrow is yours', fr: 'La brouette est à vous' },
  fourMoons: { en: 'Sit down for four moons', fr: 'S’asseoir le temps de quatre lunes' },
  begin: { en: 'Take the barrow', fr: 'Prendre la brouette' },
  recall: { en: 'How the garden works', fr: 'Comment marche le jardin' },
  one: { en: '1 melon', fr: '1 melon' },
  many: { en: '{n} melons', fr: '{n} melons' },
  holds: { en: 'the plait holds {n}', fr: 'la tresse porte {n}' },
  isBare: { en: 'the plait is bare', fr: 'la tresse est nue' },
  stools: { en: 'Under the tree sit {n} people.', fr: 'Sous l’arbre, il y a {n} personnes assises.' },
  rows: { en: 'The rows round the tree', fr: 'Les rangs autour de l’arbre' },
  due: { en: 'Eaten in', fr: 'Mangé dans' },
  row: { en: 'Plants', fr: 'Plants' },
  guests: { en: 'Guests', fr: 'Hôtes' },
  moonOne: { en: '1\u00a0moon', fr: '1\u00a0lune' },
  moons: { en: '{n}\u00a0moons', fr: '{n}\u00a0lunes' },
  ripeOne: { en: '1 ripe', fr: '1 mûr' },
  ripe: { en: '{n} ripe', fr: '{n} mûrs' },
  flower: { en: '{n} in flower', fr: '{n} en fleur' },
  leaf: { en: '{n} in leaf', fr: '{n} en feuilles' },
  newOne: { en: '1 new', fr: '1 nouveau' },
  fresh: { en: '{n} new', fr: '{n} nouveaux' },
  bare: { en: 'bare', fr: 'nu' },
  plants: { en: 'Plants for the bare row', fr: 'Plants pour le rang nu' },
  sit: { en: 'Sit down for a moon', fr: 'S’asseoir le temps d’une lune' },
  gives: { en: 'The ripe row gives {n}.', fr: 'Le rang mûr donne {n}.' },
  givesNothing: { en: 'The ripe row gives nothing.', fr: 'Le rang mûr ne donne rien.' },
  people: { en: 'People', fr: 'On' },
  withOne: { en: 'With the guest, people', fr: 'Avec l’hôte, on' },
  with: { en: 'With the {n} guests, people', fr: 'Avec les {n} hôtes, on' },
  tie: { en: '{They} eat {n} and tie {rest} to the plait.', fr: '{They} en mange {n} et on en noue {rest} à la tresse.' },
  just: { en: '{They} eat {n}.', fr: '{They} en mange {n}.' },
  even: { en: '{They} eat {n}, and nothing is left over or missing.', fr: '{They} en mange {n} : rien ne reste, rien ne manque.' },
  partly: { en: '{They} eat {n}, {rest} of them from the plait.', fr: '{They} en mange {n}, dont {rest} de la tresse.' },
  only: { en: '{They} eat {n} from the plait.', fr: '{They} en mange {n} de la tresse.' },
  noFood: { en: 'There is nothing to eat.', fr: 'Il n’y a rien à manger.' },
  emptyOne: { en: 'One person goes home with an empty bowl.', fr: 'Une personne rentre avec un bol vide.' },
  empty: { en: '{n} people go home with an empty bowl.', fr: '{n} personnes rentrent avec un bol vide.' },
  spilledOne: { en: 'For one more there is no room: it rolls off to the road, followed by the goats.', fr: 'Pour un autre, il n’y a plus de place : il roule vers la route, suivi des chèvres.' },
  spilled: { en: 'For {n} more there is no room: they roll off to the road, followed by the goats.', fr: 'Pour {n} autres, il n’y a plus de place : ils roulent vers la route, suivis des chèvres.' },
  now: { en: 'Now {plait}.', fr: 'Maintenant, {plait}.' },
  goesOn: { en: 'Then the guest waves and goes on.', fr: 'Puis l’hôte fait signe et reprend la route.' },
  goOn: { en: 'Then the guests wave and go on.', fr: 'Puis les hôtes font signe et reprennent la route.' },
  arrives: { en: 'Up the road comes {who}, and sits down at the end of the bare row.', fr: 'Par la route arrive {who}, qui s’assied au bout du rang nu.' },
  arrive: { en: 'Up the road come {who}, and sit down at the end of the bare row.', fr: 'Par la route arrivent {who}, qui s’assoient au bout du rang nu.' },
  settles: { en: 'In the night somebody has come up the road with a stool on their head. They sit down under the tree and wave.', fr: 'Dans la nuit, quelqu’un est arrivé par la route, un tabouret sur la tête, s’est installé sous l’arbre et fait signe.' },
  leaves: { en: 'In the night somebody has taken their stool and their bundle, and waves from the road.', fr: 'Dans la nuit, quelqu’un a pris son tabouret et son baluchon, et fait signe depuis la route.' },
  undo: { en: 'Put it back as it was', fr: 'Le remettre comme avant' },
  toy: { en: 'At the top of the gutter lies a small hard melon that nobody wants.', fr: 'En haut de la gouttière se trouve un petit melon dur dont personne ne veut.' },
  rests: { en: 'The small hard melon has rolled down the gutter and lies {x}. Nobody wants it there either.', fr: 'Le petit melon dur a descendu la gouttière, et le voilà {x}. Là non plus, personne n’en veut.' },
  roll: { en: 'Roll it down the gutter', fr: 'Le faire rouler dans la gouttière' },
  rollAgain: { en: 'Fetch it and roll it down from here', fr: 'Aller le chercher et le faire rouler d’ici' },
  years: { en: 'Years later', fr: 'Des années plus tard' },
  nod: {
    en: 'You lean back against the wall for a moment. The rows that are still growing roll down one after the other, nobody plants, and in the end {plait}.',
    fr: 'Vous vous adossez un instant au muret. Les rangs qui poussent encore roulent jusqu’à l’arbre l’un après l’autre, personne ne plante, et à la fin {plait}.',
  },
  spring: { en: 'The old spring', fr: 'La vieille source' },
  wakes: {
    en: 'The stone bowl under the tree coughs twice. It fills with water, melons bob in it, and a stream sets off down the dry runnel to the road.',
    fr: 'Sous l’arbre, la vasque de pierre tousse deux fois. Elle se remplit d’eau, des melons y flottent, et un ruisseau descend la rigole à sec vers la route.',
  },
  boat: {
    en: 'Basket lifts the basket off the barrow and sets it on the water, grandchild and all. The child paddles with a rind, ducks under the arch and is gone to the road. Then Basket takes a slice of melon, the first of her life.',
    fr: 'Panier soulève le panier de la brouette et le pose sur l’eau, petit-enfant compris. L’enfant pagaie avec une écorce, baisse la tête sous l’arche et file vers la route. Alors Panier prend une tranche de melon, la première de sa vie.',
  },
} satisfies Record<string, Text>

/** How the end of the plait hangs, for whoever cannot see it. */
const HOW: Readonly<Record<ReturnType<typeof hangs>, Text>> = {
  high: { en: 'People do not reach its end.', fr: 'Les gens n’en atteignent pas le bout.' },
  well: { en: 'People reach its end, and the goats do not.', fr: 'Les gens en atteignent le bout, et les chèvres non.' },
  low: { en: 'The goats reach its end.', fr: 'Les chèvres en atteignent le bout.' },
}

/** A second press so soon after the first is a slip of the hand, and must not cost a row. */
const REST = 0.25

const NUMBERS = Array.from({ length: HOLLOWS + 1 }, (_, n) => ({ value: n, label: same(String(n)) }))

const capital = (x: Text): Text => ({ en: x.en.charAt(0).toUpperCase() + x.en.slice(1), fr: x.fr.charAt(0).toUpperCase() + x.fr.slice(1) })
const together = (...list: ReadonlyArray<Text | false | null>): Text => {
  const said = list.filter((x) => x !== false && x !== null)
  return { en: said.map((x) => x.en).join(' '), fr: said.map((x) => x.fr).join(' ') }
}
/** The words for one of something, or those for several. */
const by = (n: number, one: Text, many: Text): Text => (n === 1 ? one : trBoth(many, { n }))
const melons = (n: number): Text => by(n, T.one, T.many)
/** What the plait holds, as part of a sentence. */
const plaitOf = (n: number): Text => (n === 0 ? T.isBare : trBoth(T.holds, { n: melons(n) }))
const told = (plait: number): Text => together(trBoth({ en: '{x}.', fr: '{x}.' }, { x: capital(plaitOf(plait)) }), HOW[hangs(plait)])

/** Who eats what, and what that does to the plait. */
function meal(l: Life, look: Look): Text {
  const { ripe, eaten, guests, spilled } = morning(l, look)
  const They = guests === 0 ? T.people : by(guests, T.withOne, T.with)
  if (eaten === 0) return T.noFood
  if (ripe === 0) return trBoth(T.only, { They, n: eaten })
  if (ripe < eaten) return trBoth(T.partly, { They, n: eaten, rest: eaten - ripe })
  if (ripe === eaten) return trBoth(T.even, { They, n: eaten })
  const rest = ripe - eaten - spilled
  return rest === 0 ? trBoth(T.just, { They, n: eaten }) : trBoth(T.tie, { They, n: eaten, rest })
}

/** What a moon has brought, for somebody who cannot see it. */
function moonTold(l: Life, look: Look, plants: number, road: readonly number[]): Text {
  const { ripe, guests, empty, spilled, moved } = morning(l, look)
  const next = flow(l, look, plants)
  const waiting = guestsAt(l, next.t + RIPENS, road)
  return together(
    ripe === 0 ? T.givesNothing : trBoth(T.gives, { n: melons(ripe) }),
    meal(l, look),
    empty > 0 && by(empty, T.emptyOne, T.empty),
    spilled > 0 && by(spilled, T.spilledOne, T.spilled),
    trBoth(T.now, { plait: plaitOf(next.plait) }),
    guests > 0 && by(guests, T.goesOn, T.goOn),
    moved === 1 && T.settles,
    moved === -1 && T.leaves,
    waiting && trBoth(guestsIn(l, next.t + RIPENS) === 1 ? T.arrives : T.arrive, { who: waiting }),
  )
}

/** A heading that is given the focus whenever the page turns to something new. */
function useHeading(place: string): RefObject<HTMLHeadingElement | null> {
  const heading = useRef<HTMLHeadingElement>(null)
  const first = useRef(place)
  useEffect(() => {
    if (first.current === place) return
    first.current = place
    heading.current?.focus()
  }, [place])
  return heading
}

/** The rows as they lie round the tree, the one that is ripe next first. */
function Rows({ l, look, plants }: { l: Life; look: Look; plants: number }): React.ReactElement {
  const say = useText()
  const [ripe, flower, leaf] = look.way
  const grows = [
    ripe === 0 ? T.bare : by(ripe, T.ripeOne, T.ripe),
    flower === 0 ? T.bare : trBoth(T.flower, { n: flower }),
    leaf === 0 ? T.bare : trBoth(T.leaf, { n: leaf }),
    plants === 0 ? T.bare : by(plants, T.newOne, T.fresh),
  ]
  const guests = l.parties.length > 0
  return (
    <Grid
      caption={T.rows}
      head={[say(T.due), say(T.row), ...(guests ? [say(T.guests)] : [])]}
      rows={grows.map((what, k) => [say(by(k + 1, T.moonOne, T.moons)), say(what), ...(guests ? [guestsIn(l, look.t + 1 + k)] : [])])}
    />
  )
}

/** The garden as it lies there, the barrow at the bare row, and the wall to sit on. */
function Garden({ l, look, plants, label, heard, onPlants, onSit }: { l: Life; look: Look; plants: number; label: Text; /** What came of the last sitting. */ heard: Text | null; onPlants: (n: number) => void; onSit: () => void }): React.ReactElement {
  const say = useText()
  return (
    <>
      <p>
        {say(told(look.plait))} {say(trBoth(T.stools, { n: seated(l, look.t) }))}
      </p>
      <Rows l={l} look={look} plants={plants} />
      <Pills legend={T.plants} options={NUMBERS} value={plants} onChange={onPlants} />
      <Act primary label={label} onClick={onSit} />
      <Live>{heard}</Live>
    </>
  )
}

/** Four moons at one sitting, from left to right. */
function Shown({ l, plants }: { l: Life; plants: number }): React.ReactElement {
  const say = useText()
  const looks = sitting(l, plants)
  const mornings = looks.slice(0, RIPENS).map((look) => morning(l, look))
  return (
    <Grid
      caption={T.shown}
      head={[say(T.moon), ...mornings.map((_, k) => k + 1)]}
      rows={[
        [say(T.planted), ...mornings.map((_, k) => (k === 0 ? plants : l.people))],
        [say(T.rolled), ...mornings.map((m) => m.ripe)],
        [say(T.eaten), ...mornings.map((m) => m.eaten)],
        [say(T.plait), ...looks.slice(1).map((look) => look.plait)],
      ]}
    />
  )
}

/** Shown once, then a plait that is too long and one that is too short, each until it has been put right. */
function Practice({ guests, road, proven, onEnd }: { guests: boolean; road: readonly number[]; proven: (ok: boolean) => void; onEnd: () => void }): React.ReactElement {
  const say = useText()
  const { shown, tries } = lessonOf(guests)
  const [at, setAt] = useState(0)
  const [misses, setMisses] = useState(0)
  const [missed, setMissed] = useState(false)
  const [plants, setPlants] = useState(0)
  /** What came of the last sitting: told on the spot after a miss, and at the head of the next part otherwise. */
  const [came, setCame] = useState<Text | null>(null)
  const heading = useHeading(String(at))
  const beside = guestsAt(shown, RIPENS, road)
  const l = tries[at]

  if (!l) {
    return (
      <>
        <h2 ref={heading} tabIndex={-1}>
          {say(T.ready)}
        </h2>
        {came && <p>{say(came)}</p>}
        <Says who={BASKET}>{SAY.thatIsAll}</Says>
        <Act primary label={T.begin} onClick={onEnd} />
      </>
    )
  }

  const go = (next: number, words: Text): void => {
    setAt(next)
    setMissed(next === at)
    setPlants(0)
    setCame(words)
  }
  const sit = (): void => {
    const { plait } = sitting(l, plants)[RIPENS] as Look
    const after = together(trBoth(plants === 0 ? T.cameBare : T.came, { n: melons(plants), plait: plaitOf(plait) }), HOW[hangs(plait)])
    if (passes(l, plants)) {
      if (at === tries.length - 1) proven(true)
      go(at + 1, after)
      return
    }
    if (misses + 1 < PRACTICE_GOES) {
      setMisses(misses + 1)
      const hint = at > 0 ? trBoth(T.rinds, { n: mouths(l, 0, RIPENS) }) : trBoth(guests ? T.holdToo : T.hold, { n: l.people })
      go(at, together(after, T.asBefore, hint))
      return
    }
    // Basket puts it right; whoever got here without seeing it is not measured by this place.
    proven(false)
    const n = right(l, start(l))
    go(tries.length, together(after, n === 0 ? SAY.letNone : trBoth(SAY.letSome, { n })))
  }

  return (
    <>
      {at === 0 && <Rule guests={guests} />}
      <h2 ref={heading} tabIndex={-1}>
        {say(at === 0 ? T.practice : T.another)}
      </h2>
      {at === 0 && (
        <>
          <p>{say(T.unnoted)}</p>
          <p>{say(T.heap)}</p>
          <p>{say(T.keeper)}</p>
          {beside && <p>{say(trBoth(T.beside, { who: beside }))}</p>}
          <Says who={BASKET}>{[SAY.arrival, SAY.full]}</Says>
          <Shown l={shown} plants={FULL} />
          <p>{say(BROOMS)}</p>
          <Says who={BASKET}>{[SAY.oh, SAY.goats]}</Says>
        </>
      )}
      {at === 0 && <h3>{say(T.yours)}</h3>}
      {at > 0 && !missed && came && <p>{say(came)}</p>}
      {at > 0 && !missed && <p>{say(T.tooFew)}</p>}
      <p>{say(trBoth(T.aim, { n: l.people }))}</p>
      <Garden l={l} look={start(l)} plants={plants} label={T.fourMoons} heard={missed ? came : null} onPlants={setPlants} onSit={sit} />
    </>
  )
}

function Rule({ guests }: { guests: boolean }): React.ReactElement {
  const say = useText()
  return (
    <>
      {[...RULE, ...(guests ? [GUEST_RULE] : [])].map((x) => (
        <p key={x.en}>{say(x)}</p>
      ))}
    </>
  )
}

/** Something beside the path. Nobody mentions it, here or anywhere else. */
function Thing({ thing, mended, act }: { thing: NonNullable<Life['thing']>; mended: boolean; act: (a: Action) => void }): React.ReactElement {
  const say = useText()
  const words = THINGS[thing.what]
  return (
    <>
      <p role="status">{say(mended ? words.mended : thing.wrong ? words.wrong : words.odd)}</p>
      <Act label={mended ? T.undo : words.mend} onClick={() => act({ do: 'mend', on: !mended })} />
    </>
  )
}

/** The small hard melon, and the gutter of the row one happens to stand at. */
function Toy({ toy, row, act }: { toy: number | null; row: number; act: (a: Action) => void }): React.ReactElement {
  const say = useText()
  return (
    <>
      <p role="status">{say(toy === null ? T.toy : trBoth(T.rests, { x: RESTS[toy] as Text }))}</p>
      {toy !== row && <Act label={toy === null ? T.roll : T.rollAgain} onClick={() => act({ do: 'roll', row })} />}
    </>
  )
}

/** The melon garden as a page: the same rows, planted with buttons and read from a table. */
export function Plain({ form, state, act, clock, tale, known, proven }: PlainProps<Form, State, Action>): React.ReactElement {
  const say = useText()
  const [practising, setPractising] = useState(!known)
  const [heard, setHeard] = useState<Text | null>(null)
  const [years, setYears] = useState<{ moon: Text; plait: number } | null>(null)
  const rested = useRef(-REST)
  const heading = useHeading(practising ? 'practice' : `${state.life}${years ? ' years' : ''}`)

  if (practising) return <Practice guests={form.guests} road={roadOf(tale.seed, -1)} proven={proven} onEnd={() => setPractising(false)} />

  if (years) {
    const over = state.life === form.lives.length
    const after = YEARS[state.life - 1]
    return (
      <>
        <h2 ref={heading} tabIndex={-1}>
          {say(over ? T.spring : T.years)}
        </h2>
        <p>{say(years.moon)}</p>
        <p>{say(trBoth(T.nod, { plait: plaitOf(years.plait) }))}</p>
        {over && <Ending />}
        {!over && after && (
          <>
            <p>{say(after.after)}</p>
            <Says who={BASKET}>{after.says}</Says>
            <Act primary label={T.begin} onClick={() => setYears(null)} />
          </>
        )}
      </>
    )
  }

  const l = form.lives[state.life] as Life
  const log = state.logs[state.life] as LifeLog
  const road = roadOf(tale.seed, state.life)
  const sit = (): void => {
    if (clock() - rested.current < REST) return
    rested.current = clock()
    if (l.thing && !log.seen) act({ do: 'pass' })
    const moon = moonTold(l, state, state.plants, road)
    let look = flow(l, state, state.plants)
    if (act({ do: 'moon' }).life === state.life) {
      setHeard(moon)
      return
    }
    while (look.t < LAST) look = flow(l, look, 0)
    setHeard(null)
    setYears({ moon, plait: look.plait })
  }
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {say(LIVES[state.life] as Text)}
      </h2>
      {state.life === 0 && <p>{say(T.noted)}</p>}
      {state.life === 0 && known && <Says who={BASKET}>{SAY.again}</Says>}
      {l.thing && <Thing thing={l.thing} mended={log.mended} act={act} />}
      <Garden l={l} look={state} plants={state.plants} label={T.sit} heard={heard} onPlants={(count) => act({ do: 'plant', count })} onSit={sit} />
      <Toy toy={state.toy} row={state.t % RIPENS} act={act} />
      <details>
        <summary>{say(T.recall)}</summary>
        <Rule guests={form.guests} />
      </details>
    </>
  )
}

function Ending(): React.ReactElement {
  const say = useText()
  return (
    <>
      <p>{say(T.wakes)}</p>
      <p>{say(T.boat)}</p>
      <Says who={BASKET}>{[SAY.tasted, SAY.unchanged]}</Says>
    </>
  )
}
