// The Troubleshoot search gives an answer only when it can stand behind it.
// site-tests/fix_corpus.json holds errors as people paste them: "on" cases name the entry
// that must be the answer (null when none fits, so none may open), "off" cases come from
// other tools and must get no answer and no "match" label. Each case is also run as the
// paste handler leaves it (line breaks turned into spaces).
"use strict";
const assert = require("assert");
const { Q, fixSearch } = require("./load");
const corpus = require("./fix_corpus.json");

const ids = new Set(Q.doctor.map((d) => d.id));
const forms = [["as pasted", (t) => t], ["on one line", (t) => t.replace(/\s*[\r\n]+\s*/g, " ")]];
const answer = (text) => {
  const r = fixSearch.search(text, Q.doctor);
  return r && r.mode === "answer" ? r.hits[0].id : null;
};
const failures = [];

assert.ok(corpus.on.length >= 40 && corpus.off.length >= 15, "corpus size");
for (const c of corpus.on) {
  assert.ok(c.expect === null || ids.has(c.expect), `corpus names an entry that exists: ${c.expect}`);
  for (const [form, f] of forms) {
    const got = answer(f(c.text));
    if (got !== c.expect) failures.push(`${form}: expected ${c.expect}, got ${got}: ${c.text.split("\n").pop().slice(0, 100)}`);
  }
}
for (const id of ids) assert.ok(corpus.on.some((c) => c.expect === id), `the corpus has a real-world case for ${id}`);

for (const c of corpus.off) {
  for (const [form, f] of forms) {
    const r = fixSearch.search(f(c.text), Q.doctor);
    if (r && r.mode === "answer") failures.push(`${form}: off-topic opened ${r.hits[0].id}: ${c.text.slice(0, 100)}`);
    if (r && r.mode === "keyword" && r.hits.length) failures.push(`${form}: off-topic listed as matching: ${c.text.slice(0, 100)}`);
    if (r && r.related.length > 3) failures.push(`${form}: more than three related entries: ${c.text.slice(0, 100)}`);
  }
}

// Every entry's own example finds itself.
for (const d of Q.doctor) if (answer(d.error) !== d.id) failures.push(`the example error of ${d.id} gives ${answer(d.error)}`);

// The owner's report: a MySQL login error is not a pip or AWS problem.
const owner = "INFO:__main__:Connecting to production database...\npymysql.err.OperationalError: (1045, \"Access denied for user 'admin'@'localhost'\")\nERROR:__main__:CRITICAL: Database operation failed";
assert.strictEqual(answer(owner), "mysqldenied", "the owner's MySQL error");
assert.strictEqual(answer("botocore.exceptions.ClientError: An error occurred (AccessDenied) when calling the GetObject operation: Access Denied"), "awsdenied");

// Common words alone are never an answer.
for (const t of ["error: access denied for this user, connection failed", "ERROR: operation failed with status 1, timeout, not found", "Permission denied (publickey)."]) {
  assert.notStrictEqual(fixSearch.search(t, Q.doctor).mode, "answer", `no answer for: ${t}`);
}
assert.strictEqual(fixSearch.search("   ", Q.doctor), null, "empty input shows the full list");

// A link that carries an error: #fix?q=<text>. The page sets the route as the new hash
// (so the error leaves the address bar), puts the error in the search box and runs it.
const { fromLink } = fixSearch;
const linked = fromLink("#fix?q=" + encodeURIComponent("error: externally-managed-environment"));
assert.strictEqual(linked.route, "fix", "the route is what comes before the ?");
assert.strictEqual(answer(linked.error), "pep668", "the linked error is looked up");
assert.deepStrictEqual(fromLink("#fix/pep668"), { route: "fix/pep668", error: null }, "links without a query keep working");
assert.deepStrictEqual(fromLink("#fix/x?ref=hub"), { route: "fix/x", error: null }, "no q, no error");
assert.doesNotThrow(() => fromLink("#fix?q=%E0%A4%A"));
assert.strictEqual(fromLink("#fix?q=%E0%A4%A").error, "", "a broken encoding gives an empty box");
const markup = "<img src=x onerror=alert(1)>";
assert.strictEqual(fromLink("#fix?q=" + encodeURIComponent(markup)).error, markup, "markup comes back as plain text");
assert.notStrictEqual(fixSearch.search(markup, Q.doctor).mode, "answer");
assert.strictEqual(fromLink("#fix?q=" + "a".repeat(5000)).error.length, 4000, "at most 4000 characters");
assert.strictEqual(fromLink("#fix?q=" + encodeURIComponent("why? a&b")).error, "why? a&b", "? and & inside the error survive");

assert.deepStrictEqual(failures, [], `\n${failures.join("\n")}`);
console.log(`fix search ok: ${corpus.on.length} real errors give the right answer (or none), ${corpus.off.length} from other tools open nothing; ${Q.doctor.length} entries find their own example`);
