import { useState } from 'react'
import type { Text } from '@/i18n/text'
import { useText } from '@/ui/hooks'
import { EmblemIcon } from '@/ui/play/PlayHud'
import type { Engine, Own, Plan, Round } from './rules'
import { BASINS, LEVERS } from './story'
import './notebook.css'

export interface NotebookProps {
  engine: Pick<Engine, 'levers' | 'basins'>
  plan: Plan
  /** The builders' own plan, once the sand is off. */
  truth: Plan | null
  rounds: Round[]
  /** Null once the plan has been handed in. */
  edit: {
    pipe(basin: number, lever: number, sign: -1 | 0 | 1): void
    own(basin: number, own: Own): void
    join(from: number, to: number, on: boolean): void
  } | null
}

const T = {
  how: { en: 'Touch a lever, then a basin. Touch again to change the pipe.', fr: 'Touchez un levier, puis un bassin. Touchez encore pour changer la conduite.' },
  fills: { en: 'fills', fr: 'remplit' },
  drains: { en: 'drains', fr: 'vide' },
  still: { en: 'stands still', fr: 'ne bouge pas' },
  leaks: { en: 'leaks', fr: 'fuit' },
  rises: { en: 'fills alone', fr: 'se remplit' },
  tries: { en: 'What you tried', fr: 'Vos essais' },
  none: { en: 'Nothing yet.', fr: 'Rien pour l’instant.' },
  alone: { en: 'By itself', fr: 'Tout seul' },
  truth: { en: 'In blue: how the builders laid it.', fr: 'En bleu : le tracé des bâtisseurs.' },
  into: { en: 'To draw a siphon, touch the basin that loses water, then the one that gains it.', fr: 'Pour un siphon, touchez le bassin qui perd l’eau, puis celui qui la reçoit.' },
} satisfies Record<string, Text>

const W = 330
const TOP = 34
const BOTTOM = 158
const OWN: readonly Own[] = ['still', 'leaks', 'rises']

type Held = { kind: 'lever' | 'basin'; index: number } | null

