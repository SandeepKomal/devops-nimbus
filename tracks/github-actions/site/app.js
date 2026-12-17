// DevOps Nimbus GitHub Actions site. No dependencies, no network requests.
"use strict";

(function () {
  const Q = window.TRACK;
  const $ = (sel) => document.querySelector(sel);
  const { spring, resist, coast, drag, still } = window.Fluid;
  const scrollToEl = (el) => el.scrollIntoView({ block: "start", behavior: still() ? "auto" : "smooth" });

  // h("tag.class", {attr: value}, ...children): build DOM without innerHTML.
  function h(spec, attrs, ...kids) {
    const [tag, ...classes] = spec.split(".");
    const el = document.createElement(tag);
    if (classes.length) el.className = classes.join(" ");
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (v === true) el.setAttribute(k, "");
      else if (v !== false && v != null) el.setAttribute(k, v);
    }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
    }
    return el;
  }
  // Text with `code` spans.
  const rich = (text) => String(text).split(/(`[^`]+`)/).map((p) => (p.startsWith("`") && p.length > 1 ? h("code", null, p.slice(1, -1)) : p));

  const PREFIX = "dq-actions:";
  const store = {
    get(key, fallback) { try { return JSON.parse(localStorage.getItem(PREFIX + key)) ?? fallback; } catch { return fallback; } },
    set(key, value) { try { if (value == null) localStorage.removeItem(PREFIX + key); else localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* storage blocked */ } }
  };
  function forgetEverything() {
    if (!confirm("Clear your progress, quiz scores and playground edits from this browser?")) return;
    try { for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k); } catch { /* storage blocked */ }
    location.reload();
  }
  // Copy a deep link to this page, such as #play/cache-key or #fix/cache-miss.
  async function copyLink(hash, button) {
    const url = location.href.split("#")[0] + "#" + hash;
    try { await navigator.clipboard.writeText(url); button.textContent = "Link copied"; } catch { prompt("Copy this link:", url); }
    setTimeout(() => { button.textContent = "Copy link"; }, 1400);
  }
  const practise = (id) => { location.hash = "play/" + id; };

  // The first screen needs only data.js, fixsearch.js, scenario-index.js (a small index of the
  // playground's incidents), fluid.js, this file and engage.js. The rest loads in the
  // background after the first paint, or at once when something needs it.
  const LAZY = { quiz: ["quiz-bank.js"], xray: ["yaml.js", "xray.js"], play: ["yaml.js", "engine.js", "scenarios.js", "playground.js"], arch: ["architecture.js"] };
  const loading = {};
  function loadScript(src) {
    if (!loading[src]) {
      loading[src] = new Promise((resolve, reject) => {
        const el = document.createElement("script");
        el.src = src;
        el.async = false; // run in the order they were added
        el.onload = resolve;
        el.onerror = () => { delete loading[src]; el.remove(); reject(new Error("Could not load " + src)); };
        document.body.append(el);
      });
    }
    return loading[src];
  }
  const load = (srcs) => Promise.all(srcs.map(loadScript));
  // What to draw once a feature's scripts have run (set further down).
  const ready = {};
  const needed = {};
  const need = (what) => (needed[what] = needed[what] || load(LAZY[what]).then(() => { if (ready[what]) ready[what](); }, (e) => { delete needed[what]; throw e; }));
  const warm = () => Promise.all(Object.keys(LAZY).map(need));
  const SCENARIOS = window.TRACK_SCENARIOS || [];
  const scenarioTitles = () => Object.fromEntries(SCENARIOS.map((x) => [x.id, x.title]));
  // Run something in the playground once it has loaded.
  const withPg = (fn) => (window.AQPlayground ? fn(window.AQPlayground) : need("play").then(() => fn(window.AQPlayground)));

  window.AQUI = { h, rich, store, copyLink, practise, need };

  document.querySelectorAll("[data-repo]").forEach((a) => { a.href = Q.repo + a.dataset.repo; });

  // --- tabs and deep links ---------------------------------------------------------
  const tabs = ["path", "quiz", "xray", "doctor", "cheats", "arch"];
  const FIX_TAB = $(".sw.fix").hash.slice(1);
  let current = null;
  function show() {
    const { route, error } = window.AQFix.fromLink(location.hash);
    const [want, sub] = route.split("/");
    const tab = want === "play" ? "path" : want === "fix" ? "doctor" : tabs.includes(want) ? want : "path";
    if (tab !== current) {
      const page = $("#tab-" + tab);
      page.classList.remove("tab-in");
      void page.offsetWidth; // restart the fade
      page.classList.add("tab-in");
    }
    current = tab;
    if (LAZY[tab]) need(tab);
    for (const t of tabs) $("#tab-" + t).hidden = t !== tab;
    const fixTabs = [...document.querySelectorAll(".mode.fix a[data-tab]")].map((a) => a.dataset.tab);
    const mode = fixTabs.includes(tab) ? "fix" : "learn";
    document.documentElement.dataset.mode = mode;
    document.querySelectorAll(".sw").forEach((a) => (a.classList.contains(mode) ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    document.querySelectorAll(".subnav a").forEach((a) => (a.dataset.tab === tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    modeSwitch.follow(mode);
    underline.follow($(".subnav a[aria-current]"));
    if (want === "play" && sub) { if (window.AQPlayground) window.AQPlayground.load(sub); else need("play").then(() => { if (location.hash === "#play/" + sub) window.AQPlayground.load(sub); }); }
    if (want === "fix" && sub) { const i = Q.doctor.findIndex((d) => d.id === sub); if (i >= 0) renderDoctor(i, true); }
    // An error in the link is looked up as if it were pasted, then dropped from the address
    // bar and the history so it is not kept or shared by accident.
    if (tab === FIX_TAB && error !== null) {
      history.replaceState(null, "", "#" + FIX_TAB);
      $("#doctor-q").value = error;
      renderDoctorList();
    }
    return { want, sub };
  }
  window.addEventListener("hashchange", () => {
    const before = current;
    const { want } = show();
    if (current !== before && want !== "play" && want !== "fix") window.scrollTo(0, 0);
  });

  // --- header: translucent bar, the Learn | Fix switch and the tab underline ------------
  const header = $(".top");
  const scrolled = () => header.classList.toggle("scrolled", scrollY > 4);
  addEventListener("scroll", scrolled, { passive: true });
  scrolled();

  // A value on screen that springs to each new target from where it is and at the speed it
  // already has, so a change mid-flight bends the motion instead of restarting it.
  function springy(draw, response = 0.4) {
    const value = { at: 0, speed: 0, to: null };
    let halt = () => {};
    const frame = (at, speed) => { value.at = at; value.speed = speed; draw(); };
    value.go = (to, { velocity = value.speed, damping = 1, rest } = {}) => {
      halt();
      value.to = to;
      halt = spring({ from: value.at, to, velocity, damping, response, frame, rest });
    };
    value.set = (at, speed = 0) => { halt(); frame(at, speed); };
    value.jump = (to) => { value.to = to; value.set(to); };
    return value;
  }

  // Width changes move things; a change of height alone must not.
  function onWidth(el, fn) {
    let width = el.getBoundingClientRect().width;
    new ResizeObserver(([entry]) => {
      if (entry.borderBoxSize[0].inlineSize === width) return;
      width = entry.borderBoxSize[0].inlineSize;
      fn();
    }).observe(el);
  }

  // The switch's chip goes where the route is, follows a drag 1:1 and rubber-bands past both
  // ends. The label it lights lets presses through to it (style.css), so it can be grabbed.
  function segmented() {
    const box = $(".switch");
    const chip = box.querySelector(".sw-chip");
    const links = { learn: box.querySelector(".sw.learn"), fix: box.querySelector(".sw.fix") };
    let span = 0, mode = "learn", lit = null;
    const at = (side) => (side === "fix" ? span : 0);
    const light = (side) => { if (side !== lit) box.dataset.side = lit = side; };
    const x = springy(() => {
      // Speed stretches the chip slightly along its path, so a throw reads as motion.
      const stretch = still() ? 1 : 1 + Math.min(Math.abs(x.speed) / 25000, 0.08);
      chip.style.transform = `translateX(${x.at}px) scaleX(${stretch})`;
      light(x.at > span / 2 ? "fix" : "learn");
    });
    const measure = () => {
      span = links.fix.getBoundingClientRect().left - links.learn.getBoundingClientRect().left;
      x.jump(at(mode));
    };

    let from = 0, moved = false, last = 0;
    drag(chip, "clientX", {
      start: () => { x.set(x.at); from = x.at; moved = false; last = performance.now(); return x.at; },
      move: (want) => {
        if (!moved && Math.abs(want - from) < 10) return x.at; // under 10 px it is still a tap
        moved = true;
        const to = want < 0 ? -resist(-want, span) : want > span ? span + resist(want - span, span) : want;
        const now = performance.now(), dt = (now - last) / 1000;
        last = now;
        x.set(to, dt > 0 ? (x.speed + (to - x.at) / dt) / 2 : x.speed);
        return x.at;
      },
      release: (velocity) => {
        if (!moved) { links[lit].click(); x.go(at(mode)); return; }
        const side = coast(x.at, velocity) > span / 2 ? "fix" : "learn";
        // The tick lands on the frame the chip comes to rest on its side.
        x.go(at(side), { velocity, damping: Math.abs(velocity) > 300 ? 0.8 : 1, rest: () => navigator.vibrate?.(10) });
        if (side !== mode) links[side].click();
      },
    });
    measure();
    onWidth(box, measure);
    return {
      follow(next) {
        const first = x.to === null;
        mode = next;
        if (first) x.jump(at(mode));
        else if (x.to !== at(mode)) x.go(at(mode));
      },
    };
  }

  // One underline under the tab row, with its position and its width on independent springs.
  // It lives inside the row, which scrolls sideways on phones, so it scrolls with the tabs.
  function tabUnderline() {
    const row = $(".subnav");
    const bar = row.querySelector(".tab-ind");
    let active = null;
    const draw = () => { bar.style.transform = `translateX(${left.at}px) scaleX(${width.at})`; };
    const left = springy(draw, 0.35), width = springy(draw, 0.35);
    const place = (animate) => {
      if (!active) return;
      const tab = active.getBoundingClientRect(), pad = parseFloat(getComputedStyle(active).paddingLeft);
      const to = [tab.left - row.getBoundingClientRect().left + row.scrollLeft + pad, tab.width - 2 * pad];
      if (animate) { left.go(to[0]); width.go(to[1]); } else { left.jump(to[0]); width.jump(to[1]); }
    };
    onWidth(row, () => place(false));
    return {
      follow(link) {
        if (link === active) return;
        const animate = left.to !== null;
        active = link;
        place(animate);
        if (link && row.scrollWidth > row.clientWidth) link.scrollIntoView({ block: "nearest", inline: "nearest", behavior: still() ? "auto" : "smooth" });
      },
    };
  }

  const modeSwitch = segmented();
  const underline = tabUnderline();

  // --- hero: the pipeline that runs job by job, with a cache toggle ---------------------
  function signature() {
    const jobs = [["lint", 18], ["test", 64], ["build", 142], ["deploy", 31]];
    const cards = jobs.map(([n]) => h("div.job-card", null, h("b", null, n), h("span.t", null, "queued"), h("div.jbar", null, h("i"))));
    const time = h("b", null, "—");
    const saved = h("span.dim", null, "");
    let cache = false;
    let running = false;
    const toggle = (label, onClick) => {
      const b = h("button.toggle", { type: "button", "aria-pressed": "false" }, label);
      b.addEventListener("click", () => onClick(b));
      return b;
    };
    const wait = (ms) => new Promise((r) => setTimeout(r, still() ? 0 : ms));
    const cacheBtn = toggle("Cache dependencies", (b) => { cache = !cache; b.setAttribute("aria-pressed", String(cache)); });
    const runBtn = toggle("Run workflow", async (b) => {
      if (running) return;
      running = true;
      b.disabled = true;
      cards.forEach((c) => { c.className = "job-card"; c.querySelector("i").style.width = "0"; c.querySelector(".t").textContent = "queued"; });
      let total = 0;
      for (const [i, [, secs]] of jobs.entries()) {
        const s = cache && (i === 1 || i === 2) ? Math.round(secs / 4) : secs;
        const c = cards[i];
        c.className = "job-card run";
        c.querySelector(".t").textContent = cache && (i === 1 || i === 2) ? "running · cache hit" : "running";
        const bar = c.querySelector("i");
        bar.style.transition = still() ? "none" : `width ${s * 8}ms linear`;
        bar.style.width = "100%";
        await wait(s * 8);
        c.className = "job-card done";
        c.querySelector(".t").textContent = `${s}s`;
        total += s;
      }
      time.textContent = `${Math.floor(total / 60)}m ${total % 60}s`;
      saved.textContent = cache ? "  with the npm cache restored" : "  every dependency downloaded";
      b.disabled = false;
      running = false;
    });
    const stage = $("#stage");
    stage.append(h("div.stage-bar", null, h("div", null, h("strong", null, "ci.yml on push"), h("div", null, "Workflow runs, job by job.")), h("div.stage-controls", null, cacheBtn, runBtn)),
      h("div.pipe", { role: "list", "aria-label": "Jobs" }, cards.map((c) => (c.setAttribute("role", "listitem"), c))),
      h("div.meter", null, h("span.dim", null, "Total"), h("span", null, time, saved)));
  }

  function heroStats() {
    const quiz = window.TRACK_QUIZ_COUNT;
    const n = SCENARIOS.length;
    $("#stats").replaceChildren(...[[n, "incidents to fix in the playground"], [Q.levels.length, "levels, basics to production"], [Q.doctor.length, "error messages explained"], [quiz, "quiz questions with reasons"]]
      .map(([v, l]) => h("div", null, h("b", null, String(v)), h("span", null, l))));
    $("#pg-count").textContent = `${n} real incidents, from a missing runs-on to OIDC trust policies. No install, no account.`;
  }

  // --- path ---------------------------------------------------------------------------
  function renderPath() {
    const done = new Set(store.get("done", []));
    const scores = store.get("quiz", {});
    const box = $("#levels");
    box.replaceChildren();
    let stage = "", list;
    for (const lv of Q.levels) {
      if (lv.stage !== stage) {
        stage = lv.stage;
        list = h("ol.levels");
        box.append(h("h3.stage-title", { id: "stage-" + stage.toLowerCase() }, stage), list);
      }
      const isDone = done.has(lv.id);
      const scn = SCENARIOS.filter((s) => s.level === lv.id);
      list.append(h("li.level" + (isDone ? ".done" : ""), { id: "lv-" + lv.id },
        h("input", { type: "checkbox", checked: isDone, "aria-label": `Mark level ${lv.id} complete`, onchange: (e) => {
          if (e.target.checked) done.add(lv.id); else done.delete(lv.id);
          store.set("done", [...done]);
          if (e.target.checked) window.DQEngage.active();
          renderPath();
        } }),
        h("span.num", null, lv.id),
        h("details.what", null,
          h("summary", null, h("strong", null, lv.title), h("span.topic", null, lv.topic)),
          h("div.level-body", null,
            h("h4", null, "What you learn"), h("ul", null, lv.learn.map((t) => h("li", null, ...rich(t)))),
            h("h4", null, "Lab, in your fork"), window.DQEngage.order(lv, h("ol", null, lv.lab.map((t) => h("li", null, ...rich(t))))),
            h("p.note", null, "Files: ", ...lv.files.flatMap((f, i) => [i ? ", " : "", h("a", { href: `${Q.repo.replace("/tree/", "/blob/")}/${f}` }, f)])),
            scn.length ? h("div.doctor-practise", null, h("span.muted.small", null, "Practise:"), scn.map((s) => h("a.chip", { href: "#play/" + s.id }, s.title))) : null)),
        h("span.actions", null, h("a.small", { href: "#quiz", onclick: () => { $("#quiz-level").value = lv.id; renderQuiz(); } }, lv.id in scores ? `Quiz ${scores[lv.id]}%` : "Quiz"))));
    }
    const n = done.size;
    $("#bar-fill").style.width = (n / Q.levels.length * 100) + "%";
    $("#bar").setAttribute("aria-valuenow", String(n));
    $("#bar-text").textContent = `${n} of ${Q.levels.length} levels complete`;
  }

  // --- quiz ---------------------------------------------------------------------------
  const EXAM_SIZE = 20;
  const questionsFor = (id) => ((window.TRACK_QUIZ_BANK || {})[id] || []).map((x) => ({ ...x, level: id }));
  function shuffle(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  function renderQuiz() {
    if (!window.TRACK_QUIZ_BANK) { need("quiz").then(renderQuiz); return; }
    const mode = $("#quiz-level").value;
    const exam = mode === "exam";
    const items = exam ? shuffle(Q.levels.flatMap((l) => questionsFor(l.id))).slice(0, EXAM_SIZE) : questionsFor(mode);
    const out = $("#quiz-list");
    out.replaceChildren();
    let answered = 0, correct = 0;
    const score = h("div.score", { "aria-live": "polite" });
    const fill = h("span.fill");
    const update = () => {
      score.replaceChildren(h("span", null, h("strong", null, String(correct)), ` correct of ${answered} answered · ${items.length} questions`),
        h("span.meter", { role: "progressbar", "aria-label": "Answered", "aria-valuemin": "0", "aria-valuemax": String(items.length), "aria-valuenow": String(answered) }, fill));
      fill.style.width = (answered / items.length * 100) + "%";
      if (answered === items.length) {
        const pct = Math.round(correct / items.length * 100);
        if (!exam) { const all = store.get("quiz", {}); all[mode] = Math.max(all[mode] || 0, pct); store.set("quiz", all); window.DQEngage.active(); renderPath(); }
        score.append(h("p.result", null, h("strong", null, `${pct}%. `), pct === 100 ? "Perfect score." : pct >= 75 ? "Strong. Review the explanations you missed." : "Read the explanations, practise the level, and try again.",
          " ", h("button.linkish", { type: "button", onclick: renderQuiz }, exam ? "New exam" : "Try again")));
      }
    };
    items.forEach((item, qi) => {
      const fb = h("p.feedback", { "aria-live": "polite" });
      const opts = h("div.options", { role: "group", "aria-label": `Question ${qi + 1}` });
      shuffle(item.options.map((text, index) => ({ text, index }))).forEach((opt) => opts.append(h("button.opt", {
        type: "button", "data-right": opt.index === item.answer ? "1" : null,
        onclick: (e) => {
          const right = opt.index === item.answer;
          opts.querySelectorAll("button").forEach((b) => { b.disabled = true; if (b.dataset.right) b.classList.add("right"); });
          if (!right) e.currentTarget.classList.add("wrong");
          fb.replaceChildren(h("strong", null, right ? "Correct. " : "Not quite. "), ...rich(item.why));
          fb.className = "feedback " + (right ? "ok" : "bad");
          answered++;
          if (right) correct++;
          update();
        }
      }, ...rich(opt.text))));
      const from = exam ? Q.levels.find((l) => l.id === item.level) : null;
      out.append(h("div.card.question", null, from ? h("p.tag", null, `Level ${from.id} · ${from.topic}`) : null, h("h3", null, `${qi + 1}. `, ...rich(item.q)), opts, fb));
    });
    out.prepend(score);
    update();
  }

  // --- Workflow X-ray -------------------------------------------------------------------
  const narrow = () => matchMedia("(max-width: 860px)").matches;
  function placeNote(li) {
    const note = $("#xray-note");
    if (li && narrow()) {
      let slot = $("#xray-lines .note-slot");
      if (!slot) slot = h("li.note-slot");
      li.after(slot);
      slot.append(note);
    } else if (note.parentElement !== $("#xray-view")) {
      $("#xray-view").append(note);
      const slot = $("#xray-lines .note-slot");
      if (slot) slot.remove();
    }
  }
  function renderLines(rows) {
    const lines = $("#xray-lines");
    placeNote(null);
    lines.replaceChildren();
    rows.forEach(({ line, note, level, warns }, i) => {
      if (!note) { lines.append(h("li", null, h("span.line.blank", null, line || " "))); return; }
      const flag = warns.length ? ".warn" : level === "unknown" ? ".unknown" : "";
      lines.append(h("li", null, h("button.line" + flag, {
        type: "button",
        onclick: (e) => {
          lines.querySelectorAll(".line").forEach((b) => b.classList.remove("on"));
          e.currentTarget.classList.add("on");
          placeNote(e.currentTarget.parentElement);
          $("#xray-note").replaceChildren(h("pre", null, h("code", null, line.trim())), h("p", null, ...rich(note)),
            ...warns.map((w) => h("p.xray-warn", null, ...rich(w))), h("p.muted", null, `Line ${i + 1} of ${rows.length}`));
        }
      }, line)));
    });
    $("#xray-note").replaceChildren(h("p.muted", null, "Select any line to see what it does."));
  }
  function showXray(res) {
    $("#xray-edit").hidden = true;
    $("#xray-result").hidden = false;
    $("#xray-view").hidden = false;
    renderLines(res.lines);
    const warned = res.lines.filter((r) => r.warns.length).length;
    const unknown = res.lines.filter((r) => r.level === "unknown").length;
    $("#xray-summary").textContent = [`${res.lines.filter((r) => r.note).length} lines explained`, warned ? `${warned} worth a second look` : null, unknown ? `${unknown} not in the dictionary` : null].filter(Boolean).join(" · ");
    $("#xray-review").replaceChildren(...(res.review.length ? [h("details.xray-missing", { open: true }, h("summary", null, `${res.review.length} missing setting${res.review.length === 1 ? "" : "s"} worth a look`),
      h("ul.xray-review", null, res.review.map((n) => h("li", null, ...rich(n)))))] : []));
    const first = $("#xray-lines .line.warn") || $("#xray-lines button.line");
    if (first && !narrow()) first.click();
  }
  function explainText(text) {
    const err = $("#xray-error");
    if (!text.trim()) { err.textContent = "Paste a workflow first, or choose Load an example."; err.hidden = false; return; }
    if (!window.AQXray) { need("xray").then(() => explainText(text)); return; }
    const res = window.AQXray.explain(text);
    if (res.error) { err.textContent = res.error; err.hidden = false; return; }
    err.hidden = true;
    showXray(res);
  }
  function editXray() {
    $("#xray-edit").hidden = false;
    $("#xray-result").hidden = true;
    $("#xray-view").hidden = true;
    selectXrayTab(-1);
  }
  function selectXrayTab(i) {
    document.querySelectorAll("#xray-pick button").forEach((b) => b.setAttribute("aria-selected", String(Number(b.dataset.index) === i)));
  }

  // --- Troubleshoot: search over symptoms and pasted error text ------------------------
  function buildDoctorList() {
    const index = new Map(Q.doctor.map((d, i) => [d.id, i]));
    $("#doctor-list").replaceChildren(...Q.doctorGroups.map(([name, ids]) => h("div.doctor-group", null,
      h("div.doctor-group-name", null, name, h("span.doctor-group-count", null, String(ids.length))),
      h("div.doctor-group-items", null, ids.map((id) => h("button.chip", { type: "button", "data-index": index.get(id), "data-id": id, "aria-pressed": "false", onclick: () => { location.hash = "fix/" + id; } }, Q.doctor[index.get(id)].title))))));
  }
  // fixsearch.js decides: an answer only on a strong match (a key line or error code),
  // a few typed words browse the list, and anything else says plainly there is no answer.
  function renderDoctorList() {
    const q = $("#doctor-q").value;
    const r = window.AQFix.search(Q.doctor, q);
    const keep = new Set(r.kind === "answer" ? r.strong : r.browse);
    let shown = 0;
    for (const group of document.querySelectorAll(".doctor-group")) {
      let n = 0;
      for (const b of group.querySelectorAll("button")) {
        b.hidden = r.kind !== "empty" && !keep.has(b.dataset.id);
        if (!b.hidden) n++;
      }
      group.hidden = !n;
      group.querySelector(".doctor-group-count").textContent = String(n);
      shown += n;
    }
    $("#doctor-list").hidden = !shown;
    if (r.kind === "answer") { renderDoctor(Q.doctor.findIndex((d) => d.id === r.top), true); return; }
    document.querySelectorAll("#doctor-list button").forEach((b) => b.setAttribute("aria-pressed", "false"));
    if (r.kind !== "none") { $("#doctor-out").replaceChildren(); return; }
    const byId = Object.fromEntries(Q.doctor.map((d) => [d.id, d]));
    $("#doctor-out").replaceChildren(h("article.card.no-answer", { "aria-live": "polite" },
      h("h3", null, "No exact answer for this error yet"),
      h("p", null, "Search again with the key line of the error, the one that says what failed, without names, paths or ids."),
      r.related.length ? h("div.doctor-practise", null, h("span.muted.small", null, "Related, may not apply:"),
        r.related.map((id) => h("a.chip", { href: "#fix/" + id }, byId[id].title))) : null));
  }
  // A search box drops the line breaks of a pasted log; keep them as spaces so words stay apart.
  function pasteAsOneLine(e) {
    const text = e.clipboardData && e.clipboardData.getData("text");
    if (!text || !/[\r\n]/.test(text)) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setRangeText(text.replace(/\s*[\r\n]+\s*/g, " ").trim(), el.selectionStart, el.selectionEnd, "end");
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
  function renderDoctor(index, quiet) {
    const d = Q.doctor[index];
    document.querySelectorAll("#doctor-list button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.index) === index)));
    const titles = scenarioTitles();
    const lv = Q.levels.find((l) => l.id === d.level);
    $("#doctor-out").replaceChildren(h("article.card.answer", { id: "fix-" + d.id },
      h("div.answer-head", null, h("h3", null, d.title), h("button.chip", { type: "button", onclick: (e) => copyLink("fix/" + d.id, e.currentTarget) }, "Copy link")),
      h("h4", null, "Error"), h("pre.err", null, h("code", null, d.error)),
      h("h4", null, "What it means"), h("p", null, ...rich(d.meaning)),
      h("h4", null, d.causes.length > 1 ? "Causes, most likely first" : "Cause"),
      h("ol.causes", null, d.causes.map((c) => h("li.cause", null,
        h("p.cause-why", null, ...rich(c.why)),
        h("p.cause-label", null, "Check"), h("pre", null, h("code", null, c.check.join("\n"))),
        h("p.cause-label", null, "Fix"), h("p", null, ...rich(c.fix))))),
      h("h4", null, "Prevent"), h("p", null, ...rich(d.prevent)),
      // Fixing is the way in; the point is to learn it, so every answer ends in practice.
      h("div.learn-it", null,
        h("h4", null, "Now learn it"),
        h("p", null, "Break this yourself in a safe playground and fix it. Doing it once is what makes you recognise it next time."),
        d.scenarios.length ? h("div.doctor-practise", null, h("span.muted.small", null, "Practise:"), d.scenarios.filter((id) => titles[id]).map((id) => h("a.chip", { href: "#play/" + id }, titles[id]))) : null,
        lv ? h("p.note", null, "Then the level that teaches it: ", h("a", { href: "#path", onclick: (e) => { e.preventDefault(); go("path", () => scrollToEl($("#levels"))); } }, `Level ${lv.id} · ${lv.title}`)) : null)));
    if (!quiet || location.hash.startsWith("#fix/")) setTimeout(() => scrollToEl($("#doctor-out")), 0);
  }

  // --- cheat sheet ---------------------------------------------------------------------
  function copyButton(text) {
    return h("button.copy", { type: "button", "aria-label": "Copy", onclick: async (e) => {
      const b = e.currentTarget;
      try { await navigator.clipboard.writeText(text); b.textContent = "Copied"; } catch { b.textContent = "Select it"; }
      setTimeout(() => { b.textContent = "Copy"; }, 1200);
    } }, "Copy");
  }
  function renderCheats() {
    const q = $("#cheat-q").value.trim().toLowerCase();
    const groups = new Map();
    for (const [cmd, what, group, where] of Q.cheats) {
      if (q && !(cmd + " " + what + " " + group).toLowerCase().includes(q)) continue;
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push([cmd, what, where]);
    }
    const out = $("#cheat-out");
    out.replaceChildren();
    if (!groups.size) { out.append(h("p.muted", null, "No match. Try cache, secret, matrix or concurrency.")); return; }
    const titles = scenarioTitles();
    for (const [group, rows] of groups) {
      out.append(h("h3.group", null, group), h("ul.cheats", null, rows.map(([cmd, what, where]) => h("li", null,
        h("div", null, cmd.includes("\n") ? h("pre.snippet", null, h("code", null, cmd)) : h("code", null, cmd), h("span.muted", null, what)),
        h("div.cheat-actions", null,
          where ? h("button.copy", { type: "button", title: `Try it in the playground scenario "${titles[where] || where}"`, onclick: () => { location.hash = "path"; withPg((p) => p.prefill(cmd, where)); } }, "Try")
            : h("a.copy.lab", { href: Q.repo + "#quick-start", title: "Needs a real repository: try it in your fork" }, "Lab"),
          copyButton(cmd))))));
    }
  }

  // --- page guides ----------------------------------------------------------------------
  function renderGuides() {
    const state = store.get("guides", {});
    document.querySelectorAll(".guide-slot").forEach((slot) => {
      const key = slot.dataset.guide, g = Q.guides[key];
      if (!g) return;
      const box = h("details.guide", { open: state[key] ?? false },
        h("summary", null, "How to use this"),
        h("div.guide-body", null, h("p", null, ...rich(g.what)),
          h("div.guide-cols", null,
            h("div", null, h("h3", null, "How to use it"), h("ol", null, g.steps.map((t) => h("li", null, ...rich(t))))),
            h("div", null, h("h3", null, "What it is for"), h("ul", null, g.uses.map((t) => h("li", null, ...rich(t)))),
              h("h3", null, "Tips"), h("ul", null, g.tips.map((t) => h("li", null, ...rich(t))))))));
      let open = box.open;
      box.addEventListener("toggle", () => { if (box.open === open) return; open = box.open; store.set("guides", { ...store.get("guides", {}), [key]: open }); });
      slot.replaceChildren(box);
    });
  }

  // --- command palette (Ctrl+K, Cmd+K or /) ----------------------------------------------
  const palette = $("#palette"), pInput = $("#palette-input"), pList = $("#palette-list");
  let pItems = [], pActive = 0;
  const go = (hash, then) => { location.hash = hash; show(); if (then) setTimeout(then, 0); };
  function actions() {
    return [
      { label: "Playground", kind: "Section", run: () => go("path", () => scrollToEl($("#playground"))) },
      { label: "Your path", kind: "Section", run: () => go("path", () => scrollToEl($("#path-title"))) },
      { label: "Exam: random questions from every level", kind: "Quiz", run: () => go("quiz", () => { $("#quiz-level").value = "exam"; renderQuiz(); }) },
      { label: "Workflow X-ray", kind: "Section", run: () => go("xray") },
      { label: "Fix: troubleshoot an error", kind: "Section", run: () => go("doctor", () => $("#doctor-q").focus()) },
      { label: "Cheat sheet", kind: "Section", run: () => go("cheats", () => $("#cheat-q").focus()) },
      { label: "How a run works", kind: "Section", run: () => go("arch") },
      ...Q.levels.map((lv) => ({ label: `Quiz: ${lv.id} · ${lv.topic}`, kind: "Quiz", run: () => go("quiz", () => { $("#quiz-level").value = lv.id; renderQuiz(); }) })),
      ...Q.doctor.map((d) => ({ label: `Troubleshoot: ${d.title}`, hint: d.error, kind: "Reference", run: () => go("fix/" + d.id) })),
      ...SCENARIOS.map((s) => ({ label: `Playground: ${s.title}`, hint: s.group, kind: "Practice", run: () => go("play/" + s.id) }))
    ];
  }
  function renderPalette() {
    const w = pInput.value.toLowerCase().split(/\s+/).filter(Boolean);
    pItems = actions().filter((a) => w.every((x) => `${a.label} ${a.hint || ""} ${a.kind}`.toLowerCase().includes(x))).slice(0, 8);
    pActive = Math.min(pActive, Math.max(0, pItems.length - 1));
    pList.replaceChildren(...pItems.map((a, i) => h("li", { role: "option", id: "pal-" + i, "aria-selected": String(i === pActive), onclick: () => choose(i) },
      h("span.pal-label", null, a.label), h("span.pal-kind", null, a.kind))));
    if (!pItems.length) pList.append(h("li.pal-empty", null, "Nothing matches. Try cache, OIDC or matrix."));
    pInput.setAttribute("aria-activedescendant", pItems.length ? "pal-" + pActive : "");
  }
  // The palette grows out of the search button and shrinks back into it. One spring, in
  // percent because springs settle to within half a unit, drives --p from 0 to 1; the CSS
  // turns it into scale, opacity, blur and the dimmed page.
  const paletteButton = $("#palette-open");
  const reveal = springy(() => palette.style.setProperty("--p", (reveal.at / 100).toFixed(3)), 0.3);
  // On phones it is a bottom sheet instead: it rises from the bottom edge and leaves the same
  // way, follows a drag down from its grip and resists being pulled up past open. --y moves it
  // and --p, here how far it is open, dims the page.
  const phone = matchMedia("(max-width: 720px)");
  const sheet = () => palette.classList.contains("sheet");
  const offscreen = () => palette.offsetHeight + 24;
  const lift = springy(() => {
    palette.style.setProperty("--y", `${lift.at}px`);
    palette.style.setProperty("--p", Math.min(1, Math.max(0, 1 - lift.at / offscreen())).toFixed(3));
  }, 0.35);
  function openPalette() {
    if (!palette.open) {
      warm();
      pInput.value = "";
      pActive = 0;
      renderPalette();
      palette.classList.toggle("sheet", phone.matches);
      reveal.jump(0);
      palette.showModal();
      pInput.focus();
      if (sheet()) lift.jump(offscreen());
      else {
        // From the button when it is on screen; opened by keyboard without it, from the top centre.
        const from = paletteButton.getBoundingClientRect();
        const shown = from.width > 0 && from.bottom > 0;
        palette.style.setProperty("--ox", `${shown ? from.left + from.width / 2 - palette.offsetLeft : palette.offsetWidth / 2}px`);
        palette.style.setProperty("--oy", `${shown ? from.top + from.height / 2 - palette.offsetTop : 0}px`);
      }
    }
    if (sheet()) lift.go(0); else reveal.go(100);
  }
  const closePalette = (velocity) => {
    if (sheet()) lift.go(offscreen(), { velocity, rest: () => palette.close() });
    else reveal.go(0, { rest: () => palette.close() });
  };
  drag(palette.querySelector(".palette-grip"), "clientY", {
    start: () => { lift.set(lift.at); return lift.at; },
    move: (want) => { lift.set(want < 0 ? -resist(-want, palette.offsetHeight) : want); return lift.at; },
    release: (velocity) => {
      if (coast(lift.at, velocity) > palette.offsetHeight / 2) closePalette(velocity);
      else lift.go(0, { velocity, damping: Math.abs(velocity) > 300 ? 0.8 : 1 });
    },
  });
  function choose(i) { const a = pItems[i]; if (!a) return; palette.close(); a.run(); }
  pInput.addEventListener("input", () => { pActive = 0; renderPalette(); });
  pInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = pItems.length;
      if (n) pActive = (pActive + (e.key === "ArrowDown" ? 1 : n - 1)) % n;
      renderPalette();
    } else if (e.key === "Enter") { e.preventDefault(); choose(pActive); }
  });
  // Only a click outside the panel closes it: a press that starts in the input and ends
  // elsewhere in the panel also reaches the dialog itself.
  palette.addEventListener("click", (e) => {
    const r = palette.getBoundingClientRect();
    if (e.target === palette && (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right)) closePalette();
  });
  palette.addEventListener("cancel", (e) => { e.preventDefault(); closePalette(); });
  palette.addEventListener("close", () => { lift.jump(0); reveal.jump(0); });
  $("#palette-open").addEventListener("click", openPalette);
  if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) $("#palette-key").textContent = "⌘K";
  document.addEventListener("keydown", (e) => {
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);
    if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey)) { e.preventDefault(); openPalette(); }
    else if (e.key === "/" && !typing) { e.preventDefault(); openPalette(); }
  });

  // --- playground split ------------------------------------------------------------------
  // On desktop the editor and the run share a row. The divider between them follows a drag 1:1,
  // resists past the limits, settles on a snap width when thrown at one, and otherwise stays
  // exactly where it is let go. The editor's share is remembered.
  function splitter() {
    const body = $(".pg-body");
    const bar = $(".pg-split");
    // Shares are percent of the row. The editor keeps 420px; the run keeps 240px beside the 16px divider.
    const DEFAULT = 72, SNAPS = [72, 82, 58], MIN = 420, PANEL = 240 + 16;
    let width = 0, share = Number(store.get("split", DEFAULT)) || DEFAULT;
    const max = () => width - PANEL;
    const clamp = (px) => Math.min(Math.max(px, MIN), max());
    const pct = (px) => (px / width) * 100;
    const x = springy(() => {
      body.style.setProperty("--term", pct(x.at).toFixed(3) + "%");
      bar.setAttribute("aria-valuenow", String(Math.round(pct(x.at))));
    });
    const keep = () => { share = pct(x.at); store.set("split", Math.round(share * 10) / 10); };
    const go = (px, velocity = 0, damping = 1) => x.go(px, { velocity, damping, rest: keep });
    const measure = () => {
      width = body.getBoundingClientRect().width;
      if (!width) return; // the playground's tab is hidden
      bar.setAttribute("aria-valuemin", String(Math.round(pct(MIN))));
      bar.setAttribute("aria-valuemax", String(Math.round(pct(max()))));
      x.jump(clamp((share / 100) * width));
    };
    drag(bar, "clientX", {
      start: () => { x.set(x.at); return x.at; },
      move: (want) => {
        x.set(want < MIN ? MIN - resist(MIN - want, width) : want > max() ? max() + resist(want - max(), width) : want);
        return x.at;
      },
      release: (velocity) => {
        const aim = clamp(coast(x.at, velocity));
        const snap = SNAPS.map((s) => clamp((s / 100) * width)).reduce((a, b) => (Math.abs(b - aim) < Math.abs(a - aim) ? b : a));
        const flick = Math.abs(velocity) > 300;
        if (flick || Math.abs(snap - aim) < 24) go(snap, velocity, flick ? 0.8 : 1);
        else if (x.at !== clamp(x.at)) go(clamp(x.at), velocity);
        else keep();
      },
    });
    bar.addEventListener("dblclick", () => go(clamp((DEFAULT / 100) * width)));
    bar.addEventListener("keydown", (e) => {
      const step = (e.shiftKey ? 0.1 : 0.02) * width;
      const to = { ArrowLeft: x.at - step, ArrowRight: x.at + step, Home: MIN, End: max(), Enter: (DEFAULT / 100) * width }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      go(clamp(to));
    });
    measure();
    onWidth(body, measure);
  }

  // --- init -------------------------------------------------------------------------------
  $("#quiz-level").append(h("option", { value: "exam" }, `Exam: ${EXAM_SIZE} random questions from every level`));
  const quizLabel = (lv) => `${lv.id} · ${lv.topic} (${questionsFor(lv.id).length} questions)`;
  for (const lv of Q.levels) $("#quiz-level").append(h("option", { value: lv.id }, quizLabel(lv)));
  // The counts and questions arrive with the question bank.
  ready.quiz = () => { for (const lv of Q.levels) $(`#quiz-level option[value="${lv.id}"]`).textContent = quizLabel(lv); renderQuiz(); };
  $("#quiz-level").value = "01";
  $("#quiz-level").addEventListener("change", renderQuiz);
  $("#quiz-again").addEventListener("click", renderQuiz);
  $("#xray-pick").append(h("button", { type: "button", role: "tab", "data-index": "-1", "aria-selected": "true", onclick: editXray }, "Paste your workflow"),
    ...Q.xrayFiles.map((f, i) => h("button", { type: "button", role: "tab", "data-index": String(i), "aria-selected": "false",
      onclick: function pick() { selectXrayTab(i); if (!window.AQXray) { need("xray").then(pick); return; } showXray(window.AQXray.explain(f.text)); $("#xray-summary").prepend(f.path + " · "); } }, f.path.split("/").pop())));
  $("#xray-go").addEventListener("click", () => explainText($("#xray-input").value));
  $("#xray-input").addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) explainText($("#xray-input").value); });
  $("#xray-example").addEventListener("click", () => { $("#xray-input").value = Q.xrayExample; explainText(Q.xrayExample); });
  $("#xray-clear").addEventListener("click", () => { $("#xray-input").value = ""; $("#xray-error").hidden = true; $("#xray-input").focus(); });
  $("#xray-edit-btn").addEventListener("click", () => { editXray(); $("#xray-input").focus(); });
  buildDoctorList();
  $("#doctor-q").addEventListener("input", renderDoctorList);
  $("#doctor-q").addEventListener("paste", pasteAsOneLine);
  $("#door-q").addEventListener("paste", pasteAsOneLine);
  // The home page's "Something broken?" box hands the pasted error to Troubleshoot.
  const doorGo = () => { $("#doctor-q").value = $("#door-q").value; go("doctor", () => { renderDoctorList(); $("#doctor-q").focus(); }); };
  $("#door-go").addEventListener("click", doorGo);
  $("#door-q").addEventListener("keydown", (e) => { if (e.key === "Enter") doorGo(); });
  $("#cheat-q").addEventListener("input", renderCheats);
  $("#forget").addEventListener("click", forgetEverything);
  renderGuides();
  renderCheats();
  splitter();
  // The first screen in one pass, once engage.js has run too, then the heavy
  // features in the background.
  window.addEventListener("DOMContentLoaded", () => {
    signature();
    heroStats();
    renderPath();
    window.DQEngage.render();
    show();
    (window.requestIdleCallback || ((fn) => setTimeout(fn, 200)))(() => warm());
  });
})();
