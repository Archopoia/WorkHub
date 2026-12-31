import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createRng } from '@/core/rng'
import { said } from '@/core/schema'
import { checkWords } from '@/hiring/guards'
import { FRONT_IDS } from '@/hiring/model'
import { drawAtlas, type Atlas } from '@/quests/atlas'
import { catalogue } from '@/quests/catalogue'
import { DOMAIN_IDS } from '@/science/taxonomy'
import { armId, ARMS, LAND, SPOTS } from '@/world/land'
import { Ground, onBall } from '@/ui/globe/ball'
import { openJobs } from '@/ui/globe/dev-jobs'
import { FRONT_DRAWINGS } from '@/ui/globe/draw/fronts'
import { LANDMARK_DRAWINGS } from '@/ui/globe/draw/landmarks'
import { PLACE_DRAWINGS } from '@/ui/globe/draw/places'
import { PLANT_DRAWINGS } from '@/ui/globe/draw/plants'
import { traceDunes } from '@/ui/globe/dunes'
import { levelsOf, running, runOf, WAKE, waking } from '@/ui/globe/flow'
import { AT_REST, facing, framed, nearestZoom, nextZoom, seenAt, within } from '@/ui/globe/frame'
import { Globe } from '@/ui/globe/Globe'
import { inLines, MOST, placeNames, type Box } from '@/ui/globe/labels'
import { HUB, LANDMARKS, openness, PLACE_NAMES } from '@/ui/globe/map'
import { Motion } from '@/ui/globe/motion'
import { T } from '@/ui/globe/names'
import { leanAt, placed, thingsOf, type Target } from '@/ui/globe/paint/things'
import { PAINT, REGIONS } from '@/ui/globe/palette'
import { Paper } from '@/ui/globe/paper'
import { buildScene, greenAt, levelFor, type Scene } from '@/ui/globe/scene'
import { Sprites } from '@/ui/globe/sprites'
import { Stage, type Offered } from '@/ui/globe/stage'
import { after, by, from, hub, kept, lying, pulled, rows, type Triple, type Turn } from '@/ui/globe/turn'
import { settle } from '@/ui/globe/village'
import { faults, textsIn } from './fixtures/wording'

// Whether somebody wants less movement is a question to a real browser.
vi.mock('@/ui/hooks', async (original) => ({ ...(await original<typeof import('@/ui/hooks')>()), useCalm: () => false }))

const DEGREE = Math.PI / 180
const rng = createRng('looking at the land from above')
const somehow = (most: number): Triple => [rng.range(-most, most), rng.range(-most, most), rng.range(-most, most)]

const atlasOf = (jobs: readonly Offered[]): Atlas => drawAtlas(jobs.map(({ job }) => ({ id: job.id, needs: job.needs, stops: job.quest.stops })))
const JOBS = openJobs(200)
const ATLAS = atlasOf(JOBS)
const FEW = JOBS.slice(0, 14)
const ATLAS_OF_FEW = atlasOf(FEW)

/** Every number that a canvas was handed and that is none. One of them is enough to tear a hole into the picture. */
const torn: string[] = []

/** A browser without a screen: canvases that keep nothing, and a clock that is wound by hand and shows a picture only when somebody has asked for one. */
const clock = {
  now: 1000,
  asked: null as FrameRequestCallback | null,
  /** Lets time pass, sixty pictures a second. Says how many of them somebody wanted. */
  run(seconds: number): number {
    let wanted = 0
    for (let k = Math.round(seconds * 60); k > 0; k--) {
      this.now += 1000 / 60
      const show = this.asked
      this.asked = null
      if (!show) continue
      show(this.now)
      wanted++
    }
    return wanted
  },
}

let scene: Scene

beforeAll(() => {
  const pen = new Proxy({}, {
    get: (_, name) => (...told: unknown[]): void => {
      if (told.some((v) => typeof v === 'number' && !Number.isFinite(v))) torn.push(`${String(name)}(${told.join(', ')})`)
    },
    set: () => true,
  })
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) })
  vi.stubGlobal('Path2D', function () { return pen })
  vi.stubGlobal('requestAnimationFrame', (show: FrameRequestCallback) => {
    clock.asked = show
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', () => {
    clock.asked = null
  })
  scene = buildScene()
})

/** Metres from a place to the nearest water, found by asking every single stretch. */
const STRETCHES = ARMS.flatMap(({ points }) => points.slice(1).map((b, i) => [points[i] ?? b, b] as const))
const toWater = (x: number, z: number): number => Math.min(...STRETCHES.map(([[ax, az], [bx, bz]]) => {
  const [dx, dz] = [bx - ax, bz - az]
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
  return Math.hypot(x - ax - dx * t, z - az - dz * t)
}))

/** Where a point of the ground lies on the map, read back from the ball as it lies when nothing is turned. */
function onTheMap(): (i: number) => readonly [x: number, z: number] {
  const upright = new Ground()
  scene.ground.look({ x: 0, y: 0, r: 1, turn: [0, 0, 0, 1] })
  const { seen } = scene.ground
  expect(upright.size).toBe(0)
  const metre = 745 / (62 * DEGREE)
  return (i) => {
    const [x, y, z] = [seen[i * 3] ?? 0, -(seen[i * 3 + 1] ?? 0), seen[i * 3 + 2] ?? 0]
    const [far, bearing] = [Math.atan2(Math.hypot(x, y), z) * metre, Math.atan2(x, y)]
    return [Math.sin(bearing) * far, -Math.cos(bearing) * far]
  }
}

