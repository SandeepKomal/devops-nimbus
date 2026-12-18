// Error search for Troubleshoot. Pure functions, no DOM, so tests can run it in Node.
// An entry is "the answer" only when the pasted text carries one of its strong
// signals (window.TRACK.doctorSignals): an exact code or rule id, a distinctive
// phrase from the error line, or a pattern. Common words never decide a match.
"use strict";

(function () {
  // Words that appear in errors from every tool; they can never make a match on their own.
  const GENERIC = new Set(("a an the and or but for to of in on at by with from into as is are was were be been being it its this that these those there here " +
    "not no nor can cannot could would should will may might must do does did done has have had any all some more most other such than then too very " +
    "error errors err failed fail fails failure fatal denied deny access user users connection connect connecting connected refused reset timeout timed out " +
    "found exist exists missing invalid unable unknown permission permissions allowed forbidden unauthorized ok true false null none " +
    "info warn warning warnings debug trace notice critical crit high medium low severity level " +
    "run running ran request requests response file files line lines exit code status process completed please check ensure set see " +
    "http https www com org net io main __main__ traceback recent call last raise raised exception operation operational " +
    "get got use used using new old version value name path type when what why how while after before now just only also again " +
    "server client service host localhost root admin app api default data test example internal local remote repository repo occurred calling called because " +
    "you your we our they them their he she i me my").split(/\s+/));

  // Log noise: ANSI colours, timestamps, log-level prefixes, long hex ids.
  function clean(text) {
    return String(text || "")
      .replace(/\u001b\[[0-9;]*[A-Za-z]/g, " ")
      .toLowerCase()
      .replace(/\b\d{4}-\d{2}-\d{2}[t ]\d{2}:\d{2}(:\d{2})?(\.\d+)?(z|[+-]\d{2}:?\d{2})?/g, " ")
      .replace(/\b\d{1,2}:\d{2}(:\d{2})?(\.\d+)?\s*(am|pm)?\b/g, " ")
      .replace(/\b[0-9a-f]{12,}\b/g, " ");
  }
  // Tokens keep dots, dashes and underscores, so rule ids such as CKV_AWS_24,
  // unpinned-uses or python.lang...formatted-sql-query stay whole.
  const tokens = (s) => s.split(/[^a-z0-9_.\-]+/).map((t) => t.replace(/^[.\-_]+|[.\-_]+$/g, "")).filter(Boolean);
  // Phrases compare on letters and digits only, so quoting and punctuation do not matter.
  const flat = (s) => " " + s.replace(/[^a-z0-9]+/g, " ").trim() + " ";
  const flatNoNum = (s) => " " + s.replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w && !/^\d+$/.test(w)).join(" ") + " ";
  // Quoted names ('admin'@'localhost', "api-7c9") are run-specific; drop them for word overlap.
  const unquote = (s) => s.replace(/(['"`])[^'"`\s]{1,64}\1/g, " ");
  const distinctive = (ws) => ws.filter((w) => w.length > 2 && !GENERIC.has(w) && !/^\d+$/.test(w) && !/^practice-/.test(w));

  function prepare(text) {
    const c = clean(text);
    const toks = tokens(c);
    const set = new Set(toks);
    // A dotted rule id also matches on its last parts: python.lang.security.audit.formatted-sql-query.
    for (const t of toks) if (t.includes(".")) for (const part of t.split(".")) if (part) set.add(part);
    return { raw: c, set, flat: flat(c), flatNoNum: flatNoNum(c), words: new Set(distinctive(tokens(unquote(c)))) };
  }

  // A paste whose line breaks were dropped glues the last word of one line to the
  // first of the next, so a phrase may touch other letters at its two ends.
  const phraseHit = (p, phrase) => {
    const f = flat(phrase.toLowerCase()).trim();
    return /\d/.test(phrase) ? p.flat.includes(f) : p.flatNoNum.includes(f);
  };
  // Codes match whole tokens. A long rule id (aws-access-token) also matches when glued
  // to the next line's first word, as long as no digit follows (ckv_aws_3 is not ckv_aws_33).
  const idChar = /[a-z0-9_.\-]/;
  function codeHit(p, code) {
    if (p.set.has(code)) return true;
    if (code.length < 8 || !/[-_]/.test(code)) return false;
    for (let i = p.raw.indexOf(code); i >= 0; i = p.raw.indexOf(code, i + 1)) {
      const before = p.raw[i - 1] || " ", after = p.raw[i + code.length] || " ";
      if (!idChar.test(before) && !/[0-9_.\-]/.test(after)) return true;
    }
    return false;
  }

  // Strong signals: 12 for an exact code, 10 for a phrase (or all of a phrase set), 10 for a pattern.
  function strength(p, sig) {
    let score = 0;
    const why = [];
    for (const c of sig.codes || []) if (codeHit(p, c.toLowerCase())) { score += 12; why.push(c); }
    for (const ph of sig.phrases || []) {
      const all = Array.isArray(ph) ? ph : [ph];
      if (all.every((x) => phraseHit(p, x))) { score += 10 + all.join(" ").split(/\s+/).length / 100; why.push(all.join(" + ")); }
    }
    for (const re of sig.patterns || []) if (new RegExp(re, "i").test(p.raw)) { score += 10; why.push("/" + re + "/"); }
    return { score, why };
  }

  const entryWords = (d) => new Set(distinctive(tokens(unquote(clean([d.title, d.error, d.tool].join(" "))))));

  // search(text, doctor, signals) ->
  //   { mode: "empty" }                          nothing typed
  //   { mode: "answer", best, also, why }        a strong match: open best; also: other entries with a full signal of their own
  //   { mode: "browse", ids }                    a short tool or topic word, such as "trivy"
  //   { mode: "none", related }                  nothing strong; related shares distinctive words only
  function search(text, doctor, signals) {
    const p = prepare(text);
    if (!p.set.size || String(text).trim().length < 3) return { mode: "empty" };
    const strong = [];
    for (const d of doctor) {
      const s = strength(p, signals[d.id] || {});
      if (s.score > 0) strong.push({ id: d.id, score: s.score, why: s.why });
    }
    strong.sort((a, b) => b.score - a.score);
    if (strong.length) return { mode: "answer", best: strong[0].id, why: strong[0].why, also: strong.slice(1, 4).filter((x) => x.score >= 10).map((x) => x.id) };

    // One to three typed words that name a tool or topic: list the entries that mention all of them.
    const q = [...p.words];
    const typed = !/[\r\n]/.test(String(text)) && tokens(p.raw).length <= 3;
    if (typed && q.length) {
      const ids = doctor.filter((d) => {
        const hay = [d.title, d.tool, d.group, d.error].join(" ").toLowerCase();
        return q.every((w) => hay.includes(w));
      }).map((d) => d.id);
      if (ids.length) return { mode: "browse", ids };
    }

    // Related, may not apply: at least two distinctive words in common with the entry's title, error or tool.
    const related = doctor.map((d) => {
      const ew = entryWords(d);
      return { id: d.id, n: q.filter((w) => ew.has(w)).length };
    }).filter((x) => x.n >= 2).sort((a, b) => b.n - a.n).slice(0, 3).map((x) => x.id);
    return { mode: "none", related };
  }

  // A link can carry an error to look up: #doctor?q=GH013%3A%20Repository%20rule%20violations.
  // Returns the route before the "?" and the error, decoded and cut to 4000 characters:
  // null when the link carries none, "" when its encoding is broken.
  function fromLink(hash) {
    const link = String(hash).replace(/^#/, "");
    const at = link.indexOf("?");
    if (at < 0) return { route: link, error: null };
    const q = /(?:^|&)q=([^&]*)/.exec(link.slice(at + 1));
    let error = null;
    if (q) try { error = decodeURIComponent(q[1]).slice(0, 4000); } catch { error = ""; }
    return { route: link.slice(0, at), error };
  }

  const api = { search, prepare, fromLink, GENERIC };
  if (typeof window !== "undefined") window.DSFixMatch = api;
  if (typeof module !== "undefined") module.exports = api;
})();
