import { useMemo, useState } from 'react'
import { createRng } from '@/core/rng'
import { same, trBoth, type Text } from '@/i18n/text'
import { Act, Grid, Live, Pills, Says, SealsAsk } from '@/ui/plain/parts'
import { EmblemIcon } from '@/ui/play/PlayHud'
import { useText } from '@/ui/hooks'
import type { PlainProps } from '../contract'
import { BAND, FULL, NOTCHES, reached, STEER_ROUNDS, truePlan, TRY_ROUNDS, type Action, type Form, type Own, type Plan, type Round, type State } from './rules'
import { BASINS, KEEPERS, LEVERS, PURPOSES, SAY } from './story'

const T = {
  how: {
    en: 'Every engine has levers and basins. A lever pushes water into some basins or draws it out of others, through pipes you cannot see. Some basins also change by themselves: they leak, fill, or run into a neighbour. Set the levers, ring the bell, read what changed.',
    fr: 'Chaque machine a des leviers et des bassins. Un levier pousse de l’eau dans certains bassins ou en retire d’autres, par des conduites invisibles. Certains bassins changent aussi tout seuls : ils fuient, se remplissent ou coulent chez un voisin. Réglez les leviers, sonnez la cloche, lisez ce qui a changé.',
  },
  tip: {
    en: 'A good habit: move one lever at a time, and ring once with every lever in the middle.',
    fr: 'Une bonne habitude : bouger un seul levier à la fois, et sonner une fois avec tous les leviers au milieu.',
  },
  engine: { en: 'Engine {n} of {all}', fr: 'Machine {n} sur {all}' },
  lever: { en: '{lever} lever', fr: 'Levier {lever}' },
  basin: { en: 'Basin', fr: 'Bassin' },
  inBasin: { en: '{basin} basin', fr: 'Bassin {basin}' },
  now: { en: 'Water now, out of {full}', fr: 'Eau maintenant, sur {full}' },
  goal: { en: 'Goal', fr: 'Objectif' },
  between: { en: '{a} to {b}', fr: '{a} à {b}' },
  tries: { en: 'What you tried', fr: 'Vos essais' },
  none: { en: 'Nothing yet.', fr: 'Rien pour l’instant.' },
  bell: { en: 'Bell', fr: 'Coup' },
  plan: { en: 'Your plan: what does each lever do to each basin?', fr: 'Votre plan : que fait chaque levier à chaque bassin ?' },
  truth: { en: 'How the builders laid it', fr: 'Le tracé des bâtisseurs' },
  nothing: { en: 'nothing', fr: 'rien' },
  fills: { en: 'fills', fr: 'remplit' },
  draws: { en: 'draws out', fr: 'vide' },
  alone: { en: 'By itself', fr: 'Tout seul' },
  still: { en: 'stands still', fr: 'ne bouge pas' },
  leaks: { en: 'leaks', fr: 'fuit' },
  rises: { en: 'fills', fr: 'se remplit' },
  into: { en: 'runs into {basin}', fr: 'coule vers {basin}' },
  left: { en: 'Water left for {n} tries.', fr: 'Il reste de l’eau pour {n} essais.' },
  strokes: { en: '{n} strokes left.', fr: 'Encore {n} coups.' },
  changed: { en: '{basin}: {before} to {after}.', fr: '{basin} : de {before} à {after}.' },
  next: { en: 'Go to the next engine', fr: 'Passer à la machine suivante' },
  last: { en: 'Open the great wheel', fr: 'Ouvrir la grande roue' },
} satisfies Record<string, Text>

type Alone = Own | `into${number}`

function leverName(j: number): Text {
  return trBoth(T.lever, { lever: LEVERS[j]!.name })
}

function signed(n: number): string {
  return n === 0 ? '0' : n > 0 ? `+${n}` : `−${-n}`
}

