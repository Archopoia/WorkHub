import * as THREE from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TRAVELLER } from '@/engine/figure/look'
import { Input, type InputFrame, type Verb } from '@/engine/input/Input'
import { keyNames, letterOn } from '@/engine/input/keys'
import { FIRST_MOUNT } from '@/engine/player/Mount'
import { SolidIndex } from '@/engine/player/Mover'
import { Player } from '@/engine/player/Player'
import { Hands } from '@/game/hands/Hands'
import { Haul } from '@/game/hands/Haul'
import { Item, Socket } from '@/game/hands/Item'
import type { Reachable } from '@/game/hands/reach'
import { Strap } from '@/game/hands/Strap'

const STEP = 1 / 60
const WIDE = { left: 0, top: 0, right: 844, bottom: 390, width: 844, height: 390 }

/** Everything a hand can do to a keyboard, a mouse, a glass or a gamepad, sent as the browser would send it. */
function controls(): {
  input: Input
  verbs: Verb[]
  taps: Array<[number, number]>
  key(code: string, down?: boolean, more?: object): Event
  pointer(type: 'down' | 'move' | 'up' | 'cancel', x: number, y: number, more?: object): void
  /** A finger goes down on a round button. */
  thumb(verb: Verb, x: number, y: number, pointerId?: number): void
  wheel(deltaY: number): void
  pad(buttons: readonly number[], axes?: readonly number[], more?: object): void
  frames(seconds: number, rate?: number): InputFrame[]
} {
  const page = new EventTarget()
  const surface = Object.assign(new EventTarget(), { getBoundingClientRect: () => WIDE }) as unknown as HTMLElement
  let pads: unknown[] = []
  vi.stubGlobal('window', page)
  vi.stubGlobal('navigator', { language: 'en-GB', getGamepads: () => pads })
  const input = new Input(surface)
  const verbs: Verb[] = []
  const taps: Array<[number, number]> = []
  input.onVerb((v) => verbs.push(v))
  input.onClick((x, y) => taps.push([x, y]))
  const send = (to: EventTarget, type: string, fields: object): Event => {
    const e = new Event(type, { cancelable: true })
    for (const [name, value] of Object.entries(fields)) Object.defineProperty(e, name, { value })
    to.dispatchEvent(e)
    return e
  }
  return {
    input,
    verbs,
    taps,
    key: (code, down = true, more = {}) => send(page, down ? 'keydown' : 'keyup', { code, key: code.replace('Key', '').toLowerCase(), target: null, ...more }),
    pointer: (type, x, y, more = {}) => void send(type === 'down' ? surface : page, `pointer${type}`, { clientX: x, clientY: y, pointerId: 1, pointerType: 'touch', button: 0, buttons: 1, target: surface, ...more }),
    thumb: (verb, x, y, pointerId = 9) => input.touch(verb, { pointerId, pointerType: 'touch', clientX: x, clientY: y } as PointerEvent),
    wheel: (deltaY) => void send(surface, 'wheel', { deltaY }),
    pad: (buttons, axes = [0, 0, 0, 0], more = {}) => {
      const one = (down: readonly number[], pushed: readonly number[]): object => ({ connected: true, mapping: 'standard', axes: pushed, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: down.includes(i) })), ...more })
      // The first one lies on the table.
      pads = [null, one([], [0, 0.02, 0, 0]), one(buttons, axes)]
    },
    frames: (seconds, rate = 60) =>
      Array.from({ length: Math.round(seconds * rate) }, () => {
        const frame = input.poll(1 / rate)
        input.endFrame()
        return frame
      }),
  }
}

/** Something happens to the window as a whole. */
const windowGets = (type: string): boolean => window.dispatchEvent(new Event(type))
const sum = (frames: readonly InputFrame[], of: 'lookX' | 'lookY'): number => frames.reduce((s, f) => s + f[of], 0)
const last = (frames: readonly InputFrame[]): InputFrame => frames[frames.length - 1] as InputFrame

afterEach(() => {
  vi.unstubAllGlobals()
  keyNames.setState({}, true)
})

