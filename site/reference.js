// Deep links and the Troubleshoot search. No DOM access, so the page, the
// static problems page builder and the tests share the same code.
"use strict";

(function (root) {
  const TABS = ["path", "quiz", "xray", "doctor", "cheats", "arch"];
  const slug = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  // A link can carry an error to look up: #doctor?q=No%20space%20left%20on%20device.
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

  // #play/<scenario> opens a playground scenario, #fix/<entry> a Troubleshoot
  // entry; #doctor/<status slug> is the older form of #fix and still works.
  function route(hash, doctor, scenarioIds) {
    const [want, id = ""] = fromLink(hash).route.split("/");
    if (want === "play") return { tab: "path", scenario: scenarioIds.includes(id) ? id : null };
    if (want === "fix" || want === "doctor") {
      // An entry renamed since keeps its old #doctor link through `formerly`.
      return { tab: "doctor", fix: id ? doctor.findIndex((d) => want === "fix" ? d.id === id : [d.status, ...(d.formerly || [])].some((s) => slug(s) === id)) : -1 };
    }
    return { tab: TABS.includes(want) ? want : "path" };
  }

  // --- Troubleshoot search ----------------------------------------------------
  //
  // An entry is the answer only when the pasted text carries something only
  // that error prints: one of its `match` phrases (an event reason, the
  // distinctive line, an error code), or, for a few typed words, most of the
  // words of its title. Everything else is at best "related": sharing common
  // words such as error, failed, denied or connection proves nothing.

  // Generated Pod names (web-7d9f8c6b5-x2k7l) differ in every paste.
  const POD_NAME = /\b[a-z0-9][a-z0-9.-]*-[bcdfghjklmnpqrstvwxz2456789]{6,10}-[bcdfghjklmnpqrstvwxz2456789]{5}\b/g;
  // What a log line starts with: klog headers, timestamps, syslog host and
  // process, log levels and logger names. Stripped, repeatedly, from each line.
  const PREFIXES = [
    /^[IWEF]\d{4} \d{2}:\d{2}:\d{2}\.\d+\s+\d+\s+[\w.-]+:\d+\]\s*/,
    /^\[?\d{4}[-/]\d{2}[-/]\d{2}[T ]\d{2}:\d{2}:\d{2}(?:[.,]\d+)?(?:Z|\s?[+-]\d{2}:?\d{2}|\s?UTC)?\]?\s*/,
    /^[A-Z][a-z]{2} [ \d]\d \d{2}:\d{2}:\d{2}\s+(?:[\w.-]+\s+[\w.@/-]+(?:\[\d+\])?:\s*)?/,
    /^\[?(?:info|warn|warning|error|err|debug|critical|fatal|trace|notice|panic)\]?(?=[\s:\]]|$)[:\s]*/i,
    /^[\w.]*__main__[\s:]*/,
    /^\[\d+\]\s*/
  ];
  const NOISE = [
    /\x1b\[[0-9;]*[A-Za-z]/g, // terminal colours
    /\b(?:time|ts|level|caller)=(?:"[^"]*"|\S+)/g, // logfmt fields
    /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, // UIDs
    /\b\d{1,3}(?:\.\d{1,3}){3}(?::\d+)?\b/g, // IP addresses
    /\b(?:sha256:)?[0-9a-f]{12,}\b/gi // digests, container ids
  ];
  // Words that say nothing about which error it is.
  const GENERIC = new Set(("the a an and or of to in on at for from by with as is are was were be been it its this that these those there here has have had do does did not no nor but if then than so such can cannot could would should will may might must also only just very more most some any all each every other another same own out up down over under again once into onto about after before while when where why how what which who your you we our they them their he she his her me my us " +
    "error errors err failed failure fail fails failing denied deny access user users connection connections connect connecting connected refused refuse timeout timed time permission permissions unable invalid unknown found find exist exists missing problem issue info warn warning debug critical fatal trace notice normal panic exception traceback recent call last file line module main code status message reason type name value true false none null nil " +
    "server client request response get post put http https www com org net io localhost host port ms please try again see details help check sure new old still yet now already via per like occurred desc rpc database db production prod operation operations admin root app shows show says got getting keeps " +
    "pod pods container containers node nodes kubectl kubelet namespace default cluster").split(" "));
  // Typed searches: words to skip, and words too vague to pick an entry even
  // when a title uses them.
  const TINY = new Set("the a an of to in is are no not for on at with and or".split(" "));
  const VAGUE = new Set("error errors failed failure fail fails denied access user users connection".split(" "));
  // Everything in a paste that can be compared: lower-case words, once as
  // pasted and once without quoted names ("web-settings"). Match phrases are
  // read as written (prefixes: false), so "Error: configmap" keeps its Error.
  function normalise(text, { prefixes = true } = {}) {
    const lines = String(text).split(/\r?\n/).map((line) => {
      let prev;
      if (prefixes) do { prev = line; for (const re of PREFIXES) line = line.replace(re, ""); } while (line !== prev);
      return line;
    });
    let all = lines.join("\n");
    for (const re of NOISE) all = all.replace(re, " ");
    const unquoted = all.replace(/"[^"\n]{0,200}"/g, " ").replace(/(^|[^\w])'[^'\s]{1,100}'/g, "$1 ");
    const tokens = (t) => t.toLowerCase().replace(POD_NAME, " ").split(/[^a-z0-9]+/).filter(Boolean);
    return { full: tokens(all), bare: tokens(unquoted) };
  }
  const stream = (tokens) => " " + tokens.join(" ") + " ";
  // Distinctive words: no generic words, nothing with a digit (ages, sizes, versions).
  const distinct = (tokens) => [...new Set(tokens.filter((w) => w.length > 1 && !/\d/.test(w) && !GENERIC.has(w)))];

  // A match phrase: "a & b" needs both parts. A leading ! weighs double, !!
  // three times (a phrase that singles out one case of a wider error, such as
  // anti-affinity among FailedScheduling reasons), and ~ half: it means little
  // alone. A leading - rules the entry out: the paste names another cause.
  // A phrase that is only a number, such as 403, matches only when that
  // number is the whole search.
  function compileKeys(d) {
    return (d.match || []).map((raw) => {
      const weight = raw.startsWith("!!") ? 3 : raw.startsWith("!") ? 2 : raw.startsWith("~") ? 0.5 : raw.startsWith("-") ? -3 : 1;
      const parts = raw.replace(/^(!!|!|~|-)/, "").split(" & ").map((p) => normalise(p, { prefixes: false }).full.join(" "));
      return { weight, parts, number: parts.length === 1 && /^\d+$/.test(parts[0]) ? parts[0] : null };
    });
  }
  const cache = new WeakMap();
  function index(doctor) {
    if (cache.has(doctor)) return cache.get(doctor);
    const docs = doctor.map((d) => new Set(distinct(normalise([d.status, d.error, d.meaning, ...d.causes.map((c) => c.why)].join("\n")).bare)));
    const df = new Map();
    for (const doc of docs) for (const w of doc) df.set(w, (df.get(w) || 0) + 1);
    const ix = {
      docs, df,
      titles: doctor.map((d) => distinct(normalise(d.status).bare)),
      titleWords: doctor.map((d) => new Set(normalise(d.status).full)),
      vocab: doctor.map((d) => new Set(normalise([d.status, ...(d.match || []).filter((k) => !k.startsWith("-")).map((k) => k.replace(/^(!!|!|~)/, ""))].join("\n"), { prefixes: false }).full)),
      keys: doctor.map(compileKeys),
      weight: (w) => (df.get(w) ? Math.log((doctor.length + 1) / df.get(w)) : 0)
    };
    cache.set(doctor, ix);
    return ix;
  }

  // { strong, related }: indexes of the entries that are the answer, best
  // first, and, only when there is none, up to three that share rare words.
  function find(query, doctor) {
    const { full, bare } = normalise(query || "");
    const terms = distinct(bare);
    if (!full.length) return { strong: [], related: [] };
    const ix = index(doctor);
    const raw = normalise(query || "", { prefixes: false });
    const pasted = [full, bare, raw.full, raw.bare].map(stream);
    const has = (part) => pasted.some((s) => s.includes(" " + part + " "));
    const scored = doctor.map((d, i) => {
      let key = 0;
      for (const k of ix.keys[i]) {
        if (k.number ? full.length === 1 && full[0] === k.number : k.parts.every(has)) key += k.weight;
      }
      // A few typed words: most of the title's words and few others, where
      // one shared word only counts if few entries use it (hpa, not pods).
      const title = ix.titles[i];
      if (terms.length && terms.length <= 5 && title.length) {
        const shared = title.filter((w) => terms.includes(w));
        const enough = shared.length >= 2 || (shared.length === 1 && (ix.df.get(shared[0]) <= 3 || (title.length === 1 && terms.length === 1)));
        if (enough && shared.length / title.length >= 0.5 && shared.length / terms.length >= 0.5) key += 1;
      }
      // One or two typed words (pvc, refused, x509): each is in the entry's
      // title or match phrases. The words every error uses never count.
      const typed = full.filter((w) => !TINY.has(w) && !VAGUE.has(w));
      if (full.length <= 3 && typed.length && typed.every((w) => ix.vocab[i].has(w) && (!GENERIC.has(w) || ix.titleWords[i].has(w)))) key += 1;
      const words = terms.reduce((sum, w) => sum + (ix.docs[i].has(w) ? ix.weight(w) * (title.includes(w) ? 2 : 1) : 0), 0);
      return { i, key, words };
    });
    const strong = scored.filter((x) => x.key >= 1)
      .sort((a, b) => b.key - a.key || b.words - a.words).slice(0, 5).map((x) => x.i);
    if (strong.length) return { strong, related: [] };
    // Related: shares at least two words that few entries use, so it may be
    // worth a look. One shared word (password, deploy) is chance.
    const rare = terms.filter((w) => ix.df.get(w) <= 4);
    const near = scored.filter((x) => rare.filter((w) => ix.docs[x.i].has(w)).length >= 2).sort((a, b) => b.words - a.words);
    const best = near.length ? near[0].words : 0;
    return { strong: [], related: near.filter((x) => x.words >= best / 2).slice(0, 3).map((x) => x.i) };
  }

  // Indexes of the entries worth showing, best first: the answers, else the related ones.
  function search(query, doctor) {
    const { strong, related } = find(query, doctor);
    return strong.length ? strong : related;
  }

  root.KQRef = { route, fromLink, search, find, slug, normalise };
})(typeof window !== "undefined" ? window : globalThis);
