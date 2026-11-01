// Checks the Troubleshoot error search against real errors as people paste
// them (tests/fix_search_cases.json): each one finds its own entry first, and
// errors from other tools are never called a match.
// Run with: node tests/check_fix_search.js
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "..");
global.window = {};
require(path.join(root, "site/data.js"));
require(path.join(root, "site/fix-search.js"));
const { rank } = window.AQFix;
const Q = window.TRACK;
const cases = JSON.parse(fs.readFileSync(path.join(__dirname, "fix_search_cases.json"), "utf8"));
// The home page's "Paste the error" box is one line, so a pasted error arrives with its newlines gone.
const oneLine = (list) => list.filter((c) => c.text.includes("\n")).map((c) => ({ ...c, text: c.text.replace(/\n/g, " ") }));
const ids = new Set(Q.doctor.map((d) => d.id));
const failures = [];

// Every entry has match patterns that compile, and each one finds its own error text.
for (const d of Q.doctor) {
  assert.ok(Array.isArray(d.match) && d.match.length, `doctor ${d.id}: match patterns`);
  for (const p of [...d.match, ...(d.unless || [])]) assert.doesNotThrow(() => new RegExp(p, "i"), `doctor ${d.id}: pattern ${p}`);
  const found = rank(d.errors.join("\n"), Q.doctor).best.map((x) => x.id);
  if (!found.includes(d.id)) failures.push(`${d.id}: its own error text does not find it (${found.join(", ") || "nothing"})`);
}

let top1 = 0;
let onCount = 0;
for (const c of [...cases.on, ...oneLine(cases.on)]) {
  assert.ok(c.id === null || ids.has(c.id), `case names an entry that exists: ${c.id}`);
  onCount++;
  const r = rank(c.text, Q.doctor);
  const shown = r.best.length ? r.best : r.search;
  if (c.id === null) {
    if (shown.length) failures.push(`no entry fits, but got ${shown[0].id}: ${c.text.slice(0, 80)}`);
    else top1++;
  } else if (shown[0] && shown[0].id === c.id) top1++;
  else failures.push(`expected ${c.id}, got ${shown[0] ? shown[0].id : "nothing"}: ${c.text.slice(0, 80)}`);
}

let offMatched = 0;
let offCount = 0;
for (const c of [...cases.off, ...oneLine(cases.off)]) {
  offCount++;
  const r = rank(c.text, Q.doctor);
  if (r.best.length || r.search.length) { offMatched++; failures.push(`off-topic (${c.why}) called a match: ${[...r.best, ...r.search][0].id}`); }
  for (const d of r.related) assert.ok(r.related.length <= 3, `${c.why}: at most three related entries (${d.id})`);
}

// Generic words alone, and empty input, find nothing.
for (const t of ["", "   ", "error", "access denied", "failed connection timeout", "permission denied"]) {
  const r = rank(t, Q.doctor);
  assert.ok(!r.best.length, `"${t}" is not a match`);
}

// A link that carries an error: #doctor?q=<text>. The page sets the route as the new hash
// (so the error leaves the address bar), puts the error in the search box and runs it.
const { fromLink } = window.AQFix;
const linked = fromLink("#doctor?q=" + encodeURIComponent("An error occurred (ExpiredToken) when calling the ListBuckets operation: The provided token has expired."));
assert.strictEqual(linked.route, "doctor", "the route is what comes before the ?");
assert.strictEqual(rank(linked.error, Q.doctor).best[0].id, "expired-token", "the linked error is looked up");
assert.deepStrictEqual(fromLink("#fix/expired-token"), { route: "fix/expired-token", error: null }, "links without a query keep working");
assert.deepStrictEqual(fromLink("#doctor/x?ref=hub"), { route: "doctor/x", error: null }, "no q, no error");
assert.doesNotThrow(() => fromLink("#doctor?q=%E0%A4%A"));
assert.strictEqual(fromLink("#doctor?q=%E0%A4%A").error, "", "a broken encoding gives an empty box");
const markup = "<img src=x onerror=alert(1)>";
assert.strictEqual(fromLink("#doctor?q=" + encodeURIComponent(markup)).error, markup, "markup comes back as plain text");
assert.strictEqual(rank(markup, Q.doctor).best.length, 0);
assert.strictEqual(fromLink("#doctor?q=" + "a".repeat(5000)).error.length, 4000, "at most 4000 characters");
assert.strictEqual(fromLink("#doctor?q=" + encodeURIComponent("why? a&b")).error, "why? a&b", "? and & inside the error survive");

assert.deepStrictEqual(failures, [], failures.join("\n"));
console.log(`fix search ok: ${top1}/${onCount} errors find their entry first (${cases.on.length} cases, pasted as is and on one line), ${offMatched}/${offCount} errors from other tools called a match`);
