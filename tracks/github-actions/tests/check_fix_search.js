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

// A link that carries an error: #doctor?q=<text>. The page sets the route as the new hash
// (so the error leaves the address bar), puts the error in the search box and runs it.
const { fromLink } = window.AQFix;
const linked = fromLink("#doctor?q=" + encodeURIComponent("Error: Resource not accessible by integration"));
assert.strictEqual(linked.route, "doctor", "the route is what comes before the ?");
assert.strictEqual(search(Q.doctor, linked.error).top, "not-accessible", "the linked error is looked up");
assert.deepStrictEqual(fromLink("#fix/not-accessible"), { route: "fix/not-accessible", error: null }, "links without a query keep working");
assert.deepStrictEqual(fromLink("#doctor/x?ref=hub"), { route: "doctor/x", error: null }, "no q, no error");
assert.doesNotThrow(() => fromLink("#doctor?q=%E0%A4%A"));
assert.strictEqual(fromLink("#doctor?q=%E0%A4%A").error, "", "a broken encoding gives an empty box");
const markup = "<img src=x onerror=alert(1)>";
assert.strictEqual(fromLink("#doctor?q=" + encodeURIComponent(markup)).error, markup, "markup comes back as plain text");
assert.notStrictEqual(search(Q.doctor, markup).kind, "answer");
assert.strictEqual(fromLink("#doctor?q=" + "a".repeat(5000)).error.length, 4000, "at most 4000 characters");
assert.strictEqual(fromLink("#doctor?q=" + encodeURIComponent("why? a&b")).error, "why? a&b", "? and & inside the error survive");

assert.deepStrictEqual(fails, [], fails.join("\n"));
console.log(`fix search ok: ${right}/${corpus.on_topic.length} on-topic first, 0 wrong answers, ${corpus.off_topic.length} off-topic errors never shown as a match`);
