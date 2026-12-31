import { about, company, credentials, services } from "../content/company.mjs";
import { clients as contentClients, projects as contentProjects, regions } from "../content/projects.mjs";
import { cover } from "./cover.mjs";
import { html, raw } from "./html.mjs";
import {
  drawing,
  hasIllustration,
  largestPhoto,
  layout,
  pageContext,
  photo,
  telUrl,
  whatsappUrl,
} from "./layout.mjs";
import { countProjects, formatDate, text } from "./text.mjs";

const serviceById = Object.fromEntries(services.map((s) => [s.id, s]));

// What the pages show. Set once at the start of every build by load().
let projects, ongoing, completed, clients, usedClients, governmentClients, usedRegions, years, options;

function load(list, buildOptions) {
  options = buildOptions;
  projects = list;
  ongoing = list.filter((p) => p.status === "ongoing");
  completed = list.filter((p) => p.status === "completed");
  clients = buildOptions.clients ?? contentClients;
  usedClients = Object.keys(clients).filter((id) => list.some((p) => p.client === id));
  governmentClients = usedClients.filter((id) => !buildOptions.privateClients?.includes(id));
  usedRegions = Object.keys(regions).filter((id) => list.some((p) => p.region === id));
  years = [...new Set(list.map((p) => p.year).filter(Boolean))].sort((a, b) => b - a);
}

// ---------------------------------------------------------------- shared pieces

const banner = (page, title, lead, eyebrow) => html`<section class="banner"><div class="wrap">
${eyebrow ? html`<p class="eyebrow">${eyebrow}</p>` : ""}
<h1>${title}</h1>${lead ? html`<p class="lead">${lead}</p>` : ""}
</div></section>`;

const where = (page, p) => p.place?.[page.lang] ?? (p.region ? regions[p.region][page.lang] : null);

/** A photo uploaded in the admin panel. The server sends these from its database. */
function uploadedPhoto(page, f, { sizes, eager = false, alt = page.t(f.alt) }) {
  const src = (size) => `${page.up}photos/${f.id}-${size}.jpg`;
  return html`<img src="${src("small")}" srcset="${src("small")} ${f.smallWidth}w, ${src("large")} ${f.width}w" sizes="${sizes}" width="${f.width}" height="${f.height}" alt="${alt}"${raw(eager ? ' fetchpriority="high"' : ' loading="lazy"')} decoding="async">`;
}

const uploadButton = (page, f, sizes) => html`<a class="zoom" href="${page.up}photos/${f.id}-large.jpg" data-zoom>${uploadedPhoto(page, f, { sizes })}</a>`;
const mainUpload = (p) => p.uploads?.find((f) => f.cover);
/** Only then does a page need the note that explains the AI pictures. */
const showsIllustration = (p) => !mainUpload(p) && !p.cover && hasIllustration(p.id);

/** Real photo, labelled illustration, or line drawing: whichever the project has. */
function projectPicture(page, p, sizes, eager = false) {
  const { t } = page;
  if (mainUpload(p)) return uploadedPhoto(page, mainUpload(p), { sizes, eager });
  if (p.cover) return photo(page, p.cover, t(p.title), { sizes, eager });
  if (hasIllustration(p.id)) {
    const src = (w) => page.asset(`illustrations/${p.id}-${w}.webp`);
    return html`<img src="${src(960)}" srcset="${src(480)} 480w, ${src(960)} 960w" sizes="${sizes}" width="960" height="720" alt="${t(text.illustration)}: ${t(serviceById[p.service].title)}"${raw(eager ? ' fetchpriority="high"' : ' loading="lazy"')} decoding="async"><span class="tag-illustration">${t(text.illustration)}</span>`;
  }
  return drawing(p.service);
}

function projectCard(page, p, level = 3) {
  const { t } = page;
  const heading = raw(`h${level}`);
  const place = where(page, p);
  return html`<li class="card" data-project data-status="${p.status}" data-service="${p.service}" data-region="${p.region ?? ""}" data-client="${p.client}" data-year="${p.year ?? ""}">
  <div class="card-picture">${projectPicture(page, p, "(min-width: 1000px) 400px, (min-width: 640px) 50vw, 100vw")}</div>
  <div class="card-text">
    <p class="card-client">${t(clients[p.client])}</p>
    <${heading}><a href="${page.link(`projects/${p.id}`)}">${t(p.title)}</a></${heading}>
    <p class="card-meta">${[t(text.status[p.status]), place, p.year].filter(Boolean).join(page.lang ? " · " : " · ")}</p>
  </div>
</li>`;
}

