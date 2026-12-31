import { describe, expect, it } from 'vitest'
import { settlePlot } from '@/journey/candidacy'
import { newJourney } from '@/journey/journey'
import type { Candidacy } from '@/journey/model'
import { drawAtlas, type PlacedJob } from '@/quests/atlas'
import { chart, legOf, siteOf, wet, type OpenDoor } from '@/realm/chart'
import { pace } from '@/realm/river/pace'
import { STRETCHES, Watercourse } from '@/realm/river/watercourse'
import { crossing, wayIn } from '@/realm/sites/crossings'
import { ARMS, armId, bed, course, mouth, onRing, ringOf, SPOTS, spot, way } from '@/world/land'
import { applying, dairy, milkRound } from './fixtures/dairy'

const NOW = '2027-01-30T08:00:00.000Z'

/** The milk round with a road through three places. */
const job = { ...milkRound, quest: { story: 'first-water' as const, stops: [{ station: 'cistern' as const, band: 2 as const, about: ['cause' as const] }, { station: 'caravan' as const, band: 2 as const, about: ['sequencing' as const] }, { station: 'heliograph' as const, band: 1 as const, about: ['sharing' as const] }], nightAfter: 2, minutes: 33 } }
const other = { ...job, id: 'j-othermilk0001' }
const doors: OpenDoor[] = [{ house: dairy, job }, { house: dairy, job: other }]
const placed = (list: readonly OpenDoor[]): PlacedJob[] => list.map(({ job: { id, needs, quest } }) => ({ id, needs, stops: quest.stops }))
const atlas = drawAtlas(placed(doors))

/** An application of which so many stops are done. */
function played(done: number, more: Partial<Candidacy> = {}): Candidacy {
  const legs = job.quest.stops.map(({ station }) => ({ station, deal: { seed: 5, band: 2 as const, family: 0, free: false } }))
  return applying(job, [], { visits: job.quest.stops.map((_, i) => (i < done ? `v-roadvisit00${i}` : null)), road: { job: job.id, edition: job.edition, application: 'a-milkround001', story: 'first-water', legs, nightAfter: 2, seal: 'x' }, state: 'playing', ...more })
}

describe('the watercourse', () => {
  it('runs without a gap from the basin of the hub round the island of the House', () => {
    for (const to of SPOTS.filter((s) => s.kind === 'spring')) {
      const water = new Watercourse(way('hub', to.id))
      const [first] = water.points
      expect(Math.hypot(...(first as [number, number]))).toBeCloseTo(36, 0)
      for (let i = 1; i < water.points.length; i++) {
        const [a, b] = [water.points[i - 1], water.points[i]] as [[number, number], [number, number]]
        expect(Math.hypot(b[0] - a[0], b[1] - a[1])).toBeLessThan(2.6)
      }
      const end = water.at(water.length)
      expect(Math.hypot(end.x - to.x, end.z - to.z)).toBeCloseTo(ringOf(to), 0)
    }
  })

  it('meets every spot at the mouth of its ring', () => {
    const through = course(['hub', 'cistern-a', 'caravan-a', 'spring-1'])
    const water = new Watercourse(through)
    through.spots.forEach((id, i) => {
      if (i === 0 || ringOf(spot(id)) === 0) return
      const arm = through.arms[i - 1]
      const [x, z] = onRing(spot(id), mouth(arm as NonNullable<typeof arm>, id))
      const at = water.at(water.reaches[i] as number)
      expect(Math.hypot(at.x - x, at.z - z)).toBeLessThan(0.1)
    })
  })

  it('knows how far along somebody is', () => {
    const water = new Watercourse(way('hub', 'spring-4'))
    for (const s of water.passages.filter((p) => p.length > 40).map((p) => p.from + p.length / 2)) {
      const { x, z, dx, dz } = water.at(s)
      const { along, off } = water.beside(x - dz * 6, z + dx * 6)
      expect(Math.abs(along - s)).toBeLessThan(4)
      expect(off).toBeLessThan(6.6)
    }
  })

  it('has every arm once, from ring to ring', () => {
    expect(new Set(STRETCHES.map((s) => s.id)).size).toBe(STRETCHES.length)
    for (const s of SPOTS) for (const { points, id } of STRETCHES) if (id.includes('~') && ringOf(s) > 0) for (const [x, z] of points) expect(Math.hypot(x - s.x, z - s.z), `${id} at ${s.id}`).toBeGreaterThan(ringOf(s) - 0.2)
  })
})

describe('the water that keeps company', () => {
  const run = (speed: number, riding: boolean, seconds: number): number => {
    let [head, me] = [0, 0]
    for (let t = 0; t < seconds; t += 1 / 60) {
      me += speed / 60
      head += pace({ ahead: head - me, along: speed, riding, left: 5000 }) / 60
    }
    return head - me
  }

  it('stays a little ahead of whoever walks, runs or rides', () => {
    for (const [speed, riding] of [[3.4, false], [6.6, false], [15.5, true]] as const) expect(run(speed, riding, 60)).toBeGreaterThan(12)
    for (const [speed, riding] of [[3.4, false], [6.6, false], [15.5, true]] as const) expect(run(speed, riding, 60)).toBeLessThan(40)
  })

  it('goes on slowly while somebody stands still, and arrives', () => {
    expect(run(0, false, 60)).toBeGreaterThan(100)
  })
})