describe('the keyboard', () => {
  it('says every press once, however long the key stays down', () => {
    const { key, verbs, input } = controls()
    key('KeyE')
    key('KeyE', true, { repeat: true })
    expect(verbs).toEqual(['use'])
    expect(input.isHeld('use')).toBe(true)
    key('KeyE', false)
    expect(input.isHeld('use')).toBe(false)
  })

  it('walks and looks around with one key at a time, at the same pace on every machine', () => {
    const turned = [60, 20].map((rate) => {
      const { key, frames } = controls()
      key('KeyW')
      expect(last(frames(0.1, rate))).toMatchObject({ moveX: 0, moveY: 1 })
      key('KeyW', false)
      key('KeyL')
      const right = sum(frames(1, rate), 'lookX')
      key('KeyL', false)
      key('KeyI')
      expect(sum(frames(1, rate), 'lookY')).toBeLessThan(-0.5)
      return right
    })
    expect(turned[0]).toBeGreaterThan(1.5)
    expect(turned[1]).toBeCloseTo(turned[0] as number, 0)
  })

  it('leaves alone what belongs to the browser, to a field and to a focused button', () => {
    const { key, verbs } = controls()
    key('KeyF', true, { ctrlKey: true })
    key('KeyR', true, { metaKey: true })
    key('KeyE', true, { target: { tagName: 'INPUT' } })
    key('Space', true, { target: { tagName: 'BUTTON' } })
    expect(verbs).toEqual([])
    expect(key('Space').defaultPrevented).toBe(true)
    expect(key('Escape').defaultPrevented).toBe(true)
    expect(key('Tab').defaultPrevented).toBe(false)
  })

  it('lets go of a key that comes up while something else has the focus', () => {
    const { key, input } = controls()
    key('KeyW')
    key('KeyW', false, { target: { tagName: 'INPUT' } })
    expect(input.poll(STEP).moveY).toBe(0)
  })

  it('neither walks on nor drops anything when the window has lost the keyboard, and hears a step again that has never ended', () => {
    const { key, input, verbs } = controls()
    key('KeyW')
    key('KeyE')
    windowGets('blur')
    expect(input.poll(STEP).moveY).toBe(0)
    expect(input.isHeld('use')).toBe(true)
    for (const code of ['KeyW', 'KeyE']) key(code, true, { repeat: true })
    expect(input.poll(STEP).moveY).toBe(1)
    expect(verbs).toEqual(['use'])
    key('KeyE')
    key('KeyE', false)
    expect(input.isHeld('use')).toBe(false)
  })

  it('does not walk on after a shortcut of a Mac, where the end of other keys is not told', () => {
    const { key, input } = controls()
    key('KeyW')
    key('MetaLeft', true, { key: 'Meta', metaKey: true })
    key('MetaLeft', false, { key: 'Meta' })
    expect(input.poll(STEP).moveY).toBe(0)
  })

  it('shows keys to somebody who uses them, and not for the one that opens the page', () => {
    const { key, pointer, input } = controls()
    expect(input.mouseAlone).toBe(true)
    key('Escape')
    expect(input.mouseAlone).toBe(true)
    key('KeyD')
    expect(input.mouseAlone).toBe(false)
    // The button on a pair of headphones is a key as well.
    pointer('down', 600, 200)
    key('MediaPlayPause')
    expect(input.device).toBe('touch')
  })

  it('learns what is printed on its keys', () => {
    const { key } = controls()
    expect(letterOn('KeyQ', keyNames.getState())).toBe('Q')
    key('KeyQ', true, { key: 'a' })
    expect(letterOn('KeyQ', keyNames.getState())).toBe('A')
    vi.stubGlobal('navigator', { language: 'fr-FR' })
    expect(letterOn('KeyW', keyNames.getState())).toBe('Z')
    vi.stubGlobal('navigator', { language: 'fr-CH' })
    expect(letterOn('KeyW', keyNames.getState())).toBe('W')
  })
})

describe('a page over the world', () => {
  it('hears nothing meanwhile, and what is down afterwards is what has stayed down', () => {
    const { key, pointer, pad, input, verbs, frames } = controls()
    key('KeyW')
    key('KeyD')
    pointer('down', 60, 200)
    pointer('move', 60, 120)
    input.enabled = false
    key('KeyQ')
    key('Escape')
    key('KeyD', false)
    pad([0])
    expect(last(frames(0.2))).toMatchObject({ moveX: 0, moveY: 0, lookX: 0 })
    input.enabled = true
    // The button that chose "go on" is still down: that is no jump.
    expect(last(frames(0.2))).toMatchObject({ moveX: 0, moveY: 1 })
    expect(verbs).toEqual([])
    key('KeyW', false)
    pad([])
    expect(last(frames(0.1)).moveY).toBe(0)
    pad([0])
    frames(0.1)
    expect(verbs).toEqual(['jump'])
  })

  it('leaves hands closed that were closed, however they were held, until the next press comes up', () => {
    const { key, pointer, thumb, pad, input, frames } = controls()
    const mouse = (buttons: number): object => ({ pointerType: 'mouse', button: 2, buttons })
    const ways: Record<string, (down: boolean) => void> = {
      key: (down) => key('KeyE', down),
      mouse: (down) => pointer(down ? 'down' : 'up', 400, 200, mouse(down ? 2 : 0)),
      thumb: (down) => (down ? thumb('use', 760, 320) : pointer('up', 760, 320, { pointerId: 9 })),
      gamepad: (down) => {
        pad(down ? [2] : [])
        input.poll(STEP)
      },
    }
    for (const [name, hold] of Object.entries(ways)) {
      hold(true)
      input.enabled = false
      frames(0.1)
      hold(false)
      input.enabled = true
      frames(1)
      expect(input.isHeld('use'), name).toBe(true)
      hold(true)
      frames(0.1)
      expect(input.isHeld('use'), name).toBe(true)
      hold(false)
      expect(input.isHeld('use'), name).toBe(false)
    }
  })

  it('opens them as always when the key has been down all the time', () => {
    const { key, input } = controls()
    key('KeyE')
    input.enabled = false
    // "Go on" is chosen with the other key for the hands; that it comes up means nothing.
    key('Enter')
    input.enabled = true
    key('Enter', false)
    expect(input.isHeld('use')).toBe(true)
    key('KeyE', false)
    expect(input.isHeld('use')).toBe(false)
  })

  it('does not take the key that closes it for a new press', () => {
    const { key, input, verbs } = controls()
    input.enabled = false
    key('Escape')
    input.enabled = true
    key('Escape', true, { repeat: true })
    key('Enter', true, { repeat: true })
    expect(verbs).toEqual([])
  })
})

