// Attacks the running server the way an outsider, or a curious employee, would.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { hashToken, totpCode, visitorKey } from "../server/security.mjs";
import { NEW_PASSWORD, PASSWORD, startSite } from "./helpers.mjs";

let site;
let admin; // a signed-in administrator
let editor; // a signed-in editor
before(async () => {
  site = await startSite();
  admin = await site.signIn(site.addUser("admin"));
  editor = await site.signIn(site.addUser("editor"));
});
after(() => site.stop());

const tally = (responses) => responses.reduce((n, r) => ({ ...n, [r.status]: (n[r.status] ?? 0) + 1 }), {});
const many = (n, make) => Promise.all(Array.from({ length: n }, (_, i) => make(i)));
const login = (b, email, password = PASSWORD) => b.send("/admin/login", { form: { email, password } });
const one = (sql, ...values) => site.db.prepare(sql).get(...values);

describe("guessing passwords and codes", () => {
  test("40 wrong passwords at the same moment: only 10 are even checked", async () => {
    const user = site.addUser("editor");
    const b = site.browser("203.0.113.9");
    assert.deepEqual(tally(await many(40, () => login(b, user.email, "wrong password 1"))), { 401: 10, 429: 30 });
    assert.equal((await login(b, user.email)).status, 429, "the right password must wait as well");
    assert.equal((await login(site.browser(), user.email)).to, "/admin/enrol", "other visitors are not affected");
  });

  test("guesses spread over many addresses are stopped too", async () => {
    const user = site.addUser("editor");
    for (let i = 0; i < 50; i += 10) await many(10, () => login(site.browser(), user.email, "wrong password 1"));
    assert.equal((await login(site.browser(), user.email)).status, 401);
    site.clock.ahead += 16 * 60_000;
    assert.equal((await login(site.browser(), user.email)).to, "/admin/enrol", "works again after 15 minutes");
    site.clock.ahead = 0;
  });

  test("a whole IPv6 network counts as one visitor", async () => {
    assert.equal(visitorKey("2001:db8:1:2::1"), visitorKey("2001:0DB8:1:2:ffff::9"));
    assert.notEqual(visitorKey("2001:db8:1:2::1"), visitorKey("2001:db8:1:3::1"));
    assert.equal(visitorKey("::ffff:198.51.100.7"), "198.51.100.7");
    const sent = await many(12, (i) => login(site.browser(`2001:db8:9:9::${i + 1}`), "nobody@site.test"));
    assert.equal(tally(sent)[429], 2);
  });

  test("the answer does not reveal which emails have an account", async () => {
    const user = site.addUser("editor");
    const [known, unknown] = [await login(site.browser(), user.email, "wrong password 1"), await login(site.browser(), "nobody@site.test", "wrong password 1")];
    assert.equal(known.status, unknown.status);
    assert.equal(known.text, unknown.text);
    const time = async (email) => {
      const start = performance.now();
      for (let i = 0; i < 6; i++) await login(site.browser(), email, "wrong password 1");
      return performance.now() - start;
    };
    const ratio = (await time(user.email)) / (await time("nobody@site.test"));
    assert.ok(ratio > 0.4 && ratio < 2.5, `one case takes ${ratio.toFixed(2)} times as long`);
  });

  test("the password alone opens nothing", async () => {
    const user = site.addUser("admin");
    await site.signIn(user);
    const thief = site.browser();
    assert.equal((await login(thief, user.email)).to, "/admin/code");
    for (const path of ["/admin", "/admin/messages", "/admin/users", "/admin/password", "/admin/enrol"]) {
      assert.equal((await thief.send(path)).to, "/admin/code", path);
    }
  });

  test("codes: five tries, never twice, never old", async () => {
    const user = site.addUser("admin");
    await site.signIn(user);
    const b = site.browser();
    await login(b, user.email);
    let { csrf } = await b.send("/admin/code");
    const used = site.code(user);
    assert.equal((await b.send("/admin/code", { form: { csrf, code: used } })).status, 401, "a used code must not work again");
    for (const code of ["000000", "111111", "", "abcdef"]) await b.send("/admin/code", { form: { csrf, code } });
    assert.equal((await b.send("/admin/code", { form: { csrf, code: site.code(user, 1) } })).status, 429);

    site.clock.ahead += 16 * 60_000;
    await login(b, user.email);
    ({ csrf } = await b.send("/admin/code"));
    assert.equal((await b.send("/admin/code", { form: { csrf, code: site.code(user, -5) } })).status, 401, "an old code");
    assert.equal((await b.send("/admin/code", { form: { csrf, code: site.code(user) } })).to, "/admin");
    site.clock.ahead = 0;
  });

  test("codes follow the standard (RFC 6238 examples)", () => {
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    for (const [seconds, code] of [[59, "287082"], [1111111109, "081804"], [20000000000, "353130"]]) {
      assert.equal(totpCode(secret, Math.floor(seconds / 30)), code);
    }
  });
});

