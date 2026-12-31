import { useEffect, useState } from 'react'
import { Button } from './Button'
import { useWords, type Words } from './words'
import './take.css'

/** Hands somebody a file. Nothing leaves the device. */
export function saveFile(name: string, type: 'application/json' | 'text/csv' | 'text/plain' | 'image/png' | 'application/octet-stream', content: string | Uint8Array<ArrayBuffer>): void {
  const address = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = address
  link.download = name
  link.click()
  // The browser reads the address after the click; a minute is enough for the slowest.
  setTimeout(() => URL.revokeObjectURL(address), 60_000)
}

/** A button that saves a file. `file` is asked for its content only when it is pressed. */
export function SaveButton({ label = { en: 'Save as a file', fr: 'Enregistrer dans un fichier' }, main = false, file }: { label?: Words; main?: boolean; file: () => { name: string; type: Parameters<typeof saveFile>[1]; content: Parameters<typeof saveFile>[2] } }): React.ReactElement {
  return (
    <Button
      label={label}
      main={main}
      onClick={() => {
        const { name, type, content } = file()
        saveFile(name, type, content)
      }}
    />
  )
}

/** A button that copies a text, such as the link of a job, and says whether it worked. If the browser refuses, the text appears so that it can be copied by hand. */
export function CopyButton({ label = { en: 'Copy', fr: 'Copier' }, main = false, text }: { label?: Words; main?: boolean; text: string }): React.ReactElement {
  const words = useWords()
  const [came, setCame] = useState<'copied' | 'refused' | null>(null)
  useEffect(() => {
    if (came !== 'copied') return
    const timer = setTimeout(() => setCame(null), 4000)
    return () => clearTimeout(timer)
  }, [came])
  const copy = (): void => {
    navigator.clipboard.writeText(text).then(
      () => setCame('copied'),
      () => setCame('refused'),
    )
  }
  return (
    <span className="k-copy">
      <Button label={label} main={main} onClick={copy} />
      <span role="status">
        {came === 'copied' && words({ en: 'Copied.', fr: 'Copié.' })}
        {came === 'refused' && words({ en: 'Your browser does not allow it. Copy it from here:', fr: 'Votre navigateur ne le permet pas. Copiez-le d’ici :' })}
      </span>
      {came === 'refused' && <textarea readOnly value={text} rows={3} aria-label={words(label)} onFocus={(e) => e.target.select()} />}
    </span>
  )
}
