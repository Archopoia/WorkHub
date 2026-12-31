import { useId, type ReactNode } from 'react'
import { useWords, type Words } from './words'
import './tickcards.css'

export interface TickCard<V extends string> {
  value: V
  name: Words
  /** One sentence that says what choosing it means. */
  says?: Words
  /** A picture of the thing itself. */
  picture?: ReactNode
}

interface Cards<V extends string> {
  /** The question. */
  legend: Words
  help?: Words
  problem?: Words | null
  cards: readonly TickCard<V>[]
}

/**
 * Answers shown as cards with a box to tick. With `one` exactly one can be chosen. With `most` the
 * others rest once that many are ticked, and the page says so.
 */
export function TickCards<V extends string>({ legend, help, problem, cards, ...choice }: Cards<V> & ({ one: true; value: V | null; onChange: (value: V) => void } | { one?: false; value: readonly V[]; onChange: (value: V[]) => void; most?: number })): React.ReactElement {
  const words = useWords()
  const id = useId()
  const full = !choice.one && choice.most !== undefined && choice.value.length >= choice.most
  const wrong = problem !== undefined && problem !== null
  return (
    <fieldset className="k-ticks" aria-describedby={`${id}-help ${id}-problem`} data-wrong={wrong}>
      <legend>{words(legend)}</legend>
      <p id={`${id}-help`} className="k-ticks-help">
        {help !== undefined && `${words(help)} `}
        {full && words({ en: `That is ${choice.value.length}. Untick one to choose another.`, fr: `En voilà ${choice.value.length}. Décochez-en une pour en choisir une autre.` })}
      </p>
      <div className="k-ticks-cards">
        {cards.map((card) => {
          const on = choice.one ? choice.value === card.value : choice.value.includes(card.value)
          const change = (): void => {
            if (choice.one) choice.onChange(card.value)
            else choice.onChange(on ? choice.value.filter((v) => v !== card.value) : [...choice.value, card.value])
          }
          return (
            <label key={card.value} className="k-tick" data-on={on}>
              {card.picture}
              <span className="k-tick-line">
                <input type={choice.one ? 'radio' : 'checkbox'} name={id} checked={on} disabled={full && !on} onChange={change} />
                <span>
                  <strong>{words(card.name)}</strong>
                  {card.says !== undefined && <span>{words(card.says)}</span>}
                </span>
              </span>
            </label>
          )
        })}
      </div>
      <p id={`${id}-problem`} className="k-field-problem" role="alert">
        {wrong ? words(problem) : ''}
      </p>
    </fieldset>
  )
}