const callToAction = (page) => {
  const { t } = page;
  return html`<section class="cta"><div class="wrap cta-row">
  <div><h2>${t(["عندك مشروع؟ لنتحدث.", "Have a project? Let's talk."])}</h2>
  <p>${t(["أرسل لنا نوع العمل والموقع، ونرد عليك بعرض سعر.", "Tell us the type of work and where it is, and we will reply with a quote."])}</p></div>
  <p class="buttons"><a class="button" href="${page.link("contact")}">${t(text.quote)}</a><a class="button line" href="${telUrl}">${t(text.call)}</a></p>
</div></section>`;
};

// ---------------------------------------------------------------- pages

function home(page) {
  const { t, link, lang } = page;
  const featuredIds = [
    "zakhar-school",
    "sur-fishing-port-walkway",
    "raysut-fish-market",
    "sohar-planting-zone-d",
    "zawiyah-stormwater",
    "green-belt-taqah",
  ];
  const featured = featuredIds.map((id) => completed.find((p) => p.id === id)).filter(Boolean);
  const stats = [
    [completed.length, ["مشروعاً منتهياً", "completed projects"]],
    [ongoing.length, ["قيد التنفيذ الآن", "under construction now"]],
    [governmentClients.length, ["جهة حكومية", "government clients"]],
    [usedRegions.length, ["محافظات في السلطنة", "governorates in Oman"]],
  ];
  return {
    title: t(company.name),
    description: t(company.tagline),
    cover: cover(page),
    body: html`<section class="stats" aria-label="${t(["أرقام المؤسسة", "Key figures"])}"><div class="wrap"><dl>
${stats.map(([n, label]) => html`<div><dt>${t(label)}</dt><dd>${n}</dd></div>`)}
</dl></div></section>

${ongoing.length ? html`<section class="block"><div class="wrap">
  <h2>${t(["نبني الآن", "Being built right now"])}</h2>
  ${ongoing.map(
    (p) => html`<article class="now">
    <a class="now-photo" href="${link(`projects/${p.id}`)}" tabindex="-1" aria-hidden="true">${mainUpload(p) ? uploadedPhoto(page, mainUpload(p), { sizes: "(min-width: 900px) 640px, 100vw", alt: "" }) : p.cover ? photo(page, p.homePhoto ?? p.cover, "", { sizes: "(min-width: 900px) 640px, 100vw" }) : drawing(p.service)}</a>
    <div>
      <p class="card-client">${t(clients[p.client])}</p>
      <h3><a href="${link(`projects/${p.id}`)}">${t(p.title)}</a></h3>
      ${p.lead ? html`<p>${t(p.lead)}</p>` : ""}
      ${p.stage ? html`<p>${t(p.stage)}</p>` : ""}
      <p><a class="more" href="${link(`projects/${p.id}`)}">${p.steps ? t(["صور من الموقع", "Photos from the site"]) : t(text.details)}</a></p>
    </div>
  </article>`,
  )}
</div></section>` : ""}

<section class="block tinted"><div class="wrap">
  <h2>${t(["ماذا نفعل", "What we do"])}</h2>
  <ul class="service-list">${services.map((s) => {
    const n = projects.filter((p) => p.service === s.id).length;
    return html`<li><h3><a href="${link(`services/${s.id}`)}">${t(s.title)}</a></h3><p>${t(s.lead)}</p><p class="card-meta">${countProjects(lang, n)}</p></li>`;
  })}</ul>
</div></section>

<section class="block"><div class="wrap">
  <div class="head-row"><h2>${t(["من أعمالنا المنتهية", "Completed work"])}</h2><a class="more" href="${link("projects")}">${t(text.allProjects)}</a></div>
  <ul class="cards">${featured.map((p) => projectCard(page, p))}</ul>
  ${featured.some(showsIllustration) ? html`<p class="note">${t(text.illustrationNote)}</p>` : ""}
</div></section>

<section class="block tinted"><div class="wrap">
  <h2>${t(["عملنا مع", "We have worked for"])}</h2>
  <ul class="client-list">${usedClients.map((id) => html`<li>${t(clients[id])}</li>`)}</ul>
</div></section>
${callToAction(page)}`,
  };
}

