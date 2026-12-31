const KEY = 'workhub.sought'

/** The job somebody came for by its link, for as long as the tab is open: in the world its House is the first they meet. */
export const sought = {
  get(): string | null {
    try {
      return sessionStorage.getItem(KEY)
    } catch {
      return null
    }
  },
  set(job: string): void {
    try {
      sessionStorage.setItem(KEY, job)
    } catch {
      // Without a store they meet everybody in the usual order.
    }
  },
}
