import type { Text } from '@/i18n/text'
import type { Actor } from './Actor'
import { pending, SceneLeft } from './Clockwork'
import { hud, setHud } from './hud'

/** What somebody may type when they are asked something: a name, an answer. */
export interface Field {
  /** Most characters that fit. */
  most: number
  value: string
  /** Room for several lines. */
  long?: boolean
  kind?: 'name' | 'email'
  /** An empty answer is an answer, too. */
  free?: boolean
}

/** What somebody has just said to the player, who answers with a key or in writing. */
export interface TalkView {
  speaker: Text
  text: Text
  /** What the first key answers, and the second one if there are two ways. */
  yes: Text
  no: Text | null
  field: Field | null
  answer(value: string | boolean): void
}

const NEXT: Text = { en: 'Go on', fr: 'Continuer' }
const SAY: Text = { en: 'Say it', fr: 'Répondre' }
/** Metres after which somebody has walked away from a conversation. */
const GONE = 7

/** A conversation: one person speaks at a time, and nothing goes on before the player has answered. Walking away ends it. */
export class Talk {
  constructor(
    private readonly murmur: (who: Actor, text: Text) => void,
    private readonly far: (who: Actor) => number,
  ) {}

  get open(): boolean {
    return hud.getState().talk !== null
  }

  /** Says something and waits until the player wants to hear more. */
  async say(who: Actor, text: Text, signal?: AbortSignal): Promise<void> {
    await this.ask(who, text, { yes: NEXT }, signal)
  }

  /** Puts a question with two answers. True for the first. */
  async choose(who: Actor, text: Text, yes: Text, no: Text, signal?: AbortSignal): Promise<boolean> {
    return (await this.ask(who, text, { yes, no }, signal)) === true
  }

  /** Puts a question that is answered in the player's own words. */
  async write(who: Actor, text: Text, field: Field, signal?: AbortSignal): Promise<string> {
    return String(await this.ask(who, text, { yes: SAY, field }, signal)).trim()
  }

  /** A key was pressed; true when it belonged to the conversation. */
  press(verb: 'use' | 'call'): boolean {
    const { talk } = hud.getState()
    if (!talk) return false
    if (!talk.field && (verb === 'use' || talk.no)) talk.answer(verb === 'use')
    return true
  }

  /** Whoever walks away has ended the conversation. */
  tick(): void {
    if (this.with && this.far(this.with) > GONE) this.leave?.()
  }

  private with: Actor | null = null
  private leave: (() => void) | null = null

  private ask(who: Actor, text: Text, { yes, no = null, field = null }: { yes: Text; no?: Text | null; field?: Field | null }, signal?: AbortSignal): Promise<string | boolean> {
    this.leave?.()
    who.gesture('here')
    this.murmur(who, text)
    return new Promise((resolve, reject) => {
      const end = new AbortController()
      const over = (): void => end.abort()
      signal?.addEventListener('abort', over)
      this.with = who
      this.leave = over
      pending<string | boolean>(end.signal, (answer) => {
        const view: TalkView = { speaker: who.name, text, yes, no, field, answer }
        setHud({ talk: view, words: [] })
        return () => {
          if (hud.getState().talk === view) setHud({ talk: null })
        }
      })
        .finally(() => {
          signal?.removeEventListener('abort', over)
          if (this.leave === over) this.with = this.leave = null
        })
        .then(resolve, () => reject(new SceneLeft()))
    })
  }
}
