import { useEffect, useRef, useState } from 'react'
import { plural, trBoth, type Text } from '@/i18n/text'
import { useText } from '@/ui/hooks'
import { Act, Grid, Live, Says } from '@/ui/plain/parts'
import { PRACTICE_GOES } from '../common'
import type { PlainProps } from '../contract'
import type { Law } from './crews'
import { act as play, hauled, lineOf, over, toCome, together, waving, type Action, type Crew, type Form, type State } from './pull'
import { again, demonstrated, lookedAt, pedlarsOf, PRACTICE, stands, type Look } from './scene'
import type { Line } from './song'
import { HINGE, HOME, LIES, MENDED, PRACTISING, PUSHED, SAY, SHOWN, SWAPPED, WORKS, type Pedlar, type Work } from './story'
import './ropes.css'

const T = {
  rules: { en: 'How it works', fr: 'Comment ça marche' },
  works: {
    en: 'There are four works, with one person at each. At the long rope one walks backwards, at the winch one turns, at the cart one pushes, and at the crane one hangs from the hook.',
    fr: 'Il y a quatre postes, avec une personne à chacun. À la longue corde on marche à reculons, au treuil on tourne, au chariot on pousse, et à la grue on se pend au crochet.',
  },
  knots: {
    all: {
      en: 'Rope comes in by whole knots, up to three. How many depends on who stands where, and it stays the same: whoever brings in two at the winch brings in two there every time. When the crew hauls, the mast goes up by all their knots together.',
      fr: 'La corde vient par nœuds entiers, trois au plus. Combien, cela dépend de qui est où, et cela ne change pas : qui en ramène deux au treuil y en ramène deux à chaque fois. Quand l’équipe tire, le mât monte de tous ces nœuds ensemble.',
    },
    least: {
      en: 'Rope comes in by whole knots, up to three. How many depends on who stands where, and it stays the same: whoever brings in two at the winch brings in two there every time. The four ropes hold one ring, and a ring that is pulled on one side jams like a drawer. When the crew hauls, it goes up by as many knots as the side that brings in least.',
      fr: 'La corde vient par nœuds entiers, trois au plus. Combien, cela dépend de qui est où, et cela ne change pas : qui en ramène deux au treuil y en ramène deux à chaque fois. Les quatre cordes tiennent un même anneau, et un anneau qu’on tire de travers se coince comme un tiroir. Quand l’équipe tire, il monte d’autant de nœuds que le côté qui en ramène le moins.',
    },
  },
  steps: {
    all: {
      en: 'First you lead people by the arm to other works, as often as you like; two of them always change places. Then Hinge climbs on her washtub and sings them a song of three lines. In each line rope runs out somewhere, and when they haul it has to come in again first, unless you are holding that rope. You can hold one rope at a time.',
      fr: 'D’abord, vous menez les gens par le bras à d’autres postes, autant de fois que vous voulez ; ce sont toujours deux personnes qui échangent leurs places. Puis Charnière monte sur son baquet et leur chante une chanson de trois vers. À chaque vers, de la corde file quelque part, et quand l’équipe tire, il faut d’abord la ramener, sauf si vous retenez cette corde. Vous ne pouvez en retenir qu’une à la fois.',
    },
    least: {
      en: 'First you lead people by the arm to other works, as often as you like; two of them always change places. Then Hinge climbs on her washtub and sings them a song of three lines. In each line rope runs out somewhere, and when they haul it has to come in again first, unless somebody helps to hold it. For that you can fetch one of the crew. The rope they leave behind brings in nothing meanwhile, unless it is wound round its post.',
      fr: 'D’abord, vous menez les gens par le bras à d’autres postes, autant de fois que vous voulez ; ce sont toujours deux personnes qui échangent leurs places. Puis Charnière monte sur son baquet et leur chante une chanson de trois vers. À chaque vers, de la corde file quelque part, et quand l’équipe tire, il faut d’abord la ramener, sauf si quelqu’un aide à la retenir. Pour cela, vous pouvez aller chercher une personne de l’équipe. La corde qu’elle laisse ne ramène rien pendant ce temps, sauf si elle est enroulée autour du poteau.',
    },
  },
  small: { en: 'The small pole', fr: 'La petite perche' },
  pole: {
    all: { en: 'By the road lies a small pole with an awning flat on the sand, and three ropes to it.', fr: 'Au bord de la route est couchée une petite perche, son auvent à plat sur le sable, avec trois cordes.' },
    least: { en: 'By the road stands a small pole. Its awning has slid to the ground on its ring, and three ropes lead to it.', fr: 'Au bord de la route se dresse une petite perche. Son auvent a glissé jusqu’au sol avec son anneau, et trois cordes y mènent.' },
  },
  aim: {
    all: { en: 'Seventeen knots in three hauls, and the pole stands.', fr: 'Dix-sept nœuds en trois fois, et la perche est debout.' },
    least: { en: 'Five knots in three hauls, and the awning is up.', fr: 'Cinq nœuds en trois fois, et l’auvent est en haut.' },
  },
  unnoted: { en: 'Nothing is noted here yet.', fr: 'Ici, rien n’est encore noté.' },
  noted: { en: 'From here on, what you do is noted.', fr: 'À partir d’ici, ce que vous faites est noté.' },
  short: {
    all: { en: '{n} in three hauls, and that is not quite enough. The pole sinks back, softly, on everybody.', fr: '{n} en trois fois, et ce n’est pas tout à fait assez. La perche redescend, tout doucement, sur tout le monde.' },
    least: { en: '{n} in three hauls, and that is not quite enough. The awning slides back down, softly, on everybody.', fr: '{n} en trois fois, et ce n’est pas tout à fait assez. L’auvent redescend, tout doucement, sur tout le monde.' },
  },
  look: {
    nothing: { en: 'They all look at {work}: nothing comes in there.', fr: 'Tous regardent {work} : rien n’y vient.' },
    little: { en: 'They all look at {work}: only one knot comes in there.', fr: 'Tous regardent {work} : il n’y vient qu’un nœud.' },
    hanging: { en: 'They all look at {work}: that rope was hanging lowest when the crew hauled.', fr: 'Tous regardent {work} : c’est cette corde qui pendait le plus bas quand l’équipe a tiré.' },
    left: { en: 'They all look at {work}: nobody was left there when the crew hauled.', fr: 'Tous regardent {work} : il n’y avait plus personne quand l’équipe a tiré.' },
  },
  helped: {
    all: { en: 'She leads Ladle back to the long rope and Colander back to the winch. Tray sings, and each time Hinge runs to the rope that hangs lowest. The pole goes up.', fr: 'Elle ramène Louche à la longue corde et Faisselle au treuil. Plateau chante, et Charnière court chaque fois à la corde qui pend le plus bas. La perche se dresse.' },
    least: { en: 'She leads Ladle back to the long rope and Colander back to the winch. Tray sings and Hinge runs. Each time she fetches whoever has their rope wound round its post, and the awning goes up.', fr: 'Elle ramène Louche à la longue corde et Faisselle au treuil. Plateau chante et Charnière court. Chaque fois, elle va chercher la personne dont la corde est enroulée au poteau, et l’auvent monte.' },
  },
  shade: { en: 'The awning is up. Ladle, Colander and Tray lie down under it and are not seen upright again.', fr: 'L’auvent est en haut. Louche, Faisselle et Plateau se couchent dessous, et on ne les revoit plus debout.' },
  go: { en: 'Follow Hinge to the mast', fr: 'Suivre Charnière jusqu’au mât' },
  pull: { en: 'Pull {n} of {all}', fr: 'Levée {n} sur {all}' },
  lead: { en: 'Who brings in how much, and where? Press a field to lead somebody there.', fr: 'Qui ramène combien, et où ? Touchez une case pour y mener quelqu’un.' },
  seen: { en: 'Knots seen so far', fr: 'Nœuds vus jusqu’ici' },
  who: { en: 'Who', fr: 'Qui' },
  here: { en: 'here', fr: 'ici' },
  isHere: { en: '{who} stands {at}: {n}', fr: '{who} est {at} : {n}' },
  leadTo: { en: '{n}: lead {who} {to}', fr: '{n} : mener {who} {to}' },
  brings: { en: '{who} goes {to} and brings in {n}.', fr: '{who} va {to} et ramène {n}.' },
  sing: { en: 'Wave to Hinge to sing', fr: 'Faire signe à Charnière de chanter' },
  coughs: { en: 'Hinge has one foot on her washtub and coughs. Nobody has changed places this time. She sings when you wave again.', fr: 'Charnière a déjà un pied sur son baquet, et tousse. Cette fois, personne n’a changé de place. Elle chantera au prochain signe.' },
  line: [
    { en: 'First line of the song', fr: 'Premier vers' },
    { en: 'Second line of the song', fr: 'Deuxième vers' },
    { en: 'Third line of the song', fr: 'Troisième vers' },
  ],
  waves: { en: '{at} {who} waves.', fr: '{at}, {who} fait signe.' },
  wavesToo: { en: '{who} waves.', fr: '{who} fait signe.' },
  spare: { en: '{at} {who} sits down and chews a straw: that rope is wound round its post.', fr: '{at}, {who} s’assied et mâchonne une paille : cette corde est enroulée autour du poteau.' },
  ropes: { en: 'The ropes now', fr: 'Les cordes maintenant' },
  work: { en: 'Work', fr: 'Poste' },
  hangs: { en: 'How it hangs', fr: 'Comment elle pend' },
  tight: { en: 'tight', fr: 'tendue' },
  out: { en: '{n} out', fr: '{n} de mou' },
  wave: { en: 'waves', fr: 'fait signe' },
  wound: { en: 'wound round its post', fr: 'enroulée au poteau' },
  yours: { en: 'you hold it', fr: 'vous la retenez' },
  helps: { en: '{who} helps', fr: '{who} aide' },
  away: { en: 'nobody there', fr: 'plus personne' },
  hold: { en: 'Hold', fr: 'Retenir' },
  letGo: { en: 'Let go', fr: 'Lâcher' },
  fetch: { en: 'Fetch', fr: 'Prendre' },
  leave: { en: 'Leave', fr: 'Laisser' },
  bring: { en: 'Bring here', fr: 'Mener ici' },
  sendBack: { en: 'Send back', fr: 'Renvoyer' },
  others: { en: 'The other ropes stay as they are.', fr: 'Les autres cordes ne bougent pas.' },
  held: { en: 'Hinge holds the last note and grows redder. Nobody has hold of a rope yet.', fr: 'Charnière tient la dernière note et rougit de plus en plus. Personne ne retient encore de corde.' },
  haul: { en: 'Let them haul', fr: 'Laisser l’équipe tirer' },
  hauled: { en: 'The crew hauls: {list}.', fr: 'L’équipe tire : {list}.' },
  part: { en: '{n} {at}', fr: '{n} {at}' },
  rise: {
    all: { en: 'That makes {n} together.', fr: 'Cela fait {n} en tout.' },
    least: { en: 'The ring goes up by {n}, as many as the side that brings in least.', fr: 'L’anneau monte de {n}, autant que le côté qui en ramène le moins.' },
  },
  still: {
    all: { en: 'Nothing moves.', fr: 'Rien ne bouge.' },
    least: { en: 'One side brings in nothing, so the ring does not move.', fr: 'Un côté ne ramène rien, et l’anneau ne bouge pas.' },
  },
  stands: { all: { en: 'It stands', fr: 'Il est debout' }, least: { en: 'It is up', fr: 'Elle est en haut' } },
} satisfies Record<string, Text | Text[] | Record<Law, Text> | Record<Look['why'], Text>>

