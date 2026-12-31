import { Refusal } from '@/journey/refusal'
import { fromBase64, toBase64 } from './base64'

/**
 * Sealing: anybody can close an envelope for a House, only the House can open it.
 *
 * Every envelope gets a key of its own. A fresh pair is made for it (ECDH on P-256), the secret it
 * shares with the receiver is stretched by HKDF, bound to both public halves, and AES-GCM closes
 * the content with it. AES-GCM also notices every changed byte. The fresh public half travels in front:
 *
 *   65 bytes  public half of the fresh pair
 *   the rest  the closed content, with 16 bytes that prove nobody touched it
 *
 * The same pair of keys also signs, so that a House can show a mailbox who it is.
 */

const T = {
  noTools: { en: 'This page can only seal and open things over a secure connection. Open it with an address that starts with https.', fr: 'Cette page ne peut sceller et ouvrir que par une connexion sécurisée. Ouvrez-la avec une adresse qui commence par https.' },
  badKey: { en: 'The key of the receiver cannot be read. Ask for a new link.', fr: 'La clé du destinataire est illisible. Demandez un nouveau lien.' },
  closed: { en: 'This cannot be opened. It was sealed for somebody else, or something in it was changed on the way. Ask for it to be sent again.', fr: 'Impossible d’ouvrir ceci. Le contenu a été scellé pour quelqu’un d’autre, ou modifié en route. Demandez un nouvel envoi.' },
}

const AGREE = { name: 'ECDH', namedCurve: 'P-256' }
const SIGN = { name: 'ECDSA', namedCurve: 'P-256', hash: 'SHA-256' }
/** A point of P-256, written out: a leading 4, then 32 bytes for x and 32 for y. */
const POINT = 65
const TAG = 16
const PURPOSE = new TextEncoder().encode('workhub envelope')

type Bytes = Uint8Array<ArrayBuffer>

/** A new pair of keys. The private half is kept as a JSON Web Key, so that it can be stored and taken away like everything else a person owns. */
export async function makeKeys(): Promise<{ publicKey: string; privateKey: JsonWebKey }> {
  const pair = await tools().generateKey(AGREE, true, ['deriveBits'])
  const { kty, crv, x, y, d } = await tools().exportKey('jwk', pair.privateKey)
  // Without its list of uses, the same key can both open and sign.
  return { publicKey: toBase64(new Uint8Array(await tools().exportKey('raw', pair.publicKey))), privateKey: { kty, crv, x, y, d } }
}

/** Closes bytes so that only the holder of the other half of `publicKey` can open them. */
export async function seal(bytes: Uint8Array, publicKey: string): Promise<Uint8Array> {
  const to = fromBase64(publicKey)
  const receiver = to && (await point(to))
  if (!receiver) throw new Refusal(T.badKey)
  const fresh = await tools().generateKey(AGREE, false, ['deriveBits'])
  const from = new Uint8Array(await tools().exportKey('raw', fresh.publicKey))
  const { key, iv } = await envelope(fresh.privateKey, receiver, from, to)
  return joined(from, new Uint8Array(await tools().encrypt({ name: 'AES-GCM', iv }, key, new Uint8Array(bytes))))
}

/** Opens what was sealed for this key. Anything changed, cut or meant for somebody else is refused with a sentence that can be shown. */
export async function unseal(bytes: Uint8Array, privateKey: JsonWebKey): Promise<Uint8Array> {
  const from = new Uint8Array(bytes.subarray(0, POINT))
  const sender = await point(from)
  const own = await tools().importKey('jwk', privateKey, AGREE, false, ['deriveBits'])
  if (!sender || bytes.length < POINT + TAG) throw new Refusal(T.closed)
  const { key, iv } = await envelope(own, sender, from, publicHalf(privateKey))
  try {
    return new Uint8Array(await tools().decrypt({ name: 'AES-GCM', iv }, key, new Uint8Array(bytes.subarray(POINT))))
  } catch {
    throw new Refusal(T.closed)
  }
}

/** Signs a text, so that a mailbox can tell a House from somebody who only knows its name. */
export async function sign(text: string, privateKey: JsonWebKey): Promise<string> {
  const key = await tools().importKey('jwk', privateKey, SIGN, false, ['sign'])
  return toBase64(new Uint8Array(await tools().sign(SIGN, key, new TextEncoder().encode(text))))
}

/** The key and the starting value of one envelope. Both sides come to the same, and nobody in between does. */
async function envelope(own: CryptoKey, other: CryptoKey, from: Bytes, to: Bytes): Promise<{ key: CryptoKey; iv: Bytes }> {
  const shared = await tools().deriveBits({ name: 'ECDH', public: other }, own, 256)
  const stretch = await tools().importKey('raw', shared, 'HKDF', false, ['deriveBits'])
  const bits = await tools().deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: joined(PURPOSE, from, to) }, stretch, (32 + 12) * 8)
  return { key: await tools().importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']), iv: new Uint8Array(bits.slice(32)) }
}

/** A public key ready to be used, or null when these bytes are not one. */
async function point(bytes: Bytes): Promise<CryptoKey | null> {
  try {
    return await tools().importKey('raw', bytes, AGREE, false, [])
  } catch (error) {
    if (error instanceof Refusal) throw error
    return null
  }
}

/** The half everybody may know, read from the private one. */
export function publicHalf({ x, y }: JsonWebKey): Uint8Array<ArrayBuffer> {
  return joined(Uint8Array.of(4), fromBase64(x ?? '') ?? Uint8Array.of(), fromBase64(y ?? '') ?? Uint8Array.of())
}

function joined(...parts: readonly Uint8Array[]): Bytes {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const part of parts) {
    all.set(part, at)
    at += part.length
  }
  return all
}

/** Browsers hide these tools on pages without https. */
function tools(): SubtleCrypto {
  const subtle: SubtleCrypto | undefined = globalThis.crypto?.subtle
  if (!subtle) throw new Refusal(T.noTools)
  return subtle
}