describe('the ball', () => {
  /** A rotation as nine numbers, by the formula of Rodrigues, without any quaternion. */
  const matrix = ([x, y, z]: Triple): number[][] => {
    const angle = Math.hypot(x, y, z)
    const [u, v, w] = angle > 0 ? [x / angle, y / angle, z / angle] : [0, 0, 1]
    const [c, s, t] = [Math.cos(angle), Math.sin(angle), 1 - Math.cos(angle)]
    return [[t * u * u + c, t * u * v - s * w, t * u * w + s * v], [t * u * v + s * w, t * v * v + c, t * v * w - s * u], [t * u * w - s * v, t * v * w + s * u, t * w * w + c]]
  }
  const times = (a: number[][], b: number[][]): number[][] => a.map((row) => [0, 1, 2].map((j) => row.reduce((sum, v, k) => sum + v * (b[k]?.[j] ?? 0), 0)))
  const close = (a: Iterable<number>, b: Iterable<number>, digits = 9): void => {
    const [one, other] = [[...a], [...b]]
    expect(one.length).toBe(other.length)
    for (const [i, v] of one.entries()) expect(v).toBeCloseTo(other[i] ?? Number.NaN, digits)
  }

  it('turns as rotations do that are worked out in another way', () => {
    for (let n = 0; n < 200; n++) {
      const [a, b] = [somehow(2), somehow(2)]
      close(rows(after(by(a), by(b))), times(matrix(a), matrix(b)).flat())
      const m = rows(by(a))
      close(hub(by(a)), [m[2] ?? 0, m[5] ?? 0, m[8] ?? 0])
    }
  })

  it('finds the short way from one turn to another', () => {
    for (let n = 0; n < 200; n++) {
      const [a, b] = [by(somehow(3)), by(somehow(3))]
      const way = from(a, b)
      expect(Math.hypot(...way)).toBeLessThanOrEqual(Math.PI + 1e-9)
      close(rows(after(by(way), a)), rows(b))
    }
  })

  it('carries what lies under a finger along with it', () => {
    for (let n = 0; n < 200; n++) {
      const spot = (): readonly [number, number] => {
        const [a, r] = [rng.range(0, Math.PI * 2), 0.65 * Math.sqrt(rng.next())]
        return [Math.cos(a) * r, Math.sin(a) * r]
      }
      const [[ax, ay], b] = [spot(), spot()]
      const m = rows(pulled([ax, ay], b))
      const touched = [ax, ay, Math.sqrt(1 - ax * ax - ay * ay)]
      const now = [0, 3].map((row) => touched.reduce((sum, v, k) => sum + v * (m[row + k] ?? 0), 0))
      close(now, b)
    }
  })

  it('never shows its empty side, however hard and however long somebody pulls', () => {
    const away = (turn: Turn): number => Math.acos(Math.min(1, hub(turn)[2])) / DEGREE
    for (let n = 0; n < 200; n++) {
      const turn = by(somehow(3))
      expect(away(within(turn))).toBeLessThanOrEqual(42)
      if (away(turn) < 24) expect(within(turn)).toEqual(turn)
      expect(away(kept(turn, 0.2, 0.2))).toBeLessThanOrEqual(0.2 / DEGREE + 1e-6)
    }
    const step = by([0.05, 0.02, 0])
    let turn = AT_REST
    for (let n = 0; n < 1000; n++) turn = within(after(step, turn))
    expect(away(turn)).toBeGreaterThan(30)
    expect(away(turn)).toBeLessThanOrEqual(42)
  })

  it('keeps every direction and every distance from the hub, and lays the springs close to its rim', () => {
    for (const { x, z, kind } of SPOTS) {
      if (kind === 'hub') continue
      const [bx, by_, bz] = onBall(x, z)
      expect(Math.atan2(bx, by_)).toBeCloseTo(Math.atan2(x, -z), 9)
      const angle = Math.acos(bz) / DEGREE
      expect(angle).toBeCloseTo((Math.hypot(x, z) * 62) / 745, 6)
      if (kind === 'spring') expect(Math.abs(angle - 62)).toBeLessThan(4)
    }
    // North is up, and a place in the east lies on the right.
    const view = framed(1200, 800, 1, lying(0, 0))
    expect(seenAt(view, [0, -300])[1]).toBeLessThan(view.y)
    expect(seenAt(view, [300, 0])[0]).toBeGreaterThan(view.x)
  })
})