describe('a touch screen', () => {
  it('steers with the left thumb and looks with the right one at the same time', () => {
    const { pointer, input, frames } = controls()
    pointer('down', 120, 300)
    pointer('move', 120, 236)
    pointer('down', 600, 200, { pointerId: 2 })
    pointer('move', 640, 200, { pointerId: 2 })
    const [frame] = frames(STEP) as [InputFrame]
    expect(input.device).toBe('touch')
    expect(frame.moveX).toBeCloseTo(0)
    expect(frame.moveY).toBeCloseTo(1)
    expect(frame.lookX).toBeGreaterThan(0.1)
    pointer('up', 120, 236)
    expect(input.poll(STEP).moveY).toBe(0)
  })

  it('goes full pace towards an edge that is close, and runs when the thumb goes far', () => {
    const { pointer, input } = controls()
    pointer('down', 34, 200)
    pointer('move', 4, 200)
    expect(input.poll(STEP).moveX).toBeLessThan(-0.95)
    expect(input.isHeld('run')).toBe(false)
    pointer('up', 4, 200)
    pointer('down', 150, 300)
    pointer('move', 150, 210)
    expect(input.isHeld('run')).toBe(true)
    pointer('move', 150, 240)
    expect(input.isHeld('run')).toBe(false)
  })

  it('keeps its middle under a thumb that wanders off, so that turning back is felt at once', () => {
    const { pointer, input } = controls()
    pointer('down', 100, 300)
    pointer('move', 100, 60)
    pointer('move', 100, 180)
    expect(input.poll(STEP).moveY).toBeLessThan(0)
  })

  it('takes a short touch for a tap wherever it lands, and neither a long one nor a slide', () => {
    const { pointer, taps, frames } = controls()
    for (const x of [120, 600]) {
      pointer('down', x, 200)
      frames(0.4)
      pointer('move', x + 6, 204)
      pointer('up', x + 6, 204)
      pointer('down', x, 200)
      frames(1.2)
      pointer('up', x, 200)
      pointer('down', x, 200)
      pointer('move', x + 40, 200)
      pointer('up', x + 40, 200)
    }
    expect(taps).toEqual([[126, 204], [606, 204]])
  })

  it('neither steers nor turns differently when it is turned itself under two thumbs', () => {
    const { pointer, input, frames } = controls()
    pointer('down', 100, 300)
    pointer('move', 100, 260)
    pointer('down', 600, 200, { pointerId: 2 })
    pointer('move', 640, 200, { pointerId: 2 })
    const { moveX, moveY } = last(frames(STEP))
    windowGets('resize')
    pointer('move', 620, 90)
    pointer('move', 90, 600, { pointerId: 2 })
    expect(last(frames(STEP))).toMatchObject({ moveX, moveY, lookX: 0, lookY: 0 })
    pointer('move', 620, 170)
    expect(input.poll(STEP).moveY).toBeLessThan(0)
  })

  it('holds on as long as one finger is on a round button', () => {
    const { pointer, thumb, input, verbs } = controls()
    thumb('use', 760, 320, 3)
    thumb('use', 770, 330, 4)
    pointer('up', 770, 330, { pointerId: 4 })
    expect(input.isHeld('use')).toBe(true)
    pointer('up', 760, 320, { pointerId: 3 })
    expect(input.isHeld('use')).toBe(false)
    expect(verbs).toEqual(['use'])
  })

  it('drops nothing when the browser takes the fingers away', () => {
    const { pointer, thumb, taps, input } = controls()
    pointer('down', 100, 300)
    thumb('use', 760, 320)
    pointer('cancel', 100, 300)
    pointer('cancel', 760, 320, { pointerId: 9 })
    expect(input.isHeld('use')).toBe(true)
    expect(taps).toEqual([])
    // A tap on the world opens them, and so does the button.
    pointer('down', 600, 200)
    pointer('up', 600, 200)
    expect(input.isHeld('use')).toBe(false)
    expect(taps).toHaveLength(1)
  })

  it('pulls and looks around with the one thumb that holds on, unless another one steers', () => {
    const { pointer, thumb, input, frames } = controls()
    thumb('use', 760, 250)
    pointer('move', 760, 260, { pointerId: 9 })
    expect(input.poll(STEP).moveY).toBeCloseTo(0)
    pointer('move', 760, 330, { pointerId: 9 })
    expect(input.poll(STEP)).toMatchObject({ moveX: 0, moveY: -1 })
    pointer('down', 100, 300)
    pointer('move', 100, 200)
    pointer('move', 760, 335, { pointerId: 9 })
    expect(input.poll(STEP).moveY).toBe(1)
    pointer('up', 100, 200)
    pointer('up', 760, 335, { pointerId: 9 })
    expect(input.poll(STEP)).toMatchObject({ moveX: 0, moveY: 0 })
    input.endFrame()
    thumb('lens', 700, 330)
    pointer('move', 740, 330, { pointerId: 9 })
    expect(sum(frames(STEP), 'lookX')).toBeGreaterThan(0.1)
    expect(input.isHeld('lens')).toBe(true)
    pointer('up', 740, 330, { pointerId: 9 })
    expect(input.isHeld('lens')).toBe(false)
  })

  it('does not take a finger for a tap while another one keeps the hands closed', () => {
    const { pointer, thumb, taps } = controls()
    thumb('use', 760, 320)
    pointer('down', 100, 300)
    pointer('up', 100, 300)
    expect(taps).toEqual([])
  })
})

