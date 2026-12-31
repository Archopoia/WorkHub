import { collectApplications } from './arrivals'
import { deskStoreFor, exampleStore } from './exampleStore'

/** Looks once for whatever is new at the desk of a job. In a real House that is what lies in the mailbox; at the example the invented people play on. */
export async function lookAgain(job: string): Promise<void> {
  if (deskStoreFor(job) === exampleStore) await exampleStore.playOn()
  else await collectApplications()
}