const EN = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
const FR = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze']
const knots = (n: number): Text => (n === 0 ? { en: 'nothing', fr: 'rien' } : { en: `${EN[n] ?? n} ${plural(n, 'knot', 'knots')}`, fr: `${FR[n] ?? n} ${plural(n, 'nœud', 'nœuds', 'fr')}` })
const big = (x: Text): Text => ({ en: x.en.charAt(0).toUpperCase() + x.en.slice(1), fr: x.fr.charAt(0).toUpperCase() + x.fr.slice(1) })
const runOut = (n: number): Text => ({ en: `${knots(n).en} ${n === 1 ? 'runs' : 'run'} out`, fr: `${knots(n).fr} ${n === 1 ? 'file' : 'filent'}` })
const joined = (list: readonly Text[], by = ' '): Text => ({ en: list.map((x) => x.en).join(by), fr: list.map((x) => x.fr).join(by) })
const workAt = (work: number): Work => WORKS[work] as Work

interface Cast {
  form: Form
  state: State
  people: readonly Pedlar[]
}
const nameAt = ({ state, people }: Cast, work: number): Text => (people[state.posts[work] as number] as Pedlar).name

/** What happens at the ropes, in the order of the arc: whose rope runs out, who waves, who sits down. */
function opening(cast: Cast, line: Line, only?: readonly number[]): Text {
  const { state } = cast
  return joined(
    (only ?? [...state.posts.keys()]).flatMap((work) => {
      const who = nameAt(cast, work)
      const { runs } = workAt(work)
      const at = big(workAt(work).at)
      const out = state.out[work] as number
      return [
        ...(out > 0 ? [trBoth(runs, { n: runOut(out), who })] : []),
        ...(waving(line, state).includes(work) ? [trBoth(out > 0 ? T.wavesToo : T.waves, { who, at })] : []),
        ...(line.free === work ? [trBoth(T.spare, { who, at })] : []),
      ]
    }),
  )
}