function aboutPage(page) {
  const { t } = page;
  return {
    title: t(text.nav.about),
    description: t(about.intro[0]),
    body: html`${banner(page, t(text.nav.about), t(about.intro[0]))}
<section class="block"><div class="wrap two">
  <div class="prose"><h2>${t(about.message.title)}</h2>${about.message.body.map((p) => html`<p>${t(p)}</p>`)}</div>
  <div class="prose"><h2>${t(["كيف نعمل", "How we work"])}</h2><p>${t(about.intro[1])}</p>
    <h3>${t(["رؤيتنا", "Our vision"])}</h3><p>${t(about.vision)}</p>
    <h3>${t(["رسالتنا", "Our mission"])}</h3><p>${t(about.mission)}</p></div>
</div></section>
<section class="block tinted"><div class="wrap">
  <h2>${t(["قيمنا", "Our values"])}</h2>
  <dl class="values">${about.values.map(([name, note]) => html`<div><dt>${t(name)}</dt><dd>${t(note)}</dd></div>`)}</dl>
</div></section>
<section class="block"><div class="wrap two">
  <div><h2>${t(["محطات", "Milestones"])}</h2><ol class="timeline">${about.timeline.map(([year, note]) => html`<li><strong>${year}</strong><p>${t(note)}</p></li>`)}</ol></div>
  <div><h2>${t(["الهيكل التنظيمي", "Organisation"])}</h2>
    <div class="org"><p>${t(["المدير العام", "General Manager"])}</p><p>${t(["المدير التنفيذي", "Executive Manager"])}</p>
    <ul>${about.departments.map(([name, people]) => html`<li><strong>${t(name)}</strong><span>${t(people)}</span></li>`)}</ul></div></div>
</div></section>${callToAction(page)}`,
  };
}

function servicesPage(page) {
  const { t, link, lang } = page;
  return {
    title: t(text.nav.services),
    description: t(["خدمات المقاولات والطرق والبنية الأساسية والتشجير والتوريدات.", "Building, roads, infrastructure, landscaping and supply services."]),
    body: html`${banner(page, t(text.nav.services), t(["ستة مجالات عمل، وكل مجال معه المشاريع التي نفذناها فيه.", "Six fields of work, each with the projects we have done in it."]))}
<section class="block"><div class="wrap"><ul class="service-rows">${services.map((s) => {
      const n = projects.filter((p) => p.service === s.id).length;
      return html`<li><div><h2><a href="${link(`services/${s.id}`)}">${t(s.title)}</a></h2><p class="card-meta">${countProjects(lang, n)}</p></div>
      <div><p>${t(s.lead)}</p><ul class="ticks">${s.items.map((i) => html`<li>${t(i)}</li>`)}</ul></div></li>`;
    })}</ul></div></section>${callToAction(page)}`,
  };
}

function servicePage(page, s) {
  const { t, lang } = page;
  const list = projects.filter((p) => p.service === s.id);
  return {
    title: t(s.title),
    description: t(s.lead),
    body: html`${banner(page, t(s.title), t(s.lead), html`<a href="${page.link("services")}">${t(text.nav.services)}</a>`)}
<section class="block"><div class="wrap">
  <ul class="ticks wide">${s.items.map((i) => html`<li>${t(i)}</li>`)}</ul>
  <h2>${countProjects(lang, list.length)}</h2>
  <ul class="cards">${list.map((p) => projectCard(page, p))}</ul>
  ${list.some(showsIllustration) ? html`<p class="note">${t(text.illustrationNote)}</p>` : ""}
</div></section>${callToAction(page)}`,
  };
}

