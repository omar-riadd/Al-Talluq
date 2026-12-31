import assert from "node:assert/strict";
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { DatabaseSync } from "node:sqlite";
import { Worker } from "node:worker_threads";
import { clients, projects } from "../content/projects.mjs";
import { restoreBackup, saveBackup } from "../server/backup.mjs";
import { allow, audit, clientNames, migrate, MIGRATIONS, openDatabase, publishedProjects, seedClients, seedProjects, transaction } from "../server/db.mjs";
import { loadSecretKey } from "../server/app.mjs";
import { tempDir } from "./helpers.mjs";

const memory = () => openDatabase(":memory:");
const addInquiry = (db, id, name = "Test") =>
  db.prepare("INSERT INTO inquiries (id, created_at, lang, name, phone, message, consent_at) VALUES (?, 1, 'ar', ?, '+968', 'hello there', 1)").run(id, name);

describe("structure", () => {
  test("a new database gets every table, and opening it again changes nothing", () => {
    const { dir, remove } = tempDir();
    const file = join(dir, "site.db");
    openDatabase(file).close();
    const db = openDatabase(file);
    const tables = db.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name").all().map((t) => t.name);
    assert.deepEqual(tables, ["audit", "clients", "inquiries", "jobs", "limits", "photos", "projects", "sessions", "users"]);
    assert.equal(db.prepare("PRAGMA user_version").get().user_version, MIGRATIONS.length);
    assert.equal(db.prepare("PRAGMA journal_mode").get().journal_mode, "wal");
    assert.equal(db.prepare("PRAGMA foreign_keys").get().foreign_keys, 1);
    db.close();
    remove();
  });

  test("an upgrade keeps the data, and a broken upgrade leaves everything as it was", () => {
    const db = memory();
    seedProjects(db, projects);
    migrate(db, [...MIGRATIONS, "ALTER TABLE projects ADD COLUMN extra TEXT"]);
    assert.equal(db.prepare("SELECT count(*) AS n FROM projects WHERE extra IS NULL").get().n, 41);

    const steps = [...MIGRATIONS, "SELECT 1", "CREATE TABLE half (id INTEGER); INSERT INTO nowhere VALUES (1)"];
    assert.throws(() => migrate(db, steps), /nowhere/);
    assert.equal(db.prepare("PRAGMA user_version").get().user_version, MIGRATIONS.length + 1);
    assert.equal(db.prepare("SELECT count(*) AS n FROM sqlite_schema WHERE name = 'half'").get().n, 0);
  });

  test("a database of the first version is upgraded with everything in it, and sends no old alerts", () => {
    const db = new DatabaseSync(":memory:");
    migrate(db, MIGRATIONS.slice(0, 1));
    seedProjects(db, projects);
    addInquiry(db, "old", "Early Visitor");
    migrate(db);
    assert.equal(db.prepare("SELECT count(*) AS n FROM projects").get().n, 41);
    const { name, notified_at: notified } = db.prepare("SELECT * FROM inquiries").get();
    assert.equal(name, "Early Visitor");
    assert.notEqual(notified, null);
    seedClients(db, clients);
    seedClients(db, clients);
    assert.deepEqual(clientNames(db), clients);
  });

  test("an older program refuses a newer database", () => {
    const db = memory();
    db.exec("PRAGMA user_version = 99");
    assert.throws(() => migrate(db), /newer version/);
  });
});

