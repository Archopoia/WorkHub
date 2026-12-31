import { useEffect, useRef } from 'react'

/** Buttons that lead back, and the one that presses. */
const BACK = [1, 9]
const PRESS = 0
/** Ways to the next and to the previous control, on the cross. */
const NEXT = [13, 15]
const PREVIOUS = [12, 14]
const SIDEWAYS = [14, 15]
const TILT = 0.55
/** Seconds before a direction that is kept goes on by itself, and from one step to the next. */
const WAIT = 0.42
const STEP = 0.14
/** Pixels in a second that the right stick moves a page. */
const SCROLL = 1100

const CONTROLS = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), summary'

/** The page on top: a question that lies over another page comes first. */
function topOf(page: HTMLElement): HTMLElement {
  return [...page.querySelectorAll<HTMLElement>('dialog[open]')].at(-1) ?? page
}

function controlsOf(page: HTMLElement): HTMLElement[] {
  return [...page.querySelectorAll<HTMLElement>(CONTROLS)].filter((el) => el.checkVisibility())
}

/** Sets a slider one step further, as an arrow key would. */
function slide(slider: HTMLInputElement, up: boolean): void {
  if (up) slider.stepUp()
  else slider.stepDown()
  slider.dispatchEvent(new Event('input', { bubbles: true }))
}

/**
 * Lets somebody with a gamepad in their hands use a page: the cross or the left stick goes from one
 * control to the next, the lower button presses it, the right one and Start lead back, the right
 * stick moves the page. Whatever is still down from playing has to come up first.
 */
export function usePadOnPage(ref: React.RefObject<HTMLElement | null>, onBack: () => void = () => {}): void {
  const back = useRef(onBack)
  back.current = onBack
  useEffect(() => {
    let frame = 0
    let before = performance.now()
    let down: Set<number> | null = null
    let since = 0
    const look = (now: number): void => {
      frame = requestAnimationFrame(look)
      const dt = Math.min(0.1, (now - before) / 1000)
      before = now
      const pad = navigator.getGamepads?.().find((p) => p?.connected && p.mapping === 'standard')
      const page = ref.current
      if (!pad || !page) return
      const held = new Set(pad.buttons.flatMap((b, i) => (b.pressed ? [i] : [])))
      const [x = 0, y = 0, , scroll = 0] = pad.axes
      if (y > TILT) held.add(13)
      if (y < -TILT) held.add(12)
      if (x > TILT) held.add(15)
      if (x < -TILT) held.add(14)
      const earlier = down ?? held
      down = held
      const fresh = (button: number): boolean => held.has(button) && !earlier.has(button)
      const top = topOf(page)
      if (Math.abs(scroll) > 0.2) top.scrollTop += scroll * SCROLL * dt
      if (BACK.some(fresh)) {
        back.current()
        return
      }
      const at = document.activeElement
      if (fresh(PRESS) && at instanceof HTMLElement && controlsOf(top).includes(at)) {
        at.click()
        return
      }
      const kept = [...NEXT, ...PREVIOUS].find((button) => held.has(button) && earlier.has(button))
      since = kept === undefined ? 0 : since + dt
      const again = kept !== undefined && since > WAIT ? kept : undefined
      if (again !== undefined) since -= STEP
      const way = [...NEXT, ...PREVIOUS].find((button) => fresh(button) || button === again)
      if (way === undefined) return
      const forward = NEXT.includes(way)
      if (at instanceof HTMLInputElement && at.type === 'range' && SIDEWAYS.includes(way)) {
        slide(at, forward)
        return
      }
      const controls = controlsOf(top)
      const here = at instanceof HTMLElement ? controls.indexOf(at) : -1
      const next = here < 0 ? (forward ? 0 : controls.length - 1) : (here + (forward ? 1 : -1) + controls.length) % controls.length
      controls[next]?.focus()
    }
    frame = requestAnimationFrame(look)
    return () => cancelAnimationFrame(frame)
  }, [ref])
}