/** What a haul brought in, rope by rope, and what became of it. */
function result(form: Form, before: State): Text {
  const each = hauled(form, before)
  const list = joined(each.map((n, work) => trBoth(T.part, { n: knots(n), at: workAt(work).at })), ', ')
  const rise = together(form.law, each)
  return joined([trBoth(T.hauled, { list }), trBoth((rise > 0 ? T.rise : T.still)[form.law], { n: knots(rise) })])
}

/** Who brings in how much, as far as anybody has seen it; every field leads somebody there. */
function Places({ cast, onLead }: { cast: Cast; onLead: (who: number, work: number) => void }): React.ReactElement {
  const say = useText()
  const { form, state, people } = cast
  const crew = form.crews[state.at] as Crew
  return (
    <>
      <p>{say(T.lead)}</p>
      <div className="mast">
        <Grid
          caption={T.seen}
          head={[say(T.who), ...state.posts.map((_, work) => say(workAt(work).short))]}
          rows={crew.who.map((person) => {
            const { name } = people[person] as Pedlar
            return [
              say(name),
              ...state.posts.map((there, work) => {
                const here = there === person
                const n = state.shown[person]?.[work] ? String(form.can[person]?.[work]) : '?'
                const { at, to } = workAt(work)
                return (
                  <button key={work} type="button" className="act" aria-pressed={here} aria-label={say(trBoth(here ? T.isHere : T.leadTo, { n, who: name, at, to }))} onClick={() => onLead(person, work)}>
                    {n}
                    {here && <small>{say(T.here)}</small>}
                  </button>
                )
              }),
            ]
          })}
        />
      </div>
    </>
  )
}

