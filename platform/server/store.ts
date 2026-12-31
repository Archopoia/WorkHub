import { DatabaseSync } from 'node:sqlite'
import type { Stamp } from './beats.ts'

export interface JobRow {
  id: string
  /** Public key of the House that published it. Nobody else can change it or collect its applications. */
  key: string
  code: string
  closed: number | null
  applications: number
}

export interface ApplicationRow {
  id: string
  job: string
  token: string
  entropy: string | null
  /** Null until it is handed in, and again once it is withdrawn. */
  dossier: Uint8Array | null
  withdrawn: 0 | 1
}

const JOBS = 'SELECT id, key, code, closed, (SELECT count(*) FROM applications WHERE job = jobs.id AND dossier IS NOT NULL) AS applications FROM jobs'

const DAY = 86_400_000
/** Far more than the beats of the longest quest. */
const MOST_BEATS = 3000

/**
 * Everything the mailbox keeps, in one SQLite file: jobs that are public anyway, envelopes nobody
 * here can open, and when fingerprints of a record came in. No name of a person, no address and no
 * place is in it, and no time that nothing depends on.
 */
export class Store {
  private readonly db: DatabaseSync

  constructor(file: string, megabytes: number) {
    // Waits a moment when somebody makes a copy or looks into the file at the same time.
    this.db = new DatabaseSync(file, { timeout: 5000 })
    // What is deleted is overwritten, so that it cannot be read from the file afterwards.
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA secure_delete = ON;
      PRAGMA max_page_count = ${Math.max(1, Math.round((megabytes * 1024 * 1024) / 4096))};
      CREATE TABLE IF NOT EXISTS jobs (id TEXT PRIMARY KEY, house TEXT NOT NULL, key TEXT NOT NULL, code TEXT NOT NULL, answers_by INTEGER NOT NULL, closed INTEGER) STRICT;
      CREATE TABLE IF NOT EXISTS applications (id TEXT PRIMARY KEY, job TEXT NOT NULL REFERENCES jobs ON DELETE CASCADE, token TEXT NOT NULL, entropy TEXT, dossier BLOB, withdrawn INTEGER NOT NULL DEFAULT 0) STRICT;
      CREATE INDEX IF NOT EXISTS applications_of_a_job ON applications (job);
      CREATE TABLE IF NOT EXISTS replies (application TEXT NOT NULL REFERENCES applications ON DELETE CASCADE, sealed BLOB NOT NULL, UNIQUE (application, sealed)) STRICT;
      CREATE TABLE IF NOT EXISTS beats (application TEXT NOT NULL REFERENCES applications ON DELETE CASCADE, link TEXT NOT NULL, first INTEGER NOT NULL, last INTEGER NOT NULL, PRIMARY KEY (application, link)) STRICT, WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS progress (application TEXT PRIMARY KEY REFERENCES applications ON DELETE CASCADE, sealed BLOB NOT NULL, on_time INTEGER NOT NULL) STRICT;
      CREATE TABLE IF NOT EXISTS given_out (entropy TEXT PRIMARY KEY, on_time INTEGER NOT NULL) STRICT, WITHOUT ROWID;
    `)
  }

  openJobs(): JobRow[] {
    return this.all<JobRow>(`${JOBS} WHERE closed IS NULL ORDER BY id`)
  }

  job(id: string): JobRow | undefined {
    return this.all<JobRow>(`${JOBS} WHERE id = ?`, id)[0]
  }

  /** Puts a job up or changes it. False when this House has published with another key before. */
  putJob(id: string, house: string, key: string, code: string, answersBy: number): boolean {
    if (this.all('SELECT 1 FROM jobs WHERE house = ? AND key <> ?', house, key).length > 0) return false
    this.run('INSERT INTO jobs (id, house, key, code, answers_by) VALUES (?, ?, ?, ?, ?) ON CONFLICT (id) DO UPDATE SET code = excluded.code, answers_by = excluded.answers_by', id, house, key, code, answersBy)
    return true
  }

  closeJob(id: string, now: number): void {
    this.run('UPDATE jobs SET closed = ? WHERE id = ? AND closed IS NULL', now, id)
  }

  /** Remembers fresh numbers until an application is dealt from them. */
  giveOut(entropy: string, now: number): void {
    this.run('INSERT INTO given_out (entropy, on_time) VALUES (?, ?)', entropy, now)
  }

  application(id: string): ApplicationRow | undefined {
    return this.all<ApplicationRow>('SELECT id, job, token, entropy, dossier, withdrawn FROM applications WHERE id = ?', id)[0]
  }

  begin(id: string, job: string, token: string): void {
    this.run('INSERT INTO applications (id, job, token) VALUES (?, ?, ?)', id, job, token)
  }

  /** Ties an application to numbers that were given out here. Each set of numbers serves one application, and the first one stays. */
  dealtFrom(id: string, entropy: string): void {
    if (this.run('DELETE FROM given_out WHERE entropy = ?', entropy) === 1) this.run('UPDATE applications SET entropy = ? WHERE id = ? AND entropy IS NULL', entropy, id)
  }

  beat(id: string, link: string, now: number): void {
    const [count] = this.all<{ beats: number }>('SELECT count(*) AS beats FROM beats WHERE application = ?', id)
    if (count && count.beats < MOST_BEATS)
      this.run('INSERT INTO beats (application, link, first, last) VALUES (?, ?, ?, ?) ON CONFLICT DO UPDATE SET last = excluded.last', id, link, now, now)
  }

  beats(id: string): Map<string, Stamp> {
    return new Map(this.all<Stamp & { link: string }>('SELECT link, first, last FROM beats WHERE application = ?', id).map(({ link, first, last }) => [link, { first, last }]))
  }

  /** Keeps how far somebody has come, and nothing of what lay there before. Whoever has handed in is not followed any more. */
  share(id: string, sealed: Uint8Array, now: number): void {
    this.run('INSERT INTO progress (application, sealed, on_time) SELECT id, ?, ? FROM applications WHERE id = ? AND dossier IS NULL ON CONFLICT (application) DO UPDATE SET sealed = excluded.sealed, on_time = excluded.on_time', sealed, now, id)
  }

  /** Everybody who is still on the road for a job. */
  players(job: string): Array<{ id: string; sealed: Uint8Array; on_time: number }> {
    return this.all('SELECT applications.id AS id, sealed, on_time FROM progress JOIN applications ON applications.id = application WHERE job = ? ORDER BY applications.id', job)
  }

  handIn(id: string, dossier: Uint8Array): void {
    this.run('UPDATE applications SET dossier = ? WHERE id = ?', dossier, id)
    this.run('DELETE FROM progress WHERE application = ?', id)
  }

  /** Applications that were handed in, by their random ids, so that the order tells nothing about who came first. */
  handedIn(job: string): Array<{ id: string; withdrawn: boolean }> {
    return this.all<{ id: string; withdrawn: number }>('SELECT id, withdrawn FROM applications WHERE job = ? AND (dossier IS NOT NULL OR withdrawn = 1) ORDER BY id', job).map(({ id, withdrawn }) => ({ id, withdrawn: withdrawn === 1 }))
  }

  /** Forgets an application. Of one that the House may have collected, the id stays, so that the House can be told. */
  withdraw(id: string): void {
    this.erase(() => {
      this.run('DELETE FROM replies WHERE application = ?', id)
      this.run('DELETE FROM beats WHERE application = ?', id)
      this.run('DELETE FROM progress WHERE application = ?', id)
      this.run('DELETE FROM applications WHERE id = ? AND dossier IS NULL', id)
      this.run("UPDATE applications SET dossier = NULL, entropy = NULL, token = '', withdrawn = 1 WHERE id = ?", id)
    })
  }

  reply(id: string, sealed: Uint8Array): void {
    this.run('INSERT OR IGNORE INTO replies (application, sealed) VALUES (?, ?)', id, sealed)
  }

  replies(id: string): Uint8Array[] {
    return this.all<{ sealed: Uint8Array }>('SELECT sealed FROM replies WHERE application = ? ORDER BY rowid', id).map((r) => r.sealed)
  }

  /** Deletes everything about jobs that ended more than `keepDays` ago, what was begun for ended jobs and never sent, and numbers nobody used. */
  purge(now: number, keepDays: number): void {
    this.erase(() => {
      this.run('DELETE FROM jobs WHERE coalesce(closed, answers_by) < ?', now - keepDays * DAY)
      this.run('DELETE FROM applications WHERE dossier IS NULL AND withdrawn = 0 AND job IN (SELECT id FROM jobs WHERE coalesce(closed, answers_by) < ?)', now)
      this.run('DELETE FROM given_out WHERE on_time < ?', now - DAY)
    })
  }

  close(): void {
    this.db.close()
  }

  /** Deletes all of it or nothing, then empties the file of recent changes, which would still hold what was deleted. */
  private erase(work: () => void): void {
    this.db.exec('BEGIN')
    try {
      work()
      this.db.exec('COMMIT')
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
    this.db.exec('PRAGMA wal_checkpoint(TRUNCATE)')
  }

  private all<Row = unknown>(sql: string, ...values: Array<string | number>): Row[] {
    return this.db.prepare(sql).all(...values) as Row[]
  }

  private run(sql: string, ...values: Array<string | number | Uint8Array>): number {
    return Number(this.db.prepare(sql).run(...values).changes)
  }
}
