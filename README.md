# Al-Ta'lluq Golden: company website

Arabic and English website of Al-Ta'lluq Golden Trading & Contracting Est., Salalah, Oman.

**Live:** https://lumidren.github.io/al-talluq/

- 41 projects: 39 completed and 2 under construction, with search and filters
- Site diaries of both current projects, made from dated photos taken on site
- Works without JavaScript, no cookies, no trackers, no outside requests

## Run it

Needs Node 24. There are no packages to install.

```
node build.mjs     # writes the finished site to dist/
npm test           # checks links, languages, labels and privacy
```

## Where things are

| Folder | What it holds |
|---|---|
| `content/` | Projects, services and company texts, Arabic and English side by side |
| `src/` | Page templates, stylesheet and the small browser script |
| `assets/` | Fonts, logo and photos |
| `tools/photos.py` | Prepares the client's photos: crops, blurs plates and faces, removes metadata |
| `tests/` | Checks on the finished site |

## Rules

- Contract values, letter numbers, documents and names of people never go into this repository.
- Facts come from the client's own documents. If something is unknown, it stays out.
- AI-made pictures always carry the label "Illustration". Photos of the current projects are real.

## The server version

GitHub Pages can only show finished files. For a live contact form and an admin panel, run the same
website from its own server. It uses one SQLite file and, again, no packages.

```
ADMIN_EMAIL=you@example.com npm start     # first start: prints a temporary password
```

Then open `http://localhost:8080/admin`. The first sign-in asks for a new password and sets up a
6-digit code (2FA), which every account needs.

- **Projects:** add, edit or hide. The public pages rebuild on save; if that fails, nothing changes.
- **Messages:** requests from the contact form, with status, notes, CSV export and permanent deletion.
- **Users and log:** administrators only. Editors handle projects and messages.

| Setting | Meaning |
|---|---|
| `DATA_DIR` | Folder for the database and its key (default `data/`). Never commit or share it. |
| `PORT` | Default `8080`. Listens on this computer only; put a proxy or tunnel in front. |
| `ORIGIN` | The public address, for example `https://example.com` |
| `PROXY_HEADER` | The header in which your proxy puts the visitor's address, for example `cf-connecting-ip` |

Backups are encrypted with your password:

```
BACKUP_PASSWORD='a long password' node server/backup.mjs save data backups/today.bin
BACKUP_PASSWORD='a long password' node server/backup.mjs restore backups/today.bin new-data data/erased.txt
```

`erased.txt` lists messages deleted for good, so an old backup cannot bring them back.

## Tests

`npm test` runs 79 checks in about 8 seconds.

| Suite | What it covers |
|---|---|
| `site` | Links, both languages, alt texts, labels, no contract values or personal data |
| `database` | Rules inside the database, upgrades, crashes, parallel writers, backup and restore |
| `security` | Password and code guessing, sessions, roles, forged forms, SQL and script injection, file access, deletion |
| `engineering` | Publishing, editing conflicts, 200 messages at once, load, random input, slow visitors, restarts |

`node tests/sabotage.mjs` breaks 35 protections one at a time and checks that a test notices each one.
