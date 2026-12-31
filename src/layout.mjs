import { readFileSync, existsSync } from "node:fs";
import config from "../site.config.mjs";
import { company } from "../content/company.mjs";
import { html, raw } from "./html.mjs";
import { text } from "./text.mjs";

export const LANGS = ["ar", "en"];
const root = new URL("../", import.meta.url);
const photoSizes = JSON.parse(readFileSync(new URL("assets/photos/sizes.json", root), "utf8"));

/** Everything a template needs to know about the page it is on. */
export function pageContext(lang, path) {
  const depth = path === "" ? 1 : path.split("/").length + 1;
  const up = "../".repeat(depth);
  const code = LANGS[lang];
  return {
    lang,
    code,
    path,
    up,
    t: (pair) => pair[lang],
    link: (to) => `${up}${code}/${to ? `${to}/` : ""}`,
    asset: (file) => `${up}assets/${file}`,
  };
}

const NAV = [
  ["", text.nav.home],
  ["about", text.nav.about],
  ["services", text.nav.services],
  ["projects", text.nav.projects],
  ["clients", text.nav.clients],
  ["gallery", text.nav.gallery],
  ["contact", text.nav.contact],
];

export const whatsappUrl = `https://wa.me/${company.phone.replace(/\D/g, "")}`;
export const telUrl = `tel:${company.phone.replace(/\s/g, "")}`;