/** The cistern as a page: the same engines, worked with buttons and read from tables. */
export function Plain({ form, state, act, tale }: PlainProps<Form, State, Action>): React.ReactElement {
  const t = useText()
  const keeper = KEEPERS[tale.seed % KEEPERS.length]!
  const purposes = useMemo(() => createRng(tale.seed).fork('purposes').shuffle(PURPOSES).slice(0, form.engines.length), [tale.seed, form])
  const [levers, setLevers] = useState<number[]>([0, 0, 0])
  const [asking, setAsking] = useState(false)
  const [heard, setHeard] = useState<Text | null>(null)

  if (state.phase === 'done') return <Says who={keeper.name}>{keeper.closing[0]}</Says>
  const engine = form.engines[state.at]!
  const log = state.logs[state.at]!
  const purpose = purposes[state.at]!
  const set = Array.from({ length: engine.levers }, (_, j) => levers[j] ?? 0)
  const basinName = (o: number): React.ReactNode => (
    <span style={{ whiteSpace: 'nowrap' }}>
      <EmblemIcon id={BASINS[o]!.emblem} size={18} /> {t(BASINS[o]!.name)}
    </span>
  )
  const notches: ReadonlyArray<{ value: number; label: Text }> = Array.from({ length: NOTCHES * 2 + 1 }, (_, n) => ({ value: n - NOTCHES, label: same(signed(n - NOTCHES)) }))

  const ring = (): void => {
    const before = state.level
    const next = act({ do: 'ring', levers: set })
    const words = before.map((b, o) => trBoth(T.changed, { basin: BASINS[o]!.name, before: b, after: next.level[o] as number }))
    setHeard({ en: words.map((w) => w.en).join(' '), fr: words.map((w) => w.fr).join(' ') })
  }
  const aloneOf = (plan: Plan, o: number): Alone => {
    const join = plan.joins.find((j) => j.from === o)
    return join ? `into${join.to}` : (plan.own[o] as Own)
  }
  const setAlone = (o: number, value: Alone): void => {
    for (const j of log.plan.joins) if (j.from === o) act({ do: 'join', ...j, on: false })
    if (value.startsWith('into')) {
      act({ do: 'own', basin: o, own: 'still' })
      act({ do: 'join', from: o, to: Number(value.slice(4)), on: true })
    } else act({ do: 'own', basin: o, own: value as Own })
  }
  const rounds: Round[] = state.phase === 'steer' ? log.steering : log.tries
  const steering = state.phase === 'steer'

  return (
    <>
      {state.at === 0 && log.tries.length === 0 && (
        <>
          <Says who={keeper.name}>{keeper.opening[1]}</Says>
          <p>{t(T.how)}</p>
          <p>
            <strong>{t(T.tip)}</strong>
          </p>
        </>
      )}
      <h2>{t(trBoth(T.engine, { n: state.at + 1, all: form.engines.length }))}</h2>
      <Says who={keeper.name}>{purpose.intro}</Says>

      <Grid
        caption={trBoth(T.now, { full: FULL })}
        head={[t(T.basin), t({ en: 'Water', fr: 'Eau' }), ...(steering ? [t(T.goal)] : [])]}
        rows={state.level.map((v, o) => [basinName(o), v, ...(steering ? [t(trBoth(T.between, { a: (engine.target[o] as number) - BAND, b: (engine.target[o] as number) + BAND }))] : [])])}
      />

      {log.ended === null && (
        <>
          {set.map((u, j) => (
            <Pills key={j} legend={leverName(j)} options={notches} value={u} onChange={(v) => setLevers(set.map((x, k) => (k === j ? v : x)))} />
          ))}
          <Act primary label={SAY.ring} disabled={!steering && log.tries.length >= TRY_ROUNDS} onClick={ring} />
          {!steering && <Act label={SAY.settle} onClick={() => act({ do: 'settle' })} />}
          <p>{t(steering ? trBoth(T.strokes, { n: STEER_ROUNDS - log.steering.length }) : trBoth(T.left, { n: TRY_ROUNDS - log.tries.length }))}</p>
        </>
      )}
      <Live>{heard}</Live>

      <Grid
        caption={T.tries}
        empty={T.none}
        head={[t(T.bell), ...Array.from({ length: engine.levers }, (_, j) => t(leverName(j))), ...Array.from({ length: engine.basins }, (_, o) => t(trBoth(T.inBasin, { basin: BASINS[o]!.name })))]}
        rows={rounds.map((r, i) => [i + 1, ...r.levers.map(signed), ...r.after.map((v, o) => signed(Math.round((v - (r.before[o] as number)) * 2) / 2))])}
      />

      {steering ? (
        <PlanTable plan={truePlan(engine)} caption={T.truth} basinName={basinName} />
      ) : (
        <Grid
          caption={T.plan}
          head={[t(T.basin), ...Array.from({ length: engine.levers }, (_, j) => t(leverName(j))), t(T.alone)]}
          rows={Array.from({ length: engine.basins }, (_, o) => [
            basinName(o),
            ...Array.from({ length: engine.levers }, (_, j) => (
              <Pills
                key={j}
                bare
                legend={trBoth({ en: '{lever} lever on {basin}', fr: 'Levier {lever} sur {basin}' }, { lever: LEVERS[j]!.name, basin: BASINS[o]!.name })}
                options={[
                  { value: 0, label: T.nothing },
                  { value: 1, label: T.fills },
                  { value: -1, label: T.draws },
                ]}
                value={log.plan.pipe[o]?.[j] ?? 0}
                onChange={(sign) => act({ do: 'pipe', basin: o, lever: j, sign: sign as -1 | 0 | 1 })}
              />
            )),
            <Pills<Alone>
              key="alone"
              bare
              legend={trBoth({ en: '{basin} by itself', fr: '{basin} tout seul' }, { basin: BASINS[o]!.name })}
              options={[
                { value: 'still', label: T.still },
                { value: 'leaks', label: T.leaks },
                { value: 'rises', label: T.rises },
                ...Array.from({ length: engine.basins }, (_, k) => k)
                  .filter((k) => k !== o)
                  .map((k) => ({ value: `into${k}` as Alone, label: trBoth(T.into, { basin: BASINS[k]!.name }) })),
              ]}
              value={aloneOf(log.plan, o)}
              onChange={(v) => setAlone(o, v)}
            />,
          ])}
        />
      )}

      {!steering && !asking && <Act primary label={SAY.planDone} onClick={() => setAsking(true)} />}
      {!steering && asking && (
        <SealsAsk
          question={SAY.sure}
          onAnswer={(seals) => {
            act({ do: 'plan', seals })
            setAsking(false)
            setLevers([0, 0, 0])
            setHeard(SAY.steer)
          }}
        />
      )}
      {log.ended !== null && (
        <>
          <Says who={keeper.name}>{reached(engine, state.level) ? SAY.there : SAY.near}</Says>
          <Says who={keeper.name}>{purpose.thanks}</Says>
          <Act
            primary
            label={state.at + 1 < form.engines.length ? T.next : T.last}
            onClick={() => {
              act({ do: 'next' })
              setLevers([0, 0, 0])
              setHeard(null)
            }}
          />
        </>
      )}
    </>
  )
}

function PlanTable({ plan, caption, basinName }: { plan: Plan; caption: Text; basinName: (o: number) => React.ReactNode }): React.ReactElement {
  const t = useText()
  return (
    <Grid
      caption={caption}
      head={[t(T.basin), ...(plan.pipe[0] ?? []).map((_, j) => t(leverName(j))), t(T.alone)]}
      rows={plan.pipe.map((row, o) => {
        const join = plan.joins.find((j) => j.from === o)
        return [basinName(o), ...row.map((v) => t(v > 0 ? T.fills : v < 0 ? T.draws : T.nothing)), t(join ? trBoth(T.into, { basin: BASINS[join.to]!.name }) : T[plan.own[o] as Own])]
      })}
    />
  )
}
