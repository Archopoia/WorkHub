import { useEffect, useRef, useState, type ReactElement, type ReactNode, type RefObject } from 'react'
import { trBoth, type Text } from '@/i18n/text'
import { useText } from '@/ui/hooks'
import { Act, Pills, Says } from '@/ui/plain/parts'
import { PRACTICE_GOES } from '../common'
import type { PlainProps } from '../contract'
import { EASY } from './dealing'
import { Figure, Ring } from './Drawing'
import { InWords, Lantern, type How } from './Lantern'
import { FAMILY, ROW, type Load, type Row } from './loads'
import { rowAt, type Action, type Form, type State } from './rules'
import { fateOf, piecesOf, proves, ruleOf, SHOWN, SLOWER, toShowAgain } from './scene'
import { AGAIN, FATES, FIRES, oddWords, OTHER_END, PEOPLE, RULE, SAID, SECOND_RULE, TOLD, WAYS, WHY, wordsOf } from './story'
import './yard.css'

/**
 * Moves the focus to what is new whenever another part of the page comes up, so that whoever listens is taken along.
 * Only the part the page `opened` with leaves the focus where it is.
 */
function useArrival<E extends HTMLElement = HTMLHeadingElement>(part: string, opened: string | null): RefObject<E | null> {
  const place = useRef<E>(null)
  const last = useRef(opened)
  useEffect(() => {
    if (last.current === part) return
    last.current = part
    place.current?.focus()
  }, [part])
  return place
}

