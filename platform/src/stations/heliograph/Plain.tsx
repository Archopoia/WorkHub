import { useEffect, useRef, useState, type ReactNode } from 'react'
import { plural, trBoth, type Text } from '@/i18n/text'
import { useText } from '@/ui/hooks'
import { Act, Grid, Live, Says, SpreadAsk } from '@/ui/plain/parts'
import { PRACTICE_GOES } from '../common'
import type { PlainProps } from '../contract'
import { actOn, arrive, atBed, BEDS, canAnswer, chosen, dropped, hanging, inDoubt, LOOKOUTS, perBed, provenBy, type Action, type Bed, type Errand, type Evening, type Form, type Lookout, type Night, type PerBed, type State } from './rules'
import { answered, demonstration, droppingOf, hinted, listed, namesOf, shown, spoiler, spoken, thingOf } from './scene'
import { ANSWERS, ARRIVALS, BED_NAMES, DRY_AGAIN, ENDING, GOODBYE, HOLDING, MATCH, MORNING, NIGHTS, SAY, TEACHERS } from './story'

const T = {
  sea: {
    en: 'Somebody has pulled the stopper out of a small sea. The last stream runs over the sand into the hole and gurgles. Beside the hole lies the stopper, as big as a cart wheel, and the three people who ought to drag it back lean into its chain, asleep on their feet. Down here nobody gets any sleep at night.',
    fr: 'Quelqu’un a retiré la bonde d’une petite mer. Le dernier filet d’eau court sur le sable et disparaît dans le trou en gargouillant. À côté du trou, il y a la bonde, grande comme une roue de charrette, et trois personnes qui devraient la remettre en place : elles tirent sur la chaîne, endormies debout. Ici, la nuit, on ne dort pas.',
  },
  beds: {
    en: 'Five beds stand about in the sand: the wooden lady, the boat, the shell, the anchor and the window. Above them rise three masts, each with a crow’s nest, and up there stand the lookouts, who have tried the beds and given up.',
    fr: 'Cinq lits attendent dans le sable : la dame en bois, la barque, la coquille, l’ancre et la fenêtre. Au-dessus se dressent trois mâts, chacun avec son nid-de-pie. Là-haut se tiennent les guetteurs, qui ont essayé les lits et renoncé.',
  },
  practice: { en: 'An evening to practise', fr: 'Une soirée pour s’exercer' },
  more: { en: 'Another evening to practise', fr: 'Encore une soirée pour s’exercer' },
  unnoted: {
    en: 'Nothing is noted here yet. Three beds are free: in the anchor and behind the window strangers are asleep, with their feet sticking out.',
    fr: 'Ici, rien n’est encore noté. Trois lits sont libres : dans l’ancre et derrière la fenêtre dorment des inconnus, les pieds dehors.',
  },
  thorn: {
    en: 'Two of the three at the chain pick up their bedrolls and go to the boat, where most of your six animals lie and keep the bed warm. The lamp goes out, and out they come again, one of them hopping, with a thorn branch on one foot. They try the wooden lady, where the other animals lie, and come back with a crab on a toe. Now they sit on the carpet and hold both things at arm’s length.',
    fr: 'Des trois dormeurs de la chaîne, deux prennent leur couchage et vont à la barque, où la plupart de vos six bêtes sont couchées et tiennent le lit au chaud. La lampe s’éteint, et les voilà qui ressortent, l’un à cloche-pied, une branche d’épines sous le talon. Ils essaient la dame en bois, où sont les autres bêtes, et reviennent avec un crabe à l’orteil. Assis sur le tapis, ils tiennent maintenant les deux choses à bout de bras.',
  },
  camel: {
    en: 'Two of the three at the chain pick up their bedrolls and go to the boat, where most of your six animals lie and keep the bed warm. A pelican has put down a pillow there but no rag camel, so one of the two sits up and goes on to the wooden lady. There it has put down a rag camel but no pillow, so the other one sits up. Now they are back on the carpet and hold up what is left of the things they cannot sleep without.',
    fr: 'Des trois dormeurs de la chaîne, deux prennent leur couchage et vont à la barque, où la plupart de vos six bêtes sont couchées et tiennent le lit au chaud. Un pélican y a déposé un oreiller, mais pas de chameau de chiffon : l’un des deux ne ferme pas l’œil. Ils passent à la dame en bois. Là, il y a un chameau de chiffon, mais pas d’oreiller, et c’est l’autre qui veille. Les revoilà sur le tapis, à montrer ce qu’il reste des choses sans lesquelles ils ne dorment pas.',
  },
  match: { en: 'The third at the chain is Match, who looks after the mirror up on the quay. She shows how it goes.', fr: 'La troisième, à la chaîne, c’est Allumette, qui s’occupe du miroir là-haut, sur le quai. Elle montre comment on fait.' },
  camp: { en: 'She picks up an end of the rope that holds the two together and hands it up to Domino, in the nest on the left.', fr: 'Elle ramasse un bout de la corde qui relie les deux dormeurs et le tend à Domino, dans le nid de gauche.' },
  hat: { en: 'A hat drops out of the nest. {seen} Match hands it back up, and it is put on at once.', fr: 'Un chapeau tombe du nid. {seen} Allumette le lui rend, et il retrouve aussitôt sa tête.' },
  rope: { en: 'She hands up an end of the rope from {bed}.', fr: 'Elle tend un bout de la corde qui vient de {bed}.' },
  tug: { en: 'She tugs at the same rope.', fr: 'Elle tire sur la même corde.' },
  yours: { en: 'Then she sits down in the sand and points with her chin at Thermos, in the nest in the middle, whose rail is still bare. The rest is yours.', fr: 'Puis elle s’assoit dans le sable et montre du menton Thermos, dans le nid du milieu : rien ne pend encore à sa rambarde. La suite est à vous.' },
  again: { en: 'By the next afternoon there is something else in every bed. The two of them sit on the carpet again.', fr: 'L’après-midi suivant, il y a autre chose dans chaque lit. Les deux dormeurs sont de retour sur le tapis.' },
  half: { en: 'Match has done her half already: Domino has been shown who wants to sleep and has been asked about two of the beds.', fr: 'Allumette a déjà fait sa part : Domino sait qui veut dormir et a répondu sur deux des lits.' },
  thatNight: { en: 'That night', fr: 'Cette nuit-là' },
  slept: { en: 'The two of them sleep by {bed} until the sun is up. Then they take hold of the chain with the others, and the stopper moves by a hand.', fr: 'Les deux dormeurs restent près de {bed} jusqu’au lever du soleil. Puis ils prennent la chaîne avec les autres, et la bonde avance d’une main.' },
  woken: { en: 'In the middle of the night the two of them come back to the carpet and bring what was in their bed: {thing}.', fr: 'Au milieu de la nuit, les deux dormeurs reviennent sur le tapis avec ce qu’il y avait dans leur lit : {thing}.' },
  lacking: { en: 'In the middle of the night the two of them come back to the carpet. One of them could not sleep without this: {thing}.', fr: 'Au milieu de la nuit, les deux dormeurs reviennent sur le tapis. L’un des deux n’a pas pu dormir sans ceci : {thing}.' },
  herself: { en: 'The next afternoon Match hands up every rope herself and tugs until nothing sags and nothing dangles. Then she looks at you.', fr: 'L’après-midi suivant, Allumette tend elle-même toutes les cordes et tire jusqu’à ce qu’aucune n’ait plus de mou et que rien ne reste à mi-chemin. Puis elle vous regarde.' },
  retry: { en: 'Go on the next afternoon', fr: 'Continuer l’après-midi suivant' },
  beckon: { en: 'Beckon the guests', fr: 'Faire signe aux dormeurs' },
  begin: { en: 'Let the first camp come', fr: 'Laisser venir le premier campement' },
  noted: { en: 'From here on, what you do is noted.', fr: 'À partir d’ici, ce que vous faites est noté.' },
  nests: { en: 'In the nests', fr: 'Dans les nids' },
  lookout: { en: 'Lookout', fr: 'Guetteur' },
  with: { en: '{who}, {lamps}', fr: '{who}, {lamps}' },
  noLamps: { en: 'no lamp left', fr: 'plus de lampe' },
  rail: { en: 'On the rail', fr: 'À la rambarde' },
  bare: { en: 'Nothing yet.', fr: 'Rien encore.' },
  hung: { en: '{things}.', fr: '{things}.' },
  show: { en: 'Show who wants to sleep', fr: 'Montrer qui veut dormir' },
  showAgain: { en: 'Show once more', fr: 'Montrer encore' },
  toWhom: { en: 'to {who}', fr: 'à {who}' },
  beside: { en: 'By the beds', fr: 'Près des lits' },
  carpet: { en: 'On the carpet: {things}.', fr: 'Sur le tapis : {things}.' },
  bed: { en: 'Bed', fr: 'Lit' },
  known: { en: 'Who has slept there, and what they said', fr: 'Qui y a dormi, et ce qu’on en sait' },
  stands: { en: ', {lamps}: {what}', fr: ', {lamps} : {what}' },
  ask: { en: 'Ask', fr: 'Interroger' },
  askAgain: { en: 'Ask again', fr: 'Interroger encore' },
  aboutWhat: { en: '{who} about {bed}', fr: '{who} sur {bed}' },
  unasked: { en: 'nobody has asked yet.', fr: 'personne n’a encore demandé.' },
  nothing: { en: 'nothing', fr: 'rien' },
  dangling: { en: '{thing}, dangling half way down', fr: '{thing}, à mi-chemin' },
  feather: { en: '{thing}, dangling half way down, with a white feather', fr: '{thing}, à mi-chemin, avec une plume blanche' },
  sags: { en: 'The rope sags.', fr: 'La corde a du mou.' },
  straight: { en: 'The rope is straight.', fr: 'La corde est tendue.' },
  drops: { en: 'Something drops out of the nest: {thing}. {seen}', fr: 'Quelque chose tombe du nid : {thing}. {seen}' },
  bring: { en: 'Hand it back up', fr: 'Rendre l’objet' },
  bedtime: { en: 'Bedtime', fr: 'L’heure de dormir' },
  herd: {
    en: 'People go to sleep where most of your animals lie. When that goes wrong, they try where the next most lie. As soon as you leave the animals there, nothing can be asked any more.',
    fr: 'Les gens vont dormir là où il y a le plus de vos bêtes. Si cela tourne mal, ils essaient là où il y en a ensuite le plus. Dès que vous y laissez les bêtes, on ne peut plus rien demander.',
  },
  where: { en: 'Where do your animals lie down?', fr: 'Où vos bêtes se couchent-elles ?' },
  lastMorning: { en: 'The last morning', fr: 'Le dernier matin' },
} satisfies Record<string, Text>

