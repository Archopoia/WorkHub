import { z } from 'zod'
import { lang, spaced, trIn, type Lang, type Text } from '@/i18n/text'

// The page's security policy forbids turning strings into code; zod checks as well without it.
z.config({ jitless: true })

/** A calendar day, YYYY-MM-DD. */
export const Day = z.iso.date()

/** A moment, ISO 8601, always with its time zone. */
export const Instant = z.iso.datetime({ offset: true })

/** A sentence of ours: both languages, always. */
export const Both = z.object({ en: z.string().min(1).max(4000), fr: z.string().min(1).max(4000) }) satisfies z.ZodType<Text>

/** Words written by somebody else: in the one language they wrote in, or in both. */
export const Phrase = z.union([z.string().trim().min(1).max(4000), Both])
export type Phrase = z.infer<typeof Phrase>

/** What a person wrote, in the reader's language where it exists. */
export function said(phrase: Phrase, language: Lang = lang()): string {
  return typeof phrase === 'string' ? spaced(language, phrase) : trIn(language, phrase)
}

const PREFIX = { house: 'h', job: 'j', application: 'a', visit: 'v', person: 'p' } as const
export type IdKind = keyof typeof PREFIX

const ALPHABET = '0123456789abcdefghjkmnpqrstvwxyz'

/** A fresh identifier, such as j-4t9xk2m7qa. Random, so it tells nothing about when, where or by whom it was made. */
export function newId(kind: IdKind): string {
  const bytes = crypto.getRandomValues(new Uint8Array(12))
  return `${PREFIX[kind]}-${Array.from(bytes, (b) => ALPHABET[b % 32]).join('')}`
}

/** Checks an identifier of one kind. */
export function idOf(kind: IdKind): z.ZodString {
  return z.string().regex(new RegExp(`^${PREFIX[kind]}-[0-9a-z-]{3,40}$`))
}
