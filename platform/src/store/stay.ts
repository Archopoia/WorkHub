/**
 * Asks the browser to keep this page's storage. Without it, Safari deletes everything after seven
 * days in which nobody came by, and others may when the disk is full. Some browsers ask the person,
 * so it is only called once there is something worth keeping. Gives back whether it was granted.
 */
export async function askToStay(): Promise<boolean> {
  try {
    return (await navigator.storage.persisted()) || (await navigator.storage.persist())
  } catch {
    // Old browsers and pages without https have no such thing.
    return false
  }
}
