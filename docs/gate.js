"use strict";
// Access gate: a valid personal key unlocks the typewriter.
(() => {
  const SALT = "cybertron-typewriter::v1";
  const STORE = "ct-access";
  const root = document.documentElement;

  const normalize = raw => String(raw ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

  async function digest(text) {
    const bytes = new TextEncoder().encode(text);
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    return [...new Uint8Array(hash)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  }

  async function valid(raw) {
    const key = normalize(raw);
    if (key.length !== 12) return false;
    const list = Array.isArray(window.CT_KEYS) ? window.CT_KEYS : [];
    if (!list.length) return false;
    const hash = await digest(SALT + key);
    let hit = false;
    for (const candidate of list) if (candidate === hash) hit = true;
    return hit;
  }

  function remember(key) {
    try { localStorage.setItem(STORE, normalize(key)); } catch {}
  }

  function recall() {
    try { return localStorage.getItem(STORE) ?? ""; } catch { return ""; }
  }

  function unlock() {
    const gate = document.getElementById("gate");
    if (gate) gate.remove();
    root.classList.remove("locked");
    if (!document.querySelector("script[data-app]")) {
      const script = document.createElement("script");
      script.src = "popup.js";
      script.defer = true;
      script.dataset.app = "";
      document.body.append(script);
    }
  }

  function showGate(message) {
    root.classList.add("locked");
    if (document.getElementById("gate")) return;
    const form = document.createElement("form");
    form.id = "gate";
    form.className = "gate";
    form.noValidate = true;
    form.innerHTML = `
      <div class="gate-card">
        <span class="mark" aria-hidden="true"><i></i><i></i><i></i></span>
        <h1>Access required</h1>
        <p class="gate-note">This typewriter is keyed. Enter the personal key you were given.</p>
        <label class="gate-field">
          <span>Your key</span>
          <input id="gate-key" type="text" inputmode="latin" autocomplete="off" autocapitalize="characters"
                 spellcheck="false" placeholder="XXXX-XXXX-XXXX" aria-describedby="gate-status">
        </label>
        <button id="gate-submit" type="submit">Unlock</button>
        <p id="gate-status" role="status">${message ?? ""}</p>
      </div>`;
    document.body.append(form);
    const input = form.querySelector("#gate-key");
    const status = form.querySelector("#gate-status");
    const submit = form.querySelector("#gate-submit");
    input.addEventListener("input", () => {
      const digits = normalize(input.value).slice(0, 12);
      input.value = digits.replace(/(.{4})(?=.)/g, "$1-");
      status.textContent = "";
    });
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const key = normalize(input.value);
      if (!key) { input.focus(); return; }
      submit.disabled = true;
      submit.textContent = "Checking…";
      try {
        if (await valid(key)) {
          remember(key);
          unlock();
          return;
        }
        status.textContent = "That key is not active.";
      } catch {
        status.textContent = "This browser could not check the key.";
      }
      submit.disabled = false;
      submit.textContent = "Unlock";
      input.select();
    });
    input.focus();
  }

  (async () => {
    const fromUrl = new URLSearchParams(location.search).get("k");
    const saved = recall();
    try {
      if (saved && await valid(saved)) { unlock(); }
      else if (fromUrl && await valid(fromUrl)) {
        remember(fromUrl);
        history.replaceState(null, "", location.pathname);
        unlock();
      } else {
        showGate(fromUrl ? "That link's key is not active." : "");
      }
    } catch {
      showGate("This browser could not check the key.");
    }
  })();
})();
