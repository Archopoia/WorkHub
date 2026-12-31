import { createStore } from 'zustand/vanilla'

/**
 * What is printed on the keys of this keyboard, by physical key: the one that says Q on an
 * English keyboard says A on a French one. Some browsers know; elsewhere it is learned from
 * what is typed.
 */
export const keyNames = createStore<Readonly<Record<string, string>>>(() => ({}))

/** Letters that sit elsewhere on the keyboards of France and Belgium. */
const AZERTY: Readonly<Record<string, string>> = { KeyQ: 'A', KeyA: 'Q', KeyW: 'Z', KeyZ: 'W' }

interface KeyboardLayout {
  getLayoutMap(): Promise<ReadonlyMap<string, string>>
}

/** Asks the browser for the names of the letters, where it can tell. */
export function askKeyNames(): void {
  const { navigator } = globalThis as { navigator?: Navigator & { keyboard?: KeyboardLayout } }
  void navigator?.keyboard?.getLayoutMap().then(
    (map) => keyNames.setState(Object.fromEntries([...map].filter(([code]) => code.startsWith('Key')).map(([code, name]) => [code, name.toUpperCase()]))),
    () => {},
  )
}

/** Remembers what a key says when it is pressed. */
export function learnKeyName({ code, key }: Pick<KeyboardEvent, 'code' | 'key'>): void {
  const name = key.toUpperCase()
  if (code.startsWith('Key') && [...key].length === 1 && keyNames.getState()[code] !== name) keyNames.setState({ [code]: name })
}

/** The letter on a key, as well as it is known. */
export function letterOn(code: string, known: Readonly<Record<string, string>>): string {
  const french = /^fr(-(FR|BE))?$/i.test(globalThis.navigator?.language ?? '')
  return known[code] ?? (french ? AZERTY[code] : undefined) ?? code.replace(/^Key/, '')
}
