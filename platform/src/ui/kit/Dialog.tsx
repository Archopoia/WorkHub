import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Button } from './Button'
import { useWords, type Words } from './words'
import './dialog.css'

/**
 * A question that has to be settled before going on. `main` is what happens after a yes; the other
 * button and the Escape key always lead back without any change.
 */
export function Dialog({ title, main, back = { en: 'Go back', fr: 'Revenir' }, onClose, children }: { title: Words; main?: ReactNode; back?: Words; onClose: () => void; children: ReactNode }): React.ReactElement {
  const words = useWords()
  const id = useId()
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const box = ref.current
    box?.showModal()
    return () => box?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className="k-dialog k-frame"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
    >
      <h2 id={id}>{words(title)}</h2>
      <div className="k-dialog-words">{children}</div>
      <div className="k-dialog-buttons">
        <Button label={back} onClick={onClose} />
        {main}
      </div>
    </dialog>
  )
}
