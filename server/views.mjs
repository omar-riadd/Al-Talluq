// The pages of the admin panel and the answers of the contact form. Plain HTML forms, no scripts.
import { company, services } from "../content/company.mjs";
import { clients, regions } from "../content/projects.mjs";
import { html, raw } from "../src/html.mjs";

const document = (title, body, lang = "en") => html`<!doctype html>
<html lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">
<title>${title} | ${company.short[lang === "ar" ? 0 : 1]}</title>
<link rel="icon" href="/assets/icon.png"><link rel="stylesheet" href="/assets/site.css"><link rel="stylesheet" href="/assets/admin.css"></head>
<body>${body}</body></html>`;

const token = (session) => html`<input type="hidden" name="csrf" value="${session.csrf}">`;
const when = (ms) => new Date(ms).toLocaleString("en-GB", { timeZone: "Asia/Muscat", dateStyle: "medium", timeStyle: "short" });
const errors = (list) => (list.length ? html`<ul class="errors" role="alert">${list.map((e) => html`<li>${e}</li>`)}</ul>` : "");
const input = (name, label, value = "", attrs = "") => html`<label><span>${label}</span><input name="${name}" value="${value ?? ""}" ${raw(attrs)}></label>`;
const choice = (name, label, options, value) => html`<label><span>${label}</span><select name="${name}">${options.map(([id, title]) => html`<option value="${id}"${raw(id === (value ?? "") ? " selected" : "")}>${title}</option>`)}</select></label>`;

const small = (title, body) => document(title, html`<main class="small"><img src="/assets/logo-mark.webp" alt="" width="70" height="74"><h1>${title}</h1>${body}</main>`);

function panel(session, title, body) {
  const links = [["/admin", "Overview"], ["/admin/projects", "Projects"], ["/admin/messages", "Messages"], ...(session.role === "admin" ? [["/admin/users", "Users"], ["/admin/log", "Log"]] : []), ["/admin/password", "Password"]];
  return document(title, html`<a class="skip" href="#main">Skip to content</a><header class="panel-top"><div class="wrap">
<strong>${company.short[1]}</strong><nav aria-label="Panel"><ul>${links.map(([to, name]) => html`<li><a href="${to}">${name}</a></li>`)}<li><a href="/ar/">Website</a></li></ul></nav>
<form method="post" action="/admin/logout">${token(session)}<button>Sign out ${session.name}</button></form></div></header>
<main id="main" class="wrap panel"><h1>${title}</h1>${body}</main>`);
}

export const problem = (message) => small("Not possible", html`<p role="alert">${message}</p><p><a href="/">Home</a></p>`);

// ---------------------------------------------------------------- contact form

export function formResult(lang, problems) {
  const t = (pair) => pair[lang];
  const code = ["ar", "en"][lang];
  const ok = problems.length === 0;
  const title = ok ? t(["وصلنا طلبك", "We received your request"]) : t(["راجع البيانات", "Please check your details"]);
  return document(title, html`<main class="small"><h1>${title}</h1>${ok
    ? html`<p>${t(["شكراً لك. سنتواصل معك قريباً.", "Thank you. We will contact you soon."])}</p><p><a class="button" href="/${code}/">${t(["الرئيسية", "Home"])}</a></p>`
    : html`${errors(problems.map(t))}<p>${t(["استخدم زر الرجوع في المتصفح للتعديل؛ ما كتبته ما زال محفوظاً في الصفحة.", "Use your browser's Back button to correct it; what you wrote is still there."])}</p>`}</main>`, code);
}

// ---------------------------------------------------------------- signing in

export const login = (failed) => small("Sign in", html`${failed ? html`<p class="errors" role="alert">Wrong email or password.</p>` : ""}
<form method="post" action="/admin/login">${input("email", "Email", "", 'type="email" autocomplete="username" required autofocus')}
${input("password", "Password", "", 'type="password" autocomplete="current-password" required')}<button class="button">Sign in</button></form>`);

const codeField = input("code", "6-digit code", "", 'inputmode="numeric" autocomplete="one-time-code" pattern="[0-9 ]{6,7}" required autofocus');

