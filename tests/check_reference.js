// Checks the site as a reference: every scenario and Troubleshoot entry has a
// stable link that opens it, every entry is a complete answer, a pasted error
// finds its entry, and the pages search engines read are listed and current.
// Run with: node tests/check_reference.js
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "..");
const site = (file) => fs.readFileSync(path.join(root, "site", file), "utf8");
global.window = {};
require(path.join(root, "site/data.js"));
require(path.join(root, "site/playground.js"));
require(path.join(root, "site/reference.js"));
const { render } = require(path.join(root, "tools/build-problems.js"));
const Q = window.TRACK;
const { route, fromLink, search, find, slug } = window.KQRef;
const scenarioIds = window.KQSim.SCENARIOS.map((s) => s.id);

// Links: unique, safe in a URL as they are, and each opens its own item.
const LINK_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
assert.strictEqual(new Set(scenarioIds).size, scenarioIds.length, "scenario ids must be unique");
for (const id of scenarioIds) {
  assert.match(id, LINK_ID, `scenario ${id}: link id`);
  assert.deepStrictEqual(route("#play/" + id, Q.doctor, scenarioIds), { tab: "path", scenario: id }, `#play/${id} opens it`);
}
assert.strictEqual(new Set(Q.doctor.map((d) => d.id)).size, Q.doctor.length, "Troubleshoot ids must be unique");
Q.doctor.forEach((d, i) => {
  assert.match(d.id || "", LINK_ID, `${d.status}: link id`);
  assert.deepStrictEqual(route("#fix/" + d.id, Q.doctor, scenarioIds), { tab: "doctor", fix: i }, `#fix/${d.id} opens it`);
  // Links shared before #fix existed keep working.
  assert.deepStrictEqual(route("#doctor/" + slug(d.status), Q.doctor, scenarioIds), { tab: "doctor", fix: i }, `#doctor/${slug(d.status)} opens it`);
});
// A renamed entry keeps its old #doctor link.
assert.deepStrictEqual(route("#doctor/pending-preemption-is-not-helpful", Q.doctor, scenarioIds), { tab: "doctor", fix: Q.doctor.findIndex((d) => d.id === "pending-preemption") });
assert.deepStrictEqual(route("#play/nope", Q.doctor, scenarioIds), { tab: "path", scenario: null });
assert.deepStrictEqual(route("#fix/nope", Q.doctor, scenarioIds), { tab: "doctor", fix: -1 });
assert.deepStrictEqual(route("#%E0%A4%A", Q.doctor, scenarioIds), { tab: "path" });
assert.deepStrictEqual(route("#cheats", Q.doctor, scenarioIds), { tab: "cheats" });

// A link that carries an error: #doctor?q=<text>. The page sets the route as the new hash
// (so the error leaves the address bar), puts the error in the search box and runs it.
const crash = "Back-off restarting failed container web in pod web-5d8f9c7b6-q4w2x_default(1f0c)";
const linked = fromLink("#doctor?q=" + encodeURIComponent(crash));
assert.strictEqual(linked.route, "doctor", "the route is what comes before the ?");
assert.strictEqual(Q.doctor[search(linked.error, Q.doctor)[0]].id, "crashloopbackoff", "the linked error is looked up");
assert.deepStrictEqual(route("#doctor?q=" + encodeURIComponent(crash), Q.doctor, scenarioIds), { tab: "doctor", fix: -1 }, "the query is not part of the route");
assert.deepStrictEqual(route("#fix?q=x", Q.doctor, scenarioIds), { tab: "doctor", fix: -1 });
assert.deepStrictEqual(fromLink("#fix/crashloopbackoff"), { route: "fix/crashloopbackoff", error: null }, "links without a query keep working");
assert.deepStrictEqual(fromLink("#doctor/x?ref=hub"), { route: "doctor/x", error: null }, "no q, no error");
assert.doesNotThrow(() => fromLink("#doctor?q=%E0%A4%A"));
assert.strictEqual(fromLink("#doctor?q=%E0%A4%A").error, "", "a broken encoding gives an empty box");
const markup = "<img src=x onerror=alert(1)>";
assert.strictEqual(fromLink("#doctor?q=" + encodeURIComponent(markup)).error, markup, "markup comes back as plain text");
assert.deepStrictEqual(search(markup, Q.doctor), []);
assert.strictEqual(fromLink("#doctor?q=" + "a".repeat(5000)).error.length, 4000, "at most 4000 characters");
assert.strictEqual(fromLink("#doctor?q=" + encodeURIComponent("why? a&b")).error, "why? a&b", "? and & inside the error survive");

