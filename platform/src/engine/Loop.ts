/**
 * The heartbeat. The world advances in fixed steps of 1/60 s whatever the screen does,
 * so what a player can do never depends on the machine; drawing interpolates in between.
 */
export const STEP = 1 / 60

export type Tick = (dt: number) => void
export type Frame = (dt: number, alpha: number) => void

/** Longest real time turned into play per drawn frame; beyond it the world slows down instead of skipping. */
const MAX_FRAME = 0.1
/** Scenes are written with `await`. Their next line has to come in the same tick on every machine, so promises settle after each tick, not after each picture. */
const HOPS = 12

export class Loop {
  /** Seconds of world time since the start. */
  time = 0
  /** Real seconds between the last two beats of the screen. */
  gap = 0
  /** World time lost because the machine could not keep up, seconds. */
  slippage = 0
  private readonly ticks: Tick[] = []
  private readonly frames: Frame[] = []
  private accumulator = 0
  private last = 0
  private handle = 0
  private running = false

  onTick(fn: Tick): () => void {
    this.ticks.push(fn)
    return () => remove(this.ticks, fn)
  }

  onFrame(fn: Frame): () => void {
    this.frames.push(fn)
    return () => remove(this.frames, fn)
  }

  start(): void {
    if (this.running) return
    this.running = true
    this.last = performance.now()
    const run = (now: number): void => {
      if (!this.running) return
      this.handle = requestAnimationFrame(run)
      this.gap = Math.max(0, (now - this.last) / 1000)
      this.last = now
      // Right after the start the screen can still show a time from before it, and some browsers round it: then there is nothing new to draw.
      if (this.gap === 0) return
      // A tab that slept is not a slow machine.
      if (this.gap < 1) this.slippage += Math.max(0, this.gap - MAX_FRAME)
      void this.advance(Math.min(this.gap, MAX_FRAME))
    }
    this.handle = requestAnimationFrame(run)
  }

  stop(): void {
    this.running = false
    cancelAnimationFrame(this.handle)
  }

  get isRunning(): boolean {
    return this.running
  }

  /** Runs `seconds` of world time and draws once. Tests and tools drive the world through this. */
  async advance(seconds: number): Promise<void> {
    this.accumulator += seconds
    while (this.accumulator >= STEP - 1e-9) {
      this.accumulator -= STEP
      await this.step()
    }
    const alpha = Math.min(1, Math.max(0, this.accumulator / STEP))
    for (const f of this.frames.slice()) f(seconds, alpha)
  }

  /** World time without drawing. */
  async skip(seconds: number): Promise<void> {
    const n = Math.round(seconds / STEP)
    for (let i = 0; i < n; i++) await this.step()
  }

  private async step(): Promise<void> {
    this.time += STEP
    for (const t of this.ticks.slice()) t(STEP)
    for (let i = 0; i < HOPS; i++) await null
  }
}

function remove<T>(list: T[], item: T): void {
  const i = list.indexOf(item)
  if (i >= 0) list.splice(i, 1)
}