/** A rope between its two posts, as deep in the middle as knots have run out. */
function Slack({ out, wound }: { out: number; wound: boolean }): React.ReactElement {
  const low = 7 + 15 * out
  return (
    <svg viewBox="0 0 72 30" aria-hidden="true">
      <path className="post" d="M4 28V5M68 28V5" />
      <path d={`M4 7Q36 ${low} 68 7`} />
      {wound && <path d="M1 11h6M1 15h6M1 19h6" />}
    </svg>
  )
}

/** The four ropes while a line is sung. The first set lends one's own hands, the second somebody else's. */
function Ropes({ cast, line, act }: { cast: Cast; line: Line; act: (a: Action) => void }): React.ReactElement {
  const say = useText()
  const { form, state } = cast
  const [arm, setArm] = useState<number | null>(null)
  const { help } = state
  const button = (label: Text, more: Text, onClick: () => void, pressed = false): React.ReactElement => (
    <button type="button" className="act" aria-pressed={pressed} aria-label={`${say(label)}, ${say(more)}`} onClick={onClick}>
      {say(label)}
    </button>
  )
  const own = (work: number): React.ReactElement => (help?.rope === work ? button(T.letGo, workAt(work).name, () => act({ do: 'hand', rope: null }), true) : button(T.hold, workAt(work).name, () => act({ do: 'hand', rope: work })))
  /** Everybody is taken by the arm in the same way, whether they stand at their own rope or help at another. */
  const lent = (work: number): React.ReactElement => {
    if (arm === null) return button(T.fetch, nameAt(cast, work), () => setArm(work))
    const who = nameAt(cast, arm)
    const lead = (rope: number | null) => () => {
      act({ do: 'lend', who: state.posts[arm] as number, rope })
      setArm(null)
    }
    if (work === (help?.from === arm ? help.rope : arm)) return button(T.leave, who, () => setArm(null), true)
    return work === arm ? button(T.sendBack, who, lead(null)) : button(T.bring, joined([who, workAt(work).to]), lead(work))
  }
  const hangs = (work: number): Text => {
    const out = state.out[work] as number
    const away = help?.from === work && line.free !== work
    return joined(
      [
        away ? T.away : out > 0 ? trBoth(T.out, { n: knots(out) }) : line.free === work ? T.wound : T.tight,
        ...(!away && waving(line, state).includes(work) ? [T.wave] : []),
        ...(help?.rope === work ? [help.from === null ? T.yours : trBoth(T.helps, { who: nameAt(cast, help.from) })] : []),
      ],
      ', ',
    )
  }
  return (
    <div className="mast">
      <Grid
        caption={T.ropes}
        head={[say(T.work), '', say(T.hangs), '']}
        rows={state.posts.map((_, work) => [
          <>
            {say(workAt(work).short)}
            <br />
            <span style={{ fontWeight: 400 }}>{say(nameAt(cast, work))}</span>
          </>,
          <Slack key="slack" out={help?.rope === work ? 0 : help?.from === work && line.free !== work ? 3 : (state.out[work] as number)} wound={line.free === work} />,
          say(hangs(work)),
          form.law === 'all' ? own(work) : lent(work),
        ])}
      />
    </div>
  )
}

