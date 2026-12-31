import { useId, useLayoutEffect, useRef, useState } from 'react'
import { domain, DOMAINS, facet as facetOf, FACETS, type Facet, type FacetId } from '@/science/taxonomy'
import { Table } from '../Table'
import { useWords } from '../words'
import { arc, NAMES, placeNames, point, radiusOf, RIM, ringPiece, sliceOf } from './geometry'
import { knownAbout, type SkillSeen } from './known'
import './compass.css'

/** Below this width the names of the skills leave the wheel, and those of the directions grow. */
const ROOMY = 860

/**
 * The skills of the person who plays, as a wheel with eight directions clockwise from north. A band
 * says how far a skill reaches, a dot on the rim says that a place has looked at it, and hatching
 * says that nobody has been there. Bands stand side by side and never join into a shape. The same
 * content stands below in words. For players only: a House is never shown a graph of a person.
 */
export function Compass({ skills }: { skills: readonly SkillSeen[] }): React.ReactElement {
  const words = useWords()
  const id = useId()
  const box = useRef<HTMLDivElement>(null)
  const [roomy, setRoomy] = useState(true)
  const [chosen, setChosen] = useState<FacetId | null>(null)
  const known = new Map(skills.map((s) => [s.facet, s]))

  useLayoutEffect(() => {
    const element = box.current
    if (!element) return
    const measure = (): void => setRoomy(element.clientWidth >= ROOMY)
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(element)
    return () => watch.disconnect()
  }, [])

  const move = (by: number): void => {
    const at = CLOCKWISE.findIndex((f) => f.id === (chosen ?? START))
    const next = CLOCKWISE[(at + by + CLOCKWISE.length) % CLOCKWISE.length]
    if (next) box.current?.querySelector<SVGGElement>(`[data-skill="${next.id}"]`)?.focus()
  }

  const half = roomy ? { x: 430, y: 292 } : { x: 230, y: 230 }
  const letters = roomy ? 15.5 : 19
  // Capitals are seven tenths as tall as the letters are large; this puts them in the middle of their band.
  const inset = (NAMES.to - NAMES.from - letters * 0.7) / 2
  const names = placeNames(CLOCKWISE.map(middleOf), NAMES.to + 14, 21)
  return (
    <div className="k-compass" ref={box}>
      <svg
        data-roomy={roomy}
        viewBox={`${-half.x} ${-half.y} ${half.x * 2} ${half.y * 2}`}
        role="group"
        aria-label={words({ en: 'Compass of skills. The arrow keys go round it.', fr: 'Boussole des compétences. Les flèches du clavier en font le tour.' })}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowDown') move(1)
          else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') move(-1)
          else return
          e.preventDefault()
        }}
      >
        <defs>
          <pattern id={`${id}-hatch`} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <path d="M0 0V7" className="k-compass-hatch" />
          </pattern>
          {DOMAINS.map((d) => {
            const low = d.angle > 90 && d.angle < 270
            return <path key={d.id} id={`${id}-${d.id}`} d={arc(d.angle - 22.5, d.angle + 22.5, low ? NAMES.to - inset : NAMES.from + inset, low)} />
          })}
        </defs>
        <circle r={NAMES.to} className="k-compass-paper" />
        {[-1, 0, 1].map((v) => (
          <circle key={v} r={radiusOf(v)} className="k-compass-ring" data-usual={v === 0} />
        ))}
        {CLOCKWISE.map((f, i) => (
          <Slice key={f.id} skill={f} seen={known.get(f.id)} hatch={`url(#${id}-hatch)`} name={roomy ? names[i] : undefined} start={f.id === (chosen ?? START)} chosen={f.id === chosen} onChoose={() => setChosen(f.id)} />
        ))}
        <circle r={RIM} className="k-compass-line" />
        <circle r={NAMES.from} className="k-compass-line" />
        <circle r={NAMES.to} className="k-compass-line" data-bold />
        {DOMAINS.map((d) => (
          <g key={d.id} aria-hidden="true">
            <path d={`M${point(d.angle - 22.5, 26).join(' ')}L${point(d.angle - 22.5, NAMES.to).join(' ')}`} className="k-compass-line" />
            <text className="k-compass-direction" fontSize={letters}>
              <textPath href={`#${id}-${d.id}`} startOffset="50%">
                {words(d.name)}
              </textPath>
            </text>
          </g>
        ))}
        <Rose />
      </svg>
      <div className="k-compass-words">
        <div aria-live="polite">{chosen ? <Chosen skill={facetOf(chosen)} seen={known.get(chosen)} /> : <p>{words({ en: 'Point at a skill, or tap it, to read about it.', fr: 'Montrez une compétence, ou touchez-la, pour en savoir plus.' })}</p>}</div>
        <ul>
          <li>
            <Sample className="k-compass-empty" fill={`url(#${id}-hatch)`} />
            {words({ en: 'Hatched: not visited yet. It says nothing about you.', fr: 'Hachuré : pas encore visité. Cela ne dit rien de vous.' })}
          </li>
          <li>
            <Sample className="k-compass-dot" />
            {words({ en: 'A dot on the rim: a place that has looked at this skill. Without a band it is too early to say more.', fr: 'Un point au bord : un lieu qui a observé cette compétence. Sans bande, il est trop tôt pour en dire plus.' })}
          </li>
          <li>
            <Sample className="k-compass-band" />
            {words({ en: 'A band: where the skill lies, as far as we can say. Nearer to the rim means that things came off more often. The thicker ring is what we expect of a newcomer.', fr: 'Une bande : là où se situe la compétence, pour autant qu’on puisse le dire. Plus près du bord, les choses ont réussi plus souvent. L’anneau plus épais est ce qu’on attend de quelqu’un qui découvre ces lieux.' })}
          </li>
          {skills.some((s) => s.state === 'point') && (
            <li>
              <Sample className="k-compass-mean" />
              {words({ en: 'A light line: the middle of the band, shown once enough places have looked.', fr: 'Une ligne claire : le milieu de la bande, montré quand assez de lieux ont observé.' })}
            </li>
          )}
        </ul>
      </div>
      <details>
        <summary>{words({ en: 'The same in words', fr: 'La même chose en mots' })}</summary>
        <Table
          caption={{ en: 'What is known about each skill', fr: 'Ce qu’on sait de chaque compétence' }}
          columns={[{ en: 'Skill', fr: 'Compétence' }, { en: 'Direction', fr: 'Direction' }, { en: 'Places', fr: 'Lieux' }, { en: 'What came of it', fr: 'Ce qu’il en est ressorti' }]}
          rows={CLOCKWISE.map((f) => ({ key: f.id, cells: [words(f.name), words(domain(f.domain).name), known.get(f.id)?.places ?? 0, words(knownAbout(known.get(f.id)))] }))}
        />
      </details>
    </div>
  )
}

