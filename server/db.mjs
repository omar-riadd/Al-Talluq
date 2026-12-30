// The database: one SQLite file, opened with Node's built-in driver.
import { DatabaseSync } from "node:sqlite";

/** Each entry upgrades the database by one version. Never edit an old entry: add a new one. */
export const MIGRATIONS = [
  `CREATE TABLE users (
     id INTEGER PRIMARY KEY,
     email TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(email) BETWEEN 5 AND 200),
     name TEXT NOT NULL CHECK (length(name) BETWEEN 2 AND 120),
     role TEXT NOT NULL CHECK (role IN ('admin', 'editor')),
     password TEXT NOT NULL,
     must_change INTEGER NOT NULL DEFAULT 1 CHECK (must_change IN (0, 1)),
     totp_secret TEXT,
     totp_last_step INTEGER NOT NULL DEFAULT 0,
     active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
     failed INTEGER NOT NULL DEFAULT 0,
     locked_until INTEGER NOT NULL DEFAULT 0
   ) STRICT;
   CREATE TABLE sessions (
     token_hash TEXT PRIMARY KEY,
     user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
     stage TEXT NOT NULL CHECK (stage IN ('password', 'enrol', 'totp', 'full')),
     csrf TEXT NOT NULL,
     expires_at INTEGER NOT NULL
   ) STRICT;
   CREATE INDEX sessions_user ON sessions(user_id);
   CREATE TABLE projects (
     id TEXT PRIMARY KEY CHECK (id GLOB '[a-z0-9]*' AND id NOT GLOB '*[^a-z0-9-]*' AND length(id) <= 80),
     position INTEGER NOT NULL,
     status TEXT NOT NULL CHECK (status IN ('ongoing', 'completed')),
     client TEXT NOT NULL,
     service TEXT NOT NULL,
     region TEXT,
     year INTEGER CHECK (year BETWEEN 1990 AND 2100),
     title_ar TEXT NOT NULL CHECK (length(title_ar) BETWEEN 3 AND 300),
     title_en TEXT NOT NULL CHECK (length(title_en) BETWEEN 3 AND 300),
     place_ar TEXT, place_en TEXT, scope_ar TEXT, scope_en TEXT,
     published INTEGER NOT NULL DEFAULT 0 CHECK (published IN (0, 1)),
     version INTEGER NOT NULL DEFAULT 1,
     CHECK ((place_ar IS NULL) = (place_en IS NULL)),
     CHECK ((scope_ar IS NULL) = (scope_en IS NULL))
   ) STRICT;
   CREATE TABLE inquiries (
     id TEXT PRIMARY KEY,
     created_at INTEGER NOT NULL,
     lang TEXT NOT NULL CHECK (lang IN ('ar', 'en')),
     name TEXT NOT NULL, company TEXT, phone TEXT, email TEXT,
     service TEXT, message TEXT NOT NULL,
     consent_at INTEGER NOT NULL,
     status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'open', 'done')),
     note TEXT NOT NULL DEFAULT '',
     CHECK (phone IS NOT NULL OR email IS NOT NULL)
   ) STRICT;
   CREATE INDEX inquiries_inbox ON inquiries(status, created_at DESC);
   CREATE TABLE limits (
     key TEXT PRIMARY KEY, count INTEGER NOT NULL, resets_at INTEGER NOT NULL
   ) STRICT;
   CREATE TABLE audit (
     id INTEGER PRIMARY KEY, at INTEGER NOT NULL, user_id INTEGER,
     action TEXT NOT NULL, target TEXT
   ) STRICT;
   CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit
     BEGIN SELECT RAISE(ABORT, 'the audit log cannot be changed'); END;
   CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit
     BEGIN SELECT RAISE(ABORT, 'the audit log cannot be deleted'); END;`,
];

export function openDatabase(path) {
  const db = new DatabaseSync(path, { enableForeignKeyConstraints: true, timeout: 5000 });
  db.exec("PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA secure_delete = ON;");
  migrate(db);
  return db;
}

export function migrate(db, migrations = MIGRATIONS) {
  const current = () => db.prepare("PRAGMA user_version").get().user_version;
  if (current() > migrations.length) {
    throw new Error("This database was made by a newer version of the program. Update the program.");
  }
  while (current() < migrations.length) {
    const next = current();
    transaction(db, () => {
      db.exec(migrations[next]);
      db.exec(`PRAGMA user_version = ${next + 1}`);
    });
  }
}

/** Runs `work` completely or not at all. */
export function transaction(db, work) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = work();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    if (db.isTransaction) db.exec("ROLLBACK");
    throw error;
  }
}

export function audit(db, userId, action, target = null, now = Date.now()) {
  db.prepare("INSERT INTO audit (at, user_id, action, target) VALUES (?, ?, ?, ?)").run(
    now,
    userId,
    action,
    target === null ? null : String(target),
  );
}

/** Counts one attempt against `key`. Returns false once more than `max` happen inside `windowMs`. */
export function allow(db, key, max, windowMs, now = Date.now()) {
  db.prepare("DELETE FROM limits WHERE resets_at <= ?").run(now);
  const { count } = db
    .prepare(
      `INSERT INTO limits (key, count, resets_at) VALUES (?, 1, ?)
       ON CONFLICT (key) DO UPDATE SET count = count + 1 RETURNING count`,
    )
    .get(key, now + windowMs);
  return count <= max;
}

// ---------------------------------------------------------------- projects

const toRow = (p, position) => ({
  id: p.id,
  position,
  status: p.status,
  client: p.client,
  service: p.service,
  region: p.region ?? null,
  year: p.year ?? null,
  title_ar: p.title[0],
  title_en: p.title[1],
  place_ar: p.place?.[0] ?? null,
  place_en: p.place?.[1] ?? null,
  scope_ar: p.scope?.[0] ?? null,
  scope_en: p.scope?.[1] ?? null,
});

const COLUMNS = ["id", "position", "status", "client", "service", "region", "year", "title_ar", "title_en", "place_ar", "place_en", "scope_ar", "scope_en"];

/** Loads the projects of the content files into an empty database. Does nothing if any exist. */
export function seedProjects(db, projects) {
  if (db.prepare("SELECT count(*) AS n FROM projects").get().n > 0) return 0;
  const insert = db.prepare(
    `INSERT INTO projects (${COLUMNS.join(", ")}, published) VALUES (${COLUMNS.map((c) => `:${c}`).join(", ")}, 1)`,
  );
  return transaction(db, () => {
    projects.forEach((p, i) => insert.run(toRow(p, i)));
    return projects.length;
  });
}

const pair = (ar, en) => (ar === null ? undefined : [ar, en]);

/** Published projects in the shape the page templates use. `extras` holds photos and site diaries. */
export function publishedProjects(db, extras = {}) {
  return db
    .prepare("SELECT * FROM projects WHERE published = 1 ORDER BY position, id")
    .all()
    .map((row) => ({
      ...extras[row.id],
      id: row.id,
      status: row.status,
      client: row.client,
      service: row.service,
      region: row.region,
      year: row.year ?? undefined,
      title: [row.title_ar, row.title_en],
      place: pair(row.place_ar, row.place_en),
      scope: pair(row.scope_ar, row.scope_en),
    }));
}
