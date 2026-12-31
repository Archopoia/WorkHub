import type { ReactNode } from 'react'
import { Landscape } from './landscape/Landscape'
import { useWords, type Words } from './words'
import './empty.css'

/** Shown where a list has nothing in it yet: a dry stretch of desert, what is missing, how it gets here, and one thing to do about it. */
export function Empty({ title, says, action }: { title: Words; says: Words; action?: ReactNode }): React.ReactElement {
  const words = useWords()
  return (
    <div className="k-empty">
      <div className="k-empty-picture k-frame">
        <Landscape seed="a dry bed" hour="dusk" lush={0} />
      </div>
      <div>
        <h2>{words(title)}</h2>
        <p>{words(says)}</p>
        {action}
      </div>
    </div>
  )
}
