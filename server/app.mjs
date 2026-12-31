// The web server: the public site, the contact form and the admin panel. No packages needed.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { appendFileSync, createReadStream, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import http from "node:http";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "../build.mjs";
import { services } from "../content/company.mjs";
import { clients as contentClients, projects as contentProjects, regions } from "../content/projects.mjs";
import { allow, audit, clientNames, projectPhotos, publishedProjects, seedClients, transaction } from "./db.mjs";
import { BadPhoto, cleanJpeg } from "./photos.mjs";
import { formResult, VIEWS } from "./views.mjs";
import {
  checkPassword,
  csvCell,
  DUMMY_HASH,
  hashPassword,
  hashToken,
  matchTotp,
  MIN_PASSWORD,
  newToken,
  newTotpSecret,
  sameText,
  seal,
  unseal,
  visitorKey,
} from "./security.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const MINUTE = 60_000;
const SESSION_MS = 8 * 60 * MINUTE;
const MAX_BODY = 32 * 1024;
const MAX_UPLOAD = 3 * 1024 * 1024;
const MAX_PHOTOS = 40;
const COOKIE = "__Host-session";
const LANGUAGE = "__Host-lang";
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
};

const CSP =
  "default-src 'none'; img-src 'self' data:; style-src 'self'; script-src 'self'; font-src 'self'; " +
  "connect-src 'self'; form-action 'self' https://wa.me; base-uri 'none'; frame-ancestors 'none'";

/** An answer that stops normal handling: wrong input, no permission, not found. */
class Stop extends Error {
  constructor(status, message, headers = {}) {
    super(message);
    this.status = status;
    this.headers = headers;
  }
}

const go = (location) => new Stop(303, "", { location });

const extras = Object.fromEntries(
  contentProjects.map((p) => {
    const { cover, homePhoto, steps, sign, lead, stage, facts, diaryNote } = p;
    return [p.id, { cover, homePhoto, steps, sign, lead, stage, facts, diaryNote }];
  }),
);

/**
 * @param options.db          open database (see db.mjs)
 * @param options.dataDir     folder for the built pages and the erasure list
 * @param options.secretKey   32 bytes that encrypt the 2FA secrets
 * @param options.origin      public address, e.g. https://example.com
 * @param options.proxyHeader header with the visitor's address, set by a trusted proxy (optional)
 * @param options.jobs        email alerts and backups, see jobs.mjs (optional)
 */
