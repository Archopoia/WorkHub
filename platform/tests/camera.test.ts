import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { CameraRig, type CameraSubject, type Outlook } from '@/engine/CameraRig'
import type { InputFrame } from '@/engine/input/Input'
import { SolidIndex } from '@/engine/player/Mover'

const DT = 1 / 60
const none: InputFrame = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, zoom: 0 }
const flat = { heightAt: () => 0 }

function setUp(): { rig: CameraRig; subject: CameraSubject; run(seconds: number, input?: InputFrame, each?: () => void): void } {
  const rig = new CameraRig(flat, new SolidIndex())
  rig.resize(1600, 900)
  const subject: CameraSubject = { position: new THREE.Vector3(0, 0, 0), yaw: 0, speed: 0, skiffing: false }
  rig.snap(subject)
  return {
    rig,
    subject,
    run: (seconds, input = none, each) => {
      for (let i = 0; i < Math.round(seconds / DT); i++) {
        rig.update(DT, subject, input)
        each?.()
      }
    },
  }
}

describe('Camera with an outlook', () => {
  const outlook: Outlook = { to: new THREE.Vector3(10, 0, -10), back: 9, rise: 2.4, pitch: -0.38 }

  it('steps back, rises and turns to the work, slowly enough for everybody', () => {
    const { rig, run } = setUp()
    run(1)
    const near = rig.camera.position.clone()
    rig.outlook = outlook
    let last = rig.yaw
    let fastest = 0
    run(6, none, () => {
      fastest = Math.max(fastest, Math.abs(rig.yaw - last) / DT)
      last = rig.yaw
    })
    expect(Math.hypot(rig.camera.position.x, rig.camera.position.z)).toBeGreaterThan(Math.hypot(near.x, near.z) + 1.5)
    expect(rig.camera.position.y).toBeGreaterThan(near.y + 3)
    expect(rig.yaw).toBeCloseTo(Math.PI / 4, 1)
    expect(rig.pitch).toBeCloseTo(-0.38, 2)
    expect(fastest).toBeLessThan((45 * Math.PI) / 180)
  })

  it('gives back the tilt it has changed, unless the player tilted the view themselves', () => {
    const { rig, run } = setUp()
    run(1)
    const before = rig.pitch
    rig.outlook = outlook
    run(5)
    rig.outlook = null
    run(4)
    expect(rig.pitch).toBeCloseTo(before, 1)
    rig.outlook = outlook
    run(5)
    run(0.2, { ...none, lookY: 0.02 })
    const chosen = rig.pitch
    rig.outlook = null
    run(4)
    expect(rig.pitch).toBeCloseTo(chosen, 5)
  })

  it('leaves the view alone once the player has turned it, until they get back to work', () => {
    const { rig, subject, run } = setUp()
    rig.outlook = outlook
    run(0.3, { ...none, lookX: -0.05 })
    const chosen = rig.yaw
    run(8)
    expect(rig.yaw).toBeCloseTo(chosen, 5)
    subject.speed = 3
    run(6)
    expect(rig.yaw).toBeGreaterThan(chosen + 0.3)
  })

  it('never turns by itself for people who asked for a calm picture, but still steps back', () => {
    const { rig, run } = setUp()
    rig.calm = true
    rig.outlook = outlook
    run(6)
    expect(rig.yaw).toBe(0)
    expect(rig.camera.position.z).toBeGreaterThan(8)
  })
})