// Every entry reads as a full answer, and Practise it opens real scenarios.
const text = (v) => typeof v === "string" && v.trim().length > 0;
const texts = (v) => Array.isArray(v) && v.length > 0 && v.every(text);
for (const d of Q.doctor) {
  const where = `Troubleshoot "${d.status}"`;
  for (const key of ["status", "error", "meaning"]) assert.ok(text(d[key]), `${where}: ${key}`);
  assert.ok(texts(d.prevent), `${where}: prevent`);
  // Practise it: playground scenarios, or, for a manifest kubectl rejects, YAML X-ray.
  assert.ok(Array.isArray(d.scenarios) && d.scenarios.every(text) && (d.scenarios.length > 0 || d.xray === true), `${where}: scenarios, or xray: true`);
  assert.ok(texts(d.match), `${where}: match phrases`);
  for (const id of d.scenarios) assert.ok(scenarioIds.includes(id), `${where}: Practise it links to unknown scenario ${id}`);
  for (const t of [d.meaning, ...d.causes.flatMap((c) => [c.why, c.fix]), ...d.prevent]) assert.strictEqual((t.match(/`/g) || []).length % 2, 0, `${where}: unbalanced backticks in "${t}"`);
}

// Search: an entry's own error, pasted with a real Pod name, opens it. A few
// entries show sample output rather than an error of their own, which proves
// nothing alone: those must not open another entry (the StatefulSet's shows
// its first Pod in CrashLoopBackOff, which is the error to fix first).
const SAMPLE_OUTPUT = { "statefulset-stuck": "crashloopbackoff", "intermittent-failures": null, "config-not-reloaded": null, "daemonset-missing-node": null, "stale-image-tag": null };
Q.doctor.forEach((d) => {
  const { strong } = find(`pod/menu-7d9f8c6b5-x2k7l ${d.error}`, Q.doctor);
  const want = d.id in SAMPLE_OUTPUT ? SAMPLE_OUTPUT[d.id] : d.id;
  assert.strictEqual(strong.length ? Q.doctor[strong[0]].id : null, want, `searching the error of "${d.status}"`);
});
const first = (q) => Q.doctor[search(q, Q.doctor)[0]].id;
assert.strictEqual(first("Back-off restarting failed container web in pod web-5d8f9c7b6-q4w2x_default(1f0c)"), "crashloopbackoff");
assert.strictEqual(first("OOMKILLED"), "oomkilled");
assert.strictEqual(first("403"), "forbidden-403");
assert.strictEqual(first("hpa"), "hpa-unknown");
assert.deepStrictEqual(search("", Q.doctor), []);
assert.deepStrictEqual(search("menu-7d9f8c6b5-x2k7l 12 7", Q.doctor), [], "names and counts alone match nothing");

// What search engines read: the sitemap lists every page, and problems.html is current.
const pages = fs.readdirSync(path.join(root, "site")).filter((f) => f.endsWith(".html")).sort();
const urls = [...site("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
assert.deepStrictEqual(urls.sort(), pages.map((f) => Q.site + (f === "index.html" ? "" : f)).sort(), "sitemap.xml lists every page");
assert.match(site("robots.txt"), new RegExp(`^Sitemap: ${Q.site}sitemap.xml$`, "m"));
for (const f of pages) {
  const html = site(f);
  assert.ok(html.includes(`<link rel="canonical" href="${Q.site}${f === "index.html" ? "" : f}">`), `${f}: canonical link`);
  for (const tag of ['name="description"', 'property="og:title"', 'property="og:description"']) assert.ok(html.includes(`<meta ${tag} content="`), `${f}: ${tag}`);
  assert.ok(!/property="og:image"/.test(html), `${f}: no external images`);
}
const problems = site("problems.html");
assert.ok(problems === render(), "site/problems.html is out of date: run node tools/build-problems.js");
for (const d of Q.doctor) assert.ok(problems.includes(`<article class="card problem" id="${d.id}"`), `problems.html: section for ${d.id}`);
assert.ok(!/<script|style="/.test(problems), "problems.html: no scripts or inline styles");

console.log(`reference ok: ${scenarioIds.length} scenario links, ${Q.doctor.length} Troubleshoot entries, ${pages.length} pages in the sitemap`);
