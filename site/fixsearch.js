// Troubleshoot search: which answer, if any, a pasted error is about.
// An answer opens only on a strong match: the paste contains one of the
// entry's key lines or error codes (its `keys`), or most of the distinctive
// words of its error line. Anything weaker is at most "related".
// No DOM here, so tests/check_fix_search.js runs it in Node.
"use strict";

(function () {
  // Words that say something failed but not what: never enough on their own.
  const GENERIC = new Set(("error errors err failed failure fail fails failing denied deny access accessed user users connection connections connect connecting connected "
    + "refused refuse timeout timeouts timed time out not found unable cannot can could couldn would should invalid permission permissions forbidden unauthorized "
    + "the and for with from this that these those was were are has have had been being will may might must please check see more info information warning warnings "
    + "warn debug notice critical fatal exception traceback line lines file files run runs running process processes operation operations production prod staging "
    + "main default when while into onto your you our its there here what which then than also only just any all some none exit code status request response "
    + "server client host localhost port unknown missing new old set get got use used using yet try again does did done doesn didn isn aren wasn weren "
    + "col requested returned url uri occurred called calling").split(" "));
  // Words every Actions answer shares: fine to browse by, too common to relate two errors.
  const DOMAIN = new Set("github actions action workflow workflows job jobs step steps runner runners yml yaml repository repo".split(" "));

  // What a log adds around the message: escapes, timestamps, ##[error] markers.
  const clean = (q) => String(q)
    .replace(/\u001b\[[0-9;]*[A-Za-z]/g, "")
    .replace(/\b\d{4}-\d\d-\d\d[T ]\d\d:\d\d:\d\d(?:[.,]\d+)?(?:Z|[+-]\d\d:?\d\d)?/g, " ")
    .replace(/##\[(?:error|warning|notice|debug|group|endgroup)\]/gi, " ")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

  // Distinctive words: no log levels, logger names, paths, URLs, quoted names, numbers or ids.
  function tokens(q) {
    const s = clean(q)
      .replace(/\b(?:https?|ssh|git):\/\/\S+/g, " ")
      .replace(/(?:^|\s)\S*[\\/]\S*/g, " ")
      .replace(/'[^']{0,80}'|"[^"]{0,80}"|`[^`]{0,80}`/g, " ")
      .replace(/\b(?:info|error|warn|warning|debug|critical|fatal|trace)\s*:\s*(?:__main__|[a-z_][\w.]*)?\s*:/g, " ")
      .replace(/__main__/g, " ");
    return (s.match(/[a-z][a-z0-9_]*(?:[.-][a-z0-9_]+)*/g) || [])
      .filter((w) => w.length > 2 && !GENERIC.has(w) && !/^[0-9a-f]{7,}$/.test(w) && !/\d{3,}/.test(w));
  }

  // keys: strings (case-insensitive, `*` stands for a short variable part) or RegExps.
  // A key that starts or ends with a digit must match the whole number: exit code 1 is not 127.
  const compiled = new WeakMap();
  function keyRegExps(d) {
    if (compiled.has(d)) return compiled.get(d);
    const list = (d.keys || []).map((k) => {
      if (k instanceof RegExp) return new RegExp(k.source, k.flags.includes("i") ? k.flags : k.flags + "i");
      const src = k.toLowerCase().split("*").map((p) => p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s*")).join(".{0,80}?");
      return new RegExp((/^\d/.test(k) ? "(?<!\\d)" : "") + src + (/\d$/.test(k) ? "(?!\\d)" : ""), "i");
    });
    compiled.set(d, list);
    return list;
  }
  const vocab = new WeakMap();
  function entryWords(d) {
    if (!vocab.has(d)) {
      const own = new Set(tokens(d.error.startsWith("(") ? "" : d.error).filter((w) => !DOMAIN.has(w)));
      const all = new Set([...tokens(d.title + " " + d.error), ...(d.keys || []).filter((k) => typeof k === "string").flatMap(tokens)].filter((w) => !DOMAIN.has(w)));
      vocab.set(d, { own, all });
    }
    return vocab.get(d);
  }

  // How strongly the paste is about entry d: 0 is not at all.
  function strength(d, text, words) {
    let score = 0;
    let longest = 0;
    for (const re of keyRegExps(d)) {
      const m = text.match(re);
      if (m) { score += 1; longest = Math.max(longest, m[0].length); }
    }
    // Most of the distinctive words of the entry's own error line.
    const own = entryWords(d).own;
    if (own.size >= 3) {
      const shared = [...own].filter((w) => words.has(w)).length;
      if (shared >= 3 && shared / own.size >= 0.7) { score += 1; longest = Math.max(longest, shared * 6); }
    }
    // Catch-all answers (any exit code, any schema error) give way to a specific one.
    if (d.broad) score /= 2;
    return score ? score + longest / 1000 : 0;
  }

  // search(entries, q) -> { kind, top, strong, related, browse }
  //   kind "empty":  nothing typed.
  //   kind "answer": strong[0] is the answer; strong lists every strong match, best first.
  //   kind "browse": a few typed words; browse lists the entries that mention all of them.
  //   kind "none":   no answer we can stand behind; related holds at most three entries
  //                  that share distinctive words, to show as "may not apply".
  function search(entries, q) {
    const text = clean(q);
    const out = { kind: "empty", top: null, strong: [], related: [], browse: [] };
    if (!text) return out;
    const all = tokens(q);
    const words = new Set(all);
    const strong = entries.map((d) => [strength(d, text, words), d]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]);
    if (strong.length) {
      out.kind = "answer";
      out.strong = strong.map(([, d]) => d.id);
      out.top = out.strong[0];
      return out;
    }
    // A few typed words browse; anything shaped like a log line (a colon, a path, quotes) is a paste.
    const typed = !/[\r\n:/\\'"`]/.test(q) && text.split(" ").length <= 4 && text.length <= 40;
    if (typed && all.length) {
      const hay = (d) => [d.title, d.error, d.meaning, ...d.causes.flatMap((c) => [c.why, c.fix, ...c.check]), ...(d.keys || []).map(String)].join(" ").toLowerCase();
      out.browse = entries.filter((d) => all.every((w) => hay(d).includes(w))).map((d) => d.id);
      if (out.browse.length) { out.kind = "browse"; return out; }
    }
    out.kind = "none";
    const rel = [...words].filter((w) => !DOMAIN.has(w));
    out.related = entries.map((d) => [rel.filter((w) => entryWords(d).all.has(w)).length, d])
      .filter(([n]) => n >= 2).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, d]) => d.id);
    return out;
  }

  // A link can carry an error to look up: #doctor?q=Resource%20not%20accessible%20by%20integration.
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

  window.AQFix = { search, tokens, clean, fromLink };
})();
