import * as THREE from 'three'
import { ink, type InkOptions } from '@/engine/render/InkMaterial'

const variants = new WeakMap<THREE.ShaderMaterial, THREE.ShaderMaterial>()

/**
 * Ink for instanced meshes whose copies carry their own tint. Three only announces instance
 * colours to the vertex stage, so the fragment stage has to be told through a define; the
 * variant shares every uniform (time, wind, sun) with the plain material.
 */
export function tintedInk(options: InkOptions): THREE.ShaderMaterial {
  const base = ink(options)
  const known = variants.get(base)
  if (known) return known
  const variant = base.clone()
  variant.uniforms = base.uniforms
  variant.defines = { ...base.defines, USE_INSTANCING_COLOR: '' }
  variant.toneMapped = false
  variants.set(base, variant)
  return variant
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
