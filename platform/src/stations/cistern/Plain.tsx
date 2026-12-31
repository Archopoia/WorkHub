import { useEffect, useRef, useState } from 'react'
import { trBoth, type Text } from '@/i18n/text'
import { useText } from '@/ui/hooks'
import { Act, Grid, Live, Pills, Says, Ticks } from '@/ui/plain/parts'
import { PRACTICE_GOES } from '../common'
import type { PlainProps } from '../contract'
import { actOn, comparePlans, pour, reached, samePair, shut, STEER_STROKES, STEPS, TRY_STROKES, truePlan, type Action, type Form, type Plan, type State, type Stroke, type Terrace } from './rules'
import { demonstration, gardensOf } from './scene'
import { KEEPERS, SAY, type Garden } from './story'

const T = {
  how: {
    en: 'The garden climbs in terraces. On each lie two or three pools, eight steps deep. Water reaches them through gates and through pipes under the sand; nobody knows any more which gate feeds which pool. One stroke of the pump sends water through every gate that stands open: one step into each pool it feeds, or two if the gate is wide open. Then all gates fall shut again.',
    fr: 'Le jardin monte en terrasses. Sur chacune se trouvent deux ou trois bassins de huit marches. L’eau y arrive par des vannes et des conduites enfouies ; plus personne ne sait quelle vanne alimente quel bassin. Un coup de pompe envoie de l’eau par toutes les vannes ouvertes : une marche dans chaque bassin alimenté, ou deux si la vanne est grande ouverte. Ensuite, toutes les vannes se referment.',
  },
  alone: {
    en: 'Some pools also change by themselves at every stroke: one may seep away by a step, another may have a spring of its own.',
    fr: 'Certains bassins changent aussi tout seuls à chaque coup de pompe : l’un peut perdre une marche, un autre avoir sa propre source.',
  },
  between: {
    en: 'Some pools also change by themselves at every stroke: one may seep away by a step, or run over into another.',
    fr: 'Certains bassins changent aussi tout seuls à chaque coup de pompe : l’un peut perdre une marche, ou couler dans un autre.',
  },
  steps: {
    en: 'On every terrace you first try things out, then lead ropes where you think the pipes run, then have the pipes dug up, and at last bring the water to the step where the turtles wait.',
    fr: 'Sur chaque terrasse, vous faites d’abord des essais, puis vous tendez des cordes là où vous pensez que passent les conduites, vous les faites déterrer, et enfin vous amenez l’eau à la marche où attendent les tortues.',
  },
  practice: { en: 'The practice terrace', fr: 'La terrasse d’entraînement' },
  unnoted: { en: 'Nothing is noted here yet.', fr: 'Ici, rien n’est encore noté.' },
  noted: { en: 'From here on, what you do is noted.', fr: 'À partir d’ici, ce que vous faites est noté.' },
  begin: { en: 'Go up into the garden', fr: 'Monter dans le jardin' },
  terrace: { en: 'Terrace {n} of {all}', fr: 'Terrasse {n} sur {all}' },
  pool: { en: 'Pool', fr: 'Bassin' },
  now: { en: 'The water now', fr: 'L’eau maintenant' },
  stands: { en: 'Steps under water, of {all}', fr: 'Marches sous l’eau, sur {all}' },
  wish: { en: 'Turtles wait for', fr: 'Les tortues attendent' },
  gates: { en: 'Gates for the next stroke', fr: 'Vannes pour le prochain coup' },
  shut: { en: 'shut', fr: 'fermée' },
  half: { en: 'half open (1 step)', fr: 'à demi ouverte (1 marche)' },
  wide: { en: 'wide open (2 steps)', fr: 'grande ouverte (2 marches)' },
  pump: { en: 'Work the pump', fr: 'Actionner la pompe' },
  left: { en: 'Water in the tower for {n} more strokes.', fr: 'La tour contient de quoi faire encore {n} coups.' },
  empty: { en: 'The tower is empty. Lead the ropes by what you have seen.', fr: 'La tour est vide. Tendez les cordes d’après ce que vous avez vu.' },
  tried: { en: 'What you tried on this terrace', fr: 'Vos essais sur cette terrasse' },
  poured: { en: 'Your strokes towards the turtles', fr: 'Vos coups vers les tortues' },
  nothing: { en: 'Nothing yet.', fr: 'Rien pour l’instant.' },
  stroke: { en: 'Stroke', fr: 'Coup' },
  over: { en: 'ran over, back to {n}', fr: 'a débordé, retour à {n}' },
  up: { en: 'The {pool} rises by {n}.', fr: '{pool} monte de {n}.' },
  down: { en: 'The {pool} sinks by {n}.', fr: '{pool} baisse de {n}.' },
  same: { en: 'The {pool} stays.', fr: '{pool} ne bouge pas.' },
  spilled: { en: 'The {pool} runs over and is drunk down to step {n}.', fr: '{pool} déborde et redescend à la marche {n}.' },
  found: { en: 'What you believe', fr: 'Ce que vous pensez' },
  ropes: { en: 'Ropes from the {gate} lead to the…', fr: 'Des cordes vont de {gate} à…' },
  tree: { en: 'The young tree goes where a pool loses water by itself', fr: 'Le jeune arbre va là où un bassin perd de l’eau tout seul' },
  fish: { en: 'The fish goes where a pool fills by itself', fr: 'Le poisson va là où un bassin se remplit tout seul' },
  joins: { en: 'Ropes between two pools, where water runs from one into the other', fr: 'Cordes entre deux bassins, là où l’eau coule de l’un dans l’autre' },
  nowhere: { en: 'nowhere', fr: 'nulle part' },
  both: { en: '{a} and {b}', fr: '{a} et {b}' },
  dig: { en: 'Beckon the diggers', fr: 'Faire signe aux terrassiers' },
  digNote: { en: 'They dig up the pipes. After that the ropes stay as they are.', fr: 'Ils déterrent les conduites. Ensuite, les cordes ne bougent plus.' },
  truth: { en: 'How the pipes really run', fr: 'Le vrai tracé des conduites' },
  yes: { en: 'pipe', fr: 'conduite' },
  no: { en: 'none', fr: 'aucune' },
  byItself: { en: 'By itself', fr: 'Tout seul' },
  still: { en: 'stays', fr: 'ne bouge pas' },
  seeps: { en: 'loses a step', fr: 'perd une marche' },
  wells: { en: 'gains a step', fr: 'gagne une marche' },
  runsInto: { en: 'runs into the {pool}, one step', fr: 'coule dans {pool}, une marche' },
  strokes: { en: 'Strokes left: {n}.', fr: 'Coups restants : {n}.' },
  next: { en: 'Climb to the next terrace', fr: 'Monter à la terrasse suivante' },
} satisfies Record<string, Text>

