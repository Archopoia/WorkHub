/** One thing that happened, with the world time at which it did. */
export interface LogEvent {
  t: number
  kind: string
  data?: unknown
}

/**
 * The complete record of a session: what was done, where the player was, how the machine
 * coped. Everything a later analysis might want, nothing that identifies a person.
 */
export class Recorder {
  readonly events: LogEvent[] = []
  /** Flat samples: t (ds), x (dm), z (dm), heading (centirad), mode. Twice a second. */
  readonly trace: number[] = []
  private nextSample = 0
  /** Current world time, set by the runtime every step. */
  time = 0

  event(kind: string, data?: unknown): void {
    this.events.push(data === undefined ? { t: round(this.time), kind } : { t: round(this.time), kind, data })
  }

  sample(x: number, z: number, heading: number, mode: number): void {
    if (this.time < this.nextSample) return
    this.nextSample = this.time + 0.5
    this.trace.push(Math.round(this.time * 10), Math.round(x * 10), Math.round(z * 10), Math.round(heading * 100), mode)
  }

  /** Hands over what was recorded and starts afresh. */
  take(): { events: LogEvent[]; trace: number[] } {
    return { events: this.events.splice(0), trace: this.trace.splice(0) }
  }
}

function round(t: number): number {
  return Math.round(t * 1000) / 1000
}