describe('a mouse alone', () => {
  const mouse = (buttons: number, more = {}): object => ({ pointerType: 'mouse', buttons, ...more })

  it('looks around, holds on with the right button, and pulls while holding', () => {
    const { pointer, input, verbs, frames } = controls()
    pointer('down', 400, 200, mouse(1))
    pointer('move', 440, 200, mouse(1))
    expect(sum(frames(STEP), 'lookX')).toBeGreaterThan(0.1)
    pointer('up', 440, 200, mouse(0))
    pointer('down', 400, 200, mouse(2, { button: 2 }))
    expect(verbs).toEqual(['use'])
    pointer('move', 400, 290, mouse(2))
    expect(input.poll(STEP)).toMatchObject({ moveX: 0, moveY: -1, lookX: 0 })
    // The left button looks around meanwhile. Browsers report it as a movement.
    pointer('move', 400, 290, mouse(3))
    pointer('move', 460, 290, mouse(3))
    expect(Math.abs(input.poll(STEP).moveY)).toBe(0)
    expect(sum(frames(STEP), 'lookX')).toBeGreaterThan(0.1)
    pointer('move', 460, 290, mouse(2))
    pointer('up', 460, 290, mouse(0))
    expect(input.isHeld('use')).toBe(false)
    expect(input.poll(STEP).moveY).toBe(0)
  })

  it('has the herd on the wheel, the spyglass under a finger that rests, and taps to walk', () => {
    const { pointer, input, verbs, taps, frames } = controls()
    pointer('down', 400, 200, mouse(4, { button: 1 }))
    expect(input.isHeld('call')).toBe(true)
    pointer('up', 400, 200, mouse(0))
    expect(verbs).toEqual(['call'])
    pointer('down', 400, 200, mouse(1))
    frames(0.3)
    expect(input.isHeld('lens')).toBe(false)
    frames(0.3)
    expect(input.isHeld('lens')).toBe(true)
    pointer('up', 400, 200, mouse(0))
    expect(input.isHeld('lens')).toBe(false)
    expect(taps).toEqual([])
    pointer('down', 300, 220, mouse(1))
    pointer('up', 302, 220, mouse(0))
    expect(taps).toEqual([[302, 220]])
  })

  it('comes closer with the wheel', () => {
    const { wheel, input } = controls()
    wheel(-120)
    expect(input.poll(STEP).zoom).toBe(-1)
  })
})

describe('a mouse that belongs to the world', () => {
  it('looks around by moving, uses the hands with the left button, and asks for the page when the browser takes it back', () => {
    const page = Object.assign(new EventTarget(), { pointerLockElement: null as unknown, exitPointerLock: () => {} })
    vi.stubGlobal('document', page)
    const { pointer, input, verbs, frames } = controls()
    const surface = (input as unknown as { surface: { requestPointerLock?: () => void; isConnected?: boolean } }).surface
    surface.isConnected = true
    surface.requestPointerLock = () => {
      page.pointerLockElement = surface
      page.dispatchEvent(new Event('pointerlockchange'))
    }
    const mouse = (buttons: number, more = {}): object => ({ pointerType: 'mouse', buttons, ...more })
    // The first click only takes the mouse.
    pointer('down', 400, 200, mouse(1))
    expect([verbs, input.captured]).toEqual([[], true])
    pointer('up', 400, 200, mouse(0))
    pointer('move', 400, 200, mouse(0, { movementX: 100, movementY: 0 }))
    expect(sum(frames(STEP), 'lookX')).toBeGreaterThan(0.1)
    pointer('down', 400, 200, mouse(1))
    expect([verbs, input.isHeld('use')]).toEqual([['use'], true])
    pointer('up', 400, 200, mouse(0))
    expect(input.isHeld('use')).toBe(false)
    page.pointerLockElement = null
    page.dispatchEvent(new Event('pointerlockchange'))
    expect([verbs, input.captured]).toEqual([['use', 'back'], false])
    // A picture that is taken off the page loses the mouse too, and nobody has asked for anything.
    pointer('down', 400, 200, mouse(1))
    surface.isConnected = false
    page.pointerLockElement = null
    page.dispatchEvent(new Event('pointerlockchange'))
    expect([verbs, input.captured]).toEqual([['use', 'back'], false])
  })
})