/** A page of the traveller's notebook: levers above, basins below, and whatever has been found between them. */
export default function Notebook({ engine, plan, truth, rounds, edit }: NotebookProps): React.ReactElement {
  const t = useText()
  const [held, setHeld] = useState<Held>(null)
  const x = (i: number, n: number): number => W / 2 + (i - (n - 1) / 2) * (n === 2 ? 130 : 108)
  const lx = (j: number): number => x(j, engine.levers)
  const bx = (o: number): number => x(o, engine.basins)

  const touchLever = (index: number): void => {
    if (edit) setHeld(held?.kind === 'lever' && held.index === index ? null : { kind: 'lever', index })
  }
  const touchBasin = (index: number): void => {
    if (!edit) return
    if (held?.kind === 'lever') {
      const now = plan.pipe[index]?.[held.index] ?? 0
      edit.pipe(index, held.index, now === 0 ? 1 : now === 1 ? -1 : 0)
    } else if (held?.kind === 'basin') {
      if (held.index !== index) edit.join(held.index, index, !plan.joins.some((j) => j.from === held.index && j.to === index))
      setHeld(null)
    } else setHeld({ kind: 'basin', index })
  }

  const pipes = (p: Plan, color: string, offset: number, mine: boolean): React.ReactNode[] =>
    p.pipe.flatMap((row, o) =>
      row.map((sign, j) => {
        if (sign === 0) return null
        const x1 = lx(j) + offset
        const x2 = bx(o) + (j - (engine.levers - 1) / 2) * 13 + offset
        const mx = (x1 + x2) / 2
        const my = (TOP + BOTTOM) / 2 + (j - 1) * 9
        const d = `M${x1} ${TOP + 17}C${x1} ${TOP + 62} ${x2} ${BOTTOM - 62} ${x2} ${BOTTOM - 19}`
        return (
          <g key={`${o}.${j}`} className={mine && edit ? 'drawn' : undefined} onClick={mine && edit ? () => edit.pipe(o, j, sign === 1 ? -1 : 0) : undefined}>
            {mine && <path d={d} stroke="transparent" strokeWidth="16" fill="none" />}
            <path d={d} stroke={color} strokeWidth={mine ? 3.4 : 2.6} strokeDasharray={sign < 0 ? '7 6' : undefined} fill="none" strokeLinecap="round" />
            {mine && (
              <g transform={`translate(${mx} ${my})`}>
                <circle r="9.500" fill="#fffaf0" stroke={color} strokeWidth="2.200" />
                <path d={sign > 0 ? 'M-4.500 0H4.500M0 -4.500V4.500' : 'M-4.500 0H4.500'} stroke={color} strokeWidth="2.400" strokeLinecap="round" />
              </g>
            )}
          </g>
        )
      }),
    )

  const joins = (p: Plan, color: string, lift: number): React.ReactElement[] =>
    p.joins.map((j) => {
      const a = bx(j.from)
      const b = bx(j.to)
      const s = Math.sign(b - a)
      return (
        <g key={`${j.from}.${j.to}`} fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d={`M${a + s * 6} ${BOTTOM + 21}C${a + s * 20} ${BOTTOM + 34 + lift} ${b - s * 20} ${BOTTOM + 34 + lift} ${b - s * 7} ${BOTTOM + 23}`} />
          <path d={`M${b - s * 17} ${BOTTOM + 21}L${b - s * 6} ${BOTTOM + 22}L${b - s * 11} ${BOTTOM + 33}`} />
        </g>
      )
    })

  return (
    <div className="notebook">
      <svg viewBox={`0 0 ${W} 200`} width="100%" role="group">
        {truth && pipes(truth, '#2f7fc4', 5, false)}
        {truth && joins(truth, '#2f7fc4', 7)}
        {pipes(plan, '#1d1826', 0, true)}
        {joins(plan, '#1d1826', 0)}
        {Array.from({ length: engine.levers }, (_, j) => (
          <Stamp key={`l${j}`} x={lx(j)} y={TOP - 3} emblem={LEVERS[j]!.emblem} name={LEVERS[j]!.name} on={held?.kind === 'lever' && held.index === j} square onTouch={edit ? () => touchLever(j) : null} />
        ))}
        {Array.from({ length: engine.basins }, (_, o) => (
          <Stamp key={`b${o}`} x={bx(o)} y={BOTTOM} emblem={BASINS[o]!.emblem} name={BASINS[o]!.name} on={held?.kind === 'basin' && held.index === o} onTouch={edit ? () => touchBasin(o) : null} />
        ))}
      </svg>
      <div className="alone" style={{ gridTemplateColumns: `repeat(${engine.basins}, 1fr)` }}>
        {plan.own.map((own, o) => (
          <button key={o} type="button" data-own={own} disabled={!edit} aria-label={`${t(BASINS[o]!.name)}, ${t(T.alone)}: ${t(T[own])}`} onClick={() => edit?.own(o, OWN[(OWN.indexOf(own) + 1) % 3] as Own)}>
            {t(T[own])}
            {truth && truth.own[o] !== 'still' && <em>{t(T[truth.own[o] as Own])}</em>}
          </button>
        ))}
      </div>
      <p className="how">{truth ? t(T.truth) : held?.kind === 'basin' ? t(T.into) : t(T.how)}</p>
      <h3>{t(T.tries)}</h3>
      {rounds.length === 0 ? (
        <p className="how">{t(T.none)}</p>
      ) : (
        <div className="rounds">
          <table>
            <thead>
              <tr>
                {Array.from({ length: engine.levers }, (_, j) => (
                  <th key={j}>
                    <EmblemIcon id={LEVERS[j]!.emblem} size={16} />
                  </th>
                ))}
                <th />
                {Array.from({ length: engine.basins }, (_, o) => (
                  <th key={o}>
                    <EmblemIcon id={BASINS[o]!.emblem} size={16} color="#2f8f8a" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rounds
                .map((r, i) => ({ r, i }))
                .reverse()
                .map(({ r, i }) => (
                  <tr key={i}>
                    {r.levers.map((u, j) => (
                      <td key={j} data-zero={u === 0}>
                        {signed(u)}
                      </td>
                    ))}
                    <td className="then">→</td>
                    {r.after.map((v, o) => {
                      const d = Math.round((v - (r.before[o] as number)) * 2) / 2
                      return (
                        <td key={o} data-zero={d === 0} data-dir={Math.sign(d)}>
                          {signed(d)}
                        </td>
                      )
                    })}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function signed(n: number): string {
  return n === 0 ? '0' : n > 0 ? `+${n}` : `−${-n}`
}

function Stamp({ x, y, emblem, name, on, square, onTouch }: { x: number; y: number; emblem: Parameters<typeof EmblemIcon>[0]['id']; name: Text; on: boolean; square?: boolean; onTouch: (() => void) | null }): React.ReactElement {
  const t = useText()
  const touch = onTouch ?? undefined
  return (
    <g
      transform={`translate(${x} ${y})`}
      className="stamp"
      data-on={on}
      role={touch ? 'button' : undefined}
      tabIndex={touch ? 0 : undefined}
      aria-label={t(name)}
      aria-pressed={touch ? on : undefined}
      onClick={touch}
      onKeyDown={(e) => {
        if (touch && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault()
          e.stopPropagation()
          touch()
        }
      }}
    >
      {square ? <rect x="-20" y="-20" width="40" height="40" rx="7" /> : <circle r="21" />}
      <g transform="translate(-13 -13)">
        <EmblemIcon id={emblem} size={26} />
      </g>
    </g>
  )
}