const T = {
  yard: { en: 'The yard at night', fr: 'La cour, la nuit' },
  sleep: { en: 'Two hundred pack animals sleep in a yard of rock, side by side, with their jars still on their backs. At first light they will leave over a long stone that tips like a boat. Beside the stone lies a heap of shards, higher than a person.', fr: 'Deux cents bêtes de charge dorment dans une cour de rochers, flanc contre flanc, leurs jarres encore sur le dos. À l’aube, elles partiront en passant sur une longue pierre qui bascule comme une barque. À côté de la pierre, il y a un tas de tessons plus haut qu’une personne.' },
  wick: { en: 'The only lantern hangs at the tail of Wick, the tallest beast of the desert. Wick is afraid of the dark and walks only while somebody holds the strap. The two of you go past every sleeper. Where a load would not arrive whole, you light the small lamp on its saddle, and Nail, who comes behind, sees to it.', fr: 'La seule lanterne pend à la queue de Mèche, la plus grande bête du désert. Mèche a peur du noir et n’avance que si quelqu’un tient sa longe. Vous passez ensemble devant toutes les bêtes endormies. Là où une charge n’arriverait pas entière, vous allumez la petite lampe de sa selle, et Clou, qui vient derrière, s’en occupe.' },
  moves: { en: 'The light moves on by itself here, just as it does out there: after two or three seconds the next load lies in it, and what has been passed does not come back. You can let go of the strap at any time. Then everything stops and waits for you.', fr: 'Ici comme là-bas, la lumière avance toute seule : au bout de deux ou trois secondes, elle est sur la charge suivante, et ce qui est passé ne revient pas. Vous pouvez lâcher la longe à tout moment. Alors tout s’arrête et vous attend.' },
  see: { en: 'How would you like to meet the loads?', fr: 'Comment voulez-vous découvrir les charges ?' },
  drawn: { en: 'drawn', fr: 'en dessins' },
  words: { en: 'in words', fr: 'en mots' },
  either: { en: 'If you listen to this page, take the words. I note which one you used, because one may be harder than the other.', fr: 'Si vous écoutez cette page, prenez les mots. Je note votre choix, car l’un est peut-être plus difficile que l’autre.' },
  walk: { en: 'How should Wick walk?', fr: 'À quelle allure Mèche doit-elle marcher ?' },
  usual: { en: 'as usual', fr: 'comme d’habitude' },
  slower: { en: 'more slowly', fr: 'plus lentement' },
  slow: { en: 'More slowly means that every load lies in the light for about a second longer. Nobody knows yet how the two paces compare. A slow night is told to you at the end and counts for nothing, and no House is told that you asked.', fr: 'Plus lentement, chaque charge reste environ une seconde de plus dans la lumière. Personne ne sait encore comparer les deux allures. Une nuit lente vous est racontée à la fin et ne compte pas, et aucune Maison ne saura que vous l’avez demandé.' },
  toStone: { en: 'Go to the stone', fr: 'Aller à la pierre' },
  toYard: { en: 'Go to the sleepers', fr: 'Aller vers les bêtes' },
  stone: { en: 'What the stone does', fr: 'Ce que fait la pierre' },
  spring: { en: 'The stone lies right on the mouth of a spring. Whoever walks over it tips it, and for a breath the water jumps out. Every load that gets over leaves one small jar in the hollow at the far end, as a weight. With enough of them the stone would stay down and the water would run. There have never been enough.', fr: 'La pierre est posée juste sur la bouche d’une source. Quand on marche dessus, elle bascule, et l’eau jaillit le temps d’un souffle. Chaque charge qui passe laisse une petite jarre dans le creux, à l’autre bout, pour faire poids. S’il y en avait assez, la pierre resterait en bas et l’eau coulerait. Il n’y en a jamais eu assez.' },
  seven: { en: 'Seven loads go over while you look on. Nothing is noted here yet.', fr: 'Sept charges passent sous vos yeux. Ici, rien n’est encore noté.' },
  yours: { en: 'Now you', fr: 'À vous' },
  twelve: { en: 'Twelve sleepers, for practice', fr: 'Douze bêtes, pour essayer' },
  lights: { en: 'Take the strap and light the lamps that are wanted. The first seven loads come slowly, the last five at the pace of the night. None of this is noted.', fr: 'Prenez la longe et allumez les lampes qu’il faut. Les sept premières charges viennent lentement, les cinq dernières à l’allure de la nuit. Rien de tout cela n’est noté.' },
  press: { en: 'A press anywhere in the frame, or on the space bar, lights the lamp. One more puts it out, as often as you like while the load lies in the light. The Escape key lets go of the strap.', fr: 'Un appui n’importe où dans le cadre, ou sur la barre d’espace, allume la lampe. Un autre l’éteint, autant de fois que vous voulez tant que la charge est dans la lumière. La touche Échap lâche la longe.' },
  gone: { en: 'What becomes of them', fr: 'Ce qu’elles deviennent' },
  leave: { en: 'For these twelve it is morning. They get up and leave, one after the other.', fr: 'Pour ces douze-là, c’est le matin. Elles se lèvent et sortent, l’une après l’autre.' },
  wasLit: { en: 'Lamp lit: {fate}.', fr: 'Lampe allumée : {fate}.' },
  wasDark: { en: 'Lamp dark: {fate}.', fr: 'Lampe éteinte : {fate}.' },
  again: { en: '{who} goes back to two of them.', fr: '{who} revient sur deux d’entre elles.' },
  againOne: { en: '{who} goes back to one of them.', fr: '{who} revient sur l’une d’elles.' },
  others: { en: 'Try with twelve others', fr: 'Essayer avec douze autres' },
  sleeper: { en: 'Sleeper {n} of {all}', fr: 'Bête {n} sur {all}' },
  family: { en: 'Family {n} of {all}', fr: 'Famille {n} sur {all}' },
  knows: { en: 'You know the stone from an earlier visit. Five sleepers lie here first, so that the eye finds the pace. They are not noted.', fr: 'Vous connaissez la pierre depuis une autre visite. Cinq bêtes dorment ici d’abord, pour que l’œil trouve l’allure. Elles ne sont pas notées.' },
  five: { en: 'Five sleepers, to find the pace', fr: 'Cinq bêtes, pour trouver l’allure' },
  outer: { en: 'The outer row', fr: 'Le rang extérieur' },
  noted: { en: 'From here on, what you do is noted. A hundred sleepers in twenty families, from the left fire round the whole yard to the right one. It takes {time}, and nobody says a word until you are through.', fr: 'À partir d’ici, ce que vous faites est noté. Cent bêtes en vingt familles, depuis le feu de gauche, tout autour de la cour, jusqu’au feu de droite. Cela prend {time}, et personne ne dira un mot avant la fin.' },
  inner: { en: 'The inner row', fr: 'Le rang intérieur' },
  notedAgain: { en: 'This is noted again. A hundred sleepers, the other way round the yard. It takes {time}, as before.', fr: 'Ceci est de nouveau noté. Cent bêtes, en faisant le tour de la cour dans l’autre sens. Cela prend {time}, comme tout à l’heure.' },
  four: { en: 'about four minutes', fr: 'environ quatre minutes' },
  fiveAndHalf: { en: 'five and a half minutes', fr: 'cinq minutes et demie' },
  midnight: { en: 'Midnight', fr: 'Minuit' },
  low: { en: 'Behind you a hundred sleepers lie in the dark. The two fires at the pass have burnt low, and one log lies within your reach.', fr: 'Derrière vous, cent bêtes dorment dans le noir. Les deux feux du Défilé ont baissé, et il y a une bûche à portée de votre main.' },
  into: { en: 'Into {x}', fr: 'Dans {x}' },
  toShelf: { en: 'Leave it to Shelf', fr: 'Laisser faire Étagère' },
  flames: { en: 'In {x} the flames stand up. Shelf looks after the other one.', fr: 'Dans {x}, les flammes se redressent. Étagère s’occupe de l’autre.' },
  halves: { en: 'Shelf breaks the log over one knee and gives each fire a half.', fr: 'Étagère casse la bûche sur son genou et en donne une moitié à chaque feu.' },
  steps: { en: 'See who comes running', fr: 'Voir qui arrive en courant' },
  way: { en: 'Another way out', fr: 'Une autre sortie' },
  runs: { en: 'It is Whistle, out of breath. The inner row is a caravan of its own, and it does not go over the stone. It leaves by {way}.', fr: 'C’est Sifflet, hors d’haleine. Le rang intérieur est une autre caravane, et elle ne passe pas par la pierre. Elle sort par {way}.' },
  fiveShown: { en: 'Five of its loads show how that goes. None of this is noted.', fr: 'Cinq de ses charges montrent comment cela se passe. Rien de tout cela n’est noté.' },
  dawn: { en: 'A hat over the lantern', fr: 'Un chapeau sur la lanterne' },
  stars: { en: 'Nail hangs his hat over the lantern. For a while only the stars are left, and the lamps you have lit.', fr: 'Clou pose son chapeau sur la lanterne. Pendant un moment, il ne reste que les étoiles et les lampes que vous avez allumées.' },
  wave: { en: 'Then the rock turns pale, and two hundred sleepers stand up in one wave that runs round the yard. Both ways out are full at once. Tock, a small jar into the hollow, tock, a small jar, and each time the stone swings back a little more slowly.', fr: 'Puis la roche pâlit, et deux cents bêtes se lèvent en une seule vague qui fait le tour de la cour. Les deux sorties sont pleines en même temps. Toc, une petite jarre dans le creux, toc, une petite jarre, et chaque fois la pierre remonte un peu plus lentement.' },
  few: { en: 'A few things go wrong, as on any morning. Nail has forgotten his own load, Whistle has packed his the wrong way round on principle, and one sleeper refuses to wake up.', fr: 'Deux ou trois choses tournent mal, comme tous les matins. Clou a oublié sa propre charge, Sifflet a chargé la sienne à l’envers, par principe, et une bête refuse de se réveiller.' },
  last: { en: 'Last of all you walk over the stone yourself, with the flock behind you.', fr: 'Vous passez la pierre en dernier, le troupeau derrière vous.' },
  stepOff: { en: 'Step off the stone', fr: 'Descendre de la pierre' },
  water: { en: 'The water', fr: 'L’eau' },
  stays: { en: 'The stone stays down. Nobody says anything. Then the water comes, past your feet and out through the pass. Strainer has been filling the same cup since yesterday, and finishes that first.', fr: 'La pierre reste en bas. Personne ne dit rien. Puis l’eau arrive, passe à vos pieds et sort par le Défilé. Passoire remplit la même tasse depuis hier, et finit d’abord de la remplir.' },
  recall: { en: 'What was shown', fr: 'Ce qui a été montré' },
} satisfies Record<string, Text>