const COUNTED: readonly Text[] = [
  { en: 'First evening of three', fr: 'Premier soir sur trois' },
  { en: 'Second evening of three', fr: 'Deuxième soir sur trois' },
  { en: 'Third evening of three', fr: 'Troisième soir sur trois' },
]

/** The number stays on one line with its word. */
const lampsLeft = (n: number): Text => (n === 0 ? T.noLamps : { en: `${n}\u00a0${plural(n, 'lamp', 'lamps')}`, fr: `${n}\u00a0${plural(n, 'lampe', 'lampes', 'fr')}` })
const capital = (x: string): string => x.charAt(0).toUpperCase() + x.slice(1)
const bigText = ({ en, fr }: Text): Text => ({ en: capital(en), fr: capital(fr) })
/** What tonight's guests hold in their hands. */
const held = (e: Evening): Text => listed(e.needs.map((m) => thingOf(e.family, m).held))

/** The heading of a part takes the focus when that part begins, except where the page starts. */
function Heading({ children, first = false }: { children: Text; first?: boolean }): React.ReactElement {
  const say = useText()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (!first) heading.current?.focus()
  }, [first])
  return (
    <h2 ref={heading} tabIndex={-1}>
      {say(children)}
    </h2>
  )
}

/** A button in a table. The table shows whom and what it is about, so the visible words are short; the rest is read out all the same. */
function Up({ label, about, disabled = false, onClick }: { label: Text; about: Text; disabled?: boolean; onClick: () => void }): React.ReactElement {
  const say = useText()
  return (
    <button type="button" className="act" disabled={disabled} onClick={onClick}>
      {say(label)}
      <span className="visually-hidden"> {say(about)}</span>
    </button>
  )
}

