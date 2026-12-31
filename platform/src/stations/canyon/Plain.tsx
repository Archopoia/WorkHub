import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { trBoth, type Text } from '@/i18n/text'
import { useText } from '@/ui/hooks'
import { Act, Grid, Live, Pills, Says } from '@/ui/plain/parts'
import type { PlainProps } from '../contract'
import type { Form } from './dealing'
import { Below, Emblem, Rock } from './Drawing'
import { echo } from './echo'
import { capital, facing, inFront, joined, landing, passed, stepOf, waysOut, type Before, type Step } from './paper'
import { chartOf, FOOT, FRONT, towards, turn, type Exit, type Slit } from './rock'
import { begun, course, lastLeg, legNow, PRINTS, walkNow, type Action, type Course, type Run, type State } from './run'
import { flight, lesson, practise, thingsOf, walkedThrough, washingOf } from './scene'
import { ENDING, PEOPLE, PLACE, PRESSED, QUIET, SAY, SIDES, type Thing } from './story'

const T = {
  after: { en: 'Go in after her', fr: 'Entrer derrière elle' },
  first: { en: 'Behind the slit', fr: 'Derrière la fente' },
  run: { en: 'Run after her', fr: 'Courir derrière elle' },
  up: { en: 'Up on {thing}', fr: 'En haut, sur {thing}' },
  below: { en: 'At the foot of {thing}', fr: 'En bas, devant {thing}' },
  foot: { en: 'At the foot of a ledge', fr: 'Au pied d’un ressaut' },
  unkept: { en: 'Nothing of this is kept yet.', fr: 'De tout cela, rien n’est encore gardé.' },
  kept: { en: 'If you have agreed to help research, the slits you run through are kept from here on, without your name.', fr: 'Si vous avez accepté d’aider la recherche, les passages que vous prenez sont gardés à partir d’ici, sans votre nom.' },
  sits: { en: 'The kite sits on {thing}, with {left} on its tail.', fr: 'Le cerf-volant est posé sur {thing}, avec {left} à la queue.' },
  pieces: { en: '{n} pieces of washing', fr: '{n} pièces de linge' },
  piece: { en: 'one last piece of washing', fr: 'une dernière pièce de linge' },
  drawn: { en: 'From where you stand, the kite lies straight up in the drawing. White dashes are water: that is where the river has run.', fr: 'Depuis votre place, le cerf-volant est tout droit vers le haut du dessin. Des tirets blancs, c’est de l’eau : la rivière est passée par là.' },
  steps: { en: 'Bars across a slit are a stair. A bar with teeth is a ledge, and the teeth point down.', fr: 'Des barres en travers d’un passage, c’est un escalier. Une barre à dents, c’est un ressaut, et les dents pointent vers le bas.' },
  words: { en: 'The rock in words', fr: 'Le rocher en mots' },
  order: { en: 'The ways out of a hall are listed clockwise. When you come in by one of them, the next in the list is the first on your left, and so on round to your right. After the last comes the first again.', fr: 'Les passages de chaque salle sont dans le sens des aiguilles d’une montre. Quand vous arrivez par l’un d’eux, le suivant de la liste est le premier à votre gauche, et ainsi de suite jusqu’à votre droite. Après le dernier revient le premier.' },
  halls: { en: 'Halls and ways out', fr: 'Salles et passages' },
  hall: { en: 'Hall', fr: 'Salle' },
  ways: { en: 'Ways out', fr: 'Passages' },
  you: { en: 'you are here', fr: 'vous êtes ici' },
  kite: { en: 'with the kite', fr: 'avec le cerf-volant' },
  high: { en: 'one storey up', fr: 'un étage plus haut' },
  road: { en: 'the road, through the front slit', fr: 'la route, par la fente de devant' },
  wet: { en: 'wet floor', fr: 'sol mouillé' },
  down: { en: 'Climb down', fr: 'Redescendre' },
  walls: { en: 'You look towards where the kite is, and see a wall.', fr: 'Vous regardez du côté du cerf-volant, et vous voyez une paroi.' },
  often: { en: 'As often as you like. Nothing is in a hurry here.', fr: 'Aussi souvent que vous voulez. Ici, rien ne presse.' },
  back: { en: 'Back the way you came', fr: 'Revenir sur vos pas' },
  river: { en: 'after the river', fr: 'derrière la rivière' },
  climb: { en: 'Climb {thing} and look', fr: 'Monter sur {thing} et regarder' },
  again: { en: 'Climb up again and look', fr: 'Remonter regarder' },
  take: { en: 'Climb up, take {piece} and step back twice', fr: 'Monter, prendre {piece} et reculer de deux pas' },
  clay: { en: 'Press something into the wet clay, if you like', fr: 'Presser quelque chose dans l’argile humide, si vous voulez' },
  home: { en: 'Go home through the front slit', fr: 'Rentrer par la fente de devant' },
  flight: { en: 'Over the rock', fr: 'Au-dessus du rocher' },
  outside: { en: 'Outside', fr: 'Dehors' },
} satisfies Record<string, Text>

