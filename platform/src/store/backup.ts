import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { trBoth, type Lang, type Text } from '@/i18n/text'
import type { Journey } from '@/journey/model'
import { Refusal } from '@/journey/refusal'
import { dated, together } from '@/journey/words'
import { OwnKey } from '@/net/parcels'
import { houseWords, journeyWords } from './contents'
import { thisDevice, type Device } from './device'
import type { SavedFile } from './file'
import { houseShape, type Household } from './houseShape'
import { journeyShape } from './journeyShape'
import { joinRecords, type Shape } from './keep'

/**
 * A whole journey, or a House with its desks, as one file that a person can keep, move to another
 * device and look into. It is a zip of small readable files, one for each record, with a page of
 * plain words on top. Reading it goes through the same checks as reading the device, so a file
 * with a damaged part still brings back everything else.
 */
export type Backup = {
  /** What is in the file and what it would replace. Said before anything is replaced. */
  says: Text
  /** What could not be read in it. */
  damaged: Text[]
} & ({ holds: 'journey'; journey: Journey } | { holds: 'house'; household: Household; keys: ReadonlyMap<string, JsonWebKey> })

const T = {
  noBackup: {
    en: 'This is not a saved journey or a saved House. Nothing was changed.',
    fr: 'Ce n’est ni un voyage ni une Maison enregistrés. Rien n’a été changé.',
  },
  holds: { en: 'This file holds {what}.', fr: 'Ce fichier contient {what}.' },
  replaces: {
    en: 'If you open it, it takes the place of what is on this device: {what}.',
    fr: 'Si vous l’ouvrez, il prend la place de ce qui est sur cet appareil : {what}.',
  },
  savedOn: { en: 'Saved on {day}: {what}.', fr: 'Enregistré le {day} : {what}.' },
  open: {
    en: 'To open it on another device, open WorkHub there and choose this file as it is. There is no need to unpack it.',
    fr: 'Pour l’ouvrir sur un autre appareil, ouvrez WorkHub là-bas et choisissez ce fichier tel quel. Il n’y a rien à décompresser.',
  },
  look: {
    en: 'The small files beside this page can be read with any text editor. They are everything that is kept, in the words the program uses.',
    fr: 'Les petits fichiers à côté de cette page se lisent avec n’importe quel éditeur de texte. C’est tout ce qui est gardé, dans les mots du programme.',
  },
  own: {
    en: 'The keys that open the answers of Houses are in here too. Keep this file where nobody else can open it.',
    fr: 'Les clés qui ouvrent les réponses des Maisons sont aussi dedans. Gardez ce fichier là où personne d’autre ne peut l’ouvrir.',
  },
  trusted: {
    en: 'It holds names, contacts and answers of people who trusted you with them, and the key that opens their applications. Keep it where only those who decide can open it, and delete it when you no longer need it.',
    fr: 'Il contient les noms, les contacts et les réponses de personnes qui vous ont fait confiance, et la clé qui ouvre leurs candidatures. Gardez-le là où seules les personnes qui décident peuvent l’ouvrir, et supprimez-le quand il ne sert plus.',
  },
}

/** The journey as a file to take along. */
export function journeyFile(journey: Journey, now: string): SavedFile & { content: Uint8Array } {
  return packed('journey', journeyShape.split(journey), [trBoth(T.savedOn, { day: dated(now), what: journeyWords(journey) }), T.open, T.look, T.own], now)
}

/** The House with all its desks as a file to take along. Its keys come with it, because without them no application that is still on its way could be opened. */
export async function houseFile({ houses, keys }: Pick<Device, 'houses' | 'keys'>, now: string): Promise<SavedFile & { content: Uint8Array }> {
  const household = houses.getState()
  const records = houseShape.split(household)
  for (const [publicKey, key] of await keys.all()) records.set(`${KEYS}${publicKey}`, key)
  return packed('house', records, [trBoth(T.savedOn, { day: dated(now), what: houseWords(household) }), T.open, T.look, T.trusted], now)
}

