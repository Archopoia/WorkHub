import { flat, lean, openScene, unseenGame } from './fixtures/game'
import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { TRAVELLER } from '@/engine/figure/look'
import { SINK } from '@/engine/player/Mover'
import { STAKE_TOP } from '@/game/hands/Rope'
import { atmosphereOf, facing } from '@/world/atmosphere'

const name = (id: string) => ({ en: id, fr: id })
const thing = (x: number, y: number, z: number): THREE.Object3D => {
  const o = new THREE.Object3D()
  o.position.set(x, y, z)
  return o
}

describe('Sitting down', () => {
  it('takes the key, and the next step gets up', async () => {
    const game = unseenGame()
    game.arrive(0, 1.2, 0)
    const { ctx } = openScene(game)
    const told: string[] = []
    const seat = ctx.seat({ id: 'wall', x: 0, z: 0, yaw: Math.PI, taken: () => told.push('sat'), left: () => told.push('up') })
    await game.run(0.3)
    expect(game.hands.focus?.id).toBe('wall')
    game.input.press('use')
    await game.run(1)
    game.input.press('use', false)
    expect(seat.taken).toBe(true)
    expect(flat(game.player.position, { x: 0, z: 0 })).toBeLessThan(0.05)
    expect(Math.abs(game.player.yaw)).toBeCloseTo(Math.PI, 1)
    await game.run(2)
    expect(told).toEqual(['sat'])
    await lean(game, 0, 1, 1)
    expect(told).toEqual(['sat', 'up'])
    expect(game.player.position.z).toBeGreaterThan(1)
  })

  it('happens by itself where a place wants it, never on the way past', async () => {
    const game = unseenGame()
    game.arrive(0, 8, 0)
    const { ctx } = openScene(game)
    const seat = ctx.seat({ id: 'rug', x: 0, z: 0, high: 0.1, linger: 1 })
    await lean(game, 0, -1, 4)
    expect(seat.taken).toBe(false)
    void game.walkTo(0.4, 0.5)
    await game.run(6)
    expect(seat.taken).toBe(true)
  })

  it('lasts as long as the place needs, and ends with the scene', async () => {
    const game = unseenGame()
    game.arrive(0, 1, 0)
    let free = false
    const { ctx, scene } = openScene(game)
    const seat = ctx.seat({ id: 'stool', x: 0, z: 0, free: () => free })
    seat.take()
    await lean(game, 0, 1, 1)
    expect(seat.taken).toBe(true)
    free = true
    await lean(game, 0, 1, 0.5)
    expect(seat.taken).toBe(false)
    seat.take()
    game.lower(scene)
    expect(game.player.aboard).toBe(false)
  })
})

describe('Being carried', () => {
  it('goes where the thing goes, traveller, people and animals alike', async () => {
    const game = unseenGame()
    game.arrive(0, 2, 0)
    const { ctx } = openScene(game)
    const raft = thing(0, 0, 0)
    game.world.scene.add(raft)
    const who = ctx.cast({ id: 'cork', name: name('Cork'), look: TRAVELLER, x: 2, z: 1 })
    game.herd.present = true
    game.herd.gather()
    const beast = game.herd.beasts[0]!
    game.player.board(raft, {})
    who.board(raft)
    game.herd.board(beast, raft)
    let there = false
    void ctx.ferry(raft, [[0, 2, -6], [4, 2, -12], [10, 0.5, -12]], 5).then(() => void (there = true))
    await game.run(2.5)
    expect(raft.position.y).toBeGreaterThan(1)
    for (const p of [game.player.position, who.position, beast.position]) expect(p.distanceTo(raft.position)).toBeLessThan(0.6)
    expect(there).toBe(false)
    await game.run(2.7)
    expect(there).toBe(true)
    expect(flat(raft.position, { x: 10, z: -12 })).toBeLessThan(0.01)
    // It looks where it has gone, along +x.
    expect(raft.rotation.y).toBeCloseTo(-Math.PI / 2, 1)
    game.player.board(null)
    game.herd.board(beast, null)
    who.board(null)
    await game.run(1)
    expect(game.player.position.y).toBeCloseTo(0, 2)
    expect(who.aboard).toBe(false)
    expect(beast.carrier).toBe(null)
  })

  it('a throw goes up by its own strength and comes down again', async () => {
    const game = unseenGame()
    game.arrive(0, 0, 0)
    game.player.toss(9)
    let top = 0
    for (let i = 0; i < 20; i++) {
      await game.run(0.1)
      top = Math.max(top, game.player.position.y)
    }
    expect(top).toBeGreaterThan(2)
    expect(top).toBeLessThan(2.5)
    expect(game.player.position.y).toBe(0)
  })
})