/** Who teaches each rule, and what they do once twelve lamps have shown enough, or three times not enough. */
const TEACHERS: Record<Row, { who: Text; enough: Text; helps: Text; on: Text }> = {
  0: {
    who: PEOPLE.nail,
    enough: { en: 'Nail has seen enough and picks up his basket. The outer row is waiting.', fr: 'Clou en a vu assez et ramasse son panier. Le rang extérieur attend.' },
    helps: { en: 'Nail walks beside you. Where a lamp is wanted, he points at it. This night is told to you at the end and counts for nothing.', fr: 'Clou marche à côté de vous. Quand il faut une lampe, il la montre du doigt. Cette nuit vous est racontée à la fin et ne compte pas.' },
    on: { en: 'Go to the outer row', fr: 'Aller au rang extérieur' },
  },
  1: {
    who: PEOPLE.whistle,
    enough: { en: 'Whistle has seen enough and goes to lie down under the big blanket. The inner row is waiting.', fr: 'Sifflet en a vu assez et va se coucher sous la grande couverture. Le rang intérieur attend.' },
    helps: { en: 'Whistle walks beside you. Where a lamp is wanted, he points at it. The inner row does not count then, and the outer one stays as it was.', fr: 'Sifflet marche à côté de vous. Quand il faut une lampe, il la montre du doigt. Le rang intérieur ne compte donc pas, et l’autre reste comme il était.' },
    on: { en: 'Go to the inner row', fr: 'Aller au rang intérieur' },
  },
}

