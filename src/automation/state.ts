import { DatabaseSync } from "node:sqlite";

export type Lane = "acquire" | "editorial" | "ingest" | "review" | "publication";
export type State = "queued" | "leased" | "retry_wait" | "completed" | "blocked" | "exhausted";
export type Result =
  | { kind: "verified_empty"; evidenceDigest: string }
  | { kind: "pr_open"; number: number; head: string }
  | { kind: "review_persisted"; number: number; head: string; comment: number }
  | { kind: "public_verified" | "withheld_verified"; sha: string; evidenceDigest: string };

export interface Lease {
  lane: Lane;
  key: string;
  attempt: number;
  fence: number;
}

const limits = [5, 20, 60].map((n) => n * 60_000);
const sha = /^[a-f0-9]{40}$/;
const digest = /^[a-f0-9]{64}$/;
const lanes = new Set(["acquire", "editorial", "ingest", "review", "publication"]);
const receiptKinds: Record<Lane, ReadonlySet<Result["kind"]>> = {
  acquire: new Set(["pr_open", "verified_empty"]),
  editorial: new Set(["pr_open", "verified_empty"]),
  ingest: new Set(["pr_open", "verified_empty"]),
  review: new Set(["review_persisted"]),
  publication: new Set(["public_verified", "withheld_verified"]),
};

function validateReceipt(lane: Lane, r: Result) {
  if (
    !receiptKinds[lane].has(r.kind) ||
    ("evidenceDigest" in r && !digest.test(r.evidenceDigest)) ||
    ("sha" in r && !sha.test(r.sha)) ||
    ("head" in r && !sha.test(r.head)) ||
    ("number" in r && (!Number.isSafeInteger(r.number) || r.number < 1)) ||
    ("comment" in r && (!Number.isSafeInteger(r.comment) || r.comment < 1))
  )
    throw new Error("INVALID_RECEIPT");
}

// Local proof-of-concept only. A persistent local volume is required; runner
// temporaries and GitHub cache are not production state stores.
export class LocalQueue {
  readonly db: DatabaseSync;

