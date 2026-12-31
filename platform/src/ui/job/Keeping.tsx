import { useStore } from 'zustand'
import { KEPT_IN_WINDOW, keepingStore } from '@/store/keeping'
import { Notice } from '@/ui/kit/Notice'
import { useWords } from '@/ui/kit/words'

/** Says when this browser keeps nothing, or when something kept here could not be read or written. */
export function KeepingNotice(): React.ReactElement | null {
  const words = useWords()
  const { kept, trouble, aside } = useStore(keepingStore)
  if (kept === 'device' && !trouble && aside.length === 0) return null
  return (
    <Notice kind="care">
      {kept === 'window' && <p>{words(KEPT_IN_WINDOW)}</p>}
      {trouble && <p>{words(trouble)}</p>}
      {aside.map((a) => (
        <p key={`${a.shelf}/${a.key}`}>{words(a.says)}</p>
      ))}
    </Notice>
  )
}
