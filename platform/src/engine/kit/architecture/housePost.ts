import * as THREE from 'three'
import type { Prop } from '@/engine/kit/prop'
import { clusterHouse } from './houseCluster'
import { dockHouse } from './houseDock'
import { gardenHouse } from './houseGarden'
import { shellHouse } from './houseShell'
import { spireHouse } from './houseSpire'
import type { Point } from './forms'
import { Mason } from './Mason'
import { STYLE_COLORS, type BuildingStyle, type StyleColors } from './motifs'
import { yard } from './yard'

/** Building language and colours of a House. */
export interface HousePostOptions {
  style?: BuildingStyle
  main?: string
  second?: string
  accent?: string
  seed?: number
  /** Whether the basin is full from the start. */
  water?: boolean
}

/** A House with the places for its spring, its banners and its people. */
export interface HousePost extends Prop {
  /** Middle of the basin's floor, where the spring rises. */
  spring: THREE.Vector3
  /** Marked places on the forecourt where a banner is planted. */
  banner: THREE.Vector3[]
  /** In front of the door, with room for somebody to stand. */
  door: THREE.Vector3
  /** Good places for people around the basin. */
  stand: THREE.Vector3[]
  /** Fills or empties the basin and everything that runs into it. */
  setWater(on: boolean): void
}

const HOUSES: Record<BuildingStyle, (m: Mason, colors: StyleColors, seed: number, water: Mason) => Point> = {
  shell: shellHouse,
  spire: spireHouse,
  garden: gardenHouse,
  dock: dockHouse,
  cluster: clusterHouse,
}

/** The seat of a company at the end of a quest, in one of the five building languages, with a forecourt in front. */
export function housePost(options: HousePostOptions = {}): HousePost {
  const { style = 'shell', seed = 1, water: wet = false } = options
  const own = STYLE_COLORS[style]
  const colors: StyleColors = { main: options.main ?? own.main, second: options.second ?? own.second, accent: options.accent ?? own.accent }
  const m = new Mason()
  const pours = new Mason()
  const door = HOUSES[style](m, colors, seed, pours)
  const { spring, banner, stand } = yard(m, pours, style, colors)
  const object = m.raise('housePost')
  const water = pours.raise('water')
  water.visible = wet
  object.add(water)
  const vector = (p: Point): THREE.Vector3 => new THREE.Vector3(...p)
  return {
    object,
    solids: m.solids,
    spring: vector(spring),
    banner: banner.map(vector),
    door: vector(door),
    stand: stand.map(vector),
    setWater(on) {
      water.visible = on
    },
  }
}
