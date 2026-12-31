import { Mailbox } from '@/net/mailbox'

/** The mailbox behind this page, or one that quietly does nothing where there is none. One for the whole page, because it learns how far its clock is from ours. */
export const mailbox = new Mailbox()