describe("rules inside the database", () => {
  const bad = [
    ["unknown status", { status: "maybe" }],
    ["address with a slash", { id: "../etc" }],
    ["address with capitals", { id: "Bad-Id" }],
    ["year far away", { year: 3000 }],
    ["empty title", { title: ["", "x"] }],
    ["place in one language only", { place: ["صلالة", null] }],
  ];
  for (const [name, change] of bad) {
    test(`refuses a project with ${name}`, () => {
      const db = memory();
      assert.throws(() => seedProjects(db, [{ ...projects[0], ...change }]), /constraint/i);
      assert.equal(db.prepare("SELECT count(*) AS n FROM projects").get().n, 0);
    });
  }

  test("refuses wrong types, unknown roles and double emails", () => {
    const db = memory();
    const add = db.prepare("INSERT INTO users (email, name, role, password) VALUES (?, 'Name', ?, 'x')");
    add.run("a@site.test", "admin");
    assert.throws(() => add.run("A@SITE.TEST", "admin"), /UNIQUE/);
    assert.throws(() => add.run("b@site.test", "owner"), /CHECK/);
    assert.throws(() => db.prepare("UPDATE users SET active = 'yes'").run(), /cannot store TEXT/);
  });

  test("a message needs a way to answer it", () => {
    const db = memory();
    assert.throws(
      () => db.prepare("INSERT INTO inquiries (id, created_at, lang, name, message, consent_at) VALUES ('a', 1, 'ar', 'n', 'm', 1)").run(),
      /CHECK/,
    );
  });

  test("removing a user removes their sessions; sessions need a real user", () => {
    const db = memory();
    db.exec("INSERT INTO users (id, email, name, role, password) VALUES (7, 'a@site.test', 'Name', 'admin', 'x')");
    const add = db.prepare("INSERT INTO sessions VALUES (?, ?, 'full', 'c', 9)");
    add.run("t1", 7);
    assert.throws(() => add.run("t2", 8), /FOREIGN KEY/);
    db.exec("DELETE FROM users WHERE id = 7");
    assert.equal(db.prepare("SELECT count(*) AS n FROM sessions").get().n, 0);
  });

  test("the audit log can only grow", () => {
    const db = memory();
    audit(db, 1, "signed in");
    assert.throws(() => db.exec("UPDATE audit SET action = 'nothing'"), /cannot be changed/);
    assert.throws(() => db.exec("DELETE FROM audit"), /cannot be deleted/);
    assert.equal(db.prepare("SELECT action FROM audit").get().action, "signed in");
  });
});

describe("data", () => {
  test("all 41 projects survive the trip through the database unchanged", () => {
    const db = memory();
    assert.equal(seedProjects(db, projects), 41);
    assert.equal(seedProjects(db, projects), 0, "a second start must not add them again");
    const back = publishedProjects(db);
    projects.forEach((p, i) => {
      for (const key of ["id", "status", "client", "service", "region", "year", "title", "place", "scope"]) {
        assert.deepEqual(back[i][key] ?? null, p[key] ?? null, `${p.id}.${key}`);
      }
    });
  });

  test("hidden projects are never handed to the website", () => {
    const db = memory();
    seedProjects(db, projects);
    db.exec("UPDATE projects SET published = 0 WHERE id = 'zakhar-school'");
    assert.ok(!publishedProjects(db).some((p) => p.id === "zakhar-school"));
  });

  test("a failed step undoes the whole change", () => {
    const db = memory();
    assert.throws(() => transaction(db, () => {
      addInquiry(db, "one");
      addInquiry(db, "one");
    }), /UNIQUE/);
    assert.equal(db.prepare("SELECT count(*) AS n FROM inquiries").get().n, 0);
    transaction(db, () => addInquiry(db, "two")); // and the next one works
    assert.equal(db.prepare("SELECT count(*) AS n FROM inquiries").get().n, 1);
  });

  test("limits count, block and reset", () => {
    const db = memory();
    assert.deepEqual([1, 2, 3].map(() => allow(db, "k", 2, 1000, 5000)), [true, true, false]);
    assert.equal(allow(db, "other", 2, 1000, 5000), true);
    assert.equal(allow(db, "k", 2, 1000, 6000), true);
    assert.equal(db.prepare("SELECT count(*) AS n FROM limits").get().n, 1, "old rows are cleaned up");
  });

  test("several programs can write at once without losing anything", async () => {
    const { dir, remove } = tempDir();
    const file = join(dir, "site.db");
    openDatabase(file).close();
    const code = `const { workerData } = require("node:worker_threads");
      import(workerData.module).then(({ openDatabase, transaction, allow }) => {
        const db = openDatabase(workerData.file);
        for (let i = 0; i < 40; i++) transaction(db, () => { allow(db, "shared", 1e6, 1e9); });
        db.close();
      });`;
    const run = () => new Promise((done, fail) => {
      new Worker(code, { eval: true, workerData: { file, module: new URL("../server/db.mjs", import.meta.url).href } }).on("error", fail).on("exit", done);
    });
    await Promise.all([run(), run(), run(), run()]);
    const db = openDatabase(file);
    assert.equal(db.prepare("SELECT count FROM limits WHERE key = 'shared'").get().count, 160);
    db.close();
    remove();
  });

  test("a crash in the middle of a change loses only that change", () => {
    const { dir, remove } = tempDir();
    const file = join(dir, "site.db");
    const db = openDatabase(file);
    addInquiry(db, "saved");
    db.exec("BEGIN IMMEDIATE");
    addInquiry(db, "unfinished");
    // What is on disk at this moment is what a power cut would leave
    for (const end of ["", "-wal"]) copyFileSync(file + end, join(dir, `crashed.db${end}`));
    db.exec("ROLLBACK");
    db.close();
    const after = openDatabase(join(dir, "crashed.db"));
    assert.deepEqual(after.prepare("SELECT id FROM inquiries").all().map((r) => r.id), ["saved"]);
    assert.equal(after.prepare("PRAGMA integrity_check").get().integrity_check, "ok");
    after.close();
    remove();
  });
});

