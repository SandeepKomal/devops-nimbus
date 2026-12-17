// Error search for Troubleshoot. It names an entry as the answer only when the
// pasted text carries that entry's own error line or code (its `match`
// patterns), never because a few common words such as "access", "denied" or
// "failed" happen to overlap. Loaded by index.html and by tests/check_fix_search.js.
"use strict";

(function () {
  // Words that say nothing about which error this is.
  const GENERIC = new Set(("a an and are as at be been but by can cannot can't could did do does error errors exception failed failure fail fails " +
    "for from has have if in into is it its not of on or out please the this that to try was were when with without you your again any " +
    "access denied user users connection connect connecting refused timeout timed operation unable invalid request server service database " +
    "permission permissions found exist exists specified resource info warn warning debug critical fatal traceback most recent call last file line " +
    "module main production calling occurred check after before while than then there their what which will would should using used use one all " +
    "http https www com net org yes no true false null none get post put send dial tcp udp max retries retried exceeded reached caused " +
    "time code path open read write port host url see details").split(" "));
  // A short query must name more than these.
  const STOP = new Set("a an and are as at be by error errors fail failed failure for in is it not of on or the to".split(" "));

  // Whitespace and terminal colour codes are not part of the error.
  const tidy = (text) => String(text).replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "").replace(/\r/g, "").replace(/[ \t\u00a0]+/g, " ");

  // Words worth comparing: no quoted names, addresses, paths, ids, times or bare numbers.
  const words = (text) => tidy(text).toLowerCase()
    .replace(/'[^'\n]*'|"[^"\n]*"|`[^`\n]*`/g, " ")
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/g, " ")
    .replace(/arn:aws[\w-]*:\S+/g, " ")
    .replace(/\b\d{4}-\d\d-\d\d[t ]\d\d:\d\d[:\d.,]*z?\b|\b\d\d:\d\d:\d\d[.,\d]*\b/g, " ")
    .replace(/\b(\d{1,3}\.){3}\d{1,3}(:\d+)?\b/g, " ")
    .replace(/(^|\s)[~.]?\/\S*/g, " ")
    .replace(/\b[a-z0-9-]+(\.[a-z0-9-]+){2,}\b/g, " ")
    .replace(/\b(i|sg|subnet|vpc|vol|snap|ami|rtb|nat|acl|eni)-[0-9a-f]+\b/g, " ")
    .replace(/\b[0-9a-f-]{16,}\b/g, " ")
    .split(/[^a-z0-9_.-]+/)
    .map((w) => w.replace(/^[._-]+|[._-]+$/g, ""))
    .filter((w) => w.length > 2 && !/^\d+$/.test(w) && !GENERIC.has(w));

  const compiled = new WeakMap();
  function patterns(d) {
    if (!compiled.has(d)) {
      const re = (list) => (list || []).map((p) => new RegExp(p, "i"));
      compiled.set(d, { match: re(d.match), unless: re(d.unless), vocab: new Set(words([d.title, ...d.errors].join("\n"))) });
    }
    return compiled.get(d);
  }

  // rank(text, entries) -> { best, search, related }
  //   best:    entries whose own error line or code is in the text, strongest first. Only these are "the answer".
  //   search:  for a short query such as "AccessDenied" or "502", entries whose title or error text has every word.
  //   related: when nothing matches, up to three entries that share uncommon words. They may not apply.
  function rank(text, entries) {
    const none = { best: [], search: [], related: [] };
    const t = tidy(text).trim();
    if (!t) return none;
    const scored = [];
    entries.forEach((d, i) => {
      const p = patterns(d);
      if (p.unless.some((re) => re.test(t))) return;
      const hits = p.match.filter((re) => re.test(t)).length;
      if (hits) scored.push([d, hits, i]);
    });
    const best = scored.sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(([d]) => d).slice(0, 4);
    if (best.length) return { ...none, best };

    const mine = [...new Set(words(t))];
    // A short query is a search, not a pasted error.
    if (!/\n/.test(t) && t.length <= 40) {
      const q = t.toLowerCase().split(/[^a-z0-9_.:-]+/).map((w) => w.replace(/^[.:-]+|[.:-]+$/g, "")).filter(Boolean);
      if (q.length && q.length <= 4 && q.some((w) => w.length > 2 && !STOP.has(w))) {
        const has = (s, w) => new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}([^a-z0-9]|$)`).test(s);
        const found = entries.map((d, i) => {
          const title = `${d.title} ${d.id.replace(/-/g, " ")}`.toLowerCase();
          const all = `${title} ${d.errors.join(" ")}`.toLowerCase();
          if (!q.every((w) => has(all, w))) return null;
          return [d, q.filter((w) => has(title, w)).length, i];
        }).filter(Boolean).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(([d]) => d);
        if (found.length) return { ...none, search: found.slice(0, 8) };
      }
    }

    // Words that most entries share (bucket, role, instance) are no evidence either.
    const df = {};
    for (const d of entries) for (const w of patterns(d).vocab) df[w] = (df[w] || 0) + 1;
    const rare = mine.filter((w) => df[w] && df[w] <= 3);
    const related = entries.map((d, i) => [d, rare.filter((w) => patterns(d).vocab.has(w)).length, i])
      .filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1] || a[2] - b[2]).slice(0, 3).map(([d]) => d);
    return { ...none, related };
  }

  // A link can carry an error to look up: #doctor?q=An%20error%20occurred%20(AccessDenied).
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

  const api = { rank, words, fromLink };
  if (typeof window !== "undefined") window.AQFix = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