const middleOf = (f: Facet): number => {
  const { from, to } = sliceOf(f)
  return (from + to) / 2
}
/** All skills in the order of the compass, from the first one after north-north-west. */
const CLOCKWISE = [...FACETS].sort((a, b) => ((middleOf(a) + 360) % 360) - ((middleOf(b) + 360) % 360))
const START: FacetId = CLOCKWISE[0]?.id ?? 'systems'

function Slice({ skill, seen, hatch, name, start, chosen, onChoose }: { skill: Facet; seen: SkillSeen | undefined; hatch: string; name: { x: number; y: number; side: 'left' | 'right' | 'middle' } | undefined; start: boolean; chosen: boolean; onChoose: () => void }): React.ReactElement {
  const words = useWords()
  const { from, to } = sliceOf(skill)
  const middle = (from + to) / 2
  const state = seen?.state ?? 'not-visited'
  const places = state === 'not-visited' ? 0 : (seen?.places ?? 0)
  const band = state === 'range' || state === 'point' ? seen?.band : null
  const [tickX, tickY] = point(middle, NAMES.to)
  // One dot for each place. Many of them move closer and shrink, so that all stay inside their slice.
  const step = Math.min(2.6, (to - from - 2.6) / Math.max(1, places))
  return (
    <g className="k-compass-skill" data-skill={skill.id} data-chosen={chosen} tabIndex={start ? 0 : -1} role="img" aria-label={`${words(skill.name)}. ${words(knownAbout(seen))}.`} onFocus={onChoose} onPointerEnter={onChoose} onClick={onChoose}>
      <path d={ringPiece(from, to, 26, NAMES.from)} className="k-compass-slice" />
      {state === 'not-visited' && <path d={ringPiece(from, to, 26, RIM)} fill={hatch} />}
      {band && <path d={ringPiece(from + 0.6, to - 0.6, radiusOf(band.low), radiusOf(band.high))} className="k-compass-band" />}
      {band && state === 'point' && <path d={arc(from + 0.6, to - 0.6, radiusOf(band.mean))} className="k-compass-mean" />}
      {Array.from({ length: places }, (_, i) => {
        const [x, y] = point(middle + (i - (places - 1) / 2) * step, RIM + 8)
        return <circle key={i} cx={x} cy={y} r={Math.min(3, step * 1.45)} className="k-compass-dot" />
      })}
      {name && (
        <>
          <path d={`M${tickX} ${tickY}L${name.side === 'middle' ? name.x : name.x - (name.side === 'right' ? 6 : -6)} ${name.y + (name.side === 'middle' ? 2 : 0)}`} className="k-compass-tick" />
          <text x={name.x} y={name.y + (name.side === 'middle' ? -5 : 5)} textAnchor={name.side === 'middle' ? 'middle' : name.side === 'right' ? 'start' : 'end'}>
            {words(skill.name)}
          </text>
        </>
      )}
    </g>
  )
}

function Chosen({ skill, seen }: { skill: Facet; seen: SkillSeen | undefined }): React.ReactElement {
  const words = useWords()
  const places = seen?.places ?? 0
  return (
    <>
      <h3>{words(skill.name)}</h3>
      <p>{words(skill.definition)}</p>
      <p>
        <strong>{words(knownAbout(seen))}.</strong> {places > 0 && words(places === 1 ? { en: 'One place has looked at it.', fr: 'Un lieu l’a observée.' } : { en: `${places} places have looked at it.`, fr: `${places} lieux l’ont observée.` })}
      </p>
    </>
  )
}

function Sample({ className, fill }: { className: string; fill?: string }): React.ReactElement {
  return (
    <svg viewBox="0 0 30 20" width="30" height="20" aria-hidden="true">
      {className === 'k-compass-dot' ? <circle cx={15} cy={10} r={3.5} className={className} /> : <rect x={1} y={2} width={28} height={16} className={className === 'k-compass-mean' ? 'k-compass-band' : className} fill={fill} />}
      {className === 'k-compass-mean' && <path d="M15 3V17" className={className} />}
    </svg>
  )
}

/** A small star in the middle, as on old maps. */
function Rose(): React.ReactElement {
  return (
    <g aria-hidden="true" className="k-compass-rose">
      <circle r={26} />
      {[0, 90, 180, 270].map((turn) => (
        <g key={turn} transform={`rotate(${turn})`}>
          <path d="M0 -23L5 -5L0 0Z" />
          <path d="M0 -23L-5 -5L0 0Z" data-dark />
        </g>
      ))}
    </g>
  )
}
