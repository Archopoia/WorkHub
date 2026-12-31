import { useId, useState, type ReactNode } from 'react'
import type { EmblemId } from '@/data/emblems'
import type { Text } from '@/i18n/text'
import { useText } from '@/ui/hooks'
import { EmblemIcon } from '@/ui/play/PlayHud'
import './plain.css'

/**
 * Building blocks for the version without a world. Everything is a native control with a
 * visible label, works from the keyboard, says what changed, and never depends on colour or time.
 */

export interface PillOption<V> {
  value: V
  label: Text
  emblem?: EmblemId
}

/** One answer out of a few, as a row of radio buttons. */
export function Pills<V extends string | number>({ legend, options, value, onChange, disabled = false, bare = false }: { legend: Text; options: ReadonlyArray<PillOption<V>>; value: V | null; onChange: (value: V) => void; disabled?: boolean; /** Reads the legend out but does not print it: the table around it already says it. */ bare?: boolean }): React.ReactElement {
  const t = useText()
  const name = useId()
  return (
    <fieldset className="pills" disabled={disabled}>
      <legend className={bare ? 'visually-hidden' : undefined}>{t(legend)}</legend>
      <div>
        {options.map((o) => (
          <label key={String(o.value)} data-on={o.value === value}>
            <input type="radio" name={name} checked={o.value === value} onChange={() => onChange(o.value)} />
            {o.emblem && <EmblemIcon id={o.emblem} size={18} />}
            <span>{t(o.label)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Several answers out of a few. */
export function Ticks<V extends string | number>({ legend, options, value, onChange, disabled = false }: { legend: Text; options: ReadonlyArray<PillOption<V>>; value: readonly V[]; onChange: (value: V, on: boolean) => void; disabled?: boolean }): React.ReactElement {
  const t = useText()
  return (
    <fieldset className="pills" disabled={disabled}>
      <legend>{t(legend)}</legend>
      <div>
        {options.map((o) => (
          <label key={String(o.value)} data-on={value.includes(o.value)}>
            <input type="checkbox" checked={value.includes(o.value)} onChange={(e) => onChange(o.value, e.target.checked)} />
            {o.emblem && <EmblemIcon id={o.emblem} size={18} />}
            <span>{t(o.label)}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** A table whose first column names its rows. */
export function Grid({ caption, head, rows, empty }: { caption: Text; head: ReactNode[]; rows: ReactNode[][]; empty?: Text }): React.ReactElement {
  const t = useText()
  return (
    <div className="grid" role="region" tabIndex={0} aria-label={t(caption)}>
      <table>
        <caption>{t(caption)}</caption>
        <thead>
          <tr>
            {head.map((h, i) => (
              <th key={i} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && empty && (
            <tr>
              <td colSpan={head.length}>{t(empty)}</td>
            </tr>
          )}
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) =>
                j === 0 ? (
                  <th key={j} scope="row">
                    {cell}
                  </th>
                ) : (
                  <td key={j}>{cell}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Act({ label, onClick, primary = false, disabled = false }: { label: Text; onClick: () => void; primary?: boolean; disabled?: boolean }): React.ReactElement {
  const t = useText()
  return (
    <button type="button" className={primary ? 'act primary' : 'act'} disabled={disabled} onClick={onClick}>
      {t(label)}
    </button>
  )
}

/** What somebody says. */
export function Says({ who, children }: { who?: Text; children: Text }): React.ReactElement {
  const t = useText()
  return (
    <blockquote className="says">
      {who && <cite>{t(who)}</cite>}
      <p>{t(children)}</p>
    </blockquote>
  )
}

/** Told aloud by screen readers whenever it changes. */
export function Live({ children }: { children: Text | null }): React.ReactElement {
  const t = useText()
  return (
    <p className="live" role="status" aria-live="polite">
      {children ? t(children) : ''}
    </p>
  )
}

const SURE: readonly Text[] = [
  { en: '0: a guess', fr: '0 : au hasard' },
  { en: '1', fr: '1' },
  { en: '2', fr: '2' },
  { en: '3', fr: '3' },
  { en: '4', fr: '4' },
  { en: '5: certain', fr: '5 : certain' },
]

/** Asks how sure somebody is, in wax seals, like the album does. */
export function SealsAsk({ question, onAnswer }: { question: Text; onAnswer: (seals: number) => void }): React.ReactElement {
  const [seals, setSeals] = useState<number | null>(null)
  return (
    <div className="ask">
      <Pills legend={question} options={SURE.map((label, value) => ({ value, label }))} value={seals} onChange={setSeals} />
      <Act primary disabled={seals === null} label={{ en: 'Answer', fr: 'Répondre' }} onClick={() => seals !== null && onAnswer(seals)} />
    </div>
  )
}
