import { declareObservables } from '@/science/calibration'
import type { Station } from '@/stations/contract'

const FOLDERS = import.meta.glob<Record<string, Station | undefined>>('../stations/*/index.ts')

/** One place by its id, on the list of finished places or not yet, so that it can be tried while it is being built. */
export async function placeById(id: string): Promise<Station> {
  const place = (await FOLDERS[`../stations/${id}/index.ts`]?.())?.[id]
  if (!place) throw new Error(`src/stations/${id}/index.ts exports no ${id}`)
  declareObservables(place.observables)
  return place
}