/** A load that lies still, drawn or in words, and what there is to say about it. */
function Sight({ form, row, load, lit, n, words, children }: { form: Form; row: Row; load: Pick<Load, 'kind' | 'sign' | 'extra'> & { size?: number }; lit: boolean; n: number; words: boolean; children: ReactNode }): ReactElement {
  const say = useText()
  const pieces = piecesOf(form, row, load)
  const label = [...pieces.map(wordsOf), oddWords(load.extra)].flatMap((x) => (x ? [say(x)] : [])).join(' ')
  return (
    <li>
      {words ? <InWords pieces={pieces} extra={load.extra} /> : <Figure look={{ pieces, size: load.size ?? 1, extra: load.extra, lit, n }} label={label} />}
      <p>{children}</p>
    </li>
  )
}

/** The choice between drawings and words, open again before every row. */
function SeeAsk({ words, onWords }: { words: boolean; onWords: (words: boolean) => void }): ReactElement {
  const say = useText()
  return (
    <>
      <Pills legend={T.see} options={[{ value: 'drawn', label: T.drawn }, { value: 'words', label: T.words }]} value={words ? 'words' : 'drawn'} onChange={(v) => onWords(v === 'words')} />
      <p>{say(T.either)}</p>
    </>
  )
}

/** The rule in writing, for whoever would rather read it once more. */
function Recall({ form, row }: { form: Form; row: Row }): ReactElement {
  const say = useText()
  return (
    <details>
      <summary>{say(T.recall)}</summary>
      <p>{say(row === 0 ? RULE[form.family] : SECOND_RULE[form.second])}</p>
    </details>
  )
}

