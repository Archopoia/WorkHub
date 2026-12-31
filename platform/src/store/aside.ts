import type { Text } from '@/i18n/text'
import { thisDevice, type Device } from './device'
import type { SavedFile } from './file'
import { keepingStore, type Aside } from './keeping'

/** Said above the list of records that could not be read, beside the two buttons for the functions below. */
export const ASIDE_NOTICE: Text = {
  en: 'Something kept on this device can no longer be read. It was put aside and everything else opened as usual. You can save it as a file, for somebody who may still get something out of it, and then remove it here.',
  fr: 'Quelque chose qui était gardé sur cet appareil n’est plus lisible. Nous l’avons mis de côté, et tout le reste s’est ouvert normalement. Vous pouvez l’enregistrer dans un fichier, pour quelqu’un qui saurait encore en tirer quelque chose, puis le retirer d’ici.',
}

/** Everything that could not be read, exactly as it was found, each piece under a sentence on what it was. */
export function asideFile(now: string, aside: readonly Aside[] = keepingStore.getState().aside): SavedFile {
  return {
    name: `workhub-damaged-${now.slice(0, 10)}.json`,
    type: 'application/json',
    content: `${JSON.stringify(aside.map(({ says, key, raw }) => ({ ...says, key, record: raw })), null, 2)}\n`,
  }
}

/** Removes what could not be read from this device, on every shelf. */
export async function dropAside({ journeys, houses, board }: Pick<Device, 'journeys' | 'houses' | 'board'> = thisDevice): Promise<void> {
  await Promise.all([journeys.dropAside(), houses.dropAside(), board.dropAside()])
}
