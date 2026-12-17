// Search over the troubleshooting reference with pasted error text. No DOM access.
//
// An entry is a match only when the paste contains one of its distinctive
// error lines (its `match` signals) or a clear majority of its distinctive
// words. Everything else is at most "related": it shares two or more
// distinctive words, never only common ones such as error, failed, denied,
// access, user or connection. Log levels, timestamps, host names, addresses,
// paths, quoted names and plain numbers are ignored when counting words.
//
// A signal is a phrase (matched on whole words, case and punctuation
// ignored), a "/regex/" tested on the lower-cased text, or a list of these
// that must all be present.
"use strict";

(function (root) {
  const GENERIC = new Set(("the and for was with that this from have not are but you all your can will has had into its any one per only than then there their what when where which while who why how " +
    "over under after before about again also been being both each few more most other some such own same too very just now out off use used using does did doing done get got make made " +
    "run runs running ran see seen try tried please info information debug warn warning warnings error errors err fatal failed failure fail fails critical exception traceback recent call last " +
    "line lines column file files offending here task tasks msg message changed false true null none unreachable denied access permission permissions user users connection connect connecting " +
    "connected refused timeout timed time found exist exists invalid unable cannot could would should may might must need needs missing unknown host hosts server servers database production " +
    "operation process code status request response value values data name names path directory type main localhost root admin app application system ok rc stdout stderr cmd skipping " +
    "help doesn don isn didn won anything something nothing even still way install installed installing package packages read either required because details open json trying").split(" "));
  const MONTHS = "jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec";

  // Lower case, no ANSI colours, and JSON escapes such as \n read as spaces.
  const lower = (s) => String(s).replace(/\x1b\[[0-9;]*[A-Za-z]/g, "").replace(/\\[nrt]/g, " ").toLowerCase();
  const flat = (s) => " " + lower(s).replace(/[^a-z0-9]+/g, " ").trim() + " ";

  // The words that carry meaning, without the noise around an error.
  function words(s) {
    const t = lower(s)
      .replace(/\b\d{4}-\d{2}-\d{2}[ t]\d{2}:\d{2}(:\d{2})?([.,]\d+)?z?\b/g, " ")
      .replace(new RegExp(`\\b(${MONTHS})[a-z]*\\s+\\d{1,2}\\s+\\d{2}:\\d{2}(:\\d{2})?\\b`, "g"), " ")
      .replace(/\b\d{1,2}:\d{2}(:\d{2})?([.,]\d+)?\b/g, " ")
      .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/g, " ")
      .replace(/\S+@\S+/g, " ")
      .replace(/(^|[\s'"(=:[,])(~|\.{1,2})?\/[^\s'",)\]]*/g, "$1 ")
      .replace(/'[^'\n]{1,80}'/g, " ")
      .replace(/\[[^\]\n]{1,80}\]/g, " ")
      .replace(/\b(p|u|n|pid)=\S+/g, " ")
      .replace(/\b[\w-]+\.service\b/g, " ")
      .replace(/__\w+__/g, " ");
    return [...new Set(t.split(/[^a-z0-9_]+/).filter((w) => w.length > 2 && !GENERIC.has(w) && !/^\d+$/.test(w) && !/^[0-9a-f]{12,}$/.test(w)))];
  }

  function compile(sig) {
    const parts = (Array.isArray(sig) ? sig : [sig]).map((p) => {
      if (p.length > 2 && p.startsWith("/") && p.endsWith("/")) {
        const re = new RegExp(p.slice(1, -1));
        return (raw) => { const m = re.exec(raw); return m ? Math.max(m[0].length, 1) : 0; };
      }
      const phrase = flat(p);
      return (_, f) => (f.includes(phrase) ? phrase.length - 2 : 0);
    });
    return (raw, f) => {
      let n = 0;
      for (const p of parts) { const k = p(raw, f); if (!k) return 0; n += k; }
      return n;
    };
  }

  const cache = new WeakMap();
  function prepare(doctor) {
    if (cache.has(doctor)) return cache.get(doctor);
    const entries = doctor.map((d) => ({
      signals: (d.match || []).map(compile),
      title: words(d.title),
      own: new Set([...words(d.title), ...words(d.error)])
    }));
    // How many entries use each word: a word most entries share says little.
    const df = new Map();
    for (const e of entries) for (const w of e.own) df.set(w, (df.get(w) || 0) + 1);
    const idx = { entries, df, n: doctor.length };
    cache.set(doctor, idx);
    return idx;
  }

  // Returns { strong, related }: entry indexes, best first. Only `strong`
  // may be shown or opened as the answer.
  function analyse(doctor, q) {
    const text = String(q || "");
    if (!text.trim()) return { strong: [], related: [] };
    const { entries, df, n } = prepare(doctor);
    const raw = lower(text);
    const f = flat(text);
    const ws = words(text);
    // A word or two typed as a search may name a topic; a pasted error must share two rarer words.
    const short = ws.length <= 2 && !/\n/.test(text.trim()) && text.trim().split(/\s+/).length <= 3;
    const strong = [];
    const related = [];
    entries.forEach((e, i) => {
      let best = 0;
      for (const s of e.signals) best = Math.max(best, s(raw, f));
      // A clear majority of the entry's own distinctive title words, and enough of them.
      const titleHits = e.title.filter((w) => ws.includes(w)).length;
      if (!best && e.title.length >= 4 && titleHits >= 4 && titleHits / e.title.length >= 0.75) best = 1;
      if (best) { strong.push([best, i]); return; }
      const shared = ws.filter((w) => e.own.has(w) && (short || df.get(w) <= Math.max(3, n / 12)));
      if (shared.length >= (short ? 1 : 2)) related.push([shared.reduce((a, w) => a + 1 / df.get(w), 0), i]);
    });
    const order = (xs) => xs.sort((a, b) => b[0] - a[0] || a[1] - b[1]).map(([, i]) => i);
    return { strong: order(strong), related: order(related).slice(0, 3) };
  }

  // The indexes to list, best first: the matches, then related entries.
  function search(doctor, q, limit = 6) {
    const { strong, related } = analyse(doctor, q);
    return [...strong, ...related].slice(0, limit);
  }

  // A link can carry an error to look up: #doctor?q=Missing%20sudo%20password.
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

  search.analyse = analyse;
  search.words = words;
  search.fromLink = fromLink;
  root.AQSearch = search;
})(typeof window !== "undefined" ? window : globalThis);
