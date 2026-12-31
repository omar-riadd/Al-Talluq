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
     active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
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

  // 2: clients and photos managed in the panel, email alerts, state of background jobs
  `CREATE TABLE clients (
     id TEXT PRIMARY KEY CHECK (id GLOB '[a-z0-9]*' AND id NOT GLOB '*[^a-z0-9-]*' AND length(id) <= 80),
     position INTEGER NOT NULL,
     name_ar TEXT NOT NULL UNIQUE CHECK (length(name_ar) BETWEEN 2 AND 200),
     name_en TEXT NOT NULL UNIQUE COLLATE NOCASE CHECK (length(name_en) BETWEEN 2 AND 200),
     government INTEGER NOT NULL DEFAULT 1 CHECK (government IN (0, 1))
   ) STRICT;
   CREATE TABLE photos (
     id TEXT PRIMARY KEY CHECK (length(id) = 24 AND id NOT GLOB '*[^0-9a-f]*'),
     project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
     position INTEGER NOT NULL,
     cover INTEGER NOT NULL DEFAULT 0 CHECK (cover IN (0, 1)),
     alt_ar TEXT NOT NULL CHECK (length(alt_ar) BETWEEN 3 AND 200),
     alt_en TEXT NOT NULL CHECK (length(alt_en) BETWEEN 3 AND 200),
     width INTEGER NOT NULL, height INTEGER NOT NULL, small_width INTEGER NOT NULL,
     large BLOB NOT NULL, small BLOB NOT NULL
   ) STRICT;
   CREATE INDEX photos_project ON photos(project_id, position);
   CREATE UNIQUE INDEX photos_one_cover ON photos(project_id) WHERE cover = 1;
   ALTER TABLE inquiries ADD COLUMN notified_at INTEGER;
   UPDATE inquiries SET notified_at = created_at;
   CREATE TABLE jobs (name TEXT PRIMARY KEY, ok_at INTEGER, failed_at INTEGER) STRICT;`,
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

/** Adds the clients of the content files that the database does not have yet. */
export function seedClients(db, clients) {
  const insert = db.prepare("INSERT INTO clients (id, position, name_ar, name_en) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING");
  transaction(db, () => Object.entries(clients).forEach(([id, [ar, en]], i) => insert.run(id, i, ar, en)));
}

/** All clients in the shape the templates use: id -> [Arabic, English]. */
export function clientNames(db) {
  return Object.fromEntries(db.prepare("SELECT id, name_ar, name_en FROM clients ORDER BY position, id").all().map((c) => [c.id, [c.name_ar, c.name_en]]));
}

/** What the pages need to know about a project's photos. The pictures themselves stay in the database. */
export function projectPhotos(db, projectId) {
  return db
    .prepare("SELECT id, project_id, cover, alt_ar, alt_en, width, height, small_width FROM photos WHERE project_id = ? ORDER BY cover DESC, position, id")
    .all(projectId);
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
      uploads: projectPhotos(db, row.id).map((f) => ({
        id: f.id, cover: f.cover === 1, alt: [f.alt_ar, f.alt_en], width: f.width, height: f.height, smallWidth: f.small_width,
      })),
    }));
}