/** Reads a file somebody has chosen, and changes nothing yet. Throws a Refusal with a sentence when it is something else. */
export async function readBackup(bytes: Uint8Array, { journeys, houses }: Pick<Device, 'journeys' | 'houses'> = thisDevice): Promise<Backup> {
  const files = unpacked(bytes)
  // Otherwise the sentence could keep quiet about something that would be lost.
  await Promise.all([journeys.load(), houses.load()])
  const under = (folder: string): Map<string, unknown> => new Map([...files].flatMap(([name, raw]) => (name.startsWith(`${folder}/`) ? [[name.slice(folder.length + 1), raw] as const] : [])))

  const { found: journey, damaged } = checked(under('journey'), journeyShape)
  if (journey) {
    const mine = journeys.getState().journey
    return { holds: 'journey', journey, damaged, says: told(journeyWords(journey), mine && journeyWords(mine)) }
  }
  const all = under('house')
  const { found: household, damaged: lost } = checked(new Map([...all].filter(([key]) => !key.startsWith(KEYS))), houseShape)
  if (!household.house && household.desks.length === 0) throw new Refusal(T.noBackup)
  const mine = houses.getState()
  const keys = [...all].flatMap(([key, raw]) => {
    const own = OwnKey.safeParse(raw)
    return key.startsWith(KEYS) && own.success ? [[key.slice(KEYS.length), own.data] as const] : []
  })
  return { holds: 'house', household, keys: new Map(keys), damaged: lost, says: told(houseWords(household), mine.house || mine.desks.length > 0 ? houseWords(mine) : null) }
}

/** Puts what a file holds in the place of what is on the device. Called once the person has read `says` and agreed. */
export async function restore(backup: Backup, { journeys, houses, keys }: Pick<Device, 'journeys' | 'houses' | 'keys'> = thisDevice): Promise<void> {
  if (backup.holds === 'journey') return journeys.change(() => backup.journey)
  await keys.put(backup.keys)
  await houses.change(() => backup.household)
}

const README = 'README.txt'
const KEYS = 'keys/'

/** Nobody has a journey this large. A small file from a stranger can unfold into gigabytes. */
const LARGEST = 200_000_000

function packed(folder: 'journey' | 'house', records: ReadonlyMap<string, unknown>, lines: readonly Text[], now: string): SavedFile & { content: Uint8Array } {
  const page = (l: Lang): string => ['WorkHub', ...lines.map((line) => line[l])].join('\n\n')
  const files = [...records].map(([key, value]) => [`${folder}/${key}.json`, strToU8(`${JSON.stringify(value, null, 2)}\n`)] as const)
  return {
    name: `workhub-${folder}-${now.slice(0, 10)}.zip`,
    type: 'application/octet-stream',
    content: zipSync({ [README]: strToU8(`${page('en')}\n\n\n${page('fr')}\n`), ...Object.fromEntries(files) }, { mtime: new Date(now) }),
  }
}

/** Every record in a file, by its name without its ending. */
function unpacked(bytes: Uint8Array): Map<string, unknown> {
  let room = LARGEST
  try {
    const files = unzipSync(bytes, { filter: ({ name, originalSize }) => name.endsWith('.json') && (room -= originalSize) > 0 })
    return new Map(Object.entries(files).map(([name, content]) => [name.slice(0, -'.json'.length), parsed(strFromU8(content))]))
  } catch {
    throw new Refusal(T.noBackup)
  }
}

/** What stands in a file. One that is not JSON any more is handed on as it is, and the check says what it was. */
function parsed(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

function checked<S>(records: ReadonlyMap<string, unknown>, shape: Shape<S>): { found: S; damaged: Text[] } {
  const { found, spoilt } = joinRecords(records, shape)
  return { found, damaged: [...spoilt].map(([key, raw]) => shape.tell(key, raw)) }
}

function told(what: Text, instead: Text | null): Text {
  const holds = trBoth(T.holds, { what })
  return instead ? together([holds, trBoth(T.replaces, { what: instead })]) : holds
}
