import type { ReactNode } from 'react'
import { useWords, type Words } from './words'
import './notice.css'

/** 'good to know', 'done', 'take care' and 'this did not work'. */
export type NoticeKind = 'know' | 'done' | 'care' | 'problem'

const SAID: Readonly<Record<NoticeKind, Words>> = {
  know: { en: 'Good to know', fr: 'Bon à savoir' },
  done: { en: 'Done', fr: 'C’est fait' },
  care: { en: 'Take care', fr: 'Attention' },
  problem: { en: 'This did not work', fr: 'Cela n’a pas marché' },
}

/** A message on the page. It opens with words that say what kind it is, so the colour is never needed; `done` and `problem` are read out as they appear. */
export function Notice({ kind = 'know', title = SAID[kind], children }: { kind?: NoticeKind; title?: Words; children: ReactNode }): React.ReactElement {
  const words = useWords()
  return (
    <div className="k-notice" data-kind={kind} role={kind === 'problem' ? 'alert' : kind === 'done' ? 'status' : undefined}>
      <strong>{words(title)}</strong>
      <div>{children}</div>
    </div>
  )
}