describe('how it moves', () => {
  it('arrives at the same moment on slow and on fast computers, and never swings over', () => {
    const start = by([0.2, 0.1, 0])
    const aim = after(by([0.3, -0.6, 0.4]), start)
    const [slow, fast] = [new Motion(start, 1, aim, 1.44), new Motion(start, 1, aim, 1.44)]
    let before = slow.left
    for (let tenth = 0; tenth < 12; tenth++) {
      for (let k = 0; k < 2; k++) slow.step(1 / 20)
      for (let k = 0; k < 24; k++) fast.step(1 / 240)
      expect(slow.left).toBeCloseTo(fast.left, 6)
      expect(slow.left).toBeLessThan(before)
      before = slow.left
    }
  })

  it('rolls on a little when it is let go, and then stops for good', () => {
    const ball = new Motion(AT_REST, 1)
    ball.release([0, 0, 2], within)
    let steps = 1
    while (ball.step(1 / 60)) steps++
    expect(steps).toBeLessThan(60 * 3)
    // Two radians a second, taken up by a spring of 0.21 seconds.
    expect(from(AT_REST, ball.turn)[2]).toBeCloseTo(0.42, 6)
    expect(ball.pace).toBe(0)
    expect(ball.step(1 / 60)).toBe(false)
  })

  it('comes closer in four steps and goes back by the same ones', () => {
    const [out, back] = [[1], [1.72]]
    for (let k = 0; k < 5; k++) {
      out.push(nextZoom(out.at(-1) ?? 0, 1))
      back.push(nextZoom(back.at(-1) ?? 0, -1))
    }
    expect(out).toEqual([1, 1.2, 1.44, 1.72, 1.72, 1.72])
    expect(back).toEqual([1.72, 1.44, 1.2, 1, 1, 1])
    expect([1.05, 1.13, 1.5, 9].map(nearestZoom)).toEqual([1, 1.2, 1.44, 1.72])
  })
})

describe('the picture', () => {
  it.each([[360, 520], [390, 700], [768, 600], [1200, 800], [1600, 900]] as const)('shows the House of a job and its whole course, %i by %i', (w, h) => {
    const plots = settle(ATLAS.quests)
    const places = SPOTS.filter((s) => s.kind === 'place')
    for (const [id, { course, spots }] of ATLAS.quests) {
      const house = plots.get(id)
      if (!house) throw new Error(`${id} has no House`)
      // Every other time as somebody sees it who follows the quest, and as at the moment when it is published.
      const { turn, zoom } = facing(w, h, [house.x, house.z], course.points, rng.chance(0.5) ? places : places.filter((p) => spots.includes(p.id)))
      const view = framed(w, h, zoom, turn)
      for (const place of [[house.x, house.z] as const, ...course.points]) {
        const [x, y, z] = seenAt(view, place)
        expect(x / w).toBeGreaterThan(0.05)
        expect(x / w).toBeLessThan(0.95)
        expect(y / h).toBeGreaterThan(0.05)
        expect(y / h).toBeLessThan(0.92)
        expect(z).toBeGreaterThan(0)
      }
      // Its water runs down towards us.
      expect(seenAt(view, [house.x, house.z])[1]).toBeLessThan(seenAt(view, [0, 0])[1])
    }
  })
})

describe('the land', () => {
  it('has no dune on the river, at a place or at a spring', () => {
    const points = traceDunes(LAND, 1450, openness(1450)).flatMap(({ crest, foot }) => [...crest, ...foot])
    expect(points.length).toBeGreaterThan(2000)
    expect(Math.min(...points.map(([x, z]) => toWater(x, z)))).toBeGreaterThan(20)
    for (const s of SPOTS) if (s.kind !== 'fork') expect(Math.min(...points.map(([x, z]) => Math.hypot(x - s.x, z - s.z))), s.id).toBeGreaterThan(s.room)
  })

  it('lets all water run down to the hub, from wherever one follows it', () => {
    const down = new Map<string, string[]>()
    for (const { from: a, to: b, falls } of scene.strands) {
      const [high, low] = falls ? [a, b] : [b, a]
      down.set(high, [...(down.get(high) ?? []), low])
    }
    const arrives = (id: string, passed: readonly string[]): boolean => id === 'hub' || (!passed.includes(id) && (down.get(id) ?? []).length > 0 && (down.get(id) ?? []).every((next) => arrives(next, [...passed, id])))
    expect(down.has('hub')).toBe(false)
    for (const { id } of SPOTS) expect(arrives(id, []), id).toBe(true)
  })

  it('lays the strokes of a dry bed in even steps along it', () => {
    const at = onTheMap()
    for (const { id, thread } of scene.strands) {
      const arm = ARMS.find((a) => armId(a) === id)
      expect(thread.length * 7.75).toBeGreaterThan((arm?.length ?? 0) - 16)
      for (const [k, i] of thread.entries()) {
        const [x, z] = at(i)
        expect(toWater(x, z)).toBeLessThan(6)
        const last = thread[k - 1]
        if (last === undefined) continue
        const [px, pz] = at(last)
        expect(Math.abs(Math.hypot(x - px, z - pz) - 7.75)).toBeLessThan(0.05)
      }
    }
  })

  it('keeps every wood away from the water, so that no river disappears behind trees', () => {
    const at = onTheMap()
    const groves = scene.sprouts.filter((s) => s.kind === 'grove')
    expect(groves.length).toBeGreaterThan(200)
    for (const { at: foot } of groves) expect(toWater(...at(foot))).toBeGreaterThan(35.5)
  })

  it('gets greener with every job, and most of all with the first', () => {
    expect(greenAt(0)).toBe(0)
    let [before, gain] = [0, Number.POSITIVE_INFINITY]
    for (let jobs = 1; jobs <= 60; jobs++) {
      const now = greenAt(jobs)
      expect(now).toBeGreaterThan(before)
      expect(now - before).toBeLessThan(gain)
      expect(levelFor(now)).toBeCloseTo(jobs, 6)
      ;[before, gain] = [now, now - before]
    }
    // More jobs never take a plant away, and without any there is none.
    const grown = [0, 1, 5, 40].map((level) => scene.sprouts.filter((s) => level >= s.needs).length)
    expect(grown[0]).toBe(0)
    expect(grown).toEqual(grown.toSorted((a, b) => a - b))
    expect(grown[3]).toBeGreaterThan((grown[1] ?? 0) * 3)
  })
})

