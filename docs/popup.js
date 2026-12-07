"use strict";

const message = document.querySelector("#message");
const count = document.querySelector("#count");
const canvas = document.querySelector("#image");
const blank = document.querySelector("#empty");
const status = document.querySelector("#status");
const share = document.querySelector("#share");
const copy = document.querySelector("#copy");
const save = document.querySelector("#save");
const context = canvas.getContext("2d");

const draftKey = "cybertron-message";
const example = "DO YOU READ ME?";
const textFont = '52px Cybertronic, system-ui, sans-serif';
const width = 900;
const inset = 62;
const lineHeight = 76;
const maxLength = message.maxLength;
let fontReady = false;
let busy = false;
let paintedText = null;
let shareFile = null;
copy.hidden = typeof navigator.clipboard?.write !== "function" || typeof ClipboardItem === "undefined";
const shareAvailable = typeof navigator.share === "function" && typeof navigator.canShare === "function";

function limitDraft(text) {
  return text.slice(0, maxLength).replace(/[\uD800-\uDBFF]$/u, "");
}

try {
  message.value = limitDraft(localStorage.getItem(draftKey) ?? example);
} catch {
  message.value = example;
}

function wrap(text) {
  const lines = [];
  const maxWidth = width - 2 * inset;
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.match(/\S+|[ \t]+/gu) ?? []) {
      const part = word.replace(/\t/g, "    ");
      if (context.measureText(line + part).width <= maxWidth) {
        line += part;
        continue;
      }
      if (line.trim()) lines.push(line.trimEnd());
      line = "";
      for (const char of part.trimStart()) {
        if (context.measureText(line + char).width > maxWidth && line) {
          lines.push(line);
          line = "";
        }
        line += char;
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

function draw(text) {
  context.font = textFont;
  const lines = wrap(text.replace(/[a-z]/g, letter => letter.toUpperCase()));
  canvas.width = width;
  canvas.height = Math.max(300, 120 + lineHeight * lines.length);
  const height = canvas.height;

  const background = context.createLinearGradient(0, 0, width, height);
  background.addColorStop(0, "#101822");
  background.addColorStop(1, "#1d2a36");
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  context.strokeStyle = "#273644";
  context.beginPath();
  for (let y = 44; y < height - 25; y += 24) {
    context.moveTo(28, y);
    context.lineTo(width - 28, y);
  }
  context.stroke();
  context.strokeStyle = "#526477";
  context.lineWidth = 2;
  context.strokeRect(22, 22, width - 44, height - 44);

  context.fillStyle = "#f8c478";
  for (let i = 0; i < 4; i++) {
    const x = 43 + i * 20;
    context.beginPath();
    context.moveTo(x, 30);
    context.lineTo(x + 12, 30);
    context.lineTo(x + 5, 40);
    context.lineTo(x - 7, 40);
    context.fill();
  }
  context.fillRect(width - 106, height - 38, 64, 4);

  context.font = textFont;
  context.fillStyle = "#ffe0aa";
  context.textAlign = "center";
  context.textBaseline = "middle";
  lines.forEach((line, i) => {
    const y = height / 2 + (i - (lines.length - 1) / 2) * lineHeight;
    context.fillText(line, width / 2, y);
  });
}

function update() {
  const text = message.value.trim();
  const ready = fontReady && text.length > 0;
  count.textContent = `${message.value.length} / ${maxLength}`;
  canvas.hidden = !ready;
  blank.hidden = ready;
  if (fontReady) blank.textContent = "Type a message to preview its glyphs.";
  copy.disabled = save.disabled = !ready || busy;
  share.disabled = !ready || busy || !shareFile;
  if (ready && text !== paintedText) {
    paintedText = text;
    shareFile = null;
    share.disabled = true;
    draw(text);
    if (shareAvailable) {
      png().then(blob => {
        if (message.value.trim() !== text || paintedText !== text) return;
        const file = new File([blob], "cybertron-message.png", { type: "image/png" });
        if (navigator.canShare({ files: [file] })) {
          shareFile = file;
          share.hidden = false;
          share.disabled = busy;
        }
      }).catch(() => {
        if (paintedText === text) share.hidden = true;
      });
    }
  }
}

message.addEventListener("input", () => {
  if (message.value.length > maxLength) message.value = limitDraft(message.value);
  status.textContent = "";
  try {
    localStorage.setItem(draftKey, message.value);
  } catch {
    status.textContent = "This browser could not save your draft.";
  }
  update();
});

function png() {
  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob) resolve(blob);
      else reject(new Error("PNG export failed"));
    }, "image/png");
  });
}

async function exportImage(action, success, failed) {
  if (busy || canvas.hidden) return;
  busy = true;
  copy.disabled = save.disabled = share.disabled = true;
  try {
    await action();
    status.textContent = success;
  } catch (error) {
    status.textContent = error?.name === "AbortError" ? "" : failed;
  } finally {
    busy = false;
    update();
  }
}

share.addEventListener("click", () => {
  if (!shareFile) return;
  exportImage(
    () => navigator.share({ files: [shareFile] }),
    "",
    "Sharing failed. Try downloading the PNG.",
  );
});

copy.addEventListener("click", () => {
  exportImage(
    () => navigator.clipboard.write([new ClipboardItem({"image/png": png()})]),
    "Image copied.",
    "Clipboard access failed. Try downloading the PNG.",
  );
});

save.addEventListener("click", () => {
  exportImage(async () => {
    const url = URL.createObjectURL(await png());
    const link = document.createElement("a");
    link.href = url;
    link.download = "cybertron-message.png";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }, "PNG download started.", "The PNG could not be created. Try again.");
});

update();
document.fonts.load(textFont, "ABC").then(loaded => {
  if (!context || !loaded.length) throw new Error("Cybertron preview unavailable");
  fontReady = true;
  update();
}).catch(() => {
  blank.textContent = "The glyphs could not load. Reload the page to try again.";
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js").catch(() => {
    if (!status.textContent) status.textContent = "This browser could not save the page for offline use.";
  });
}
