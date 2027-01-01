// The parts of the panel added after the first version: two languages, photos, clients, email alerts
// and automatic backups. Attacks on them are here too.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import net from "node:net";
import { join } from "node:path";
import { after, before, describe, test } from "node:test";
import tls from "node:tls";
import { DatabaseSync } from "node:sqlite";
import { ARABIC, missing, translate } from "../server/arabic.mjs";
import { restoreBackup } from "../server/backup.mjs";
import { createJobs } from "../server/jobs.mjs";
import { mailSettings, sendMail } from "../server/mail.mjs";
import { cleanJpeg } from "../server/photos.mjs";
import { startSite, tempDir } from "./helpers.mjs";

const fixture = (name) => readFileSync(new URL(`./fixtures/${name}.jpg`, import.meta.url));
const [LARGE, SMALL, PROGRESSIVE] = ["large", "small", "progressive"].map(fixture);

let site;
let admin;
let editor;
before(async () => {
  site = await startSite();
  admin = await site.signIn(site.addUser("admin"));
  editor = await site.signIn(site.addUser("editor"));
});
after(() => site.stop());

const one = (sql, ...values) => site.db.prepare(sql).get(...values);
const PROJECT = "zakhar-school"; // completed, with an AI illustration until a real photo exists

/** Sends a photo the way src/admin.js does. */
async function upload(who, id = PROJECT, { large = LARGE, small = SMALL, headers = {}, ...fields } = {}, on = site) {
  const csrf = fields.csrf ?? (await on.csrf(who));
  const data = new FormData();
  for (const [key, value] of Object.entries({ csrf, alt_ar: "واجهة المبنى", alt_en: "Front of the building", real: "yes", ...fields })) data.append(key, value);
  if (large) data.append("large", new Blob([large]), "large.jpg");
  if (small) data.append("small", new Blob([small]), "small.jpg");
  const encoded = new Response(data);
  const body = Buffer.from(await encoded.arrayBuffer());
  return who.send(`/admin/projects/${id}/photos`, { method: "POST", body, headers: { "content-type": encoded.headers.get("content-type"), accept: "application/json", ...headers } });
}
const newest = (id = PROJECT, on = site) => on.db.prepare("SELECT * FROM photos WHERE project_id = ? ORDER BY position DESC LIMIT 1").get(id);
const raw = async (path, on = site) => {
  const response = await fetch(on.base + path);
  return { status: response.status, headers: response.headers, body: Buffer.from(await response.arrayBuffer()) };
};

