import { z } from 'zod'
import { createStore, type StoreApi } from 'zustand/vanilla'
import { House, Job } from '@/hiring/model'
import { trBoth, type Text } from '@/i18n/text'
import { closed } from '@/journey/ledger'
import { Refusal } from '@/journey/refusal'
import type { Mailbox } from '@/net/mailbox'
import { catalogue } from '@/quests/catalogue'
import { SPRINGS } from '@/quests/river'
import { deviceShelf, type Shelf } from './db'
import { wordsIn } from './dig'
import { exampleOffers, type Offer } from './examples'
import { houseStore, type HouseStore } from './house'
import { keep, type Keeper, type Shape } from './keep'
import { mailbox } from './mailbox'

/** An open job on the board. */
export interface OpenJob extends Offer {
  /** How many people have applied so far. Null when nobody can know, because the job came by link or lives here. */
  applications: number | null
}

/** Every open job in the desert, wherever it came from. */
export interface BoardState {
  /** In the order in which springs are given out: the examples were here first, then by the day of publication. */
  open: OpenJob[]
  /** 'examples': nothing here is real. 'links': at least one job is, it came by link or belongs to the House in this browser. */
  source: 'examples' | 'links' | 'mailbox'
  ready: boolean
  /** Why the jobs of the mailbox are missing. */
  trouble: Text | null
}

export interface BoardStore extends StoreApi<BoardState>, Pick<Keeper<Offer[]>, 'dropAside' | 'forget'> {
  /** Reads what is on the device and asks the mailbox, if there is one. Every page that shows jobs calls it when it opens. */
  load(): Promise<void>
  /** Keeps a job that came by link or as a file, so that its spring is still there tomorrow. */
  add(offer: Offer): Promise<void>
}

const Kept = z.object({ house: House, job: Job })

const T = {
  lost: {
    en: 'The job “{job}” could not be read. Open its link again, or ask {house} for a new one.',
    fr: 'Le poste « {job} » est illisible. Ouvrez à nouveau son lien, ou demandez-en un nouveau à {house}.',
  },
  someJob: { en: 'without a title', fr: 'sans titre' },
  theHouse: { en: 'the House', fr: 'la Maison' },
} satisfies Record<string, Text>

/** Jobs that came by link, each under its own id. */
const receivedShape: Shape<Offer[]> = {
  nothing: [],
  split: (offers) => new Map(offers.map((o) => [`jobs/${o.job.id}`, o])),
  join: (read) => read.all('jobs', Kept),
  tell: (_, raw) => trBoth(T.lost, { job: wordsIn(raw, ['job', 'title'], T.someJob), house: wordsIn(raw, ['house', 'name'], T.theHouse) }),
}

/** A board on a shelf. The page uses `boardStore`; tests bring a shelf, a House and a mailbox of their own. */
export function makeBoardStore(shelf: Shelf, houses: HouseStore, box: Pick<Mailbox, 'here' | 'jobs'>): BoardStore {
  const store = createStore<BoardState>(() => ({ open: [], source: 'examples', ready: false, trouble: null }))
  let received: Offer[] = []
  let posted: OpenJob[] = []
  let invented: Offer[] | null = null

  const show = (news: Partial<BoardState> = {}): void => {
    const now = new Date().toISOString()
    const { house, desks } = houses.getState()
    // The House's own copy is the truth about its jobs, then what it has posted, then an old link.
    const real = new Map<string, OpenJob>()
    for (const offer of [...received, ...posted, ...(house ? desks.map(({ job }) => ({ house, job })) : [])]) {
      const known = real.get(offer.job.id)
      if (known && known.job.edition > offer.job.edition) continue
      real.set(offer.job.id, { applications: known?.applications ?? null, ...offer })
    }
    const open = [...real.values()].filter(({ job }) => !closed(job, now)).toSorted((a, b) => Date.parse(a.job.publishedOn) - Date.parse(b.job.publishedOn))
    // Until the mailbox has answered nobody knows whether examples are needed. Where springs run short, real Houses come first.
    const wanted = posted.length === 0 && (news.ready ?? store.getState().ready)
    const examples = wanted ? (invented ??= exampleOffers(catalogue(), now)).slice(0, Math.max(0, SPRINGS.length - open.length)) : []
    store.setState({ ...news, open: [...examples.map((o) => ({ ...o, applications: null })), ...open], source: posted.length > 0 ? 'mailbox' : open.length > 0 ? 'links' : 'examples' })
  }

  const keeper = keep('board', shelf, receivedShape, (offers) => {
    received = offers
    show()
  })
  houses.subscribe((now, before) => {
    if (now.house !== before.house || now.desks.length !== before.desks.length || now.desks.some((d, i) => d.job !== before.desks[i]?.job)) show()
  })

  const ask = async (): Promise<Text | null> => {
    if (!box.here) return null
    try {
      posted = await box.jobs()
      return null
    } catch (error) {
      if (error instanceof Refusal) return error.text
      throw error
    }
  }

  return Object.assign(store, {
    dropAside: keeper.dropAside,
    forget: keeper.forget,
    async load(): Promise<void> {
      await Promise.all([keeper.load(), houses.load()])
      const now = new Date().toISOString()
      if (received.some(({ job }) => closed(job, now))) await keeper.change((offers) => offers.filter(({ job }) => !closed(job, now)))
      show({ trouble: await ask(), ready: true })
    },
    async add({ house, job }: Offer): Promise<void> {
      // An example is always there already, with days that lie ahead.
      if (!house.example) await keeper.change((offers) => [...offers.filter((o) => o.job.id !== job.id), { house, job }])
    },
  })
}

export const boardStore: BoardStore = makeBoardStore(deviceShelf('board'), houseStore, mailbox)
