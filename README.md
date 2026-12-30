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
