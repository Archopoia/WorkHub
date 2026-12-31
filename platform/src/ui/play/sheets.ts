import { lazy } from 'react'
import type { SheetKinds } from './PlayHud'

/** Pages that stations and the game can lay over the world, loaded when first shown. */
export const SHEETS: SheetKinds = {
  'cistern-notebook': lazy(() => import('@/stations/cistern/Notebook')),
}
