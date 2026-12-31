import { bake, type Order } from './recipes'

/** The worker in which sounds are baked, so that no picture ever waits for one. */
self.onmessage = (event: MessageEvent<Order>) => {
  const take = bake(event.data)
  self.postMessage(take, { transfer: take.channels.map((c) => c.buffer) })
}
