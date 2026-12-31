import * as THREE from 'three'

/** Joints of every person, with their bind position (metres, facing -z, arms hanging). */
export const JOINTS = {
  root: { parent: null, at: [0, 0, 0] },
  hips: { parent: 'root', at: [0, 0.95, 0] },
  spine: { parent: 'hips', at: [0, 1.06, 0] },
  chest: { parent: 'spine', at: [0, 1.25, 0] },
  neck: { parent: 'chest', at: [0, 1.49, 0] },
  head: { parent: 'neck', at: [0, 1.56, 0] },
  eyes: { parent: 'head', at: [0, 1.672, -0.094] },
  brows: { parent: 'head', at: [0, 1.706, -0.1] },
  mouth: { parent: 'head', at: [0, 1.606, -0.092] },
  tip: { parent: 'head', at: [0, 1.95, 0] },
  armR: { parent: 'chest', at: [0.185, 1.425, 0] },
  foreR: { parent: 'armR', at: [0.185, 1.155, 0] },
  handR: { parent: 'foreR', at: [0.185, 0.905, 0] },
  armL: { parent: 'chest', at: [-0.185, 1.425, 0] },
  foreL: { parent: 'armL', at: [-0.185, 1.155, 0] },
  handL: { parent: 'foreL', at: [-0.185, 0.905, 0] },
  legR: { parent: 'hips', at: [0.095, 0.92, 0] },
  shinR: { parent: 'legR', at: [0.095, 0.5, 0] },
  footR: { parent: 'shinR', at: [0.095, 0.085, 0] },
  legL: { parent: 'hips', at: [-0.095, 0.92, 0] },
  shinL: { parent: 'legL', at: [-0.095, 0.5, 0] },
  footL: { parent: 'shinL', at: [-0.095, 0.085, 0] },
  skirtF: { parent: 'hips', at: [0, 0.98, -0.02] },
  skirtB: { parent: 'hips', at: [0, 0.98, 0.02] },
  skirtR: { parent: 'hips', at: [0.02, 0.98, 0] },
  skirtL: { parent: 'hips', at: [-0.02, 0.98, 0] },
  cape1: { parent: 'chest', at: [0, 1.44, 0.11] },
  cape2: { parent: 'cape1', at: [0, 1.17, 0.14] },
  cape3: { parent: 'cape2', at: [0, 0.9, 0.16] },
  cape4: { parent: 'cape3', at: [0, 0.63, 0.18] },
  scarf1: { parent: 'chest', at: [-0.07, 1.47, 0.09] },
  scarf2: { parent: 'scarf1', at: [-0.07, 1.3, 0.12] },
  scarf3: { parent: 'scarf2', at: [-0.07, 1.13, 0.14] },
  scarf4: { parent: 'scarf3', at: [-0.07, 0.96, 0.15] },
} as const satisfies Record<string, { parent: string | null; at: readonly [number, number, number] }>

export type JointName = keyof typeof JOINTS

export const JOINT_NAMES = Object.keys(JOINTS) as JointName[]
export const JOINT_INDEX = Object.fromEntries(JOINT_NAMES.map((n, i) => [n, i])) as Record<JointName, number>

export type Bones = Record<JointName, THREE.Bone>

export const THIGH = 0.42
export const SHIN = 0.415
export const ANKLE = 0.085
export const HIP_DROP = 0.03

export function createBones(): Bones {
  const bones = {} as Bones
  for (const name of JOINT_NAMES) {
    const bone = new THREE.Bone()
    bone.name = name
    bones[name] = bone
  }
  for (const name of JOINT_NAMES) {
    const { parent, at } = JOINTS[name] as { parent: JointName | null; at: readonly [number, number, number] }
    const bone = bones[name]
    if (parent) {
      const p = JOINTS[parent].at
      bone.position.set(at[0] - p[0], at[1] - p[1], at[2] - p[2])
      bones[parent].add(bone)
    } else {
      bone.position.set(at[0], at[1], at[2])
    }
  }
  return bones
}