/** With their article in French, where a pool or a gate is often what a sentence begins or ends with. */
const POOLS: Record<number, readonly Text[]> = {
  2: [{ en: 'left pool', fr: 'le bassin de gauche' }, { en: 'right pool', fr: 'le bassin de droite' }],
  3: [{ en: 'left pool', fr: 'le bassin de gauche' }, { en: 'middle pool', fr: 'le bassin du milieu' }, { en: 'right pool', fr: 'le bassin de droite' }],
}
const GATES: Record<number, readonly Text[]> = {
  2: [{ en: 'left gate', fr: 'la vanne de gauche' }, { en: 'right gate', fr: 'la vanne de droite' }],
  3: [{ en: 'left gate', fr: 'la vanne de gauche' }, { en: 'middle gate', fr: 'la vanne du milieu' }, { en: 'right gate', fr: 'la vanne de droite' }],
}
const SETTINGS = [{ value: 0, label: T.shut }, { value: 1, label: T.half }, { value: 2, label: T.wide }]

const poolName = (t: Terrace, o: number): Text => (POOLS[t.pools] as readonly Text[])[o] as Text
const gateName = (t: Terrace, j: number): Text => (GATES[t.gates] as readonly Text[])[j] as Text
const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i)
const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)
const bigText = (x: Text): Text => ({ en: capital(x.en), fr: capital(x.fr) })
/** A label without its French article. */
const label = (x: Text): Text => bigText({ en: x.en, fr: x.fr.replace(/^(le|la) /, '') })
const joined = (list: readonly Text[]): Text => ({ en: list.map((x) => capital(x.en)).join(' '), fr: list.map((x) => capital(x.fr)).join(' ') })

