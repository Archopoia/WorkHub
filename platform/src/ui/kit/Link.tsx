import type { ReactNode } from 'react'
import { useHere, type Way } from './address'

/** A link inside the platform. It says so to screen readers when it leads to the page one is on. */
export function Link({ to, className, children }: { to: Way; className?: string; children: ReactNode }): React.ReactElement {
  const { path } = useHere()
  return (
    <a href={to} className={className} aria-current={to === `#${path}` ? 'page' : undefined}>
      {children}
    </a>
  )
}