function projectsPage(page) {
  const { t, lang } = page;
  const select = (name, label, options) => html`<label><span>${t(label)}</span><select name="${name}"><option value="">${t(["الكل", "All"])}</option>${options.map(([value, title]) => html`<option value="${value}">${title}</option>`)}</select></label>`;
  return {
    title: t(text.nav.projects),
    description: t(["قائمة مشاريع مؤسسة التألق الذهبية المنتهية والجارية.", "Completed and current projects of Al-Ta'lluq Golden."]),
    body: html`${banner(page, t(text.nav.projects), t([`المنتهية: ${countProjects(0, completed.length)}. قيد التنفيذ الآن: ${countProjects(0, ongoing.length)}.`, `${completed.length} completed, ${ongoing.length} under construction now.`]))}
<section class="block"><div class="wrap">
  <form class="filters" hidden>
    <label class="search"><span>${t(["بحث", "Search"])}</span><input type="search" name="q" placeholder="${t(["اسم المشروع أو المكان أو الجهة", "Project, place or client"])}"></label>
    ${select("status", ["الحالة", "Status"], ["ongoing", "completed"].map((s) => [s, t(text.status[s])]))}
    ${select("service", ["المجال", "Field"], services.map((s) => [s.id, t(s.title)]))}
    ${select("region", ["المحافظة", "Governorate"], usedRegions.map((r) => [r, t(regions[r])]))}
    ${select("client", ["الجهة", "Client"], usedClients.map((c) => [c, t(clients[c])]))}
    ${select("year", ["سنة العقد", "Contract year"], years.map((y) => [y, y]))}
  </form>
  <p class="result" role="status" data-one="${t(["مشروع واحد", "1 project"])}" data-two="${t(["مشروعان", "2 projects"])}" data-few="${t(["{n} مشاريع", "{n} projects"])}" data-many="${t(["{n} مشروعاً", "{n} projects"])}" data-none="${t(["لا توجد مشاريع بهذه الاختيارات. جرّب إزالة أحد الفلاتر.", "No projects match. Try removing a filter."])}">${countProjects(lang, projects.length)}</p>
  <ul class="cards">${projects.map((p) => projectCard(page, p, 2))}</ul>
  ${projects.some(showsIllustration) ? html`<p class="note">${t(text.illustrationNote)}</p>` : ""}
</div></section>${callToAction(page)}`,
  };
}

function facts(page, p) {
  const { t } = page;
  const rows = [
    [["الجهة المالكة", "Client"], t(clients[p.client])],
    [["الحالة", "Status"], t(text.status[p.status])],
    [["المجال", "Field"], html`<a href="${page.link(`services/${p.service}`)}">${t(serviceById[p.service].title)}</a>`],
    [["المحافظة", "Governorate"], p.region && t(regions[p.region])],
    [["المكان", "Place"], p.place && t(p.place)],
    [["سنة العقد", "Contract year"], p.year],
    [["نطاق العمل", "Scope"], p.scope && t(p.scope)],
    ...(p.facts ?? []).map(([label, value]) => [label, t(value)]),
  ].filter(([, value]) => value);
  return html`<dl class="facts">${rows.map(([label, value]) => html`<div><dt>${t(label)}</dt><dd>${value}</dd></div>`)}</dl>`;
}

const photoButton = (page, name, alt, sizes) =>
  html`<a class="zoom" href="${largestPhoto(page, name)}" data-zoom>${photo(page, name, alt, { sizes })}</a>`;

/** Photos added in the panel, shown under the project's details. */
function morePhotos(page, list) {
  if (!list?.length) return "";
  return html`<section class="block"><div class="wrap"><h2>${page.t(["صور المشروع", "Project photos"])}</h2><div class="wall">${list.map((f) => uploadButton(page, f, "(min-width: 900px) 300px, 50vw"))}</div></div></section>`;
}