interface PracticeProps {
  form: Form
  row: Row
  how: How
  onWords: (words: boolean) => void
  clock: () => number
  onDone: (clear: boolean) => void
}

/** What is shown before a row: by Nail at the stone, by Whistle at the gap. */
function Shown({ form, row, how, onWords, heading, onGo }: Omit<PracticeProps, 'clock' | 'onDone'> & { heading: RefObject<HTMLHeadingElement | null>; onGo: () => void }): ReactElement {
  const say = useText()
  const rule = ruleOf(form, row)
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {say(row === 0 ? T.stone : T.way)}
      </h2>
      {row === 0 ? (
        <>
          <p>{say(T.spring)}</p>
          <Says who={PEOPLE.shelf}>{SAID.shards}</Says>
          <Says who={PEOPLE.nail}>{WHY[form.family === 0 ? 'cords' : 'nests']}</Says>
          <p>{say(T.seven)}</p>
        </>
      ) : (
        <>
          <p>{say(T.runs, { way: WAYS[form.second] })}</p>
          <Says who={PEOPLE.whistle}>{SAID.draw}</Says>
          <SeeAsk words={how.words} onWords={onWords} />
          <p>{say(T.fiveShown)}</p>
        </>
      )}
      <ol className="sights">
        {TOLD[rule].map((told, i) => {
          const load = SHOWN[row][i]
          return (
            load && (
              <Sight key={i} form={form} row={row} load={load} lit={load.lit} n={i + 3 * row} words={how.words}>
                {say(told)}
              </Sight>
            )
          )
        })}
      </ol>
      {how.words && <p>{say(OTHER_END[rule])}</p>}
      <Act primary label={T.yours} onClick={onGo} />
    </>
  )
}

/** One rule: shown once, then twelve sleepers, three times at most. Ends with whether it has come across. */
function Practice({ form, row, how, onWords, clock, onDone }: PracticeProps): ReactElement {
  const say = useText()
  const [phase, setPhase] = useState<'shown' | 'walk' | 'gone'>('shown')
  const [go, setGo] = useState(0)
  const [lit, setLit] = useState<readonly boolean[]>([])
  const heading = useArrival(`${phase}${go}`, null)
  const line = form.goes[row][go] ?? []
  const rule = ruleOf(form, row)
  const { who, enough, helps, on } = TEACHERS[row]

  if (phase === 'shown') return <Shown form={form} row={row} how={how} onWords={onWords} heading={heading} onGo={() => setPhase('walk')} />
  if (phase === 'walk') {
    const pass = (lamp: boolean): void => {
      const all = [...lit, lamp]
      setLit(all)
      if (all.length === line.length) setPhase('gone')
    }
    return (
      <>
        <h2 ref={heading} tabIndex={-1}>
          {say(T.twelve)}
        </h2>
        <p>{say(T.lights)}</p>
        <p>{say(T.press)}</p>
        <Lantern loads={line} passed={lit} piecesOf={(load) => piecesOf(form, row, load)} how={how} clock={clock} onPass={pass} helper={null}>
          <p>{say(T.sleeper, { n: Math.min(lit.length + 1, line.length), all: line.length })}</p>
        </Lantern>
        <Recall form={form} row={row} />
      </>
    )
  }

  const clear = proves(line, lit)
  const over = clear || go + 1 === PRACTICE_GOES
  const twice = toShowAgain(line, lit)
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {say(T.gone)}
      </h2>
      <p>{say(T.leave)}</p>
      <ol className="sights small">
        {line.map((load, i) => (
          <Sight key={i} form={form} row={row} load={load} lit={lit[i] === true} n={i} words={how.words}>
            {say(lit[i] ? T.wasLit : T.wasDark, { fate: FATES[rule][fateOf(load, lit[i] === true)] })}
          </Sight>
        ))}
      </ol>
      {!clear && (
        <>
          <p>{say(twice.length > 1 ? T.again : T.againOne, { who })}</p>
          <ol className="sights">
            {twice.map(({ at, slip }) => {
              const load = line[at]
              return load && (
                <Sight key={at} form={form} row={row} load={load} lit={lit[at] === true} n={at} words={how.words}>
                  {say(AGAIN[rule][slip])}
                </Sight>
              )
            })}
          </ol>
        </>
      )}
      {over && <p>{say(clear ? enough : helps)}</p>}
      {over ? (
        <Act primary label={on} onClick={() => onDone(clear)} />
      ) : (
        <Act
          primary
          label={T.others}
          onClick={() => {
            setGo(go + 1)
            setLit([])
            setPhase('walk')
          }}
        />
      )}
    </>
  )
}

