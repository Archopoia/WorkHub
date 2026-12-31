import { Fragment, memo, useState } from 'react'
import { inLines, MOST } from './labels'
import type { Target } from './paint/things'

interface Line {
  text: string
  /** Only shown on wide pictures, but always read aloud. */
  wide?: true
}

/** The name of something on the land, with what is known about it. */
export interface Tag {
  target: Target
  title: string
  lines: readonly Line[]
  /** Only read aloud: what sighted people see in the picture itself. */
  aside?: string
}

/** How a name shows: `full` with all it has to say, `short` with its title only. A number counts the places along a course. */
export interface Shown {
  how: 'full' | 'short'
  /** The most important ones choose their place first. */
  order: number
  number?: number
}

/** One word for a thing on the land, unique among all of them. */
export const nameOf = ({ kind, id }: Target): string => `${kind}:${id}`

/** Takes `nameOf` apart again. */
export function targetOf(name: string): Target {
  const cut = name.indexOf(':')
  const kind = name.slice(0, cut)
  return { kind: kind === 'job' || kind === 'place' ? kind : 'landmark', id: name.slice(cut + 1) }
}

/** What is read aloud: every part a sentence of its own, because listeners need a pause where others see a new line. */
const aloud = (...parts: readonly string[]): string =>
  parts
    .filter((part) => part !== '')
    .map((part) => (/[.?]$/.test(part) ? part : `${part}.`))
    .join(' ')

interface Hears {
  /** Somebody presses the name. */
  onPress: (target: Target) => void
  /** Somebody comes to it with the keyboard, or leaves it again. */
  onReach: (target: Target | null) => void
}

/** A text in lines that stay whole. Where there is room, several of them stand in one row. */
const Lines = ({ text, wide, most }: Line & { most: number }): React.ReactElement => (
  <span className={wide && 'globe-wide'}>
    {inLines(text, most).map((line, i) => (
      <Fragment key={i}>
        {i > 0 && ' '}
        <span className="globe-line">{line}</span>
      </Fragment>
    ))}
  </span>
)

interface NameProps extends Hears {
  tag: Tag
  shown: Shown | undefined
  current: boolean
  /** Whether the tab key comes here. In every list it is one name; the arrow keys lead to the others. */
  stop: boolean
}

const Name = memo(function Name({ tag: { target, title, lines, aside }, shown, current, stop, onPress, onReach }: NameProps): React.ReactElement {
  const number = shown?.number
  return (
    <button
      type="button"
      className={shown ? 'globe-name' : 'globe-name visually-hidden'}
      data-name={nameOf(target)}
      data-order={shown?.order}
      data-how={shown?.how}
      tabIndex={stop ? 0 : -1}
      aria-label={aloud(number === undefined ? '' : `${number}`, title, ...lines.map((line) => line.text), aside ?? '')}
      aria-current={current || undefined}
      onClick={() => onPress(target)}
      onFocus={() => onReach(target)}
      onBlur={() => onReach(null)}
    >
      <strong>
        {number !== undefined && <span className="globe-number">{number}</span>}
        {shown ? <Lines text={title} most={MOST[shown.how]} /> : title}
      </strong>
      {shown?.how === 'full' && lines.map((line) => <Lines key={line.text} {...line} most={MOST.full} />)}
    </button>
  )
})

interface NamesProps extends Hears {
  label: string
  tags: readonly Tag[]
  shown: ReadonlyMap<string, Shown>
  current: string | null
}

/**
 * All names of one kind, as a list. People who listen to the page hear the whole list. On the picture
 * only those appear that somebody points at or has chosen; they are the same elements, put next to
 * what they belong to.
 */
export function Names({ label, tags, shown, current, onPress, onReach }: NamesProps): React.ReactElement | null {
  const [visited, setVisited] = useState<string | null>(null)
  const all = tags.map((t) => nameOf(t.target))
  const stop = [visited, current].find((n) => n !== null && all.includes(n)) ?? all[0]
  const walk = (e: React.KeyboardEvent<HTMLUListElement>): void => {
    const at = all.indexOf(stop ?? '')
    const to = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1, Home: 0, End: all.length - 1 }[e.key]
    const name = to === undefined ? undefined : all[to]
    if (name === undefined) return
    e.preventDefault()
    setVisited(name)
    e.currentTarget.querySelector<HTMLButtonElement>(`[data-name="${CSS.escape(name)}"]`)?.focus()
  }
  if (tags.length === 0) return null
  return (
    <ul aria-label={label} onKeyDown={walk}>
      {tags.map((tag, i) => (
        <li key={all[i]}>
          <Name tag={tag} shown={shown.get(all[i] ?? '')} current={all[i] === current} stop={all[i] === stop} onPress={onPress} onReach={onReach} />
        </li>
      ))}
    </ul>
  )
}
