// The site works without this file. It adds: the phone menu, project filters, the photo viewer,
// and a tidier WhatsApp message.
"use strict";

const arabic = document.documentElement.lang === "ar";

// ---- phone menu
const drawer = document.querySelector(".drawer");
document.querySelector(".menu-open").addEventListener("click", () => drawer.showModal());
drawer.addEventListener("click", (event) => {
  if (event.target === drawer || event.target.closest(".menu-close")) drawer.close();
});

// ---- project filters
/** Makes أ/إ/آ, ة/ه and ى/ي equal and drops vowel marks, so a search finds what was meant. */
const normalise = (value) =>
  value
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[\u0660-\u0669]/g, (d) => d.charCodeAt(0) & 15)
    .trim();

const filters = document.querySelector(".filters");
if (filters) {
  const cards = [...document.querySelectorAll("[data-project]")].map((node) => ({
    node,
    words: normalise(node.querySelector(".card-text").textContent),
  }));
  const result = document.querySelector(".result");
  const names = ["status", "service", "region", "client", "year"];

  const countText = (n) => {
    if (n === 0) return result.dataset.none;
    if (n === 1) return result.dataset.one;
    if (n === 2) return result.dataset.two;
    return (n <= 10 ? result.dataset.few : result.dataset.many).replace("{n}", n);
  };

  const apply = () => {
    const wanted = Object.fromEntries(new FormData(filters));
    const query = normalise(wanted.q);
    let shown = 0;
    for (const { node, words } of cards) {
      const match =
        words.includes(query) && names.every((k) => !wanted[k] || node.dataset[k] === wanted[k]);
      node.hidden = !match;
      if (match) shown += 1;
    }
    result.textContent = countText(shown);
    const params = new URLSearchParams(Object.entries(wanted).filter(([, v]) => v));
    history.replaceState(null, "", params.size ? `?${params}` : location.pathname);
  };

  const params = new URLSearchParams(location.search);
  for (const field of filters.elements) {
    if (params.has(field.name)) field.value = params.get(field.name);
    // An unknown value in the address leaves a select empty: fall back to "all"
    if (field.tagName === "SELECT" && field.selectedIndex < 0) field.selectedIndex = 0;
  }
  filters.hidden = false;
  filters.addEventListener("input", apply);
  filters.addEventListener("submit", (event) => event.preventDefault());
  apply();
}

// ---- photo viewer
const photos = [...document.querySelectorAll("[data-zoom]")];
if (photos.length) {
  const box = document.createElement("dialog");
  box.className = "lightbox";
  const image = document.createElement("img");
  const bar = document.createElement("div");
  const caption = document.createElement("p");
  const button = (label, action) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = label;
    b.addEventListener("click", action);
    return b;
  };
  let at = 0;
  const show = (i) => {
    at = (i + photos.length) % photos.length;
    image.src = photos[at].href;
    image.alt = photos[at].querySelector("img").alt;
    caption.textContent = `${image.alt} · ${at + 1} / ${photos.length}`;
  };
  bar.append(
    caption,
    button(arabic ? "السابق" : "Previous", () => show(at - 1)),
    button(arabic ? "التالي" : "Next", () => show(at + 1)),
    button(arabic ? "إغلاق" : "Close", () => box.close()),
  );
  box.append(image, bar);
  box.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft") show(at + (arabic ? 1 : -1));
    if (event.key === "ArrowRight") show(at + (arabic ? -1 : 1));
  });
  document.body.append(box);
  photos.forEach((link, i) =>
    link.addEventListener("click", (event) => {
      event.preventDefault();
      show(i);
      box.showModal();
    }),
  );
}

// ---- contact form: one readable WhatsApp message
const contact = document.querySelector("[data-whatsapp]");
if (contact) {
  contact.addEventListener("submit", (event) => {
    event.preventDefault();
    const lines = [...contact.elements]
      .filter((field) => field.name && field.value.trim())
      .map((field) =>
        field.name === "text"
          ? `\n${field.value.trim()}`
          : `${field.closest("label").querySelector("span").textContent}: ${field.value.trim()}`,
      );
    window.open(`${contact.action}?text=${encodeURIComponent(lines.join("\n"))}`, "_blank", "noopener");
  });
}
