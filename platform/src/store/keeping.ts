import { createStore } from 'zustand/vanilla'
import type { Text } from '@/i18n/text'
import type { ShelfName } from './db'

/** How well things are kept right now. Pages show it whenever there is something a person should know. */
export interface Keeping {
  /** 'window': this browser keeps nothing, and everything is gone when the window closes. */
  kept: 'device' | 'window'
  /** Something that went wrong and that the person can do something about. */
  trouble: Text | null
  /** Records that could not be read. They are out of the way and can be taken along as a file. */
  aside: readonly Aside[]
}

/** A record nobody can read any more, exactly as it was found. */
export interface Aside {
  shelf: ShelfName
  key: string
  /** What it was, as far as it can still be told, and what to do about it. */
  says: Text
  raw: unknown
}

export const keepingStore = createStore<Keeping>(() => ({ kept: 'device', trouble: null, aside: [] }))

/** Said wherever `kept` is 'window'. */
export const KEPT_IN_WINDOW: Text = {
  en: 'This window does not keep anything. Private windows and some settings forbid it. Save what is yours as a file before you close it.',
  fr: 'Cette fenêtre ne garde rien. Les fenêtres privées et certains réglages l’interdisent. Enregistrez ce qui est à vous dans un fichier avant de la fermer.',
}

/** Said when something could not be deleted here. */
export const UNDELETED: Text = {
  en: 'This browser did not let us delete everything. Open its settings and delete the data of this website there.',
  fr: 'Ce navigateur ne nous a pas laissés tout effacer. Ouvrez ses réglages et supprimez-y les données de ce site.',
}
