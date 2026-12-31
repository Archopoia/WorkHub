import type { ReactNode } from 'react'
import { useWords } from '@/ui/kit/words'
import { Foot } from './Foot'
import { Header } from './Header'
import './frame.css'

/** What stands around every page: a way past the header for the keyboard, the header, the page, the foot. */
export function Frame({ children }: { children: ReactNode }): React.ReactElement {
  const words = useWords()
  return (
    <div className="s-frame">
      {/* A button, because a link to #page would be taken for an address of the platform. */}
      <button type="button" className="s-skip" onClick={() => document.getElementById('page')?.focus()}>
        {words({ en: 'Go to the page', fr: 'Aller à la page' })}
      </button>
      <Header />
      <main id="page" tabIndex={-1}>
        {children}
      </main>
      <Foot />
    </div>
  )
}