/** One pull, from the first change of places to the last haul. The small pole is worked in the same way as the mast. */
function Pull({ cast, heard, act, heading }: { cast: Cast; heard: Text | null; act: (a: Action, told?: Text) => State; heading: React.Ref<HTMLHeadingElement> }): React.ReactElement {
  const say = useText()
  const { form, state, people } = cast
  /** What has come of the last thing somebody did; null at the beginning of a line. */
  const [said, setSaid] = useState<Text | null>(null)
  const line = lineOf(form, state)

  if (!line) {
    const lead = (who: number, work: number): void => {
      const other = state.posts[work] as number
      if (other === who) return
      act({ do: 'lead', who, work })
      const told = (person: number, to: number): Text => trBoth(T.brings, { who: (people[person] as Pedlar).name, to: workAt(to).to, n: knots(form.can[person]?.[to] ?? 0) })
      setSaid(joined([told(who, work), told(other, state.posts.indexOf(who))]))
    }
    const sing = (): void => {
      // One press too early must not cost a whole crew: as long as nobody has moved, she waits for a second sign.
      if (said === null && state.logs.at(-1)?.changes === 0) {
        setSaid(T.coughs)
        return
      }
      setSaid(null)
      act({ do: 'raise' })
    }
    return (
      <>
        <Places cast={cast} onLead={lead} />
        <Live>{said}</Live>
        <Act primary label={T.sing} onClick={sing} />
      </>
    )
  }

  /** What runs out by itself as soon as a hand is on a rope, or when nobody has moved for a while. */
  const slip = (now: State): Text => {
    const late = toCome(line, now)
    if (!late) return T.others
    return opening({ ...cast, state: act({ do: 'slip' }) }, line, [late.rope])
  }
  const help = (a: Action): void => {
    const next = act(a)
    if (said === null) setSaid(slip(next))
  }
  const haul = (): void => {
    // Whoever has no hand on any rope is asked once more, as the held note does it in the world.
    if (said === null && !state.help) {
      setSaid(toCome(line, state) ? joined([T.held, slip(state)]) : T.held)
      return
    }
    setSaid(null)
    act({ do: 'heave' }, result(form, state))
  }
  const late = line.runs.find((run) => run.late)?.rope
  const asSung = late === undefined ? state : { ...state, out: state.out.with(late, 0) }
  return (
    <>
      <h3 ref={heading} tabIndex={-1}>
        {say(T.line[state.line] as Text)}
      </h3>
      {heard && <p>{say(heard)}</p>}
      <p>{say(opening({ ...cast, state: asSung }, line))}</p>
      <Ropes key={state.line} cast={cast} line={line} act={help} />
      <Live>{said}</Live>
      <Act primary label={T.haul} onClick={haul} />
    </>
  )
}

