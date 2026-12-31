// The pages of the admin panel and the answers of the contact form. Plain HTML forms: the only script
// is src/admin.js, which makes photos smaller before they are uploaded.
import { company, services } from "../content/company.mjs";
import { regions } from "../content/projects.mjs";
import { html, raw } from "../src/html.mjs";
import { translate } from "./arabic.mjs";

const document = (title, body, lang, head = "") => html`<!doctype html>
<html lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${title} | ${company.short[lang === "ar" ? 0 : 1]}</title>
<link rel="icon" href="/assets/icon.png"><link rel="stylesheet" href="/assets/site.css"><link rel="stylesheet" href="/assets/admin.css">${head}</head>
<body>${body}</body></html>`;

const token = (session) => html`<input type="hidden" name="csrf" value="${session.csrf}">`;

// ---------------------------------------------------------------- contact form

export function formResult(lang, problems) {
  const t = (pair) => pair[lang];
  const code = ["ar", "en"][lang];
  const ok = problems.length === 0;
  const title = ok ? t(["وصلنا طلبك", "We received your request"]) : t(["راجع البيانات", "Please check your details"]);
  return document(title, html`<main class="small"><h1>${title}</h1>${ok
    ? html`<p>${t(["شكراً لك. سنتواصل معك قريباً.", "Thank you. We will contact you soon."])}</p><p><a class="button" href="/${code}/">${t(["الرئيسية", "Home"])}</a></p>`
    : html`<ul class="errors" role="alert">${problems.map((p) => html`<li>${t(p)}</li>`)}</ul><p>${t(["استخدم زر الرجوع في المتصفح للتعديل؛ ما كتبته ما زال محفوظاً في الصفحة.", "Use your browser's Back button to correct it; what you wrote is still there."])}</p>`}</main>`, code);
}

// ---------------------------------------------------------------- the panel, in one language