function icon(name) {
  const paths = {
    menu: "M4 7h16M4 12h16M4 17h16",
    close: "M6 6l12 12M18 6L6 18",
  };
  return raw(
    `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="${paths[name]}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
  );
}

function header(page) {
  const { t, link, path, lang } = page;
  const links = NAV.map(([to, label]) => {
    const current = to === "" ? path === "" : path === to || path.startsWith(`${to}/`);
    return html`<li><a href="${link(to)}"${raw(current ? ' aria-current="page"' : "")}>${t(label)}</a></li>`;
  });
  const other = LANGS[1 - lang];
  return html`<a class="skip" href="#main">${t(text.skip)}</a>
<header class="top">
  <div class="wrap top-row">
    <a class="brand" href="${link("")}">
      <img src="${page.asset("logo-mark.webp")}" alt="" width="42" height="44">
      <span>${t(company.name)}</span>
    </a>
    <nav class="nav" aria-label="${t(text.menu)}"><ul>${links}</ul></nav>
    <a class="lang" href="${page.up}${other}/${path ? `${path}/` : ""}" lang="${other}" hreflang="${other}" aria-label="${text.otherLanguageLabel[lang]}">${t(text.otherLanguage)}</a>
    <button class="menu-open" type="button" aria-haspopup="dialog" aria-label="${t(text.menu)}">${icon("menu")}</button>
  </div>
  <dialog class="drawer" aria-label="${t(text.menu)}">
    <button class="menu-close" type="button" aria-label="${t(text.close)}">${icon("close")}</button>
    <ul>${links}</ul>
  </dialog>
</header>`;
}

function footer(page) {
  const { t, link } = page;
  return html`<footer class="foot">
  <div class="wrap foot-grid">
    <div>
      <p class="foot-name">${t(company.name)}</p>
      <p>${t(company.address)}</p>
      <p>${t(["ص.ب", "P.O. Box"])} ${company.poBox}${t(["، ", ", "])}${t(["الرمز البريدي", "P.C."])} ${company.postalCode}</p>
    </div>
    <ul>
      <li><a href="${telUrl}" dir="ltr">${company.phone}</a></li>
      <li><a href="mailto:${company.email}">${company.email}</a></li>
      <li><a href="${whatsappUrl}">${t(text.whatsapp)}</a></li>
    </ul>
    <ul>
      <li>${t(["السجل التجاري", "C.R."])}: <span dir="ltr">${company.cr}</span></li>
      <li>${t(["الرقم الضريبي", "VAT"])}: <span dir="ltr">${company.vat}</span></li>
      <li><a href="${link("privacy")}">${t(["الخصوصية", "Privacy"])}</a></li>
    </ul>
  </div>
  <div class="foot-credit"><div class="wrap">${t(company.itSpecialist.role)}: ${t(company.itSpecialist.name)} · <a href="mailto:${company.itSpecialist.email}" dir="ltr">${company.itSpecialist.email}</a></div></div>
</footer>`;
}

function structuredData(page) {
  const data = {
    "@context": "https://schema.org",
    "@type": "GeneralContractor",
    name: page.t(company.name),
    url: `${config.origin}/${page.code}/`,
    logo: `${config.origin}/assets/logo.webp`,
    telephone: company.phone,
    email: company.email,
    address: {
      "@type": "PostalAddress",
      streetAddress: page.t(company.address),
      postOfficeBoxNumber: company.poBox,
      postalCode: company.postalCode,
      addressCountry: "OM",
    },
  };
  return raw(JSON.stringify(data).replace(/</g, "\\u003c"));
}

// Everything is served from this site. The form may only go to WhatsApp or back to this site.
export const CSP =
  "default-src 'none'; img-src 'self' data:; style-src 'self'; script-src 'self'; font-src 'self'; " +
  "connect-src 'self'; form-action 'self' https://wa.me; base-uri 'none'";

export function layout(page, { title, description, body, image, cover = "" }) {
  const { t, code, lang } = page;
  const fullTitle = page.path === "" ? t(company.name) : `${title} | ${t(company.short)}`;
  const url = (l) => `${config.origin}/${l}/${page.path ? `${page.path}/` : ""}`;
  return html`<!doctype html>
<html lang="${code}" dir="${lang === 0 ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<title>${fullTitle}</title>
<meta name="description" content="${description}">
${config.allowIndexing ? "" : raw('<meta name="robots" content="noindex, nofollow">')}
<link rel="canonical" href="${url(code)}">
<link rel="alternate" hreflang="ar" href="${url("ar")}">
<link rel="alternate" hreflang="en" href="${url("en")}">
<link rel="alternate" hreflang="x-default" href="${url("ar")}">
<meta property="og:type" content="website">
<meta property="og:title" content="${fullTitle}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${url(code)}">
<meta property="og:image" content="${config.origin}/assets/${image ?? "photos/sadah-frame-960.webp"}">
<meta name="theme-color" content="#142d49">
<link rel="icon" href="${page.asset("icon.png")}">
<link rel="preload" href="${page.asset(`fonts/alexandria-${lang === 0 ? "arabic" : "latin"}.woff2`)}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${page.asset("site.css")}">
<script type="application/ld+json">${structuredData(page)}</script>
<script src="${page.asset("site.js")}" defer></script>
</head>
<body>
${cover}
${header(page)}
<main id="main">${body}</main>
${footer(page)}
</body>
</html>
`;
}

/** A real site photo, in every size we have. */
export function photo(page, name, alt, { sizes = "100vw", eager = false, className = "" } = {}) {
  const info = photoSizes[name];
  if (!info) throw new Error(`Unknown photo: ${name}`);
  const src = (w) => page.asset(`photos/${name}-${w}.webp`);
  const small = info.widths[Math.min(1, info.widths.length - 1)];
  return html`<img class="${className}" src="${src(small)}" srcset="${info.widths.map((w) => `${src(w)} ${w}w`).join(", ")}" sizes="${sizes}" width="${info.w}" height="${info.h}" alt="${alt}"${raw(eager ? ' fetchpriority="high"' : ' loading="lazy"')} decoding="async">`;
}

export const largestPhoto = (page, name) =>
  page.asset(`photos/${name}-${photoSizes[name].widths.at(-1)}.webp`);

export function hasIllustration(id) {
  return existsSync(new URL(`assets/illustrations/${id}-960.webp`, root));
}

/** The line drawing used while a completed project has no picture. One per service. */
const DRAWINGS = {
  buildings: '<path d="M90 240V90h110v150M200 240V140h80v100"/><path class="thin" d="M115 120h25M115 155h25M160 120h20M160 155h20M225 170h30"/>',
  neighbourhoods: '<path d="M70 240v-80l45-35 45 35v80M170 240v-60l40-32 40 32v60"/><path class="thin" d="M280 240v-50m-16 0a16 22 0 1 1 32 0z"/>',
  roads: '<path d="M60 250 150 110h100l90 140"/><path class="thin" d="M200 125v20m0 20v25m0 25v28"/>',
  infrastructure: '<path d="M50 175h130a25 25 0 0 1 25 25v50M50 125h155a75 75 0 0 1 75 75v50"/><path class="thin" d="M110 115v70M205 240h75"/>',
  landscaping: '<path d="M140 240v-90m-45 0a45 45 0 1 1 90 0 45 45 0 0 1-90 0M260 240v-55m-28 0a28 28 0 1 1 56 0 28 28 0 0 1-56 0"/>',
  supplies: '<path d="M60 215V120h150v95M210 215v-65h50l35 35v30z"/><circle cx="110" cy="222" r="17"/><circle cx="250" cy="222" r="17"/>',
};

export function drawing(service) {
  return raw(
    `<svg class="drawing" viewBox="0 0 400 300" aria-hidden="true"><path class="grid" d="M0 75h400M0 150h400M0 225h400M100 0v300M200 0v300M300 0v300"/><g>${DRAWINGS[service]}<path d="M40 250h320"/></g></svg>`,
  );
}