export const code = (session, failed) => small("Enter the code", html`<p>Open the authenticator app on your phone.</p>
${failed ? html`<p class="errors" role="alert">Wrong or already used code. Wait for the next one.</p>` : ""}
<form method="post">${token(session)}${codeField}<button class="button">Continue</button></form>`);

export const enrol = (session, key, sealed, failed) => small("Protect your account", html`<p>Add this key to an authenticator app (Google Authenticator, Authy, 1Password), then type the code it shows.</p>
<p class="key" dir="ltr">${key.match(/.{4}/g).join(" ")}</p>
<p><a href="otpauth://totp/${encodeURIComponent(`Al-Talluq:${session.email}`)}?secret=${key}&issuer=Al-Talluq">Open in the app on this device</a></p>
${failed ? html`<p class="errors" role="alert">That code is not right. Try the next one.</p>` : ""}
<form method="post">${token(session)}<input type="hidden" name="sealed" value="${sealed}">${codeField}<button class="button">Turn on</button></form>`);

export function password(session, wrong) {
  const body = html`${wrong ? errors([wrong]) : ""}<form method="post" class="narrow">${token(session)}
${input("current", "Current password", "", 'type="password" autocomplete="current-password" required')}
${input("next", "New password (at least 12 characters)", "", 'type="password" autocomplete="new-password" minlength="12" required')}
${input("again", "New password again", "", 'type="password" autocomplete="new-password" minlength="12" required')}<button class="button">Save</button></form>`;
  return session.stage === "full" ? panel(session, "Change password", body) : small("Choose your own password", body);
}

// ---------------------------------------------------------------- panel

export const dashboard = (session, n) => panel(session, "Overview", html`<ul class="tiles">
<li><a href="/admin/messages"><strong>${n.fresh}</strong> new messages</a></li><li><a href="/admin/messages"><strong>${n.open}</strong> open messages</a></li>
<li><a href="/admin/projects"><strong>${n.shown}</strong> projects on the website</a></li><li><a href="/admin/projects"><strong>${n.hidden}</strong> hidden projects</a></li></ul>`);

export const projectList = (session, rows) => panel(session, "Projects", html`<p><a class="button" href="/admin/projects/new">Add a project</a></p>
<table class="table"><thead><tr><th scope="col">Title</th><th scope="col">Client</th><th scope="col">Status</th><th scope="col">Website</th></tr></thead><tbody>
${rows.map((p) => html`<tr><td><a href="/admin/projects/${p.id}">${p.title_en}</a><br><span lang="ar" dir="rtl">${p.title_ar}</span></td><td>${clients[p.client]?.[1] ?? p.client}</td><td>${p.status}</td><td>${p.published ? "Shown" : "Hidden"}</td></tr>`)}</tbody></table>`);

export const projectForm = (session, p, isNew, problems) => panel(session, isNew ? "Add a project" : "Edit project", html`${errors(problems)}
<form method="post" class="grid-form">${token(session)}<input type="hidden" name="version" value="${p.version ?? 1}">
${isNew ? input("id", "Web address (small letters and dashes)", p.id, 'required maxlength="80" pattern="[a-z0-9]+(-[a-z0-9]+)*"') : ""}
${input("title_ar", "Title in Arabic", p.title_ar, 'lang="ar" dir="rtl" required maxlength="300"')}${input("title_en", "Title in English", p.title_en, 'required maxlength="300"')}
${choice("status", "Status", [["completed", "Completed"], ["ongoing", "Under construction"]], p.status)}
${choice("client", "Client", Object.entries(clients).map(([id, n]) => [id, n[1]]), p.client)}
${choice("service", "Field", services.map((s) => [s.id, s.title[1]]), p.service)}
${choice("region", "Governorate", [["", "Not stated"], ...Object.entries(regions).map(([id, n]) => [id, n[1]])], p.region)}
${input("year", "Contract year (leave empty if unknown)", p.year, 'type="number" min="1990" max="2100"')}
${input("place_ar", "Place in Arabic", p.place_ar, 'lang="ar" dir="rtl" maxlength="500"')}${input("place_en", "Place in English", p.place_en, 'maxlength="500"')}
${input("scope_ar", "Scope in Arabic", p.scope_ar, 'lang="ar" dir="rtl" maxlength="500"')}${input("scope_en", "Scope in English", p.scope_en, 'maxlength="500"')}
<label class="tick"><input type="checkbox" name="published" value="yes"${raw(p.published ? " checked" : "")}><span>Show on the website</span></label>
<p class="note">Never write contract values, letter numbers or names of people here: everything on this page is public once shown.</p>
<button class="button">Save</button></form>`);

