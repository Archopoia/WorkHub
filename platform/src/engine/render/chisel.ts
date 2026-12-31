import { carve, type Carving, type Shape } from './carve'

/** The worker in which shapes are carved, so that no picture ever waits for one. */
self.onmessage = async ({ data: { id, shape } }: MessageEvent<{ id: number; shape: Shape }>) => {
  let carving: Carving | null = null
  try {
    carving = await carve(shape)
  } catch {
    // Without WebAssembly there are no simpler shapes; everything is drawn as it was built.
  }
  self.postMessage({ id, carving }, { transfer: carving ? [carving.whole, ...carving.seen, ...carving.shade].map((list) => list.buffer) : [] })
}
