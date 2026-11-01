// The Fix search: finds the reference entry for pasted error text, and only
// calls it the answer when the match is strong. Strong means the text holds
// one of the entry's distinctive error lines (its `match` phrases) or one of
// its exact error codes (`codes`, such as BucketNotEmpty). Shared words alone
// are never enough: they are offered as "related" and never opened. Used by app.js and by tests/check_fix_search.js.
"use strict";
(function () {
  // Words that say nothing about which error it is.
  const GENERIC = new Set(("a an the and or but for to of in on at by with from into onto as is are was were be been being this that these those it its " +
    "you your we our they their there here not no yes can cannot could would should will may might must do does did done has have had " +
    "error errors err failed failure fail fails failing fatal critical warning warn info debug trace notice exception traceback " +
    "denied access permission permissions user users admin root connection connect connecting connected refused reset timeout timed " +
    "found exist exists missing invalid unable unknown unexpected value values request response operation operations status code " +
    "database server service host port file files path line lines run running please try again see more details information " +
    "terraform main tf true false null new old get set use used using any all some only also just which when what why how than then " +
    "elapsed still creating destroying reading resource resources https http api id wrong right nothing something exit process completed command bash shell call last recent named").split(" "));

  // Prefixes that loggers, CI and Terraform's box drawing add to each line.
  const PREFIX = [
    /^\uFEFF/,
    /^\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(?:[.,]\d+)?(?:Z|[+-]\d\d:?\d\d)?\s*/,
    /^\[?\d{4}[/-]\d\d[/-]\d\d[ T]\d\d:\d\d:\d\d(?:[.,]\d+)?\]?\s*/,
    /^\[?\d\d:\d\d:\d\d(?:[.,]\d+)?\]?\s*/,
    /^##\[(?:error|warning|group|endgroup|debug|notice)\]\s*/i,
    /^\[?(?:INFO|ERROR|WARN|WARNING|DEBUG|TRACE|FATAL|CRITICAL)\]?(?::[\w.]+:|:|\s)\s*/,
    /^[│╷╵|]\s?/
  ];
  const ANSI = /\u001b\[[0-9;?]*[A-Za-z]/g;

  function clean(text) {
    return String(text).replace(ANSI, "").replace(/\r/g, "").replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, "\"")
      // Box drawing inside a line means the line breaks were lost (a one-line box).
      .replace(/(\S)[ \t]*[│╷╵](?=\s)/g, "$1\n")
      .split("\n").map((line) => {
        let l = line, prev;
        do { prev = l; for (const re of PREFIX) l = l.replace(re, ""); } while (l !== prev);
        return l.trimEnd();
      }).join("\n");
  }

  // Words with the noise taken out: quoted names, ids, versions, numbers and paths.
  function words(text) {
    return String(text).toLowerCase()
      .replace(/"[^"\n]*"|'[^'\n]*'/g, " ")
      .replace(/\b(?:sg|vpc|subnet|ami|i|vol|eni|igw|nat|rtb|acl|snap|lt)-[0-9a-f]{6,}\b/g, " ")
      .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/g, " ")
      .replace(/(?:[\w.-]*\/)+[\w.-]*/g, " ")
      .split(/[^a-z0-9_]+/).filter((w) => w.length > 2 && !/^\d+$/.test(w) && !GENERIC.has(w))
      .map((w) => (w.length > 5 ? w.replace(/(?:ing|ed|(?<!s)s)$/, "") : w)).filter((w) => !GENERIC.has(w));
  }

  // A match phrase: lowercase text where a space matches any run of white
  // space (Terraform wraps long lines), and * matches anything on one line.
  const phraseCache = new Map();
  function phrase(p) {
    if (!phraseCache.has(p)) {
      const src = p.toLowerCase().trim().split(/\s+/).map((part) => part.split("*").map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[^\\n]*?")).join("\\s+");
      phraseCache.set(p, new RegExp(src));
    }
    return phraseCache.get(p);
  }
  const codeCache = new Map();
  function code(c) {
    if (!codeCache.has(c)) codeCache.set(c, new RegExp("(?:^|[^A-Za-z0-9_.])" + c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "(?![A-Za-z0-9_])"));
    return codeCache.get(c);
  }

  let index = null;
  function build(problems) {
    if (index && index.problems === problems) return index;
    const entries = problems.map((d) => {
      const hay = new Set(words([d.title, d.error, ...(d.match || [])].join(" ")));
      const full = new Set([...hay, ...words([d.meaning, ...d.causes.flatMap((c) => [c.why, c.fix])].join(" "))]);
      return { d, hay, full };
    });
    const df = new Map();
    for (const e of entries) for (const w of e.full) df.set(w, (df.get(w) || 0) + 1);
    index = { problems, entries, df };
    return index;
  }

  // A few typed words rather than pasted output.
  const typed = (q) => !q.includes("\n") && q.split(/\s+/).length <= 6 && !/[:"'()[\]=]/.test(q);

  // search(text, problems) -> { mode, strong: [{ i, id }], related: [{ i, id }] }
  //   mode "paste": pasted error text. strong[0] is the answer to open; when
  //     strong is empty, nothing is opened and related holds at most three
  //     entries that share distinctive words.
  //   mode "words": typed search words. strong only when the words are an
  //     entry's own error line or code; related lists entries with the words.
  function search(text, problems) {
    const raw = String(text || "").trim();
    const empty = { mode: "paste", strong: [], related: [] };
    if (!raw) return empty;
    const ix = build(problems);
    const body = clean(raw);
    const lower = body.toLowerCase();
    const mode = typed(raw) ? "words" : "paste";
    const qw = [...new Set(words(body))];

    const strong = [];
    ix.entries.forEach((e, i) => {
      let best = 0, at = Infinity;
      for (const p of e.d.match || []) {
        const m = phrase(p).exec(lower);
        if (m && (p.length > best || (p.length === best && m.index < at))) { best = p.length; at = m.index; }
      }
      for (const c of e.d.codes || []) {
        const m = code(c).exec(body);
        if (m && (c.length + 20 > best)) { best = c.length + 20; at = Math.min(at, m.index); }
      }
      if (best) strong.push({ i, id: e.d.id, best, at });
    });
    strong.sort((a, b) => b.best - a.best || a.at - b.at);

    // Related: entries sharing distinctive words, rare words counting most.
    const n = ix.entries.length;
    const taken = new Set(strong.map((s) => s.i));
    const related = ix.entries.map((e, i) => {
      const shared = qw.filter((w) => (mode === "words" ? e.full : e.hay).has(w));
      // Words in the title or the error text count twice; rare words break ties.
      const rank = shared.length + qw.filter((w) => e.hay.has(w)).length;
      const weight = shared.reduce((s, w) => s + Math.log(1 + n / (ix.df.get(w) || 1)), 0);
      return { i, id: e.d.id, shared: shared.length, rank, weight };
    }).filter((r) => !taken.has(r.i) && (mode === "words"
      ? r.shared >= Math.max(1, Math.ceil(qw.length * 0.5))
      : r.shared >= 2 && r.shared >= qw.length * 0.25))
      .sort((a, b) => b.rank - a.rank || b.weight - a.weight)
      .slice(0, mode === "words" ? 6 : 3);

    return { mode, strong: strong.slice(0, 3).map(({ i, id }) => ({ i, id })), related: related.map(({ i, id }) => ({ i, id })) };
  }

  // A link can carry an error to look up: #doctor?q=Error%20acquiring%20the%20state%20lock.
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

  const api = { search, clean, words, fromLink };
  if (typeof window !== "undefined") window.TQFix = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
