// Work that happens in the background: email alerts and the daily backup.
// Both write down when they last worked or failed, and the panel shows it.
import { execFile } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { sendMail } from "./mail.mjs";

const run = promisify(execFile);
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const KEEP = 14;
const BACKUP_NAME = /^talluq-\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d\.bin$/;

export function jobState(db, name) {
  const row = db.prepare("SELECT ok_at, failed_at FROM jobs WHERE name = ?").get(name);
  return { okAt: row?.ok_at ?? null, failedAt: row?.failed_at ?? null };
}

function remember(db, name, column, at) {
  db.prepare(`INSERT INTO jobs (name, ${column}) VALUES (?, ?) ON CONFLICT (name) DO UPDATE SET ${column} = excluded.${column}`).run(name, at);
}

/**
 * @param options.mail    settings from mailSettings(), or null
 * @param options.backup  { dir, password }, or null
 */
export function createJobs({ db, dataDir, origin, mail = null, backup = null, now = Date.now, log = console.error, send = sendMail }) {
  const busy = new Set();

  /** Runs a job unless it is still running, or failed a moment ago. */
  async function attempt(name, wait, work) {
    const { okAt, failedAt } = jobState(db, name);
    if (busy.has(name) || (failedAt > (okAt ?? 0) && now() - failedAt < wait)) return;
    busy.add(name);
    try {
      if (await work(okAt)) remember(db, name, "ok_at", now());
    } catch (error) {
      log(`[${name}] ${error.message}`);
      remember(db, name, "failed_at", now());
    } finally {
      busy.delete(name);
    }
  }

  /** One email for all new messages, at most every 5 minutes. It never contains who wrote or what: email is not private. */
  const alert = () =>
    attempt("mail", 5 * MINUTE, async (okAt) => {
      if (okAt && now() - okAt < 5 * MINUTE) return false;
      const rows = db.prepare("SELECT id FROM inquiries WHERE notified_at IS NULL").all();
      if (!rows.length) return false;
      const n = rows.length;
      await send(mail, {
        subject: `رسائل جديدة من الموقع: ${n} | New website messages: ${n}`,
        text: `وصلت رسائل جديدة من نموذج الاتصال: ${n}\nافتح لوحة الإدارة لقراءتها:\n${origin}/admin/messages\n\nNew messages from the contact form: ${n}\nOpen the panel to read them:\n${origin}/admin/messages\n`,
      });
      const mark = db.prepare("UPDATE inquiries SET notified_at = ? WHERE id = ?");
      for (const { id } of rows) mark.run(now(), id);
      return true;
    });

  /** Saves a copy, opens it again to prove it works, and only then removes the oldest ones. */
  const copy = () =>
    attempt("backup", 60 * MINUTE, async (okAt) => {
      if (okAt && now() - okAt < DAY) return false;
      mkdirSync(backup.dir, { recursive: true });
      const file = join(backup.dir, `talluq-${new Date(now()).toISOString().slice(0, 19).replaceAll(":", "-")}.bin`);
      const tool = fileURLToPath(new URL("./backup.mjs", import.meta.url));
      const env = { ...process.env, BACKUP_PASSWORD: backup.password };
      try {
        // In a separate process, so visitors do not wait for it
        await run(process.execPath, ["--no-warnings", tool, "save", dataDir, file], { env });
        await run(process.execPath, ["--no-warnings", tool, "check", file], { env });
      } catch (error) {
        rmSync(file, { force: true });
        throw new Error(`The backup failed: ${(error.stderr || error.message).trim().split("\n").findLast((l) => /Error/.test(l)) ?? error.message}`);
      }
      const erased = join(dataDir, "erased.txt");
      if (existsSync(erased)) copyFileSync(erased, join(backup.dir, "erased.txt"));
      for (const old of readdirSync(backup.dir).filter((f) => BACKUP_NAME.test(f)).sort().slice(0, -KEEP)) rmSync(join(backup.dir, old));
      return true;
    });

  const tick = () => Promise.all([mail ? alert() : null, backup ? copy() : null]);

  let timer = null;
  return {
    tick,
    start() {
      timer = setInterval(tick, MINUTE);
      return tick();
    },
    stop: () => clearInterval(timer),
    state: () => ({ mail: { on: Boolean(mail), ...jobState(db, "mail") }, backup: { on: Boolean(backup), ...jobState(db, "backup") } }),
  };
}
