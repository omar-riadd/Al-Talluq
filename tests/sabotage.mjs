// Proves the tests are worth something: breaks one protection at a time in a copy of the project
// and checks that some test notices.   node tests/sabotage.mjs
import { spawn } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const A = "server/app.mjs";
const S = "server/security.mjs";
const D = "server/db.mjs";
const BREAKS = [
  // Nothing broken: these must pass, or every "noticed" below would mean nothing
  ["control: security", A, [], ""],
  ["control: database", A, [], ""],
  ["control: engineering", A, [], ""],
  ["control: site", A, [], ""],
  ["control: panel", A, [], ""],
  ["login limit off", A, "allow(db, `login:${who}`, 10,", "allow(db, `login:${who}`, 1e9,"],
  ["account limit off", A, "allow(db, `account:${user.id}`, 50,", "allow(db, `account:${user.id}`, 1e9,"],
  ["code limit off", A, "allow(db, `code:${session.user_id}`, 5,", "allow(db, `code:${session.user_id}`, 1e9,"],
  ["codes can be reused", S, "candidate > lastStep && ", ""],
  ["old codes accepted", S, "[step, step - 1, step + 1]", "[step, step - 1, step + 1, step - 5]"],
  ["2FA skipped", A, 'if (user.totp_secret && !passedCode) return "totp";', ""],
  ["temporary password never replaced", A, 'if (user.must_change) return "password";', ""],
  ["unknown emails answer faster", A, "user?.password ?? DUMMY_HASH);", 'user?.password ?? "scrypt$2$AA$" + "A".repeat(43));'],
  ["IPv6 counted per address", S, "if (isIP(ip) !== 6) return", "if (true) return"],
  ["cookie readable by scripts", A, "Path=/; HttpOnly; Secure; SameSite=Strict`;\n  }", "Path=/; Secure; SameSite=Strict`;\n  }"],
  ["cookie stored in the clear", S, 'crypto.createHash("sha256").update(token).digest("hex")', "token"],
  ["2FA key stored in the clear", A, 'run(seal(secretKey, key), session.user_id)', "run(key, session.user_id)"],
  ["sessions never end", A, "now() + (stage === \"full\" ? SESSION_MS : 10 * MINUTE)", "now() + 1e12"],
  ["blocked users keep working", A, "AND s.expires_at > ? AND u.active = 1", "AND s.expires_at > ?"],
  ["other devices stay signed in", A, 'q("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?").run(session.user_id, session.token_hash);', ""],
  ["other websites may send forms", A, "throw new Stop(403, \"This form was sent from another website.\");", "return;"],
  ["form token not checked", A, "if (!sameText(form.csrf, session.csrf))", "if (false)"],
  ["editors have all rights", A, 'if (role === "admin" && session.role !== "admin")', "if (false)"],
  ["2FA setup page of someone else", A, "if (Number(owner) !== session.user_id)", "if (owner === \"\")"],
  ["last administrator can go", A, 'if (Number(parts[1]) === session.user_id && parts[2] === "off")', "if (false)"],
  ["templates do not escape", "src/html.mjs", "value.toString() : escape(value)", "value.toString() : String(value)"],
  ["spreadsheet formulas run", S, "`'${text}`", "text"],
  // Two checks guard the paths, so both have to go before a file can escape
  ["paths can climb out", A, ['if (/[\\0\\\\:]|\\/\\./.test(path)) return null;', "if (file !== resolve(base) && !file.startsWith(resolve(base) + sep)) continue;"], ""],
  ["errors show details", A, "Something went wrong on our side. Reference: ${id}", "${error.message}"],
  ["form size unlimited", A, "readBody(req, MAX_BODY,", "readBody(req, 1e12,"],
  ["message limit off", A, "allow(db, `inquiry:${visitor(req)}`, 5,", "allow(db, `inquiry:${visitor(req)}`, 1e9,"],
  ["stored without agreement", A, 'if (form.consent !== "yes")', "if (false)"],
  ["erased data stays on disk", D, "PRAGMA secure_delete = ON;", "PRAGMA secure_delete = OFF;"],
  ["erased ids not remembered", A, "appendFileSync(erasedFile, `${id}\\n`);", ""],
  ["audit log can be edited", D, "CREATE TRIGGER audit_no_update BEFORE UPDATE", "CREATE TRIGGER audit_no_update AFTER INSERT ON limits BEGIN SELECT 1; END; CREATE TRIGGER audit_unused BEFORE UPDATE OF id"],
  ["changes half saved", D, 'if (db.isTransaction) db.exec("ROLLBACK");', 'if (db.isTransaction) db.exec("COMMIT");'],
  ["last save wins", A, "WHERE id = :id AND version = :version", "WHERE id = :id AND :version = :version"],
  ["hidden projects shown", D, "WHERE published = 1 ORDER", "ORDER"],
  ["damaged backups accepted", S, "decipher.setAuthTag(data.subarray(12, 28));\n  return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]);", "decipher.setAuthTag(data.subarray(12, 28));\n  return decipher.update(data.subarray(28));"],
  ["photo keeps location data", "server/photos.mjs", "if (KEEP.has(marker)) parts.push", "if (true) parts.push"],
  ["text hidden after a photo is kept", "server/photos.mjs", "parts.push(Buffer.from([0xff, 0xd9]));", "parts.push(input.subarray(at));"],
  ["any size of photo accepted", "server/photos.mjs", "frame.width > 1600 || ", ""],
  ["photos of hidden projects public", A, "WHERE f.id = ? AND p.published = 1", "WHERE f.id = ?"],
  ["upload size unlimited", A, "readBody(req, MAX_UPLOAD,", "readBody(req, 1e12,"],
  ["more than 40 photos", A, "if (n >= MAX_PHOTOS)", "if (false)"],
  ["photo changed through another project", A, "WHERE id = ? AND project_id = ?\").get(photoId, projectId)", "WHERE id = ?\").get(photoId)"],
  ["mail password sent without encryption", "server/mail.mjs", "if (!/^250[- ]STARTTLS\\s*$/im.test(greeting.text)) throw new Error(\"The mail server offers no encryption. Nothing was sent.\");", "if (!/^250[- ]STARTTLS\\s*$/im.test(greeting.text)) { await say(`AUTH PLAIN ${base64(`\\0${user}\\0${password}`)}`, 235, \"x\"); throw new Error(\"no encryption\"); }"],
  ["mail server certificate not checked", "server/mail.mjs", 'minVersion: "TLSv1.2" }', 'minVersion: "TLSv1.2", rejectUnauthorized: false }'],
  ["early mail answers trusted", "server/mail.mjs", "if (answers.leftover())", "if (false)"],
  ["an email for every message", "server/jobs.mjs", "if (okAt && now() - okAt < 5 * MINUTE) return false;", ""],
  ["other files deleted with old backups", "server/jobs.mjs", ".filter((f) => BACKUP_NAME.test(f))", ""],
  ["private client counted as government", "src/pages.mjs", "usedClients.filter((id) => !buildOptions.privateClients?.includes(id))", "usedClients"],
  ["AI label missing", "src/pages.mjs", '<span class="tag-illustration">${t(text.illustration)}</span>', ""],
];