/** What has come down one rope, and how the rope hangs. */
function onRope(e: Evening, n: Night, who: Lookout, bed: Bed): Text {
  const rope = n.ropes[who][bed]
  if (rope === 'none') return T.unasked
  const things = atBed(e, n, bed).flatMap((i) => {
    const find = e.finds[i]
    if (find?.by !== who) return []
    const thing = thingOf(e.family, find.matter).name
    return [inDoubt(e, n, i) ? trBoth(find.lapse === 'hearsay' ? T.feather : T.dangling, { thing }) : thing]
  })
  const list = things.length > 0 ? things : [T.nothing]
  return spoken([{ en: `${list.map((x) => x.en).join('; ')}.`, fr: `${list.map((x) => x.fr).join(' ; ')}.` }, rope === 'sagging' ? T.sags : T.straight])
}

/** One end of a rope: how it stands, a button to hand it up or to tug at it, what came of that, and what has dropped out of the nest since. */
function End({ stands, label, about, disabled, onUp, told, lost }: { stands: ReactNode; label: Text; about: Text; disabled: boolean; onUp: () => void; told: Text | null; lost: { seen: Text; whose: Text; onBring: () => void } | null }): React.ReactElement {
  const say = useText()
  return (
    <div style={{ flex: '1 1 15rem' }}>
      <p>{stands}</p>
      <Up label={label} about={about} disabled={disabled} onClick={onUp} />
      {told && <p>{say(told)}</p>}
      {lost && (
        <>
          <p>{say(lost.seen)}</p>
          <Up label={T.bring} about={lost.whose} onClick={lost.onBring} />
        </>
      )}
    </div>
  )
}