describe("sessions", () => {
  test("the cookie is locked down and a new one is given at every step", async () => {
    const user = site.addUser("editor");
    const b = site.browser();
    const response = await login(b, user.email);
    assert.match(response.headers.get("set-cookie"), /^__Host-session=[\w-]{43}; Path=\/; HttpOnly; Secure; SameSite=Strict$/);
    const early = b.cookie;
    const other = site.addUser("editor");
    const c = await site.signIn(other);
    assert.notEqual(c.cookie, early);
  });

  test("the database never holds a usable cookie, password or 2FA key", async () => {
    const user = site.addUser("editor");
    const b = await site.signIn(user);
    const token = b.cookie.split("=")[1];
    assert.ok(one("SELECT 1 FROM sessions WHERE token_hash = ?", hashToken(token)));
    site.db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
    const file = readFileSync(join(site.dir, "site.db"));
    for (const secret of [token, PASSWORD, user.secret]) assert.ok(!file.includes(secret));
  });

  test("signing out, blocking and time all end a session at once", async () => {
    const user = site.addUser("editor");
    const b = await site.signIn(user);
    const stolen = site.browser();
    stolen.cookie = b.cookie;
    assert.equal((await stolen.send("/admin")).status, 200);
    await b.send("/admin/logout", { form: { csrf: await site.csrf(b) } });
    assert.equal((await stolen.send("/admin")).to, "/admin/login");

    const second = site.addUser("editor");
    const c = await site.signIn(second);
    await admin.send(`/admin/users/${second.id}/off`, { form: { csrf: await site.csrf(admin) } });
    assert.equal((await c.send("/admin")).to, "/admin/login");
    assert.equal((await login(site.browser(), second.email)).status, 401);

    // Even if their session were still there, a blocked user is out
    const third = site.addUser("editor");
    const e = await site.signIn(third);
    site.db.prepare("UPDATE users SET active = 0 WHERE id = ?").run(third.id);
    assert.equal((await e.send("/admin")).to, "/admin/login");

    const d = await site.signIn(site.addUser("editor"));
    site.clock.ahead += 9 * 3600_000;
    assert.equal((await d.send("/admin")).to, "/admin/login");
    site.clock.ahead = 0;
  });

  test("changing the password signs out every other device", async () => {
    const user = site.addUser("editor");
    const b = await site.signIn(user);
    const other = site.browser();
    await login(other, user.email);
    const { csrf } = await b.send("/admin/password");
    const change = (form) => b.send("/admin/password", { form: { csrf, current: PASSWORD, next: NEW_PASSWORD, again: NEW_PASSWORD, ...form } });
    assert.equal((await change({ next: "short", again: "short" })).status, 400);
    assert.equal((await change({ current: "not my password" })).status, 400);
    assert.equal((await change({ next: PASSWORD, again: PASSWORD })).status, 400);
    assert.equal((await change({})).to, "/admin");
    assert.equal((await other.send("/admin/code")).to, "/admin/login");
    assert.equal((await login(site.browser(), user.email)).status, 401, "the old password");
    assert.equal((await login(site.browser(), user.email, NEW_PASSWORD)).to, "/admin/code");
  });

  test("a temporary password must be replaced before anything else", async () => {
    const user = site.addUser("editor", undefined, 1);
    const b = site.browser();
    assert.equal((await login(b, user.email)).to, "/admin/password");
    assert.equal((await b.send("/admin/messages")).to, "/admin/password");
    const { csrf } = await b.send("/admin/password");
    assert.equal((await b.send("/admin/password", { form: { csrf, current: PASSWORD, next: NEW_PASSWORD, again: NEW_PASSWORD } })).to, "/admin/enrol");
  });

  test("someone else's 2FA setup page cannot be used", async () => {
    const [a, b] = [site.browser(), site.browser()];
    await login(a, site.addUser("editor").email);
    await login(b, site.addUser("editor").email);
    const sealed = (await a.send("/admin/enrol")).text.match(/name="sealed" value="([^"]+)"/)[1];
    const { csrf } = await b.send("/admin/enrol");
    assert.equal((await b.send("/admin/enrol", { form: { csrf, sealed, code: "123456" } })).status, 403);
    assert.equal((await b.send("/admin/enrol", { form: { csrf, sealed: "AAAA", code: "123456" } })).status, 403, "tampering is refused");
  });
});

