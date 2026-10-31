// The Troubleshoot search only stands behind an answer it can prove: every
// error in tests/fix-search-corpus.js must open its own entry first, or none
// when no entry fits, and errors from other tools must never open an entry or
// be called a match.
// Run with: node tests/check_fix_search.js
"use strict";
const path = require("path");

const root = path.resolve(__dirname, "..");
global.window = {};
require(path.join(root, "site/data.js"));
require(path.join(root, "site/reference.js"));
const { onTopic, offTopic } = require("./fix-search-corpus.js");
const Q = window.TRACK;
const { find } = window.KQRef;
const ids = new Set(Q.doctor.map((d) => d.id));
const short = (q) => q.replace(/\s+/g, " ").slice(0, 90);
const names = (list) => list.map((i) => Q.doctor[i].id).join(", ") || "nothing";

const failures = [];
let right = 0;
for (const c of onTopic) {
  if (c.expect !== null && !ids.has(c.expect)) failures.push(`unknown entry ${c.expect} expected for: ${short(c.q)}`);
  const { strong } = find(c.q, Q.doctor);
  const top = strong.length ? Q.doctor[strong[0]].id : null;
  if (top === c.expect) right++;
  else failures.push(`expected ${c.expect || "no answer"}, got ${names(strong)}: ${short(c.q)}`);
}
for (const c of offTopic) {
  const { strong } = find(c.q, Q.doctor);
  if (strong.length) failures.push(`off-topic error shown as a match (${names(strong)}): ${short(c.q)}`);
}
// Every entry is the answer to at least one real paste.
const covered = new Set(onTopic.map((c) => c.expect));
for (const d of Q.doctor) if (!covered.has(d.id)) failures.push(`no corpus case for ${d.id}`);

if (failures.length) {
  console.error(failures.join("\n"));
  console.error(`fix search: ${failures.length} failure(s); ${right}/${onTopic.length} on-topic right`);
  process.exit(1);
}
console.log(`fix search ok: ${right}/${onTopic.length} errors open their entry, ${offTopic.length} off-topic errors open nothing`);