describe('Warm air', () => {
  it('lifts a spread cloak, leaves a jump alone, and ends at its top', async () => {
    const game = unseenGame()
    game.arrive(0, 0, 0)
    const { ctx, scene } = openScene(game)
    ctx.updraft({ x: 0, z: 0, radius: 6, top: 14, rise: 3 })
    game.input.press('jump')
    await game.run(0.2)
    game.input.press('jump', false)
    await game.run(1.5)
    expect(game.player.position.y).toBe(0)
    game.input.press('jump')
    await game.run(9)
    // Who does not steer hangs in it like a lantern, a little below its top.
    const { position } = game.player
    expect(position.y).toBeGreaterThan(10)
    expect(position.y).toBeLessThan(14)
    expect(flat(position, { x: 0, z: 0 })).toBeLessThan(4)
    game.lower(scene)
    const before = position.y
    await game.run(1)
    expect(before - position.y).toBeGreaterThan(SINK * 0.6)
    game.input.press('jump', false)
  })
})

describe('The herd', () => {
  it('stays where it is kept, whatever one whistles', async () => {
    const game = unseenGame()
    game.arrive(0, 0, 0)
    const { ctx } = openScene(game)
    let kept = true
    const pen = ctx.fold({ id: 'pen', x: 3, z: 0, radius: 2, manner: 'rest', keeps: () => kept })
    const [a, b] = game.herd.beasts as [never, never]
    game.herd.send(a, pen)
    game.herd.send(b, pen)
    await game.run(4)
    expect(pen.beasts.length).toBe(2)
    game.herd.call()
    await game.run(1)
    expect(pen.beasts.length).toBe(2)
    kept = false
    game.herd.call()
    expect(pen.beasts.length).toBe(0)
  })

  it('walks one behind the other where a place is narrow', async () => {
    const game = unseenGame()
    game.arrive(0, 0, 0)
    game.herd.present = true
    game.herd.gather()
    game.herd.inFile = true
    await lean(game, 0, -1, 9)
    const { position } = game.player
    for (const beast of game.herd.beasts) {
      expect(Math.abs(beast.position.x - position.x)).toBeLessThan(0.8)
      expect(beast.position.z - position.z).toBeGreaterThan(1.5)
    }
    const gaps = game.herd.beasts.map((b) => b.position.z).sort((x, y) => x - y)
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]! - gaps[i - 1]!).toBeGreaterThan(0.8)
  })
})

describe('A strap', () => {
  it('stays in the hand, leaves the key for something else, and goes when one pulls back', async () => {
    const game = unseenGame()
    game.arrive(0, 1, 0)
    const { ctx } = openScene(game)
    const told: string[] = []
    let z = 0
    const strap = ctx.strap({
      id: 'strap',
      at: (out) => out.set(0, 1, z - 0.6),
      stance: () => ({ x: 0, z, yaw: 0 }),
      pressed: () => told.push('lamp'),
      taken: () => told.push('taken'),
      left: () => told.push('left'),
    })
    const stop = ctx.onTick((dt) => {
      if (strap.holder) z -= 1.2 * dt
    })
    await game.run(0.2)
    game.input.press('use')
    await game.run(0.1)
    game.input.press('use', false)
    await game.run(3)
    expect(told).toEqual(['taken'])
    expect(game.player.position.z).toBeLessThan(-2.5)
    for (let i = 0; i < 2; i++) {
      game.input.press('use')
      await game.run(0.15)
      game.input.press('use', false)
      await game.run(0.6)
    }
    expect(told).toEqual(['taken', 'lamp', 'lamp'])
    await lean(game, 1, 0, 1)
    expect(strap.holder).toBe(game.player)
    await lean(game, 0, 1, 1)
    expect(strap.holder).toBe(null)
    expect(told[told.length - 1]).toBe('left')
    stop()
  })
})

