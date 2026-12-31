import { useEffect, useRef, useState, type ReactNode } from 'react'
import { trBoth, type Text } from '@/i18n/text'
import { useText } from '@/ui/hooks'
import { Act, Says } from '@/ui/plain/parts'
import type { PlainProps } from '../contract'
import { LAMPS, other, SIDES, type Action, type Both, type Form, type Side, type State, type Thing } from './rules'
import { amiss, castOf, fromBehind, fromRope, PRACTICE, proofOf, reach, roundOf, somebodyAt, walkOn, whenAsked, whose, withHand, type Cast, type Practice, type Somebody } from './scene'
import { AGAIN, BENCH, BESIDE, ENDING, ENOUGH, KETTLE, LAST, LESSON, LESSON_LOADS, NEIGHBOURS, OPENING, SNUFFER, TOY } from './story'

const T = {
  road: { en: 'The lamp on the road', fr: 'La lampe de la route' },
  unnoted: { en: 'Nothing is noted here yet.', fr: 'Ici, rien n’est encore noté.' },
  noted: { en: 'From here on, what you do is noted.', fr: 'À partir d’ici, ce que vous faites est noté.' },
  hoist: { en: 'Hoist the lamp', fr: 'Hisser la lampe' },
  watch: { en: 'Snuffer goes first', fr: 'Éteignoir montre' },
  wait: { en: 'Wait with her', fr: 'Attendre avec elle' },
  yours: { en: 'Your turn', fr: 'À vous' },
  walkOn: { en: 'Walk on to Snuffer', fr: 'Rejoindre Éteignoir' },
  begin: { en: 'The next lantern', fr: 'La lanterne suivante' },
  lamp: { en: 'Lamp {n} of {all}', fr: 'Lampe {n} sur {all}' },
  round: { en: 'Go round behind {name}', fr: 'Passer derrière {name}' },
  touch: { en: 'Touch {whose} sleeve', fr: 'Toucher la manche {whose}' },
  beside: { en: 'Beside the rope', fr: 'À côté de la corde' },
  next: { en: 'Hoist the next lamp', fr: 'Hisser la lampe suivante' },
  bench: { en: 'Try the bench', fr: 'Essayer le banc' },
  cushion: { en: 'Sit down on that cushion', fr: 'Prendre place sur ce coussin' },
  level: { en: 'Twenty cushions', fr: 'Vingt coussins' },
} satisfies Record<string, Text>

/** Said once, under the first lamp, and what a hand is: one for each set of rules. */
const CIRCLE: readonly [Text, Text] = [
  { en: 'The lantern climbs, and its circle opens. Two people stand in it, and near each of them lies a loose stick.', fr: 'La lanterne monte, et son cercle s’ouvre. Deux personnes s’y trouvent, et près de chacune est posé un bâton.' },
  { en: 'The lantern climbs, and its circle opens. Two people are in it, each with a trunk nearby, and every trunk has a strap.', fr: 'La lanterne monte, et son cercle s’ouvre. Deux personnes s’y trouvent, chacune avec une malle tout près, et chaque malle a une sangle.' },
]
const HAND: readonly [Text, Text] = [
  { en: 'Give {name} the stick', fr: 'Donner le bâton à {name}' },
  { en: 'Haul {whose} trunk away', fr: 'Tirer plus loin la malle {whose}' },
]

const whole = (words: string): string => `${words.charAt(0).toUpperCase()}${words.slice(1)}.`
const sentence = ({ en, fr }: Text): Text => ({ en: whole(en), fr: whole(fr) })

function Words({ children }: { children: Text }): React.ReactElement {
  return <p>{useText()(children)}</p>
}

/** What has come of doing something, line by line, told aloud as it is added. Takes no room as long as there is nothing. */
function Told({ children }: { children: readonly Text[] }): React.ReactElement {
  return (
    <div aria-live="polite">
      {children.map((words) => (
        <Words key={words.en}>{words}</Words>
      ))}
    </div>
  )
}

/** A part of a page with a name of its own. */
function Part({ children }: { children: ReactNode }): React.ReactElement {
  return <section style={{ margin: '1.7rem 0' }}>{children}</section>
}

/** One page of the visit. Each new one takes the focus to its heading, so that whoever reads by ear goes on from the top. */
function Page({ title, first = false, children }: { title: Text; first?: boolean; children: ReactNode }): React.ReactElement {
  const say = useText()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!first) heading.current?.focus()
  }, [first])
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {say(title)}
      </h2>
      {children}
    </>
  )
}

interface MeetingProps {
  who: Somebody
  looked: boolean
  asked: boolean
  hand: boolean
  /** Left out where nothing hides anything. */
  onLook?: () => void
  onAsk: () => void
  onHand: () => void
}

