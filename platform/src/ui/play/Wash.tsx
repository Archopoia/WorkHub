/** The two brushes behind everything that is written over the world: a wide, pale one with a ragged edge, and a denser one under the letters. */
export function Wash(): React.ReactElement {
  return (
    <svg width="0" height="0" aria-hidden="true">
      <filter id="wash-wide" x="-20%" y="-60%" width="140%" height="220%">
        <feTurbulence type="fractalNoise" baseFrequency="0.018 0.03" numOctaves="3" seed="7" />
        <feDisplacementMap in="SourceGraphic" scale="34" xChannelSelector="R" yChannelSelector="G" />
        <feGaussianBlur stdDeviation="9" />
      </filter>
      <filter id="wash-near" x="-20%" y="-60%" width="140%" height="220%">
        <feTurbulence type="fractalNoise" baseFrequency="0.03 0.05" numOctaves="2" seed="3" />
        <feDisplacementMap in="SourceGraphic" scale="16" xChannelSelector="R" yChannelSelector="G" />
        <feGaussianBlur stdDeviation="6" />
      </filter>
      <filter id="wash-land" x="-15%" y="-15%" width="130%" height="130%">
        <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="11" />
        <feDisplacementMap in="SourceGraphic" scale="60" xChannelSelector="R" yChannelSelector="G" />
        <feGaussianBlur stdDeviation="16" />
      </filter>
    </svg>
  )
}