function told(t: Terrace, s: Stroke, trying: boolean): Text {
  return joined(
    s.after.map((v, o) => {
      const pool = poolName(t, o)
      const d = v - (s.before[o] as number)
      if (trying && (pour(t, s.before, s.gates)[o] as number) > STEPS) return trBoth(T.spilled, { pool, n: v })
      return d === 0 ? trBoth(T.same, { pool }) : trBoth(d > 0 ? T.up : T.down, { pool, n: Math.abs(d) })
    }),
  )
}

const signed = (n: number): string => (n === 0 ? '0' : n > 0 ? `+${n}` : `−${-n}`)

function Strokes({ t, list, trying }: { t: Terrace; list: readonly Stroke[]; trying: boolean }): React.ReactElement {
  const say = useText()
  return (
    <Grid
      caption={trying ? T.tried : T.poured}
      empty={T.nothing}
      head={[say(T.stroke), ...range(t.gates).map((j) => say(label(gateName(t, j)))), ...range(t.pools).map((o) => say(label(poolName(t, o))))]}
      rows={list.map((s, i) => [i + 1, ...s.gates.map((u) => say((SETTINGS[u] as { label: Text }).label)), ...s.after.map((v, o) => (trying && (pour(t, s.before, s.gates)[o] as number) > STEPS ? say(trBoth(T.over, { n: v })) : signed(v - (s.before[o] as number))))])}
    />
  )
}

/** The pipes laid bare. */
function Truth({ t }: { t: Terrace }): React.ReactElement {
  const say = useText()
  const alone = (o: number): Text => {
    if (t.siphon?.from === o) return trBoth(T.runsInto, { pool: poolName(t, t.siphon.to) })
    if (t.siphon?.to === o) return T.wells
    return (t.own[o] as number) < 0 ? T.seeps : (t.own[o] as number) > 0 ? T.wells : T.still
  }
  return (
    <Grid
      caption={T.truth}
      head={[say(T.pool), ...range(t.gates).map((j) => say(label(gateName(t, j)))), say(T.byItself)]}
      rows={truePlan(t).pipe.map((row, o) => [say(label(poolName(t, o))), ...row.map((there) => say(there ? T.yes : T.no)), say(alone(o))])}
    />
  )
}

/** What somebody marked: ropes, the young tree, the fish. */
function Marks({ t, plan, siphons, act }: { t: Terrace; plan: Plan; siphons: boolean; act: (a: Action) => void }): React.ReactElement {
  const pools = range(t.pools)
  const where = [{ value: -1, label: T.nowhere }, ...pools.map((o) => ({ value: o, label: label(poolName(t, o)) }))]
  const pairs = pools.flatMap((a) => pools.filter((b) => b > a).map((b) => ({ from: a, to: b })))
  return (
    <>
      {range(t.gates).map((j) => (
        <Ticks key={j} legend={trBoth(T.ropes, { gate: gateName(t, j) })} options={pools.map((o) => ({ value: o, label: label(poolName(t, o)) }))} value={pools.filter((o) => plan.pipe[o]?.[j])} onChange={(pool, on) => act({ do: 'pipe', pool, gate: j, on })} />
      ))}
      <Pills legend={T.tree} options={where} value={plan.seeps ?? -1} onChange={(o) => act({ do: 'mark', what: 'seeps', pool: o < 0 ? null : o })} />
      {siphons ? (
        <Ticks
          legend={T.joins}
          options={pairs.map((p, i) => ({ value: i, label: bigText(trBoth(T.both, { a: poolName(t, p.from), b: poolName(t, p.to) })) }))}
          value={pairs.flatMap((p, i) => (plan.joins.some((j) => samePair(j, p)) ? [i] : []))}
          onChange={(i, on) => act({ do: 'join', ...(pairs[i] as { from: number; to: number }), on })}
        />
      ) : (
        <Pills legend={T.fish} options={where} value={plan.wells ?? -1} onChange={(o) => act({ do: 'mark', what: 'wells', pool: o < 0 ? null : o })} />
      )}
    </>
  )
}