function projectPage(page, p) {
  const { t, lang } = page;
  const crumbs = html`<a href="${page.link("projects")}">${t(text.nav.projects)}</a>`;
  if (p.steps) {
    return {
      title: t(p.title),
      description: t(p.lead),
      image: `photos/${p.cover}-960.webp`,
      body: html`${banner(page, t(p.title), t(p.lead), crumbs)}
<section class="block"><div class="wrap two wide-first">
  <div><h2>${t(["أين وصل العمل", "Where the work is now"])}</h2><p>${t(p.stage)}</p>${facts(page, p)}</div>
  ${photoButton(page, p.sign ?? p.cover, p.sign ? t(["لوحة المشروع في الموقع", "The project board on site"]) : t(p.title), "(min-width: 900px) 480px, 100vw")}
</div></section>
<section class="block tinted"><div class="wrap"><h2>${t(["يوميات الموقع", "Site diary"])}</h2>${p.diaryNote ? html`<p class="diary-note">${t(p.diaryNote)}</p>` : ""}
<ol class="diary">${p.steps.map((step) => html`<li>
  <div class="diary-head">${step.date ? html`<time datetime="${step.date}">${formatDate(lang, step.date)}</time>` : ""}<h3>${t(step.title)}</h3></div>
  <div class="diary-photos">${step.photos.map((name, i) => photoButton(page, name, `${t(step.title)}${step.photos.length > 1 ? ` (${i + 1})` : ""}`, "(min-width: 900px) 640px, 90vw"))}</div>
</li>`)}</ol></div></section>${morePhotos(page, p.uploads)}${callToAction(page)}`,
    };
  }
  const related = projects.filter((x) => x.service === p.service && x.id !== p.id).slice(0, 3);
  const picture = projectPicture(page, p, "(min-width: 900px) 560px, 100vw", true);
  return {
    title: t(p.title),
    description: `${t(p.title)}. ${t(clients[p.client])}.`,
    body: html`${banner(page, t(p.title), null, crumbs)}
<section class="block"><div class="wrap two wide-first">
  <div><h2>${t(text.details)}</h2>${facts(page, p)}</div>
  <div><div class="card-picture big">${picture}</div>${showsIllustration(p) ? html`<p class="note">${t(text.illustrationNote)}</p>` : ""}</div>
</div></section>
${morePhotos(page, p.uploads?.filter((f) => !f.cover))}
<section class="block tinted"><div class="wrap"><h2>${t(["مشاريع من المجال نفسه", "More in this field"])}</h2><ul class="cards">${related.map((x) => projectCard(page, x))}</ul></div></section>${callToAction(page)}`,
  };
}

function clientsPage(page) {
  const { t, lang } = page;
  return {
    title: t(text.nav.clients),
    description: t(["الجهات التي عملنا معها وتصنيفات المؤسسة.", "The clients we have worked for, and our classifications."]),
    body: html`${banner(page, t(text.nav.clients), t(["الجهات التي أسندت إلينا أعمالاً، وعدد المشاريع لكل جهة.", "The bodies that awarded us work, and how many projects for each."]))}
<section class="block"><div class="wrap"><table class="table"><thead><tr><th scope="col">${t(["الجهة", "Client"])}</th><th scope="col">${t(["المشاريع", "Projects"])}</th></tr></thead><tbody>
${usedClients
  .map((id) => [id, projects.filter((p) => p.client === id).length])
  .sort((a, b) => b[1] - a[1])
  .map(([id, n]) => html`<tr><td><a href="${page.link("projects")}?client=${id}">${t(clients[id])}</a></td><td>${countProjects(lang, n)}</td></tr>`)}
</tbody></table></div></section>
<section class="block tinted"><div class="wrap"><h2>${t(["التصنيفات والتسجيل", "Classifications and registration"])}</h2>
<table class="table"><thead><tr><th scope="col">${t(["المجال", "Field"])}</th><th scope="col">${t(["الدرجة", "Grade"])}</th><th scope="col">${t(["سارٍ حتى", "Valid until"])}</th></tr></thead><tbody>
${credentials.map(([field, grade, until]) => html`<tr><td>${t(field)}</td><td>${t(grade)}</td><td><time datetime="${until}">${formatDate(lang, until)}</time></td></tr>`)}
</tbody></table>
<p>${t(["السجل التجاري", "Commercial registration"])} <span dir="ltr">${company.cr}</span> · ${t(["الرقم الضريبي", "VAT number"])} <span dir="ltr">${company.vat}</span></p></div></section>${callToAction(page)}`,
  };
}