const NUMBERS: Record<number, Text> = { 2: { en: 'two', fr: 'deux' }, 3: { en: 'three', fr: 'trois' }, 4: { en: 'four', fr: 'quatre' }, 5: { en: 'five', fr: 'cinq' }, 6: { en: 'six', fr: 'six' }, 7: { en: 'seven', fr: 'sept' }, 8: { en: 'eight', fr: 'huit' }, 9: { en: 'nine', fr: 'neuf' } }
/** How a slit is walked. Along the ground is not worth a word. */
const WALKED: Record<Step, Text | null> = {
  level: null,
  up: { en: 'up a stair', fr: 'en montant un escalier' },
  down: { en: 'down a stair', fr: 'en descendant un escalier' },
  drop: { en: 'down over a ledge', fr: 'en sautant d’un ressaut' },
  foot: { en: 'at the top of a ledge, no way up', fr: 'en haut d’un ressaut, on n’y monte pas' },
}

/** Where the front slit lies as one stands in the hall behind it. */
const ROAD = 180

const listed = (parts: ReadonlyArray<Text | null | false>): Text => {
  const said = parts.filter((x) => x !== null && x !== false)
  return { en: said.map((x) => x.en).join(', '), fr: said.map((x) => x.fr).join(', ') }
}

/** What one needs to know of the rock to see it or to stand in it. */
interface Scene {
  form: Form
  /** The legs of the practice, or those of the chase. */
  run: Run
  state: State
  things: ReadonlyMap<number, Thing>
  river: Course
}
const nameOf = ({ things }: Scene, hall: number): Text => (things.get(hall) as Thing).name

/** Every hall with its ways out, as one could trace them with a finger. */
function InWords(scene: Scene): ReactElement {
  const say = useText()
  const { form, run, state, river } = scene
  const { exits } = chartOf(form.slits)
  const { to: kite } = legNow(run, state)
  const way = ({ slit, to }: Exit): Text => {
    const { ends } = form.slits[slit] as Slit
    return listed([nameOf(scene, to < FOOT ? to : ends[0]), WALKED[stepOf(form.slits[slit] as Slit, to)], river.slits.has(slit) && T.wet])
  }
  const waysOf = (hall: number): Text[] => {
    if (hall === state.at) return waysOut(run, state).map((e) => ({ en: `${SIDES[e.side]?.en}: ${way(e).en}`, fr: `${SIDES[e.side]?.fr} : ${way(e).fr}` }))
    const around = (exits[hall] as readonly Exit[]).toSorted((a, b) => a.mouth - b.mouth).map(way)
    return hall === FRONT ? [...around, T.road] : around
  }
  return (
    <>
      <p>{say(T.order)}</p>
      <Grid
        caption={T.halls}
        head={[say(T.hall), say(T.ways)]}
        rows={form.halls.toSorted((a, b) => a - b).map((hall) => [
          say(capital(listed([nameOf(scene, hall), form.high.includes(hall) && T.high, hall === state.at && T.you, hall === kite && T.kite]))),
          <ul key={hall} className="ways">
            {waysOf(hall).map((x) => (
              <li key={x.en}>{say(x)}</li>
            ))}
          </ul>,
        ])}
      />
    </>
  )
}

/** What one sees from up on a thing: everything. */
function Outlook({ scene, words, onWords, children, onDown }: { scene: Scene; /** The table is open. */ words: boolean; onWords: (open: boolean) => void; children: ReactNode; onDown: () => void }): ReactElement {
  const say = useText()
  const { form, run, state, things, river } = scene
  const { to: kite } = legNow(run, state)
  return (
    <>
      {children}
      <Rock form={form} things={things} course={river} up={towards(state.at, kite)} here={state.at} kite={kite} />
      <p className="drawn" aria-hidden="true">
        {say(form.family === 0 ? T.drawn : joined([T.drawn, T.steps]))}
      </p>
      <details open={words} onToggle={(e) => onWords(e.currentTarget.open)}>
        <summary>{say(T.words)}</summary>
        <InWords {...scene} />
      </details>
      <Act primary label={T.down} onClick={onDown} />
    </>
  )
}