export function createApp({ db, dataDir, secretKey, origin, proxyHeader = null, jobs = null, now = Date.now, log = console.error }) {
  const q = (sql) => db.prepare(sql);
  seedClients(db, contentClients);
  const sites = join(dataDir, "site");
  const erasedFile = join(dataDir, "erased.txt");
  let siteDir = null;

  // -------------------------------------------------------------- publishing

  /** Builds into a new folder and switches to it only when everything worked. */
  function publish(buildSite = build) {
    const next = join(sites, `${now()}-${randomBytes(3).toString("hex")}`);
    mkdirSync(next, { recursive: true });
    try {
      buildSite({
        out: next,
        projects: publishedProjects(db, extras),
        clients: clientNames(db),
        privateClients: q("SELECT id FROM clients WHERE government = 0").all().map((c) => c.id),
        enquiries: "server",
        copyAssets: false,
      });
    } catch (error) {
      rmSync(next, { recursive: true, force: true });
      throw error;
    }
    const previous = siteDir;
    siteDir = next;
    for (const name of readdirSync(sites)) {
      const dir = join(sites, name);
      if (dir !== siteDir && dir !== previous) rmSync(dir, { recursive: true, force: true });
    }
  }

  // -------------------------------------------------------------- requests

  const visitor = (req) =>
    visitorKey(proxyHeader ? req.headers[proxyHeader] : req.socket.remoteAddress);

  /** Browsers always say where a form was sent from. Anything else is another site or a script. */
  function requireSameOrigin(req) {
    const site = req.headers["sec-fetch-site"];
    if ((site && site !== "same-origin") || req.headers.origin !== origin) {
      throw new Stop(403, "This form was sent from another website.");
    }
  }

  const cleanText = (value) => value.replaceAll("\0", "").replaceAll("\r\n", "\n").trim();
  /** Fields that were not sent read as "". */
  const formOf = (fields) => new Proxy(fields, { get: (target, key) => (Object.hasOwn(target, key) ? target[key] : "") });

  async function readBody(req, limit, tooLarge) {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > limit) throw new Stop(413, tooLarge, { connection: "close" });
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }

  async function readForm(req) {
    if (!/^application\/x-www-form-urlencoded\b/i.test(req.headers["content-type"] ?? "")) {
      throw new Stop(415, "Unsupported form type.");
    }
    const body = await readBody(req, MAX_BODY, "The form is too large.");
    const form = {};
    for (const [key, value] of new URLSearchParams(body.toString("utf8"))) form[key] = cleanText(value);
    return formOf(form);
  }

  /** A form with files. Files become Buffers. Only called for signed-in users. */
  async function readUpload(req) {
    const type = req.headers["content-type"] ?? "";
    if (!/^multipart\/form-data;/i.test(type)) throw new Stop(415, "Unsupported form type.");
    const body = await readBody(req, MAX_UPLOAD, "The photo is too large.");
    let data;
    try {
      data = await new Response(body, { headers: { "content-type": type } }).formData();
    } catch {
      throw new Stop(400, "This is not a photo the website can use.");
    }
    const form = {};
    for (const [key, value] of data) form[key] = typeof value === "string" ? cleanText(value) : Buffer.from(await value.arrayBuffer());
    return formOf(form);
  }

  // -------------------------------------------------------------- sessions

  const cookies = (req) =>
    Object.fromEntries(
      (req.headers.cookie ?? "").split(";").map((part) => {
        const at = part.indexOf("=");
        return [part.slice(0, at).trim(), part.slice(at + 1).trim()];
      }),
    );

  /** The panel speaks Arabic unless this browser chose English. */
  const viewsFor = (req) => VIEWS[cookies(req)[LANGUAGE] === "en" ? "en" : "ar"];

  function startSession(userId, stage) {
    const token = newToken();
    q("DELETE FROM sessions WHERE expires_at <= ?").run(now());
    q("INSERT INTO sessions (token_hash, user_id, stage, csrf, expires_at) VALUES (?, ?, ?, ?, ?)").run(
      hashToken(token),
      userId,
      stage,
      newToken(),
      now() + (stage === "full" ? SESSION_MS : 10 * MINUTE),
    );
    return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Strict`;
  }

  function currentSession(req) {
    const token = cookies(req)[COOKIE];
    if (!token) return null;
    return (
      q(
        `SELECT s.*, u.email, u.name, u.role, u.must_change, u.totp_secret, u.totp_last_step
         FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1`,
      ).get(hashToken(token), now()) ?? null
    );
  }

  /** What is still missing before the panel opens. The order matters: prove 2FA before anything. */
  function nextStage(user, passedCode) {
    if (user.totp_secret && !passedCode) return "totp";
    if (user.must_change) return "password";
    return user.totp_secret ? "full" : "enrol";
  }

  const STAGE_PAGE = { totp: "/admin/code", password: "/admin/password", enrol: "/admin/enrol", full: "/admin" };

  /** A new token at every step, so a token seen earlier is useless later. */
  function advance(session, passedCode) {
    const user = q("SELECT * FROM users WHERE id = ?").get(session.user_id);
    const stage = nextStage(user, passedCode);
    q("DELETE FROM sessions WHERE token_hash = ?").run(session.token_hash);
    if (stage === "full") audit(db, user.id, "signed in", null, now());
    return new Stop(303, "", { location: STAGE_PAGE[stage], "set-cookie": startSession(user.id, stage) });
  }

  function requireStage(req, stage) {
    const session = currentSession(req);
    if (!session) throw go("/admin/login");
    if (session.stage !== stage) throw go(STAGE_PAGE[session.stage]);
    return session;
  }

  function requireRole(session, role) {
    if (role === "admin" && session.role !== "admin") {
      throw new Stop(403, "Only an administrator can do this.");
    }
  }

  function requireToken(session, form) {
    if (!sameText(form.csrf, session.csrf)) throw new Stop(403, "The form expired. Go back and try again.");
  }

  // -------------------------------------------------------------- public form

  function receiveInquiry(form, req) {
    const lang = form.lang === "en" ? 1 : 0;
    const digits = (text) => text.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, (d) => d.charCodeAt(0) & 15);
    const phone = digits(form.phone);
    const problems = [];
    if (form.name.length < 2 || form.name.length > 120) problems.push(["اكتب اسمك.", "Write your name."]);
    if (form.text.length < 10 || form.text.length > 4000) problems.push(["اكتب تفاصيل الطلب (10 أحرف على الأقل).", "Describe your request (at least 10 characters)."]);
    if (!phone && !form.email) problems.push(["اكتب رقم هاتف أو بريداً إلكترونياً لنرد عليك.", "Add a phone number or an email so we can reply."]);
    if (phone && !/^\+?[\d\s()-]{7,40}$/.test(phone)) problems.push(["رقم الهاتف غير صحيح.", "The phone number is not valid."]);
    if (form.email && !/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/.test(form.email)) problems.push(["البريد الإلكتروني غير صحيح.", "The email address is not valid."]);
    if (form.company.length > 160 || form.service.length > 160) problems.push(["أحد الحقول طويل جداً.", "One of the fields is too long."]);
    if (form.consent !== "yes") problems.push(["نحتاج موافقتك على حفظ بياناتك للرد عليك.", "We need your agreement to store your details."]);
    if (problems.length) return { status: 400, body: formResult(lang, problems) };

    if (!allow(db, `inquiry:${visitor(req)}`, 5, 15 * MINUTE, now())) {
      throw new Stop(429, "Too many messages. Please try again in 15 minutes.", { "retry-after": "900" });
    }
    q(
      `INSERT INTO inquiries (id, created_at, lang, name, company, phone, email, service, message, consent_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(randomUUID(), now(), ["ar", "en"][lang], form.name, form.company || null, phone || null, form.email || null, form.service || null, form.text, now());
    jobs?.tick(); // the visitor does not wait for the email
    return { status: 201, body: formResult(lang, []) };
  }

  // -------------------------------------------------------------- signing in

  async function login(form, req) {
    const who = visitor(req);
    if (!allow(db, `login:${who}`, 10, 15 * MINUTE, now())) {
      throw new Stop(429, "Too many attempts. Try again in 15 minutes.", { "retry-after": "900" });
    }
    const user = q("SELECT * FROM users WHERE email = ? AND active = 1").get(form.email);
    const correct = await checkPassword(form.password.slice(0, 200), user?.password ?? DUMMY_HASH);
    // Also count per account, for guesses spread over many addresses. The limit is generous so a
    // stranger cannot easily lock the owner out; the 2FA code is what really protects the account.
    const calm = !user || allow(db, `account:${user.id}`, 50, 15 * MINUTE, now());
    if (!user || !correct || !calm) {
      if (user) audit(db, user.id, "wrong password", null, now());
      return { status: 401, body: viewsFor(req).login(true) };
    }
    const stage = nextStage(user, false);
    if (stage === "full") throw new Error("unreachable: 2FA is always required");
    throw new Stop(303, "", { location: STAGE_PAGE[stage], "set-cookie": startSession(user.id, stage) });
  }

  function checkCode(session, secret, code) {
    if (!allow(db, `code:${session.user_id}`, 5, 15 * MINUTE, now())) {
      q("DELETE FROM sessions WHERE token_hash = ?").run(session.token_hash);
      throw new Stop(429, "Too many wrong codes. Try again in 15 minutes.", { "retry-after": "900" });
    }
    const step = matchTotp(secret, code.replace(/\s/g, ""), session.totp_last_step, now());
    if (step === null) return false;
    q("DELETE FROM limits WHERE key = ?").run(`code:${session.user_id}`);
    q("UPDATE users SET totp_last_step = ? WHERE id = ?").run(step, session.user_id);
    return true;
  }

  // -------------------------------------------------------------- projects

  function readProject(form) {
    const p = {
      status: form.status,
      client: form.client,
      service: form.service,
      region: form.region || null,
      year: form.year ? Number(form.year) : null,
      title_ar: form.title_ar,
      title_en: form.title_en,
      place_ar: form.place_ar || null,
      place_en: form.place_en || null,
      scope_ar: form.scope_ar || null,
      scope_en: form.scope_en || null,
      published: form.published === "yes" ? 1 : 0,
    };
    const problems = [];
    if (!["ongoing", "completed"].includes(p.status)) problems.push("Status is missing.");
    if (!Object.hasOwn(clientNames(db), p.client)) problems.push("Choose a client from the list.");
    if (!services.some((s) => s.id === p.service)) problems.push("Choose a field from the list.");
    if (p.region !== null && !Object.hasOwn(regions, p.region)) problems.push("Choose a governorate from the list.");
    if (p.year !== null && !(Number.isInteger(p.year) && p.year >= 1990 && p.year <= 2100)) problems.push("The year must be between 1990 and 2100.");
    for (const key of ["title_ar", "title_en"]) if (p[key].length < 3 || p[key].length > 300) problems.push("Write the title in Arabic and in English.");
    if (!p.place_ar !== !p.place_en) problems.push("Write the place in both languages, or in neither.");
    if (!p.scope_ar !== !p.scope_en) problems.push("Write the scope in both languages, or in neither.");
    for (const key of ["place_ar", "place_en", "scope_ar", "scope_en"]) if ((p[key]?.length ?? 0) > 500) problems.push("One of the texts is too long.");
    return { p, problems: [...new Set(problems)] };
  }

  /** Saves, then rebuilds the public pages. If the build fails, the change is undone as well. */
  function saveProject(v, session, id, form) {
    const { p, problems } = readProject(form);
    const isNew = id === null;
    const newId = isNew ? form.id : id;
    if (isNew && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(newId)) problems.push("The web address may only have small letters, digits and dashes.");
    if (isNew && q("SELECT 1 FROM projects WHERE id = ?").get(newId)) problems.push("This web address is already used by another project.");
    if (problems.length) return { status: 400, body: v.projectForm(session, { ...p, id: newId, version: form.version }, isNew, problems, clientNames(db), projectPhotos(db, newId)) };

    transaction(db, () => {
      if (isNew) {
        const { next } = q("SELECT coalesce(max(position), 0) + 1 AS next FROM projects").get();
        q(
          `INSERT INTO projects (id, position, ${Object.keys(p).join(", ")}) VALUES (:id, :position, ${Object.keys(p).map((k) => `:${k}`).join(", ")})`,
        ).run({ ...p, id: newId, position: next });
      } else {
        const result = q(
          `UPDATE projects SET ${Object.keys(p).map((k) => `${k} = :${k}`).join(", ")}, version = version + 1 WHERE id = :id AND version = :version`,
        ).run({ ...p, id: newId, version: Number(form.version) || 0 });
        if (result.changes === 0) {
          throw new Stop(q("SELECT 1 FROM projects WHERE id = ?").get(newId) ? 409 : 404, "Someone else changed this project. Open it again to see the new version.");
        }
      }
      audit(db, session.user_id, isNew ? "added project" : "changed project", newId, now());
      publish();
    });
    throw go("/admin/projects");
  }

  // -------------------------------------------------------------- photos

  const requireProject = (id) => {
    if (!q("SELECT 1 FROM projects WHERE id = ?").get(id)) throw new Stop(404, "This project does not exist.");
  };
  /** A project whose real cover photo comes with the program does not need another one. */
  const hasOwnCover = (id) => Boolean(extras[id]?.cover);

  function addPhoto(session, projectId, form) {
    requireProject(projectId);
    for (const key of ["alt_ar", "alt_en"]) {
      if (typeof form[key] !== "string" || form[key].length < 3 || form[key].length > 200) throw new Stop(400, "Describe the photo in Arabic and in English.");
    }
    if (form.real !== "yes") throw new Stop(400, "Confirm that these are real photos of this project.");
    let large;
    let small;
    try {
      [large, small] = [form.large, form.small].map((file) => cleanJpeg(Buffer.isBuffer(file) ? file : Buffer.alloc(0)));
      const shape = (picture) => picture.width / picture.height;
      if (small.width > 640 || small.width > large.width || Math.abs(shape(small) / shape(large) - 1) > 0.02) throw new BadPhoto("sizes do not match");
    } catch (error) {
      if (error instanceof BadPhoto) throw new Stop(400, "This is not a photo the website can use.");
      throw error;
    }
    transaction(db, () => {
      const { n, covers, next } = q("SELECT count(*) AS n, coalesce(sum(cover), 0) AS covers, coalesce(max(position), 0) + 1 AS next FROM photos WHERE project_id = ?").get(projectId);
      if (n >= MAX_PHOTOS) throw new Stop(409, "This project already has 40 photos. Delete one first.");
      const cover = covers === 0 && !hasOwnCover(projectId) ? 1 : 0;
      q(
        `INSERT INTO photos (id, project_id, position, cover, alt_ar, alt_en, width, height, small_width, large, small)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(randomBytes(12).toString("hex"), projectId, next, cover, form.alt_ar, form.alt_en, large.width, large.height, small.width, large.data, small.data);
      audit(db, session.user_id, "added photo", projectId, now());
      publish();
    });
  }

  function changePhoto(session, projectId, photoId, action) {
    if (!["cover", "delete"].includes(action)) throw new Stop(404, "Unknown action.");
    transaction(db, () => {
      if (!q("SELECT 1 FROM photos WHERE id = ? AND project_id = ?").get(photoId, projectId)) throw new Stop(404, "This photo does not exist.");
      if (action === "cover") {
        q("UPDATE photos SET cover = 0 WHERE project_id = ?").run(projectId);
        q("UPDATE photos SET cover = 1 WHERE id = ?").run(photoId);
      } else {
        q("DELETE FROM photos WHERE id = ?").run(photoId);
        const rest = projectPhotos(db, projectId);
        if (rest.length && !rest[0].cover && !hasOwnCover(projectId)) q("UPDATE photos SET cover = 1 WHERE id = ?").run(rest[0].id);
      }
      audit(db, session.user_id, action === "cover" ? "changed main photo" : "deleted photo", projectId, now());
      publish();
    });
  }

  /** The website's own address for a photo. Photos of hidden projects do not exist for visitors. */
  function sendPhoto(req, res, id, size) {
    const row = q(`SELECT f.${size} AS data FROM photos f JOIN projects p ON p.id = f.project_id WHERE f.id = ? AND p.published = 1`).get(id);
    if (!row) throw new Stop(404, "This photo does not exist.");
    send(res, 200, Buffer.from(row.data), "image/jpeg", { "cache-control": "public, max-age=86400" });
  }

  // -------------------------------------------------------------- clients

  function saveClient(session, id, form) {
    if (id !== null && !q("SELECT 1 FROM clients WHERE id = ?").get(id)) throw new Stop(404, "This client does not exist.");
    const c = { name_ar: form.name_ar, name_en: form.name_en, government: form.government === "yes" ? 1 : 0 };
    if ([c.name_ar, c.name_en].some((name) => name.length < 2 || name.length > 200)) return { status: 400, problem: "Write the name in Arabic and in English.", typed: c };
    if (q("SELECT 1 FROM clients WHERE (name_ar = :name_ar OR name_en = :name_en) AND id IS NOT :id").get({ name_ar: c.name_ar, name_en: c.name_en, id })) {
      return { status: 409, problem: "This client is already in the list.", typed: c };
    }
    transaction(db, () => {
      if (id === null) {
        const base = c.name_en.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "client";
        const taken = (name) => q("SELECT 1 FROM clients WHERE id = ?").get(name);
        id = base;
        for (let n = 2; taken(id); n += 1) id = `${base}-${n}`;
        const { next } = q("SELECT coalesce(max(position), 0) + 1 AS next FROM clients").get();
        q("INSERT INTO clients (id, position, name_ar, name_en, government) VALUES (:id, :next, :name_ar, :name_en, :government)").run({ ...c, id, next });
        audit(db, session.user_id, "added client", id, now());
      } else {
        q("UPDATE clients SET name_ar = :name_ar, name_en = :name_en, government = :government WHERE id = :id").run({ ...c, id });
        audit(db, session.user_id, "changed client", id, now());
      }
      publish();
    });
    throw go("/admin/clients");
  }

  // -------------------------------------------------------------- inquiries

  const inquiry = (id) => {
    const row = q("SELECT * FROM inquiries WHERE id = ?").get(id);
    if (!row) throw new Stop(404, "This message does not exist.");
    return row;
  };

  /**
   * Permanent deletion. The id (no personal data) is kept in a file next to the database, so that
   * restoring an older backup deletes the message again. See backup.mjs.
   */
  function eraseInquiry(session, id) {
    inquiry(id);
    appendFileSync(erasedFile, `${id}\n`);
    transaction(db, () => {
      q("DELETE FROM inquiries WHERE id = ?").run(id);
      audit(db, session.user_id, "erased message", id, now());
    });
    db.exec("PRAGMA wal_checkpoint(TRUNCATE)");
  }

  function exportCsv(session) {
    const columns = ["created_at", "status", "name", "company", "phone", "email", "service", "message", "note"];
    const rows = q("SELECT * FROM inquiries ORDER BY created_at DESC").all();
    audit(db, session.user_id, "exported messages", rows.length, now());
    const lines = rows.map((row) =>
      columns.map((c) => csvCell(c === "created_at" ? new Date(row[c]).toISOString() : row[c])).join(","),
    );
    return `\uFEFF${[columns.join(","), ...lines].join("\r\n")}\r\n`; // the mark makes Excel read Arabic
  }

  // -------------------------------------------------------------- users

  const lastAdmin = (id) =>
    q("SELECT count(*) AS n FROM users WHERE role = 'admin' AND active = 1 AND id <> ?").get(id).n === 0;

  async function changeUser(session, id, action) {
    const temporary = action === "password" ? randomBytes(12).toString("base64url") : null;
    const hash = temporary ? await hashPassword(temporary) : null;
    transaction(db, () => {
      const user = q("SELECT * FROM users WHERE id = ?").get(id);
      if (!user) throw new Stop(404, "This user does not exist.");
      if (action === "off") {
        if (user.role === "admin" && lastAdmin(user.id)) throw new Stop(409, "This is the last administrator.");
        q("UPDATE users SET active = 0 WHERE id = ?").run(id);
      } else if (action === "on") q("UPDATE users SET active = 1 WHERE id = ?").run(id);
      else if (action === "2fa") q("UPDATE users SET totp_secret = NULL, totp_last_step = 0 WHERE id = ?").run(id);
      else if (action === "password") q("UPDATE users SET password = ?, must_change = 1 WHERE id = ?").run(hash, id);
      else throw new Stop(404, "Unknown action.");
      q("DELETE FROM sessions WHERE user_id = ?").run(id);
      audit(db, session.user_id, { off: "blocked user", on: "unblocked user", "2fa": "reset 2FA", password: "reset password" }[action], id, now());
    });
    return temporary;
  }

  // -------------------------------------------------------------- admin routes

  async function admin(req, url) {
    const path = url.pathname;
    const post = req.method === "POST";
    const views = viewsFor(req);
    if (post) requireSameOrigin(req);

    const language = path.match(/^\/admin\/language\/(ar|en)$/)?.[1];
    if (language && !post) {
      throw new Stop(303, "", { location: "/admin", "set-cookie": `${LANGUAGE}=${language}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Strict` });
    }

    if (path === "/admin/login") {
      return post ? login(await readForm(req), req) : { status: 200, body: views.login(false) };
    }
    if (path === "/admin/logout" && post) {
      const session = currentSession(req);
      if (session) q("DELETE FROM sessions WHERE token_hash = ?").run(session.token_hash);
      throw new Stop(303, "", { location: "/admin/login", "set-cookie": `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict` });
    }

    // The three steps between the password and the panel
    if (path === "/admin/code") {
      const session = requireStage(req, "totp");
      if (!post) return { status: 200, body: views.code(session, false) };
      const form = await readForm(req);
      requireToken(session, form);
      const secret = unseal(secretKey, session.totp_secret).toString();
      if (checkCode(session, secret, form.code)) throw advance(session, true);
      return { status: 401, body: views.code(session, true) };
    }
    if (path === "/admin/enrol") {
      const session = requireStage(req, "enrol");
      const form = post ? await readForm(req) : null;
      if (post) requireToken(session, form);
      // The secret travels in the page, sealed, and is saved only once a code proves it works
      let secret = `${session.user_id}:${newTotpSecret()}`;
      if (post) {
        try {
          secret = unseal(secretKey, form.sealed).toString();
        } catch {
          secret = ""; // changed on the way: refused below
        }
      }
      const [owner, key] = secret.split(":");
      if (Number(owner) !== session.user_id) throw new Stop(403, "The form expired. Go back and try again.");
      if (post && checkCode(session, key, form.code)) {
        q("UPDATE users SET totp_secret = ? WHERE id = ?").run(seal(secretKey, key), session.user_id);
        audit(db, session.user_id, "turned on 2FA", null, now());
        throw advance(session, true);
      }
      return { status: post ? 401 : 200, body: views.enrol(session, key, seal(secretKey, secret), post) };
    }
    if (path === "/admin/password") {
      const session = currentSession(req);
      if (!session) throw go("/admin/login");
      if (!["password", "full"].includes(session.stage)) throw go(STAGE_PAGE[session.stage]);
      if (!post) return { status: 200, body: views.password(session, null) };
      const form = await readForm(req);
      requireToken(session, form);
      if (!allow(db, `password:${session.user_id}`, 10, 15 * MINUTE, now())) throw new Stop(429, "Too many attempts. Try again in 15 minutes.");
      const user = q("SELECT password FROM users WHERE id = ?").get(session.user_id);
      let problem = null;
      if (form.next.length < MIN_PASSWORD || form.next.length > 200) problem = `Use at least ${MIN_PASSWORD} characters.`;
      else if (form.next !== form.again) problem = "The two new passwords are different.";
      else if (form.next === form.current) problem = "Choose a password you have not used here.";
      else if (!(await checkPassword(form.current.slice(0, 200), user.password))) problem = "The current password is wrong.";
      if (problem) return { status: 400, body: views.password(session, problem) };
      const hash = await hashPassword(form.next);
      transaction(db, () => {
        q("UPDATE users SET password = ?, must_change = 0 WHERE id = ?").run(hash, session.user_id);
        q("DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?").run(session.user_id, session.token_hash);
        audit(db, session.user_id, "changed own password", null, now());
      });
      throw advance(session, true);
    }

    // Everything below needs a finished sign-in
    const session = requireStage(req, "full");
    const parts = path.split("/").slice(2);
    const uploading = parts[0] === "projects" && parts[2] === "photos" && parts.length === 3;
    const form = post ? await (uploading ? readUpload(req) : readForm(req)) : null;
    if (post) requireToken(session, form);

    if (path === "/admin" && !post) {
      const count = (sql) => q(sql).get().n;
      return {
        status: 200,
        body: views.dashboard(session, {
          fresh: count("SELECT count(*) AS n FROM inquiries WHERE status = 'new'"),
          open: count("SELECT count(*) AS n FROM inquiries WHERE status = 'open'"),
          shown: count("SELECT count(*) AS n FROM projects WHERE published = 1"),
          hidden: count("SELECT count(*) AS n FROM projects WHERE published = 0"),
        }, jobs?.state() ?? { mail: { on: false }, backup: { on: false } }),
      };
    }

    if (parts[0] === "projects") {
      if (parts.length === 1 && !post) return { status: 200, body: views.projectList(session, q("SELECT * FROM projects ORDER BY position, id").all(), clientNames(db)) };
      if (parts[1] === "new" && parts.length === 2) {
        if (post) return saveProject(views, session, null, form);
        return { status: 200, body: views.projectForm(session, { status: "completed", id: "" }, true, [], clientNames(db)) };
      }
      if (parts.length === 2) {
        const row = q("SELECT * FROM projects WHERE id = ?").get(parts[1]);
        if (!row) throw new Stop(404, "This project does not exist.");
        return post ? saveProject(views, session, row.id, form) : { status: 200, body: views.projectForm(session, row, false, [], clientNames(db), projectPhotos(db, row.id)) };
      }
      if (uploading && post) {
        addPhoto(session, parts[1], form);
        return { status: 201, body: "{}", type: "application/json" };
      }
      if (parts[2] === "photos" && parts.length === 5 && post) {
        changePhoto(session, parts[1], parts[3], parts[4]);
        throw go(`/admin/projects/${parts[1]}`);
      }
    }

    if (parts[0] === "photos" && parts.length === 2 && !post) {
      const row = q("SELECT small FROM photos WHERE id = ?").get(parts[1]);
      if (!row) throw new Stop(404, "This photo does not exist.");
      return { status: 200, body: Buffer.from(row.small), type: "image/jpeg" };
    }

    if (parts[0] === "clients") {
      const rows = () => q("SELECT * FROM clients ORDER BY position, id").all();
      if (parts.length === 1 && !post) return { status: 200, body: views.clientList(session, rows()) };
      if (parts.length <= 2 && post) {
        const { status, problem, typed } = saveClient(session, parts[1] ?? null, form);
        return { status, body: views.clientList(session, rows(), problem, parts[1] ? undefined : typed) };
      }
    }

    if (parts[0] === "messages") {
      if (parts.length === 1 && !post) {
        const size = 50;
        const pages = Math.ceil(q("SELECT count(*) AS n FROM inquiries").get().n / size) || 1;
        const wanted = Math.trunc(Number(url.searchParams.get("page"))) || 1;
        const pageNumber = Math.min(Math.max(wanted, 1), pages);
        const rows = q("SELECT id, created_at, name, company, service, status FROM inquiries ORDER BY created_at DESC, id LIMIT ? OFFSET ?").all(size, (pageNumber - 1) * size);
        return { status: 200, body: views.messageList(session, rows, pageNumber, pages) };
      }
      if (parts[1] === "export" && parts.length === 2 && post) {
        requireRole(session, "admin");
        return { status: 200, type: "text/csv; charset=utf-8", body: exportCsv(session), headers: { "content-disposition": 'attachment; filename="messages.csv"' } };
      }
      if (parts.length === 2) {
        const row = inquiry(parts[1]);
        if (!post) return { status: 200, body: views.message(session, row) };
        if (!["new", "open", "done"].includes(form.status) || form.note.length > 4000) throw new Stop(400, "Check the status and the note.");
        q("UPDATE inquiries SET status = ?, note = ? WHERE id = ?").run(form.status, form.note, row.id);
        audit(db, session.user_id, `marked message ${form.status}`, row.id, now());
        throw go("/admin/messages");
      }
      if (parts.length === 3 && parts[2] === "erase" && post) {
        requireRole(session, "admin");
        eraseInquiry(session, parts[1]);
        throw go("/admin/messages");
      }
    }

    if (parts[0] === "users") {
      requireRole(session, "admin");
      const list = (extra) => views.userList(session, q("SELECT id, email, name, role, active, totp_secret IS NOT NULL AS has_2fa FROM users ORDER BY id").all(), extra);
      if (parts.length === 1 && !post) return { status: 200, body: list({}) };
      if (parts.length === 1) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email) || form.email.length > 200 || form.name.length < 2 || form.name.length > 120 || !["admin", "editor"].includes(form.role)) {
          return { status: 400, body: list({ problem: "Check the name, email and role." }) };
        }
        const temporary = randomBytes(12).toString("base64url");
        const hash = await hashPassword(temporary);
        const added = q("INSERT INTO users (email, name, role, password) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING").run(form.email, form.name, form.role, hash);
        if (added.changes === 0) return { status: 409, body: list({ problem: "This email already has an account." }) };
        audit(db, session.user_id, "added user", added.lastInsertRowid, now());
        return { status: 201, body: list({ email: form.email, temporary }) };
      }
      if (parts.length === 3 && post && /^\d+$/.test(parts[1])) {
        if (Number(parts[1]) === session.user_id && parts[2] === "off") throw new Stop(409, "You cannot block your own account.");
        const temporary = await changeUser(session, Number(parts[1]), parts[2]);
        const user = q("SELECT email FROM users WHERE id = ?").get(Number(parts[1]));
        return { status: 200, body: list(temporary ? { email: user.email, temporary } : {}) };
      }
    }

    if (path === "/admin/log" && !post) {
      requireRole(session, "admin");
      return { status: 200, body: views.log(session, q("SELECT a.*, u.name FROM audit a LEFT JOIN users u ON u.id = a.user_id ORDER BY a.id DESC LIMIT 200").all()) };
    }
    throw new Stop(404, "This page does not exist.");
  }

  // -------------------------------------------------------------- files

  /** The file for an address, or null. Never leaves the two public folders. */
  function findFile(pathname) {
    let path;
    try {
      path = decodeURIComponent(pathname);
    } catch {
      return null;
    }
    if (/[\0\\:]|\/\./.test(path)) return null;
    const places = path.startsWith("/assets/")
      ? [[join(root, "assets"), path.slice(8)], ...(["/assets/site.css", "/assets/site.js", "/assets/admin.css", "/assets/admin.js"].includes(path) ? [[join(root, "src"), path.slice(8)]] : [])]
      : [[siteDir, path.slice(1)]];
    for (const [base, rest] of places) {
      let file = resolve(base, rest);
      if (file !== resolve(base) && !file.startsWith(resolve(base) + sep)) continue;
      if (existsSync(file) && statSync(file).isDirectory()) {
        if (!path.endsWith("/")) return { redirect: `${pathname}/` };
        file = join(file, "index.html");
      }
      if (existsSync(file) && TYPES[extname(file)]) return { file };
    }
    return null;
  }

  function sendFile(req, res, file, status = 200) {
    const { size, mtimeMs } = statSync(file);
    const type = TYPES[extname(file)];
    const etag = `"${createHash("sha256").update(`${file}:${size}:${mtimeMs}`).digest("base64url").slice(0, 20)}"`;
    const headers = { "content-type": type, etag, "cache-control": /woff2|webp|png/.test(extname(file)) ? "public, max-age=604800" : "no-cache" };
    if (status === 200 && req.headers["if-none-match"] === etag) return res.writeHead(304, headers).end();
    res.writeHead(status, { ...headers, "content-length": size });
    if (req.method === "HEAD") return res.end();
    createReadStream(file).on("error", () => res.destroy()).pipe(res);
  }

  // -------------------------------------------------------------- the handler

  async function handle(req, res) {
    let speak = viewsFor(req);
    res.setHeader("content-security-policy", CSP);
    res.setHeader("strict-transport-security", "max-age=31536000");
    res.setHeader("x-content-type-options", "nosniff");
    res.setHeader("x-frame-options", "DENY");
    res.setHeader("referrer-policy", "strict-origin-when-cross-origin");
    res.setHeader("permissions-policy", "camera=(), microphone=(), geolocation=()");
    res.setHeader("cross-origin-opener-policy", "same-origin");
    try {
      // Relative to a fixed host, so a strange Host header can never matter
      const url = new URL(req.url.replace(/^\/{2,}/, "/"), "http://site.invalid");
      const isAdmin = url.pathname === "/admin" || url.pathname.startsWith("/admin/");
      if (!["GET", "HEAD", "POST"].includes(req.method)) throw new Stop(405, "Method not allowed.", { allow: "GET, HEAD, POST" });

      if (url.pathname === "/health") {
        q("SELECT 1 FROM projects LIMIT 1").get();
        return send(res, 200, "ok", "text/plain", { "cache-control": "no-store" });
      }
      if (url.pathname === "/api/inquiries") {
        if (req.method !== "POST") throw new Stop(405, "Method not allowed.", { allow: "POST" });
        requireSameOrigin(req);
        const form = await readForm(req);
        speak = VIEWS[form.lang === "en" ? "en" : "ar"];
        const { status, body } = receiveInquiry(form, req);
        return send(res, status, body, TYPES[".html"], { "cache-control": "no-store" });
      }
      if (isAdmin) {
        res.setHeader("cache-control", "no-store");
        res.setHeader("x-robots-tag", "noindex, nofollow");
        const { status, body, type = TYPES[".html"], headers = {} } = await admin(req, url);
        return send(res, status, body, type, headers);
      }
      if (req.method === "POST") throw new Stop(405, "Method not allowed.", { allow: "GET, HEAD" });
      const photo = url.pathname.match(/^\/photos\/([0-9a-f]{24})-(small|large)\.jpg$/);
      if (photo) return sendPhoto(req, res, photo[1], photo[2]);
      const found = findFile(url.pathname);
      if (found?.redirect) throw new Stop(301, "", { location: found.redirect });
      if (found) return sendFile(req, res, found.file);
      return sendFile(req, res, join(siteDir, "404.html"), 404);
    } catch (error) {
      if (res.headersSent) return res.destroy();
      const asJson = req.headers.accept === "application/json";
      const explain = (status, message, headers) =>
        asJson
          ? send(res, status, JSON.stringify({ problem: speak.say(message) }), "application/json", headers)
          : send(res, status, message ? speak.problem(message) : "", TYPES[".html"], headers);
      if (error instanceof Stop) return explain(error.status, error.message, error.headers);
      if (error.code === "ECONNRESET") return res.destroy();
      const id = randomBytes(4).toString("hex");
      log(`[${id}] ${req.method} ${req.url.split("?")[0]}: ${error.stack}`);
      return explain(500, `Something went wrong on our side. Reference: ${id}`, {});
    }
  }

  function send(res, status, body, type, headers) {
    const data = Buffer.isBuffer(body) ? body : Buffer.from(String(body));
    res.writeHead(status, { "content-type": type, "content-length": data.length, ...headers });
    res.end(res.req.method === "HEAD" ? undefined : data);
  }

  publish();
  const server = http.createServer({ requestTimeout: 15_000, headersTimeout: 10_000, maxHeaderSize: 16_384 }, handle);
  server.keepAliveTimeout = 5_000;
  server.maxRequestsPerSocket = 1000;
  return { server, publish, siteDir: () => siteDir, erasedFile, jobs };
}

/** Reads the 2FA encryption key, or makes one on first start. */
export function loadSecretKey(dataDir) {
  const file = join(dataDir, "secret.key");
  if (!existsSync(file)) writeFileSync(file, randomBytes(32).toString("base64"), { mode: 0o600, flag: "wx" });
  const key = Buffer.from(readFileSync(file, "utf8"), "base64");
  if (key.length !== 32) throw new Error(`${file} is damaged. Restore it from your backup.`);
  return key;
}
