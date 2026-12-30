// Does it keep working when it is busy, interrupted, fed nonsense, or half broken?
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import net from "node:net";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { startSite, tempDir } from "./helpers.mjs";

const PORT = process.env.TEST_PORT ?? "4377";
let site;
let admin;
before(async () => {
  site = await startSite();
  admin = await site.signIn(site.addUser("admin"));
});
after(() => site.stop());

const one = (sql, ...values) => site.db.prepare(sql).get(...values);
const project = async (extra = {}) => ({
  csrf: await site.csrf(admin),
  id: `p-${Math.random().toString(36).slice(2, 10)}`,
  title_ar: "مشروع اختبار",
  title_en: "Test project",
  status: "completed",
  client: "health",
  service: "buildings",
  published: "yes",
  ...extra,
});

describe("publishing", () => {
  test("a saved project is on the website at once, in both languages, and hiding removes it", async () => {
    const form = await project({ region: "dhofar", year: "2024" });
    assert.equal((await admin.send("/admin/projects/new", { form })).to, "/admin/projects");
    for (const lang of ["ar", "en"]) {
      assert.equal((await site.browser().send(`/${lang}/projects/${form.id}/`)).status, 200);
      assert.ok((await site.browser().send(`/${lang}/projects/`)).text.includes(form.id));
    }
    assert.equal((await admin.send(`/admin/projects/${form.id}`, { form: { ...form, version: 1, published: "" } })).to, "/admin/projects");
    assert.equal((await site.browser().send(`/en/projects/${form.id}/`)).status, 404);
    assert.ok(!(await site.browser().send("/sitemap.xml")).text.includes(form.id));
  });

  test("if building the pages fails, the old site stays up and the change is undone", () => {
    const { app, db } = site;
    const live = app.siteDir();
    const folders = readdirSync(join(site.dir, "site")).length;
    assert.throws(() => app.publish(() => { throw new Error("disk full"); }), /disk full/);
    assert.equal(app.siteDir(), live);
    assert.equal(readdirSync(join(site.dir, "site")).length, folders, "no half-built folder is left");
    assert.equal(db.isTransaction, false);
  });

  test("old builds are cleaned up", () => {
    for (let i = 0; i < 4; i++) site.app.publish();
    assert.equal(readdirSync(join(site.dir, "site")).length, 2);
  });

  test("two people editing the same project: the second is told, nothing is overwritten", async () => {
    const form = await project();
    await admin.send("/admin/projects/new", { form });
    const save = (title) => admin.send(`/admin/projects/${form.id}`, { form: { ...form, version: 1, title_en: title } });
    const results = (await Promise.all([save("First version"), save("Second version")])).map((r) => r.status).sort();
    assert.deepEqual(results, [303, 409]);
    assert.equal(one("SELECT version FROM projects WHERE id = ?", form.id).version, 2);
  });

  test("a wrong form is explained and keeps what was typed", async () => {
    const form = await project({ title_en: "", place_ar: "صلالة", year: "1800", client: "nobody", title_ar: "عنوان محفوظ" });
    const { status, text } = await admin.send("/admin/projects/new", { form });
    assert.equal(status, 400);
    for (const words of ["title in Arabic and in English", "place in both languages", "between 1990 and 2100", "client from the list", "عنوان محفوظ"]) assert.ok(text.includes(words), words);
    assert.equal(one("SELECT count(*) AS n FROM projects WHERE id = ?", form.id).n, 0);
  });
});

describe("the contact form", () => {
  test("understands Arabic digits and answers in the visitor's language", async () => {
    const ok = await site.browser().send("/api/inquiries", { form: site.inquiry({ name: "أرقام عربية", phone: "٩٦٨٩٠٠٠٠٠٠٠" }) });
    assert.equal(ok.status, 201);
    assert.match(ok.text, /lang="ar" dir="rtl"/);
    assert.equal(one("SELECT phone FROM inquiries WHERE name = 'أرقام عربية'").phone, "96890000000");
    const bad = await site.browser().send("/api/inquiries", { form: { lang: "en" } });
    assert.equal(bad.status, 400);
    assert.match(bad.text, /Write your name/);
  });

  test("200 visitors sending at the same moment: every message is saved once", async () => {
    const before = one("SELECT count(*) AS n FROM inquiries").n;
    const results = await Promise.all(Array.from({ length: 200 }, (_, i) => site.browser().send("/api/inquiries", { form: site.inquiry({ name: `Visitor ${i}` }) })));
    assert.ok(results.every((r) => r.status === 201));
    assert.equal(one("SELECT count(*) AS n FROM inquiries").n - before, 200);
    assert.equal(one("SELECT count(DISTINCT name) AS n FROM inquiries WHERE name LIKE 'Visitor %'").n, 200);
  });

  test("the inbox stays paged however many messages there are", async () => {
    const { text } = await admin.send("/admin/messages");
    assert.equal((text.match(/href="\/admin\/messages\/[0-9a-f-]{36}"/g) ?? []).length, 50);
    assert.ok(text.includes("?page=2"));
    for (const page of ["0", "-5", "1e99", "abc", "9999"]) assert.equal((await admin.send(`/admin/messages?page=${page}`)).status, 200, page);
  });
});

