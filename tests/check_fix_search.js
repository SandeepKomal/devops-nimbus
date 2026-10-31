// Troubleshoot search over real pasted errors (tests/fix_search_corpus.json):
// each on-topic error opens its answer first; nothing else is ever shown as
// the answer or as a match. Run with: node tests/check_fix_search.js
"use strict";
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "..");
global.window = {};
require(path.join(root, "site/data.js"));
require(path.join(root, "site/fixsearch.js"));
const Q = window.TRACK;
const { search } = window.AQFix;
const corpus = require("./fix_search_corpus.json");
const ids = new Set(Q.doctor.map((d) => d.id));
// The browser strips line breaks from a pasted <input type="search"> value; the page turns them into spaces.
const forms = (q) => [q, q.replace(/\r?\n/g, " "), q.replace(/\r?\n/g, "")];

assert.ok(corpus.on_topic.length >= 40 && corpus.off_topic.length >= 15, "corpus size");
const fails = [];
let right = 0;
for (const c of corpus.on_topic) {
  assert.ok(c.expect === null || ids.has(c.expect), `corpus names an unknown answer: ${c.expect}`);
  let ok = true;
  for (const q of forms(c.q)) {
    const r = search(Q.doctor, q);
    const got = r.kind === "answer" ? r.top : null;
    if (got !== c.expect) { ok = false; fails.push(`expected ${c.expect}, got ${got} (${r.kind}): ${JSON.stringify(q.slice(0, 90))}`); }
  }
  if (ok) right++;
}
for (const c of corpus.off_topic) {
  for (const q of forms(c.q)) {
    const r = search(Q.doctor, q);
    if (r.kind === "answer" || r.kind === "browse") fails.push(`off-topic shown as ${r.kind} ${r.strong.concat(r.browse).join(",")}: ${JSON.stringify(q.slice(0, 90))}`);
  }
}
// Every answer is reachable by at least one real paste.
const covered = new Set(corpus.on_topic.map((c) => c.expect));
for (const id of ids) if (!covered.has(id)) fails.push(`no corpus case for ${id}`);
// The answers' own example errors find themselves.
for (const d of Q.doctor) {
  if (d.error.startsWith("(")) continue;
  const r = search(Q.doctor, d.error);
  if (r.top !== d.id) fails.push(`${d.id}: its own error opens ${r.top}`);
}
// Short typed searches still browse, and an empty box shows everything.
assert.strictEqual(search(Q.doctor, "").kind, "empty");
for (const w of ["cache", "OIDC", "matrix", "artifact"]) assert.ok(search(Q.doctor, w).kind !== "none", `typing ${w} lists answers`);

assert.deepStrictEqual(fails, [], fails.join("\n"));
console.log(`fix search ok: ${right}/${corpus.on_topic.length} on-topic first, 0 wrong answers, ${corpus.off_topic.length} off-topic errors never shown as a match`);