function galleryPage(page) {
  const { t } = page;
  const uploaded = projects.filter((p) => p.uploads?.length);
  return {
    title: t(text.nav.gallery),
    description: t(["صور حقيقية من مواقع العمل الجارية.", "Real photos from our current sites."]),
    body: html`${banner(page, t(text.nav.gallery), t(uploaded.length ? ["صور حقيقية من مواقع مشاريعنا.", "Real photos from our project sites."] : ["صور حقيقية من موقعي العمل في سدح والخوض، التُقطت في ديسمبر 2026.", "Real photos from our two sites in Sadah and Al Khoudh, taken in December 2026."]))}
${ongoing.filter((p) => p.steps).map((p, i) => html`<section class="block${i % 2 ? " tinted" : ""}"><div class="wrap"><div class="head-row"><h2>${t(p.title)}</h2><a class="more" href="${page.link(`projects/${p.id}`)}">${t(text.details)}</a></div>
<div class="wall">${p.steps.flatMap((s) => s.photos.map((name, j) => photoButton(page, name, `${t(s.title)}${s.photos.length > 1 ? ` (${j + 1})` : ""}`, "(min-width: 900px) 300px, 50vw")))}</div></div></section>`)}
${uploaded.map((p) => html`<section class="block"><div class="wrap"><div class="head-row"><h2>${t(p.title)}</h2><a class="more" href="${page.link(`projects/${p.id}`)}">${t(text.details)}</a></div>
<div class="wall">${p.uploads.map((f) => uploadButton(page, f, "(min-width: 900px) 300px, 50vw"))}</div></div></section>`)}${callToAction(page)}`,
  };
}

function contactPage(page) {
  const { t } = page;
  const onServer = options.enquiries === "server";
  const field = (name, label, attrs = "") => html`<label><span>${t(label)}</span><input name="${name}" ${raw(attrs)}></label>`;
  return {
    title: t(text.nav.contact),
    description: t(["تواصل مع مؤسسة التألق الذهبية في صلالة.", "Contact Al-Ta'lluq Golden in Salalah."]),
    body: html`${banner(page, t(text.nav.contact), onServer ? t(["أرسل طلبك ونتواصل معك.", "Send your request and we will contact you."]) : t(["اكتب طلبك هنا ويفتح معك في واتساب جاهزاً للإرسال.", "Write your request here and it opens in WhatsApp, ready to send."]))}
<section class="block"><div class="wrap two">
<form class="contact" ${onServer ? raw(`action="${page.up}api/inquiries" method="post"`) : raw(`action="${whatsappUrl}" method="get" data-whatsapp`)}>
  ${onServer ? html`<input type="hidden" name="lang" value="${page.code}">` : ""}
  ${field("name", ["الاسم", "Name"], 'autocomplete="name" maxlength="120"')}
  ${field("company", ["الشركة (اختياري)", "Company (optional)"], 'autocomplete="organization" maxlength="160"')}
  <label><span>${t(["نوع العمل", "Type of work"])}</span><select name="service">${services.map((s) => html`<option>${t(s.title)}</option>`)}<option>${t(["أخرى", "Other"])}</option></select></label>
  <label><span>${t(["تفاصيل الطلب", "Your request"])}</span><textarea name="text" rows="6" maxlength="1500" required></textarea></label>
  ${onServer
    ? html`${field("phone", ["الهاتف", "Phone"], 'type="tel" dir="ltr" autocomplete="tel" maxlength="40"')}
  ${field("email", ["البريد الإلكتروني", "Email"], 'type="email" dir="ltr" autocomplete="email" maxlength="160"')}
  <label class="tick"><input type="checkbox" name="consent" value="yes" required><span>${t(["أوافق على حفظ بياناتي للرد على طلبي، ويمكنني طلب حذفها في أي وقت.", "I agree that my details are stored to answer my request. I can ask for deletion at any time."])}</span></label>
  <button class="button" type="submit">${t(["إرسال", "Send"])}</button>`
    : html`<p class="note">${t(["لا يحفظ هذا الموقع ما تكتبه. الرسالة تذهب إلى واتساب فقط عند إرسالك لها.", "This website does not store what you write. The message only goes to WhatsApp when you send it."])}</p>
  <button class="button" type="submit">${t(["افتح في واتساب", "Open in WhatsApp"])}</button>`}
</form>
<div class="prose">
  <h2>${t(["بيانات التواصل", "Contact details"])}</h2>
  <dl class="facts">
    <div><dt>${t(["هاتف وواتساب", "Phone and WhatsApp"])}</dt><dd><a href="${telUrl}" dir="ltr">${company.phone}</a></dd></div>
    <div><dt>${t(["البريد الإلكتروني", "Email"])}</dt><dd><a href="mailto:${company.email}">${company.email}</a></dd></div>
    <div><dt>${t(["العنوان", "Address"])}</dt><dd>${t(company.address)}</dd></div>
    <div><dt>${t(["الموقع على الخريطة", "Map"])}</dt><dd><a href="${company.map}" rel="noopener">${t(["افتح خرائط جوجل", "Open Google Maps"])}</a></dd></div>
  </dl>
</div></div></section>`,
  };
}