describe("two languages", () => {
  test("every page of the panel is complete in Arabic, right to left", async () => {
    missing.clear();
    const user = site.addUser("admin", undefined, 1);
    const b = site.browser(undefined, "ar");
    assert.match((await b.send("/admin/login")).text, /<html lang="ar" dir="rtl">/);
    assert.match((await b.send("/admin/login", { form: { email: "nobody@site.test", password: "x" } })).text, /غير صحيحة/);
    const ready = await site.signIn(site.addUser("admin"), site.browser(undefined, "ar"));
    await upload(admin);
    await site.browser().send("/api/inquiries", { form: site.inquiry({ company: "شركة", email: "a@site.test" }) });
    const { id } = one("SELECT id FROM inquiries ORDER BY created_at DESC");
    const csrf = await site.csrf(ready);
    const pages = [
      ...["", "/projects", "/projects/new", `/projects/${PROJECT}`, "/clients", "/messages", `/messages/${id}`, "/users", "/log", "/password", "/nothing"].map((path) => ready.send(`/admin${path}`)),
      ready.send("/admin/projects/new", { form: { csrf, id: "Bad Id", place_ar: "أ", scope_en: "x", year: "1", region: "x", title_ar: "x" } }),
      ready.send("/admin/clients", { form: { csrf } }),
      ready.send("/admin/users", { form: { csrf } }),
      ready.send(`/admin/users/${user.id}/password`, { form: { csrf } }),
      ready.send("/admin/password", { form: { csrf, next: "short" } }),
      ready.send("/admin/users/999/off", { form: { csrf } }),
      ready.send("/admin/users", { form: {} }),
    ];
    for (const { text } of await Promise.all(pages)) {
      assert.match(text, /<html lang="ar" dir="rtl">/);
      // What is left of English must be names, data or codes, never a sentence of ours
      const words = text.replace(/<head>[\s\S]*?<\/head>/, "").replace(/<[^>]+>/g, " ");
      assert.doesNotMatch(words, /\b(Save|Status|Client|Title|Choose|Write|Sign out|Website|Password|must|Add)\b/);
    }
    assert.deepEqual([...missing], []);
  });

  test("every message in the program has an Arabic version", () => {
    const code = readFileSync(new URL("../server/app.mjs", import.meta.url), "utf8");
    const texts = [
      ...code.matchAll(/new Stop\([^,"]*(?:\([^)]*\)[^,"]*)*, "([^"]+)"/g),
      ...code.matchAll(/problems\.push\("([^"]+)"\)/g),
      ...code.matchAll(/problem(?: =|:) "([^"]+)"/g),
      ...code.matchAll(/readBody\(req, \w+, "([^"]+)"\)/g),
      ...code.matchAll(/audit\(db, [\w.]+, "([^"]+)"/g),
    ].map((m) => m[1]);
    assert.ok(texts.length > 50, `only ${texts.length} found`);
    assert.deepEqual(texts.filter((t) => !Object.hasOwn(ARABIC, t)), []);
    for (const [english, arabic] of Object.entries(ARABIC)) {
      assert.match(arabic, /[\u0600-\u06ff]/, english);
      assert.deepEqual((arabic.match(/\{\w+\}/g) ?? []).sort(), (english.match(/\{\w+\}/g) ?? []).sort(), english);
    }
    assert.match(translate("ar", "Something went wrong on our side. Reference: ab12cd34"), /ab12cd34$/);
  });

  test("the choice is remembered in a locked-down cookie and cannot be abused", async () => {
    const b = site.browser();
    const chosen = await b.send("/admin/language/en");
    assert.equal(chosen.to, "/admin");
    assert.match(chosen.headers.get("set-cookie"), /^__Host-lang=en; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Strict$/);
    assert.equal((await b.send("/admin/language/evil")).to, "/admin/login");
    assert.match((await site.browser(undefined, `x"><script>`).send("/admin/login")).text, /<html lang="ar"/);
  });

  test("the contact form answers in the language of the form, whatever the cookie says", async () => {
    const b = site.browser("203.0.113.50", "ar");
    for (let i = 0; i < 5; i++) await b.send("/api/inquiries", { form: site.inquiry({ lang: "en" }) });
    const blocked = await b.send("/api/inquiries", { form: site.inquiry({ lang: "en" }) });
    assert.equal(blocked.status, 429);
    assert.match(blocked.text, /Too many messages/);
  });
});