/** A way out as a button. The arrow points where it lies for somebody who looks up the page. */
function WayOut({ side, label, primary = false, onClick }: { side: number; label: Text; primary?: boolean; onClick: () => void }): ReactElement {
  const say = useText()
  return (
    <button type="button" className={primary ? 'act primary' : 'act'} onClick={onClick}>
      <svg viewBox="-10 -10 20 20" aria-hidden="true">
        <path d="M0 8V-7M-5-2l5-6 5 6" transform={`rotate(${side})`} />
      </svg>
      {say(label)}
    </button>
  )
}

/** What one sees from the floor of a hall: walls, and the mouths of the ways out. */
function Floor({ scene, onGo, children }: { scene: Scene; onGo: (way: Exit) => void; children: ReactNode }): ReactElement {
  const say = useText()
  const { form, run, state, things, river } = scene
  const ways = waysOut(run, state)
  const ahead = inFront(run, state)?.slit
  const label = ({ side, slit, to }: Before): Text => {
    const back = side === 180 && !state.up
    // From below nobody sees that a slit ends at a ledge. It takes a run round the bend.
    const step = stepOf(form.slits[slit] as Slit, to)
    return listed([back ? T.back : (SIDES[side] as Text), !back && step !== 'foot' && WALKED[step], slit === ahead ? T.river : !back && river.slits.has(slit) && T.wet])
  }
  return (
    <div className="floor">
      {state.at < FOOT && <Below form={form} thing={things.get(state.at) as Thing} course={river} at={state.at} up={facing(run, state)} ways={ways.map((e) => e.slit)} />}
      <div role="group" aria-label={say(T.ways)}>
        {ways.map((e) => (
          <WayOut key={e.slit} side={e.side} label={label(e)} primary={e.slit === ahead} onClick={() => onGo(e)} />
        ))}
        {children}
      </div>
    </div>
  )
}

