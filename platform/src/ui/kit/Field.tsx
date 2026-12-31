import { useId, type ReactNode } from 'react'
import { useWords, type Words } from './words'
import './field.css'

interface Around {
  /** Always visible. Never replaced by grey text inside the field. */
  label: Words
  /** One sentence that helps before anything went wrong. */
  help?: Words
  /** What is wrong and how to put it right. Null or left out while all is well. */
  problem?: Words | null
}

/** What a control needs so that its label, its help and its problem are read out with it. */
export interface Wires {
  id: string
  'aria-describedby': string | undefined
  'aria-invalid': true | undefined
}

/** Label, help and problem around any control. Use it when none of the ready-made fields below fits. */
export function Field({ label, help, problem, children }: Around & { children: (wires: Wires) => ReactNode }): React.ReactElement {
  const words = useWords()
  const id = useId()
  const wrong = problem !== undefined && problem !== null
  const described = [help !== undefined ? `${id}-help` : '', wrong ? `${id}-problem` : ''].filter(Boolean).join(' ')
  return (
    <div className="k-field" data-wrong={wrong}>
      <label htmlFor={id}>{words(label)}</label>
      {help !== undefined && (
        <p className="k-field-help" id={`${id}-help`}>
          {words(help)}
        </p>
      )}
      {children({ id, 'aria-describedby': described || undefined, 'aria-invalid': wrong || undefined })}
      <p className="k-field-problem" id={`${id}-problem`} role="alert">
        {wrong ? words(problem) : ''}
      </p>
    </div>
  )
}

/** One line of text. `kind` picks the right keyboard on phones and the calendar for days (YYYY-MM-DD). */
export function TextField({ value, onChange, kind = 'text', most, complete = 'off', ...around }: Around & { value: string; onChange: (value: string) => void; kind?: 'text' | 'email' | 'url' | 'date' | 'number' | 'search'; most?: number; /** What the browser may fill in by itself, for example "name" or "email". */ complete?: string }): React.ReactElement {
  return <Field {...around}>{(wires) => <input {...wires} type={kind} value={value} maxLength={most} autoComplete={complete} onChange={(e) => onChange(e.target.value)} />}</Field>
}

/** Several sentences. It grows with what is written and says how many characters are left once they run short. */
export function LongField({ value, onChange, rows = 4, most, ...around }: Around & { value: string; onChange: (value: string) => void; rows?: number; most?: number }): React.ReactElement {
  const words = useWords()
  const left = most === undefined ? null : most - value.length
  const tall: React.CSSProperties & { '--rows': number } = { '--rows': rows }
  return (
    <Field {...around}>
      {(wires) => (
        <>
          <textarea {...wires} value={value} style={tall} maxLength={most} onChange={(e) => onChange(e.target.value)} />
          {left !== null && most !== undefined && left < most * 0.15 && <p className="k-field-help">{words({ en: `${left} characters left`, fr: `Encore ${left} caractères` })}</p>}
        </>
      )}
    </Field>
  )
}

export interface Choice<V extends string> {
  value: V
  name: Words
}

/** One answer out of a list that is too long to show. Up to six answers read better as `TickCards one`. */
export function SelectField<V extends string>({ value, onChange, choices, empty, ...around }: Around & { value: V | null; onChange: (value: V) => void; choices: readonly Choice<V>[]; /** Shown while nothing is chosen. */ empty?: Words }): React.ReactElement {
  const words = useWords()
  const choose = (chosen: string): void => {
    const choice = choices.find((c) => c.value === chosen)
    if (choice) onChange(choice.value)
  }
  return (
    <Field {...around}>
      {(wires) => (
        <select {...wires} value={value ?? ''} onChange={(e) => choose(e.target.value)}>
          {value === null && <option value="">{words(empty ?? { en: 'Choose', fr: 'Choisir' })}</option>}
          {choices.map((c) => (
            <option key={c.value} value={c.value}>
              {words(c.name)}
            </option>
          ))}
        </select>
      )}
    </Field>
  )
}