/** One terrace from its first stroke to its last; the practice is worked in the same way as the others. */
function Work({ t, state, siphons, garden, keeper, act, dig }: { t: Terrace; state: State; siphons: boolean; garden: Garden | null; keeper: Text; act: (a: Action) => State; dig: () => void }): React.ReactElement {
  const say = useText()
  const [gates, setGates] = useState(shut(t.gates))
  const [heard, setHeard] = useState<Text | null>(null)
  const log = state.logs[state.at]
  if (!log) return <></>
  const trying = state.phase === 'try'
  const strokesLeft = trying ? TRY_STROKES - log.tries.length : STEER_STROKES - log.steering.length
  const marked = log.plan.pipe.some((row) => row.some(Boolean))

  const pump = (): void => {
    const next = act({ do: 'stroke', gates })
    const after = next.logs[next.at]
    const last = (trying ? after?.tries : after?.steering)?.at(-1)
    if (last) setHeard(told(t, last, trying))
    setGates(shut(t.gates))
  }

  return (
    <>
      {!trying && <Truth t={t} />}
      {!trying && log.steering.length === 0 && <Says who={keeper}>{SAY.steer}</Says>}
      <Grid
        caption={T.now}
        head={[say(T.pool), say(trBoth(T.stands, { all: STEPS })), ...(trying ? [] : [say(T.wish)])]}
        rows={state.level.map((v, o) => [say(label(poolName(t, o))), v, ...(trying ? [] : [t.wish[o] as number])])}
      />
      {log.ended === null && (
        <>
          <h3>{say(T.gates)}</h3>
          {gates.map((u, j) => (
            <Pills key={j} legend={label(gateName(t, j))} options={SETTINGS} value={u} onChange={(v) => setGates(gates.map((x, k) => (k === j ? v : x)))} />
          ))}
          <Act primary={!trying || !marked} label={T.pump} disabled={strokesLeft <= 0} onClick={pump} />
          <p>{say(trying ? (strokesLeft > 0 ? trBoth(T.left, { n: strokesLeft }) : T.empty) : trBoth(T.strokes, { n: strokesLeft }))}</p>
        </>
      )}
      <Live>{heard}</Live>
      <Strokes t={t} list={trying ? log.tries : log.steering} trying={trying} />
      {trying && (
        <>
          <h3>{say(T.found)}</h3>
          <Marks t={t} plan={log.plan} siphons={siphons} act={act} />
          <Act
            primary={marked}
            label={T.dig}
            disabled={!marked}
            onClick={() => {
              setHeard(null)
              dig()
            }}
          />
          <p>{say(T.digNote)}</p>
        </>
      )}
      {log.ended !== null && (
        <>
          <Says who={keeper}>{[reached(t, state.level) ? SAY.there : SAY.close, ...(garden ? [garden.green] : [])]}</Says>
        </>
      )}
    </>
  )
}