function Rules({ law }: { law: Law }): React.ReactElement {
  const say = useText()
  return (
    <>
      {[T.works, T.knots[law], T.steps[law]].map((text) => (
        <p key={text.en}>{say(text)}</p>
      ))}
    </>
  )
}

/** The small pole by the road: a pull of its own, of which nothing is recorded. */
function Practice({ law, proven, onDone }: { law: Law; proven: (ok: boolean) => void; onDone: () => void }): React.ReactElement {
  const say = useText()
  const form = PRACTICE[law]
  const latest = useRef<State>(demonstrated(law))
  const [state, setState] = useState(latest.current)
  const [goes, setGoes] = useState(0)
  const [heard, setHeard] = useState<Text | null>(null)
  const [up, setUp] = useState<'raised' | 'helped' | null>(null)
  const heading = useHeading(`${goes} ${state.line} ${state.phase}`)

  const act = (a: Action, told?: Text): State => {
    const next = play(form, latest.current, a, 0)
    const fell = over(form, next) && !stands(form, next)
    const more = fell && goes + 1 < PRACTICE_GOES
    latest.current = more ? again(form, next) : next
    setState(latest.current)
    if (a.do === 'raise') setHeard(null)
    if (told) setHeard(fell ? joined([told, fallen(form, next)]) : told)
    if (more) setGoes(goes + 1)
    else if (over(form, next)) {
      setUp(fell ? 'helped' : 'raised')
      proven(!fell)
    }
    return latest.current
  }
  const top = state.phase === 'place' || up !== null
  return (
    <>
      <p>{say(LIES[law])}</p>
      <Rules law={law} />
      <h2 ref={top ? heading : undefined} tabIndex={-1}>
        {say(T.small)}
      </h2>
      {goes === 0 && up === null && (
        <>
          <p>{say(T.unnoted)}</p>
          <p>{say(T.pole[law])}</p>
          <Says who={HINGE}>{[SAY.hail[law], SAY.small]}</Says>
          {SHOWN[law].map((text) => (
            <p key={text.en}>{say(text)}</p>
          ))}
          <Says who={HINGE}>{[SAY.always, SAY.hands]}</Says>
        </>
      )}
      {top && heard && <p>{say(heard)}</p>}
      {up === null ? (
        <>
          {top && <p>{say(T.aim[law])}</p>}
          <Pull cast={{ form, state, people: PRACTISING }} heard={heard} act={act} heading={heading} />
        </>
      ) : (
        <>
          {up === 'helped' && (
            <>
              <Says who={HINGE}>{SAY.letMe}</Says>
              <p>{say(T.helped[law])}</p>
            </>
          )}
          <p>{say(T.shade)}</p>
          <Says who={HINGE}>{SAY.up}</Says>
          <Act primary label={T.go} onClick={onDone} />
        </>
      )}
    </>
  )
}

