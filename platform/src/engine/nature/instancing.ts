import * as THREE from 'three'
import { ink, type InkOptions } from '@/engine/render/InkMaterial'

/** Ink for instanced meshes whose copies carry their own tint. */
export function tintedInk(options: InkOptions): THREE.ShaderMaterial {
  return ink({ ...options, tinted: true })
}

/** An empty instanced mesh with tints, ready to be filled slot by slot. */
export function instanced(geometry: THREE.BufferGeometry, material: THREE.Material, capacity: number, name: string): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, capacity)
  mesh.name = name
  mesh.count = 0
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3).fill(0.99), 3)
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage)
  // Instances surround the viewer, so culling the whole batch would never succeed.
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  return mesh
}