describe("backup", () => {
  const password = "a long backup password";
  let work;
  let db;
  let file;

  before(() => {
    work = tempDir();
    file = join(work.dir, "backups", "monday.bin");
    db = openDatabase(join(work.dir, "site.db"));
    loadSecretKey(work.dir);
    seedProjects(db, projects);
    addInquiry(db, "keep", "Kept Person");
    addInquiry(db, "erase", "Erased Person");
    saveBackup(work.dir, file, password); // while the database is open and in use
  });
  after(() => {
    db.close();
    work.remove();
  });

  test("the file is unreadable without the password", () => {
    const bytes = readFileSync(file);
    for (const secret of ["Kept Person", "SQLite format", "zakhar"]) assert.ok(!bytes.includes(secret));
    assert.throws(() => restoreBackup(file, join(work.dir, "x1"), "the wrong password"), /Wrong password/);
    assert.throws(() => saveBackup(work.dir, file, "short"), /at least 12/);
  });

  test("a single changed byte is noticed", () => {
    const good = readFileSync(file);
    const damaged = join(work.dir, "damaged.bin");
    for (let i = 1; i <= 12; i++) {
      const bytes = Buffer.from(good);
      const at = Math.floor((bytes.length * i) / 13);
      bytes[at] = bytes[at] === 65 ? 66 : 65;
      writeFileSync(damaged, bytes);
      assert.throws(() => restoreBackup(damaged, join(work.dir, "x2"), password), /damaged/, `byte ${at}`);
    }
  });

  test("restoring brings everything back, except messages erased since the backup", () => {
    const list = join(work.dir, "erased.txt");
    writeFileSync(list, "erase\n");
    const target = join(work.dir, "restored");
    assert.deepEqual(restoreBackup(file, target, password, list), { erased: 1 });
    const copy = openDatabase(join(target, "site.db"));
    assert.deepEqual(copy.prepare("SELECT id FROM inquiries").all().map((r) => r.id), ["keep"]);
    assert.equal(copy.prepare("SELECT count(*) AS n FROM projects").get().n, 41);
    copy.close();
    assert.ok(!readFileSync(join(target, "site.db")).includes("Erased Person"));
    assert.equal(readFileSync(join(target, "secret.key"), "utf8"), readFileSync(join(work.dir, "secret.key"), "utf8"));
    assert.throws(() => restoreBackup(file, target, password), /already has a database/);
  });
});
