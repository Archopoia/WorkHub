import { FINE, type Shape } from './ink'

/** Puts drawn shapes into an SVG. They are counted in tenths, so they are shown at a tenth of their size. */
export function Shapes({ shapes }: { shapes: readonly Shape[] }): React.ReactElement {
  return (
    <g transform={`scale(${1 / FINE})`} strokeLinecap="round" strokeLinejoin="round">
      {shapes.map((shape, i) => (
        <path key={i} d={shape.d} fill={shape.fill ?? 'none'} fillRule={shape.rule} stroke={shape.line} strokeWidth={shape.width === undefined ? undefined : shape.width * FINE} />
      ))}
    </g>
  )
}