/** Somebody in the light: what one sees of them, what has come of going there, and what is left to do. */
function Meeting({ who, looked, asked, hand, onLook, onAsk, onHand }: MeetingProps): React.ReactElement {
  const say = useText()
  const heading = useRef<HTMLHeadingElement>(null)
  const names = { name: who.name, whose: whose(who.name) }
  // The button that was pressed goes, so the focus waits at the name it belonged to.
  const then = (act: () => void) => (): void => {
    act()
    heading.current?.focus({ preventScroll: true })
  }
  return (
    <Part>
      <h3 ref={heading} tabIndex={-1}>
        {say(who.name)}
      </h3>
      {fromRope(who).map((words) => (
        <Words key={words.en}>{words}</Words>
      ))}
      <Told>{[...(looked ? [fromBehind(who)] : []), ...(asked ? [whenAsked(who)] : []), ...(hand ? [withHand(who)] : [])]}</Told>
      {!hand && (
        <>
          {onLook && !looked && !asked && <Act label={trBoth(T.round, names)} onClick={then(onLook)} />}
          {!asked && <Act label={trBoth(T.touch, names)} onClick={then(onAsk)} />}
          <Act label={trBoth(HAND[who.family], names)} onClick={then(onHand)} />
        </>
      )}
    </Part>
  )
}

/** The thing beside the rope. Nobody mentions it, so nothing here does either. */
function Beside({ thing, mended, onMend }: { thing: Thing; mended: boolean; onMend: (on: boolean) => void }): React.ReactElement {
  const say = useText()
  const words = BESIDE[thing.kind]
  const [touched, setTouched] = useState(false)
  return (
    <Part>
      <h3>{say(T.beside)}</h3>
      <Words>{sentence(thing.wrong ? words.wrong : words.odd)}</Words>
      <Told>{mended ? [words.mended] : touched ? [words.asItWas] : []}</Told>
      <Act
        label={mended ? words.back : words.mend}
        onClick={() => {
          setTouched(true)
          onMend(!mended)
        }}
      />
    </Part>
  )
}

/** The first lamp stands on the road. Snuffer shows what is asked, then three rounds with the beast; nothing of it is noted. */
function Road({ form, proven, onBegin }: { form: Form; proven: (ok: boolean) => void; onBegin: () => void }): React.ReactElement {
  const { family, lesson } = form
  const words = LESSON[family]
  const [step, setStep] = useState<'dark' | 'shown' | 'tried'>('dark')
  const [practice, setPractice] = useState<Practice>(PRACTICE)
  /** What Snuffer did after the last round. */
  const [after, setAfter] = useState<Text[]>([])

  if (step === 'dark')
    return (
      <Page key="dark" first title={T.road}>
        <Words>{OPENING.cart}</Words>
        <Words>{OPENING.swing}</Words>
        <Says who={KETTLE}>{OPENING.kettle}</Says>
        <Words>{OPENING.why[family]}</Words>
        <Words>{OPENING.rope}</Words>
        <Says who={SNUFFER}>{OPENING.snuffer}</Says>
        <Act primary label={T.hoist} onClick={() => setStep('shown')} />
      </Page>
    )
  if (step === 'shown') {
    const { caller } = lesson.shown
    const [fine, stuck] = [NEIGHBOURS[caller], NEIGHBOURS[other(caller)]]
    return (
      <Page key="shown" title={T.watch}>
        {words.shown.map((line) => (
          <Words key={line.en}>{trBoth(line, { fine, stuck, whoseFine: whose(fine), whoseStuck: whose(stuck) })}</Words>
        ))}
        <Act primary label={T.wait} onClick={() => setStep('tried')} />
      </Page>
    )
  }

  const round = roundOf(lesson, practice)
  if (!round)
    return (
      <Page key="over" title={T.begin}>
        {after.map((line) => (
          <Words key={line.en}>{line}</Words>
        ))}
        <Words>{ENOUGH}</Words>
        <Words>{T.noted}</Words>
        <Act primary label={T.next} onClick={onBegin} />
      </Page>
    )
  const goOn = (): void => {
    const next = walkOn(lesson, practice)
    const ok = proofOf(lesson, next)
    if (ok !== null) proven(ok)
    setAfter(ok === false ? [words.together] : amiss(round, practice).map((who) => trBoth(round.stuck[who] ? words.missing : words.needless, { whose: whose(NEIGHBOURS[who]) })))
    setPractice(next)
  }
  const rounds = practice.done + practice.slips
  return (
    <Page key={rounds} title={T.yours}>
      {rounds === 0 && <Words>{T.unnoted}</Words>}
      {after.map((line) => (
        <Words key={line.en}>{line}</Words>
      ))}
      <Words>{rounds === 0 ? words.first : words.again}</Words>
      {SIDES.map((side) => (
        <Meeting
          key={side}
          who={{ family, name: NEIGHBOURS[side], load: LESSON_LOADS[family], stuck: round.stuck[side], view: 'open', calls: round.caller === side }}
          looked={false}
          asked={practice.asked[side]}
          hand={practice.hand[side]}
          onAsk={() => setPractice(reach(practice, 'asked', side))}
          onHand={() => setPractice(reach(practice, 'hand', side))}
        />
      ))}
      <Act primary label={T.walkOn} onClick={goOn} />
    </Page>
  )
}