  constructor(path: string) {
    this.db = new DatabaseSync(path);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;
      PRAGMA busy_timeout = 5000;
      CREATE TABLE IF NOT EXISTS jobs (
        lane TEXT NOT NULL, key TEXT NOT NULL, state TEXT NOT NULL,
        due INTEGER NOT NULL, until INTEGER, attempt INTEGER NOT NULL DEFAULT 0,
        fence INTEGER NOT NULL DEFAULT 0, result TEXT, error TEXT,
        PRIMARY KEY (lane,key)
      );
      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY, lane TEXT NOT NULL, key TEXT NOT NULL,
        at INTEGER NOT NULL, state TEXT NOT NULL, fence INTEGER NOT NULL,
        code TEXT, FOREIGN KEY(lane,key) REFERENCES jobs(lane,key)
      );
      CREATE TABLE IF NOT EXISTS artifacts (
        lane TEXT NOT NULL, key TEXT NOT NULL, payload TEXT NOT NULL,
        PRIMARY KEY(lane,key), FOREIGN KEY(lane,key) REFERENCES jobs(lane,key)
      );
      CREATE TABLE IF NOT EXISTS reservations (
        day TEXT NOT NULL, operation TEXT NOT NULL, micros INTEGER NOT NULL,
        PRIMARY KEY(day,operation)
      );
      CREATE INDEX IF NOT EXISTS queue_due ON jobs(lane, state, due);
    `);
  }

  private tx<T>(fn: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const r = fn();
      this.db.exec("COMMIT");
      return r;
    } catch (e) {
      this.db.exec("ROLLBACK");
      throw e;
    }
  }

  private event(
    lane: Lane,
    key: string,
    now: number,
    state: State,
    fence: number,
    code: string | null = null,
  ) {
    this.db
      .prepare("INSERT INTO events(lane,key,at,state,fence,code) VALUES (?,?,?,?,?,?)")
      .run(lane, key, now, state, fence, code);
  }

  enqueue(lane: Lane, key: string, due: number) {
    if (!lanes.has(lane) || !/^[a-zA-Z0-9:_-]{1,128}$/.test(key) || !Number.isSafeInteger(due)) {
      throw new Error("INVALID_JOB");
    }
    return this.tx(() => {
      const row = this.db
        .prepare("INSERT OR IGNORE INTO jobs(lane,key,state,due) VALUES (?,?,'queued',?)")
        .run(lane, key, due);
      if (row.changes) this.event(lane, key, due, "queued", 0);
      return Boolean(row.changes);
    });
  }

  claim(lane: Lane, now: number, ttl = 120_000): Lease | undefined {
    if (!Number.isSafeInteger(ttl) || ttl < 1) throw new Error("INVALID_LEASE");
    return this.tx(() => {
      const expired = this.db
        .prepare(`
        UPDATE jobs SET state='exhausted', until=NULL, error='LEASE_LIMIT'
        WHERE lane=? AND state='leased' AND until<=? AND attempt>=?
        RETURNING lane,key,fence
      `)
        .all(lane, now, limits.length + 1) as unknown as Lease[];
      for (const row of expired)
        this.event(row.lane, row.key, now, "exhausted", row.fence, "LEASE_LIMIT");
      const row = this.db
        .prepare(`
        UPDATE jobs SET state='leased', until=?, attempt=attempt+1, fence=fence+1
        WHERE (lane,key) = (
          SELECT lane,key FROM jobs WHERE lane=? AND
           ((state IN ('queued','retry_wait') AND due<=?) OR (state='leased' AND until<=?))
          ORDER BY due,key LIMIT 1
        ) RETURNING lane,key,attempt,fence
      `)
        .get(now + ttl, lane, now, now) as unknown as Lease | undefined;
      if (row) this.event(lane, row.key, now, "leased", row.fence);
      return row;
    });
  }

  heartbeat(lease: Lease, now: number, ttl = 120_000) {
    if (!Number.isSafeInteger(ttl) || ttl < 1) throw new Error("INVALID_LEASE");
    return Boolean(
      this.db
        .prepare(`
      UPDATE jobs SET until=? WHERE lane=? AND key=? AND state='leased' AND fence=? AND until>?
    `)
        .run(now + ttl, lease.lane, lease.key, lease.fence, now).changes,
    );
  }

  complete(lease: Lease, now: number, result: Result) {
    validateReceipt(lease.lane, result);
    return this.transition(lease, now, "completed", now, JSON.stringify(result), null);
  }

  fail(lease: Lease, now: number, code: string, retryable: boolean, retryAfter = 0) {
    if (!/^[A-Z][A-Z0-9_]{1,63}$/.test(code) || !Number.isSafeInteger(retryAfter) || retryAfter < 0)
      throw new Error("INVALID_FAILURE");
    const backoff = limits[lease.attempt - 1];
    const state = !retryable ? "blocked" : backoff === undefined ? "exhausted" : "retry_wait";
    const jitter = (lease.fence * 137 + lease.key.length * 313) % 6000;
    return this.transition(
      lease,
      now,
      state,
      now + Math.max((backoff ?? 0) + jitter, retryAfter),
      null,
      code,
    );
  }

  private transition(
    lease: Lease,
    now: number,
    state: State,
    due: number,
    result: string | null,
    error: string | null,
  ) {
    return this.tx(() => {
      const updated = this.db
        .prepare(`
        UPDATE jobs SET state=?, due=?, until=NULL, result=?, error=?
        WHERE lane=? AND key=? AND state='leased' AND fence=? AND until>?
      `)
        .run(state, due, result, error, lease.lane, lease.key, lease.fence, now);
      if (updated.changes) this.event(lease.lane, lease.key, now, state, lease.fence, error);
      return Boolean(updated.changes);
    });
  }

  readArtifact(lease: Lease, now: number): unknown | undefined {
    const row = this.db
      .prepare(`
      SELECT a.payload FROM artifacts a JOIN jobs j USING(lane,key)
      WHERE a.lane=? AND a.key=? AND j.state='leased' AND j.fence=? AND j.until>?
    `)
      .get(lease.lane, lease.key, lease.fence, now);
    return typeof row?.payload === "string" ? (JSON.parse(row.payload) as unknown) : undefined;
  }

  saveArtifact(lease: Lease, now: number, artifact: unknown) {
    const payload = JSON.stringify(artifact);
    if (!payload || Buffer.byteLength(payload) > 400_000)
      throw new Error("INVALID_PERSISTED_ARTIFACT");
    return this.tx(() => {
      const owned = this.db
        .prepare(`
        SELECT 1 FROM jobs WHERE lane=? AND key=? AND state='leased' AND fence=? AND until>?
      `)
        .get(lease.lane, lease.key, lease.fence, now);
      if (!owned) return false;
      const prior = this.db
        .prepare("SELECT payload FROM artifacts WHERE lane=? AND key=?")
        .get(lease.lane, lease.key);
      if (prior) return prior.payload === payload;
      this.db.prepare("INSERT INTO artifacts VALUES (?,?,?)").run(lease.lane, lease.key, payload);
      return true;
    });
  }

  // Conservative USD micros reserved before invocation; never refund an
  // uncertain API call. Each physical attempt needs a new operation ID.
  reserveBudget(day: string, operation: string, micros: number, cap: number) {
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
      !/^[a-zA-Z0-9:_-]{1,160}$/.test(operation) ||
      !Number.isSafeInteger(micros) ||
      !Number.isSafeInteger(cap) ||
      micros < 1 ||
      cap < 1
    )
      throw new Error("INVALID_BUDGET");
    return this.tx(() => {
      const row = this.db
        .prepare("SELECT coalesce(sum(micros),0) AS spent FROM reservations WHERE day=?")
        .get(day);
      if (typeof row?.spent !== "number" || row.spent > cap - micros) return false;
      const inserted = this.db
        .prepare("INSERT OR IGNORE INTO reservations(day,operation,micros) VALUES (?,?,?)")
        .run(day, operation, micros);
      return Boolean(inserted.changes);
    });
  }

  snapshot() {
    return this.db
      .prepare("SELECT lane,key,state,attempt,fence,result,error FROM jobs ORDER BY lane,key")
      .all();
  }
}
