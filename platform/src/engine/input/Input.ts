import { askKeyNames, learnKeyName } from './keys'

/**
 * One set of verbs for keyboard, mouse, gamepad and touch.
 * Physical key codes are used, so WASD is ZQSD on a French keyboard without any setting.
 */

/**
 * use: hands (kept down for as long as they hold on); call: the herd (a tap leaves one animal
 * where one stands, holding whistles for all); whistle: all of them with one short press, for
 * people who cannot keep a key down; follow: walks along the road by itself.
 */
export type Verb = 'use' | 'call' | 'whistle' | 'jump' | 'run' | 'skiff' | 'lens' | 'follow' | 'back'

const KEYBOARD: Readonly<Record<string, Verb>> = {
  KeyE: 'use',
  Enter: 'use',
  Space: 'jump',
  ShiftLeft: 'run',
  ShiftRight: 'run',
  KeyF: 'skiff',
  KeyC: 'lens',
  KeyQ: 'call',
  KeyX: 'whistle',
  KeyR: 'follow',
  Escape: 'back',
}

type Way = readonly [right: number, forward: number]

/** Keys that move the feet. */
const STEPS: Readonly<Record<string, Way>> = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
}
/** Keys that move the eyes, for people without a mouse. */
const GAZES: Readonly<Record<string, Way>> = { KeyI: [0, 1], KeyK: [0, -1], KeyJ: [-1, 0], KeyL: [1, 0] }

const PAD: ReadonlyArray<readonly [button: number, verb: Verb]> = [
  [0, 'jump'],
  [1, 'call'],
  [2, 'use'],
  [3, 'skiff'],
  [4, 'lens'],
  [5, 'run'],
  [6, 'lens'],
  [7, 'use'],
  [8, 'follow'],
  [9, 'back'],
  [10, 'run'],
  [11, 'whistle'],
]
const PAD_STEPS: ReadonlyArray<readonly [button: number, way: Way]> = [
  [12, [0, 1]],
  [13, [0, -1]],
  [14, [-1, 0]],
  [15, [1, 0]],
]

/** Buttons of a mouse beside the left one, by their bit in `buttons`. The last two would leave the page otherwise. */
const MOUSE: ReadonlyArray<readonly [bit: number, verb: Verb]> = [
  [2, 'use'],
  [4, 'call'],
  [8, 'jump'],
  [16, 'skiff'],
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

/** A finger or a mouse button that is down on the world: a tap, until it moves or lasts. */
interface Drag {
  id: number
  mouse: boolean
  x: number
  y: number
  still: boolean
  /** Seconds it has been down. */
  time: number
}

/** Share of the screen, from the left, on which a thumb steers. */
const STICK_SIDE = 0.42
/** Pixels: no movement up to here, full pace from here, running from here on. */
const STICK = { dead: 8, full: 64, run: 80, trail: 104 }
const PULL = { dead: 18, full: 64 }
/** Pixels a tap may wander. */
const SLOP = { mouse: 5, touch: 12 }
/** A press that lasts longer than this is no tap. With a mouse it raises the spyglass, seconds. */
const LONG = 0.5
/** Radians per pixel. */
const DRAG = { mouse: 0.0042, touch: 0.0062 }
/** Radians per second at full tilt, and seconds until keys turn the eyes at full speed. */
const TURN = { x: 2.7, y: 1.9, ease: 0.35 }
const DEAD = 0.16
/** Seconds for which a whistle keeps the key of the herd down by itself. */
const WHISTLE = 0.6
/** Longest glide, seconds. */
const GLIDE = 12
const STILL: InputFrame = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, zoom: 0 }

function onlyTouch(): boolean {
  return globalThis.matchMedia?.('(hover: none) and (pointer: coarse)').matches ?? false
}

function isField(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
}

export class Input {
  /** What was touched last. A mouse belongs to the keyboard. */
  device: InputDevice = onlyTouch() ? 'touch' : 'keyboard'
  sensitivity = 1
  invertY = false
  /** One press instead of holding: running and the spyglass stay until the next press, and a jump glides by itself. */
  latch = false

  private open = true
  private typed = false
  private readonly held = new Set<string>()
  private readonly virtual = new Set<Verb>()
  private readonly mouseHeld = new Set<Verb>()
  private readonly padDown = new Set<number>()
  private readonly padHeld = new Set<Verb>()
  /** What goes on by itself after one press, with the seconds that are left. */
  private readonly kept = new Map<Verb, number>()
  private readonly listeners = new Set<Listener>()
  private readonly clickListeners = new Set<(x: number, y: number) => void>()
  private readonly disposers: Array<() => void> = []
  private lookX = 0
  private lookY = 0
  private zoom = 0
  /** Seconds for which keys have turned the eyes. */
  private turning = 0
  private standing = 0
  private drag: Drag | null = null
  private peering = false
  private stick: { id: number; x: number; y: number } | null = null
  /** Where the right mouse button took hold: moving on from there pulls and pushes. */
  private pull: { x: number; y: number } | null = null
  private far = false
  private leaning = { x: 0, y: 0 }

