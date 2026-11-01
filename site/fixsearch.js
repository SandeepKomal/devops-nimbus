// Error search for Troubleshoot. Finds the entry a pasted error belongs to, and says it
// has an answer only when the evidence is strong: the entry's own error line, one of its
// signal phrases or error codes, or nearly all of its distinctive words. Otherwise it
// offers at most a few related entries, clearly marked as such. Pure functions: the
// tests run the same code under Node (site-tests/check_fix_search.js).
"use strict";
(function () {
  // Lower case, one kind of quote and no quote marks, single spaces: names in quotes
  // ('admin', "shop") stay as plain words, and "can't" is matched as "cant".
  const norm = (s) => String(s).toLowerCase().replace(/[‘’‚‛`´“”]/g, "'").replace(/['"]/g, "").replace(/\s+/g, " ").trim();

  // Words that say nothing about which error it is: log levels and prefixes, words every
  // error has, and parts of host names and paths.
  const GENERIC = new Set(("error errors err failed failure fail fails denied access user users connection connections connect connecting connected " +
    "the and for with from not this that was were are has have had you your can cannot could will would should into onto than then there their " +
    "info warn warning debug critical fatal notice trace traceback most recent call last file line main __main__ exception exceptions raise raised " +
    "during handling above another occurred operation request response status code message script python python3 self return value type object " +
    "module function true false none null http https www com org net internal example localhost admin root usr lib bin home site packages " +
    "dist local var opt srv tmp etc run log logs server database data production prod staging host port please check see retry again " +
    "while when what which where why how all any some one two new old use used using get got set").split(" "));
  const words = (s) => norm(s).split(/[^a-z0-9_]+/).filter((w) => w.length > 2 && !/\d/.test(w) && !GENERIC.has(w));
  // The shape of an error line: quoted names and numbers removed, so the entry's example
  // matches the same error with other names, paths and ids.
  const shape = (s) => String(s).toLowerCase().replace(/[‘’`]/g, "'").replace(/[“”]/g, '"')
    .replace(/'[^'\n]{0,120}'|"[^"\n]{0,120}"/g, " ").replace(/[0-9]+/g, "#").replace(/\s+/g, " ").trim();

  const cache = new WeakMap();
  function index(doctor) {
    if (cache.has(doctor)) return cache.get(doctor);
    const entries = doctor.map((d) => {
      // The example's first line without its exception class prefix; too short to say
      // anything once names and numbers are gone (pymysql.err.OperationalError: (#, )) is no evidence.
      const line = shape(d.error.split("\n")[0]), rest = line.replace(/^[\w.]+: /, "");
      const head = rest.replace(/[^a-z]/g, "").length >= 10 ? line : "";
      const key = new Set(words(`${d.title.replace(/'[^']*'/g, " ")} ${d.error.split("\n")[0].replace(/'[^']*'|"[^"]*"/g, " ")}`));
      const all = new Set(words(`${d.title} ${d.error} ${d.meaning} ${d.symptom || ""}`));
      const signals = (d.match || []).map((m) => (Array.isArray(m) ? m : [m, 0])).map(([m, bonus]) => [typeof m === "string" ? norm(m) : m, bonus]);
      return { d, head, key, all, signals };
    });
    const df = new Map();
    for (const e of entries) for (const w of e.all) df.set(w, (df.get(w) || 0) + 1);
    const out = { entries, df };
    cache.set(doctor, out);
    return out;
  }

  // The strongest evidence that this text is the entry's error, or 0.
  function strength(e, text, textShape, textWords) {
    let best = 0;
    for (const [m, bonus] of e.signals) {
      if (typeof m === "string") { if (m && text.includes(m)) best = Math.max(best, 100 + m.length + bonus); }
      else { const r = m.exec(text); if (r) best = Math.max(best, 100 + r[0].length + bonus); }
    }
    // Weaker than any hand-written signal, which are more specific.
    if (e.head && textShape.includes(e.head)) best = Math.max(best, 105);
    if (e.key.size >= 3) {
      const hit = [...e.key].filter((w) => textWords.has(w)).length;
      if (hit >= 3 && hit >= Math.ceil(e.key.size * 0.8)) best = Math.max(best, 60 + hit);
    }
    return best;
  }

  // mode "answer": hits[0] is the answer and the rest are strong too.
  // mode "related": nothing strong; related holds at most three entries that share
  //   distinctive words with the text, to be shown as "may not apply".
  // mode "keyword": a few typed words, not an error: hits are entries that mention them.
  // null: nothing to search for.
  function search(text, doctor) {
    const raw = String(text || "");
    if (!raw.trim()) return null;
    const { entries, df } = index(doctor);
    const t = norm(raw), ts = shape(raw), tw = new Set(words(raw));
    const strong = entries.map((e) => [e, strength(e, t, ts, tw)]).filter(([, s]) => s > 0).sort((a, b) => b[1] - a[1]);
    if (strong.length) return { mode: "answer", hits: strong.map(([e]) => e.d), related: [] };
    const typed = raw.trim().split(/\s+/);
    if (typed.length <= 3 && !/[:()[\]\n]/.test(raw) && raw.trim().length <= 40) {
      const q = typed.map((w) => w.toLowerCase()).filter((w) => w.length > 1);
      const hits = entries.filter((e) => {
        const hay = `${e.d.title} ${e.d.error} ${e.d.meaning} ${e.d.symptom || ""} ${e.d.causes.map((c) => c.why).join(" ")}`.toLowerCase();
        return q.length && q.every((w) => hay.includes(w));
      }).map((e) => e.d);
      return { mode: "keyword", hits, related: [] };
    }
    const related = entries.map((e) => {
      const shared = [...tw].filter((w) => e.all.has(w) && df.get(w) <= 3);
      return [e, shared.length, shared.reduce((n, w) => n + 1 / df.get(w), 0)];
    }).filter(([, n]) => n >= 2).sort((a, b) => b[2] - a[2]).slice(0, 3).map(([e]) => e.d);
    return { mode: "related", hits: [], related };
  }

  // A link can carry an error to look up: #fix?q=ModuleNotFoundError%3A%20No%20module%20named%20requests.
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

  window.PYFixSearch = { search, norm, words, fromLink };
})();