/** The hanging garden as a page: the same terraces, worked with buttons and read from tables. */
export function Plain({ form, state, act, tale, known, proven }: PlainProps<Form, State, Action>): React.ReactElement {
  const say = useText()
  const keeper = KEEPERS[tale.seed % KEEPERS.length] as (typeof KEEPERS)[number]
  const gardens = gardensOf(tale.seed, form.terraces.length)
  const lesson = form.lesson
  const [practice, setPractice] = useState<State | null>(() => (known ? null : demonstration(form)))
  const [goes, setGoes] = useState(0)
  const [advice, setAdvice] = useState<Text | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const place = practice ? -1 : state.at
  const first = useRef(place)
  useEffect(() => {
    if (first.current === place) return
    first.current = place
    heading.current?.focus()
  }, [place])

  if (practice) {
    const log = practice.logs[0]
    const [a, b, c] = ['seeps', 'wells', 'free'].map((what) => {
      if (what === 'free') return lesson.pipe.findIndex((row) => row[0])
      return lesson.siphon ? (what === 'seeps' ? lesson.siphon.from : lesson.siphon.to) : lesson.own.indexOf(what === 'seeps' ? -1 : 1)
    }) as [number, number, number]
    const try_ = (action: Action): State => {
      const next = actOn([lesson], practice, action, 0)
      setPractice(next)
      return next
    }
    const dig = (): void => {
      if (log && comparePlans(lesson, log.plan).exact) {
        proven(true)
        setAdvice(null)
        try_({ do: 'dig' })
        return
      }
      if (goes + 1 < PRACTICE_GOES) {
        setGoes(goes + 1)
        setAdvice(SAY.notYet)
        return
      }
      // The keeper puts it right; whoever got here without seeing it is not measured by this place.
      proven(false)
      setAdvice(trBoth(SAY.letMe, { gate: bigOnlyFrench(gateName(lesson, 1)), a: poolName(lesson, a) }))
      const truth = truePlan(lesson)
      let next = practice
      truth.pipe.forEach((row, pool) => row.forEach((on, gate) => (next = actOn([lesson], next, { do: 'pipe', pool, gate, on }, 0))))
      setPractice(actOn([lesson], next, { do: 'dig' }, 0))
    }
    return (
      <>
        <p>{say(T.how)}</p>
        <p>{say(form.siphons ? T.between : T.alone)}</p>
        <p>{say(T.steps)}</p>
        <h2 ref={heading} tabIndex={-1}>
          {say(T.practice)}
        </h2>
        <p>{say(T.unnoted)}</p>
        {log?.dug === null && (
          <Says who={keeper.name}>
            {[
              ...keeper.opening,
              trBoth(SAY.quiet, { a: poolName(lesson, a), b: poolName(lesson, b) }),
              ...(form.siphons ? [SAY.runs] : [SAY.damp, SAY.fresh]),
              trBoth(SAY.alone, { gate: gateName(lesson, 0), c: bigOnlyFrench(poolName(lesson, c)) }),
              SAY.yours,
            ]}
          </Says>
        )}
        <Live>{advice}</Live>
        <Work t={lesson} state={practice} siphons={form.siphons} garden={null} keeper={keeper.name} act={try_} dig={dig} />
        {log?.ended !== null && (
          <>
            <Says who={keeper.name}>{SAY.upwards}</Says>
            <Act primary label={T.begin} onClick={() => setPractice(null)} />
          </>
        )}
      </>
    )
  }

  const t = form.terraces[state.at] as Terrace
  const log = state.logs[state.at]
  const garden = gardens[state.at] as Garden
  const last = state.at === form.terraces.length - 1
  return (
    <>
      <h2 ref={heading} tabIndex={-1}>
        {say(trBoth(T.terrace, { n: state.at + 1, all: form.terraces.length }))}
      </h2>
      {state.at === 0 && <p>{say(T.noted)}</p>}
      <Says who={keeper.name}>{garden.dry}</Says>
      <Work key={state.at} t={t} state={state} siphons={form.siphons} garden={garden} keeper={keeper.name} act={act} dig={() => act({ do: 'dig' })} />
      {log?.ended !== null &&
        (last ? (
          <Says who={keeper.name}>{keeper.closing}</Says>
        ) : (
          <Act primary label={T.next} onClick={() => act({ do: 'climb' })} />
        ))}
    </>
  )
}

/** Where a name begins a sentence in French but stands inside one in English. */
function bigOnlyFrench(x: Text): Text {
  return { en: x.en, fr: capital(x.fr) }
}
