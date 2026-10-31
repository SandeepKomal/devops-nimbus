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

assert.deepStrictEqual(failures, [], `\n${failures.join("\n")}`);
console.log(`fix search ok: ${corpus.on.length} real errors give the right answer (or none), ${corpus.off.length} from other tools open nothing; ${Q.doctor.length} entries find their own example`);