/** Before anything else: who sleeps here, how the loads are to be met, and how fast. */
function Yard({ how, onHow, heading, known, onGo }: { how: How; onHow: (how: How) => void; heading: RefObject<HTMLHeadingElement | null>; known: boolean; onGo: () => void }): ReactElement {
  const say = useText()
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {say(T.yard)}
      </h2>
      <p>{say(T.sleep)}</p>
      <Says who={PEOPLE.nail}>{SAID.hands}</Says>
      <p>{say(T.wick)}</p>
      <p>{say(T.moves)}</p>
      <SeeAsk words={how.words} onWords={(words) => onHow({ ...how, words })} />
      <Pills legend={T.walk} options={[{ value: 1, label: T.usual }, { value: SLOWER, label: T.slower }]} value={how.pace} onChange={(pace) => onHow({ ...how, pace })} />
      <p>{say(T.slow)}</p>
      <Act primary label={known ? T.toYard : T.toStone} onClick={onGo} />
    </>
  )
}

/** The log and the two fires, while nothing is noted. */
function Midnight({ state, act, heading, onGo }: { state: State; act: (a: Action) => State; heading: RefObject<HTMLHeadingElement | null>; onGo: () => void }): ReactElement {
  const say = useText()
  const [left, setLeft] = useState(false)
  const fire = state.fed === null ? null : FIRES[state.fed]
  const told = useArrival<HTMLParagraphElement>(fire || left ? 'fed' : 'low', 'low')
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {say(T.midnight)}
      </h2>
      <p>{say(T.low)}</p>
      <div className="overhead">
        <Ring lit={state.lit} />
      </div>
      {!fire && !left && (
        <>
          {FIRES.map((x, i) => (
            <Act key={x.en} label={trBoth(T.into, { x })} onClick={() => act({ do: 'feed', fire: i === 0 ? 0 : 1 })} />
          ))}
          <Act label={T.toShelf} onClick={() => setLeft(true)} />
        </>
      )}
      {(fire || left) && (
        <>
          <p ref={told} tabIndex={-1}>
            {fire ? say(T.flames, { x: fire }) : say(T.halves)}
          </p>
          <Act primary label={T.steps} onClick={onGo} />
        </>
      )}
    </>
  )
}

/** The end of the night, the same for everybody whatever has been lit. */
function Dawn({ state, act, heading }: { state: State; act: (a: Action) => State; heading: RefObject<HTMLHeadingElement | null> }): ReactElement {
  const say = useText()
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {say(T.dawn)}
      </h2>
      <p>{say(T.stars)}</p>
      <div className="overhead">
        <Ring lit={state.lit} />
      </div>
      <p>{say(T.wave)}</p>
      <p>{say(T.few)}</p>
      <Says who={PEOPLE.nail}>{SAID.morning}</Says>
      <p>{say(T.last)}</p>
      <Act primary label={T.stepOff} onClick={() => act({ do: 'cross' })} />
    </>
  )
}

