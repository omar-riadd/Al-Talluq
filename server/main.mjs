// Starts the site with its admin panel:  node server/main.mjs
//   DATA_DIR      folder for the database (default: ./data)
//   PORT          default 8080, on this computer only
//   ORIGIN        public address, default http://localhost:8080
//   PROXY_HEADER  e.g. cf-connecting-ip, only behind a proxy that always sets it
//   ADMIN_EMAIL   creates the first administrator when there are no users yet
//   SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, NOTIFY_EMAIL, MAIL_FROM   email alerts
//   BACKUP_DIR, BACKUP_PASSWORD   an encrypted backup every day
import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { projects } from "../content/projects.mjs";
import { createApp, loadSecretKey } from "./app.mjs";
import { openDatabase, seedProjects } from "./db.mjs";
import { createJobs } from "./jobs.mjs";
import { mailSettings } from "./mail.mjs";
import { hashPassword } from "./security.mjs";

const dataDir = resolve(process.env.DATA_DIR ?? "data");
const port = Number(process.env.PORT ?? 8080);
const origin = new URL(process.env.ORIGIN ?? `http://localhost:${port}`).origin;
const mail = mailSettings(process.env);
const { BACKUP_DIR, BACKUP_PASSWORD } = process.env;
if (BACKUP_DIR && !(BACKUP_PASSWORD?.length >= 12)) throw new Error("Automatic backups need a BACKUP_PASSWORD of at least 12 characters.");

mkdirSync(dataDir, { recursive: true });
const db = openDatabase(join(dataDir, "site.db"));
const added = seedProjects(db, projects);
if (added) console.log(`Loaded ${added} projects.`);

const users = db.prepare("SELECT count(*) AS n FROM users").get().n;
if (users === 0 && process.env.ADMIN_EMAIL) {
  const password = randomBytes(12).toString("base64url");
  db.prepare("INSERT INTO users (email, name, role, password) VALUES (?, 'Administrator', 'admin', ?)").run(
    process.env.ADMIN_EMAIL,
    await hashPassword(password),
  );
  console.log(`First administrator: ${process.env.ADMIN_EMAIL}\nTemporary password (shown once): ${password}`);
} else if (users === 0) {
  console.log("No users yet. Start once with ADMIN_EMAIL=you@example.com to create the first administrator.");
}

const jobs = createJobs({ db, dataDir, origin, mail, backup: BACKUP_DIR ? { dir: resolve(BACKUP_DIR), password: BACKUP_PASSWORD } : null });
const app = createApp({ db, dataDir, secretKey: loadSecretKey(dataDir), origin, proxyHeader: process.env.PROXY_HEADER?.toLowerCase() ?? null, jobs });
app.server.listen(port, "127.0.0.1", () => {
  console.log(`Open ${origin}/ar/ and ${origin}/admin`);
  console.log(`Email alerts: ${mail ? "on" : "off"}. Automatic backup: ${BACKUP_DIR ? "on" : "off"}.`);
  jobs.start();
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    jobs.stop();
    app.server.close(() => {
      db.close();
      process.exit(0);
    });
    app.server.closeIdleConnections();
  });
}