  constructor(private readonly surface: HTMLElement) {
    askKeyNames()
    this.on(window, 'keydown', (e) => this.onKey(e as KeyboardEvent, true))
    this.on(window, 'keyup', (e) => this.onKey(e as KeyboardEvent, false))
    this.on(window, 'blur', () => this.rest())
    this.on(window, 'gamepaddisconnected', () => this.onPadGone())
    this.on(surface, 'pointerdown', (e) => this.onPointerDown(e as PointerEvent))
    this.on(window, 'pointermove', (e) => this.onPointerMove(e as PointerEvent))
    this.on(window, 'pointerup', (e) => this.onPointerUp(e as PointerEvent))
    this.on(window, 'pointercancel', (e) => this.onPointerUp(e as PointerEvent))
    this.on(surface, 'wheel', (e) => {
      const w = e as WheelEvent
      w.preventDefault()
      this.zoom += Math.sign(w.deltaY) * Math.min(1, Math.abs(w.deltaY) / 80)
    }, { passive: false })
    // What browsers do with the same gestures: menus, scrolling with the wheel, a page back, a swipe from the edge.
    this.on(surface, 'contextmenu', (e) => e.preventDefault())
    this.on(surface, 'touchstart', (e) => e.preventDefault(), { passive: false })
    for (const type of ['mousedown', 'mouseup', 'auxclick']) this.on(surface, type, (e) => (e as MouseEvent).button > 0 && e.preventDefault())
  }

  /** False while a page covers the world: nothing is heard, and nothing goes on that was held before. */
  get enabled(): boolean {
    return this.open
  }

  set enabled(on: boolean) {
    this.open = on
    if (on) return
    this.rest()
    this.virtual.clear()
  }

  /** Gives the keyboard to the world: no button that has the focus swallows a key any more. */
  focus(): void {
    this.surface.focus({ preventScroll: true })
  }

  /** True for somebody who plays with a mouse and has not touched a key yet. What they are shown is a mouse. */
  get mouseAlone(): boolean {
    return this.device === 'keyboard' && !this.typed
  }

  /** Called once for every fresh press of a verb, whatever the device. */
  onVerb(listener: Listener): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  /** A click or tap on the world that was not a drag, in client pixels. */
  onClick(listener: (x: number, y: number) => void): () => void {
    this.clickListeners.add(listener)
    return () => this.clickListeners.delete(listener)
  }

  isHeld(verb: Verb): boolean {
    if (this.virtual.has(verb) || this.padHeld.has(verb) || this.kept.has(verb)) return true
    if ((verb === 'run' && this.far) || (verb === 'lens' && this.peering)) return true
    for (const code of this.held) if (KEYBOARD[code] === verb) return true
    return false
  }

  /** On-screen buttons and automated players press verbs through here. */
  press(verb: Verb, down = true): void {
    if (!down) {
      this.virtual.delete(verb)
    } else if (this.open) {
      this.virtual.add(verb)
      this.fire(verb)
    }
  }

  /** Pushes the stick without a finger on it, for automated players. */
  lean(x: number, y: number): void {
    this.leaning = { x, y }
  }

  addLook(dx: number, dy: number): void {
    this.lookX += dx
    this.lookY += dy
  }

  /** What the controls say for this picture. */
  poll(dt: number): InputFrame {
    const pad = this.pollPad()
    if (!this.open) return STILL
    let { x, y } = this.leaning
    x += pad.x
    y += pad.y
    let turnX = 0
    let turnY = 0
    for (const code of this.held) {
      const step = STEPS[code]
      const gaze = GAZES[code]
      x += step?.[0] ?? 0
      y += step?.[1] ?? 0
      turnX += gaze?.[0] ?? 0
      turnY += gaze?.[1] ?? 0
    }
    // Behind the spyglass one stands still: whatever moves the feet moves the eyes.
    if (this.isHeld('lens') && !this.isHeld('use')) {
      turnX += x
      turnY += y
      x = y = 0
    }
    const pace = Math.max(1, Math.hypot(x, y))
    const swing = Math.max(1, Math.hypot(turnX, turnY))
    this.turning = turnX || turnY ? Math.min(TURN.ease, this.turning + dt) : 0
    const ease = this.turning / TURN.ease
    this.addLook(((turnX / swing) * ease + pad.lookX) * TURN.x * dt, ((-turnY / swing) * ease + pad.lookY) * TURN.y * dt)
    this.pass(dt, Math.hypot(x, y) > 0.1)
    return {
      moveX: x / pace,
      moveY: y / pace,
      lookX: this.lookX * this.sensitivity,
      lookY: this.lookY * this.sensitivity * (this.invertY ? -1 : 1),
      zoom: this.zoom,
    }
  }

