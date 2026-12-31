import type { Nav } from '@/engine/input/Input'
import { pending } from './Clockwork'
import { setHud, type ActionView, type ConsoleView, type ControlView, type SpotView } from './hud'
import type { ConsoleEvent, ConsoleHandle, ConsoleOptions, Control } from './stage'

interface Session {
  options: ConsoleOptions
  values: Map<string, number>
  cursor: string | null
  queue: ConsoleEvent[]
  waiting: ((e: ConsoleEvent) => void) | null
  signal: AbortSignal | undefined
}

/** Hands on a machine: turns pointer, keys and gamepad into the same few events. */
export class ConsoleDesk {
  private session: Session | null = null
  /** Told about every touch of a handle, for sound and for the record. */
  onTouch: (id: string, value: number) => void = () => {}

  get open(): boolean {
    return this.session !== null
  }

  start(options: ConsoleOptions, signal: AbortSignal | undefined): ConsoleHandle {
    const session: Session = {
      options,
      values: new Map((options.controls ?? []).map((c) => [c.id, c.value])),
      cursor: options.controls?.[0]?.id ?? options.spots?.find((s) => s.state !== 'locked')?.id ?? null,
      queue: [],
      waiting: null,
      signal,
    }
    this.session = session
    this.show()
    const close = (): void => {
      if (this.session !== session) return
      this.session = null
      setHud({ console: null })
    }
    signal?.addEventListener('abort', close, { once: true })
    return {
      next: () => {
        const ready = session.queue.shift()
        if (ready) return Promise.resolve(ready)
        return pending<ConsoleEvent>(signal, (resolve) => {
          session.waiting = resolve
          return () => {
            session.waiting = null
          }
        })
      },
      update: (next) => {
        if (this.session !== session) return
        session.options = { ...session.options, ...next }
        for (const c of next.controls ?? []) session.values.set(c.id, c.value)
        const ids = this.cursorIds(session)
        if (session.cursor === null || !ids.includes(session.cursor)) session.cursor = ids[0] ?? null
        this.show()
      },
      close,
    }
  }

  nav(direction: Nav): void {
    const s = this.session
    if (!s) return
    const control = s.options.controls?.find((c) => c.id === s.cursor)
    if (control && (direction === 'left' || direction === 'right')) {
      this.set(control, this.value(control) + (direction === 'right' ? control.step : -control.step))
      return
    }
    const ids = this.cursorIds(s)
    if (ids.length === 0) return
    const at = Math.max(0, ids.indexOf(s.cursor ?? ''))
    const step = direction === 'down' || direction === 'right' ? 1 : -1
    s.cursor = ids[(at + step + ids.length) % ids.length] as string
    this.show()
  }

  /** The use key: points at the marked spot, or does the main thing. */
  use(): void {
    const s = this.session
    if (!s) return
    const spot = s.options.spots?.find((p) => p.id === s.cursor)
    if (spot && spot.state !== 'locked') {
      this.emit({ kind: 'spot', id: spot.id })
      return
    }
    const main = s.options.actions?.find((a) => a.primary && !a.disabled)
    if (main) this.emit({ kind: 'action', id: main.id })
  }

  key(key: 'mark' | 'back'): void {
    const action = this.session?.options.actions?.find((a) => a.key === key && !a.disabled)
    if (action) this.emit({ kind: 'action', id: action.id })
  }

  /** Automated players act through here. */
  emit(event: ConsoleEvent): void {
    const s = this.session
    if (!s) return
    if (event.kind === 'control') {
      const c = s.options.controls?.find((x) => x.id === event.id)
      if (!c) return
      s.cursor = c.id
      s.values.set(c.id, event.value)
      this.onTouch(c.id, event.value)
      this.show()
    } else {
      if (event.kind === 'spot') s.cursor = event.id
      this.onTouch(event.id, 1)
    }
    if (s.waiting) s.waiting(event)
    else s.queue.push(event)
  }

  private value(c: Control): number {
    return this.session?.values.get(c.id) ?? c.value
  }

  private set(c: Control, value: number): void {
    const steps = Math.round((Math.min(c.max, Math.max(c.min, value)) - c.min) / c.step)
    const v = Math.min(c.max, c.min + steps * c.step)
    if (v === this.value(c)) return
    this.emit({ kind: 'control', id: c.id, value: Math.round(v * 1e6) / 1e6 })
  }

  private cursorIds(s: Session): string[] {
    return [...(s.options.controls ?? []).map((c) => c.id), ...(s.options.spots ?? []).filter((p) => p.state !== 'locked').map((p) => p.id)]
  }

  private show(): void {
    const s = this.session
    if (!s) return
    const controls: ControlView[] = (s.options.controls ?? []).map((c) => ({
      id: c.id,
      at: c.at,
      label: c.label,
      emblem: c.emblem ?? null,
      value: this.value(c),
      min: c.min,
      max: c.max,
      step: c.step,
      ...(c.show ? { show: c.show } : {}),
      selected: s.cursor === c.id,
      change: (v) => this.set(c, v),
      select: () => {
        s.cursor = c.id
        this.show()
      },
    }))
    const spots: SpotView[] = (s.options.spots ?? []).map((p) => ({
      id: p.id,
      at: p.at,
      label: p.label,
      emblem: p.emblem ?? null,
      state: p.state ?? 'idle',
      badge: p.badge ?? null,
      selected: s.cursor === p.id,
      pick: () => this.emit({ kind: 'spot', id: p.id }),
    }))
    const actions: ActionView[] = (s.options.actions ?? []).map((a) => ({
      id: a.id,
      label: a.label,
      key: a.key ?? (a.primary ? 'use' : null),
      primary: a.primary ?? false,
      disabled: a.disabled ?? false,
      run: () => {
        if (!a.disabled) this.emit({ kind: 'action', id: a.id })
      },
    }))
    const view: ConsoleView = { hint: s.options.hint ?? null, cursor: s.cursor, controls, spots, actions }
    setHud({ console: view })
  }
}