function privacyPage(page) {
  const { t } = page;
  const onServer = options.enquiries === "server";
  const parts = onServer ? [
    [["ما الذي نجمعه", "What we collect"], ["ما تكتبه في نموذج التواصل فقط: الاسم ووسيلة التواصل ونص الطلب. لا نستخدم أدوات تتبع أو إحصاءات، ولا نحفظ عنوان الإنترنت الخاص بك مع الطلب.", "Only what you write in the contact form: your name, contact details and request. We use no trackers or analytics, and we do not store your IP address with the request."]],
    [["لماذا ومن يراه", "Why, and who sees it"], ["للرد على طلبك فقط. لا يراه إلا موظفو المؤسسة المخوّلون.", "Only to answer your request. Only authorised staff can see it."]],
    [["حذف بياناتك", "Deleting your data"], [`راسلنا على ${company.email} ونحذف طلبك نهائياً.`, `Write to ${company.email} and we will permanently delete your request.`]],
  ] : [
    [["ما الذي نجمعه", "What we collect"], ["لا يستخدم هذا الموقع ملفات تعريف الارتباط ولا أدوات تتبع أو إحصاءات، ولا يحفظ ما تكتبه في نموذج التواصل.", "This website uses no cookies, no trackers and no analytics, and it does not store what you write in the contact form."]],
    [["نموذج التواصل", "The contact form"], ["عند الضغط على الزر تُفتح رسالتك في واتساب. لا تصلنا إلا إذا أرسلتها أنت، وتخضع بعدها لسياسة خصوصية واتساب.", "When you press the button, your message opens in WhatsApp. It reaches us only if you send it, and WhatsApp's own privacy policy then applies."]],
    [["الاستضافة", "Hosting"], ["تستضيف هذا الموقع خدمة GitHub Pages، وقد تسجل عنوان الإنترنت الخاص بك لأغراض أمنية.", "This website is hosted on GitHub Pages, which may log your IP address for security purposes."]],
    [["تواصل معنا", "Contact us"], [`لأي سؤال عن بياناتك راسلنا على ${company.email}.`, `For any question about your data, write to ${company.email}.`]],
  ];
  return {
    title: t(["الخصوصية", "Privacy"]),
    description: t(["كيف يتعامل هذا الموقع مع بياناتك.", "How this website treats your data."]),
    body: html`${banner(page, t(["الخصوصية", "Privacy"]))}<section class="block"><div class="wrap prose">${parts.map(([h, p]) => html`<h2>${t(h)}</h2><p>${t(p)}</p>`)}</div></section>`,
  };
}

/**
 * Every page of the site. `list` is the projects to show, `buildOptions.enquiries` says where the
 * contact form goes: "whatsapp" (default, works on static hosting) or "server" (server/app.mjs).
 */
export function allPages(list = contentProjects, buildOptions = { enquiries: "whatsapp" }) {
  load(list, buildOptions);
  const routes = [
    ["", home],
    ["about", aboutPage],
    ["services", servicesPage],
    ...services.map((s) => [`services/${s.id}`, (page) => servicePage(page, s)]),
    ["projects", projectsPage],
    ...projects.map((p) => [`projects/${p.id}`, (page) => projectPage(page, p)]),
    ["clients", clientsPage],
    ["gallery", galleryPage],
    ["contact", contactPage],
    ["privacy", privacyPage],
  ];
  return [0, 1].flatMap((lang) =>
    routes.map(([path, build]) => {
      const page = pageContext(lang, path);
      return { lang: page.code, path, html: layout(page, build(page)).toString() };
    }),
  );
}
