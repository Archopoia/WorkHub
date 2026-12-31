import { useId, useState, type ReactNode } from 'react'
import { trBoth, type Text } from '@/i18n/text'
import { FLOCK } from '@/science/evidence'
import { useText } from '@/ui/hooks'
import './plain.css'

/**
 * Building blocks for the version without a world. Everything is a native control with a
 * visible label, works from the keyboard, says what changed, and never depends on colour or time.
 */

export interface PillOption<V> {
  value: V
  label: Text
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

/** What somebody says, in one breath or several. */
export function Says({ who, children }: { who?: Text; children: Text | readonly Text[] }): React.ReactElement {
  const t = useText()
  const lines: readonly Text[] = 'en' in children ? [children] : children
  return (
    <blockquote className="says">
      {who && <cite>{t(who)}</cite>}
      {lines.map((line) => (
        <p key={line.en}>{t(line)}</p>
      ))}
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

/**
 * Asks how sure somebody is the way the world does: by spreading the six animals over the places
 * that could be right. All six on one place means certain.
 */
export function SpreadAsk({ question, places, onAnswer }: { question: Text; places: readonly Text[]; onAnswer: (animals: number[]) => void }): React.ReactElement {
  const t = useText()
  const [animals, setAnimals] = useState<number[]>(() => places.map(() => 0))
  const left = FLOCK - animals.reduce((a, b) => a + b, 0)
  const move = (i: number, by: number): void => setAnimals((now) => now.map((n, k) => (k === i ? n + by : n)))
  return (
    <div className="ask">
      <fieldset className="spread">
        <legend>{t(question)}</legend>
        <ul>
          {places.map((name, i) => (
            <li key={name.en}>
              <span>{t(name)}</span>
              <button type="button" disabled={animals[i] === 0} aria-label={t(trBoth({ en: 'One animal fewer at: {name}', fr: 'Un animal de moins ici : {name}' }, { name }))} onClick={() => move(i, -1)}>
                −
              </button>
              <output>{animals[i]}</output>
              <button type="button" disabled={left === 0} aria-label={t(trBoth({ en: 'One animal more at: {name}', fr: 'Un animal de plus ici : {name}' }, { name }))} onClick={() => move(i, 1)}>
                +
              </button>
            </li>
          ))}
        </ul>
        <p aria-live="polite">{t(left > 0 ? trBoth({ en: 'Animals still with you: {left}', fr: 'Animaux encore avec vous : {left}' }, { left }) : { en: 'All six are placed.', fr: 'Les six sont placés.' })}</p>
      </fieldset>
      <Act primary disabled={left > 0} label={{ en: 'Leave them there', fr: 'Les laisser là' }} onClick={() => onAnswer(animals)} />
    </div>
  )
}