describe('the chart of the land', () => {
  it('is bare without open jobs and applications', () => {
    const empty = chart([], [], drawAtlas([]))
    expect([empty.roads.length, empty.places.size, empty.camps.size, empty.young.size]).toEqual([0, 0, 0, 0])
    expect(empty.travelled).toBeNull()
  })

  it('greens a stretch by the number of open jobs that share it', () => {
    const { young, roads } = chart([], doors, atlas)
    expect(roads).toHaveLength(2)
    for (const [arm, level] of young) expect(level).toBe(atlas.arms.get(arm)?.length === 2 ? 0.5 : 0.35)
    expect([...young.values()]).toContain(0.5)
  })

  it('lets the water wait at the ring of the next dry place', () => {
    for (const done of [0, 1, 2, 3]) {
      const { travelled } = chart([played(done)], doors, atlas)
      if (!travelled) throw new Error('no road')
      expect(travelled.done).toBe(done)
      if (done === 0) expect(wet(travelled)).toBe(0)
      else if (done === 3) expect(wet(travelled)).toBe(travelled.water.length)
      else {
        expect(wet(travelled)).toBeLessThan(travelled.reaches[done] as number)
        expect(wet(travelled)).toBeGreaterThan((travelled.reaches[done] as number) - 8)
      }
      expect(travelled.reaches).toHaveLength(4)
      expect([...travelled.reaches].sort((a, b) => a - b)).toEqual(travelled.reaches)
    }
  })

  it('keeps awake what somebody has woken, also after the job has closed', () => {
    const before = chart([played(2)], doors, atlas).travelled
    if (!before) throw new Error('no road')
    const journey = settlePlot({ ...newJourney(NOW), candidacies: [played(2, { sentOn: NOW, state: 'sent' })] }, 'a-milkround001', before)
    const later = chart(journey.candidacies, [], drawAtlas([]))
    expect([...later.places.values()].map((p) => [p.spot, p.awake?.station])).toEqual([[before.spots[0], 'cistern'], [before.spots[1], 'caravan']])
    expect(later.camps.size).toBe(0)
    expect(later.travelled).toBeNull()
  })

  it('does not move the ground of an application that is under way', () => {
    const journey = { ...newJourney(NOW), candidacies: [played(1)] }
    const first = settlePlot(journey, 'a-milkround001', { spring: 'spring-3', spots: ['cistern-b', 'caravan-a', 'heliograph-a'] })
    expect(settlePlot(first, 'a-milkround001', { spring: 'spring-9', spots: ['cistern-a', 'caravan-a', 'heliograph-a'] })).toBe(first)
    expect(chart(first.candidacies, doors, atlas).travelled?.spring).toBe('spring-3')
  })

  it('turns the front of every place towards the road that comes in', () => {
    const { roads } = chart([], doors, atlas)
    for (const { course: through, spots } of roads) {
      for (const id of spots) {
        const { x, z, yaw } = siteOf(through, id)
        const arm = through.arms[through.spots.indexOf(id) - 1]
        const [mx, mz] = onRing(spot(id), mouth(arm as NonNullable<typeof arm>, id))
        expect(Math.sin(yaw) * (mx - x) + Math.cos(yaw) * (mz - z)).toBeCloseTo(ringOf(spot(id)), 1)
      }
    }
  })

  it('knows the arms of every leg', () => {
    const [road] = chart([], doors, atlas).roads
    if (!road) throw new Error('no road')
    const legs = [0, 1, 2, 3].flatMap((i) => legOf(road, i))
    expect(legs.map(armId)).toEqual(road.course.arms.map(armId))
    expect(bed(road.course.arms[0] as NonNullable<(typeof road.course.arms)[0]>).length).toBeGreaterThan(1)
  })
})

describe('the way into a place', () => {
  it('crosses the ring on a small bridge that stands clear of every bed', () => {
    for (const arm of ARMS) {
      for (const id of [arm.from, arm.to]) {
        const at = spot(id)
        const ring = ringOf(at)
        if (ring === 0) continue
        const { angle } = crossing(id, arm)
        for (const other of ARMS.filter((a) => a.from === id || a.to === id)) {
          const m = mouth(other, id)
          expect(Math.abs(Math.atan2(Math.sin(angle - m), Math.cos(angle - m))) * ring, `${id} beside ${armId(other)}`).toBeGreaterThan(7.4)
        }
        const way = wayIn(id, arm)
        // Where two islands lie side by side there is hardly any bed between them; everywhere else people leave it well before the ring.
        const between = arm.length - ringOf(spot(arm.from)) - ringOf(spot(arm.to))
        expect(Math.hypot((way[0]?.x ?? 0) - at.x, (way[0]?.z ?? 0) - at.z), `${id} along ${armId(arm)}`).toBeGreaterThan(ring + (between > 60 ? 7 : -0.1))
        expect(Math.hypot((way.at(-1)?.x ?? 0) - at.x, (way.at(-1)?.z ?? 0) - at.z)).toBeLessThan(ring - 4)
      }
    }
  })
})
