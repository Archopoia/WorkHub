import * as THREE from 'three'
import type { Text } from '@/i18n/text'
import { hud, setHud, type PromptKind, type PromptView } from './hud'

export interface Interactable {
  id: string
  /** Where the prompt floats, world space. */
  at: THREE.Vector3 | (() => THREE.Vector3)
  label: Text
  kind?: PromptKind
  /** How close somebody must stand, metres. */
  reach?: number
  enabled?: () => boolean
  use: () => void
  /** Where to walk when it is clicked from afar; the prompt position when absent. */
  stand?: THREE.Vector3
  /** Wins over neighbours when several are in reach. */
  priority?: number
}

/** Something that can be examined through the lens. */
export interface Lookable {
  id: string
  at: THREE.Vector3 | (() => THREE.Vector3)
  /** Size of the thing, metres: how precisely one has to look at it. */
  radius: number
  /** Farthest distance from which it can be examined. */
  range?: number
  /** Shown while the lens rests on it. */
  note?: () => Text | null
  /** Called when the look ends, with the seconds it lasted. */
  seen?: (seconds: number) => void
  /** Called when the player marks it. */
  mark?: () => void
}

const HINT_RANGE = 16
const V = new THREE.Vector3()
const F = new THREE.Vector3()

function point(p: THREE.Vector3 | (() => THREE.Vector3)): THREE.Vector3 {
  return typeof p === 'function' ? p() : p
}

/** Knows what is within reach, which one is meant, and what the lens rests on. */
export class Interactions {
  private readonly things = new Map<string, Interactable>()
  private readonly lookables = new Map<string, Lookable>()
  private focusId: string | null = null
  private signature = ''
  private looking: { id: string; since: number } | null = null
  /** Reports every finished look, for the record. */
  onLook: (id: string, seconds: number, distance: number) => void = () => {}
  /** Asks the game to walk somewhere, then act. */
  approach: (stand: THREE.Vector3, reach: number, then: () => void) => void = (_s, _r, then) => then()

  add(thing: Interactable): () => void {
    this.things.set(thing.id, thing)
    return () => {
      if (this.things.get(thing.id) === thing) this.things.delete(thing.id)
    }
  }

  addLookable(thing: Lookable): () => void {
    this.lookables.set(thing.id, thing)
    return () => {
      if (this.lookables.get(thing.id) === thing) this.lookables.delete(thing.id)
    }
  }

  get(id: string): Interactable | undefined {
    return this.things.get(id)
  }

  list(): Interactable[] {
    return [...this.things.values()]
  }

  /** Uses what is in focus. Returns false when nothing is. */
  use(): boolean {
    const thing = this.focusId ? this.things.get(this.focusId) : undefined
    if (!thing || !(thing.enabled?.() ?? true)) return false
    thing.use()
    return true
  }

  /** Uses a thing whatever the distance, walking there first when it is out of reach. */
  request(id: string, from: THREE.Vector3): void {
    const thing = this.things.get(id)
    if (!thing || !(thing.enabled?.() ?? true)) return
    const at = point(thing.at)
    const reach = thing.reach ?? 2.4
    if (Math.hypot(at.x - from.x, at.z - from.z) <= reach) thing.use()
    else this.approach(thing.stand ?? at, thing.stand ? 0.5 : reach * 0.75, () => thing.use())
  }

  has(id: string): boolean {
    return this.things.get(id)?.enabled?.() ?? this.things.has(id)
  }

  /** Marks what the lens rests on. */
  mark(): boolean {
    const thing = this.looking ? this.lookables.get(this.looking.id) : undefined
    if (!thing?.mark) return false
    thing.mark()
    return true
  }

  /** Finds the focus and refreshes prompts when, and only when, they changed. */
  update(player: THREE.Vector3, camera: THREE.PerspectiveCamera, active: boolean): void {
    if (!active) {
      if (this.signature !== '') {
        this.signature = ''
        this.focusId = null
        setHud({ prompts: [] })
      }
      return
    }
    camera.getWorldDirection(F)
    let best: Interactable | null = null
    let bestScore = Number.POSITIVE_INFINITY
    const near: Interactable[] = []
    for (const thing of this.things.values()) {
      if (!(thing.enabled?.() ?? true)) continue
      const at = point(thing.at)
      const d = Math.hypot(at.x - player.x, at.z - player.z)
      if (d > HINT_RANGE || Math.abs(at.y - player.y) > 9) continue
      near.push(thing)
      const reach = thing.reach ?? 2.4
      if (d > reach || Math.abs(at.y - player.y) > 3.4) continue
      V.copy(at).sub(camera.position)
      const l = V.length() || 1
      const facing = 1 - (V.x * F.x + V.y * F.y + V.z * F.z) / l
      const score = (d / reach) * 0.6 + facing * 1.6 - (thing.priority ?? 0) - (thing.id === this.focusId ? 0.14 : 0)
      if (score < bestScore) {
        bestScore = score
        best = thing
      }
    }
    this.focusId = best ? best.id : null
    const signature = near.map((t) => `${t.id}${t === best ? '*' : ''}:${t.label.en}`).join('|')
    if (signature === this.signature) return
    this.signature = signature
    const prompts: PromptView[] = near.map((t) => ({
      id: t.id,
      at: () => point(t.at),
      label: t.label,
      kind: t.kind ?? 'hand',
      focused: t === best,
      use: () => this.request(t.id, player),
    }))
    setHud({ prompts })
  }

  /** Follows what the lens rests on. `time` is world time. */
  updateLens(camera: THREE.PerspectiveCamera, on: boolean, time: number): void {
    let found: Lookable | null = null
    let distance = 0
    if (on) {
      camera.getWorldDirection(F)
      let bestScore = 1
      for (const thing of this.lookables.values()) {
        V.copy(point(thing.at)).sub(camera.position)
        const d = V.length()
        if (d > (thing.range ?? 40) || d < 0.05) continue
        const cos = (V.x * F.x + V.y * F.y + V.z * F.z) / d
        if (cos <= 0) continue
        const off = Math.acos(Math.min(1, cos)) / Math.max(0.02, Math.atan(thing.radius / d))
        if (off < bestScore) {
          bestScore = off
          found = thing
          distance = d
        }
      }
    }
    if (this.looking && this.looking.id !== found?.id) {
      const seconds = time - this.looking.since
      const thing = this.lookables.get(this.looking.id)
      if (seconds > 0.12) {
        thing?.seen?.(seconds)
        this.onLook(this.looking.id, seconds, distance)
      }
      this.looking = null
    }
    if (found && !this.looking) this.looking = { id: found.id, since: time }
    const note = found ? (found.note?.() ?? null) : null
    if (hud.getState().lensNote !== note && (hud.getState().lensNote?.en ?? '') !== (note?.en ?? '')) setHud({ lensNote: note })
  }

  clear(): void {
    this.things.clear()
    this.lookables.clear()
    this.focusId = null
    this.signature = ''
    this.looking = null
    setHud({ prompts: [], lensNote: null })
  }
}
