#!/usr/bin/env node
// Issue or list access keys for the Cybertron Typewriter site.
//   node tools/issue.mjs issue "name" [count]
//   node tools/issue.mjs list
// Plaintext keys are stored only in the private store (default: ../ct-keys-private),
// never in the published repo; docs/keys.js holds SHA-256 hashes only.
import { createHash, randomBytes } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SALT = "cybertron-typewriter::v1";
const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const keysFile = join(root, "docs", "keys.js");
const storeDir = process.env.CT_KEY_STORE ?? join(root, "..", "ct-keys-private");
const storeFile = join(storeDir, "issued.jsonl");
const SITE = "https://echoscarrie-lab.github.io/cybertron-typewriter/";

const hashOf = key => createHash("sha256").update(SALT + key).digest("hex");

function newKey() {
  const bytes = randomBytes(12);
  let key = "";
  for (const byte of bytes) key += ALPHABET[byte % ALPHABET.length];
  return key;
}

const format = key => key.replace(/(.{4})(?=.)/g, "$1-");

function readHashes() {
  if (!existsSync(keysFile)) return [];
  const source = readFileSync(keysFile, "utf8");
  const match = source.match(/\[([\s\S]*?)\]/);
  if (!match) return [];
  return [...match[1].matchAll(/"([0-9a-f]{64})"/g)].map(entry => entry[1]);
}

function writeHashes(hashes) {
  const body = hashes.map(hash => `  "${hash}",`).join("\n");
  writeFileSync(keysFile, `"use strict";\n\n// SHA-256 hashes of issued access keys. Plaintext keys are not stored here.\nwindow.CT_KEYS = [\n${body}\n];\n`);
}

function issue(label, count) {
  mkdirSync(storeDir, { recursive: true });
  const hashes = readHashes();
  const created = [];
  for (let i = 0; i < count; i++) {
    const key = newKey();
    const hash = hashOf(key);
    hashes.push(hash);
    created.push({ key, hash, label, at: new Date().toISOString() });
    appendFileSync(storeFile, JSON.stringify(created.at(-1)) + "\n");
  }
  writeHashes(hashes);
  for (const entry of created) {
    console.log(`${label}\t${format(entry.key)}`);
    console.log(`  ${SITE}?k=${entry.key}`);
  }
  console.log(`\n${created.length} key(s) issued. ${hashes.length} active total.`);
}

function revoke(key) {
  const hash = hashOf(String(key).toUpperCase().replace(/[^A-Z0-9]/g, ""));
  const hashes = readHashes();
  const kept = hashes.filter(entry => entry !== hash);
  if (kept.length === hashes.length) {
    console.log("No active key matches that.");
    return;
  }
  writeHashes(kept);
  console.log(`Revoked. ${kept.length} active total.`);
}

function list() {
  const hashes = new Set(readHashes());
  if (!existsSync(storeFile)) {
    console.log(`${hashes.size} active key(s), no private store yet.`);
    return;
  }
  const rows = readFileSync(storeFile, "utf8").trim().split("\n").filter(Boolean).map(line => JSON.parse(line));
  for (const row of rows) {
    const state = hashes.has(row.hash) ? "active" : "revoked";
    console.log(`${state}\t${row.label}\t${format(row.key)}\t${SITE}?k=${row.key}`);
  }
  console.log(`\n${hashes.size} active total.`);
}

const [command, ...rest] = process.argv.slice(2);
if (command === "issue") issue(rest[0] ?? "guest", Number(rest[1] ?? 1) || 1);
else if (command === "revoke") revoke(rest[0] ?? "");
else if (command === "list") list();
else console.log("Usage: node tools/issue.mjs issue <name> [count] | revoke <key> | list");