describe("under pressure", () => {
  test("random nonsense never causes an internal error", async () => {
    let seed = 42; // fixed, so a failure can be repeated
    const random = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    const pieces = ["\0", "%", "%00", "../", "é", "ص", "🏗", "'", '"', "<", ">", "&", ";", "\n", "\r\n", "{}", "[]", "-1", "NaN", "A".repeat(500), " ", "=", "constructor", "__proto__"];
    const junk = () => Array.from({ length: 1 + random(6) }, () => pieces[random(pieces.length)]).join("");
    const names = ["lang", "name", "phone", "email", "service", "text", "consent", "company"];
    const tries = Array.from({ length: 300 }, (_, i) => {
      const form = Object.fromEntries(names.map((n) => [n, random(3) ? site.inquiry()[n] ?? junk() : junk()]));
      return i % 2 ? site.browser().send("/api/inquiries", { form }) : site.browser().send(`/${encodeURIComponent(junk())}?${encodeURIComponent(junk())}`);
    });
    const statuses = new Set((await Promise.all(tries)).map((r) => r.status));
    assert.ok([...statuses].every((s) => s < 500), [...statuses].join());
    assert.deepEqual(site.errors, []);
  });

  test("serves pages fast with 50 visitors at once", async () => {
    const paths = ["/ar/", "/en/projects/", "/ar/projects/khoudh-commercial-area/", "/assets/site.css"];
    const times = [];
    const end = performance.now() + 4000;
    await Promise.all(Array.from({ length: 50 }, async (_, i) => {
      while (performance.now() < end) {
        const start = performance.now();
        const response = await fetch(site.base + paths[(i + times.length) % paths.length]);
        await response.arrayBuffer();
        assert.equal(response.status, 200);
        times.push(performance.now() - start);
      }
    }));
    times.sort((a, b) => a - b);
    const p95 = times[Math.floor(times.length * 0.95)];
    console.log(`# ${Math.round(times.length / 4)} pages a second, median ${times[times.length >> 1].toFixed(0)} ms, 95% under ${p95.toFixed(0)} ms`);
    assert.ok(p95 < 500, `95% took ${p95.toFixed(0)} ms`);
  });

  test("a visitor who connects and says nothing does not block the others", async () => {
    const { port } = new URL(site.base);
    const silent = Array.from({ length: 100 }, () => net.connect(port, "127.0.0.1").on("error", () => {}));
    silent.slice(0, 50).forEach((s) => s.write("POST /api/inquiries HTTP/1.1\r\nHost: x\r\nContent-Length: 1000\r\n"));
    await new Promise((r) => setTimeout(r, 200));
    const start = performance.now();
    assert.equal((await site.browser().send("/ar/")).status, 200);
    assert.ok(performance.now() - start < 500);
    silent.forEach((s) => s.destroy());
    assert.ok(site.app.server.requestTimeout <= 15_000 && site.app.server.headersTimeout <= 10_000);
  });

  test("a visitor who leaves in the middle of a download breaks nothing", async () => {
    await Promise.all(Array.from({ length: 30 }, async () => {
      const stop = new AbortController();
      const response = await fetch(`${site.base}/assets/photos/sadah-pump-1600.webp`, { signal: stop.signal });
      stop.abort();
      await response.arrayBuffer().catch(() => {});
    }));
    assert.equal((await site.browser().send("/health")).text, "ok");
    assert.deepEqual(site.errors, []);
  });
});

describe("serving files", () => {
  test("unchanged files are not sent twice, HEAD sends no body, folders redirect", async () => {
    const b = site.browser();
    const first = await b.send("/assets/site.css");
    const again = await b.send("/assets/site.css", { headers: { "if-none-match": first.headers.get("etag") } });
    assert.equal(again.status, 304);
    const head = await b.send("/ar/", { method: "HEAD" });
    assert.equal(head.text, "");
    assert.ok(Number(head.headers.get("content-length")) > 1000);
    assert.equal((await b.send("/ar/projects")).to, "/ar/projects/");
    const lost = await b.send("/ar/nothing-here/");
    assert.equal(lost.status, 404);
    assert.match(lost.text, /الصفحة غير موجودة/);
  });

  test("the health check fails when the database does", async () => {
    const sick = await startSite();
    assert.equal((await sick.browser().send("/health")).status, 200);
    sick.db.exec("ALTER TABLE projects RENAME TO gone");
    assert.equal((await sick.browser().send("/health")).status, 500);
    assert.equal((await sick.browser().send("/ar/")).status, 200, "visitors still see the website");
    await sick.stop();
  });
});

describe("the real start command", () => {
  test("starts, creates one administrator, and keeps its data after being killed", async () => {
    const { dir, remove } = tempDir();
    const run = (env = {}) => new Promise((done, fail) => {
      const child = spawn(process.execPath, ["--no-warnings", fileURLToPath(new URL("../server/main.mjs", import.meta.url))], { env: { ...process.env, DATA_DIR: dir, PORT, ...env } });
      let output = "";
      const timer = setTimeout(() => { child.kill(); fail(new Error(`did not start: ${output}`)); }, 15_000);
      const read = (data) => {
        output += data;
        if (output.includes("Open http")) { clearTimeout(timer); done({ output, stop: () => new Promise((r) => { child.on("exit", r); child.kill("SIGKILL"); }) }); }
      };
      child.stdout.on("data", read);
      child.stderr.on("data", read);
    });
    const first = await run({ ADMIN_EMAIL: "boss@site.test" });
    assert.match(first.output, /Loaded 41 projects/);
    assert.match(first.output, /Temporary password \(shown once\): \S{16}/);
    assert.equal((await fetch(`http://127.0.0.1:${PORT}/ar/`)).status, 200);
    await first.stop();
    const second = await run({ ADMIN_EMAIL: "boss@site.test" });
    assert.doesNotMatch(second.output, /Loaded|Temporary password/);
    assert.equal(await (await fetch(`http://127.0.0.1:${PORT}/health`)).text(), "ok");
    await second.stop();
    remove();
  });
});
