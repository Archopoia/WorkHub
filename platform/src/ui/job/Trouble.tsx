import type { Text } from '@/i18n/text'
import { Notice } from '@/ui/kit/Notice'
import { useWords } from '@/ui/kit/words'

/** Says why something did not work, or nothing. */
export function Trouble({ says }: { says: Text | null }): React.ReactElement | null {
  const words = useWords()
  return says && (
    <Notice kind="problem">
      <p>{words(says)}</p>
    </Notice>
  )
}
