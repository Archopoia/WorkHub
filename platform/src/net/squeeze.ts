import { deflateSync, FlateErrorCode, Inflate, strFromU8, strToU8 } from 'fflate'

/** Anything that can be written as JSON, made small. `known` is a text both ends have, so that it need not travel. */
export function squeeze(value: unknown, known = ''): Uint8Array {
  return deflateSync(strToU8(JSON.stringify(value)), { level: 9, dictionary: strToU8(known) })
}

/**
 * The value again, or what is wrong with it: a part is missing, or a part was changed.
 * It stops at `most` bytes, because a few kilobytes from a stranger can unfold into gigabytes.
 */
export function unsqueeze(bytes: Uint8Array, most: number, known = ''): { value: unknown } | 'cut' | 'changed' {
  const parts: Uint8Array[] = []
  let size = 0
  try {
    const out = new Inflate({ dictionary: strToU8(known) }, (part) => {
      size += part.length
      if (size > most) throw new Error('too much')
      parts.push(part)
    })
    // In portions, so that the limit is noticed long before everything is unfolded.
    for (let at = 0; at < bytes.length; at += 1024) out.push(bytes.slice(at, at + 1024), at + 1024 >= bytes.length)
    const all = new Uint8Array(size)
    let at = 0
    for (const part of parts) {
      all.set(part, at)
      at += part.length
    }
    return { value: JSON.parse(strFromU8(all)) }
  } catch (error) {
    return error instanceof Error && 'code' in error && error.code === FlateErrorCode.UnexpectedEOF ? 'cut' : 'changed'
  }
}
