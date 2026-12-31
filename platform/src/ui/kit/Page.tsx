import { useEffect, useRef, type ReactNode } from 'react'
import { lastScroll, useHere } from './address'
import { Landscape } from './landscape/Landscape'
import { ROOMS, roomOf } from './rooms'
import { useWords, type Words } from './words'
import './page.css'

/** Name of the browser tab, for pages that have no `Page` around them. */
export function useTitle(title: Words): void {
  const words = useWords()
  const text = words(title)
  useEffect(() => {
    document.title = `${text} · WorkHub`
  }, [text])
}

let opened: string | null = null

/**
 * Gives the title the focus when somebody arrives from another page, so that screen readers read it
 * out and the keyboard starts there. The first page of a visit is left alone.
 */
export function useArrival<E extends HTMLElement>(): React.RefObject<E | null> {
  const title = useRef<E>(null)
  const { path } = useHere()
  useEffect(() => {
    if (opened === path) return
    const first = opened === null
    opened = path
    if (first) return
    window.scrollTo(0, lastScroll())
    title.current?.focus({ preventScroll: true })
  }, [path])
  return title
}

/**
 * One page: the picture of its room, its title in a box on it, and what one can read and do.
 * Pages for long work leave the picture out with `picture={null}`.
 */
export function Page({ title, lead, picture, children }: { title: Words; lead?: Words; picture?: ReactNode; children: ReactNode }): React.ReactElement {
  const words = useWords()
  const ref = useArrival<HTMLHeadingElement>()
  const { address } = useHere()
  const room = roomOf(address)
  useTitle(title)
  const drawn = picture === undefined ? <Landscape seed={address ?? '/'} hour={room ? ROOMS[room].hour : 'dusk'} landmark={room ? ROOMS[room].landmark : undefined} lush={0.45} /> : picture
  return (
    <div className="k-page">
      <header className="k-page-head" data-picture={drawn !== null}>
        {drawn !== null && <div className="k-page-picture k-frame">{drawn}</div>}
        <h1 ref={ref} tabIndex={-1}>
          {words(title)}
        </h1>
      </header>
      {lead !== undefined && <p className="k-page-lead">{words(lead)}</p>}
      {children}
    </div>
  )
}