describe("who may do what", () => {
  test("strangers reach nothing in the panel", async () => {
    const b = site.browser();
    for (const path of ["/admin", "/admin/projects", "/admin/projects/new", "/admin/messages", "/admin/users", "/admin/log", "/admin/nothing"]) {
      assert.equal((await b.send(path)).to, "/admin/login", path);
    }
    for (const path of ["/admin/users", "/admin/messages/export", "/admin/projects/new", "/admin/users/1/2fa"]) {
      assert.equal((await b.send(path, { form: {} })).to, "/admin/login", path);
    }
  });

  test("editors cannot see users or the log, export, erase, or give themselves rights", async () => {
    const csrf = await site.csrf(editor);
    assert.equal((await editor.send("/admin/users")).status, 403);
    assert.equal((await editor.send("/admin/log")).status, 403);
    const me = one("SELECT id FROM users WHERE role = 'editor' ORDER BY id").id;
    for (const path of ["/admin/messages/export", "/admin/users", `/admin/users/${me}/on`, "/admin/messages/any/erase"]) {
      assert.equal((await editor.send(path, { form: { csrf, role: "admin", name: "Me Me", email: "me@site.test" } })).status, 403, path);
    }
    assert.equal(one("SELECT role FROM users WHERE id = ?", me).role, "editor");
  });

  test("nobody can remove the last administrator, or block themselves", async () => {
    const lone = await startSite();
    const boss = lone.addUser("admin");
    const b = await lone.signIn(boss);
    const block = async (id) => (await b.send(`/admin/users/${id}/off`, { form: { csrf: await lone.csrf(b) } })).status;
    assert.equal(await block(boss.id), 409, "the only administrator");
    const second = lone.addUser("admin");
    assert.equal(await block(boss.id), 409, "their own account, even with another administrator");
    assert.equal(await block(second.id), 200);
    await lone.stop();
  });
});