describe('a gamepad', () => {
  it('walks in a circle around the rest of its stick, and only listens to pads it knows', () => {
    const { pad, input, verbs } = controls()
    pad([2], [0.5, -0.5, 0, 0], { mapping: '' })
    expect(input.poll(STEP)).toMatchObject({ moveX: 0, moveY: 0 })
    expect(verbs).toEqual([])
    pad([2], [0.1, 0.1, 0, 0])
    expect(input.poll(STEP)).toMatchObject({ moveX: 0, moveY: 0 })
    expect(verbs).toEqual(['use'])
    expect(input.device).toBe('gamepad')
    pad([2], [0.4, -0.4, 0, 0])
    const { moveX, moveY } = input.poll(STEP)
    expect(moveX).toBeCloseTo(moveY)
    expect(Math.hypot(moveX, moveY)).toBeCloseTo((Math.hypot(0.4, 0.4) - 0.16) / 0.8)
    pad([12])
    expect(input.poll(STEP).moveY).toBe(1)
    expect(input.isHeld('use')).toBe(false)
  })

  it('keeps holding on when one of two buttons for the same thing comes up', () => {
    const { pad, input, verbs } = controls()
    pad([2, 7])
    input.poll(STEP)
    pad([7])
    input.poll(STEP)
    expect(input.isHeld('use')).toBe(true)
    expect(verbs).toEqual(['use', 'use'])
  })

  it('has the world wait when its battery is empty', () => {
    const { pad, input, verbs } = controls()
    pad([2])
    input.poll(STEP)
    window.dispatchEvent(new Event('gamepaddisconnected'))
    expect(verbs).toEqual(['use', 'back'])
    // Nothing slips out of the hands for that.
    pad([])
    input.poll(STEP)
    expect(input.isHeld('use')).toBe(true)
    pad([2])
    input.poll(STEP)
    pad([])
    input.poll(STEP)
    expect(input.isHeld('use')).toBe(false)
  })
})

describe('without holding anything down', () => {
  it('calls the whole herd with one short press', () => {
    const { key, input, verbs, frames } = controls()
    key('KeyX')
    key('KeyX', false)
    expect(verbs).toEqual(['call'])
    frames(0.45)
    expect(input.isHeld('call')).toBe(true)
    frames(0.3)
    expect(input.isHeld('call')).toBe(false)
  })

  it('runs until the next press or until one stands still, and glides after a jump', () => {
    const { key, input, frames } = controls()
    input.latch = true
    const tap = (code: string): void => {
      key(code)
      key(code, false)
    }
    key('KeyW')
    tap('ShiftLeft')
    frames(2)
    expect(input.isHeld('run')).toBe(true)
    tap('ShiftLeft')
    expect(input.isHeld('run')).toBe(false)
    tap('ShiftLeft')
    key('KeyW', false)
    frames(0.7)
    expect(input.isHeld('run')).toBe(false)
    expect(input.isHeld('jump')).toBe(false)
    tap('Space')
    frames(3)
    expect(input.isHeld('jump')).toBe(true)
  })

  it('looks through the spyglass with the keys that walk, until it is put away', () => {
    const { key, input, frames } = controls()
    input.latch = true
    key('KeyC')
    key('KeyC', false)
    key('ArrowRight')
    const seen = frames(0.5)
    expect(last(seen).moveX).toBe(0)
    expect(sum(seen, 'lookX')).toBeGreaterThan(0.4)
    key('KeyE')
    expect(input.isHeld('lens')).toBe(false)
    expect(input.poll(STEP).moveX).toBe(1)
  })
})

/** A thing that notes that it was taken. */
function thing(id: string, x: number, z: number, more: Partial<Reachable> = {}): Reachable & { taken: number } {
  const made: Reachable & { taken: number } = { id, touch: 'take', reach: 1.7, taken: 0, at: (out) => out.set(x, 0.6, z), open: () => true, begin: () => (made.taken++, null), ...more }
  return made
}