/** The last rope that was handed up or tugged at, and what came of it. */
interface Told {
  who: Lookout
  bed: Bed | null
  text: Text
}

/** One evening from the first rope to bedtime. The practice is played in the same way as the others. */
function Dusk({ e, n, names, play, beckon, advice = null }: { e: Evening; n: Night; names: readonly Text[]; play: (a: Action) => Night; beckon: (flock: PerBed<number>) => void; advice?: Text | null }): React.ReactElement {
  const say = useText()
  const [told, setTold] = useState<Told | null>(null)
  const nameOf = (who: Lookout): Text => names[who] as Text
  const free = BEDS.filter((bed) => e.slept[bed].length > 0)
  const errand = dropped(e, n)
  const thing = errand === null ? null : (e.errands[errand] as Errand)
  const from = thing && n.answers[thing.after - 1]
  const falls = thing && from ? trBoth(T.drops, droppingOf(thing, nameOf(from.by))) : null

  const end = (who: Lookout, bed: Bed | null, stands: ReactNode, label: Text): React.ReactElement => {
    const whose = trBoth(T.toWhom, { who: nameOf(who) })
    const bring = (): void => {
      if (errand === null || !thing) return
      play({ do: 'bring', errand })
      setTold({ who, bed, text: trBoth(thing.lacks ? ANSWERS.uses : ANSWERS.throws, { who: nameOf(who) }) })
    }
    return (
      <End
        key={who}
        stands={stands}
        label={label}
        about={bed === null ? whose : trBoth(T.aboutWhat, { who: nameOf(who), bed: BED_NAMES[bed] })}
        disabled={!canAnswer(e, n, who, bed)}
        onUp={() => setTold({ who, bed, text: answered(e, n, play(bed === null ? { do: 'show', who } : { do: 'ask', who, bed }), names) })}
        told={told?.who === who && told.bed === bed ? told.text : null}
        lost={falls && from?.by === who && from.bed === bed ? { seen: falls, whose, onBring: bring } : null}
      />
    )
  }
  const atNest = (who: Lookout): React.ReactElement => {
    const rail = hanging(e, n, who).map((m) => thingOf(e.family, m).name)
    return rail.length > 0 ? end(who, null, say(bigText(trBoth(T.hung, { things: listed(rail) }))), T.showAgain) : end(who, null, say(T.bare), T.show)
  }
  const byBed = (who: Lookout, bed: Bed): React.ReactElement => {
    const stands = (
      <>
        <strong>{say(nameOf(who))}</strong>
        {say(trBoth(T.stands, { lamps: lampsLeft(n.lamps[who]), what: onRope(e, n, who, bed) }))}
      </>
    )
    return end(who, bed, stands, n.ropes[who][bed] === 'none' ? T.ask : T.askAgain)
  }

  return (
    <>
      <div className="visually-hidden">
        <Live>{told && spoken([told.text, ...(falls && thing?.after === n.answers.length ? [falls] : [])])}</Live>
      </div>
      <Grid
        caption={T.nests}
        head={[say(T.lookout), say(T.rail)]}
        rows={LOOKOUTS.filter((who) => names[who]).map((who) => [say(trBoth(T.with, { who: nameOf(who), lamps: lampsLeft(n.lamps[who]) })), atNest(who)])}
      />
      <p>{say(trBoth(T.carpet, { things: held(e) }))}</p>
      <Grid
        caption={T.beside}
        head={[say(T.bed), say(T.known)]}
        rows={free.map((bed) => [
          say(bigText(BED_NAMES[bed])),
          <div key={bed} style={{ display: 'flex', flexWrap: 'wrap', gap: '0 1.5rem' }}>
            {e.slept[bed].map((who) => byBed(who, bed))}
          </div>,
        ])}
      />
      <h3>{say(T.bedtime)}</h3>
      <p>{say(T.herd)}</p>
      <SpreadAsk question={T.where} places={free.map((bed) => bigText(BED_NAMES[bed]))} onAnswer={(animals) => beckon(perBed((bed) => animals[free.indexOf(bed)] ?? 0))} />
      <Live>{advice}</Live>
    </>
  )
}

