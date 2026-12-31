// Builds the whole site into dist/. No packages needed: node build.mjs
import { cpSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import config from "./site.config.mjs";
import { allPages } from "./src/pages.mjs";

const root = fileURLToPath(new URL("./", import.meta.url));

/** Writes the finished site to `out`. The server passes its own projects and options. */
export function build({ out = join(root, "dist"), projects, clients, privateClients, enquiries = "whatsapp", copyAssets = true } = {}) {
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  if (copyAssets) {
    cpSync(join(root, "assets"), join(out, "assets"), {
      recursive: true,
      dereference: true,
      filter: (path) => !path.endsWith("sizes.json"),
    });
    for (const file of ["site.css", "site.js"]) {
      cpSync(join(root, "src", file), join(out, "assets", file));
    }
  }

  const pages = allPages(projects, { enquiries, clients, privateClients });
  for (const page of pages) {
    const folder = join(out, page.lang, page.path);
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, "index.html"), page.html);
  }

  // The bare address opens the Arabic site
  writeFileSync(
    join(out, "index.html"),
    `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>التألق الذهبية</title><meta http-equiv="refresh" content="0; url=ar/"><link rel="canonical" href="${config.origin}/ar/"><a href="ar/">العربية</a> <a href="en/" lang="en">English</a></html>\n`,
  );
  // GitHub Pages serves 404.html at any depth, so its links must be absolute
  const base = new URL(`${config.origin}/`).pathname;
  writeFileSync(
    join(out, "404.html"),
    `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>الصفحة غير موجودة</title><link rel="stylesheet" href="${base}assets/site.css"></head><body><main class="lost"><h1>الصفحة غير موجودة</h1><p lang="en" dir="ltr">This page does not exist.</p><p><a class="button" href="${base}ar/">الرئيسية</a> <a class="button" href="${base}en/" lang="en">Home</a></p></main></body></html>\n`,
  );
  writeFileSync(join(out, ".nojekyll"), "");
  writeFileSync(
    join(out, "robots.txt"),
    config.allowIndexing
      ? `User-agent: *\nAllow: /\nSitemap: ${config.origin}/sitemap.xml\n`
      : "User-agent: *\nDisallow: /\n",
  );
  const urls = pages.map((p) => `${config.origin}/${p.lang}/${p.path ? `${p.path}/` : ""}`);
  writeFileSync(
    join(out, "sitemap.xml"),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u}</loc></url>`).join("\n")}\n</urlset>\n`,
  );
  return pages.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(`${build()} pages in dist/`);
}