describe('Houses', () => {
  it('have ground of their own, and stay there when others open', () => {
    const all = settle(ATLAS.quests)
    expect(all.size).toBe(200)
    const plots = [...all.values()]
    for (const [i, a] of plots.entries()) for (const b of plots.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(40)
    for (const n of [1, 14, 90]) for (const [id, { x, z }] of settle(atlasOf(JOBS.slice(0, n)).quests)) expect(all.get(id)).toMatchObject({ x, z })
  })
})

describe('the river', () => {
  it('carries as many jobs as run along it, counted one by one', () => {
    const levels = levelsOf(scene.strands, ATLAS.arms, scene.levels)
    for (const { id, first, bed } of scene.strands) {
      const count = [...ATLAS.quests.values()].filter(({ course }) => course.arms.some((arm) => armId(arm) === id)).length
      for (let k = 0; k < bed.length; k++) expect(levels[first + k]).toBe(count)
    }
  })

  it('brings the water of a new job from its spring to the hub, and changes nothing else', () => {
    for (const { job } of FEW) {
      const quest = ATLAS.quests.get(job.id)
      if (!quest) throw new Error(`${job.id} has no quest`)
      const run = runOf(scene.strands, quest.course, scene.levels)
      const spring = SPOTS.find((s) => s.id === quest.spring)
      expect(run.length).toBeCloseTo(quest.course.points.slice(1).reduce((sum, [x, z], i) => sum + Math.hypot(x - (quest.course.points[i]?.[0] ?? 0), z - (quest.course.points[i]?.[1] ?? 0)), 0), 6)
      expect(Math.hypot((run.places[0]?.[0] ?? 0) - (spring?.x ?? 9), (run.places[0]?.[1] ?? 0) - (spring?.z ?? 9))).toBeLessThan(1)
      expect(Math.hypot(...(run.places.at(-1) ?? [9, 9]))).toBeLessThan(1)
      expect(run.metres).toEqual(run.metres.toSorted((a, b) => a - b))

      const [before, now] = [levelsOf(scene.strands, ATLAS.arms, scene.levels, job.id), levelsOf(scene.strands, ATLAS.arms, scene.levels)]
      expect([...running(before, now, run, 0)]).toEqual([...before])
      expect([...running(before, now, run, waking(WAKE, run.length).head)]).toEqual([...now])
      const half = running(before, now, run, run.length / 2)
      for (const [i, level] of half.entries()) {
        const used = Number.isFinite(run.reach[i] ?? 0)
        expect((now[i] ?? 0) - (before[i] ?? 0)).toBe(used ? 1 : 0)
        expect(level).toBeGreaterThanOrEqual(before[i] ?? 0)
        expect(level).toBeLessThanOrEqual(now[i] ?? 0)
        if ((run.reach[i] ?? 0) > run.length / 2) expect(level).toBe(before[i])
      }
    }
  })

  it('takes six seconds to do so', () => {
    expect(WAKE).toBe(6)
    expect(waking(0, 1000)).toEqual({ house: 0, head: 0, rings: 0 })
    let before = waking(0, 1000)
    for (let t = 0.1; t <= 6.05; t += 0.1) {
      const now = waking(t, 1000)
      for (const key of ['house', 'head', 'rings'] as const) expect(now[key]).toBeGreaterThanOrEqual(before[key])
      // Water has to be there before the hub can answer.
      if (now.rings > 0) expect(now.head).toBeGreaterThan(1000)
      before = now
    }
    expect(waking(6, 1000)).toMatchObject({ house: 1, rings: 1 })
  })
})

describe('names', () => {
  const inside = (b: Box, w: number, h: number): boolean => b.x >= 0 && b.y >= 0 && b.x + b.w <= w && b.y + b.h <= h
  const apart = (a: Box, b: Box): boolean => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y

  it('stand inside the picture and never on each other, whatever they belong to', () => {
    for (let n = 0; n < 300; n++) {
      const [w, h] = [rng.range(330, 1300), rng.range(400, 900)]
      const names = Array.from({ length: rng.int(1, 9) }, (_, i) => ({ id: String(i), thing: { x: rng.range(-20, w), y: rng.range(-20, h), w: rng.range(10, 120), h: rng.range(10, 120) }, w: rng.range(60, 260), h: rng.range(30, 90) }))
      const sights = Array.from({ length: 30 }, () => ({ x: rng.range(0, w), y: rng.range(0, h), w: 12, h: 12 }))
      const boxes = [...placeNames(names, sights, w, h).values()]
      for (const [i, box] of boxes.entries()) {
        expect(inside(box, w, h)).toBe(true)
        for (const other of boxes.slice(i + 1)) expect(apart(box, other)).toBe(true)
      }
    }
  })

  it('leave the course of a quest in sight where there is room beside it', () => {
    const thing = { x: 300, y: 300, w: 40, h: 40 }
    const course = Array.from({ length: 12 }, (_, i) => ({ x: 314, y: 290 - i * 14, w: 12, h: 12 }))
    const box = placeNames([{ id: 'a', thing, w: 120, h: 40 }], course, 640, 640).get('a')
    if (!box) throw new Error('there was room for it')
    expect(apart(box, thing)).toBe(true)
    for (const spot of course) expect(apart(box, spot)).toBe(true)
  })

  it('break into as few and as even lines as can be, and never after a word of one or two letters', () => {
    const drawn = Array.from({ length: 300 }, () => Array.from({ length: rng.int(1, 9) }, () => 'abcdefghijkl'.slice(0, rng.int(1, 12))).join(' '))
    const names = [...textsIn(PLACE_NAMES), ...textsIn([...LANDMARKS, HUB].map((l) => l.name))].flatMap(({ text }) => [text.en, text.fr])
    const titles = FEW.flatMap(({ job }) => [said(job.title, 'en'), said(job.title, 'fr')])
    for (const { text, most } of [...[...drawn, ...titles].map((t) => ({ text: t, most: MOST.full })), ...names.map((t) => ({ text: t, most: MOST.short }))]) {
      const lines = inLines(text, most)
      expect(lines.join(' ')).toBe(text)
      // Every way to break it, tried one by one.
      const words = text.split(' ')
      let best: readonly [lines: number, longest: number] = [Number.POSITIVE_INFINITY, 0]
      for (let way = 0; way < 2 ** (words.length - 1); way++) {
        const tried = words.slice(1).reduce<string[]>((out, word, i) => ((way >> i) & 1 ? [...out, word] : [...out.slice(0, -1), `${out.at(-1)} ${word}`]), [words[0] ?? ''])
        const longest = Math.max(...tried.map((l) => l.length))
        if (longest > most || tried.slice(0, -1).some((l) => /(^|\s)\S{1,2}$/.test(l))) continue
        if (tried.length < best[0] || (tried.length === best[0] && longest < best[1])) best = [tried.length, longest]
      }
      if (best[0] < words.length + 1) expect([lines.length, Math.max(...lines.map((l) => l.length))], text).toEqual(best)
    }
  })

  it('are those the finished places give themselves', () => {
    expect(catalogue().length).toBeGreaterThan(0)
    for (const { station, name } of catalogue()) if (station !== 'baseline') expect(PLACE_NAMES[station]).toEqual(name)
  })

  it('are written as everything else on the platform, in both languages', () => {
    const texts = textsIn({ T, PLACE_NAMES, LANDMARKS, HUB })
    expect(texts.length).toBeGreaterThan(40)
    expect(texts.flatMap(({ text }) => faults(text))).toEqual([])
    for (const { text } of texts) for (const lang of ['en', 'fr'] as const) expect(checkWords(text[lang], lang).filter((f) => f.stops), text[lang]).toEqual([])
  })
})

describe('landmarks', () => {
  it('stand where the walkable world has them and are called the same', () => {
    // The numbers are read from the file as text, because it brings the 3D engine with it.
    const source = readFileSync(resolve('src/engine/nature/landmarks.ts'), 'utf8')
    const lines = [...source.matchAll(/^ {2}\[(\d+), (\d+), \d+, (\d+), '([^']+)', '([^']+)'\],$/gm)]
    expect(lines.length).toBe(LANDMARKS.length)
    const told = (name: string, says: string, colon: string): string => `${name}${colon}${says.charAt(0).toLowerCase()}${says.slice(1)}`
    for (const [i, { x, z, reach, name, says }] of LANDMARKS.entries()) {
      const [, bearing, distance, wide, en, fr] = lines[i] ?? []
      expect((Math.atan2(x, -z) / DEGREE + 360) % 360).toBeCloseTo(Number(bearing), 6)
      expect(Math.hypot(x, z)).toBeCloseTo(Number(distance), 6)
      expect(reach).toBe(Number(wide))
      expect([told(name.en, says.en, ': '), told(name.fr, says.fr, ' : ')]).toEqual([en, fr])
    }
    expect(LANDMARKS.length).toBe(DOMAIN_IDS.length)
  })
})

describe('what stands on the land', () => {
  it('is drawn for every place, front, landmark and plant, and none is larger than its ground', () => {
    const sprites = new Sprites(400, 1, 1)
    const boxOf = (key: string, draw: Parameters<Sprites['motif']>[1]): readonly number[] => {
      const motif = sprites.motif(key, draw, 1, false)
      expect(sprites.picture(motif, 0)).toBeNull()
      sprites.make(1e6)
      return motif.made.get(0)?.box ?? []
    }
    const sizes = (box: readonly number[], sides: number, high: number, below: number): void => {
      const [left = -99, bottom = -99, right = 99, top = 99] = box
      expect(Math.max(-left, right)).toBeLessThanOrEqual(sides)
      expect(top).toBeLessThanOrEqual(high)
      expect(-bottom).toBeLessThanOrEqual(below)
      expect(top).toBeGreaterThan(8)
    }
    const stations = SPOTS.flatMap(({ station }) => (station && station !== 'baseline' ? [station] : []))
    expect(new Set(stations).size).toBeGreaterThan(10)
    for (const station of new Set([...stations, ...catalogue().map((c) => c.station)])) {
      const draw = PLACE_DRAWINGS[station]
      if (!draw) throw new Error(`nobody has drawn ${station}`)
      for (const awake of [false, true]) sizes(boxOf(`${station} ${awake}`, (b) => draw(b, awake)), 44, 66, 13)
    }
    for (const front of FRONT_IDS) sizes(boxOf(front, (b) => FRONT_DRAWINGS[front](b, PAINT.crimson)), 48, 76, 16)
    for (const [i, draw] of LANDMARK_DRAWINGS.entries()) sizes(boxOf(`landmark ${i}`, draw), 85, 125, 16)
    for (const [direction, region] of REGIONS.entries()) for (const [kind, draw] of Object.entries(PLANT_DRAWINGS)) boxOf(`${kind} ${direction}`, (b) => draw(b, region))
    expect(torn).toEqual([])
  })

  it('leans outwards, never lies down, and sinks away before it could hang off the lower rim', () => {
    for (let n = 0; n < 500; n++) {
      const [x, y] = [rng.range(-1, 1), rng.range(-1, 1)]
      expect(Math.abs(leanAt(x, y))).toBeLessThan(90 * DEGREE)
      expect(leanAt(-x, y)).toBeCloseTo(-leanAt(x, y), 9)
      if (Math.hypot(x, y) < 0.35) expect(leanAt(x, y)).toBeCloseTo(0, 12)
      else if (y > 0) expect(Math.sign(leanAt(x, y))).toBe(Math.sign(x))
    }
    const sprites = new Sprites(400, 1, 1)
    const levels = levelsOf(scene.strands, ATLAS.arms, scene.levels)
    const pen = document.createElement('canvas').getContext('2d')
    if (!pen) throw new Error('no pen')
    const things = thingsOf(scene, levels, [], sprites)
    let low = 0
    for (let n = 0; n < 60; n++) {
      const view = { x: 0, y: 0, r: 400, turn: within(by(somehow(3))) }
      scene.ground.look(view)
      const paper = new Paper(pen, scene.ground.seen, view, 1)
      placed(paper, things, sprites)
      sprites.make(1e6)
      const all = placed(paper, things, sprites)
      for (const { y, z, risen } of all) {
        expect(risen).toBeGreaterThan(0)
        expect(risen).toBeLessThanOrEqual(1)
        if (y < 400 * 0.4) continue
        low++
        expect(z).toBeGreaterThan(0)
        if (z < 0.03) expect(risen).toBeLessThan(0.2)
      }
      // Whoever stands behind the rim is painted first, so that the ball covers their feet.
      const front = all.findIndex((p) => p.z > 0)
      expect(all.slice(front).every((p) => p.z > 0)).toBe(true)
    }
    expect(low).toBeGreaterThan(1000)
  })
})

describe('the stage', () => {
  const canvas = (): HTMLCanvasElement => document.createElement('canvas')
  const centre = (box: Box): readonly [number, number] => [box.x + box.w / 2, box.y + box.h / 2]
  const open = (jobs: readonly Offered[], calm = false, w = 1200, h = 800): { stage: Stage; pictures: () => number } => {
    let pictures = 0
    const stage = new Stage(canvas(), () => pictures++)
    stage.calm = calm
    stage.resize(w, h, 1)
    stage.show(atlasOf(jobs), jobs)
    clock.run(20)
    return { stage, pictures: () => pictures }
  }

  it.each([0, 1, 14, 200])('asks for no picture while nothing happens, with %i jobs', (n) => {
    const { stage, pictures } = open(JOBS.slice(0, n))
    expect(pictures()).toBeGreaterThan(0)
    expect(clock.run(60)).toBe(0)
    // One key: the land turns, settles, and the light on the water comes to rest.
    stage.spin(0.3, 0)
    const wanted = clock.run(20)
    expect(wanted).toBeGreaterThan(60)
    expect(wanted).toBeLessThan(60 * 6)
    expect(clock.run(60)).toBe(0)
    expect(torn).toEqual([])
    stage.end()
  })

  it('gives everything at once to whoever wants less movement', () => {
    const { stage, pictures } = open(FEW, true)
    const before = pictures()
    stage.spin(0.3, 0)
    stage.closer(1)
    clock.run(20)
    expect(pictures() - before).toBeLessThan(12)
    const next = JOBS.slice(0, 15)
    const job = next[14]?.job.id ?? ''
    stage.show(atlasOf(next), next)
    expect(stage.open(job)).toBe(true)
    // One picture later the House stands there.
    clock.run(0.5)
    expect(stage.where({ kind: 'job', id: job })).not.toBeNull()
    clock.run(20)
    expect(clock.run(60)).toBe(0)
    stage.end()
  })

  it('plays the moment a job is published once, with the House first and its places as the water comes', () => {
    const { stage } = open(FEW)
    const next = JOBS.slice(0, 15)
    const job = next[14]?.job.id ?? ''
    const atlas = atlasOf(next)
    stage.show(atlas, next)
    expect(stage.open('nobody has published this')).toBe(false)
    expect(stage.open(job)).toBe(true)
    const stops = [...new Set(atlas.quests.get(job)?.spots ?? [])]
    const seen = (): number[] => [stage.where({ kind: 'job', id: job }) ? 1 : 0, stops.filter((id) => stage.where({ kind: 'place', id })).length]
    clock.run(1)
    expect(seen()).toEqual([0, 0])
    clock.run(1.6)
    expect(seen()[0]).toBe(1)
    let before = seen()[1] ?? 0
    expect(before).toBeLessThan(stops.length)
    for (let k = 0; k < 12; k++) {
      clock.run(0.3)
      const now = seen()[1] ?? 0
      expect(now).toBeGreaterThanOrEqual(before)
      before = now
    }
    expect(before).toBe(stops.length)
    // The page may hand over the same job again; it has been played.
    expect(stage.open(job)).toBe(false)
    clock.run(20)
    expect(clock.run(60)).toBe(0)
    stage.end()
  })

  it.each([[360, 450], [390, 488], [1200, 800]] as const)('shows whoever follows a job its House, its places and all their names, %i by %i', (w, h) => {
    const { stage } = open(FEW, true, w, h)
    /** How much of the first box lies under the others, asked at four hundred points of it. */
    const under = (box: Box, others: readonly Box[]): number => {
      const points = Array.from({ length: 400 }, (_, k) => [box.x + (box.w * ((k % 20) + 0.5)) / 20, box.y + (box.h * (Math.floor(k / 20) + 0.5)) / 20] as const)
      return points.filter(([x, y]) => others.some((o) => x > o.x && x < o.x + o.w && y > o.y && y < o.y + o.h)).length / points.length
    }
    for (const { house, job } of FEW) {
      stage.follow(job.id)
      clock.run(1)
      const thing = stage.where({ kind: 'job', id: job.id })
      if (!thing) throw new Error(`the House of ${job.id} cannot be seen`)
      const places = [...new Set(ATLAS_OF_FEW.quests.get(job.id)?.spots)].flatMap((id) => {
        const box = stage.where({ kind: 'place', id })
        const { station } = SPOTS.find((s) => s.id === id) ?? {}
        return box && station && station !== 'baseline' ? [{ id, thing: box, name: PLACE_NAMES[station] }] : []
      })
      // The other places are pale by now and lie beneath it, and only what stands closer to us can hide it.
      expect(under(thing, places.map((p) => p.thing).filter((p) => p.y + p.h > thing.y + thing.h)), job.id).toBeLessThan(0.2)
      for (const lang of ['en', 'fr'] as const) {
        const sized = (id: string, box: Box, lines: readonly string[], more: number): Parameters<typeof placeNames>[0][number] => ({ id, thing: box, w: Math.max(...lines.map((l) => l.length)) * 8.7 + more, h: lines.length * 21 + 11 })
        const all = [
          sized('job', thing, [...inLines(said(job.title, lang), MOST.full), house.name, said(T.arrived, lang)], 28),
          ...places.map((p) => sized(p.id, p.thing, w < 640 ? inLines(p.name[lang], MOST.short) : [p.name[lang]], 52)),
        ]
        const names = placeNames(all, stage.sights(), w, h)
        expect([...names.keys()], job.id).toEqual(all.map((n) => n.id))
        for (const { id, thing: seen } of all) expect(under(seen, [...names.values()]), `${job.id}, ${id}`).toBeLessThan(1 / 3)
      }
    }
    stage.end()
  })

  it('finds what one points at, and nothing in the sky', () => {
    const { stage } = open(FEW, true)
    expect(stage.hit(5, 5, 22)).toBeNull()
    const places = SPOTS.filter((s) => s.kind === 'place').map(({ id }): Target => ({ kind: 'place', id }))
    const all: Target[] = [...FEW.map(({ job }): Target => ({ kind: 'job', id: job.id })), ...places, ...LANDMARKS.map((_, i): Target => ({ kind: 'landmark', id: String(i) }))]
    for (const target of all) {
      // Turned to, a thing can be seen; and somewhere on it a finger means it and nothing else.
      stage.turnTo(target)
      clock.run(20)
      const box = stage.where(target)
      if (!box) throw new Error(`${target.kind} ${target.id} cannot be seen`)
      const spots = Array.from({ length: 81 }, (_, k): readonly [number, number] => [box.x + (box.w * ((k % 9) + 0.5)) / 9, box.y + (box.h * (Math.floor(k / 9) + 0.5)) / 9])
      expect(spots.some(([x, y]) => { const hit = stage.hit(x, y, 4); return hit?.kind === target.kind && hit.id === target.id }), `${target.kind} ${target.id}`).toBe(true)
    }
    stage.whole()
    clock.run(20)
    const view = framed(1200, 800, 1, AT_REST)
    const [x, y] = seenAt(view, [0, 0])
    expect(stage.hit(x, y, 4)).toEqual({ kind: 'landmark', id: 'hub' })
    stage.end()
  })

  it('follows a finger, and stays where somebody has held it still', () => {
    const { stage } = open(FEW)
    const cistern: Target = { kind: 'place', id: SPOTS.find((s) => s.station === 'cistern')?.id ?? '' }
    const before = stage.where(cistern)
    if (!before) throw new Error('the cistern cannot be seen')
    const [x, y] = centre(before)
    stage.grab(x, y, 0)
    for (let k = 1; k <= 10; k++) {
      stage.drag(x + k * 6, y + k * 3, k * 16)
      clock.run(1 / 60)
    }
    const held = stage.where(cistern)
    if (!held) throw new Error('the cistern has been lost')
    expect(Math.hypot(centre(held)[0] - x - 60, centre(held)[1] - y - 30)).toBeLessThan(8)
    stage.drop(1000)
    clock.run(20)
    const now = stage.where(cistern)
    if (!now) throw new Error('the cistern has been lost')
    expect(Math.hypot(centre(now)[0] - centre(held)[0], centre(now)[1] - centre(held)[1])).toBeLessThan(2)
    stage.end()
  })
})

describe('the whole thing on a page', () => {
  const page = (jobs: readonly Offered[], arrived?: ReadonlyMap<string, number>): string => renderToStaticMarkup(createElement(Globe, { atlas: atlasOf(jobs), jobs, focus: null, onPick: () => undefined, wake: null, ...(arrived ? { arrived } : {}) }))

  it('is a list of buttons for whoever does not see the picture: every job, every place, every landmark', () => {
    const html = page(FEW).replaceAll('&#x27;', "'").replaceAll('&amp;', '&')
    expect(html.match(/data-name="job:/g)?.length).toBe(14)
    expect(html.match(/data-name="place:/g)?.length).toBe(SPOTS.filter((s) => s.kind === 'place').length)
    expect(html.match(/data-name="landmark:/g)?.length).toBe(9)
    for (const { house, job } of FEW) {
      expect(html).toContain(said(job.title, 'en').replaceAll('"', '&quot;'))
      expect(html).toContain(house.name)
    }
    // What is read aloud is made of whole sentences.
    const labels = [...html.matchAll(/data-name="[^"]+"[^>]*aria-label="([^"]+)"/g)].map(([, label]) => label)
    expect(labels.length).toBe(14 + 9 + SPOTS.filter((s) => s.kind === 'place').length)
    for (const label of labels) expect(label).toMatch(/^(?!.*\.\.).*[.?]$/)
    // In each list the tab key stops once.
    expect(html.match(/tabindex="0"/g)?.length).toBe(4)
    expect(page([])).not.toContain('data-name="job:')
  })

  it('says how many applications have arrived only where it was told, and nothing about how anybody plays', () => {
    expect(page(FEW)).not.toContain('Applications so far')
    const mine = page(FEW, new Map([[FEW[3]?.job.id ?? '', 7]]))
    expect(mine.match(/Applications so far: 7/g)?.length).toBe(1)
    expect(mine.match(/Applications so far/g)?.length).toBe(1)
  })

  it('brings neither the 3D engine nor the game with it', () => {
    const root = resolve('.')
    const found = (path: string): string | undefined => ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((end) => path + end).find((p) => /\.\w+$/.test(p) && existsSync(p))
    const read = new Set<string>()
    const packages = new Set<string>()
    const follow = (file: string): void => {
      if (read.has(file)) return
      read.add(file)
      if (!/\.tsx?$/.test(file)) return
      // Imports of types alone are gone once the code is built.
      for (const [, name = ''] of readFileSync(file, 'utf8').matchAll(/^(?:import|export)\s+(?!type\b)(?:[^'"]*?\sfrom\s+)?['"]([^'"]+)['"]/gm)) {
        const path = name.startsWith('@/') ? resolve(root, 'src', name.slice(2)) : name.startsWith('.') ? resolve(dirname(file), name) : null
        if (path === null) packages.add(name)
        else follow(found(path) ?? path)
      }
    }
    follow(resolve('src/ui/globe/Globe.tsx'))
    const files = [...read].map((f) => f.slice(root.length + 1))
    expect(files.filter((f) => /^src\/(engine|game|stations|realm|dev|ui\/play|world\/atmosphere)\b/.test(f))).toEqual([])
    expect([...packages].filter((name) => name.startsWith('three'))).toEqual([])
    // The search has really gone through everything: all files of the globe but those for its own page.
    const own = readdirSync(resolve('src/ui/globe'), { recursive: true, encoding: 'utf8' }).filter((f) => /\.tsx?$/.test(f) && !/^dev/.test(f))
    for (const file of own) expect(files).toContain(`src/ui/globe/${file}`)
  })
})