function panelViews(lang) {
  const ar = lang === "ar";
  const own = ar ? 0 : 1; // where this language sits in an [Arabic, English] pair
  const T = (english, values) => translate(lang, english, values);
  const date = new Intl.DateTimeFormat(ar ? "ar-OM-u-nu-latn" : "en-GB", { timeZone: "Asia/Muscat", dateStyle: "medium", timeStyle: "short" });
  const when = (ms) => date.format(ms);

  const errors = (list) => (list.length ? html`<ul class="errors" role="alert">${list.map((e) => html`<li>${T(e)}</li>`)}</ul>` : "");
  const input = (name, label, value = "", attrs = "") => html`<label><span>${T(label)}</span><input name="${name}" value="${value ?? ""}" ${raw(attrs)}></label>`;
  const select = (name, label, options, value) => html`<label><span>${T(label)}</span><select name="${name}">${options.map(([id, title]) => html`<option value="${id}"${raw(id === (value ?? "") ? " selected" : "")}>${title}</option>`)}</select></label>`;
  const table = (heads, rows) => html`<table class="table"><thead><tr>${heads.map((h) => html`<th scope="col">${T(h)}</th>`)}</tr></thead><tbody>${rows}</tbody></table>`;
  const action = (session, to, label, kind = "", confirm = "") => html`<form method="post" action="${to}"${confirm ? html` data-confirm="${T(confirm)}"` : ""}>${token(session)}<button class="${kind}">${T(label)}</button></form>`;

  const other = ar ? "en" : "ar";
  const switchLanguage = html`<a class="switch" href="/admin/language/${other}" lang="${other}" hreflang="${other}">${ar ? "English" : "العربية"}</a>`;

  const small = (title, body) => document(T(title), html`<main class="small"><img src="/assets/logo-mark.webp" alt="" width="70" height="74"><h1>${T(title)}</h1>${body}<p>${switchLanguage}</p></main>`, lang);

  function panel(session, title, body, head = "") {
    const links = [["/admin", "Overview"], ["/admin/projects", "Projects"], ["/admin/clients", "Clients"], ["/admin/messages", "Messages"], ...(session.role === "admin" ? [["/admin/users", "Users"], ["/admin/log", "Log"]] : []), ["/admin/password", "Password"]];
    return document(title, html`<a class="skip" href="#main">${T("Skip to content")}</a><header class="panel-top"><div class="wrap">
<strong>${company.short[own]}</strong><nav aria-label="${T("Panel")}"><ul>${links.map(([to, name]) => html`<li><a href="${to}">${T(name)}</a></li>`)}<li><a href="/${lang}/">${T("Website")}</a></li></ul></nav>
${switchLanguage}<form method="post" action="/admin/logout">${token(session)}<button>${T("Sign out")} <bdi>${session.name}</bdi></button></form></div></header>
<main id="main" class="wrap panel"><h1>${title}</h1>${body}</main>`, lang, head);
  }

  const problem = (message) => small("Not possible", html`<p role="alert">${T(message)}</p><p><a href="/${lang}/">${T("Home")}</a></p>`);

  // -------------------------------------------------------------- signing in

  const login = (failed) => small("Sign in", html`${failed ? errors(["Wrong email or password."]) : ""}
<form method="post" action="/admin/login">${input("email", "Email", "", 'type="email" dir="ltr" autocomplete="username" required autofocus')}
${input("password", "Password", "", 'type="password" dir="ltr" autocomplete="current-password" required')}<button class="button">${T("Sign in")}</button></form>`);

  const codeField = () => input("code", "6-digit code", "", 'dir="ltr" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" required autofocus');

  const code = (session, failed) => small("Enter the code", html`<p>${T("Open the authenticator app on your phone.")}</p>
${failed ? errors(["Wrong or already used code. Wait for the next one."]) : ""}
<form method="post">${token(session)}${codeField()}<button class="button">${T("Continue")}</button></form>`);

  const enrol = (session, key, sealed, failed) => small("Protect your account", html`<p>${T("Add this key to an authenticator app (Google Authenticator, Authy, 1Password), then type the code it shows.")}</p>
<p class="key" dir="ltr">${key.match(/.{4}/g).join(" ")}</p>
<p><a href="otpauth://totp/${encodeURIComponent(`Al-Talluq:${session.email}`)}?secret=${key}&issuer=Al-Talluq">${T("Open in the app on this device")}</a></p>
${failed ? errors(["That code is not right. Try the next one."]) : ""}
<form method="post">${token(session)}<input type="hidden" name="sealed" value="${sealed}">${codeField()}<button class="button">${T("Turn on")}</button></form>`);

  function password(session, wrong) {
    const body = html`${wrong ? errors([wrong]) : ""}<form method="post" class="narrow">${token(session)}
${input("current", "Current password", "", 'type="password" dir="ltr" autocomplete="current-password" required')}
${input("next", "New password (at least 12 characters)", "", 'type="password" dir="ltr" autocomplete="new-password" minlength="12" required')}
${input("again", "New password again", "", 'type="password" dir="ltr" autocomplete="new-password" minlength="12" required')}<button class="button">${T("Save")}</button></form>`;
    return session.stage === "full" ? panel(session, T("Change password"), body) : small("Choose your own password", body);
  }

  // -------------------------------------------------------------- overview

  /** One line about a background job: off, waiting, working or failing. */
  function jobLine(title, job, texts) {
    const failing = job.on && job.failedAt > (job.okAt ?? 0);
    const state = !job.on
      ? T(texts.off)
      : failing
        ? T("Failed: {when}. Ask the person who runs the server to read its log.", { when: when(job.failedAt) })
        : job.okAt
          ? T(texts.ok, { when: when(job.okAt) })
          : T(texts.waiting);
    return html`<div class="${job.on && !failing ? "" : "attention"}"><dt>${T(title)}</dt><dd>${state}</dd></div>`;
  }

  const dashboard = (session, n, jobs) => panel(session, T("Overview"), html`<ul class="tiles">
${[["messages", n.fresh, "new messages"], ["messages", n.open, "open messages"], ["projects", n.shown, "projects on the website"], ["projects", n.hidden, "hidden projects"]].map(([to, count, label]) => html`<li><a href="/admin/${to}"><strong>${count}</strong> ${T(label)}</a></li>`)}</ul>
<dl class="facts jobs">${jobLine("Email alerts", jobs.mail, { off: "Not set up. New messages appear only in this panel.", waiting: "On. Nothing sent yet.", ok: "Last sent: {when}" })}
${jobLine("Automatic backup", jobs.backup, { off: "Not set up. Nothing is being backed up.", waiting: "On. The first copy is on its way.", ok: "Last good copy: {when}" })}</dl>`);

  // -------------------------------------------------------------- projects and photos

  const projectList = (session, rows, clients) => panel(session, T("Projects"), html`<p><a class="button" href="/admin/projects/new">${T("Add a project")}</a></p>
${table(["Title", "Client", "Status", "Website"], rows.map((p) => html`<tr><td><a href="/admin/projects/${p.id}">${ar ? p.title_ar : p.title_en}</a><br><span lang="${other}" dir="${ar ? "ltr" : "rtl"}">${ar ? p.title_en : p.title_ar}</span></td><td>${clients[p.client]?.[own] ?? p.client}</td><td>${T(p.status)}</td><td>${T(p.published ? "Shown" : "Hidden")}</td></tr>`))}`);

  const photoManager = (session, id, photos) => html`<section class="photos"><h2>${T("Photos")}</h2>
${photos.length ? html`<ul class="photo-list">${photos.map((f) => html`<li><img src="/admin/photos/${f.id}" alt="${ar ? f.alt_ar : f.alt_en}" width="${f.small_width}" height="${Math.round((f.small_width * f.height) / f.width)}" loading="lazy">
<p>${ar ? f.alt_ar : f.alt_en}</p>${f.cover ? html`<p><strong>${T("Main photo")}</strong></p>` : action(session, `/admin/projects/${id}/photos/${f.id}/cover`, "Make main photo")}${action(session, `/admin/projects/${id}/photos/${f.id}/delete`, "Delete photo", "", "Delete this photo for good?")}</li>`)}</ul>` : html`<p>${T("No photos yet.")}</p>`}
<form class="narrow" method="post" action="/admin/projects/${id}/photos" data-upload data-progress="${T("Uploading photo {n} of {all}…")}" data-unreadable="${T("This file could not be read as a photo: {name}")}" data-offline="${T("The connection failed. Try again.")}">
<h3>${T("Add photos")}</h3>${token(session)}
<label><span>${T("Choose photos")}</span><input type="file" name="files" accept="image/jpeg,image/png,image/webp" multiple required></label>
${input("alt_ar", "What the photo shows, in Arabic", "", 'lang="ar" dir="rtl" required minlength="3" maxlength="200"')}${input("alt_en", "What the photo shows, in English", "", 'lang="en" dir="ltr" required minlength="3" maxlength="200"')}
<label class="tick"><input type="checkbox" name="real" value="yes" required><span>${T("These are real photos of this project. No face, number plate or document can be read in them.")}</span></label>
<p class="note">${T("Photos are made smaller on your device before they are sent. Location and camera details are removed.")}</p>
<noscript><p class="errors">${T("Uploading photos needs JavaScript. Turn it on in your browser.")}</p></noscript>
<p role="status" data-status></p><button class="button">${T("Upload photos")}</button></form></section>`;

  const projectForm = (session, p, isNew, problems, clients, photos = []) => panel(session, T(isNew ? "Add a project" : "Edit project"), html`${errors(problems)}
<form method="post" class="grid-form">${token(session)}<input type="hidden" name="version" value="${p.version ?? 1}">
${isNew ? input("id", "Web address (small letters and dashes)", p.id, 'dir="ltr" required maxlength="80" pattern="[a-z0-9]+(-[a-z0-9]+)*"') : ""}
${input("title_ar", "Title in Arabic", p.title_ar, 'lang="ar" dir="rtl" required maxlength="300"')}${input("title_en", "Title in English", p.title_en, 'lang="en" dir="ltr" required maxlength="300"')}
${select("status", "Status", [["completed", T("Completed")], ["ongoing", T("Under construction")]], p.status)}
${select("client", "Client", Object.entries(clients).map(([id, n]) => [id, n[own]]), p.client)}
${select("service", "Field", services.map((s) => [s.id, s.title[own]]), p.service)}
${select("region", "Governorate", [["", T("Not stated")], ...Object.entries(regions).map(([id, n]) => [id, n[own]])], p.region)}
${input("year", "Contract year (leave empty if unknown)", p.year, 'type="number" min="1990" max="2100"')}
${input("place_ar", "Place in Arabic", p.place_ar, 'lang="ar" dir="rtl" maxlength="500"')}${input("place_en", "Place in English", p.place_en, 'lang="en" dir="ltr" maxlength="500"')}
${input("scope_ar", "Scope in Arabic", p.scope_ar, 'lang="ar" dir="rtl" maxlength="500"')}${input("scope_en", "Scope in English", p.scope_en, 'lang="en" dir="ltr" maxlength="500"')}
<label class="tick"><input type="checkbox" name="published" value="yes"${raw(p.published ? " checked" : "")}><span>${T("Show on the website")}</span></label>
<p class="note">${T("Never write contract values, letter numbers or names of people here: everything on this page is public once shown.")}</p>
<button class="button">${T("Save")}</button></form>
${isNew ? html`<p class="note">${T("Save the project first, then add its photos.")}</p>` : photoManager(session, p.id, photos)}`, isNew ? "" : html`<script src="/assets/admin.js" defer></script>`);

  // -------------------------------------------------------------- clients

  const clientFields = (c) => html`${input("name_ar", "Name in Arabic", c.name_ar, 'lang="ar" dir="rtl" required minlength="2" maxlength="200"')}${input("name_en", "Name in English", c.name_en, 'lang="en" dir="ltr" required minlength="2" maxlength="200"')}
<label class="tick"><input type="checkbox" name="government" value="yes"${raw(c.government ? " checked" : "")}><span>${T("Government body")}</span></label>`;

  const clientList = (session, rows, wrong = null, typed = { government: 1 }) => panel(session, T("Clients"), html`${wrong ? errors([wrong]) : ""}
<p>${T("Clients appear on the website once a shown project belongs to them.")}</p>
<ul class="client-rows">${rows.map((c) => html`<li><form method="post" action="/admin/clients/${c.id}">${token(session)}${clientFields(c)}<button class="button quiet">${T("Save")}</button></form></li>`)}</ul>
<h2>${T("Add a client")}</h2><form method="post" action="/admin/clients" class="narrow">${token(session)}${clientFields(typed)}<button class="button">${T("Add")}</button></form>`);

  // -------------------------------------------------------------- messages

  const messageList = (session, rows, pageNumber, pages) => panel(session, T("Messages"), html`
${rows.length ? table(["Received", "From", "About", "Status"], rows.map((m) => html`<tr><td>${when(m.created_at)}</td><td><a href="/admin/messages/${m.id}"><bdi>${m.name}</bdi></a>${m.company ? html`<br><bdi>${m.company}</bdi>` : ""}</td><td>${m.service}</td><td>${T(m.status)}</td></tr>`)) : html`<p>${T("No messages yet. Requests from the contact form appear here.")}</p>`}
<p>${pageNumber > 1 ? html`<a href="?page=${pageNumber - 1}">${T("Newer")}</a> ` : ""}${pageNumber < pages ? html`<a href="?page=${pageNumber + 1}">${T("Older")}</a>` : ""}</p>
${session.role === "admin" && rows.length ? action(session, "/admin/messages/export", "Download all as CSV", "button quiet") : ""}`);

  const message = (session, m) => panel(session, T("Message from {name}", { name: m.name }), html`<dl class="facts">
${[["Received", when(m.created_at)], ["Company", m.company], ["Phone", m.phone && html`<bdi dir="ltr">${m.phone}</bdi>`], ["Email", m.email && html`<bdi dir="ltr">${m.email}</bdi>`], ["About", m.service], ["Language", T(m.lang === "ar" ? "Arabic" : "English")]].filter(([, v]) => v).map(([k, v]) => html`<div><dt>${T(k)}</dt><dd>${v}</dd></div>`)}</dl>
<p class="letter" dir="auto">${m.message}</p>
<form method="post" class="narrow">${token(session)}${select("status", "Status", [["new", T("New")], ["open", T("Open")], ["done", T("Done")]], m.status)}
<label><span>${T("Note for the team")}</span><textarea name="note" rows="4" maxlength="4000" dir="auto">${m.note}</textarea></label><button class="button">${T("Save")}</button></form>
${session.role === "admin" ? html`<form method="post" action="/admin/messages/${m.id}/erase" class="danger">${token(session)}<h2>${T("Delete for good")}</h2><p>${T("Use this when the sender asks for deletion. It cannot be undone, and it also applies to restored backups.")}</p><button class="button quiet">${T("Delete this message")}</button></form>` : ""}`);

  // -------------------------------------------------------------- users and log

  const userList = (session, rows, { problem: wrong, email, temporary }) => panel(session, T("Users"), html`${wrong ? errors([wrong]) : ""}
${temporary ? html`<p class="secret" role="status">${T("Temporary password for {email}:", { email })} <strong dir="ltr">${temporary}</strong><br>${T("It is shown only once. The user must change it at the first sign-in.")}</p>` : ""}
${table(["Name", "Role", "2FA", "Actions"], rows.map((u) => html`<tr><td><bdi>${u.name}</bdi><br><bdi>${u.email}</bdi></td><td>${T(u.role)}${u.active ? "" : ` (${T("blocked")})`}</td><td>${T(u.has_2fa ? "On" : "Not set up")}</td><td class="actions">
${[u.active ? ["off", "Block"] : ["on", "Unblock"], ["password", "Reset password"], ["2fa", "Reset 2FA"]].map(([what, label]) => action(session, `/admin/users/${u.id}/${what}`, label))}</td></tr>`))}
<h2>${T("Add a user")}</h2><form method="post" action="/admin/users" class="narrow">${token(session)}${input("name", "Name", "", 'required maxlength="120"')}${input("email", "Email", "", 'type="email" dir="ltr" required maxlength="200"')}
${select("role", "Role", [["editor", T("Editor: projects and messages")], ["admin", T("Administrator: everything")]], "editor")}<button class="button">${T("Add")}</button></form>`);

  const log = (session, rows) => panel(session, T("Log"), table(["When", "Who", "What", "Item"], rows.map((r) => html`<tr><td>${when(r.at)}</td><td><bdi>${r.name ?? "-"}</bdi></td><td>${T(r.action)}</td><td><bdi>${r.target}</bdi></td></tr>`)));

  return { problem, say: T, login, code, enrol, password, dashboard, projectList, projectForm, clientList, messageList, message, userList, log };
}

export const VIEWS = { ar: panelViews("ar"), en: panelViews("en") };
