import { html, raw } from "./html.mjs";
import { text } from "./text.mjs";
import { LANGS } from "./layout.mjs";

// The opening screen, after the cover of the client's own company profile. Both languages show on
// both versions, like the original; only the order and the sizes change.

const ICONS = {
  quality: '<path d="M12 3l7 2.6v5.2c0 4.6-2.9 8-7 10.2-4.1-2.2-7-5.6-7-10.2V5.6z"/><path d="M8.8 12l2.3 2.3 4.2-4.5"/>',
  safety: '<path d="M3 17.5h18M5 14.5a7 7 0 0 1 14 0zM10 7.8V12m4-4.2V12M10 6.5h4"/>',
  commitment: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7v5.3l3.3 1.9"/>',
  progress: '<path d="M3 20h18M6 20v-6m4 6V9m4 11v-8m4 8V7M13.5 6.5L18 3m0 0h-3.4M18 3v3.4"/>',
};

const VALUES = [
  ["quality", ["الجودة", "Quality"]],
  ["safety", ["السلامة", "Safety"]],
  ["commitment", ["الالتزام", "Commitment"]],
  ["progress", ["التطوّر", "Progress"]],
];

const NAME = [
  ["مؤسسة التألق الذهبية", "للتجارة والمقاولات"],
  ["Al-Ta'lluq Golden", "Trading & Contracting Est."],
];

export function cover(page) {
  const { t, lang, link, up, asset } = page;
  const other = 1 - lang;
  const inOther = raw(` lang="${LANGS[other]}" dir="${other === 0 ? "rtl" : "ltr"}"`);
  const [name, kind] = NAME[lang];
  const [otherName, otherKind] = NAME[other];
  return html`<section class="cover" aria-label="${t(["الواجهة", "Cover"])}">
  <img class="cover-art" src="${asset("cover-929.webp")}" srcset="${asset("cover-560.webp")} 560w, ${asset("cover-929.webp")} 929w" sizes="(min-width: 700px) 55vw, 100vw" width="929" height="1827" alt="" fetchpriority="high">
  <div class="cover-text">
    <div class="cover-brand">
      <img src="${asset("logo.webp")}" alt="" width="72" height="72">
      <p>${t(["منذ عام 2000", "Since 2000"])}<span${inOther}>${["منذ عام 2000", "Since 2000"][other]}</span></p>
    </div>
    <p class="cover-place">${t(["صلالة · سلطنة عُمان", "Salalah · Sultanate of Oman"])}</p>
    <h1>${name} <span>${kind}</span></h1>
    <p class="cover-other"${inOther}>${otherName} <span>${otherKind}</span></p>
    <p class="cover-line">${lang === 0 ? html`نبني اليوم <em>أساسات</em> الغد` : html`Building the <em>foundations</em> of tomorrow`}</p>
    <p class="buttons">
      <a class="button" href="${link("projects")}">${t(["استعرض المشاريع", "See the projects"])}</a>
      <a class="button line" href="${link("contact")}">${t(text.quote)}</a>
      <a class="cover-lang" href="${up}${LANGS[other]}/" lang="${LANGS[other]}" hreflang="${LANGS[other]}">${t(text.otherLanguage)}</a>
    </p>
    <ul class="cover-values">${VALUES.map(
      ([icon, label]) => html`<li>${raw(`<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon]}</svg>`)}<p>${t(label)}<span${inOther}>${label[other]}</span></p></li>`,
    )}</ul>
  </div>
</section>`;
}