/** The small pole has come down again, and everybody looks at one rope. */
function fallen(form: Form, s: State): Text {
  const look = lookedAt(form, s)
  return joined([trBoth(T.short[form.law], { n: big(knots(s.logs.at(-1)?.rise ?? 0)) }), ...(look ? [trBoth(T.look[look.why], { work: workAt(look.work).name })] : [])])
}

/** Moves the focus to the heading of whatever has just begun; not when the page opens. */
function useHeading(place: string): React.RefObject<HTMLHeadingElement | null> {
  const heading = useRef<HTMLHeadingElement>(null)
  const last = useRef(place)
  useEffect(() => {
    if (last.current === place) return
    last.current = place
    heading.current?.focus()
  }, [place])
  return heading
}

/** What lies between two pulls: how far it came, who sits down, who gets up. */
function Between({ form, state, people }: Cast): React.ReactElement {
  const say = useText()
  const [before, now] = [form.crews[state.at - 1], form.crews[state.at]] as [Crew, Crew]
  const old = people[before.who.find((p) => !now.who.includes(p)) as number] as Pedlar
  const fresh = people[now.who.find((p) => !before.who.includes(p)) as number] as Pedlar
  const left = before.rest - (state.logs[state.at - 1]?.rise ?? 0)
  return (
    <>
      <p>{say(trBoth(PUSHED[form.law], { left: knots(left) }))}</p>
      <p>{say(trBoth(SWAPPED[state.at - 1] as Text, { old: old.name, ware: old.ware, fresh: fresh.name }))}</p>
      <p>{say(trBoth(HOME, { fresh: fresh.name }))}</p>
    </>
  )
}

/** The mast as a page: the same crews and the same song, worked with buttons and read from tables. */
export function Plain({ form, state, act, tale, known, proven }: PlainProps<Form, State, Action>): React.ReactElement {
  const say = useText()
  const { law } = form
  const people = pedlarsOf(tale.seed)
  const [practising, setPractising] = useState(!known)
  /** What the last haul came to. */
  const [heard, setHeard] = useState<Text | null>(null)
  const done = over(form, state)
  const heading = useHeading(practising ? 'small' : `${state.at} ${state.phase} ${state.line} ${done}`)

  if (practising) return <Practice law={law} proven={proven} onDone={() => setPractising(false)} />

  const top = state.phase === 'place' || done
  const tell = (a: Action, told?: Text): State => {
    if (told || a.do === 'raise') setHeard(told ?? null)
    return act(a)
  }
  return (
    <>
      {known && state.at === 0 && !done && <p>{say(LIES[law])}</p>}
      {!done && (
        <details className="how" open={known && state.at === 0}>
          <summary>{say(T.rules)}</summary>
          <Rules law={law} />
        </details>
      )}
      <h2 ref={top ? heading : undefined} tabIndex={-1}>
        {say(done ? T.stands[law] : trBoth(T.pull, { n: state.at + 1, all: form.crews.length }))}
      </h2>
      {state.at === 0 && !done && (
        <>
          <p>{say(T.noted)}</p>
          {known && (
            <>
              <Says who={HINGE}>{SAY.again[law]}</Says>
              <Says who={PRACTISING[1].name}>{SAY.myself}</Says>
            </>
          )}
        </>
      )}
      {top && heard && <p>{say(heard)}</p>}
      {done ? (
        <>
          <p>{say(MENDED[law])}</p>
          <Says who={HINGE}>{SAY.stands[law]}</Says>
        </>
      ) : (
        <>
          {top && state.at > 0 && <Between form={form} state={state} people={people} />}
          <Pull cast={{ form, state, people }} heard={heard} act={tell} heading={heading} />
        </>
      )}
    </>
  )
}