/** Which tests should notice. Everything else is the security suite. */
const SUITES = {
  "control: database": "database",
  "control: engineering": "engineering",
  "control: site": "site",
  "control: panel": "panel",
  "audit log can be edited": "database",
  "changes half saved": "database",
  "damaged backups accepted": "database",
  "hidden projects shown": "database",
  "last save wins": "engineering",
  "AI label missing": "site",
  ...Object.fromEntries(BREAKS.slice(BREAKS.findIndex(([name]) => name === "photo keeps location data"), -1).map(([name]) => [name, "panel"])),
};
const LIMIT = 45_000;

function run([name, file, find, replace, note]) {
  return new Promise((done) => {
    const dir = mkdtempSync(join(tmpdir(), "talluq-sabotage-"));
    cpSync(root, dir, { recursive: true, filter: (p) => !/[\\/](dist|\.git|data|assets)([\\/]|$)/.test(p.slice(root.length - 1)) });
    symlinkSync(join(root, "assets"), join(dir, "assets"), "junction");
    const target = join(dir, file);
    let source = readFileSync(target, "utf8");
    for (const text of [find].flat()) {
      if (source.split(text).length !== 2) return done([name, "BROKEN CHECK: text not found once"]);
      source = source.replace(text, () => replace);
    }
    writeFileSync(target, source);
    const child = spawn(process.execPath, ["--no-warnings", "--test", "--test-force-exit", `tests/${SUITES[name] ?? "security"}.test.mjs`], { cwd: dir });
    const timer = setTimeout(() => child.kill(), LIMIT);
    let out = "";
    child.stdout.on("data", (d) => (out += d));
    child.stderr.on("data", (d) => (out += d));
    child.on("exit", (code) => {
      clearTimeout(timer);
      unlinkSync(join(dir, "assets")); // the link only, never what it points to
      rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      if (name.startsWith("control")) return done([name, code === 0 ? "noticed" : `FAILED WITHOUT ANY CHANGE\n${out.slice(-1500)}`]);
      done([name, code === 0 ? `NOT NOTICED${note ? ` (${note})` : ""}` : "noticed", out.match(/✖ (?!failing|\w+ \()(.{0,70})/)?.[1]]);
    });
  });
}

const queue = BREAKS.map((b, i) => [b, i]);
const results = [];
await Promise.all(
  Array.from({ length: Math.max(1, Math.floor(availableParallelism() / 2)) }, async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
        const [name, result, by] = await run(next[0]);
        results.push([name, result]);
        console.log(`${result === "noticed" ? "ok " : "BAD"} ${name}${by ? `  <- ${by}` : ` : ${result}`}`);
      }
  }),
);
const bad = results.filter(([, r]) => !r.startsWith("noticed") && !r.includes("needs pictures"));
console.log(`${results.length - bad.length} of ${results.length} noticed`);
process.exit(bad.length ? 1 : 0);
