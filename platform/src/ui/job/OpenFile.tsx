import { useState } from 'react'
import type { Text } from '@/i18n/text'
import { openFile, type Opened } from '@/store/arrivals'
import { restore, type Backup } from '@/store/backup'
import { go, href } from '@/ui/kit/address'
import { Button } from '@/ui/kit/Button'
import { Dialog } from '@/ui/kit/Dialog'
import { Notice } from '@/ui/kit/Notice'
import { useWords } from '@/ui/kit/words'
import { Trouble } from './Trouble'
import { useRun } from './useRun'

const T = {
  open: { en: 'Open a file from WorkHub', fr: 'Ouvrir un fichier de WorkHub' },
  title: { en: 'Put this back?', fr: 'Remettre tout cela en place ?' },
  yes: { en: 'Put it back', fr: 'Remettre en place' },
  see: { en: 'Go there', fr: 'Y aller' },
} satisfies Record<string, Text>

/** Opens anything that WorkHub ever saved: a job, a sealed application, an answer, or everything somebody had. */
export function OpenFile({ label = T.open }: { label?: Text }): React.ReactElement {
  const words = useWords()
  const { run, busy, trouble } = useRun()
  const [backup, setBackup] = useState<Backup | null>(null)
  const [came, setCame] = useState<Extract<Opened, { say: Text }> | null>(null)
  const take = (file: File | undefined): void => {
    if (!file) return
    setCame(null)
    run(async () => {
      const opened = await openFile(new Uint8Array(await file.arrayBuffer()))
      if (opened.kind === 'backup') setBackup(opened.backup)
      else setCame(opened)
    })
  }
  const to = came && (came.kind === 'job' ? href('/job/:id', { id: came.job }) : came.kind === 'application' ? href('/house/job/:id', { id: came.job }) : href('/apply/:application', { application: came.application ?? '' }))
  return (
    <div>
      <label className="j-file">
        <input
          type="file"
          accept=".json,.zip,.workhub"
          disabled={busy}
          onChange={(e) => {
            take(e.target.files?.[0])
            e.target.value = ''
          }}
        />
        <span>{words(label)}</span>
      </label>
      <Trouble says={trouble} />
      {came && to && (
        <Notice kind="done">
          <p>{words(came.say)}</p>
          <Button label={T.see} to={to} />
        </Notice>
      )}
      {backup && (
        <Dialog
          title={T.title}
          onClose={() => setBackup(null)}
          main={
            <Button
              main
              label={T.yes}
              onClick={() =>
                run(async () => {
                  await restore(backup)
                  setBackup(null)
                  go(backup.holds === 'journey' ? href('/me') : href('/house'))
                })
              }
            />
          }
        >
          <p>{words(backup.says)}</p>
          {backup.damaged.map((line) => (
            <p key={line.en}>{words(line)}</p>
          ))}
        </Dialog>
      )}
    </div>
  )
}