describe("forged and malformed requests", () => {
  test("forms sent from another website are refused", async () => {
    const csrf = await site.csrf(admin);
    const before = one("SELECT count(*) AS n FROM users").n;
    const form = { csrf, name: "Evil", email: "evil@site.test", role: "admin" };
    for (const headers of [{ origin: "https://evil.test" }, { origin: "null" }, { "sec-fetch-site": "cross-site" }, { "sec-fetch-site": "same-site" }]) {
      assert.equal((await admin.send("/admin/users", { form, headers })).status, 403, JSON.stringify(headers));
      assert.equal((await site.browser().send("/api/inquiries", { form: site.inquiry(), headers })).status, 403);
    }
    for (const wrong of ["", "x", await site.csrf(editor)]) {
      assert.equal((await admin.send("/admin/users", { form: { ...form, csrf: wrong } })).status, 403);
    }
    assert.equal(one("SELECT count(*) AS n FROM users").n, before);
  });

  test("a request without an Origin header is refused", async () => {
    const { port } = new URL(site.base);
    const status = await new Promise((done) => {
      const body = new URLSearchParams(site.inquiry()).toString();
      http.request({ port, path: "/api/inquiries", method: "POST", headers: { "content-type": "application/x-www-form-urlencoded", "content-length": Buffer.byteLength(body) } }, (r) => { r.resume(); done(r.statusCode); }).end(body);
    });
    assert.equal(status, 403);
  });

  test("oversized, wrong-typed and unknown requests get a clear refusal", async () => {
    const b = site.browser();
    assert.equal((await b.send("/api/inquiries", { method: "POST", body: `text=${"x".repeat(40_000)}` })).status, 413);
    assert.equal((await b.send("/api/inquiries", { method: "POST", body: "{}", headers: { "content-type": "application/json" } })).status, 415);
    assert.equal((await b.send("/api/inquiries")).status, 405);
    assert.equal((await b.send("/ar/", { method: "DELETE" })).status, 405);
    assert.equal((await b.send("/ar/", { form: {} })).status, 405);
    assert.equal((await b.send("/admin/login", { form: { email: "__proto__", password: "constructor" } })).status, 401);
  });

  test("SQL in every field is stored as plain text", async () => {
    const sql = "'); DROP TABLE inquiries; --";
    const sent = await site.browser().send("/api/inquiries", { form: site.inquiry({ name: sql, company: sql, service: sql, text: `${sql} ${sql}` }) });
    assert.equal(sent.status, 201);
    assert.equal(one("SELECT name FROM inquiries WHERE name = ?", sql).name, sql);
    assert.equal((await admin.send("/admin/messages?page=1%20OR%201=1")).status, 200);
    assert.equal((await admin.send(`/admin/messages/${encodeURIComponent("' OR '1'='1")}`)).status, 404);
  });

  test("scripts in a message are shown as text, never run", async () => {
    const attack = `<script>alert(1)</script><img src=x onerror=alert(1)>"'`;
    await site.browser().send("/api/inquiries", { form: site.inquiry({ name: attack, company: attack, text: attack }) });
    const { id } = one("SELECT id FROM inquiries WHERE name = ?", attack);
    for (const path of ["/admin/messages", `/admin/messages/${id}`]) {
      const { text, headers } = await admin.send(path);
      assert.ok(text.includes("&lt;script&gt;alert(1)"), path);
      assert.ok(!text.includes("<script") && !text.includes("<img src=x"), path);
      assert.match(headers.get("content-security-policy"), /script-src 'self'/);
    }
  });

  test("a script in a project title is harmless on the public website too", async () => {
    const attack = `<script>alert(1)</script>`;
    const form = { csrf: await site.csrf(admin), id: "xss-try", title_ar: `مشروع ${attack}`, title_en: `Project ${attack}`, status: "completed", client: "health", service: "roads", published: "yes" };
    assert.equal((await admin.send("/admin/projects/new", { form })).to, "/admin/projects");
    for (const path of ["/en/projects/xss-try/", "/ar/projects/", "/ar/projects/xss-try/"]) {
      const { status, text } = await site.browser().send(path);
      assert.equal(status, 200);
      assert.ok(!text.includes(attack), path);
      assert.ok(text.includes("&lt;script&gt;"), path);
    }
  });

  test("exported messages cannot run as spreadsheet formulas, and Arabic stays readable", async () => {
    await site.browser().send("/api/inquiries", { form: site.inquiry({ name: `=HYPERLINK("http://evil.test")`, text: "+cmd|' /C calc'!A0 يا هلا" }) });
    const csrf = await site.csrf(admin);
    const response = await admin.send("/admin/messages/export", { form: { csrf } });
    assert.match(response.headers.get("content-disposition"), /attachment/);
    assert.ok(response.text.includes(`"'=HYPERLINK(""http://evil.test"")"`));
    assert.ok(response.text.includes("'+cmd|"));
    assert.ok(response.text.includes("يا هلا"));
  });
});