  /** The picture is drawn: turning starts anew. */
  endFrame(): void {
    this.lookX = this.lookY = this.zoom = 0
  }

  dispose(): void {
    for (const d of this.disposers) d()
    this.listeners.clear()
    this.clickListeners.clear()
  }

  /** Forgets whatever is held, because nobody will tell when it is let go. */
  private rest(): void {
    for (const verb of this.mouseHeld) this.virtual.delete(verb)
    for (const set of [this.held, this.mouseHeld, this.padHeld, this.kept]) set.clear()
    this.drag = this.stick = this.pull = null
    this.peering = this.far = false
    this.leaning = { x: 0, y: 0 }
  }

  private fire(pressed: Verb): void {
    const verb = pressed === 'whistle' ? 'call' : pressed
    if (pressed === 'whistle') this.kept.set('call', WHISTLE)
    if (this.latch) {
      if (verb === 'jump') this.kept.set(verb, GLIDE)
      // Whoever does something else has put the spyglass away.
      if (verb !== 'run' && verb !== 'lens') this.kept.delete('lens')
      else if (!this.kept.delete(verb)) this.kept.set(verb, Number.POSITIVE_INFINITY)
    }
    for (const l of this.listeners) l(verb)
  }

  /** Time passes for everything that ends or begins by itself. */
  private pass(dt: number, walking: boolean): void {
    for (const [verb, left] of this.kept) {
      if (left > dt) this.kept.set(verb, left - dt)
      else this.kept.delete(verb)
    }
    this.standing = walking ? 0 : this.standing + dt
    if (this.standing > 0.5) this.kept.delete('run')
    const { drag } = this
    if (!drag) return
    drag.time += dt
    if (drag.mouse && drag.still && drag.time > LONG) {
      drag.still = false
      this.peering = true
    }
  }

  private on(target: EventTarget, type: string, handler: (e: Event) => void, options?: AddEventListenerOptions): void {
    target.addEventListener(type, handler, options)
    this.disposers.push(() => target.removeEventListener(type, handler, options))
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    if (!down) {
      this.held.delete(e.code)
      return
    }
    if (!this.open || e.ctrlKey || e.metaKey || e.altKey || isField(e.target)) return
    // Leave activation keys to a focused button so menus stay usable from the keyboard.
    if ((e.code === 'Enter' || e.code === 'Space') && (e.target as HTMLElement | null)?.tagName === 'BUTTON') return
    const verb = KEYBOARD[e.code]
    // No scrolling, no search while typing; and the page that Escape opens is not closed by the same press.
    if (verb || STEPS[e.code] || GAZES[e.code]) {
      e.preventDefault()
      this.typed = true
    }
    this.device = 'keyboard'
    learnKeyName(e)
    if (e.repeat || this.held.has(e.code)) return
    this.held.add(e.code)
    if (verb) this.fire(verb)
  }

