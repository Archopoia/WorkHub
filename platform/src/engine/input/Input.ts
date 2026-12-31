/**
 * One set of verbs for keyboard, gamepad and touch.
 * Physical key codes are used, so WASD is ZQSD on a French keyboard without any setting.
 */

export type Verb = 'use' | 'jump' | 'run' | 'skiff' | 'lens' | 'mark' | 'follow' | 'map' | 'journal' | 'back'

const KEYBOARD: Record<string, Verb> = {
  KeyE: 'use',
  Enter: 'use',
  Space: 'jump',
  ShiftLeft: 'run',
  ShiftRight: 'run',
  KeyF: 'skiff',
  KeyC: 'lens',
  KeyG: 'mark',
  KeyR: 'follow',
  KeyM: 'map',
  Tab: 'journal',
  KeyJ: 'journal',
  Escape: 'back',
}

const PAD: Array<[number, Verb]> = [
  [0, 'use'],
  [1, 'back'],
  [2, 'jump'],
  [3, 'skiff'],
  [4, 'lens'],
  [5, 'run'],
  [6, 'mark'],
  [7, 'run'],
  [8, 'map'],
  [9, 'journal'],
  [11, 'follow'],
]

export type InputDevice = 'keyboard' | 'gamepad' | 'touch'

export interface InputFrame {
  /** Strafe right positive, forward positive; length at most 1. */
  moveX: number
  moveY: number
  /** Camera deltas in radians for this frame. */
  lookX: number
  lookY: number
  zoom: number
}

type Listener = (verb: Verb) => void

/** Discrete directions for consoles, choices and menus. */
export type Nav = 'left' | 'right' | 'up' | 'down'

const NAV: Record<string, Nav> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'up',
  KeyS: 'down',
}

const PAD_NAV: Array<[number, Nav]> = [
  [14, 'left'],
  [15, 'right'],
  [12, 'up'],
  [13, 'down'],
]

export class Input {
  device: InputDevice = 'keyboard'
  /** When false the world ignores movement (menus, dialogue). */
  enabled = true
  sensitivity = 1
  invertY = false

  private readonly held = new Set<string>()
  private readonly pressed = new Set<Verb>()
  private readonly virtual = new Set<Verb>()
  private readonly padHeld = new Set<Verb>()
  private readonly listeners = new Set<Listener>()
  private readonly navListeners = new Set<(nav: Nav) => void>()
  private readonly clickListeners = new Set<(x: number, y: number) => void>()
  private navHeld: Nav | null = null
  private navWait = 0
  private downAt: { x: number; y: number; time: number } | null = null
  private readonly disposers: Array<() => void> = []
  private lookX = 0
  private lookY = 0
  private zoom = 0
  private dragging: number | null = null
  private lastX = 0
  private lastY = 0
  private stick: { id: number; x0: number; y0: number; x: number; y: number } | null = null
  private touchMove = { x: 0, y: 0 }

  constructor(private readonly surface: HTMLElement) {
    this.on(window, 'keydown', (e) => this.onKey(e as KeyboardEvent, true))
    this.on(window, 'keyup', (e) => this.onKey(e as KeyboardEvent, false))
    this.on(window, 'blur', () => {
      this.held.clear()
      this.dragging = null
      this.stick = null
      this.touchMove = { x: 0, y: 0 }
    })
    this.on(surface, 'pointerdown', (e) => this.onPointerDown(e as PointerEvent))
    this.on(window, 'pointermove', (e) => this.onPointerMove(e as PointerEvent))
    this.on(window, 'pointerup', (e) => this.onPointerUp(e as PointerEvent))
    this.on(window, 'pointercancel', (e) => this.onPointerUp(e as PointerEvent))
    this.on(surface, 'wheel', (e) => {
      const w = e as WheelEvent
      w.preventDefault()
      this.zoom += Math.sign(w.deltaY) * Math.min(1, Math.abs(w.deltaY) / 80)
    }, { passive: false })
    this.on(surface, 'contextmenu', (e) => e.preventDefault())
  }

