import { useLayoutEffect, useRef, useState } from 'react'
import { createRng, hashString } from '@/core/rng'
import { DOMAINS, facet, type Domain, type FacetId } from '@/science/taxonomy'
import type { Shape } from '../landscape/ink'
import { Shapes } from '../landscape/Shapes'
import { useWords, type Words } from '../words'
import { knownAbout, type SkillSeen } from './known'
import { drawRivers, type Arm } from './rivers'
import './skilltree.css'

/** A skill and every place that has looked at it, with what was counted there. */
export interface SkillWithPlaces extends SkillSeen {
  seen: ReadonlyArray<{ place: Words; lines: readonly Words[] }>
}

/**
 * The skills of the person who plays, as eight rivers: a direction branches into its skills, a skill
 * into the places that have looked at it. Arms where somebody has been carry water, the others are
 * dry beds and say so in words. The rivers are decoration: the list says it all.
 */
export function SkillTree({ skills }: { skills: readonly SkillWithPlaces[] }): React.ReactElement {
  const known = new Map(skills.map((s) => [s.facet, s]))
  return (
    <ul className="k-tree">
      {DOMAINS.map((direction) => (
        <Direction key={direction.id} direction={direction} known={known} />
      ))}
    </ul>
  )
}

function Direction({ direction, known }: { direction: Domain; known: ReadonlyMap<FacetId, SkillWithPlaces> }): React.ReactElement {
  const words = useWords()
  const box = useRef<HTMLLIElement>(null)
  const [river, setRiver] = useState<Shape[]>([])
  // Everything the drawing depends on besides the size of the box.
  const wet = direction.facets.map((id) => known.get(id)?.seen.length ?? 0).join()

  useLayoutEffect(() => {
    const element = box.current
    if (!element) return
    const draw = (): void => setRiver(drawRivers([16, 17], armsIn(element), createRng(hashString(direction.id))))
    draw()
    const watch = new ResizeObserver(draw)
    watch.observe(element)
    return () => watch.disconnect()
  }, [direction, wet])

  return (
    <li ref={box}>
      <svg aria-hidden="true">
        <Shapes shapes={river} />
      </svg>
      <h3>{words(direction.name)}</h3>
      <p>{words(direction.subtitle)}</p>
      <ul>
        {direction.facets.map((id) => {
          const skill = known.get(id)
          const seen = skill?.seen ?? []
          return (
            <li key={id}>
              <strong data-wet={seen.length > 0}>{words(facet(id).name)}</strong>
              <span>{words(knownAbout(skill))}</span>
              {seen.length > 0 && (
                <ul>
                  {seen.map((visit, i) => (
                    <li key={i}>
                      <strong data-wet="true">{words(visit.place)}</strong>
                      {visit.lines.map((line, k) => (
                        <span key={k}>{words(line)}</span>
                      ))}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </li>
  )
}

/** Reads where the names have come to stand, skills first and their places behind them. */
function armsIn(box: HTMLElement): Arm[] {
  const { left, top } = box.getBoundingClientRect()
  const under = (list: Element | null): Arm[] =>
    [...(list?.children ?? [])].flatMap((item) => {
      const name = item.querySelector<HTMLElement>(':scope > strong')
      if (!name) return []
      const at = name.getBoundingClientRect()
      const line = parseFloat(getComputedStyle(name).lineHeight)
      return [{ x: at.left - left, y: at.top - top + line / 2, wet: name.dataset.wet === 'true', arms: under(item.querySelector(':scope > ul')) }]
    })
  return under(box.querySelector(':scope > ul'))
}