describe('Ropes with somebody at the other end', () => {
  it('are declined, kept, hung and drawn straight', async () => {
    const game = unseenGame()
    game.arrive(0, 0, 0)
    const { ctx } = openScene(game)
    let willing = false
    const told: string[] = []
    const coil = ctx.coil({ id: 'bed', color: 'crimson', x: 0, z: 0, count: 1, hang: 1.2, accepts: () => true })
    const post = ctx.post({ id: 'nest', x: 0, z: -12, y: 4, declines: () => !willing, declined: () => told.push('no'), keeps: () => true })
    coil.begin(game.player)
    const rope = coil.ropes[0]!
    post.receive(rope, game.player)
    expect(told).toEqual(['no'])
    expect(coil.tied).toEqual([])
    willing = true
    post.receive(rope, game.player)
    expect(coil.tied).toEqual(['nest'])
    // Nobody can take it away again.
    expect(rope.open()).toBe(false)
    await game.run(1.5)
    const middle = rope.along(0.5, new THREE.Vector3())
    const straight = (STAKE_TOP + 4) / 2
    expect(straight - middle.y).toBeGreaterThan(1.1)
    rope.hang(0, 0.5)
    await game.run(1)
    expect(straight - rope.along(0.5, new THREE.Vector3()).y).toBeLessThan(0.4)
    expect(rope.along(1, new THREE.Vector3()).distanceTo(post.spec.at)).toBeLessThan(0.05)
  })
})

describe('People', () => {
  it('can be asked while they work, and let a thing answer for them', async () => {
    const game = unseenGame()
    game.arrive(0, 0, 0)
    const { ctx } = openScene(game)
    const who = ctx.cast({ id: 'lid', name: name('Lid'), look: TRAVELLER, x: 0, z: -1.2, face: [0, 0] })
    await game.run(0.2)
    who.hold = { x: 0, z: -1.2, yaw: Math.PI }
    let asked = 0
    const stop = ctx.ask(who, { asked: () => (asked++, null) })
    await game.run(0.2)
    expect(game.hands.focus).toBe(null)
    stop()
    ctx.ask(who, { busy: true, asked: () => (asked++, null) })
    await game.run(0.2)
    game.input.press('use')
    await game.run(0.3)
    game.input.press('use', false)
    expect(asked).toBe(1)
  })

  it('are sent to their places without the traveller', async () => {
    const game = unseenGame()
    game.arrive(0, 20, 0)
    const { ctx } = openScene(game)
    const who = ctx.cast({ id: 'hook', name: name('Hook'), look: TRAVELLER, x: 0, z: 0 })
    ctx.companion(who)
    const watch = ctx.watch({ id: 'rope', x: 6, z: 0, spots: [{ x: 6, z: 0.5, face: [6, -2] }] })
    ctx.send(who, watch)
    await game.run(8)
    expect(flat(who.position, { x: 6, z: 0.5 })).toBeLessThan(0.4)
    expect(watch.people).toContain(who)
    ctx.send(who, null)
    expect(watch.people).not.toContain(who)
  })
})

describe('What a place knows of the feet', () => {
  it('is how far they went, how fast while they moved, and how often they stopped', async () => {
    const game = unseenGame()
    game.arrive(0, 0, 0)
    const { ctx } = openScene(game)
    const track = ctx.track()
    expect(track.pace).toBe(null)
    await lean(game, 0, -1, 2)
    await game.run(1)
    await lean(game, 1, 0, 2)
    await game.run(3)
    expect(track.stops).toBe(2)
    expect(track.walked).toBeGreaterThan(11)
    expect(track.walked).toBeLessThan(15)
    expect(track.straight).toBeLessThan(track.walked * 0.8)
    expect(track.pace!).toBeGreaterThan(2.6)
    expect(track.pace!).toBeLessThan(3.5)
    track.begin()
    expect([track.walked, track.moving, track.stops, track.straight]).toEqual([0, 0, 0, 0])
  })
})

describe('The air of a scene', () => {
  it('has its own time of day, and gives the old one back', async () => {
    const game = unseenGame()
    game.arrive(0, 0, 0)
    const light = (): number => (game as unknown as { air: { night: number } }).air.night
    const { ctx, scene } = openScene(game)
    expect(light()).toBe(0)
    ctx.hour(3, 2)
    ctx.dust(0.6)
    await game.run(2.2)
    expect(light()).toBe(atmosphereOf('night', null).night)
    expect(game.storm).toBe(0.6)
    game.lower(scene)
    await game.run(9)
    expect(light()).toBe(facing(atmosphereOf('noon', null), 0).night)
    expect(game.storm).toBe(0)
  })

  it('looks where something moves', async () => {
    const game = unseenGame()
    game.arrive(0, 0, 0)
    const { ctx } = openScene(game)
    const to = new THREE.Vector3(5, 0, -20)
    ctx.vista({ x: 0, z: 0, half: [3, 3], to: () => to })
    await game.run(0.2)
    expect(game.rig.outlook?.to.x).toBe(5)
    to.x = 9
    await game.run(0.1)
    expect(game.rig.outlook?.to.x).toBe(9)
  })
})
