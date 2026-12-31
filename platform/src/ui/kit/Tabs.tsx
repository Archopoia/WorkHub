import { useId, useRef, type ReactNode } from 'react'
import type { Way } from './address'
import { Link } from './Link'
import { useWords, type Words } from './words'
import './tabs.css'

/** The parts of a section, each with an address of its own, such as '/me/:part'. The open one is found by the address. */
export function Parts({ label, parts }: { label: Words; parts: ReadonlyArray<{ name: Words; to: Way }> }): React.ReactElement {
  const words = useWords()
  return (
    <nav className="k-parts" aria-label={words(label)}>
      <ul>
        {parts.map((part) => (
          <li key={part.to}>
            <Link to={part.to}>{words(part.name)}</Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** Ways of looking at the same thing on one page, such as a graph and a tree. The arrow keys move between them. For parts of a section use `Parts`. */
export function Tabs<V extends string>({ label, tabs, open, onOpen, children }: { label: Words; tabs: ReadonlyArray<{ value: V; name: Words }>; open: V; onOpen: (value: V) => void; /** What the open tab shows. */ children: ReactNode }): React.ReactElement {
  const words = useWords()
  const id = useId()
  const list = useRef<HTMLDivElement>(null)
  const step = (by: number): void => {
    const next = (tabs.findIndex((t) => t.value === open) + by + tabs.length) % tabs.length
    const tab = tabs[next]
    if (!tab) return
    onOpen(tab.value)
    list.current?.querySelectorAll('button')[next]?.focus()
  }
  return (
    <div className="k-tabs">
      <div
        ref={list}
        role="tablist"
        aria-label={words(label)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') step(1)
          else if (e.key === 'ArrowLeft') step(-1)
        }}
      >
        {tabs.map((t) => (
          <button key={t.value} type="button" role="tab" id={`${id}-${t.value}`} aria-selected={t.value === open} aria-controls={`${id}-panel`} tabIndex={t.value === open ? 0 : -1} onClick={() => onOpen(t.value)}>
            {words(t.name)}
          </button>
        ))}
      </div>
      <div id={`${id}-panel`} role="tabpanel" aria-labelledby={`${id}-${open}`} tabIndex={0}>
        {children}
      </div>
    </div>
  )
}
