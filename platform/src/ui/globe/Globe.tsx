import { useCallback, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { said } from '@/core/schema'
import { number } from '@/i18n/format'
import type { Atlas } from '@/quests/atlas'
import { DOMAIN_IDS, domain } from '@/science/taxonomy'
import { spot, SPOTS } from '@/world/land'
import { useCalm, useLang, useText } from '../hooks'
import { Button } from '../kit/Button'
import { CLOSEST } from './frame'
import { MOST, placeNames } from './labels'
import { directionOf, HUB, LANDMARKS, PLACE_NAMES } from './map'
import { nameOf, Names, targetOf, type Shown, type Tag } from './Names'
import { T } from './names'
import type { Target } from './paint/things'
import { Stage, type Offered } from './stage'
import './globe.css'

interface GlobeProps {
  /** Where the quests of the open jobs run. */
  atlas: Atlas
  jobs: readonly Offered[]
  /** The job the land turns to and whose course is drawn. */
  focus: string | null
  onPick: (job: string) => void
  /** A job that has just been published. Its spring opens once, and then the land stays turned to it. */
  wake: string | null
  /** How many applications have arrived, only for the jobs of whoever is looking. */
  arrived?: ReadonlyMap<string, number>
}

/** How far a finger may slip and still mean the spot where it came down, in pixels. */
const SLIP = 6

/**
 * The land seen from above, as a small world one can turn: every open job is a House at its spring,
 * and where many quests run it is green. It shows what is published, to everybody the same.
 */
export function Globe({ atlas, jobs, focus, onPick, wake, arrived }: GlobeProps): React.ReactElement {
  const t = useText()
  const lang = useLang()
  const calm = useCalm()
  const hint = useId()
  const picture = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<Stage | null>(null)
  const [pointed, setPointed] = useState<string | null>(null)
  const [reached, setReached] = useState<string | null>(null)
  const [held, setHeld] = useState<string | null>(null)
  /** The job whose name and places are written on the land. */
  const [told, setTold] = useState<string | null>(null)
  const [zoom, setZoom] = useState(1)

  /** Puts the names that are to be seen next to what they belong to. */
  const arrange = useCallback((): void => {
    const [layer, land] = [picture.current, stage.current]
    if (!layer || !land) return
    setZoom(land.zoom)
    const tags = [...layer.querySelectorAll<HTMLElement>('[data-order]')].sort((a, b) => Number(a.dataset.order) - Number(b.dataset.order))
    const wanted = tags.flatMap((tag) => {
      const thing = land.where(targetOf(tag.dataset.name ?? ''))
      return thing ? [{ id: tag.dataset.name ?? '', thing, w: tag.offsetWidth, h: tag.offsetHeight }] : []
    })
    const places = placeNames(wanted, land.sights(), layer.clientWidth, layer.clientHeight)
    for (const tag of tags) {
      const box = places.get(tag.dataset.name ?? '')
      // A name without a place keeps the focus if it has it, so it may not be hidden for good.
      tag.style.opacity = box ? '1' : '0'
      if (box) tag.style.transform = `translate(${Math.round(box.x)}px, ${Math.round(box.y)}px)`
    }
  }, [])

  useLayoutEffect(() => {
    const [frame, paper] = [picture.current, canvas.current]
    if (!frame || !paper) return
    const land = new Stage(paper, arrange)
    stage.current = land
    const watch = new ResizeObserver(() => {
      if (frame.clientWidth > 0) land.resize(frame.clientWidth, frame.clientHeight, Math.min(2, window.devicePixelRatio))
    })
    watch.observe(frame)
    // Two fingers on a touchpad arrive as a wheel with the control key. The plain wheel belongs to the page.
    let rest = 0
    const wheel = (e: WheelEvent): void => {
      if (!e.ctrlKey) return
      e.preventDefault()
      land.pinch(Math.exp(-e.deltaY * 0.008))
      window.clearTimeout(rest)
      rest = window.setTimeout(() => land.unpinch(), 180)
    }
    frame.addEventListener('wheel', wheel, { passive: false })
    return () => {
      watch.disconnect()
      window.clearTimeout(rest)
      frame.removeEventListener('wheel', wheel)
      land.end()
      stage.current = null
    }
  }, [arrange])

  useLayoutEffect(() => {
    if (stage.current) stage.current.calm = calm
  }, [calm])
  useLayoutEffect(() => stage.current?.show(atlas, jobs), [atlas, jobs])
  useLayoutEffect(() => {
    stage.current?.follow(focus)
    setTold(focus)
    setHeld(null)
  }, [focus])
  useLayoutEffect(() => {
    // Whoever has just published something wants to see it, even if nobody follows it.
    if (!wake || !stage.current?.open(wake)) return
    setTold(wake)
    setHeld(null)
  }, [wake, atlas])

  const shown = useMemo(() => {
    const names = new Map<string, Shown>()
    const quest = told ? atlas.quests.get(told) : undefined
    if (told && quest) {
      names.set(nameOf({ kind: 'job', id: told }), { how: 'full', order: 0 })
      for (const [i, id] of quest.spots.entries()) if (!names.has(nameOf({ kind: 'place', id }))) names.set(nameOf({ kind: 'place', id }), { how: 'short', order: i + 2, number: i + 1 })
    }
    for (const name of [held, reached, pointed]) if (name) names.set(name, { order: 1, ...names.get(name), how: 'full' })
    return names
  }, [atlas, told, held, reached, pointed])
  useLayoutEffect(arrange, [arrange, shown, lang, jobs])

  const tags = useMemo(() => {
    const placeName = (id: string): string => {
      const { station } = spot(id)
      return station && station !== 'baseline' ? t(PLACE_NAMES[station]) : ''
    }
    const jobTags = jobs.flatMap(({ house, job }): Tag[] => {
      const quest = atlas.quests.get(job.id)
      if (!quest) return []
      const come = arrived?.get(job.id)
      const address = t(T.houseAt, { house: house.name, place: house.place })
      const lines: Tag['lines'] = address.length > MOST.full ? [{ text: house.name }, { text: house.place, wide: true }] : [{ text: address }]
      const news = come === undefined ? [] : [{ text: t(T.arrived, { n: number(come, 0, lang) }) }]
      return [{ target: { kind: 'job', id: job.id }, title: said(job.title, lang), lines: [...lines, ...news], aside: t(T.way, { places: quest.spots.map(placeName).join(', ') }) }]
    })
    // The eight directions of the land are the eight kinds of skills.
    const direction = (i: number): string => t(T.direction, { domain: domain(DOMAIN_IDS[i] ?? DOMAIN_IDS[0]).name })
    const placeTags = SPOTS.filter((s) => s.kind === 'place').map(({ id, x, z }): Tag => {
      const n = atlas.spots.get(id)?.length ?? 0
      return { target: { kind: 'place', id }, title: placeName(id), lines: [{ text: n === 0 ? t(T.dry) : n === 1 ? t(T.oneJobHere) : t(T.jobsHere, { n: number(n, 0, lang) }) }, { text: direction(directionOf(x, z)) }] }
    })
    const landmarkTags = [
      { target: { kind: 'landmark', id: 'hub' }, title: t(HUB.name), lines: [{ text: t(HUB.says) }] } satisfies Tag,
      ...LANDMARKS.map(({ name, says }, i): Tag => ({ target: { kind: 'landmark', id: String(i) }, title: t(name), lines: [{ text: t(says) }, { text: direction(i) }] })),
    ]
    return { jobTags, placeTags, landmarkTags }
  }, [atlas, jobs, arrived, lang, t])

  const press = useCallback((target: Target): void => {
    if (target.kind === 'job') return onPick(target.id)
    setHeld(nameOf(target))
    stage.current?.turnTo(target)
  }, [onPick])
  const reach = useCallback((target: Target | null): void => {
    setReached(target && nameOf(target))
    if (target && !stage.current?.where(target)) stage.current?.turnTo(target)
  }, [])

  const fingers = useRef(new Map<number, { x: number; y: number }>())
  const slipped = useRef(false)
  const at = (e: React.PointerEvent): { x: number; y: number } => {
    const box = e.currentTarget.getBoundingClientRect()
    return { x: e.clientX - box.left, y: e.clientY - box.top }
  }
  const down = (e: React.PointerEvent): void => {
    if (e.button !== 0) return
    const { x, y } = at(e)
    e.currentTarget.setPointerCapture(e.pointerId)
    fingers.current.set(e.pointerId, { x, y })
    slipped.current = fingers.current.size > 1
    if (fingers.current.size === 1) stage.current?.grab(x, y, e.timeStamp)
    else stage.current?.drop(e.timeStamp)
  }
  const move = (e: React.PointerEvent): void => {
    const { x, y } = at(e)
    const [land, before] = [stage.current, fingers.current.get(e.pointerId)]
    if (!before) {
      const target = e.pointerType === 'mouse' ? land?.hit(x, y, 4) : null
      return setPointed(target ? nameOf(target) : null)
    }
    if (fingers.current.size > 1) {
      const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1] ?? before
      land?.pinch(Math.hypot(x - other.x, y - other.y) / Math.max(1, Math.hypot(before.x - other.x, before.y - other.y)))
      fingers.current.set(e.pointerId, { x, y })
      return
    }
    if (!slipped.current && Math.hypot(x - before.x, y - before.y) < SLIP) return
    if (!slipped.current) setPointed(null)
    slipped.current = true
    land?.drag(x, y, e.timeStamp)
  }
  const up = (e: React.PointerEvent): void => {
    if (!fingers.current.delete(e.pointerId)) return
    stage.current?.drop(e.timeStamp)
    if (fingers.current.size > 0) stage.current?.unpinch()
    if (slipped.current || e.type !== 'pointerup') return
    const { x, y } = at(e)
    const target = stage.current?.hit(x, y, e.pointerType === 'mouse' ? 4 : 22)
    if (target) press(target)
    else setHeld(null)
  }
  const keys = (e: React.KeyboardEvent): void => {
    const land = stage.current
    if (!land || e.altKey || e.ctrlKey || e.metaKey) return
    const does: Record<string, () => void> = {
      ArrowLeft: () => land.spin(-0.3, 0, e.repeat),
      ArrowRight: () => land.spin(0.3, 0, e.repeat),
      ArrowUp: () => land.spin(0, 0.16, e.repeat),
      ArrowDown: () => land.spin(0, -0.16, e.repeat),
      '+': () => land.closer(1),
      '=': () => land.closer(1),
      '-': () => land.closer(-1),
      Home: () => land.whole(),
      Escape: () => setHeld(null),
    }
    const act = does[e.key]
    if (!act) return
    e.preventDefault()
    act()
  }

  const list = { shown, onPress: press, onReach: reach }
  return (
    <div className="globe" role="group" aria-label={t(T.land)}>
      <div className="globe-picture" ref={picture}>
        <canvas ref={canvas} aria-hidden="true" />
        <div className="globe-ball" role="application" tabIndex={0} aria-label={t(T.land)} aria-describedby={hint} data-over={pointed ? 'thing' : undefined} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={() => setPointed(null)} onKeyDown={keys} />
        <p id={hint} className="visually-hidden">
          {t(T.keys)}
        </p>
        <div className="globe-names">
          <Names label={t(T.jobs, { n: number(tags.jobTags.length, 0, lang) })} tags={tags.jobTags} current={told && nameOf({ kind: 'job', id: told })} {...list} />
          <Names label={t(T.places)} tags={tags.placeTags} current={held} {...list} />
          <Names label={t(T.landmarks)} tags={tags.landmarkTags} current={held} {...list} />
        </div>
      </div>
      <div className="globe-tools" role="group" aria-label={t(T.tools)}>
        <Button label={T.left} onClick={() => stage.current?.spin(-0.5, 0)} />
        <Button label={T.right} onClick={() => stage.current?.spin(0.5, 0)} />
        <Button label={T.closer} disabled={zoom >= CLOSEST} onClick={() => stage.current?.closer(1)} />
        <Button label={T.further} disabled={zoom <= 1} onClick={() => stage.current?.closer(-1)} />
        <Button label={T.whole} onClick={() => stage.current?.whole()} />
      </div>
    </div>
  )
}
