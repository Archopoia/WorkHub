import { useWords, type Words } from './words'
import './caption.css'

/** What a voice says: the narrator of the album, the scribe, somebody in a place. The only thing set in handwriting. `who` names the speaker. */
export function Caption({ who, children }: { who?: Words; children: Words }): React.ReactElement {
  const words = useWords()
  return (
    <p className="k-caption">
      {who !== undefined && <strong>{words(who)} </strong>}
      {words(children)}
    </p>
  )
}