describe("photos", () => {
  test("a real photo replaces the illustration everywhere", async () => {
    const id = "sur-fishing-port-walkway";
    const before = (await site.browser().send(`/en/projects/${id}/`)).text;
    assert.match(before, new RegExp(`illustrations/${id}-960\\.webp`));
    assert.equal((await upload(editor, id)).status, 201, "editors may add photos");
    const photo = newest(id);
    const page = (await site.browser().send(`/en/projects/${id}/`)).text;
    const main = page.slice(0, page.indexOf("More in this field"));
    assert.ok(main.includes(`photos/${photo.id}-large.jpg`) && main.includes('alt="Front of the building"'));
    assert.doesNotMatch(main, new RegExp(`illustrations/${id}-|tag-illustration|AI-generated`));
    for (const path of [`/ar/projects/${id}/`, "/ar/projects/", "/en/gallery/", "/ar/"]) {
      const { text } = await site.browser().send(path);
      assert.ok(text.includes(photo.id), path);
      if (path.startsWith("/ar")) assert.ok(text.includes("واجهة المبنى"), path);
    }
    // Every address the page uses must really give the picture
    for (const [, to] of main.matchAll(/(?:src|href)="([^"]*photos\/[0-9a-f]{24}[^"]*)"/g)) {
      const { status, headers } = await raw(new URL(to, `http://x/en/projects/${id}/`).pathname);
      assert.equal(status, 200, to);
      assert.equal(headers.get("content-type"), "image/jpeg");
      assert.equal(headers.get("x-content-type-options"), "nosniff");
    }
  });

  test("location, camera and comments never reach the website or the disk", async () => {
    assert.ok(LARGE.includes("SECRET-CAMERA") && LARGE.includes("SECRET-COMMENT") && LARGE.includes("Exif"));
    await upload(admin);
    const { id } = newest();
    for (const size of ["small", "large"]) {
      const { status, body } = await raw(`/photos/${id}-${size}.jpg`);
      assert.equal(status, 200);
      assert.ok(!body.includes("SECRET") && !body.includes("Exif"));
      assert.deepEqual([body.readUInt16BE(0), body.readUInt16BE(body.length - 2)], [0xffd8, 0xffd9]);
    }
    site.db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
    assert.ok(!readFileSync(join(site.dir, "site.db")).includes("SECRET-CAMERA"));
  });

  test("the picture itself is untouched, normal and progressive", () => {
    for (const photo of [LARGE, PROGRESSIVE]) {
      const { data, width, height } = cleanJpeg(photo);
      assert.deepEqual([width, height], [1200, 900]);
      const scan = (file) => file.subarray(file.indexOf(Buffer.from([0xff, 0xda])));
      assert.ok(scan(data).equals(scan(photo)));
      assert.deepEqual(cleanJpeg(data).data, data, "cleaning twice changes nothing");
    }
  });

  test("anything that is not exactly a photo is refused", async () => {
    const before = one("SELECT count(*) AS n FROM photos").n;
    const cut = (n) => LARGE.subarray(0, n);
    const oversize = Buffer.from(LARGE);
    oversize.writeUInt16BE(9000, oversize.indexOf(Buffer.from([0xff, 0xc0])) + 7); // claims to be 9000 wide
    assert.throws(() => cleanJpeg(oversize), { message: "not a usable JPEG" });
    const wrong = {
      empty: Buffer.alloc(0), text: Buffer.from("<script>alert(1)</script>".repeat(20)), svg: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>`.repeat(5)),
      png: Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), Buffer.alloc(300)]), "cut early": cut(300), "cut late": cut(LARGE.length - 50), oversize,
      "only a header": Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xd9]), Buffer.alloc(200)]),
    };
    for (const [name, large] of Object.entries(wrong)) {
      const { status, text } = await upload(admin, PROJECT, { large });
      assert.equal(status, 400, name);
      assert.match(JSON.parse(text).problem, /not a photo/, name);
    }
    assert.equal((await upload(admin, PROJECT, { small: LARGE })).status, 400, "the small one is not small");
    assert.equal((await upload(admin, PROJECT, { large: null })).status, 400, "a file is missing");
    assert.equal((await upload(admin, PROJECT, { alt_en: "" })).status, 400);
    assert.equal((await upload(admin, PROJECT, { real: "" })).status, 400);
    assert.equal((await upload(admin, "no-such-project")).status, 404);
    assert.equal(one("SELECT count(*) AS n FROM photos").n, before);
    assert.deepEqual(site.errors, []);
  });

  test("something hidden after the picture is dropped", () => {
    const { data } = cleanJpeg(Buffer.concat([LARGE, Buffer.from("<?php system($_GET[1]); ?>PK\u0003\u0004")]));
    assert.ok(!data.includes("php") && !data.includes("PK\u0003\u0004"));
  });

  test("random damage never crashes the check", () => {
    let seed = 7;
    const random = (n) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    let refused = 0;
    for (let i = 0; i < 3000; i++) {
      const bytes = Buffer.from(SMALL);
      for (let j = 0; j <= random(8); j++) bytes[random(i % 2 ? 700 : bytes.length)] = random(256);
      try {
        cleanJpeg(bytes);
      } catch (error) {
        assert.equal(error.constructor.name, "BadPhoto", error.stack);
        refused += 1;
      }
    }
    assert.ok(refused > 50, `${refused} refused`); // damage inside the picture data itself is allowed
  });

  test("strangers, forged forms and huge files get nowhere", async () => {
    const before = one("SELECT count(*) AS n FROM photos").n;
    assert.equal((await upload(site.browser(), PROJECT, { csrf: "x" })).to, "/admin/login");
    for (const extra of [{ headers: { origin: "https://evil.test" } }, { headers: { "sec-fetch-site": "cross-site" } }, { csrf: "wrong" }]) {
      assert.equal((await upload(admin, PROJECT, extra)).status, 403, JSON.stringify(extra));
    }
    const { status, text } = await upload(admin, PROJECT, { large: Buffer.concat([LARGE, Buffer.alloc(3 * 1024 * 1024)]) });
    assert.equal(status, 413);
    assert.match(JSON.parse(text).problem, /too large/);
    const csrf = await site.csrf(admin);
    assert.equal((await admin.send(`/admin/projects/${PROJECT}/photos`, { form: { csrf } })).status, 415);
    assert.equal(one("SELECT count(*) AS n FROM photos").n, before);
  });

  test("photos of a hidden project are not public, but the panel still shows them", async () => {
    const id = "fisheries-department-salalah";
    await upload(admin, id);
    const photo = newest(id);
    const address = `/photos/${photo.id}-large.jpg`;
    assert.equal((await raw(address)).status, 200);
    site.db.prepare("UPDATE projects SET published = 0 WHERE id = ?").run(id);
    assert.equal((await raw(address)).status, 404);
    assert.equal((await site.browser().send(`/admin/photos/${photo.id}`)).to, "/admin/login");
    assert.equal((await admin.send(`/admin/photos/${photo.id}`)).status, 200);
    site.db.prepare("UPDATE projects SET published = 1 WHERE id = ?").run(id);
    for (const path of ["/photos/", "/photos/x-large.jpg", `/photos/${photo.id}-data.jpg`, `/photos/${"0".repeat(24)}-large.jpg`, `/photos/${photo.id}-large.jpg/..`]) {
      assert.equal((await raw(path)).status, 404, path);
    }
  });

  test("the main photo can be changed; deleting it brings back another, then the illustration", async () => {
    const id = "western-roads-interlock";
    await upload(admin, id, { alt_en: "First photo" });
    const first = newest(id);
    await upload(admin, id, { alt_en: "Second photo" });
    const second = newest(id);
    const act = async (photo, what, project = id) => admin.send(`/admin/projects/${project}/photos/${photo}/${what}`, { form: { csrf: await site.csrf(admin) } });
    const main = () => one("SELECT id FROM photos WHERE project_id = ? AND cover = 1", id)?.id;
    assert.equal(main(), first.id);
    await act(second.id, "cover");
    assert.equal(main(), second.id);
    assert.equal((await act(second.id, "delete", PROJECT)).status, 404, "only through its own project");
    await act(second.id, "delete");
    assert.equal(main(), first.id);
    assert.equal((await raw(`/photos/${second.id}-large.jpg`)).status, 404);
    await act(first.id, "delete");
    assert.match((await site.browser().send(`/en/projects/${id}/`)).text, new RegExp(`illustrations/${id}-960\\.webp`));
  });

  test("a project keeps at most 40 photos, even when they arrive together", async () => {
    const id = "housing-units";
    const add = site.db.prepare("INSERT INTO photos (id, project_id, position, alt_ar, alt_en, width, height, small_width, large, small) VALUES (?, ?, ?, 'صورة', 'photo', 640, 480, 640, x'00', x'00')");
    for (let i = 0; i < 38; i++) add.run(i.toString(16).padStart(24, "a"), id, i);
    const csrf = await site.csrf(admin);
    const results = await Promise.all(Array.from({ length: 5 }, () => upload(admin, id, { csrf })));
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 201, 409, 409, 409]);
  });
});

describe("clients", () => {
  test("a new client can be used at once, and a private one is not counted as government", async () => {
    const own = await startSite();
    const boss = await own.signIn(own.addUser("admin"));
    const csrf = await own.csrf(boss);
    const count = async () => Number((await own.browser().send("/en/")).text.match(/<dt>government clients<\/dt><dd>(\d+)/)[1]);
    const government = await count();
    assert.equal((await boss.send("/admin/clients", { form: { csrf, name_ar: "شركة خاصة", name_en: "Private Company" } })).to, "/admin/clients");
    const project = { csrf, id: "private-job", title_ar: "مشروع خاص", title_en: "Private job", status: "completed", client: "private-company", service: "roads", published: "yes" };
    assert.equal((await boss.send("/admin/projects/new", { form: project })).to, "/admin/projects");
    assert.ok((await own.browser().send("/en/clients/")).text.includes("Private Company"));
    assert.ok((await own.browser().send("/ar/projects/private-job/")).text.includes("شركة خاصة"));
    assert.equal(await count(), government);
    assert.equal((await boss.send("/admin/clients/private-company", { form: { csrf, name_ar: "شركة خاصة", name_en: "Renamed Company" } })).to, "/admin/clients");
    assert.ok((await own.browser().send("/en/clients/")).text.includes("Renamed Company"));
    await own.stop();
  });

  test("double, empty and unknown clients are refused; the list survives a restart", async () => {
    const csrf = await site.csrf(editor);
    const send = (form, path = "") => editor.send(`/admin/clients${path}`, { form: { csrf, ...form } });
    assert.equal((await send({ name_ar: "وزارة الصحة", name_en: "Something Else" })).status, 409);
    assert.equal((await send({ name_ar: "اسم آخر", name_en: "ministry of health" })).status, 409);
    assert.equal((await send({ name_ar: "", name_en: "Only English" })).status, 400);
    assert.equal((await send({ name_ar: "لا أحد", name_en: "Nobody" }, "/nobody")).status, 404);
    assert.equal((await send({ name_ar: "جهة بلا اسم لاتيني", name_en: "؟؟؟؟" })).to, "/admin/clients");
    assert.ok(one("SELECT 1 FROM clients WHERE id = 'client'"));
    assert.equal(one("SELECT count(DISTINCT client) AS n FROM projects WHERE client NOT IN (SELECT id FROM clients)").n, 0);
  });
});

// ---------------------------------------------------------------- email

const openssl = ["openssl", "C:/Program Files/Git/usr/bin/openssl.exe"].find((program) => {
  try {
    execFileSync(program, ["version"], { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
});

/** A small mail server that writes down what it was told. `tricks` make it misbehave. */
async function mailServer(cert, tricks = {}) {
  const heard = [];
  const talk = (socket, encrypted) => {
    let inMessage = false;
    let text = "";
    const say = (line) => socket.write(`${line}\r\n`);
    socket.on("error", () => {});
    const read = (data) => {
      text += data;
      for (let end = text.indexOf("\r\n"); end >= 0; end = text.indexOf("\r\n")) {
        const line = text.slice(0, end);
        text = text.slice(end + 2);
        heard.push({ line, encrypted });
        if (inMessage) {
          if (line === ".") { inMessage = false; say("250 ok"); }
        } else if (line.startsWith("EHLO")) say(encrypted || tricks.noStartTls ? "250-hello\r\n250 AUTH PLAIN" : "250-hello\r\n250-STARTTLS\r\n250 AUTH PLAIN");
        else if (line === "STARTTLS") {
          say(tricks.inject ? "220 go\r\n250 injected" : "220 go");
          socket.removeListener("data", read);
          const secured = new tls.TLSSocket(socket, { isServer: true, ...cert });
          talk(secured, true);
          return;
        } else if (line.startsWith("AUTH")) say(tricks.badPassword ? "535 no" : "235 welcome");
        else if (line === "DATA") { inMessage = true; say("354 go on"); }
        else if (line !== "QUIT") say("250 ok");
      }
    };
    socket.on("data", read);
    if (!encrypted) say("220-hello\r\n220 ready");
  };
  const server = net.createServer((socket) => talk(socket, false));
  await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
  return { heard, port: server.address().port, close: () => server.close() };
}

describe("email alerts", { skip: openssl ? false : "openssl is needed to make a test certificate" }, () => {
  let work;
  let cert;
  let settings;
  before(() => {
    work = tempDir();
    const [key, crt] = ["key.pem", "crt.pem"].map((f) => join(work.dir, f));
    execFileSync(openssl, ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-keyout", key, "-out", crt, "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost"], { stdio: "ignore" });
    cert = { key: readFileSync(key), cert: readFileSync(crt) };
    settings = { host: "localhost", user: "site@site.test", password: "mail-password", from: "site@site.test", to: ["boss@site.test", "office@site.test"], ca: cert.cert };
  });
  after(() => work.remove());
  const mail = { subject: "رسالة جديدة", text: "مرحباً\n.\nنهاية" };

  test("is sent encrypted, with Arabic intact, to everyone in the list", async () => {
    const server = await mailServer(cert);
    await sendMail({ ...settings, port: server.port }, mail);
    server.close();
    const secret = server.heard.find((h) => h.line.startsWith("AUTH"));
    assert.equal(secret.encrypted, true);
    assert.equal(Buffer.from(secret.line.split(" ")[2], "base64").toString(), "\0site@site.test\0mail-password");
    const lines = server.heard.map((h) => h.line);
    for (const to of settings.to) assert.ok(lines.includes(`RCPT TO:<${to}>`));
    const subject = lines.find((l) => l.startsWith("Subject:")).match(/\?B\?(.+)\?=/)[1];
    assert.equal(Buffer.from(subject, "base64").toString(), mail.subject);
    assert.equal(Buffer.from(lines.slice(lines.indexOf("", lines.indexOf("DATA")) + 1, lines.lastIndexOf(".")).join(""), "base64").toString(), mail.text);
  });

  test("the password is never sent without encryption or to the wrong server", async () => {
    for (const [tricks, change, message] of [
      [{ noStartTls: true }, {}, /no encryption/],
      [{ inject: true }, {}, /handshake/],
      [{}, { ca: undefined }, /self-signed/],
      [{}, { host: "127.0.0.1" }, /altnames|IP/i],
    ]) {
      const server = await mailServer(cert, tricks);
      await assert.rejects(sendMail({ ...settings, port: server.port, ...change }, mail), message);
      server.close();
      assert.ok(!server.heard.some((h) => h.line.startsWith("AUTH")), String(message));
    }
  });

  test("half a set-up is an error, not silence; addresses cannot carry extra commands", () => {
    const env = { SMTP_HOST: "mail.site.test", SMTP_USER: "a@site.test", SMTP_PASSWORD: "p", NOTIFY_EMAIL: "b@site.test, c@site.test" };
    assert.equal(mailSettings({}), null);
    assert.deepEqual(mailSettings(env).to, ["b@site.test", "c@site.test"]);
    for (const key of Object.keys(env)) assert.throws(() => mailSettings({ ...env, [key]: "" }), /need all/, key);
    assert.throws(() => mailSettings({ ...env, NOTIFY_EMAIL: "b@site.test>\r\nDATA" }), /Not an email/);
  });
});

describe("background jobs", () => {
  const person = { name: "Private Person", text: "a very private request", phone: "+968 91111111" };

  test("one alert for all new messages, with nothing personal in it, and no alert twice", async () => {
    const sent = [];
    const own = await startSite({ jobs: (o) => createJobs({ ...o, origin: "https://site.test", mail: {}, send: async (_, mail) => sent.push(mail) }) });
    const jobs = own.app.jobs;
    await own.browser().send("/api/inquiries", { form: own.inquiry(person) });
    await jobs.tick();
    for (let i = 0; i < 10; i++) await own.browser().send("/api/inquiries", { form: own.inquiry(person) });
    await jobs.tick();
    assert.equal(sent.length, 1, "ten more messages wait for the next email");
    own.clock.ahead += 6 * 60_000;
    await jobs.tick();
    await jobs.tick();
    assert.equal(sent.length, 2);
    assert.match(sent[1].subject, /10/);
    for (const { subject, text } of sent) {
      assert.ok(text.includes("https://site.test/admin/messages"));
      for (const secret of Object.values(person)) assert.ok(!`${subject}${text}`.includes(secret));
    }
    await own.stop();
  });

  test("a broken mail server loses no message, does not disturb visitors, and shows in the panel", async () => {
    let broken = true;
    const sent = [];
    const own = await startSite({ jobs: (o) => createJobs({ ...o, origin: "https://site.test", mail: {}, send: async (_, mail) => { if (broken) throw new Error("no route"); sent.push(mail); } }) });
    assert.equal((await own.browser().send("/api/inquiries", { form: own.inquiry() })).status, 201);
    await own.app.jobs.tick();
    const boss = await own.signIn(own.addUser("admin"));
    assert.match((await boss.send("/admin")).text, /Email alerts<\/dt><dd>Failed/);
    assert.match(own.errors[0], /\[mail\] no route/);
    broken = false;
    await own.app.jobs.tick();
    assert.equal(sent.length, 0, "waits a little before trying again");
    own.clock.ahead += 6 * 60_000;
    await own.app.jobs.tick();
    assert.equal(sent.length, 1);
    assert.match((await boss.send("/admin")).text, /Email alerts<\/dt><dd>Last sent/);
    await own.stop();
  });

  test("a backup is made once a day, can really be restored, and only our old copies are removed", async () => {
    const { dir, remove } = tempDir();
    const backup = { dir: join(dir, "copies"), password: "a long backup password" };
    const own = await startSite({ jobs: (o) => createJobs({ ...o, origin: "https://site.test", backup }) });
    const boss = await own.signIn(own.addUser("admin"));
    await upload(boss, PROJECT, {}, own);
    mkdirSync(backup.dir);
    for (let i = 10; i < 26; i++) writeFileSync(join(backup.dir, `talluq-2020-01-${i}T00-00-00.bin`), "old");
    writeFileSync(join(backup.dir, "family photos.bin"), "not ours");
    writeFileSync(join(own.dir, "erased.txt"), "some-id\n");
    await own.app.jobs.tick();
    assert.deepEqual(own.errors, []);
    const files = readdirSync(backup.dir);
    assert.equal(files.filter((f) => f.startsWith("talluq-")).length, 14);
    assert.ok(files.includes("family photos.bin") && files.includes("erased.txt"));
    const newestCopy = files.filter((f) => f.startsWith("talluq-")).sort().at(-1);
    await own.app.jobs.tick();
    assert.equal(readdirSync(backup.dir).length, files.length, "not again on the same day");
    restoreBackup(join(backup.dir, newestCopy), join(dir, "restored"), backup.password);
    const copy = new DatabaseSync(join(dir, "restored", "site.db"));
    assert.deepEqual(Buffer.from(copy.prepare("SELECT large FROM photos").get().large), Buffer.from(newest(PROJECT, own).large));
    copy.close();
    assert.match((await boss.send("/admin")).text, /Automatic backup<\/dt><dd>Last good copy/);
    await own.stop();
    remove();
  });

  test("a failed backup leaves no half file, keeps the old copies, and shows in the panel", async () => {
    const { dir, remove } = tempDir();
    const own = await startSite({ jobs: (o) => createJobs({ ...o, dataDir: join(dir, "missing"), origin: "https://site.test", backup: { dir, password: "a long backup password" } }) });
    writeFileSync(join(dir, "talluq-2020-01-01T00-00-00.bin"), "old");
    await own.app.jobs.tick();
    assert.match(own.errors[0], /\[backup\] The backup failed/);
    assert.ok(!own.errors[0].includes("a long backup password"));
    assert.deepEqual(readdirSync(dir).filter((f) => f.endsWith(".bin")), ["talluq-2020-01-01T00-00-00.bin"]);
    const boss = await own.signIn(own.addUser("admin"));
    assert.match((await boss.send("/admin")).text, /class="attention"><dt>Automatic backup<\/dt><dd>Failed/);
    assert.ok(!existsSync(join(dir, "missing", "site.db")));
    await own.stop();
    remove();
  });

  test("the panel says so when alerts and backups are off", async () => {
    const { text } = await admin.send("/admin");
    assert.match(text, /Nothing is being backed up/);
    assert.match(text, /New messages appear only in this panel/);
  });
});
