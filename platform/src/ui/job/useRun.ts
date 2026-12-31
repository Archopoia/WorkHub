import { useCallback, useEffect, useRef, useState } from 'react'
import type { Text } from '@/i18n/text'
import { Refusal } from '@/journey/refusal'

/** Something that did not work, in the shape in which steps of a desk refuse. */
interface Refused {
  ok: false
  why: Text
}

export interface Run {
  /** Does something. A `Refusal` it throws, or a refused step it gives back, becomes `trouble`; everything else goes on as a fault of ours. */
  run(step: () => Promise<unknown>): void
  busy: boolean
  /** Why the last thing did not work. */
  trouble: Text | null
}

const refused = (came: unknown): came is Refused => typeof came === 'object' && came !== null && 'ok' in came && came.ok === false && 'why' in came

/** For everything a button does that takes a moment and can be refused with a sentence. */
export function useRun(): Run {
  const [busy, setBusy] = useState(false)
  const [trouble, setTrouble] = useState<Text | null>(null)
  const [fault, setFault] = useState<{ error: unknown } | null>(null)
  const here = useRef(true)
  useEffect(() => {
    here.current = true
    return () => {
      here.current = false
    }
  }, [])
  const run = useCallback((step: () => Promise<unknown>) => {
    setBusy(true)
    setTrouble(null)
    void (async () => {
      try {
        const came = await step()
        if (here.current && refused(came)) setTrouble(came.why)
      } catch (error) {
        if (!here.current) return
        if (error instanceof Refusal) setTrouble(error.text)
        else setFault({ error })
      } finally {
        if (here.current) setBusy(false)
      }
    })()
  }, [])
  // A fault of ours belongs to the guard around the page, which says so and offers to open it again.
  if (fault) throw fault.error
  return { run, busy, trouble }
}
