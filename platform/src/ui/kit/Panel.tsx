import type { ReactNode } from 'react'
import { Caption } from './Caption'
import type { Words } from './words'
import './page.css'
import './panel.css'

/** Flat grounds a panel can have. All of them carry ink with a contrast of 7 to 1 or more. */
export type Tone = 'paper' | 'bone' | 'sand' | 'rose' | 'sky' | 'leaf' | 'lemon' | 'lavender'

/**
 * One panel of the album: an ink frame around things that belong together. With a `picture` it is a
 * picture above and words below; `caption` is what a voice says in the corner of that picture.
 * Never put a panel inside a panel.
 */
export function Panel({ tone = 'paper', picture, caption, children }: { tone?: Tone; picture?: ReactNode; caption?: Words; children?: ReactNode }): React.ReactElement {
  return (
    <section className="k-panel k-frame" data-tone={tone}>
      {picture !== undefined && (
        <div className="k-panel-picture">
          {picture}
          {caption !== undefined && <Caption>{caption}</Caption>}
        </div>
      )}
      {children !== undefined && <div className="k-panel-words">{children}</div>}
    </section>
  )
}

/** A row of panels with a white gutter between them. `split="2 1"` makes the first twice as wide; on narrow screens they stand below one another. */
export function Strip({ split, children }: { split?: string; children: ReactNode }): React.ReactElement {
  const style: React.CSSProperties & { '--split'?: string } = {}
  if (split) style['--split'] = split.split(' ').map((share) => `minmax(0, ${share}fr)`).join(' ')
  return (
    <div className="k-strip" style={style}>
      {children}
    </div>
  )
}
