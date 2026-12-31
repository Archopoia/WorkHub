import type { Take } from './dsp'
import { bake, nameOf, type Order } from './recipes'

interface Job {
  readonly order: Order
  readonly name: string
  /** Smaller goes first. */
  due: number
  readonly done: Array<() => void>
}

/** Sounds that can be baked again are let go once the shelf holds this many samples. */
const SHELF = 20_000_000
/** Orders handed to the worker at once: one in the oven, one at the door. */
const OVEN = 2

/**
 * Bakes sounds in the background and keeps them. The most urgent order always goes first.
 * Needs no audio hardware, so it can start while the title is still on screen.
 */
export class Foundry {
  private readonly shelf = new Map<string, Take | AudioBuffer>()
  private readonly kept = new Set<string>()
  private readonly jobs = new Map<string, Job>()
  private readonly waiting: Job[] = []
  private readonly baking: Job[] = []
  private readonly idlers: Array<() => void> = []
  private worker: Worker | null = null
  private samples = 0
  private closed = false

  constructor() {
    if (typeof Worker === 'undefined') return
    try {
      this.worker = new Worker(new URL('./kiln.ts', import.meta.url), { type: 'module' })
      this.worker.onmessage = (event: MessageEvent<Take>) => this.deliver(event.data)
      this.worker.onerror = () => this.goManual()
    } catch {
      this.worker = null
    }
  }

  /** The finished sound, or null while it is not there. */
  ready(o: Order, context: BaseAudioContext): AudioBuffer | null {
    const name = nameOf(o)
    const found = this.shelf.get(name)
    if (!found) return null
    const buffer = found instanceof AudioBuffer ? found : pour(found, context)
    // Moving it to the end marks it as recently used.
    this.shelf.delete(name)
    this.shelf.set(name, buffer)
    return buffer
  }

  /** Orders a sound. `keep` holds it for good; `then` runs when it is ready. */
  want(o: Order, due: number, { keep = false, then }: { keep?: boolean; then?: () => void } = {}): void {
    if (this.closed) return
    const name = nameOf(o)
    if (keep) this.kept.add(name)
    if (this.shelf.has(name)) {
      then?.()
      return
    }
    let job = this.jobs.get(name)
    if (!job) {
      job = { order: o, name, due, done: [] }
      this.jobs.set(name, job)
      this.waiting.push(job)
    }
    job.due = Math.min(job.due, due)
    if (then) job.done.push(then)
    this.stoke()
  }

  /** Resolves when nothing is waiting any more. */
  idle(): Promise<void> {
    if (this.jobs.size === 0) return Promise.resolve()
    return new Promise((resolve) => this.idlers.push(resolve))
  }

  close(): void {
    this.closed = true
    this.worker?.terminate()
    this.worker = null
    this.jobs.clear()
    this.shelf.clear()
    this.waiting.length = 0
    this.release()
  }

  private stoke(): void {
    while (this.waiting.length > 0 && this.baking.length < (this.worker ? OVEN : 1)) {
      let first = 0
      for (let i = 1; i < this.waiting.length; i++) if ((this.waiting[i] as Job).due < (this.waiting[first] as Job).due) first = i
      const [job] = this.waiting.splice(first, 1)
      if (!job) return
      this.baking.push(job)
      if (this.worker) this.worker.postMessage(job.order)
      else setTimeout(() => this.closed || this.deliver(bake(job.order)), 0)
    }
  }

  /** Answers come back in the order in which they were asked for. */
  private deliver(take: Take): void {
    const job = this.baking.shift()
    if (!job || this.closed) return
    this.jobs.delete(job.name)
    this.shelf.set(job.name, take)
    this.samples += sizeOf(take)
    this.tidy(job.name)
    for (const then of job.done) then()
    this.stoke()
    if (this.jobs.size === 0) this.release()
  }

  /** No worker after all (blocked, or too old a browser): bake here, one sound at a time. */
  private goManual(): void {
    this.worker?.terminate()
    this.worker = null
    this.waiting.push(...this.baking.splice(0))
    this.stoke()
  }

  private tidy(newest: string): void {
    for (const [name, sound] of this.shelf) {
      if (this.samples <= SHELF) return
      if (name === newest || this.kept.has(name)) continue
      this.shelf.delete(name)
      this.samples -= sizeOf(sound)
    }
  }

  private release(): void {
    for (const resolve of this.idlers.splice(0)) resolve()
  }
}

function sizeOf(sound: Take | AudioBuffer): number {
  return 'channels' in sound ? sound.channels.length * (sound.channels[0]?.length ?? 0) : sound.length * sound.numberOfChannels
}

function pour(take: Take, context: BaseAudioContext): AudioBuffer {
  const buffer = context.createBuffer(take.channels.length, take.channels[0]?.length ?? 1, take.rate)
  take.channels.forEach((samples, i) => buffer.getChannelData(i).set(samples))
  return buffer
}