/** Match shows how it goes, one thing after the other. */
function Shown({ e }: { e: Evening }): React.ReactElement {
  const say = useText()
  const steps: Text[] = []
  shown(e).reduce((s, a) => {
    const next = actOn([e], s, a, 0)
    const [before, now] = [s.nights[0] as Night, next.nights[0] as Night]
    if (a.do === 'bring') steps.push(trBoth(T.hat, { seen: droppingOf(e.errands[a.errand] as Errand, TEACHERS[0] as Text).seen }))
    else steps.push(spoken([a.do === 'show' ? T.camp : before.ropes[a.who][a.bed] === 'none' ? trBoth(T.rope, { bed: BED_NAMES[a.bed] }) : T.tug, answered(e, before, now, TEACHERS)]))
    return next
  }, arrive([e]))
  return (
    <ol style={{ maxWidth: '46rem' }}>
      {steps.map((step) => (
        <li key={step.en}>{say(step)}</li>
      ))}
    </ol>
  )
}

/** The evenings nobody notes: up to three, each with its night, until somebody has shown that they know what is asked. */
function Practice({ form, proven, onDone }: { form: Form; proven: (ok: boolean) => void; onDone: () => void }): React.ReactElement {
  const say = useText()
  const [go, setGo] = useState(0)
  const [state, setState] = useState(() => demonstration(form, 0))
  const [advice, setAdvice] = useState<Text | null>(null)
  const e = form.lessons[go] as Evening
  const n = state.nights[0] as Night
  const last = go === PRACTICE_GOES - 1

  const play = (a: Action): Night => {
    const next = actOn([e], state, a, 0)
    setState(next)
    // What Match pointed at may just have been done.
    setAdvice(a.do === 'go' ? hinted(e, n, a.flock) : null)
    return next.nights[0] as Night
  }
  const beckon = (flock: PerBed<number>): void => {
    const now = play({ do: 'go', flock })
    if (provenBy(e, now)) proven(true)
    else if (last && now.flock) proven(false)
  }
  const goOn = (): void => {
    setGo(go + 1)
    setState(demonstration(form, go + 1))
  }

  if (n.flock) {
    const bed = chosen(n.flock)
    const matter = spoiler(e, bed)
    const passed = provenBy(e, n)
    return (
      <>
        <Heading key={`night${go}`}>{T.thatNight}</Heading>
        <p>{say(matter === null ? trBoth(T.slept, { bed: BED_NAMES[bed] }) : trBoth(e.family === 0 ? T.woken : T.lacking, { thing: thingOf(e.family, matter).name }))}</p>
        <Says who={MATCH}>{passed ? SAY.there : last ? SAY.letMe : matter === null ? SAY.chin : SAY.wrongBed}</Says>
        {!passed && last && <p>{say(T.herself)}</p>}
        {passed || last ? <Act primary label={passed ? T.begin : T.beckon} onClick={onDone} /> : <Act primary label={T.retry} onClick={goOn} />}
      </>
    )
  }
  return (
    <>
      {go === 0 && (
        <>
          <p>{say(T.sea)}</p>
          <p>{say(T.beds)}</p>
        </>
      )}
      <Heading key={go} first={go === 0}>
        {go === 0 ? T.practice : T.more}
      </Heading>
      {go === 0 ? (
        <>
          <p>{say(T.unnoted)}</p>
          <p>{say(form.family === 0 ? T.thorn : T.camel)}</p>
          <p>{say(T.match)}</p>
          <Shown e={e} />
          <Says who={MATCH}>{[SAY.lamps, SAY.two, SAY.mistaken]}</Says>
          <p>{say(T.yours)}</p>
        </>
      ) : (
        <>
          <p>{say(T.unnoted)}</p>
          <p>{say(spoken([T.again, trBoth(HOLDING[form.family], { things: held(e) })]))}</p>
          <p>{say(T.half)}</p>
        </>
      )}
      <Dusk key={`dusk${go}`} e={e} n={n} names={TEACHERS} play={play} beckon={beckon} advice={advice} />
    </>
  )
}

