import type { ReactNode } from 'react'
import type { Way } from './address'
import { Link } from './Link'
import { useWords, type Words } from './words'
import './button.css'

interface Look {
  label: Words
  /** The one thing this page is for. One per screen, and only inside `Actions` or a `Dialog`. */
  main?: boolean
}

/** A button when it does something (`onClick`), a link that looks the same when it leads somewhere (`to`). */
export function Button({ label, main = false, ...does }: Look & ({ onClick: () => void; disabled?: boolean } | { to: Way } | { submit: true; disabled?: boolean })): React.ReactElement {
  const words = useWords()
  const look = main ? 'k-button k-main' : 'k-button'
  if ('to' in does)
    return (
      <Link to={does.to} className={look}>
        {words(label)}
      </Link>
    )
  return (
    <button type={'submit' in does ? 'submit' : 'button'} className={look} disabled={does.disabled} onClick={'onClick' in does ? does.onClick : undefined}>
      {words(label)}
    </button>
  )
}

/**
 * The bar at the lower edge of the window that holds the main button of a page, always at its right
 * end, always in view. `note` says why it cannot be pressed yet or what happens next; `children` are
 * the other buttons.
 */
export function Actions({ main, note, children }: { main: ReactNode; note?: Words; children?: ReactNode }): React.ReactElement {
  const words = useWords()
  return (
    <div className="k-actions">
      {children !== undefined && <div className="k-actions-others">{children}</div>}
      {note !== undefined && <p role="status">{words(note)}</p>}
      <div className="k-actions-main">{main}</div>
    </div>
  )
}
