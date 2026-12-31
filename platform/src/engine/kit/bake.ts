import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Collapses a static assembly into one mesh per material. Every original part keeps its own
 * number in the `part` attribute, so the inking pass still draws a contour between parts.
 *
 * Do not bake anything that must move on its own. Set `mesh.userData.noShadow = true` on
 * parts that should not cast a shadow (rugs, water, glows).
 */
export function bake(root: THREE.Object3D, options: { name?: string } = {}): THREE.Group {
  root.updateMatrixWorld(true)
  const inverse = new THREE.Matrix4().copy(root.matrixWorld).invert()
  const buckets = new Map<string, { material: THREE.Material; cast: boolean; geometries: THREE.BufferGeometry[] }>()
  let part = 0
  root.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh || (mesh as unknown as THREE.InstancedMesh).isInstancedMesh || !mesh.visible) return
    if (Array.isArray(mesh.material)) throw new Error('bake: multi-material meshes are not supported')
    part += 1
    const source = mesh.geometry
    const geometry = new THREE.BufferGeometry()
    const position = (source.getAttribute('position') as THREE.BufferAttribute).clone()
    geometry.setAttribute('position', toFloat(position))
    const normal = source.getAttribute('normal') as THREE.BufferAttribute | undefined
    if (normal) geometry.setAttribute('normal', toFloat(normal.clone()))
    const material = mesh.material as THREE.ShaderMaterial
    if (material.vertexColors) {
      const color = source.getAttribute('color') as THREE.BufferAttribute | undefined
      geometry.setAttribute('color', color ? toFloat(color.clone()) : white(position.count))
    }
    const index = source.getIndex()
    geometry.setIndex(index ? Array.from(index.array) : Array.from({ length: position.count }, (_, i) => i))
    if (!normal) geometry.computeVertexNormals()
    const matrix = new THREE.Matrix4().multiplyMatrices(inverse, mesh.matrixWorld)
    geometry.applyMatrix4(matrix)
    if (matrix.determinant() < 0) flip(geometry)
    const parts = source.getAttribute('part') as THREE.BufferAttribute | undefined
    const ids = new Float32Array(position.count)
    for (let i = 0; i < ids.length; i++) ids[i] = part * 17 + (parts ? parts.getX(i) : 0)
    geometry.setAttribute('part', new THREE.BufferAttribute(ids, 1))
    const cast = mesh.userData['noShadow'] !== true
    const key = `${mesh.material.uuid}|${cast}`
    const bucket = buckets.get(key)
    if (bucket) bucket.geometries.push(geometry)
    else buckets.set(key, { material: mesh.material, cast, geometries: [geometry] })
  })
  const out = new THREE.Group()
  out.name = options.name ?? root.name
  out.position.copy(root.position)
  out.quaternion.copy(root.quaternion)
  out.scale.copy(root.scale)
  for (const { material, cast, geometries } of buckets.values()) {
    const merged = geometries.length === 1 ? (geometries[0] as THREE.BufferGeometry) : mergeGeometries(geometries, false)
    if (!merged) throw new Error(`bake: could not merge parts of ${out.name}`)
    const mesh = new THREE.Mesh(merged, material)
    mesh.castShadow = cast
    mesh.receiveShadow = true
    out.add(mesh)
  }
  return out
}

function toFloat(attribute: THREE.BufferAttribute): THREE.BufferAttribute {
  if (attribute.array instanceof Float32Array && !attribute.normalized) return attribute
  const out = new Float32Array(attribute.count * attribute.itemSize)
  for (let i = 0; i < attribute.count; i++) for (let k = 0; k < attribute.itemSize; k++) out[i * attribute.itemSize + k] = attribute.getComponent(i, k)
  return new THREE.BufferAttribute(out, attribute.itemSize)
}

function white(count: number): THREE.BufferAttribute {
  return new THREE.BufferAttribute(new Float32Array(count * 3).fill(1), 3)
}

function flip(geometry: THREE.BufferGeometry): void {
  const index = geometry.getIndex() as THREE.BufferAttribute
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i)
    index.setX(i, index.getX(i + 1))
    index.setX(i + 1, a)
  }
}

/** Marks every mesh under a root as casting and receiving shadows. */
export function shadows<T extends THREE.Object3D>(root: T): T {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (mesh.isMesh) {
      mesh.castShadow = true
      mesh.receiveShadow = true
    }
  })
  return root
}
