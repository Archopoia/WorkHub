import type { Way } from './address'
import { Link } from './Link'
import { useWords, type Words } from './words'
import './steps.css'

export interface Step {
  name: Words
  /** Where this step can be opened again. Only steps that are done lead somewhere. */
  to?: Way
}

/** Where one is on a way of several pages: what is done, what is now, what comes. `at` counts from 0. */
export function Steps({ steps, at }: { steps: readonly Step[]; at: number }): React.ReactElement {
  const words = useWords()
  const now = steps[at]
  return (
    <nav className="k-steps" aria-label={words({ en: 'Where you are', fr: 'Où vous en êtes' })}>
      <p>
        {words({ en: `Step ${at + 1} of ${steps.length}`, fr: `Étape ${at + 1} sur ${steps.length}` })}
        {now && <strong> {words(now.name)}</strong>}
      </p>
      <ol>
        {steps.map((step, i) => {
          const name = words(step.name)
          return (
            <li key={name} data-state={i < at ? 'done' : i === at ? 'now' : 'ahead'} aria-current={i === at ? 'step' : undefined}>
              {step.to && i < at ? <Link to={step.to}>{name}</Link> : <span>{name}</span>}
              {i < at && <span className="visually-hidden"> {words({ en: '(done)', fr: '(fait)' })}</span>}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
