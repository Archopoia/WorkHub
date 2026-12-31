import { useEffect, useRef, useState } from 'react'
import { useText } from '@/ui/hooks'
import { Act, Says } from '@/ui/plain/parts'
import type { PlainProps } from '../contract'
import { firstTurn, pageOf, UNNOTED, type Choice } from './paper'
import type { Action, Form, State } from './rules'
import { SAUCER } from './story'

/**
 * The Rose in short sentences. Every press turns the page and leads to its heading, so nothing changes
 * unseen or unheard, and there is never more than one page to read.
 */
export function Plain({ form, state, act, known, proven }: PlainProps<Form, State, Action>): React.ReactElement {
  const say = useText()
  const [turn, setTurn] = useState(() => firstTurn(form, known))
  const [pages, setPages] = useState(0)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    if (pages === 0) return
    heading.current?.focus()
    // On a small screen the frame around the visit fills half of it, and the button would lie below the edge at every turn.
    heading.current?.scrollIntoView()
  }, [pages])

  const { head, lines, choices } = pageOf(form, state, turn)
  const choose = ({ thing, to, proof }: Choice): void => {
    if (proof !== undefined) proven(proof)
    if (to) setTurn(to)
    if (thing) act({ do: 'reach', thing, by: 'other', straight: 0, walked: 0, stops: 0, misses: 0 })
    setPages(pages + 1)
  }
  return (
    <>
      <p>{say(UNNOTED)}</p>
      <h2 ref={heading} tabIndex={-1}>
        {say(head)}
      </h2>
      {lines.map((line) =>
        'says' in line ? (
          <Says key={line.says.en} who={SAUCER}>
            {line.says}
          </Says>
        ) : (
          <p key={line.en}>{say(line)}</p>
        ),
      )}
      {choices.map((choice) => (
        <Act key={choice.label.en} primary={choices.length === 1} label={choice.label} onClick={() => choose(choice)} />
      ))}
    </>
  )
}
