import type { ReactNode } from 'react'
import { useWords, type Words } from './words'
import './facts.css'

/** Names and what stands behind them, such as "Pay" and "CHF 6,200 to 7,100 a month". */
export function Facts({ facts }: { facts: ReadonlyArray<{ name: Words; is: ReactNode }> }): React.ReactElement {
  const words = useWords()
  return (
    <dl className="k-facts">
      {facts.map((fact, i) => (
        <div key={i}>
          <dt>{words(fact.name)}</dt>
          <dd>{fact.is}</dd>
        </div>
      ))}
    </dl>
  )
}
