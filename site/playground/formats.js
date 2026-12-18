// Readers for the files the café is made of, small enough to show where a learner's edit went wrong:
// a YAML subset (Compose, Kubernetes manifests, Helm values and kind configs), a line diff and a digest.
"use strict";

(function (root) {
  class FormatError extends Error {
    constructor(message, line) { super(message); this.line = line; }
  }

  // --- YAML: maps, lists, scalars, flow [..] and {..}, several documents. Enough for Compose and manifests.
  function scalar(text, line, blocks = []) {
    const t = text.trim();
    if (/^\u0000\d+$/.test(t)) return blocks[Number(t.slice(1))];
    if (/^".*"$/.test(t)) { try { return JSON.parse(t); } catch { throw new FormatError("found unknown escape character", line); } }
    if (/^'.*'$/.test(t)) return t.slice(1, -1).replace(/''/g, "'");
    if (/^["']/.test(t)) throw new FormatError("found unexpected end of stream (a quote is not closed)", line);
    if (/^[[{]/.test(t)) {
      try { return JSON.parse(t); } catch { /* unquoted flow items */ }
      const inner = t.slice(1, -1).trim();
      if (!/[\]}]$/.test(t)) throw new FormatError("did not find expected ',' or ']'", line);
      if (t[0] === "{") { if (inner) throw new FormatError("this playground reads only {} as a flow map", line); return {}; }
      return inner ? inner.split(",").map((x) => scalar(x, line)) : [];
    }
    if (t === "true" || t === "false") return t === "true";
    if (t === "null" || t === "~" || t === "") return null;
    if (/^-?\d+(\.\d+)?$/.test(t)) return Number(t);
    return t;
  }

  function parseYaml(text) {
    const docs = [];
    let lines = [];
    const raw = String(text).split("\n");
    const blocks = [];
    const flush = () => { if (lines.length) docs.push(lines); lines = []; };
    for (let k = 0; k < raw.length; k++) {
      const l = raw[k];
      if (/^---\s*$/.test(l)) { flush(); continue; }
      if (/^\s*\t/.test(l)) throw new FormatError("found a tab character that violates indentation", k + 1);
      let s = l.replace(/(^|\s)#.*$/, "").replace(/\s+$/, "");
      if (!s.trim()) continue;
      const ind = s.search(/\S/);
      // A block scalar (| or >): the more-indented lines after it, kept as text.
      const bar = /^(.*?(?:^|:|-))\s*([|>])([-+]?)$/.exec(s);
      if (bar && (bar[1].trim().endsWith(":") || bar[1].trim() === "-")) {
        const body = [];
        while (k + 1 < raw.length && (!raw[k + 1].trim() || raw[k + 1].search(/\S/) > ind)) body.push(raw[++k]);
        while (body.length && !body.at(-1).trim()) body.pop();
        const cut = Math.min(...body.filter((x) => x.trim()).map((x) => x.search(/\S/)));
        const textOf = body.map((x) => x.slice(Number.isFinite(cut) ? cut : 0));
        let value = bar[2] === ">" ? textOf.join(" ") : textOf.join("\n");
        if (bar[3] !== "-") value += "\n";
        blocks.push(value);
        s = `${bar[1]} \u0000${blocks.length - 1}`;
      }
      lines.push({ ind, text: s.trim(), n: k + 1 });
    }
    flush();
    return docs.map((doc) => {
      let i = 0;
      const KEY = /^((?:"[^"]*"|'[^']*'|[^\s"'][^:]*?)):(?:\s+(.*))?$/;
      function block(ind) {
        return doc[i].text === "-" || doc[i].text.startsWith("- ") ? list(ind) : map(ind);
      }
      function value(rest, ind, line) {
        if (rest != null && rest !== "") return scalar(rest, line, blocks);
        if (i < doc.length && doc[i].ind > ind) return block(doc[i].ind);
        if (i < doc.length && doc[i].ind === ind && doc[i].text.startsWith("- ")) return list(ind);
        return null;
      }
      function list(ind) {
        const out = [];
        while (i < doc.length && doc[i].ind === ind && (doc[i].text === "-" || doc[i].text.startsWith("- "))) {
          const { text, n } = doc[i];
          const rest = text.slice(1).trim();
          if (!rest) { i++; out.push(value("", ind, n)); continue; }
          if (KEY.test(rest) && !/^["'[{]/.test(rest)) { doc[i] = { ind: ind + text.indexOf(rest), text: rest, n }; out.push(map(doc[i].ind)); continue; }
          i++;
          out.push(scalar(rest, n, blocks));
        }
        if (i < doc.length && doc[i].ind > ind) throw new FormatError("did not find expected '-' indicator", doc[i].n);
        return out;
      }
      function map(ind) {
        const out = {};
        while (i < doc.length && doc[i].ind === ind) {
          const { text, n } = doc[i];
          if (text.startsWith("- ")) break;
          const m = KEY.exec(text);
          if (!m) throw new FormatError("could not find expected ':'", n);
          const key = m[1].replace(/^["']|["']$/g, "");
          if (key in out) throw new FormatError(`mapping key "${key}" already defined`, n);
          i++;
          out[key] = value(m[2], ind, n);
        }
        if (i < doc.length && doc[i].ind > ind) throw new FormatError("mapping values are not allowed in this context (check the indentation)", doc[i].n);
        return out;
      }
      const v = block(doc[0].ind);
      if (i < doc.length) throw new FormatError("did not find expected key (check the indentation)", doc[i].n);
      return v;
    });
  }

  // --- unified-style diff of two texts, line by line (longest common subsequence).
  function lineDiff(a, b) {
    const x = String(a).split("\n"), y = String(b).split("\n");
    const n = x.length, m = y.length;
    const L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const out = [];
    let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && x[i] === y[j]) { out.push([" ", x[i], i + 1]); i++; j++; }
      else if (i < n && (j === m || L[i + 1][j] >= L[i][j + 1])) out.push(["-", x[i++], i]);
      else out.push(["+", y[j++], i + 1]);
    }
    // Keep three lines of context around each change.
    const keep = out.map((_, k) => out.slice(Math.max(0, k - 3), k + 4).some(([op]) => op !== " "));
    const lines = [];
    out.forEach(([op, text, at], k) => {
      if (!keep[k]) return;
      if (k === 0 || !keep[k - 1]) lines.push(`@@ line ${at} @@`);
      lines.push(op + text);
    });
    return lines;
  }

  // A stable sha256-looking digest for simulated images: not cryptographic, only an identity.
  function digest(text) {
    let h = "";
    for (let seed = 0; h.length < 64; seed++) {
      let x = 0x811c9dc5 ^ Math.imul(seed + 1, 0x9e3779b9);
      for (let k = 0; k < text.length; k++) { x ^= text.charCodeAt(k); x = Math.imul(x, 0x01000193); }
      x = Math.imul(x ^ (x >>> 16), 0x85ebca6b); x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35);
      h += ((x ^ (x >>> 16)) >>> 0).toString(16).padStart(8, "0");
    }
    return "sha256:" + h.slice(0, 64);
  }

  const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(String(s))));

  root.NimbusFormats = { FormatError, parseYaml, lineDiff, digest, b64 };
})(typeof window !== "undefined" ? window : globalThis);