describe("files and headers", () => {
  test("nothing outside the public folders can be downloaded", async () => {
    // A file type that may be served, lying just outside the public folder
    writeFileSync(join(site.dir, "private.txt"), "[private]");
    const { port } = new URL(site.base);
    const raw = (path) => new Promise((done) => http.get({ port, path }, (r) => { let t = ""; r.on("data", (d) => (t += d)).on("end", () => done({ status: r.statusCode, text: t })); }));
    for (const path of ["/..%2f..%2fprivate.txt", "/ar/..%2f..%2f..%2fprivate.txt", "/../server/app.mjs", "/..%2f..%2fsite.db", "/assets/..%2f..%2fserver/app.mjs", "/assets/../package.json", "/assets/%2e%2e/server/app.mjs", "/..%5c..%5csite.db", "/site.db", "/secret.key", "/erased.txt", "/assets/site.css%00.html", "/C:/Windows/win.ini", "/.git/config", "/assets/photos/sizes.json", "/%zz", "//evil.test/x"]) {
      const { status, text } = await raw(path);
      assert.equal(status, 404, path);
      assert.ok(!/\[private\]|SQLite|createApp|\[fonts\]|"scripts"/.test(text), path);
    }
  });

  test("an address cannot send visitors to another website", async () => {
    for (const path of ["//evil.test/ar", "/%2f%2fevil.test", "/\\evil.test"]) {
      const { to } = await site.browser().send(path);
      assert.ok(to === null || (to.startsWith("/") && !to.startsWith("//")), `${path} -> ${to}`);
    }
  });

  test("every answer carries the protective headers and no software name", async () => {
    for (const path of ["/ar/", "/admin/login", "/health", "/nothing", "/assets/site.css"]) {
      const { headers } = await site.browser().send(path);
      for (const name of ["content-security-policy", "strict-transport-security", "x-content-type-options", "x-frame-options", "referrer-policy"]) {
        assert.ok(headers.get(name), `${path} ${name}`);
      }
      assert.equal(headers.get("x-powered-by"), null);
      assert.equal(headers.get("server"), null);
    }
    assert.equal((await admin.send("/admin")).headers.get("cache-control"), "no-store");
  });

  test("errors say nothing about the inside", async () => {
    const broken = await startSite();
    broken.db.exec("DROP TABLE inquiries");
    const { status, text } = await broken.browser().send("/api/inquiries", { form: broken.inquiry() });
    assert.equal(status, 500);
    assert.doesNotMatch(text, /no such table|inquiries|\.mjs|SQL/i);
    assert.match(broken.errors[0], /no such table/, "the detail goes to the log");
    assert.doesNotMatch(broken.errors[0], /90000000/, "without personal data");
    await broken.stop();
  });
});

describe("personal data", () => {
  test("no agreement, no storage", async () => {
    const before = one("SELECT count(*) AS n FROM inquiries").n;
    assert.equal((await site.browser().send("/api/inquiries", { form: site.inquiry({ consent: "" }) })).status, 400);
    assert.equal(one("SELECT count(*) AS n FROM inquiries").n, before);
  });

  test("five messages in 15 minutes, even when sent together", async () => {
    const b = site.browser("203.0.113.77");
    assert.deepEqual(tally(await many(20, () => b.send("/api/inquiries", { form: site.inquiry() }))), { 201: 5, 429: 15 });
  });

  test("deleting a message removes every trace from the disk", async () => {
    const name = "Zyx Unmistakable Person";
    await site.browser().send("/api/inquiries", { form: site.inquiry({ name }) });
    const { id } = one("SELECT id FROM inquiries WHERE name = ?", name);
    const csrf = await site.csrf(admin);
    await admin.send(`/admin/messages/${id}`, { form: { csrf, status: "open", note: `called ${name}` } });
    assert.equal((await admin.send(`/admin/messages/${id}/erase`, { form: { csrf } })).to, "/admin/messages");
    for (const file of ["site.db", "site.db-wal", "erased.txt"]) {
      assert.ok(!readFileSync(join(site.dir, file)).includes(name), file);
    }
    assert.ok(readFileSync(join(site.dir, "erased.txt"), "utf8").includes(id));
    assert.equal((await admin.send(`/admin/messages/${id}`)).status, 404);
    const log = await admin.send("/admin/log");
    assert.ok(log.text.includes("erased message") && !log.text.includes(name));
  });
});