/** One lamp: the bench behind it, the two in its light, the thing beside its rope, and the way on. */
function Lamp({ form, state, cast, act, onNext }: { form: Form; state: State; cast: Cast; act: (a: Action) => void; onNext: () => void }): React.ReactElement {
  const lamp = state.lit.length - 1
  // Whoever stood under the lamp before is sitting down by now.
  const [a, b] = cast[lamp - 1] ?? NEIGHBOURS
  const [sat, setSat] = useState(0)
  const thing = form.things[lamp]
  const last = lamp === LAMPS - 1
  const done = (list: readonly Both[], who: Side): boolean => list[lamp]?.[who] ?? false
  return (
    <Page title={trBoth(T.lamp, { n: lamp + 1, all: LAMPS })}>
      <Words>{trBoth(BENCH[lamp] as Text, { a, b })}</Words>
      {lamp === 0 && <Words>{CIRCLE[form.family]}</Words>}
      {SIDES.map((side) => {
        const who = somebodyAt(form, cast, lamp, side)
        return (
          <Meeting
            key={side}
            who={who}
            looked={done(state.looked, side)}
            asked={done(state.asked, side)}
            hand={done(state.hand, side)}
            {...(who.view === 'open' ? {} : { onLook: () => act({ do: 'look', lamp, who: side }) })}
            onAsk={() => act({ do: 'ask', lamp, who: side })}
            onHand={() => act({ do: 'hand', lamp, who: side })}
          />
        )
      })}
      {thing && <Beside thing={thing} mended={state.fate[lamp] === 'moved'} onMend={(on) => act({ do: 'mend', thing: lamp, on })} />}
      {last && <Words>{LAST}</Words>}
      <Act primary label={last ? T.cushion : T.next} onClick={last ? () => act({ do: 'come' }) : onNext} />
      <Act
        label={T.bench}
        onClick={() => {
          setSat(sat + 1)
          act({ do: 'sit' })
        }}
      />
      <Told>{sat === 0 ? [] : [trBoth(TOY[(sat - 1) % TOY.length] as Text, { name: b, whose: whose(b) })]}</Told>
    </Page>
  )
}

/** All twenty sit there, and nothing counts any more. */
function Ending({ form, cast }: { form: Form; cast: Cast }): React.ReactElement {
  const [a, b] = cast[LAMPS - 1] ?? NEIGHBOURS
  // Whoever held the washing line, or met a trunk.
  const teller = cast.flat()[form.lamps.flat().findIndex((p) => (form.family === 0 ? p.what === 0 : p.stuck))]
  return (
    <Page title={T.level}>
      <Words>{trBoth(ENDING.level, { a, b })}</Words>
      <Words>{ENDING.bird}</Words>
      <Words>{ENDING.water}</Words>
      <Words>{ENDING.bath}</Words>
      <Says>{ENDING.talk}</Says>
      <Words>{ENDING.custom}</Words>
      {teller && <Says who={teller}>{ENDING.tale[form.family]}</Says>}
      <Says who={KETTLE}>{ENDING.kettle}</Says>
    </Page>
  )
}

/** The evening as pages: the same camp, the same people, the same record, worked with buttons and read in sentences. */
export function Plain({ form, state, act, tale, known, proven }: PlainProps<Form, State, Action>): React.ReactElement {
  const cast = castOf(tale.seed)
  // Whoever hoists a lamp has the thing beside its rope before their eyes.
  const hoist = (): void => {
    const lamp = state.lit.length
    act({ do: 'light', lamp })
    act({ do: 'pass', thing: lamp })
  }
  if (state.come) return <Ending form={form} cast={cast} />
  if (state.lit.length > 0) return <Lamp key={state.lit.length} form={form} state={state} cast={cast} act={act} onNext={hoist} />
  if (!known) return <Road form={form} proven={proven} onBegin={hoist} />
  return (
    <Page first title={T.begin}>
      <Words>{AGAIN}</Words>
      <Words>{T.noted}</Words>
      <Act primary label={T.next} onClick={hoist} />
    </Page>
  )
}
