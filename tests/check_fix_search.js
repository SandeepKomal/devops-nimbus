// The Troubleshoot search, run on real-world error text (tests/fix_search_corpus.js):
// every on-topic paste opens the right entry first, and errors from other tools
// never open an answer or get labelled a match. Run with: node tests/check_fix_search.js
"use strict";
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "..");
global.window = {};
require(path.join(root, "site/data.js"));
const { search } = require(path.join(root, "site/fix-match.js"));
const { onTopic, offTopic } = require(path.join(root, "tests/fix_search_corpus.js"));
const Q = window.TRACK;
const ids = new Set(Q.doctor.map((d) => d.id));

for (const d of Q.doctor) assert.ok(Q.doctorSignals[d.id], `${d.id}: has match signals`);
for (const id of Object.keys(Q.doctorSignals)) assert.ok(ids.has(id), `signals for unknown entry ${id}`);
for (const d of Q.doctor) assert.ok(onTopic.some((c) => c.expect === d.id), `${d.id}: the corpus has a real-world case for it`);
assert.ok(onTopic.length >= 40 && offTopic.length >= 15, "corpus size");

// A search box drops line breaks from a paste (or turns them into spaces): try all three.
const variants = (t) => [...new Set([t, t.replace(/\r?\n/g, " "), t.replace(/\r?\n/g, "")])];
const fails = [];
let top1 = 0;
for (const c of onTopic) {
  assert.ok(c.expect === null || ids.has(c.expect), `corpus names unknown entry ${c.expect}`);
  let ok = true;
  for (const t of variants(c.text)) {
    const r = search(t, Q.doctor, Q.doctorSignals);
    const got = r.mode === "answer" ? r.best : null;
    if (got !== c.expect) { ok = false; fails.push(`on-topic: expected ${c.expect}, got ${r.mode} ${got || ""}: ${JSON.stringify(t.slice(0, 90))}`); break; }
  }
  if (ok) top1++;
}
let opened = 0;
for (const c of offTopic) {
  for (const t of variants(c.text)) {
    const r = search(t, Q.doctor, Q.doctorSignals);
    if (r.mode === "answer" || r.mode === "browse") { opened++; fails.push(`off-topic shown as ${r.mode} ${r.best || r.ids}: ${JSON.stringify(t.slice(0, 90))}`); break; }
  }
}
assert.deepStrictEqual(search("", Q.doctor, Q.doctorSignals), { mode: "empty" });
assert.strictEqual(search("trivy", Q.doctor, Q.doctorSignals).mode, "browse", "a tool name lists its entries");
assert.strictEqual(fails.length, 0, "\n" + fails.join("\n"));
console.log(`fix search ok: ${top1}/${onTopic.length} on-topic cases open the right entry; 0/${offTopic.length} off-topic cases open an answer or show a match`);
