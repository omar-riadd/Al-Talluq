// Admin panel only: makes photos smaller on the user's device, then sends them one by one.
// Drawing a photo again also drops its location and camera details. The server checks it all again.
"use strict";

const LARGE = 1600;
const SMALL = 640;

for (const button of document.querySelectorAll("form[data-confirm]")) {
  button.addEventListener("submit", (event) => {
    if (!confirm(button.dataset.confirm)) event.preventDefault();
  });
}

const form = document.querySelector("[data-upload]");
const status = form.querySelector("[data-status]");
const say = (text, values = {}) => {
  status.textContent = text.replace(/\{(\w+)\}/g, (_, key) => values[key]);
};

async function shrink(picture, width) {
  const scale = Math.min(1, width / picture.width, 4000 / picture.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(picture.width * scale);
  canvas.height = Math.round(picture.height * scale);
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#fff"; // JPEG has no transparency
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(picture, 0, 0, canvas.width, canvas.height);
  return new Promise((done) => canvas.toBlob(done, "image/jpeg", 0.82));
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector(".button");
  const files = [...form.elements.files.files];
  const words = form.dataset;
  button.disabled = true;
  try {
    for (const [i, file] of files.entries()) {
      say(words.progress, { n: i + 1, all: files.length });
      let picture;
      try {
        picture = await createImageBitmap(file, { imageOrientation: "from-image" });
      } catch {
        say(words.unreadable, { name: file.name });
        return;
      }
      const data = new FormData();
      for (const name of ["csrf", "alt_ar", "alt_en", "real"]) data.append(name, form.elements[name].value);
      data.append("large", await shrink(picture, LARGE), "large.jpg");
      data.append("small", await shrink(picture, SMALL), "small.jpg");
      picture.close();
      const answer = await fetch(form.action, { method: "POST", body: data, headers: { accept: "application/json" } });
      if (!answer.ok) {
        say((await answer.json()).problem);
        return;
      }
    }
    location.reload();
  } catch {
    say(words.offline);
  } finally {
    button.disabled = false;
  }
});