export const messageList = (session, rows, pageNumber, pages) => panel(session, "Messages", html`
${rows.length ? html`<table class="table"><thead><tr><th scope="col">Received</th><th scope="col">From</th><th scope="col">About</th><th scope="col">Status</th></tr></thead><tbody>
${rows.map((m) => html`<tr><td>${when(m.created_at)}</td><td><a href="/admin/messages/${m.id}">${m.name}</a>${m.company ? html`<br>${m.company}` : ""}</td><td>${m.service}</td><td>${m.status}</td></tr>`)}</tbody></table>` : html`<p>No messages yet. Requests from the contact form appear here.</p>`}
<p>${pageNumber > 1 ? html`<a href="?page=${pageNumber - 1}">Newer</a> ` : ""}${pageNumber < pages ? html`<a href="?page=${pageNumber + 1}">Older</a>` : ""}</p>
${session.role === "admin" && rows.length ? html`<form method="post" action="/admin/messages/export">${token(session)}<button class="button quiet">Download all as CSV</button></form>` : ""}`);

export const message = (session, m) => panel(session, `Message from ${m.name}`, html`<dl class="facts">
${[["Received", when(m.created_at)], ["Company", m.company], ["Phone", m.phone], ["Email", m.email], ["About", m.service], ["Language", m.lang === "ar" ? "Arabic" : "English"]].filter(([, v]) => v).map(([k, v]) => html`<div><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>
<p class="letter" dir="auto">${m.message}</p>
<form method="post" class="narrow">${token(session)}${choice("status", "Status", [["new", "New"], ["open", "Open"], ["done", "Done"]], m.status)}
<label><span>Note for the team</span><textarea name="note" rows="4" maxlength="4000">${m.note}</textarea></label><button class="button">Save</button></form>
${session.role === "admin" ? html`<form method="post" action="/admin/messages/${m.id}/erase" class="danger">${token(session)}<h2>Delete for good</h2><p>Use this when the sender asks for deletion. It cannot be undone, and it also applies to restored backups.</p><button class="button quiet">Delete this message</button></form>` : ""}`);

export const userList = (session, rows, { problem: wrong, email, temporary }) => panel(session, "Users", html`${wrong ? errors([wrong]) : ""}
${temporary ? html`<p class="secret" role="status">Temporary password for ${email}: <strong dir="ltr">${temporary}</strong><br>It is shown only once. The user must change it at the first sign-in.</p>` : ""}
<table class="table"><thead><tr><th scope="col">Name</th><th scope="col">Role</th><th scope="col">2FA</th><th scope="col">Actions</th></tr></thead><tbody>
${rows.map((u) => html`<tr><td>${u.name}<br>${u.email}</td><td>${u.role}${u.active ? "" : " (blocked)"}</td><td>${u.has_2fa ? "On" : "Not set up"}</td><td class="actions">
${[u.active ? ["off", "Block"] : ["on", "Unblock"], ["password", "Reset password"], ["2fa", "Reset 2FA"]].map(([action, label]) => html`<form method="post" action="/admin/users/${u.id}/${action}">${token(session)}<button>${label}</button></form>`)}</td></tr>`)}</tbody></table>
<h2>Add a user</h2><form method="post" action="/admin/users" class="narrow">${token(session)}${input("name", "Name", "", 'required maxlength="120"')}${input("email", "Email", "", 'type="email" required maxlength="200"')}
${choice("role", "Role", [["editor", "Editor: projects and messages"], ["admin", "Administrator: everything"]], "editor")}<button class="button">Add</button></form>`);

export const log = (session, rows) => panel(session, "Log", html`<table class="table"><thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">What</th><th scope="col">Item</th></tr></thead><tbody>
${rows.map((r) => html`<tr><td>${when(r.at)}</td><td>${r.name ?? "-"}</td><td>${r.action}</td><td>${r.target}</td></tr>`)}</tbody></table>`);
