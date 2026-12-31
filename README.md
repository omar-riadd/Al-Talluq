# Al-Ta'lluq Golden website

Arabic and English website of Al-Ta'lluq Golden Trading & Contracting Est., Salalah, Oman, with an
optional server that adds a contact inbox and an admin panel.

Plain Node.js 24. **No npm packages, no build tools, no database to install.**

- [Quick start](#quick-start)
- [How it works](#how-it-works)
- [Project layout](#project-layout)
- [Common changes](#common-changes)
- [Publishing the static site](#publishing-the-static-site)
- [Running the server](#running-the-server)
- [Security](#security)
- [Database](#database)
- [Backup and restore](#backup-and-restore)
- [Tests](#tests)
- [Content rules](#content-rules)
- [Known limits](#known-limits)

## Quick start

```bash
node --version       # needs 24 or newer
npm test             # 105 tests, about 10 seconds
node build.mjs       # writes the static site to dist/
ADMIN_EMAIL=you@example.com npm start    # site and admin panel on http://localhost:8080
```

In PowerShell, set the variable first: `$env:ADMIN_EMAIL = "you@example.com"; npm start`

There is no `npm install` step. The first start prints a temporary admin password **once**.

## How it works

The same templates produce the site in two ways:

```mermaid
flowchart LR
  C[content/*.mjs] --> T[src/ templates]
  T --> B[build.mjs]
  B -->|static| D[docs/ on GitHub Pages]
  C -->|first start only| DB[(SQLite)]
  DB --> S[server/app.mjs]
  S -->|on start and on every save| B
  B -->|server| P[data/site/ version folder]
  P --> V[Visitors]
  F[Contact form] --> S
  A[Admin panel] --> S
```

| | Static site | Server |
|---|---|---|
| Hosting | Any file host, such as GitHub Pages | Any machine with Node 24 |
| Projects come from | `content/projects.mjs` | SQLite, filled from `content/` on the first start |
| Contact form | Opens WhatsApp with the message ready | Saves to the inbox |
| Admin panel | No | Yes, at `/admin` |

Design decisions worth knowing before you change something:

- **Pages are built ahead, not per request.** The server only sends files, so visitors never wait
  for the database.
- **Publishing is all or nothing.** Each build goes into a new folder. The server switches to it
  only after the build succeeds; if it fails, the database change is rolled back too.
- **Everything is escaped by default.** `src/html.mjs` is a tagged template that escapes every value.
  `raw()` is the only way around it, so review each use of it.
- **It works without JavaScript.** `src/site.js` only adds the phone menu, filters, photo viewer and
  a tidier WhatsApp message.
- **One stylesheet for both directions.** The CSS uses logical properties (`inline-start`, not
  `left`) wherever Arabic and English should mirror.

## Project layout

| Path | What it holds |
|---|---|
| `content/projects.mjs` | Projects, clients and governorates |
| `content/company.mjs` | Company facts, services, credentials |
| `src/pages.mjs` | One function per page, and the list of routes (`allPages`) |
| `src/layout.mjs` | Shared page frame, header, footer, photo helpers, content policy |
| `src/cover.mjs` | The opening screen of the home page |
| `src/html.mjs`, `src/text.mjs` | Escaping template tag; shared labels and Arabic plurals |
| `src/site.css`, `src/site.js` | Website styles and browser script |
| `src/admin.css`, `src/admin.js` | Panel styles; makes photos smaller before upload |
| `server/main.mjs` | Start command and settings |
| `server/app.mjs` | Routes, sign-in, publishing, file serving |
| `server/db.mjs` | Migrations, transactions, limits, audit log |
| `server/security.mjs` | Passwords, 2FA codes, encryption, visitor keys, CSV escaping |
| `server/views.mjs`, `server/arabic.mjs` | Admin panel HTML, and its Arabic texts |
| `server/photos.mjs` | Checks uploaded photos and removes hidden data |
| `server/mail.mjs`, `server/jobs.mjs` | Encrypted SMTP client; email alerts and daily backups |
| `server/backup.mjs` | Encrypted backup and restore |
| `tests/` | Five test suites and the sabotage check |
| `tools/` | Publishing script and picture preparation (Python with Pillow) |
| `docs/` | **Generated.** The published static site. Never edit it by hand |
| `dist/`, `data/` | Local build output and server data. Both are ignored by git |

## Common changes

Every text is a pair: `["Arabic", "English"]`. The tests fail if one side is missing.

**Add a completed project:** add an entry to `content/projects.mjs`. The fields:

| Field | Required | Notes |
|---|---|---|
| `id` | yes | Web address: small letters, digits and dashes. Do not change it later |
| `status` | yes | `completed` or `ongoing` |
| `client`, `service` | yes | Keys from `clients` and from `services` in `company.mjs` |
| `region` | yes | A key from `regions`, or `null` if unknown |
| `title` | yes | Arabic and English pair |
| `year`, `place`, `scope` | no | Only when a client document states them |

A test pins the client's approved list at 39 completed and 2 ongoing projects. Update that test when
the approved list changes.

**Change a text or phone number:** `content/company.mjs`. **Add a page:** write a function in
`src/pages.mjs` and add it to the routes in `allPages`. **Change the domain:** `site.config.mjs`.

**Add a text to the panel:** write it in English in the code and add its Arabic to
`server/arabic.mjs`. A test fails if you forget.

> Once the server has a database, it no longer reads project texts from `content/`. Edit those in the
> panel. Site diaries always come from `content/` and `assets/`. Photos can come from both places.

## Publishing the static site

```bash
bash tools/publish.sh
```

It runs the tests, builds, copies `dist/` to `docs/`, commits and pushes `main`. GitHub Pages must be
set to **Deploy from a branch**, `main`, `/docs`.

Push all your commits together. If you push again while a Pages build is waiting, GitHub cancels the
older build and shows a red X on that commit, even though nothing failed.

Search engines are blocked until the client approves the texts. To open the site to them, set
`allowIndexing: true` in `site.config.mjs` and publish again.

## Running the server

| Setting | Default | Meaning |
|---|---|---|
| `ADMIN_EMAIL` | none | Creates the first administrator when there are no users |
| `ORIGIN` | `http://localhost:8080` | Public address. Forms sent from any other address are refused |
| `PORT` | `8080` | Listens on `127.0.0.1` only, so put a proxy or tunnel in front |
| `DATA_DIR` | `data/` | Database, encryption key and built pages. Never commit or share it |
| `PROXY_HEADER` | none | Header with the visitor's address, such as `cf-connecting-ip` |
| `BACKUP_DIR`, `BACKUP_PASSWORD` | none | An encrypted backup every day. Use a folder on another disk |
| `SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD` | none | The mail account that sends alerts |
| `SMTP_PORT` | `465` | `465` for direct TLS. Any other port must offer STARTTLS |
| `NOTIFY_EMAIL` | none | Who gets the alerts. Separate several addresses with commas |
| `MAIL_FROM` | `SMTP_USER` | Sender address, if it differs from the account name |

Keep passwords in the service manager's settings or an environment file outside this folder, never in
git.

### The panel

Arabic by default, with a switch to English on every page.

- **Projects:** add, edit, show or hide. The public pages rebuild on every save.
- **Photos:** up to 40 per project. The browser makes them smaller; the server checks them and removes
  location and camera data. A real main photo replaces the AI illustration and its label.
- **Clients:** add and rename. Only those marked as government bodies count in the home page figure.
- **Messages:** status, notes, CSV export and permanent deletion.
- **Users and log:** administrators only.
- **Overview:** also shows whether email alerts and backups work.

Alert emails say how many new messages there are and link to the panel. They never contain the
visitor's details. At most one is sent every 5 minutes, and a failed one is tried again.
For a real deployment:

1. Put an HTTPS proxy or tunnel in front, and set `ORIGIN` to the public `https://` address.
2. Set `PROXY_HEADER` only if the proxy **always overwrites** that header. Otherwise visitors can
   fake their address and avoid the limits. Without it, all visitors behind the proxy share one limit.
3. Keep `DATA_DIR` on a local disk, readable only by the account that runs the server.
4. Run it under a service manager that restarts it. It closes cleanly on `SIGTERM`.
5. Point monitoring at `GET /health`. It returns `200 ok` only when the database answers.
6. Set `BACKUP_DIR` and `BACKUP_PASSWORD`, and copy that folder to another machine.

### Routes

| Route | Access |
|---|---|
| `GET /ar/…`, `/en/…`, `/assets/…` | Public |
| `GET /photos/<id>-small.jpg`, `-large.jpg` | Public, only for shown projects |
| `GET /health` | Public |
| `POST /api/inquiries` | Public, same origin only, 5 per visitor per 15 minutes |
| `/admin/login`, `/admin/code`, `/admin/enrol`, `/admin/password` | Sign-in steps |
| `/admin/projects`, `/admin/clients`, `/admin/messages` | Editors and administrators |
| `/admin/messages/export`, `/admin/messages/<id>/erase` | Administrators |
| `/admin/users`, `/admin/log` | Administrators |

## Security

| Risk | What the code does |
|---|---|
| Stolen or guessed passwords | scrypt (N=32768, r=8, p=1), at least 12 characters, and a 6-digit code (TOTP) for **every** account |
| Guessing | Per 15 minutes: 10 sign-ins per visitor, 50 per account, 5 codes per account. An IPv6 /64 counts as one visitor |
| Code reuse | Each code works once |
| Finding valid emails | The same answer and the same work for known and unknown emails |
| Stolen sessions | Random token, stored only as a hash, replaced at every sign-in step, 8-hour limit; `__Host-` cookie with `HttpOnly`, `Secure` and `SameSite=Strict` |
| Forged forms | `Origin` and `Sec-Fetch-Site` checks on every form, plus a token in the panel |
| Script injection | Escaping by default, and a content policy with no inline code |
| SQL injection | Prepared statements for every value |
| Reading private files | Only the built pages and `assets/` are served, and only known file types |
| Dangerous uploads | Signed-in users only, 3 MB limit. The server rebuilds each JPEG from its picture data and refuses anything else |
| Stolen mail password | Sent only over TLS, after the mail server's certificate has been checked |
| Leaked database | 2FA keys are encrypted with AES-256-GCM; the key is in `data/secret.key`, outside the database |
| Hidden changes | The audit log refuses edits and deletions through database triggers |
| Spreadsheet formulas | Exported cells that start like a formula are neutralised |

Contact messages contain personal data. They need the sender's agreement, and an administrator can
erase them for good. `secure_delete` overwrites the erased data in the database file.

Report a security problem to the repository owner privately, not in a public issue.

## Database

One SQLite file, `data/site.db`, through Node's built-in `node:sqlite`. It uses WAL mode, full sync,
foreign keys and `STRICT` tables.

| Table | Purpose |
|---|---|
| `projects` | Project texts. `version` stops two editors from overwriting each other |
| `clients` | Client names in both languages |
| `photos` | Uploaded photos in two sizes, with their descriptions |
| `inquiries` | Contact messages with status and notes |
| `users`, `sessions` | Accounts and sign-ins |
| `limits` | Attempt counters |
| `jobs` | When alerts and backups last worked or failed |
| `audit` | Who did what and when. Can only grow |

**Changing the structure:** add a new entry at the end of `MIGRATIONS` in `server/db.mjs`. Never edit
an old one. Each upgrade runs in a transaction on the next start, and an older program refuses to
open a newer database.

## Backup and restore

With `BACKUP_DIR` set, the server saves a copy every day, restores it once to prove that it works, and
keeps the newest 14. By hand:

```bash
export BACKUP_PASSWORD='at least 12 characters'
node server/backup.mjs save data backups/today.bin
node server/backup.mjs check backups/today.bin
node server/backup.mjs restore backups/today.bin new-data data/erased.txt
```

- Safe to run while the server is running.
- The file holds the database and its key, encrypted with your password. **Without the password it
  cannot be opened.**
- `erased.txt` lists messages that were erased for good, so an old backup cannot bring them back.
  Keep the newest copy of it together with your backups.
- Restore only writes into a folder without a database, and signs everyone out.

## Tests

```bash
npm test                                # everything
node --test tests/security.test.mjs     # one suite
node tests/sabotage.mjs                 # proves the tests notice broken protections, about 1 minute
```

| Suite | What it covers |
|---|---|
| `site` | Links, both languages, alt texts, labels, no contract values or personal data |
| `database` | Rules inside the database, upgrades, crashes, parallel writers, backup and restore |
| `security` | Guessing, sessions, roles, forged forms, injection, file access, erasing |
| `panel` | Arabic, photos, clients, email alerts, automatic backups, and attacks on them |
| `engineering` | Publishing, editing conflicts, load, random input, slow visitors, restarts |

The server tests start the real server on a free port with a temporary database, so nothing is mocked
and your own `data/` is never touched.

`sabotage.mjs` removes 48 protections one at a time in a temporary copy and expects a test to fail
each time. If you change a protected line, update its entry there. If you add a protection, add an
entry.

## Content rules

- **Never commit** contract values, letter numbers, ID numbers, client documents, or names and faces
  of people. This also applies to commit history: deleting a file later does not remove it.
- Facts come from the client's own documents. If something is unknown, leave it out.
- AI-made pictures always show the label "صورة توضيحية / Illustration". A test enforces it. The two
  ongoing projects use only real photos.
- `tools/photos.py` crops camera stamps, blurs plates and faces, and removes metadata. Look at every
  photo yourself before adding it.

## Known limits

- The server has not been deployed to a real host yet.
- Site diaries, services and company texts are changed in the code, not in the panel.
- Email alerts were tested against a test mail server, not yet with a real mail account.
- The whole backup is held in memory while it is made. Keep the database under about 300 MB, which is
  several hundred photos.
- One server process per `DATA_DIR`. Attempt limits and published folders are not shared between machines.
- Checked in Chromium only. Safari and Firefox still need a check on real devices.
