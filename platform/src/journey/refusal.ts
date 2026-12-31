import type { Text } from '@/i18n/text'

/**
 * Thrown by every step of a journey that makes no sense where it stands. `text` is shown to the
 * person as it is, so no page ever has to invent a reason or show a code.
 */
export class Refusal extends Error {
  override readonly name = 'Refusal'
  readonly text: Text

  constructor(text: Text) {
    super(text.en)
    this.text = text
  }
}
