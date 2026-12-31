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

const STEP = 1 / 60
const WIDE = { left: 0, top: 0, right: 844, bottom: 390, width: 844, height: 390 }

/** Everything a hand can do to a keyboard, a mouse, a glass or a gamepad, sent as the browser would send it. */
function controls(): {
  input: Input
  verbs: Verb[]
  taps: Array<[number, number]>
  key(code: string, down?: boolean, more?: object): Event
  pointer(type: 'down' | 'move' | 'up' | 'cancel', x: number, y: number, more?: object): void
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
    wheel: (deltaY) => void send(surface, 'wheel', { deltaY }),
    pad: (buttons, axes = [0, 0, 0, 0], more = {}) => {
      pads = [null, { connected: true, mapping: 'standard', axes, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: buttons.includes(i) })), ...more }]
    },
    frames: (seconds, rate = 60) =>
      Array.from({ length: Math.round(seconds * rate) }, () => {
        const frame = input.poll(1 / rate)
        input.endFrame()
        return frame
      }),
  }
}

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
  it('hears nothing meanwhile, and nothing goes on afterwards that was held before', () => {
    const { key, pointer, pad, input, verbs, frames } = controls()
    key('KeyW')
    input.press('use')
    pointer('down', 60, 200)
    pointer('move', 60, 120)
    input.enabled = false
    key('KeyQ')
    key('Escape')
    pad([0])
    expect(last(frames(0.2))).toMatchObject({ moveX: 0, moveY: 0, lookX: 0 })
    expect(verbs).toEqual(['use'])
    input.enabled = true
    expect(input.isHeld('use')).toBe(false)
    // The button that chose "go on" is still down: that is no jump.
    expect(last(frames(0.2))).toMatchObject({ moveX: 0, moveY: 0 })
    expect(verbs).toEqual(['use'])
    pad([])
    frames(0.1)
    pad([0])
    frames(0.1)
    expect(verbs).toEqual(['use', 'jump'])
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

  it('takes a short touch for a tap, and neither a long one nor a slide', () => {
    const { pointer, taps, frames } = controls()
    pointer('down', 600, 200)
    pointer('move', 606, 204)
    pointer('up', 606, 204)
    pointer('down', 600, 200)
    frames(0.7)
    pointer('up', 600, 200)
    pointer('down', 600, 200)
    pointer('move', 640, 200)
    pointer('up', 640, 200)
    expect(taps).toEqual([[606, 204]])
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
    const gate = new Haul({ id: 'gate', stance: () => ({ x: 0, z: 0, yaw: 0 }), right: new THREE.Object3D(), effort: 'pull', value: 0, min: 0, max: 2, notches: [0, 1, 2], speed: 1, moved: () => {}, way: () => [0, 1] }, quiet)
    gate.spec.right.position.set(0, 1, -0.6)
    return gate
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

  it('still hold after a pause what they held before, until the next press comes up again', () => {
    const gate = lever()
    hands.offer(gate)
    const pull = (ticks: number, z = 0): void => {
      for (let i = 0; i < ticks; i++) {
        go(1, 0, z)
        gate.tick(STEP)
      }
    }
    go(1)
    hands.press()
    pull(60, 1)
    const half = gate.value
    expect(half).toBeGreaterThan(0.2)
    expect(half).toBeLessThan(1)
    // The page opens; the key comes up behind it.
    hands.stay()
    hands.lift()
    pull(20, 1)
    expect(hands.hauling).toBe(true)
    expect(gate.value).toBeGreaterThan(half)
    pull(120)
    expect(hands.hauling).toBe(true)
    // Nobody has asked for more: it rests at its notch and does not go on by itself.
    expect(gate.value).toBeCloseTo(1)
    hands.press()
    go(10)
    expect(hands.hauling).toBe(true)
    hands.lift()
    go(10)
    expect(hands.hauling).toBe(false)
    // Whoever plays with taps lets go with a tap.
    go(30)
    hands.press()
    go(10)
    hands.stay()
    hands.lift()
    go(30)
    const eye = new THREE.Vector3(0.4, 2.8, 6)
    hands.tap(new THREE.Ray(eye, new THREE.Vector3(6, 0, -6).sub(eye).normalize()))
    expect(hands.hauling).toBe(false)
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

  it('keep a heavy thing after a tap until the next one, or until one goes somewhere else', () => {
    const gate = lever()
    hands.offer(gate)
    const eye = new THREE.Vector3(0.4, 2.8, 6)
    const through = (x: number, y: number, z: number): THREE.Ray => new THREE.Ray(eye, new THREE.Vector3(x, y, z).sub(eye).normalize())
    for (const [second, meant] of [[through(0, 1, -0.6), true], [through(6, 0, -6), false]] as const) {
      go(30)
      expect(hands.tap(through(0, 1, -0.6))).toBe(true)
      go(60)
      expect(hands.hauling).toBe(true)
      expect(hands.tap(second)).toBe(meant)
      expect(hands.hauling).toBe(false)
    }
  })
})