/** The place as a page: the same rock, the same kite, the same river. Up on a thing everything lies open, and on the floor there are only ways out. */
export function Plain({ form, state, act, tale, known, proven }: PlainProps<Form, State, Action>): ReactElement {
  const say = useText()
  const things = useMemo(() => thingsOf(tale.seed, form), [tale.seed, form])
  const washing = useMemo(() => washingOf(tale.seed, form), [tale.seed, form])
  const lessons = useMemo(() => lesson(form), [form])
  const [practice, setPractice] = useState(() => (known ? walkedThrough(form) : begun(FRONT)))
  const [inside, setInside] = useState(known)
  const [heard, setHeard] = useState<Text | null>(null)
  const [words, setWords] = useState(false)
  /** Somebody has climbed down again without having gone anywhere. */
  const [down, setDown] = useState<State | null>(null)

  const practising = !practice.over
  const run: Run = practising ? lessons : form
  const now = practising ? practice : state
  const soaked = course(lessons, practice)
  const river = practising ? soaked : course(form, state, soaked)
  const scene: Scene = { form, run, state: now, things, river }
  const { to: goal } = legNow(run, now)
  const up = now.up && down !== now
  const boat = practising && now.at === FRONT && now.walks.length === 1
  /** Pieces that have come off since the nightshirt. */
  const taken = (practising ? 0 : practice.walks.length) + now.walks.length - 1
  const lowest = (washing[taken + 1] as (typeof washing)[number]).name

  const heading = useRef<HTMLHeadingElement>(null)
  const place = [inside, practising, now.walks.length, walkNow(now).passes.length, up, now.over].join()
  const last = useRef(place)
  useEffect(() => {
    if (last.current === place) return
    last.current = place
    heading.current?.focus()
  }, [place])

  const told = (a: Action, after: State): Text | null => {
    if (a.do === 'pass') return passed(run, now, after, river)
    if (a.do === 'sign') return PRESSED[a.print]
    if (a.do !== 'take' || (!practising && after.over)) return null
    // From the second hall the kite only flies on to where the practice ends. Its flights are counted from there.
    const leg = practising ? (after.over ? 0 : null) : after.walks.length - 1
    return joined([landing(washing, taken), ...(leg === null ? [] : [flight(form, leg)])])
  }
  const does = (a: Action): void => {
    let after: State
    if (practising) {
      after = practise(lessons, practice, a)
      if (after.over) proven(walkNow(after).ahead === null)
      setPractice(after)
    } else {
      after = act(a)
      if (a.do === 'pass') after = act({ do: 'ahead' })
    }
    setHeard(told(a, after))
  }
  /** On the floor, or up on the same thing again. Neither has anybody gone anywhere. */
  const stay = (below: boolean): void => {
    setDown(below ? now : null)
    setHeard(below ? T.walls : null)
  }
  const title = (text: Text, thing?: Thing): ReactElement => (
    <h2 ref={heading} tabIndex={-1}>
      {thing && <Emblem id={thing.id} />}
      {say(thing ? trBoth(text, { thing: thing.name }) : text)}
    </h2>
  )

  if (!inside) {
    return (
      <>
        <p>{say(PLACE.rock)}</p>
        <Says who={PEOPLE.peg}>{[SAY.in, SAY.maze, SAY.notes]}</Says>
        <p>{say(PLACE.pulled)}</p>
        <Act primary label={T.after} onClick={() => setInside(true)} />
      </>
    )
  }
  if (boat) {
    return (
      <>
        {title(T.first)}
        <p>{say(PLACE.boat)}</p>
        <p>{say(PLACE.bung)}</p>
        <p>{say(T.unkept)}</p>
        <Act primary label={T.run} onClick={() => does({ do: 'pass', slit: 0, to: form.practice[1] })} />
      </>
    )
  }
  if (state.over) return <Ending title={title} done={walkNow(state).done} form={form} state={state} things={things} river={river} />

  const thing = things.get(now.at)
  const left = washing.length - 1 - taken
  return (
    <>
      {title(up ? T.up : thing ? T.below : T.foot, thing)}
      <Live>{heard}</Live>
      {up ? (
        <Outlook scene={scene} words={words} onWords={setWords} onDown={() => stay(true)}>
          {practising && now.walks.length === 2 && walkNow(now).passes.length === 0 && (
            <>
              <Says who={PEOPLE.pompom}>{SAY.stay}</Says>
              <p>{say(PLACE.view)}</p>
              {form.family === 1 && <p>{say(PLACE.storeys)}</p>}
            </>
          )}
          {!practising && taken === 2 && now.walks[0]?.passes.length === 0 && (
            <>
              {known && (
                <>
                  <Says who={PEOPLE.peg}>{SAY.asleep}</Says>
                  <p>{say(PLACE.again)}</p>
                </>
              )}
              <p>{say(T.kept)}</p>
            </>
          )}
          <p>{say(trBoth(T.sits, { thing: nameOf(scene, goal), left: left === 1 ? T.piece : trBoth(T.pieces, { n: NUMBERS[left] as Text }) }))}</p>
        </Outlook>
      ) : now.at === goal ? (
        <>
          {practising && now.walks.length === 1 && (
            <>
              {form.family === 1 && <Says who={PEOPLE.pompom}>{SAY.stairs}</Says>}
              <p>{say(PLACE.second)}</p>
            </>
          )}
          {!practising && lastLeg(form, now) && (
            <>
              <p>{say(QUIET)}</p>
              <Pills legend={T.clay} options={PRINTS.map((print, i) => ({ value: print, label: echo.values[i] as Text }))} value={now.sign} onChange={(print) => does({ do: 'sign', print })} />
            </>
          )}
          <Act primary label={trBoth(T.take, { piece: lowest })} onClick={() => does({ do: 'take' })} />
        </>
      ) : (
        <Floor scene={scene} onGo={({ slit, to }) => does({ do: 'pass', slit, to })}>
          {!practising && now.at === FRONT && <WayOut side={turn(facing(run, now), ROAD)} label={T.home} onClick={() => does({ do: 'out' })} />}
          {thing && <Act label={now.up ? T.again : trBoth(T.climb, { thing: thing.name })} onClick={() => (now.up ? stay(false) : does({ do: 'look' }))} />}
          {practising && <p>{say(T.often)}</p>}
        </Floor>
      )}
    </>
  )
}

/** The last piece does not come off, or somebody has gone home before it. */
function Ending({ title, done, form, state, things, river }: { title: (text: Text) => ReactElement; done: boolean; form: Form; state: State; things: ReadonlyMap<number, Thing>; river: Course }): ReactElement {
  const say = useText()
  if (!done) {
    return (
      <>
        {title(T.outside)}
        <p>{say(ENDING.out)}</p>
        <Rock form={form} things={things} course={river} up={0} out={FRONT} />
        <Says who={PEOPLE.pompom}>{SAY.itself}</Says>
        <Says who={PEOPLE.peg}>{SAY.somewhere}</Says>
      </>
    )
  }
  return (
    <>
      {title(T.flight)}
      <p>{say(ENDING.up)}</p>
      <p>{say(ENDING.picture)}</p>
      <Rock form={form} things={things} course={river} up={0} out={state.at} />
      <p>{say(ENDING.landing)}</p>
      <p>{say(ENDING.clothes)}</p>
      <Says who={PEOPLE.pelmet}>{SAY.waistcoat}</Says>
      <p>{say(ENDING.shirts)}</p>
      <Says who={PEOPLE.doily}>{SAY.shirts}</Says>
      <Says who={PEOPLE.peg}>{SAY.somewhere}</Says>
    </>
  )
}