  /** Called once for every fresh press of a verb, whatever the device. */
  onVerb(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** Steps left, right, up or down; repeats while held. */
  onNav(listener: (nav: Nav) => void): () => void {
    this.navListeners.add(listener)
    return () => this.navListeners.delete(listener)
  }

  /** A click or tap on the world that was not a drag, in client pixels. */
  onClick(listener: (x: number, y: number) => void): () => void {
    this.clickListeners.add(listener)
    return () => this.clickListeners.delete(listener)
  }

  isHeld(verb: Verb): boolean {
    if (this.virtual.has(verb) || this.padHeld.has(verb)) return true
    for (const code of this.held) if (KEYBOARD[code] === verb) return true
    return false
  }

  /** True once per press; consumed by reading. */
  take(verb: Verb): boolean {
    return this.pressed.delete(verb)
  }

  /** On-screen buttons and automated players press verbs through here. */
  press(verb: Verb, down = true): void {
    if (down) {
      this.virtual.add(verb)
      this.fire(verb)
    } else {
      this.virtual.delete(verb)
    }
  }

  setTouchMove(x: number, y: number): void {
    this.touchMove = { x, y }
    if (x !== 0 || y !== 0) this.device = 'touch'
  }

  addLook(dx: number, dy: number): void {
    this.lookX += dx
    this.lookY += dy
  }

  /** Reads and resets per-frame accumulators. */
  poll(dt: number): InputFrame {
    let x = 0
    let y = 0
    const key = (code: string): boolean => this.held.has(code)
    if (key('KeyW') || key('ArrowUp')) y += 1
    if (key('KeyS') || key('ArrowDown')) y -= 1
    if (key('KeyD') || key('ArrowRight')) x += 1
    if (key('KeyA') || key('ArrowLeft')) x -= 1
    x += this.touchMove.x
    y += this.touchMove.y
    const pad = this.pollPad(dt)
    x += pad.x
    y += pad.y
    const l = Math.hypot(x, y)
    if (l > 1) {
      x /= l
      y /= l
    }
    const frame: InputFrame = {
      moveX: this.enabled ? x : 0,
      moveY: this.enabled ? y : 0,
      lookX: this.lookX * this.sensitivity,
      lookY: this.lookY * this.sensitivity * (this.invertY ? -1 : 1),
      zoom: this.zoom,
    }
    this.lookX = 0
    this.lookY = 0
    this.zoom = 0
    return frame
  }

  /** Forget presses nobody consumed, so they do not fire later. */
  endFrame(): void {
    this.pressed.clear()
  }

  dispose(): void {
    for (const d of this.disposers) d()
    this.listeners.clear()
    this.navListeners.clear()
    this.clickListeners.clear()
  }

  private fire(verb: Verb): void {
    this.pressed.add(verb)
    for (const l of this.listeners) l(verb)
  }

  private on(target: EventTarget, type: string, handler: (e: Event) => void, options?: AddEventListenerOptions): void {
    target.addEventListener(type, handler, options)
    this.disposers.push(() => target.removeEventListener(type, handler, options))
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    const target = e.target as HTMLElement | null
    if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return
    const verb = KEYBOARD[e.code]
    if (!down) {
      this.held.delete(e.code)
      return
    }
    // Leave activation keys to a focused button so menus stay usable from the keyboard.
    if (target && target.tagName === 'BUTTON' && (e.code === 'Enter' || e.code === 'Space')) return
    if (verb === 'jump' || verb === 'journal' || e.code.startsWith('Arrow')) e.preventDefault()
    this.device = 'keyboard'
    const nav = NAV[e.code]
    if (nav) for (const l of this.navListeners) l(nav)
    if (!this.held.has(e.code)) {
      this.held.add(e.code)
      if (verb) this.fire(verb)
    }
  }

  private onPointerDown(e: PointerEvent): void {
    if (e.pointerType === 'touch') {
      this.device = 'touch'
      const rect = this.surface.getBoundingClientRect()
      if (e.clientX - rect.left < rect.width * 0.42 && !this.stick) {
        this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY }
        return
      }
    }
    this.dragging = e.pointerId
    this.lastX = e.clientX
    this.lastY = e.clientY
    this.downAt = { x: e.clientX, y: e.clientY, time: e.timeStamp }
  }

  private onPointerMove(e: PointerEvent): void {
    if (this.stick && e.pointerId === this.stick.id) {
      const dx = e.clientX - this.stick.x0
      const dy = e.clientY - this.stick.y0
      const l = Math.hypot(dx, dy)
      const reach = 64
      const m = Math.min(1, Math.max(0, (l - 8) / (reach - 8)))
      this.touchMove = l > 0 ? { x: (dx / l) * m, y: (-dy / l) * m } : { x: 0, y: 0 }
      return
    }
    if (this.dragging !== e.pointerId) return
    const gain = e.pointerType === 'touch' ? 0.0062 : 0.0042
    this.lookX += (e.clientX - this.lastX) * gain
    this.lookY += (e.clientY - this.lastY) * gain
    this.lastX = e.clientX
    this.lastY = e.clientY
  }

  private onPointerUp(e: PointerEvent): void {
    if (this.stick && e.pointerId === this.stick.id) {
      this.stick = null
      this.touchMove = { x: 0, y: 0 }
    }
    if (this.dragging !== e.pointerId) return
    this.dragging = null
    const d = this.downAt
    this.downAt = null
    if (d && e.type === 'pointerup' && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7 && e.timeStamp - d.time < 450) {
      for (const l of this.clickListeners) l(e.clientX, e.clientY)
    }
  }

  private pollPad(dt: number): { x: number; y: number } {
    const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : []
    const pad = Array.from(pads).find((p): p is Gamepad => p !== null && p.connected)
    if (!pad) return { x: 0, y: 0 }
    const axis = (i: number): number => {
      const v = pad.axes[i] ?? 0
      const a = Math.abs(v)
      return a < 0.16 ? 0 : Math.sign(v) * ((a - 0.16) / 0.84)
    }
    for (const [button, verb] of PAD) {
      const down = pad.buttons[button]?.pressed ?? false
      if (down && !this.padHeld.has(verb)) {
        this.padHeld.add(verb)
        this.device = 'gamepad'
        this.fire(verb)
      } else if (!down && this.padHeld.has(verb) && !PAD.some(([b, v]) => v === verb && pad.buttons[b]?.pressed)) {
        this.padHeld.delete(verb)
      }
    }
    const x = axis(0)
    const y = -axis(1)
    let nav: Nav | null = null
    for (const [button, direction] of PAD_NAV) if (pad.buttons[button]?.pressed) nav = direction
    if (!nav && Math.max(Math.abs(x), Math.abs(y)) > 0.6) nav = Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'up' : 'down'
    this.navWait -= dt
    if (nav !== this.navHeld) this.navWait = 0
    if (nav && this.navWait <= 0) {
      this.navWait = nav === this.navHeld ? 0.16 : 0.38
      for (const l of this.navListeners) l(nav)
    }
    this.navHeld = nav
    this.lookX += axis(2) * dt * 2.7
    this.lookY += axis(3) * dt * 1.9
    if (x !== 0 || y !== 0) this.device = 'gamepad'
    return { x, y }
  }
}
