// Starts the real server on a free port with its own temporary folder.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { projects } from "../content/projects.mjs";
import { createApp, loadSecretKey } from "../server/app.mjs";
import { openDatabase, seedProjects } from "../server/db.mjs";
import { hashPassword, totpCode, totpStep } from "../server/security.mjs";

export const PASSWORD = "correct horse battery";
export const NEW_PASSWORD = "a much better password";
const hashed = await hashPassword(PASSWORD);

export function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), "talluq-test-"));
  return { dir, remove: () => rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }) };
}

export async function startSite({ seed = projects, jobs } = {}) {
  const { dir, remove } = tempDir();
  const db = openDatabase(join(dir, "site.db"));
  seedProjects(db, seed);
  const clock = { ahead: 0 };
  const errors = [];
  const app = createApp({
    db,
    dataDir: dir,
    secretKey: loadSecretKey(dir),
    origin: "https://site.test",
    proxyHeader: "x-visitor",
    now: () => Date.now() + clock.ahead,
    log: (text) => errors.push(text),
    jobs: jobs?.({ db, dataDir: dir, now: () => Date.now() + clock.ahead, log: (text) => errors.push(text) }),
  });
  await new Promise((ready) => app.server.listen(0, "127.0.0.1", ready));
  const base = `http://127.0.0.1:${app.server.address().port}`;

  let nextAddress = 0;
  /** A browser: keeps its cookie, sends the headers a real one sends. */
  function browser(address = `10.0.${nextAddress >> 8}.${nextAddress++ & 255}`, lang = "en") {
    let cookie = "";
    const send = async (path, { method = "GET", form, headers = {}, body } = {}) => {
      const posting = method === "POST" || form !== undefined;
      const response = await fetch(base + path, {
        method: posting ? "POST" : method,
        redirect: "manual",
        headers: {
          "x-visitor": address,
          cookie: [`__Host-lang=${lang}`, cookie].filter(Boolean).join("; "),
          ...(posting ? { origin: "https://site.test", "sec-fetch-site": "same-origin", "content-type": "application/x-www-form-urlencoded" } : {}),
          ...headers,
        },
        body: body ?? (form === undefined ? undefined : new URLSearchParams(form).toString()),
      });
      for (const line of response.headers.getSetCookie()) if (line.startsWith("__Host-session")) cookie = line.split(";")[0];
      const text = await response.text();
      return { status: response.status, headers: response.headers, text, to: response.headers.get("location"), csrf: text.match(/name="csrf" value="([^"]+)"/)?.[1] };
    };
    return { send, get cookie() { return cookie; }, set cookie(v) { cookie = v; } };
  }

  function addUser(role, email = `${role}-${Math.random().toString(36).slice(2)}@site.test`, mustChange = 0) {
    const { lastInsertRowid } = db.prepare("INSERT INTO users (email, name, role, password, must_change) VALUES (?, ?, ?, ?, ?)").run(email, `Test ${role}`, role, hashed, mustChange);
    return { id: Number(lastInsertRowid), email, role };
  }

  /** Signs in for real: password, 2FA setup, code. */
  async function signIn(user, b = browser()) {
    const first = await b.send("/admin/login", { form: { email: user.email, password: PASSWORD } });
    if (first.to !== "/admin/enrol") throw new Error(`expected 2FA setup, got ${first.status} ${first.to}`);
    const page = await b.send("/admin/enrol");
    user.secret = page.text.match(/class="key"[^>]*>([A-Z2-7 ]+)</)[1].replaceAll(" ", "");
    const sealed = page.text.match(/name="sealed" value="([^"]+)"/)[1];
    const done = await b.send("/admin/enrol", { form: { csrf: page.csrf, sealed, code: code(user) } });
    if (done.to !== "/admin") throw new Error(`2FA setup failed: ${done.status}`);
    return b;
  }

  const code = (user, stepsAhead = 0) => totpCode(user.secret, totpStep(Date.now() + clock.ahead) + stepsAhead);
  const csrf = async (b, path = "/admin/projects/new") => (await b.send(path)).csrf;
  const inquiry = (extra = {}) => ({ lang: "ar", name: "زائر تجريبي", phone: "+968 90000000", service: "roads", text: "نحتاج رصف ممر أمام المبنى", consent: "yes", ...extra });

  async function stop() {
    await new Promise((closed) => {
      app.server.close(closed);
      app.server.closeAllConnections();
    });
    db.close();
    remove();
  }
  return { app, db, dir, base, clock, errors, browser, addUser, signIn, code, csrf, inquiry, stop };
}
