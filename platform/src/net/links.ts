import { z } from 'zod'
import { hashString } from '@/core/rng'
import { House, Job, JobQuestion } from '@/hiring/model'
import type { Text } from '@/i18n/text'
import { Refusal } from '@/journey/refusal'
import { fromBase64, toBase64 } from './base64'
import { KNOWN } from './known'
import { squeeze, unsqueeze } from './squeeze'

/**
 * A job that travels inside its own link. It stands behind the # of the address, the part a
 * browser never sends to any server.
 *
 * What a link leaves out: how the written answers are rated. That stays with the House, and whoever
 * looks inside a link cannot find it. Everything else an applicant is owed is in there.
 */

const T = {
  cut: { en: 'This link is not complete. Mail programs sometimes cut long links. Copy the whole link, or ask whoever sent it to send it again.', fr: 'Ce lien n’est pas complet. Les messageries coupent parfois les longs liens. Copiez le lien entier, ou demandez à la personne qui l’a envoyé de le renvoyer.' },
  changed: { en: 'This link cannot be read. Something in it was changed on the way. Ask whoever sent it to send it again.', fr: 'Ce lien est illisible. Quelque chose y a changé en route. Demandez à la personne qui l’a envoyé de le renvoyer.' },
  tooLong: { en: 'This job is too long to be sent. Shorten a few of its texts.', fr: 'Cette offre est trop longue pour être envoyée. Raccourcissez quelques textes.' },
  other: { en: 'This link holds a job that this page cannot show. One of the two may be older than the other. Ask whoever sent it for a new link.', fr: 'Ce lien contient une offre que cette page ne sait pas afficher. L’un des deux est peut-être plus ancien que l’autre. Demandez un nouveau lien à la personne qui l’a envoyé.' },
} satisfies Record<string, Text>

/** Longer links are cut by some mail programs and refused by some messengers. Past this, offer the file of the job as well. */
export const SAFE_LINK = 2000

const LONGEST_CODE = 16_000
/** No job is anywhere near this long once it is unfolded. */
const LARGEST_JOB = 200_000

const KEPT: Text = { en: 'Kept by the House.', fr: 'Gardé par la Maison.' }

/** The part of a House and its job that travels. The job names its House by standing next to it. */
const Travelling = z.object({ house: House, job: Job.omit({ house: true, questions: true }).extend({ questions: z.array(JobQuestion.omit({ anchors: true })).min(1).max(2) }) })

/** A link that carries a House and one of its jobs. `base` is the address of the platform. */
export function jobLink(house: House, job: Job, base: string): string {
  return `${base.split('#', 1)[0]}#/q/${jobCode(house, job)}`
}

/** A House and its job in letters and digits: four bytes to notice a changed sign, then the squeezed content. */
export function jobCode(house: House, job: Job): string {
  const content = squeeze(Travelling.parse({ house, job }), KNOWN)
  const bytes = new Uint8Array(4 + content.length)
  bytes.set(fingerprint(content))
  bytes.set(content, 4)
  const code = toBase64(bytes)
  if (code.length > LONGEST_CODE) throw new Refusal(T.tooLong)
  return code
}

/** The House and the job inside a link. Throws a Refusal that tells the reader what to do when the link is cut, changed or from another time. */
export function readJobCode(code: string): { house: House; job: Job } {
  // Mail programs put line breaks into links, and other programs hang their own signs behind them.
  const clean = (code.split(/[?&#/]/, 1)[0] ?? '').replace(/[^A-Za-z0-9_-]/g, '')
  if (clean.length > LONGEST_CODE) throw new Refusal(T.changed)
  const bytes = fromBase64(clean)
  if (!bytes || bytes.length <= 4) throw new Refusal(T.cut)
  const content = bytes.subarray(4)
  const read = unsqueeze(content, LARGEST_JOB, KNOWN)
  if (read === 'cut') throw new Refusal(T.cut)
  if (read === 'changed' || !fingerprint(content).every((b, i) => b === bytes[i])) throw new Refusal(T.changed)
  const found = Travelling.safeParse(read.value)
  if (!found.success) throw new Refusal(T.other)
  const { house, job } = found.data
  return { house, job: { ...job, house: house.id, questions: job.questions.map((q) => ({ ...q, anchors: { low: KEPT, middle: KEPT, high: KEPT } })) } }
}

function fingerprint(content: Uint8Array): Uint8Array {
  const n = hashString(String.fromCharCode(...content))
  return Uint8Array.of(n >>> 24, n >>> 16, n >>> 8, n)
}
