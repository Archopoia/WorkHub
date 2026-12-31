import type { Game } from './Game'
import { hud } from './hud'

/**
 * Plays through the same buttons, dials and prompts a person would use.
 * For rehearsals and tests only: it proves that the place, the interface and the rules agree.
 */
export class PilotHands {
  /** Told what it does, for logs. */
  onNote: (text: string) => void = () => {}

  constructor(
    private readonly game: Game,
    /** Lets a little world time pass. */
    private readonly breathe: () => Promise<void>,
  ) {}

  /** Turns pages of talk until something is true; gives up after a while and says where it was stuck. */
  async until(what: string, test: () => boolean, seconds = 90): Promise<void> {
    const start = this.game.clock.time
    while (!test()) {
      const talk = hud.getState().balloons.find((b) => b.next)
      if (talk) talk.next?.()
      if (this.game.clock.time - start > seconds) throw new Error(`stuck waiting for: ${what} (${this.where()})`)
      await this.breathe()
    }
  }

  /** Answers a question with the given option. */
  async choose(id: string): Promise<void> {
    await this.until(`choice ${id}`, () => hud.getState().choice?.options.some((o) => o.id === id && !o.disabled) ?? false)
    hud.getState().choice?.pick(id)
    await this.breathe()
  }

  async seal(seals: number): Promise<void> {
    await this.until('seals', () => hud.getState().seal !== null)
    hud.getState().seal?.answer(seals)
    await this.breathe()
  }

  /** Sets a dial one step at a time, as clicks do. */
  async turn(id: string, value: number): Promise<void> {
    await this.until(`control ${id}`, () => hud.getState().console?.controls.some((c) => c.id === id) ?? false)
    for (let guard = 0; guard < 400; guard++) {
      const c = hud.getState().console?.controls.find((x) => x.id === id)
      if (!c || Math.abs(c.value - value) < c.step / 2) return
      c.change(c.value + Math.sign(value - c.value) * c.step)
      await this.breathe()
    }
  }

  /** Presses a button of the open machine as soon as it can be pressed. */
  async press(id: string): Promise<void> {
    await this.until(`button ${id}`, () => hud.getState().console?.actions.some((a) => a.id === id && !a.disabled) ?? false)
    hud.getState().console?.actions.find((a) => a.id === id)?.run()
    await this.breathe()
  }

  async point(id: string): Promise<void> {
    await this.until(`spot ${id}`, () => hud.getState().console?.spots.some((s) => s.id === id && s.state !== 'locked') ?? false)
    hud.getState().console?.spots.find((s) => s.id === id)?.pick()
    await this.breathe()
  }

  /** Walks up to something in the world and uses it. */
  async use(id: string): Promise<void> {
    await this.until(`thing ${id}`, () => this.game.interactions.has(id) && !this.game.held)
    this.game.interactions.request(id, this.game.player.shown)
    await this.breathe()
  }

  /** Waits for a page of the given kind and returns what it was given. */
  async page<P>(kind: string): Promise<P> {
    await this.until(`page ${kind}`, () => hud.getState().sheet?.kind === kind)
    return hud.getState().sheet?.props as P
  }

  /** What the open page currently shows, if there is one. */
  peek<P>(): P | null {
    return (hud.getState().sheet?.props as P | undefined) ?? null
  }

  /** Counts how often it was called with this name, this call included. */
  count(name: string): number {
    const n = (this.counts.get(name) ?? 0) + 1
    this.counts.set(name, n)
    return n
  }
  private readonly counts = new Map<string, number>()

  async walk(x: number, z: number): Promise<void> {
    void this.game.walkTo(x, z).catch(() => {})
    await this.until(`arrival at ${Math.round(x)}, ${Math.round(z)}`, () => Math.hypot(this.game.player.shown.x - x, this.game.player.shown.z - z) < 1.2)
  }

  private where(): string {
    const s = hud.getState()
    return JSON.stringify({
      mode: s.mode,
      balloons: s.balloons.map((b) => b.text.en.slice(0, 60)),
      choice: s.choice?.options.map((o) => o.id),
      console: s.console && { actions: s.console.actions.map((a) => `${a.id}${a.disabled ? '(off)' : ''}`), controls: s.console.controls.map((c) => `${c.id}=${c.value}`), spots: s.console.spots.length },
      sheet: s.sheet?.kind,
      prompts: s.prompts.map((p) => p.id),
      at: [Math.round(this.game.player.shown.x), Math.round(this.game.player.shown.z)],
    })
  }
}

/** How a station's recorded actions are carried out by hand. */
export interface Pilot<Form, Action> {
  /** Whatever comes before the first recorded action: greetings, lessons. */
  before?(hands: PilotHands, form: Form): Promise<void>
  act(action: Action, hands: PilotHands, form: Form): Promise<void>
  /** Whatever is left to do after the last one. */
  after?(hands: PilotHands, form: Form): Promise<void>
}
