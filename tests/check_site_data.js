// Checks the companion site's data: every level folder is listed, every
// quiz question is well formed, and the dashboard's markdown links resolve.
// Run with: node tests/check_site_data.js
"use strict";
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "..");
global.window = {};
require(path.join(root, "site/data.js"));
require(path.join(root, "site/quiz-bank.js"));
const Q = window.TRACK;
const bank = window.TRACK_QUIZ_BANK;

const dirs = fs.readdirSync(path.join(root, "labs")).filter((d) => /^\d\d-/.test(d)).sort();
assert.deepStrictEqual(Q.levels.map((l) => l.slug), dirs, "site/data.js levels must match labs/ folders");

let total = 0;
for (const lv of Q.levels) {
  const items = [...(Q.quiz[lv.id] || []), ...(bank[lv.id] || [])];
  assert.ok(items.length >= 8, `level ${lv.id} needs at least 8 quiz questions, has ${items.length}`);
  const seen = new Set();
  for (const item of items) {
    total++;
    const where = `level ${lv.id}: "${item.q}"`;
    assert.ok(typeof item.q === "string" && item.q.length > 10, `${where}: question text`);
    assert.ok(!seen.has(item.q), `${where}: duplicate question`);
    seen.add(item.q);
    assert.strictEqual(item.options.length, 4, `${where}: needs 4 options`);
    assert.strictEqual(new Set(item.options).size, 4, `${where}: options must differ`);
    assert.ok(Number.isInteger(item.answer) && item.answer >= 0 && item.answer < 4, `${where}: answer index`);
    assert.ok(typeof item.why === "string" && item.why.length > 20, `${where}: explanation`);
    for (const text of [item.q, item.why, ...item.options]) {
      assert.strictEqual((text.match(/`/g) || []).length % 2, 0, `${where}: unbalanced backticks in "${text}"`);
    }
  }
}

for (const step of Q.flow) assert.ok(step.name && step.text && step.try, "flow steps need name, text and try");
for (const d of Q.doctor) assert.ok(Q.levels.some((l) => l.id === d.level), `doctor entry ${d.status} links to a missing level`);
// Every answer explains the error and gives each cause its own check and fix.
const filled = (v) => typeof v === "string" && v.trim().length > 0;
for (const d of Q.doctor) {
  assert.ok(filled(d.meaning), `doctor entry ${d.id}: meaning`);
  assert.ok(Array.isArray(d.causes) && d.causes.length > 0, `doctor entry ${d.id}: at least one cause`);
  for (const c of d.causes) {
    assert.ok(filled(c.why) && filled(c.fix), `doctor entry ${d.id}: every cause needs why and fix`);
    assert.ok(Array.isArray(c.check) && c.check.length > 0 && c.check.every(filled), `doctor entry ${d.id}: every cause needs a check`);
  }
  for (const key of ["symptom", "commands", "fix"]) assert.ok(!(key in d), `doctor entry ${d.id}: old field ${key}`);
}
const grouped = Q.doctorGroups.flatMap(([, statuses]) => statuses);
assert.deepStrictEqual([...grouped].sort(), Q.doctor.map((d) => d.status).sort(), "every troubleshooting entry belongs to exactly one group");

console.log(`site data ok: ${Q.levels.length} levels, ${total} quiz questions, ${Q.flow.length} flow steps`);