describe('hands', () => {
  let player: Player
  let hands: Hands
  let noted: Array<Record<string, unknown>>
  /** Walks along with the stick for so many ticks. */
  const go = (ticks: number, x = 0, z = 0): void => {
    for (let i = 0; i < ticks; i++) {
      hands.tick(STEP, x, z, player.yaw, true)
      player.tick({ x: hands.hauling ? 0 : x, z: hands.hauling ? 0 : z, run: false, jump: false, jumpHeld: false }, STEP)
    }
  }
  const quiet = { contact: () => {}, hear: () => {} }
  const lever = (): Haul => {
    const right = new THREE.Object3D()
    return new Haul({ id: 'gate', stance: () => ({ x: 0, z: 0, yaw: 0 }), right, effort: 'pull', value: 0, min: 0, max: 2, notches: [0, 1, 2], speed: 1, moved: (v) => void right.position.set(0, 1, -0.6 + 0.1 * v), way: () => [0, 1] }, quiet)
  }
  const jar = (z: number): Item => {
    const item = new Item({ id: 'jar', kind: 'jar', object: new THREE.Group(), carry: 'front', radius: 0.25, height: 0.5 }, { floorAt: () => 0, block: () => () => {} } as never, quiet)
    item.stand(new THREE.Vector3(0, 0, z), 0)
    return item
  }

  beforeEach(() => {
    player = new Player({ scene: new THREE.Scene(), solids: new SolidIndex(), heightAt: () => 0 } as never, { figure: TRAVELLER, mount: FIRST_MOUNT })
    player.place(0, 0, 0)
    noted = []
    hands = new Hands(player, (_, data) => noted.push(data))
  })

  it('take what one stands in front of', () => {
    const [left, right, behind] = [thing('left', -0.8, -1), thing('right', 0.8, -1), thing('behind', 0, 0.9)]
    for (const t of [behind, left, right]) hands.offer(t)
    for (const [yaw, meant] of [[-0.7, left], [0.7, right], [Math.PI, behind]] as const) {
      player.mover.yaw = yaw
      go(1)
      expect(hands.focus?.id).toBe(meant.id)
    }
  })

  it('let the camera decide between two things the body faces alike', () => {
    hands.offer(thing('left', -0.6, -1))
    hands.offer(thing('right', 0.6, -1))
    hands.tick(STEP, 0, 0, 0.6, true)
    expect(hands.focus?.id).toBe('right')
    hands.tick(STEP, 0, 0, 0, false)
    hands.tick(STEP, 0, 0, -0.6, true)
    expect(hands.focus?.id).toBe('left')
  })

  it('do not waver between two things that are equally near', () => {
    hands.offer(thing('a', -0.4, -1))
    hands.offer(thing('b', 0.4, -1))
    go(1)
    const first = hands.focus
    for (let i = 0; i < 60; i++) {
      player.mover.yaw = 0.05 * Math.sin(i)
      go(1)
      expect(hands.focus).toBe(first)
    }
  })

  it('never let an animal or a person get in the way of the work', () => {
    const beast = thing('beast', 0, -0.7, { priority: -0.35, touch: 'pat', reach: 1.35 })
    const work = thing('work', 0.5, -1.1)
    hands.offer(beast)
    hands.offer(work)
    go(1)
    expect(hands.focus).toBe(work)
  })

  it('leave alone what is closed, out of reach, above or below', () => {
    hands.offer(thing('closed', 0, -1, { open: () => false }))
    hands.offer(thing('far', 0, -1.9))
    hands.offer(thing('terrace', 0, -1, { at: (out) => out.set(0, 3, -1) }))
    hands.offer(thing('pit', 0, -1, { at: (out) => out.set(0, -2, -1) }))
    go(1)
    expect(hands.focus).toBeNull()
    expect(hands.ready).toBe(false)
  })

  it('with something in the arms only look for a place that takes it', () => {
    const load = jar(-0.9)
    let where = ''
    hands.offer(load)
    const other = thing('other', 0.2, -1)
    hands.offer(other)
    for (const [id, x, accepts] of [['wrong', 0, false], ['right', 0.7, true]] as const) hands.open(new Socket({ id, at: new THREE.Vector3(x, 0, -1), accepts: () => accepts, placed: () => (where = id) }))
    hands.focus = load
    go(1)
    hands.press()
    hands.lift()
    go(40)
    expect(hands.load?.id).toBe('jar')
    expect(hands.focus?.id).toBe('right')
    hands.press()
    hands.lift()
    go(40)
    expect(where).toBe('right')
    expect(other.taken).toBe(0)
  })

  it('take what comes into reach just after the press, and nothing long after', () => {
    for (const [ticks, taken] of [[7, 1], [14, 0]] as const) {
      const stone = thing('stone', 0, -10)
      const away = hands.offer(stone)
      player.place(0, 0, 0)
      while (hands.focus === null) go(1, 0, -1)
      const met = player.position.z
      player.place(0, 0, 0)
      while (player.position.z > met + (ticks * 3.4) / 60) go(1, 0, -1)
      expect(hands.focus).toBeNull()
      hands.press()
      hands.lift()
      go(30, 0, -1)
      expect(stone.taken, `${ticks} ticks early`).toBe(taken)
      away()
    }
  })

  it('wait a moment for the place when something is put down on the way to it', () => {
    let placed = false
    const load = jar(-0.9)
    hands.offer(load)
    hands.open(new Socket({ id: 'hollow', at: new THREE.Vector3(0, 0, -8), accepts: () => true, placed: () => (placed = true) }))
    go(1)
    hands.press()
    hands.lift()
    go(40)
    while (player.position.z > -8 + 1.9 + 0.2) go(1, 0, -1)
    hands.press()
    hands.lift()
    go(60, 0, -1)
    expect(placed).toBe(true)
    expect(noted.map((n) => n.do)).toEqual(['take', 'give'])
  })

  it('do not open for a finger that slips, and open for one that has gone', () => {
    const gate = lever()
    hands.offer(gate)
    go(1)
    hands.press()
    const haul = (ticks: number): void => {
      for (let i = 0; i < ticks; i++) {
        go(1, 0, 1)
        gate.tick(STEP)
      }
    }
    haul(25)
    const before = gate.value
    expect(before).toBeGreaterThan(0.2)
    hands.lift()
    haul(6)
    expect(hands.hauling).toBe(true)
    // A hand that has slipped does not pull on: the gate goes where it would go without it.
    expect(gate.value).toBeLessThan(before)
    expect(gate.value).toBeGreaterThan(before - 0.12)
    hands.press()
    haul(20)
    expect(gate.value).toBeGreaterThan(before)
    hands.lift()
    haul(8)
    expect(hands.hauling).toBe(false)
    expect(noted).toHaveLength(1)
  })

  it('do not put down at once what a bouncing finger has just picked up', () => {
    hands.offer(jar(-0.9))
    go(1)
    for (let i = 0; i < 2; i++) {
      hands.press()
      hands.lift()
      go(4)
    }
    go(60)
    expect(hands.load?.id).toBe('jar')
  })

  it('hold on until the next press for people who would rather not keep a key down', () => {
    const gate = lever()
    hands.offer(gate)
    hands.latch = true
    go(1)
    hands.press()
    hands.lift()
    for (let i = 0; i < 150; i++) {
      go(1)
      gate.tick(STEP)
    }
    // Without a direction they haul to the next notch by themselves.
    expect(gate.value).toBe(1)
    expect(hands.hauling).toBe(true)
    hands.press()
    expect(hands.hauling).toBe(false)
  })

  /** Time passes for the hands and for what they hold; `z` is where the stick points. */
  const pass = (gate: Haul, seconds: number, z = 0): void => {
    for (let i = 0; i < Math.round(seconds / STEP); i++) {
      go(1, 0, z)
      gate.tick(STEP)
    }
  }
  const tap = (gate: Haul): void => {
    hands.press()
    pass(gate, 0.1)
    hands.lift()
  }

  it('haul something heavy to its next resting place with a tap, and open by themselves', () => {
    const gate = lever()
    hands.offer(gate)
    for (const notch of [1, 2, 0]) {
      pass(gate, 0.3)
      tap(gate)
      expect(hands.hauling).toBe(true)
      pass(gate, 3)
      expect(gate.value).toBe(notch)
      expect(hands.hauling).toBe(false)
    }
  })

  it('go on with it when somebody taps again and again, and open for a longer press', () => {
    const gate = lever()
    hands.offer(gate)
    go(1)
    for (let i = 0; i < 3; i++) {
      tap(gate)
      pass(gate, 0.15)
    }
    pass(gate, 1.6)
    expect(gate.value).toBe(1)
    pass(gate, 0.6)
    expect(hands.hauling).toBe(false)
    tap(gate)
    pass(gate, 0.4)
    expect(gate.value).toBeGreaterThan(1)
    hands.press()
    pass(gate, 0.5)
    hands.lift()
    pass(gate, 0.2)
    expect(hands.hauling).toBe(false)
  })

  it('leave the way to the stick after a tap, and let go of what does not move so that nobody is stuck to it', () => {
    const gate = lever()
    hands.offer(gate)
    go(1)
    tap(gate)
    pass(gate, 2, 1)
    // Past the first resting place, because somebody pulls.
    expect(gate.value).toBeGreaterThan(1.5)
    pass(gate, 1.5, 1)
    expect(gate.value).toBe(2)
    expect(hands.hauling).toBe(false)
    const { z } = player.position
    pass(gate, 0.5, 1)
    expect(player.position.z).toBeGreaterThan(z + 0.5)
  })

  it('show the key again to somebody who has only touched something heavy', () => {
    const gate = lever()
    hands.offer(gate)
    go(1)
    hands.press()
    pass(gate, 0.5)
    hands.lift()
    pass(gate, 0.3)
    expect([hands.hauling, hands.knows('haul')]).toEqual([false, false])
    tap(gate)
    pass(gate, 0.2)
    expect(hands.knows('haul')).toBe(true)
  })

  it('understand which thing a tap is meant for, and when it is a way to go', () => {
    const [near, wide] = [thing('near', 0, -1), thing('wide', 1.3, -0.6)]
    hands.offer(near)
    hands.offer(wide)
    go(1)
    const eye = new THREE.Vector3(0.4, 2.8, 6)
    const through = (x: number, y: number, z: number): THREE.Ray => new THREE.Ray(eye, new THREE.Vector3(x, y, z).sub(eye).normalize())
    expect(hands.focus).toBe(near)
    expect(hands.tap(through(4, 0, -6))).toBe(false)
    expect(hands.tap(through(1.4, 0.4, -0.7))).toBe(true)
    expect([near.taken, wide.taken]).toEqual([0, 1])
  })

  it('carry what they hold wherever the next tap leads, and lay it down when the tap is on oneself', () => {
    const load = jar(-0.9)
    hands.offer(load)
    go(1)
    const eye = new THREE.Vector3(0.4, 2.8, 6)
    const through = (x: number, y: number, z: number): THREE.Ray => new THREE.Ray(eye, new THREE.Vector3(x, y, z).sub(eye).normalize())
    expect(hands.tap(through(0, 0.3, -0.9))).toBe(true)
    go(60)
    for (const way of [through(2, 0, -9), through(0, 0, 0.8), through(0.9, 0, 0), through(-0.8, 0, -0.6)]) expect(hands.tap(way)).toBe(false)
    expect(hands.load).toBe(load)
    expect(hands.tap(through(0.1, 1.1, 0))).toBe(true)
    go(60)
    expect(hands.load).toBeNull()
  })

  it('haul with a tap on the thing as with a short press, and open at once for a way that leads elsewhere', () => {
    const gate = lever()
    hands.offer(gate)
    const eye = new THREE.Vector3(0.4, 2.8, 6)
    const through = (x: number, y: number, z: number): THREE.Ray => new THREE.Ray(eye, new THREE.Vector3(x, y, z).sub(eye).normalize())
    pass(gate, 0.5)
    expect(hands.tap(through(0, 1, -0.6))).toBe(true)
    pass(gate, 0.6)
    // Once more on the same thing changes nothing.
    expect(hands.tap(through(0, 1, -0.6))).toBe(true)
    pass(gate, 2)
    expect([gate.value, hands.hauling]).toEqual([1, false])
    expect(hands.tap(through(0, 1, -0.6))).toBe(true)
    pass(gate, 0.6)
    expect(hands.tap(through(6, 0, -6))).toBe(false)
    expect(hands.hauling).toBe(false)
  })

  it('keep a strap without a key held down, use it with every press or tap, and open for whoever pulls back', () => {
    let pressed = 0
    const strap = new Strap({ id: 'strap', at: (out) => out.set(0.3, 1, -0.4), stance: () => ({ x: 0, z: 0, yaw: 0 }), pressed: () => void pressed++ }, quiet)
    hands.offer(strap)
    const press = (): void => {
      hands.press()
      go(6)
      hands.lift()
      go(24)
    }
    const eye = new THREE.Vector3(0.4, 2.8, 6)
    const through = (x: number, y: number, z: number): THREE.Ray => new THREE.Ray(eye, new THREE.Vector3(x, y, z).sub(eye).normalize())
    go(1)
    press()
    expect([hands.hauling, hands.knows('lead'), hands.knows('haul'), pressed]).toEqual([true, true, false, 0])
    go(300)
    press()
    press()
    // Who is led does not steer; and a finger that bounces does not undo what it has just done.
    go(60, 1, -0.2)
    hands.press()
    hands.lift()
    hands.press()
    hands.lift()
    go(30)
    expect([hands.hauling, pressed]).toEqual([true, 3])
    expect(hands.tap(through(5, 0, -9))).toBe(true)
    expect([hands.hauling, pressed]).toEqual([true, 4])
    go(60, 0, 1)
    expect([hands.hauling, strap.holder]).toEqual([false, null])
    expect(noted.at(-1)).toMatchObject({ do: 'lead', id: 'strap' })
    player.place(0, 0, 0)
    go(1)
    press()
    expect(hands.hauling).toBe(true)
    expect(hands.tap(through(0.3, 1, -0.4))).toBe(true)
    expect([hands.hauling, pressed]).toEqual([false, 4])
  })

  it('know where to go for what a tap out of reach is meant for', () => {
    hands.offer(thing('jar', 0, -8))
    const eye = new THREE.Vector3(0.4, 2.8, 6)
    const through = (x: number, y: number, z: number): THREE.Ray => new THREE.Ray(eye, new THREE.Vector3(x, y, z).sub(eye).normalize())
    const met = hands.find('jar') as Reachable
    const jar = through(0.3, met.at(new THREE.Vector3()).y, -8)
    expect(hands.tap(jar)).toBe(false)
    expect(hands.aim(jar, 40)).toMatchObject({ x: 0, z: -8 })
    // Near enough for the hands, and not further than that.
    expect(hands.aim(jar, 40)?.near).toBeLessThan(met.reach)
    // A wall stands before it, or it is meant for the ground.
    expect(hands.aim(jar, 10)).toBeNull()
    expect(hands.aim(through(3, 0, -8), 40)).toBeNull()
  })
})
