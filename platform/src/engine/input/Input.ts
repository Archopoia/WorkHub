import { askKeyNames, learnKeyName } from './keys'
import { readPads } from './pads'

/**
 * One set of verbs for keyboard, mouse, gamepad and touch.
 * Physical key codes are used, so WASD is ZQSD on a French keyboard without any setting.
 */

/**
 * use: hands (kept down for as long as they hold on); call: the herd (a tap leaves one animal
 * where one stands, holding whistles for all); whistle: all of them with one short press, for
 * people who cannot keep a key down; map: shows or hides the map; follow: walks along the road by itself.
 */
export type Verb = 'use' | 'map' | 'call' | 'whistle' | 'jump' | 'run' | 'skiff' | 'lens' | 'follow' | 'back'

const KEYBOARD: Readonly<Record<string, Verb>> = {
  KeyE: 'use',
  Enter: 'use',
  Space: 'jump',
  ShiftLeft: 'run',
  ShiftRight: 'run',
  KeyC: 'lens',
  KeyQ: 'call',
  KeyR: 'follow',
  KeyM: 'map',
  KeyX: 'whistle',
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
  [3, 'map'],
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
/** The same while the mouse belongs to the world. */
const CAPTURED: ReadonlyArray<readonly [bit: number, verb: Verb]> = [
  [1, 'use'],
  [2, 'lens'],
  [4, 'call'],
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

/** A place on the screen, CSS pixels. */
interface Spot {
  x: number
  y: number
}

/** A finger or a mouse button that is down: a tap, until it moves or lasts. */
interface Finger {
  id: number
  mouse: boolean
  /** Where it went down. Under the thumb that steers it is the middle of the stick, which may follow. */
  from: Spot
  /** Where it was last seen. */
  at: Spot
  still: boolean
  /** Seconds it has been down. */
  time: number
  /** The screen has been turned under it: where it is seen next is only another place, no movement. */
  strayed: boolean
}

/** A finger on one of the round buttons. */
interface Thumb extends Finger {
  verb: Verb
}

/** Share of the screen, from the left, on which a thumb steers. */
const STICK_SIDE = 0.42
/** Pixels: no movement up to here, full pace from here, running from here on. */
const STICK = { dead: 8, full: 64, run: 80, trail: 104 }
const PULL = { dead: 18, full: 64 }
/** Pixels a tap may wander. */
const SLOP = { mouse: 5, touch: 12 }
/**
 * Longest tap, seconds. A mouse that rests longer raises the spyglass. Fingers are given their time,
 * less of it on the side that steers, where a thumb may lie down and be lifted again.
 */
const LONG = { mouse: 0.5, touch: 1, stick: 0.5 }
/** Radians per pixel. */
const DRAG = { mouse: 0.0042, captured: 0.0023, touch: 0.0062 }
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

function fingerOf({ pointerId: id, pointerType, clientX: x, clientY: y }: PointerEvent): Finger {
  return { id, mouse: pointerType === 'mouse', from: { x, y }, at: { x, y }, still: true, time: 0, strayed: false }
}

export class Input {
  /** What was touched last. A mouse belongs to the keyboard. */
  device: InputDevice = onlyTouch() ? 'touch' : 'keyboard'
  sensitivity = 1
  invertY = false
  /** One press instead of holding: running and the spyglass stay until the next press, and a jump glides by itself. */
  latch = false
  /** A mouse belongs to the world as in any other game: moving it looks around, its left button is the hands, its right one the spyglass. */
  capture = true

  private open = true
  private locked = false
  private typed = false
  private readonly held = new Set<string>()
  private readonly virtual = new Set<Verb>()
  private readonly mouseHeld = new Set<Verb>()
  private padDown: ReadonlySet<number> = new Set()
  private readonly padHeld = new Set<Verb>()
  /** What goes on by itself, with the seconds that are left: after one press, or because nobody can hold on just now. */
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
  private drag: Finger | null = null
  private peering = false
  private stick: Finger | null = null
  private readonly thumbs = new Map<number, Thumb>()
  /** Where the right mouse button took hold: moving on from there pulls and pushes. */
  private pull: Spot | null = null
  private far = false
  private leaning = { x: 0, y: 0 }

  constructor(private readonly surface: HTMLElement) {
    askKeyNames()
    this.on(window, 'keydown', (e) => this.onKey(e as KeyboardEvent, true))
    this.on(window, 'keyup', (e) => this.onKey(e as KeyboardEvent, false))
    this.on(window, 'blur', () => this.lose())
    this.on(window, 'gamepaddisconnected', () => this.onPadGone())
    if (typeof document !== 'undefined') this.on(document, 'pointerlockchange', () => this.onLock())
    this.on(surface, 'pointerdown', (e) => this.onPointerDown(e as PointerEvent))
    this.on(window, 'pointermove', (e) => this.onPointerMove(e as PointerEvent))
    this.on(window, 'pointerup', (e) => this.onPointerUp(e as PointerEvent))
    this.on(window, 'pointercancel', (e) => this.onPointerUp(e as PointerEvent))
    for (const type of ['resize', 'orientationchange']) this.on(window, type, () => this.onTurned())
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

  /**
   * False while a page covers the world: nothing is heard. A key that is still down when the page
   * goes is down; one that has come up behind it is up. Only hands that were closed stay closed.
   */
  get enabled(): boolean {
    return this.open
  }

  set enabled(on: boolean) {
    this.open = on
    if (on) return
    this.forget()
    if (this.captured) document.exitPointerLock()
  }

  /** Gives the keyboard to the world: no button that has the focus swallows a key any more. */
  focus(): void {
    this.surface.focus({ preventScroll: true })
    this.take()
  }

  /** The mouse belongs to the world right now. */
  get captured(): boolean {
    return this.locked
  }

  /** Asks for the mouse. A browser grants it only shortly after a click or a key, and may refuse; then the next click asks again. */
  private take(): void {
    if (!this.capture || !this.open || this.locked || this.device !== 'keyboard' || !this.surface.requestPointerLock) return
    void Promise.resolve(this.surface.requestPointerLock()).catch(() => {})
  }

  /** The mouse has been given or taken back. The browser takes it with the Escape key, which then is not heard here. */
  private onLock(): void {
    const had = this.locked
    this.locked = document.pointerLockElement === this.surface
    if (had === this.locked) return
    this.mouseHeld.clear()
    this.drag = this.pull = null
    // A picture that has been taken off the page loses the mouse as well; nobody has pressed Escape then.
    if (had && this.open && this.surface.isConnected) this.fire('back')
  }

  /** Tells people who cannot see it what has the keyboard then, and has their keys passed on to it. */
  describe(label: string): void {
    this.surface.setAttribute('role', 'application')
    this.surface.setAttribute('aria-label', label)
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
    return this.isDown(verb) || this.kept.has(verb) || (verb === 'run' && this.far) || (verb === 'lens' && this.peering)
  }

  /** Automated players press verbs through here, and whoever presses a round button without a finger. */
  press(verb: Verb, down = true): void {
    if (!down) {
      this.virtual.delete(verb)
      this.up(verb)
    } else if (this.open) {
      this.virtual.add(verb)
      this.fire(verb)
    }
  }

  /**
   * A finger goes down on a round button. The verb lasts until the last finger on that button has
   * come up, wherever it slides meanwhile: from the spyglass it turns the eyes, and from the hands
   * it pulls and pushes, for whoever plays with one thumb.
   */
  touch(verb: Verb, e: PointerEvent): void {
    if (!this.open) return
    if (e.pointerType === 'touch') this.device = 'touch'
    const first = !this.touched(verb)
    this.thumbs.set(e.pointerId, { ...fingerOf(e), verb })
    if (first) this.press(verb)
  }

  /** Pushes the stick without a finger on it, for automated players. */
  lean(x: number, y: number): void {
    this.leaning = { x, y }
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
    if (this.isHeld('lens') && !this.isDown('use')) {
      turnX += x
      turnY += y
      x = y = 0
    }
    const pace = Math.max(1, Math.hypot(x, y))
    const swing = Math.max(1, Math.hypot(turnX, turnY))
    this.turning = turnX || turnY ? Math.min(TURN.ease, this.turning + dt) : 0
    const ease = this.turning / TURN.ease
    this.look(((turnX / swing) * ease + pad.lookX) * TURN.x * dt, ((-turnY / swing) * ease + pad.lookY) * TURN.y * dt)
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

  /** Whether a key, a button or a finger keeps it down right now. */
  private isDown(verb: Verb): boolean {
    if (this.virtual.has(verb) || this.mouseHeld.has(verb) || this.padHeld.has(verb)) return true
    for (const code of this.held) if (KEYBOARD[code] === verb) return true
    return false
  }

  /** Whether a finger is on the round button of this verb. */
  private touched(verb: Verb): boolean {
    for (const thumb of this.thumbs.values()) if (thumb.verb === verb) return true
    return false
  }

  private look(dx: number, dy: number): void {
    this.lookX += dx
    this.lookY += dy
  }

  /**
   * A page covers the world, or the window has lost the keyboard: nobody can hold on to anything.
   * The hands stay closed all the same, until the next press; everything else ends.
   */
  private forget(): void {
    const holding = this.isHeld('use')
    for (const all of [this.kept, this.virtual, this.thumbs]) all.clear()
    if (holding) this.keepHold()
    this.drag = this.stick = null
    this.peering = this.far = false
    this.leaning = { x: 0, y: 0 }
  }

  /** Nobody will tell any more when a key or a button of the mouse comes up. */
  private lose(): void {
    this.forget()
    this.held.clear()
    this.mouseHeld.clear()
    this.pull = null
  }

  /** The hands stay closed until the next press, without anybody holding on. */
  private keepHold(): void {
    this.kept.set('use', Number.POSITIVE_INFINITY)
  }

  /** Something that kept a verb down has come up. Behind a page that opens no hands. */
  private up(verb: Verb): void {
    if (verb === 'use' && this.open) this.kept.delete(verb)
  }

  private fire(pressed: Verb): void {
    const verb = pressed === 'whistle' ? 'call' : pressed
    if (pressed === 'whistle') this.kept.set('call', WHISTLE)
    // Whoever presses anew holds on themselves again.
    if (verb === 'use') this.kept.delete(verb)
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
    const { drag, stick } = this
    if (stick) stick.time += dt
    if (!drag) return
    drag.time += dt
    if (drag.mouse && drag.still && drag.time > LONG.mouse) {
      drag.still = false
      this.peering = true
    }
  }

  private on(target: EventTarget, type: string, handler: (e: Event) => void, options?: AddEventListenerOptions): void {
    target.addEventListener(type, handler, options)
    this.disposers.push(() => target.removeEventListener(type, handler, options))
  }

  private onKey(e: KeyboardEvent, down: boolean): void {
    const { code } = e
    const verb = KEYBOARD[code]
    if (!down) {
      if (this.held.delete(code) && verb) this.up(verb)
      // While the command key of a Mac is down its browsers do not tell what else comes up.
      if (e.key === 'Meta') this.lose()
      return
    }
    if (!this.open || e.ctrlKey || e.metaKey || e.altKey || isField(e.target)) return
    // Leave activation keys to a focused button so menus stay usable from the keyboard.
    if ((code === 'Enter' || code === 'Space') && (e.target as HTMLElement | null)?.tagName === 'BUTTON') return
    learnKeyName(e)
    const moves = code in STEPS || code in GAZES
    if (!verb && !moves) return
    // No scrolling, no search while typing; and the page that Escape opens is not closed by the same press.
    e.preventDefault()
    this.device = 'keyboard'
    // Whoever plays with a mouse alone finds the pause page with that key, too.
    if (verb !== 'back') this.typed = true
    // A key that has stayed down while the window was away is only heard as a repeat. That moves the feet again, but does nothing anew.
    if (this.held.has(code) || (e.repeat && !moves)) return
    this.held.add(code)
    // The first step takes the mouse along, so that nobody has to be told to click.
    if (moves) this.take()
    if (verb) this.fire(verb)
  }

  private onPointerDown(e: PointerEvent): void {
    if (!this.open) return
    if (e.pointerType === 'mouse') {
      this.device = 'keyboard'
      if (this.locked) this.onCaptured(e)
      else if (this.capture && 'requestPointerLock' in this.surface) this.take()
      else this.onMouse(e)
      return
    }
    this.device = 'touch'
    const { left, width } = this.surface.getBoundingClientRect()
    if (e.pointerType === 'touch' && !this.stick && e.clientX - left < width * STICK_SIDE) this.stick = fingerOf(e)
    else if (!this.drag) this.drag = fingerOf(e)
  }

  private fingerWith(id: number): Finger | null {
    return [this.stick, this.drag, this.thumbs.get(id)].find((finger) => finger?.id === id) ?? null
  }

  private onPointerMove(e: PointerEvent): void {
    if (e.pointerType === 'mouse' && this.locked) {
      this.look(e.movementX * DRAG.captured, e.movementY * DRAG.captured)
      this.onCaptured(e)
      return
    }
    if (e.pointerType === 'mouse') this.onMouse(e)
    const finger = this.fingerWith(e.pointerId)
    if (!finger) return
    const { from, at } = finger
    const dx = e.clientX - at.x
    const dy = e.clientY - at.y
    at.x = e.clientX
    at.y = e.clientY
    if (finger.strayed) {
      finger.strayed = false
      from.x += dx
      from.y += dy
      return
    }
    if (Math.hypot(at.x - from.x, at.y - from.y) >= SLOP[finger.mouse ? 'mouse' : 'touch']) finger.still = false
    if (finger === this.stick) this.steer(finger)
    else if (finger !== this.drag) this.slide(finger as Thumb, dx, dy)
    else if (!finger.still) this.look(dx * DRAG[finger.mouse ? 'mouse' : 'touch'], dy * DRAG[finger.mouse ? 'mouse' : 'touch'])
  }

  private onPointerUp(e: PointerEvent): void {
    if (e.pointerType === 'mouse' && this.locked) {
      this.onCaptured(e)
      return
    }
    if (e.pointerType === 'mouse') this.onMouse(e)
    const finger = this.fingerWith(e.pointerId)
    if (!finger) return
    if (finger === this.stick) {
      this.stick = null
      this.far = false
      this.leaning = { x: 0, y: 0 }
      this.tapped(finger, e, LONG.stick)
    } else if (finger === this.drag) {
      this.drag = null
      this.tapped(finger, e, LONG.touch)
    } else {
      this.lift(finger as Thumb, e.type === 'pointercancel')
    }
  }

  /** The screen has been turned, or the window has another size: all that lies on it lies elsewhere now. */
  private onTurned(): void {
    for (const finger of [this.stick, this.drag, ...this.thumbs.values()]) if (finger) finger.strayed = true
  }

  private onCaptured(e: PointerEvent): void {
    for (const [bit, verb] of CAPTURED) {
      const down = (e.buttons & bit) !== 0
      if (down === this.mouseHeld.has(verb)) continue
      if (down) {
        this.mouseHeld.add(verb)
        this.fire(verb)
      } else {
        this.mouseHeld.delete(verb)
        this.up(verb)
      }
    }
  }

  /** Browsers report a second button as a movement, so all of them are read from every event. */
  private onMouse(e: PointerEvent): void {
    const here = this.open && e.target === this.surface
    const left = (e.buttons & 1) !== 0
    for (const [bit, verb] of MOUSE) {
      const down = (e.buttons & bit) !== 0
      if (down === this.mouseHeld.has(verb) || (down && !here)) continue
      if (verb === 'use') {
        this.pull = down ? { x: e.clientX, y: e.clientY } : null
        this.leaning = { x: 0, y: 0 }
      }
      if (down) {
        this.mouseHeld.add(verb)
        this.fire(verb)
      } else {
        this.mouseHeld.delete(verb)
        this.up(verb)
      }
    }
    const { drag } = this
    if (drag?.mouse && !left) {
      this.drag = null
      this.peering = false
      this.tapped(drag, e, LONG.mouse)
    } else if (!drag && left && here && (e.type === 'pointerdown' || this.mouseHeld.size > 0)) {
      this.drag = fingerOf(e)
    }
    if (!this.pull) return
    // Neither looking around meanwhile, with the left button, nor a way across a page pulls.
    if (this.drag || !this.open) this.pull = { x: e.clientX, y: e.clientY }
    this.leaning = this.push(e.clientX - this.pull.x, e.clientY - this.pull.y, PULL.dead, PULL.full)
  }

  /** A finger has come up that lay on the world. One that has neither moved nor stayed long was a tap. */
  private tapped(finger: Finger, e: PointerEvent, long: number): void {
    // Somebody whose hands are kept closed by a key or another finger does not mean anything by it.
    if (!finger.still || finger.time > long || e.type === 'pointercancel' || !this.open || this.isDown('use')) return
    this.kept.delete('use')
    for (const l of this.clickListeners) l(e.clientX, e.clientY)
  }

  /** The thumb on the glass. Near the edge of the screen less way is enough, and the middle follows a thumb that wanders off. */
  private steer({ from, at }: Finger): void {
    const { left, top, right, bottom } = this.surface.getBoundingClientRect()
    const dx = at.x - from.x
    const dy = at.y - from.y
    const l = Math.hypot(dx, dy) || 1
    const room = Math.min(dx < 0 ? ((from.x - left) * l) / -dx : Infinity, dx > 0 ? ((right - from.x) * l) / dx : Infinity, dy < 0 ? ((from.y - top) * l) / -dy : Infinity, dy > 0 ? ((bottom - from.y) * l) / dy : Infinity)
    this.leaning = this.push(dx, dy, STICK.dead, Math.min(STICK.full, Math.max(STICK.dead * 2, room - 6)))
    this.far = l > STICK.run
    if (l <= STICK.trail) return
    from.x += dx * (1 - STICK.trail / l)
    from.y += dy * (1 - STICK.trail / l)
  }

  /** A finger slides away from the round button it went down on. */
  private slide({ verb, from, at }: Thumb, dx: number, dy: number): void {
    if (verb === 'lens') this.look(dx * DRAG.touch, dy * DRAG.touch)
    // A thumb that steers knows better where to go.
    if (verb === 'use' && !this.stick) this.leaning = this.push(at.x - from.x, at.y - from.y, PULL.dead, PULL.full)
  }

  /** A finger has come up from a round button; `taken`: by the browser, not by whoever plays. */
  private lift({ id, verb }: Thumb, taken: boolean): void {
    this.thumbs.delete(id)
    if (this.touched(verb)) return
    if (verb === 'use' && !this.stick) this.leaning = { x: 0, y: 0 }
    this.press(verb, false)
    if (taken && verb === 'use') this.keepHold()
  }

  private push(dx: number, dy: number, dead: number, full: number): { x: number; y: number } {
    const l = Math.hypot(dx, dy)
    const m = l > dead ? Math.min(1, (l - dead) / (full - dead)) / l : 0
    return { x: dx * m, y: -dy * m }
  }

  private pollPad(): { x: number; y: number; lookX: number; lookY: number } {
    const { down, axes } = readPads() ?? { down: new Set<number>(), axes: [0, 0, 0, 0] as const }
    const before = this.padDown
    this.padDown = down
    for (const [button, verb] of PAD) {
      if (!this.open || !down.has(button) || before.has(button)) continue
      this.device = 'gamepad'
      this.padHeld.add(verb)
      this.fire(verb)
    }
    for (const verb of this.padHeld) {
      if (PAD.some(([button, v]) => v === verb && down.has(button))) continue
      this.padHeld.delete(verb)
      this.up(verb)
    }
    const stick = (x: number, y: number, power: number): Spot => {
      const l = Math.hypot(x, y)
      const k = l > DEAD ? Math.min(1, (l - DEAD) / 0.8) ** power / l : 0
      return { x: x * k, y: y * k }
    }
    const walk = stick(axes[0], axes[1], 1)
    const look = stick(axes[2], axes[3], 1.6)
    for (const [button, way] of PAD_STEPS) {
      if (!down.has(button)) continue
      walk.x += way[0]
      walk.y -= way[1]
    }
    // A worn stick that never rests is not somebody playing.
    if (this.open && Math.hypot(walk.x, walk.y) > 0.3) this.device = 'gamepad'
    return { x: walk.x, y: -walk.y, lookX: look.x, lookY: look.y }
  }

  /** Its battery is empty: the world waits, and nothing slips out of the hands. */
  private onPadGone(): void {
    if (this.padHeld.has('use')) this.keepHold()
    this.padHeld.clear()
    if (this.open && this.device === 'gamepad') this.fire('back')
  }
}
