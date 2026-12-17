// The Troubleshoot search, run on real-world error text (tests/fix_search_corpus.js):
// every on-topic paste opens the right entry first, and errors from other tools
// never open an answer or get labelled a match. Run with: node tests/check_fix_search.js
"use strict";
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "..");
global.window = {};
require(path.join(root, "site/data.js"));
const { search, fromLink } = require(path.join(root, "site/fix-match.js"));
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

// A link that carries an error: #doctor?q=<text>. The page sets the route as the new hash
// (so the error leaves the address bar), puts the error in the search box and runs it.
const linked = fromLink("#doctor?q=" + encodeURIComponent("remote: error: GH013: Repository rule violations found for refs/heads/main."));
assert.strictEqual(linked.route, "doctor", "the route is what comes before the ?");
assert.strictEqual(search(linked.error, Q.doctor, Q.doctorSignals).best, "gh013", "the linked error is looked up");
assert.deepStrictEqual(fromLink("#fix/gh013"), { route: "fix/gh013", error: null }, "links without a query keep working");
assert.deepStrictEqual(fromLink("#doctor/x?ref=hub"), { route: "doctor/x", error: null }, "no q, no error");
assert.doesNotThrow(() => fromLink("#doctor?q=%E0%A4%A"));
assert.strictEqual(fromLink("#doctor?q=%E0%A4%A").error, "", "a broken encoding gives an empty box");
const markup = "<img src=x onerror=alert(1)>";
assert.strictEqual(fromLink("#doctor?q=" + encodeURIComponent(markup)).error, markup, "markup comes back as plain text");
assert.notStrictEqual(search(markup, Q.doctor, Q.doctorSignals).mode, "answer");
assert.strictEqual(fromLink("#doctor?q=" + "a".repeat(5000)).error.length, 4000, "at most 4000 characters");
assert.strictEqual(fromLink("#doctor?q=" + encodeURIComponent("why? a&b")).error, "why? a&b", "? and & inside the error survive");
console.log(`fix search ok: ${top1}/${onTopic.length} on-topic cases open the right entry; 0/${offTopic.length} off-topic cases open an answer or show a match`);