/** The narrow pass as a page: the same two hundred loads at the same pace, one after the other in the light of one lantern. */
export function Plain({ form, state, act, clock, known, proven }: PlainProps<Form, State, Action>): ReactElement {
  const say = useText()
  const [how, setHow] = useState<How>({ words: false, pace: 1 })
  /** Where somebody stands between the rows and before them; within a row the record knows. */
  const [stop, setStop] = useState<'yard' | 'stone' | 'five' | 'row' | 'gap'>('yard')
  const [five, setFive] = useState<readonly boolean[]>([])
  const [helped, setHelped] = useState(false)
  const row = rowAt(state)
  const part = state.crossed ? 'water' : row === 1 ? 'inner' : state.lit[1].length === ROW ? 'dawn' : row === 0 ? stop : stop === 'gap' ? 'gap' : 'midnight'
  const heading = useArrival(part, 'yard')
  const onWords = (words: boolean): void => setHow({ ...how, words })

  if (part === 'yard') return <Yard how={how} onHow={setHow} heading={heading} known={known} onGo={() => setStop(known ? 'five' : 'stone')} />
  if (part === 'stone' || part === 'gap') {
    const done = (clear: boolean): void => {
      if (part === 'gap') {
        act({ do: 'turn', clear })
        return
      }
      proven(clear)
      setHelped(!clear)
      setStop('row')
    }
    return <Practice key={part} form={form} row={part === 'stone' ? 0 : 1} how={how} onWords={onWords} clock={clock} onDone={done} />
  }
  if (part === 'five') {
    const line = (form.goes[0][0] ?? []).slice(EASY)
    return (
      <>
        <h2 ref={heading} tabIndex={-1}>
          {say(T.five)}
        </h2>
        <p>{say(T.knows)}</p>
        <p>{say(T.press)}</p>
        <Lantern
          loads={line}
          passed={five}
          piecesOf={(load) => piecesOf(form, 0, load)}
          how={how}
          clock={clock}
          onPass={(lit) => {
            setFive([...five, lit])
            if (five.length + 1 === line.length) setStop('row')
          }}
          helper={null}
        >
          <p>{say(T.sleeper, { n: Math.min(five.length + 1, line.length), all: line.length })}</p>
        </Lantern>
        <Recall form={form} row={0} />
      </>
    )
  }
  if (part === 'midnight') return <Midnight state={state} act={act} heading={heading} onGo={() => setStop('gap')} />
  if (part === 'dawn') return <Dawn state={state} act={act} heading={heading} />
  if (row === null)
    return (
      <>
        <h2 ref={heading} tabIndex={-1}>
          {say(T.water)}
        </h2>
        <p>{say(T.stays)}</p>
        <Says who={PEOPLE.strainer}>{SAID.spring}</Says>
      </>
    )

  const passed = state.lit[row]
  const pass = (lit: boolean): void => {
    if (passed.length === 0) {
      if (how.pace > 1) act({ do: 'slow' })
      if (how.words) act({ do: 'words', row })
    }
    act({ do: 'pass', lit })
  }
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {say(row === 0 ? T.outer : T.inner)}
      </h2>
      <p>{say(row === 0 ? T.noted : T.notedAgain, { time: how.pace > 1 ? T.fiveAndHalf : T.four })}</p>
      {row === 0 && <Says who={PEOPLE.nail}>{SAID.strap}</Says>}
      <Lantern
        key={row}
        loads={form.rows[row]}
        passed={passed}
        piecesOf={(load) => piecesOf(form, row, load)}
        how={how}
        clock={clock}
        onPass={pass}
        onRest={() => act({ do: 'rest' })}
        helper={row === 0 ? (helped ? PEOPLE.nail : null) : state.turned ? null : PEOPLE.whistle}
      >
        <Ring lit={state.lit} />
        <p>{say(T.family, { n: Math.min(Math.floor(passed.length / FAMILY) + 1, ROW / FAMILY), all: ROW / FAMILY })}</p>
      </Lantern>
      <Recall form={form} row={row} />
    </>
  )
}
