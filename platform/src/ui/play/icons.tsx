const PATHS = {
  use: 'M8 12V6.5a1.5 1.5 0 0 1 3 0V11m0-5.5a1.5 1.5 0 0 1 3 0V11m0-4a1.5 1.5 0 0 1 3 0v6.5c0 4-2.4 6.500-6 6.500-3 0-4.400-1.600-5.800-4.200L4 13.200c-.6-1.300.9-2.400 2-1.500l2 1.800',
  call: 'M4 14c0-4 3.500-6.500 7.500-6.500 3 0 5 1 6.500 2.500l2.500.5-1.200 3.200c-.8 2-2 2.800-3.300 3.100V20m-8.500-3V20M4 14c.3 1.700 1.500 3 3.500 3h8M17.500 10l-.7-2.800',
  whistle: 'M3 15c0-2.700 2-4.700 4.500-4.700 1.900 0 3.200.8 4.200 1.900l1.700.4-.8 2.100c-.5 1.300-1.300 1.800-2.100 2v2.800M4.800 17v2.500M3 15c.2 1.200 1 2 2.300 2h5.100M15.500 8.500a5 5 0 0 1 0 6M18.200 6.300a8.600 8.600 0 0 1 0 10.400',
  skiff: 'M3 16h15l3-3.500M10 13V3c4 1.500 6 5 6 10zM5 20h10',
  jump: 'M12 20V6m0 0-5 5m5-5 5 5',
  lens: 'M3.500 14.500 13 9.200l2.200 4-9.700 5zM13 9.200l5.500-3.400 2.500 4.600-5.800 2.800M9 17l-1 4m3-5 2 5',
  map: 'M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2ZM9 4v14M15 6v14',
  pause: 'M8.500 5v14M15.500 5v14',
} satisfies Record<string, string>

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 20 }: { name: IconName; size?: number }): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}