  private onPointerDown(e: PointerEvent): void {
    if (!this.open) return
    if (e.pointerType === 'mouse') {
      this.device = 'keyboard'
      this.onMouse(e)
      return
    }
    this.device = 'touch'
    const { left, width } = this.surface.getBoundingClientRect()
    if (e.pointerType === 'touch' && !this.stick && e.clientX - left < width * STICK_SIDE) this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY }
    else if (!this.drag) this.take(e)
  }

  private onPointerMove(e: PointerEvent): void {
    if (e.pointerType === 'mouse') this.onMouse(e)
    const { stick, drag } = this
    if (stick?.id === e.pointerId) this.steer(stick, e)
    if (drag?.id !== e.pointerId) return
    const x = e.clientX - drag.x
    const y = e.clientY - drag.y
    const kind = drag.mouse ? 'mouse' : 'touch'
    if (drag.still && Math.hypot(x, y) < SLOP[kind]) return
    drag.still = false
    drag.x = e.clientX
    drag.y = e.clientY
    this.addLook(x * DRAG[kind], y * DRAG[kind])
  }

  private onPointerUp(e: PointerEvent): void {
    if (e.pointerType === 'mouse') this.onMouse(e)
    if (this.stick?.id === e.pointerId) {
      this.stick = null
      this.far = false
      this.leaning = { x: 0, y: 0 }
    }
    if (this.drag?.id === e.pointerId && !this.drag.mouse) this.release(e)
  }

  /** Browsers report a second button as a movement, so all of them are read from every event. */
  private onMouse(e: PointerEvent): void {
    const here = this.open && e.target === this.surface
    const left = (e.buttons & 1) !== 0
    for (const [bit, verb] of MOUSE) {
      const down = (e.buttons & bit) !== 0
      if (down === this.mouseHeld.has(verb) || (down && !here)) continue
      if (down) this.mouseHeld.add(verb)
      else this.mouseHeld.delete(verb)
      if (verb === 'use') {
        this.pull = down ? { x: e.clientX, y: e.clientY } : null
        this.leaning = { x: 0, y: 0 }
      }
      this.press(verb, down)
    }
    if (this.drag?.mouse && !left) this.release(e)
    else if (!this.drag && left && here && (e.type === 'pointerdown' || this.mouseHeld.size > 0)) this.take(e)
    if (!this.pull) return
    // Looking around meanwhile, with the left button, does not pull.
    if (this.drag) this.pull = { x: e.clientX, y: e.clientY }
    this.leaning = this.push(e.clientX - this.pull.x, e.clientY - this.pull.y, PULL.dead, PULL.full)
  }

  private take(e: PointerEvent): void {
    this.drag = { id: e.pointerId, mouse: e.pointerType === 'mouse', x: e.clientX, y: e.clientY, still: true, time: 0 }
  }

  private release(e: PointerEvent): void {
    const { drag } = this
    this.drag = null
    this.peering = false
    if (drag?.still && drag.time <= LONG && e.type !== 'pointercancel' && this.open) for (const l of this.clickListeners) l(e.clientX, e.clientY)
  }

  /** The thumb on the glass. Near the edge of the screen less way is enough, and the middle follows a thumb that wanders off. */
  private steer(stick: { x: number; y: number }, e: PointerEvent): void {
    const { left, top, right, bottom } = this.surface.getBoundingClientRect()
    const dx = e.clientX - stick.x
    const dy = e.clientY - stick.y
    const l = Math.hypot(dx, dy) || 1
    const room = Math.min(dx < 0 ? ((stick.x - left) * l) / -dx : Infinity, dx > 0 ? ((right - stick.x) * l) / dx : Infinity, dy < 0 ? ((stick.y - top) * l) / -dy : Infinity, dy > 0 ? ((bottom - stick.y) * l) / dy : Infinity)
    this.leaning = this.push(dx, dy, STICK.dead, Math.min(STICK.full, Math.max(STICK.dead * 2, room - 6)))
    this.far = l > STICK.run
    if (l <= STICK.trail) return
    stick.x += dx * (1 - STICK.trail / l)
    stick.y += dy * (1 - STICK.trail / l)
  }

  private push(dx: number, dy: number, dead: number, full: number): { x: number; y: number } {
    const l = Math.hypot(dx, dy)
    const m = l > dead ? Math.min(1, (l - dead) / (full - dead)) / l : 0
    return { x: dx * m, y: -dy * m }
  }

  private pollPad(): { x: number; y: number; lookX: number; lookY: number } {
    const pads = typeof navigator !== 'undefined' && typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : []
    // Only pads whose buttons are known to be where we think they are.
    const pad = Array.from(pads).find((p): p is Gamepad => p !== null && p.connected && p.mapping === 'standard')
    const down = (i: number): boolean => pad?.buttons[i]?.pressed ?? false
    for (const [button, verb] of PAD) {
      const fresh = down(button) && !this.padDown.has(button)
      if (down(button)) this.padDown.add(button)
      else this.padDown.delete(button)
      if (fresh && this.open) {
        this.device = 'gamepad'
        this.padHeld.add(verb)
        this.fire(verb)
      }
    }
    for (const verb of this.padHeld) if (!PAD.some(([b, v]) => v === verb && this.padDown.has(b))) this.padHeld.delete(verb)
    const stick = (i: number, power: number): { x: number; y: number } => {
      const x = pad?.axes[i] ?? 0
      const y = pad?.axes[i + 1] ?? 0
      const l = Math.hypot(x, y)
      const k = l > DEAD ? Math.min(1, (l - DEAD) / 0.8) ** power / l : 0
      return { x: x * k, y: y * k }
    }
    const walk = stick(0, 1)
    const look = stick(2, 1.6)
    for (const [button, way] of PAD_STEPS) {
      if (!down(button)) continue
      walk.x += way[0]
      walk.y -= way[1]
    }
    // A worn stick that never rests is not somebody playing.
    if (this.open && Math.hypot(walk.x, walk.y) > 0.3) this.device = 'gamepad'
    return { x: walk.x, y: -walk.y, lookX: look.x, lookY: look.y }
  }

  /** Its battery is empty: the world waits. */
  private onPadGone(): void {
    this.padDown.clear()
    this.padHeld.clear()
    if (this.open && this.device === 'gamepad') this.fire('back')
  }
}