/** The bottom of the sea as a page: the same evenings, asked with buttons and read from tables. */
export function Plain({ form, state, act, known, proven }: PlainProps<Form, State, Action>): React.ReactElement {
  const say = useText()
  const [practising, setPractising] = useState(!known)
  if (practising) return <Practice form={form} proven={proven} onDone={() => setPractising(false)} />

  const { at } = state
  const n = state.nights[at] as Night
  if (n.ended !== null) {
    return (
      <>
        <Heading>{T.lastMorning}</Heading>
        {ENDING.map((part) => (
          <p key={part.en}>{say(part)}</p>
        ))}
        {GOODBYE.map(({ who, line }) => (
          <Says key={line.en} who={who}>
            {line}
          </Says>
        ))}
      </>
    )
  }

  const e = form.evenings[at] as Evening
  const before = state.nights[at - 1]?.flock
  return (
    <>
      {known && at === 0 && (
        <>
          <p>{say(DRY_AGAIN)}</p>
          <Says who={MATCH}>{SAY.asAlways}</Says>
        </>
      )}
      <Heading key={at} first={known && at === 0}>
        {COUNTED[at] as Text}
      </Heading>
      <p>{say(before ? spoken([trBoth(NIGHTS[form.family][at - 1] as Text, { bed: BED_NAMES[chosen(before)] }), MORNING]) : T.noted)}</p>
      <p>{say(spoken([ARRIVALS[at] as Text, trBoth(HOLDING[form.family], { things: held(e) })]))}</p>
      <Dusk key={`dusk${at}`} e={e} n={n} names={namesOf(at)} play={(a) => act(a).nights[at] as Night} beckon={(flock) => act({ do: 'go', flock })} />
    </>
  )
}
