import type { PromptKind, ToastView } from '@/game/hud'

const PATHS: Record<PromptKind | ToastView['icon'] | 'eye' | 'arrow' | 'skiff' | 'jump' | 'map' | 'book' | 'gear' | 'lens' | 'road', string> = {
  hand: 'M8 12V6.5a1.5 1.5 0 0 1 3 0V11m0-5.5a1.5 1.5 0 0 1 3 0V11m0-4a1.5 1.5 0 0 1 3 0v6.5c0 4-2.4 6.5-6 6.5-3 0-4.4-1.6-5.8-4.2L4 13.2c-.6-1.3.9-2.4 2-1.5l2 1.8',
  talk: 'M4 5h16v11H11l-4 4v-4H4z',
  take: 'M12 4v11m0 0-4-4m4 4 4-4M5 20h14',
  put: 'M12 15V4m0 0L8 8m4-4 4 4M5 20h14',
  look: 'M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zm5-1.5L21 21',
  go: 'M5 12h13m0 0-5-5m5 5-5 5',
  mark: 'M6 21V4m0 0h11l-2.5 4L17 12H6',
  sit: 'M7 4v9h9v7M7 13v7',
  pigment: 'M12 3c3.5 4.6 5.5 7.6 5.5 10.6A5.5 5.5 0 0 1 12 19a5.5 5.5 0 0 1-5.5-5.4C6.500 10.600 8.500 7.600 12 3z',
  note: 'M6 3h9l4 4v14H6zM9 11h7M9 15h7',
  life: 'M12 21c0-7 1-11 8-13-1 7-4 9-8 10M12 21c0-5-1.500-8-7-9.500.5 5 3 7 7 7.500',
  seal: 'M12 3l2.200 2.300 3.100-.6.6 3.100L20.200 10 19 12l1.200 2-2.300 2.200-.6 3.100-3.100-.6L12 21l-2.200-2.300-3.100.6-.6-3.100L3.800 14 5 12l-1.200-2 2.300-2.200.6-3.100 3.100.6z',
  warning: 'M12 4 21 20H3zM12 10v5m0 2.200v.3',
  eye: 'M2.500 12S6 6 12 6s9.500 6 9.500 6S18 18 12 18s-9.500-6-9.500-6zM12 14.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z',
  arrow: 'M5 12h13m0 0-5-5m5 5-5 5',
  skiff: 'M3 16h15l3-3.500M10 13V3c4 1.500 6 5 6 10zM5 20h10',
  jump: 'M12 20V6m0 0-5 5m5-5 5 5',
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  book: 'M4 5c3-1.500 6-1 8 1 2-2 5-2.500 8-1v14c-3-1.500-6-1-8 1-2-2-5-2.500-8-1zM12 6v14',
  gear: 'M12 15.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM12 2.500v3m0 13v3M2.500 12h3m13 0h3M5.300 5.300l2.100 2.100m9.200 9.200 2.100 2.100M5.300 18.700l2.100-2.100m9.200-9.200 2.100-2.100',
  lens: 'M10.500 17a6.500 6.500 0 1 0 0-13 6.500 6.500 0 0 0 0 13zm5-1.500L21 21M8 10.500a2.500 2.500 0 0 1 2.500-2.500',
  road: 'M9 21 11 3m4 18L13 3M12 7v2m0 4v2.500m0 3.500v2',
}

export type IconName = keyof typeof PATHS

export function Icon({ name, size = 20, color = 'currentColor', width = 2 }: { name: IconName; size?: number; color?: string; width?: number }): React.ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}
