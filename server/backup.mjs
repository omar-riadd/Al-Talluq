// Encrypted backups.
//   node server/backup.mjs save <data folder> <file>      writes an encrypted copy
//   node server/backup.mjs restore <file> <new folder>    checks it and unpacks it
//   node server/backup.mjs check <file>                   only checks that it can be restored
// The password comes from the BACKUP_PASSWORD environment variable.
import crypto from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { transaction } from "./db.mjs";
import { seal, unseal } from "./security.mjs";

const HEADER = Buffer.from("TALLUQ1\n");
const deriveKey = (password, salt) => crypto.scryptSync(password, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });

function requirePassword(password) {
  if (!password || password.length < 12) throw new Error("Set BACKUP_PASSWORD to at least 12 characters.");
}

export function saveBackup(dataDir, file, password) {
  requirePassword(password);
  const copy = join(dataDir, `backup-${crypto.randomUUID()}.tmp`);
  const db = new DatabaseSync(join(dataDir, "site.db"), { timeout: 5000 });
  try {
    db.prepare("VACUUM INTO ?").run(copy); // a consistent copy, even while the site is in use
    const parts = { db: readFileSync(copy, "base64"), key: readFileSync(join(dataDir, "secret.key"), "utf8") };
    const salt = crypto.randomBytes(16);
    const body = seal(deriveKey(password, salt), JSON.stringify(parts));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(`${file}.part`, Buffer.concat([HEADER, salt, Buffer.from(body)]));
    renameSync(`${file}.part`, file);
  } finally {
    db.close();
    rmSync(copy, { force: true });
  }
}

/** `erasedFile` lists messages deleted for good. They are deleted again from the restored copy. */
export function restoreBackup(file, dataDir, password, erasedFile = null) {
  requirePassword(password);
  if (existsSync(join(dataDir, "site.db"))) throw new Error("This folder already has a database. Choose an empty folder.");
  const data = readFileSync(file);
  if (!data.subarray(0, HEADER.length).equals(HEADER)) throw new Error("This is not a backup file.");
  const salt = data.subarray(HEADER.length, HEADER.length + 16);
  let parts;
  try {
    parts = JSON.parse(unseal(deriveKey(password, salt), data.subarray(HEADER.length + 16).toString()).toString());
  } catch {
    throw new Error("Wrong password, or the file is damaged.");
  }
  mkdirSync(dataDir, { recursive: true });
  const target = join(dataDir, "site.db");
  writeFileSync(target, Buffer.from(parts.db, "base64"));
  const db = new DatabaseSync(target);
  let erased = 0;
  try {
    const { integrity_check: state } = db.prepare("PRAGMA integrity_check").get();
    if (state !== "ok") throw new Error(`The restored database is damaged: ${state}`);
    db.exec("PRAGMA secure_delete = ON");
    const ids = erasedFile && existsSync(erasedFile) ? readFileSync(erasedFile, "utf8").split("\n").filter(Boolean) : [];
    transaction(db, () => {
      const remove = db.prepare("DELETE FROM inquiries WHERE id = ?");
      for (const id of ids) erased += Number(remove.run(id).changes);
      db.exec("DELETE FROM sessions");
    });
    if (ids.length) writeFileSync(join(dataDir, "erased.txt"), `${ids.join("\n")}\n`);
  } finally {
    db.close();
  }
  writeFileSync(join(dataDir, "secret.key"), parts.key, { mode: 0o600 });
  return { erased };
}

/** Restores the copy into a private temporary folder and removes it again. Throws if anything is wrong. */
export function checkBackup(file, password) {
  const dir = mkdtempSync(join(tmpdir(), "talluq-check-"));
  try {
    restoreBackup(file, join(dir, "data"), password);
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [action, from, to] = process.argv.slice(2);
  if (!["save", "restore", "check"].includes(action) || !from || (!to && action !== "check")) {
    console.error("Use: backup.mjs save <data folder> <file>  or  backup.mjs restore <file> <new folder> [erased.txt]  or  backup.mjs check <file>");
    process.exit(2);
  }
  if (action === "check") checkBackup(from, process.env.BACKUP_PASSWORD);
  else if (action === "save") saveBackup(from, to, process.env.BACKUP_PASSWORD);
  else console.log(`Restored. Messages deleted again: ${restoreBackup(from, to, process.env.BACKUP_PASSWORD, process.argv[5]).erased}`);
}
