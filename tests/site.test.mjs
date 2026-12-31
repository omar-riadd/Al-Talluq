// Checks the finished files in dist/, the way a visitor or a search engine would see them.
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { build } from "../build.mjs";
import { company, services } from "../content/company.mjs";
import { clients, completed, ongoing, projects, regions } from "../content/projects.mjs";
import { html } from "../src/html.mjs";
import { countProjects } from "../src/text.mjs";

const dist = fileURLToPath(new URL("../dist/", import.meta.url));
let pages = [];

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)],
  );
const all = (text, pattern) => [...text.matchAll(pattern)].map((m) => m[1]);
const visible = (page) =>
  page.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

before(() => {
  build();
  pages = walk(dist)
    .filter((f) => f.endsWith("index.html") && f !== join(dist, "index.html"))
    .map((file) => ({ file, name: file.slice(dist.length), html: readFileSync(file, "utf8") }));
});

describe("content", () => {
  test("has the client's 39 completed projects and the two current ones", () => {
    assert.equal(completed.length, 39);
    assert.deepEqual(completed.map((p) => p.n), Array.from({ length: 39 }, (_, i) => i + 1));
    assert.equal(ongoing.length, 2);
  });

  test("every project is complete in both languages and points at real records", () => {
    const ids = new Set();
    for (const p of projects) {
      assert.match(p.id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
      assert.ok(!ids.has(p.id), `duplicate ${p.id}`);
      ids.add(p.id);
      assert.ok(clients[p.client], p.id);
      assert.ok(services.some((s) => s.id === p.service), p.id);
      assert.ok(p.region === null || regions[p.region], p.id);
      for (const pair of [p.title, p.place, p.scope, p.lead, p.stage].filter(Boolean)) {
        assert.match(pair[0], /[\u0600-\u06ff]/, `${p.id}: Arabic missing`);
        assert.match(pair[1], /[A-Za-z0-9]/, `${p.id}: English missing`);
        assert.doesNotMatch(pair[1], /[\u0600-\u06ff]/, `${p.id}: Arabic inside English`);
      }
    }
  });

  test("Arabic counts use the right word", () => {
    assert.equal(countProjects(0, 1), "مشروع واحد");
    assert.equal(countProjects(0, 2), "مشروعان");
    assert.equal(countProjects(0, 3), "3 مشاريع");
    assert.equal(countProjects(0, 12), "12 مشروعاً");
    assert.equal(countProjects(1, 1), "1 project");
  });
});

describe("pages", () => {
  test("Arabic and English have the same pages", () => {
    const of = (lang) => pages.filter((p) => p.name.startsWith(lang)).map((p) => p.name.slice(2)).sort();
    assert.deepEqual(of("ar"), of("en"));
    assert.equal(pages.length, 110);
  });

  test("every link, picture, script and stylesheet exists", () => {
    for (const page of pages) {
      const urls = [
        ...all(page.html, /(?:href|src)="([^"]+)"/g),
        ...all(page.html, /srcset="([^"]+)"/g).flatMap((s) => s.split(", ").map((x) => x.split(" ")[0])),
      ];
      for (const url of urls) {
        if (/^(https?:|mailto:|tel:|#)/.test(url)) continue;
        const target = resolve(dirname(page.file), url.split(/[?#]/)[0]);
        assert.ok(target.startsWith(resolve(dist)), `${page.name}: ${url} leaves the site`);
        const file = existsSync(target) && statSync(target).isDirectory() ? join(target, "index.html") : target;
        assert.ok(existsSync(file), `${page.name}: ${url} is missing`);
      }
    }
  });

  test("each page has one h1, a title of its own, a description and both languages", () => {
    const titles = new Map();
    for (const { name, html: page } of pages) {
      assert.equal(all(page, /<(h1)[ >]/g).length, 1, name);
      const [title] = all(page, /<title>([^<]+)<\/title>/g);
      const lang = name.slice(0, 2);
      assert.ok(!titles.has(lang + title) || /parthenium/.test(name), `${name} repeats "${title}"`);
      titles.set(lang + title, name);
      assert.ok(all(page, /name="description" content="([^"]+)"/g)[0].length > 15, name);
      assert.equal(all(page, /(hreflang="(?:ar|en|x-default)" href="https)/g).length, 3, name);
      assert.match(page, lang === "ar" ? /<html lang="ar" dir="rtl">/ : /<html lang="en" dir="ltr">/);
      JSON.parse(all(page, /ld\+json">([\s\S]*?)<\/script>/g)[0]);
    }
  });

  test("every picture has alt text and a size, every form field a label", () => {
    for (const { name, html: page } of pages) {
      for (const [img] of page.matchAll(/<img [^>]*>/g)) {
        assert.match(img, / alt="/, name);
        assert.match(img, / width="\d+" height="\d+"/, name);
      }
      const main = page.split("<main")[1];
      const fields = all(main, /<(input|select|textarea)[ >]/g).length;
      assert.equal(all(main, /(<label)[ >]/g).length, fields, name);
    }
  });
});

describe("privacy and security", () => {
  test("no money, no personal phone numbers, no other email addresses", () => {
    for (const { name, html: page } of pages) {
      const words = visible(page);
      assert.doesNotMatch(words, /ر\.ع|ريال|\bOMR\b|\bRO\s?\d|\brials?\b/i, `${name}: contract value`);
      const allowedEmails = new Set([company.email, company.itSpecialist.email]);
      for (const mail of words.match(/[\w.+-]+@[\w-]+\.\w+/g) ?? []) assert.ok(allowedEmails.has(mail), `${name}: unexpected email ${mail}`);
      for (const phone of words.match(/(?:\+?968[\s-]?)?\b(?:[79]\d|2[2-6])\d{2}[\s-]?\d{4}\b/g) ?? []) {
        assert.equal(phone.replace(/\D/g, ""), company.phone.replace(/\D/g, ""), name);
      }
    }
  });

  test("AI pictures are always labelled", () => {
    for (const { name, html: page } of pages) {
      const used = all(page, /<img src="[^"]*(illustrations)\//g).length;
      assert.equal(all(page, /class="(tag-illustration)"/g).length, used, name);
      if (used) assert.match(page, /مُولّدة بالذكاء الاصطناعي|AI-generated/, name);
    }
  });

  test("the content policy forbids inline code, and there is none", () => {
    for (const { name, html: page } of pages) {
      const [policy] = all(page, /Content-Security-Policy" content="([^"]+)"/g);
      assert.match(policy, /default-src &#39;none&#39;|default-src 'none'/, name);
      assert.doesNotMatch(policy, /unsafe-|\*/, name);
      assert.doesNotMatch(page, /<style|\sstyle="|\son[a-z]+="|javascript:/i, name);
      for (const [tag] of page.matchAll(/<script[^>]*>/g)) assert.match(tag, / src="|ld\+json/, name);
    }
  });

  test("nothing private is copied into the public folder", () => {
    for (const file of walk(dist)) {
      assert.match(file, /\.(html|css|js|webp|png|woff2|txt|xml)$|\.nojekyll$/, file);
    }
    for (const file of walk(join(dist, "assets")).filter((f) => f.endsWith(".webp"))) {
      const bytes = readFileSync(file);
      for (const chunk of ["EXIF", "XMP "]) assert.ok(!bytes.includes(chunk), `${file} has ${chunk}`);
    }
  });

  test("templates escape whatever is put into them", () => {
    assert.equal(
      html`<p title="${'"><script>'}">${"<b>&'"}</p>`.toString(),
      '<p title="&quot;&gt;&lt;script&gt;">&lt;b&gt;&amp;&#39;</p>',
    );
  });
});

test("the company cover is the first thing on the home page", () => {
  for (const [lang, own, other] of [
    ["ar", "مؤسسة التألق الذهبية", "Al-Ta&#39;lluq Golden"],
    ["en", "Al-Ta&#39;lluq Golden", "مؤسسة التألق الذهبية"],
  ]) {
    const page = readFileSync(join(dist, lang, "index.html"), "utf8");
    const afterBody = page.slice(page.indexOf("<body>") + 6).trimStart();
    assert.ok(afterBody.startsWith('<section class="cover"'), `${lang}: something comes before the cover`);
    const cover = afterBody.slice(0, afterBody.indexOf("</section>"));
    for (const name of [own, other]) assert.ok(cover.includes(name), `${lang}: ${name} is missing`);
    assert.equal(page.match(/<h1/g).length, 1);
  }
  const inner = readFileSync(join(dist, "ar", "about", "index.html"), "utf8");
  assert.ok(!inner.includes('class="cover"'), "the cover belongs on the home page only");
});
