// Checks Troubleshoot's search against errors as people paste them
// (tests/search_corpus.js): each Ansible error finds its entry first, and no
// error from another tool, nor Ansible output no entry explains, is shown or
// opened as a match. Run with: node tests/check_search.js
"use strict";
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "..");
global.window = {};
require(path.join(root, "site/data.js"));
require(path.join(root, "site/search.js"));
const Q = window.TRACK;
const analyse = (q) => window.AQSearch.analyse(Q.doctor, q);
const { onTopic, offTopic } = require("./search_corpus.js");
const ids = new Set(Q.doctor.map((d) => d.id));
const name = (i) => (i == null ? "nothing" : Q.doctor[i].id);

assert.ok(onTopic.length >= 40 && offTopic.length >= 15, "the corpus is large enough");
const failures = [];
let top = 0;
for (const c of onTopic) {
  assert.ok(c.id === null || ids.has(c.id), `corpus names an entry that does not exist: ${c.id}`);
  const { strong } = analyse(c.q);
  if (c.id === null) {
    if (strong.length) failures.push(`no entry fits, but ${name(strong[0])} is shown as the answer for: ${c.q.slice(0, 80)}`);
    else top++;
  } else if (strong[0] !== Q.doctor.findIndex((d) => d.id === c.id)) {
    failures.push(`${c.id} expected first, got ${name(strong[0])} for: ${c.q.slice(0, 80)}`);
  } else top++;
}
for (const id of ids) assert.ok(onTopic.some((c) => c.id === id), `the corpus has a pasted variant for ${id}`);

// Each entry's own error opens that entry.
for (const [i, d] of Q.doctor.entries()) {
  const { strong } = analyse(d.error);
  if (strong[0] !== i) failures.push(`${d.id}: its own error shows ${name(strong[0])} first`);
}

let offShown = 0;
for (const c of offTopic) {
  const { strong } = analyse(c.q);
  if (strong.length) { offShown++; failures.push(`${c.tool} error is shown as ${name(strong[0])}: ${c.q.slice(0, 80)}`); }
}

// The owner's MySQL error: no answer, and no related entry either.
const mysql = analyse(offTopic[0].q);
assert.deepStrictEqual(mysql, { strong: [], related: [] }, "the MySQL access denied error shows nothing from the Ansible reference");
// Common words alone never make a match.
for (const q of ["error", "failed", "access denied", "permission denied", "connection refused", "timeout", "not found", "user", "fatal: [web-01]: FAILED!"]) {
  assert.deepStrictEqual(analyse(q).strong, [], `"${q}" alone is not a match`);
}
assert.deepStrictEqual(analyse("   "), { strong: [], related: [] });

// A link that carries an error: #doctor?q=<text>. The page sets the route as the new hash
// (so the error leaves the address bar), puts the error in the search box and runs it.
const { fromLink } = window.AQSearch;
const linked = fromLink("#doctor?q=" + encodeURIComponent('fatal: [web-01]: FAILED! => {"msg": "Missing sudo password"}'));
assert.strictEqual(linked.route, "doctor", "the route is what comes before the ?");
assert.strictEqual(name(analyse(linked.error).strong[0]), "missing-sudo-password", "the linked error is looked up");
assert.deepStrictEqual(fromLink("#fix/missing-sudo-password"), { route: "fix/missing-sudo-password", error: null }, "links without a query keep working");
assert.deepStrictEqual(fromLink("#doctor/x?ref=hub"), { route: "doctor/x", error: null }, "no q, no error");
assert.doesNotThrow(() => fromLink("#doctor?q=%E0%A4%A"));
assert.strictEqual(fromLink("#doctor?q=%E0%A4%A").error, "", "a broken encoding gives an empty box");
const markup = "<img src=x onerror=alert(1)>";
assert.strictEqual(fromLink("#doctor?q=" + encodeURIComponent(markup)).error, markup, "markup comes back as plain text");
assert.deepStrictEqual(analyse(markup).strong, []);
assert.strictEqual(fromLink("#doctor?q=" + "a".repeat(5000)).error.length, 4000, "at most 4000 characters");
assert.strictEqual(fromLink("#doctor?q=" + encodeURIComponent("why? a&b")).error, "why? a&b", "? and & inside the error survive");

if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log(`search ok: ${top}/${onTopic.length} pasted Ansible errors find the right entry first, ${offShown}/${offTopic.length} errors from other tools shown as a match`);
