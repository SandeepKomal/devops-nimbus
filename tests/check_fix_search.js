// The Fix search must give the right answer or say it has none.
// Every pasted Terraform error in tests/fix_search_cases.js must open its
// entry first; typed words must list theirs first; errors from other tools
// must never open an answer or be labelled a match.
// Run with: node tests/check_fix_search.js
"use strict";
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "..");
global.window = {};
require(path.join(root, "site/data.js"));
const { search, fromLink } = require(path.join(root, "site/fixsearch.js"));
const { onTopic, words, offTopic } = require("./fix_search_cases.js");
const P = window.TRACK.problems;
const ids = new Set(P.map((d) => d.id));

assert.ok(onTopic.length >= 40 && offTopic.length >= 15, "the corpus is big enough");
const failures = [];
const show = (r) => JSON.stringify({ mode: r.mode, strong: r.strong.map((x) => x.id), related: r.related.map((x) => x.id) });
const first = (t) => t.split("\n").find((l) => l.trim()).slice(0, 70);

// The same text with its line breaks lost, as a one-line input box gives it.
const flat = (t) => t.replace(/\s*\n\s*/g, " ");
for (const c of onTopic) {
  assert.ok(ids.has(c.expect), `corpus names an entry that does not exist: ${c.expect}`);
  for (const [how, text] of [["pasted", c.text], ["one line", flat(c.text)]]) {
    const r = search(text, P);
    if (r.mode !== "paste" || !r.strong.length || r.strong[0].id !== c.expect) failures.push(`on-topic ${c.expect} (${how}): ${first(c.text)} -> ${show(r)}`);
  }
}
for (const c of words) {
  const r = search(c.text, P);
  const top = (r.strong[0] || r.related[0] || {}).id;
  if (top !== c.expect) failures.push(`words "${c.text}" should list ${c.expect} first -> ${show(r)}`);
}
for (const c of offTopic) {
  for (const text of [c.text, flat(c.text)]) {
    const r = search(text, P);
    if (r.strong.length) failures.push(`off-topic opened ${r.strong[0].id}: ${first(c.text)}`);
  }
}
// Every entry is covered by at least one pasted case.
const covered = new Set([...onTopic, ...words].map((c) => c.expect));
for (const d of P) if (!covered.has(d.id)) failures.push(`no corpus case for ${d.id}`);

// A link that carries an error: #doctor?q=<text>. The page sets the route as the new hash
// (so the error leaves the address bar), puts the error in the search box and runs it.
const linked = fromLink("#doctor?q=" + encodeURIComponent("Error: Error acquiring the state lock"));
assert.strictEqual(linked.route, "doctor", "the route is what comes before the ?");
assert.strictEqual(search(linked.error, P).strong[0].id, "state-lock", "the linked error is looked up");
assert.deepStrictEqual(fromLink("#fix/state-lock"), { route: "fix/state-lock", error: null }, "links without a query keep working");
assert.deepStrictEqual(fromLink("#doctor/x?ref=hub"), { route: "doctor/x", error: null }, "no q, no error");
assert.doesNotThrow(() => fromLink("#doctor?q=%E0%A4%A"));
assert.strictEqual(fromLink("#doctor?q=%E0%A4%A").error, "", "a broken encoding gives an empty box");
const markup = "<img src=x onerror=alert(1)>";
assert.strictEqual(fromLink("#doctor?q=" + encodeURIComponent(markup)).error, markup, "markup comes back as plain text");
assert.strictEqual(search(markup, P).strong.length, 0);
assert.strictEqual(fromLink("#doctor?q=" + "a".repeat(5000)).error.length, 4000, "at most 4000 characters");
assert.strictEqual(fromLink("#doctor?q=" + encodeURIComponent("why? a&b")).error, "why? a&b", "? and & inside the error survive");

assert.ok(!failures.length, `${failures.length} search failures:\n  ${failures.join("\n  ")}`);
console.log(`fix search ok: ${onTopic.length} pasted errors answered, ${words.length} word searches, ${offTopic.length} other-tool errors left unanswered`);
