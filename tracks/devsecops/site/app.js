// DevOps Nimbus DevSecOps site. No dependencies, no network requests.
"use strict";

(function () {
  const Q = window.TRACK;
  const $ = (sel) => document.querySelector(sel);
  const { spring, resist, coast, drag, still } = window.Fluid;
  const scrollToEl = (el) => el && el.scrollIntoView({ block: "start", behavior: still() ? "auto" : "smooth" });
  // The first screen needs only data.js, scenario-index.js (a small index of the
  // playground's incidents), this file and engage.js. The rest loads in the
  // background after the first paint, or at once when something needs it.
  const LAZY = { quiz: ["quiz-bank.js"], xray: ["rules.js", "xray-explain.js"], play: ["rules.js", "repo.js", "sim.js", "shell.js", "scenarios.js", "playground.js"], arch: ["architecture.js"] };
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
  // Run something in the playground once it has loaded.
  const withPg = (fn) => (window.DSPlayground ? fn(window.DSPlayground) : need("play").then(() => fn(window.DSPlayground)));

  const SCENARIOS = window.TRACK_SCENARIOS;
  const titleOf = Object.fromEntries(SCENARIOS.map((s) => [s.id, s.title]));

  // h("tag.class", {attr: value}, ...children): DOM built from text nodes only.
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
  const rich = (text) => String(text).split(/(`[^`]+`)/).map((p) => (p.startsWith("`") ? h("code", null, p.slice(1, -1)) : p));

  const PREFIX = "dq-devsecops:";
  const store = {
    get(key, fallback) { try { return JSON.parse(localStorage.getItem(PREFIX + key)) ?? fallback; } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* storage blocked */ } }
  };
  function forgetEverything() {
    if (!confirm("Clear your progress, quiz scores and solved scenarios from this browser?")) return;
    try { for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k); } catch { /* storage blocked */ }
    location.reload();
  }
  async function copyText(text, button, label) {
    try { await navigator.clipboard.writeText(text); button.textContent = "Copied"; } catch { button.textContent = "Select it"; }
    setTimeout(() => { button.textContent = label; }, 1400);
  }
  const linkTo = (hash) => location.href.split("#")[0] + "#" + hash;

  // --- routing ----------------------------------------------------------------
  // #path #quiz #xray #doctor #cheats #arch, plus #play/<scenario> and #fix/<problem>.
  const TABS = ["path", "quiz", "xray", "doctor", "cheats", "arch"];
  const FIX_TAB = $(".sw.fix").hash.slice(1);
  let current = null;
  function route() {
    const link = window.DSFixMatch.fromLink(location.hash);
    const [want, sub] = link.route.split("/");
    const tab = want === "play" ? "path" : want === "fix" ? "doctor" : TABS.includes(want) ? want : "path";
    if (tab !== current) {
      const page = $("#tab-" + tab);
      page.classList.remove("tab-in");
      void page.offsetWidth;
      page.classList.add("tab-in");
    }
    current = tab;
    if (LAZY[tab]) need(tab);
    for (const t of TABS) $("#tab-" + t).hidden = t !== tab;
    const fixTabs = [...document.querySelectorAll(".mode.fix a[data-tab]")].map((a) => a.dataset.tab);
    const mode = fixTabs.includes(tab) ? "fix" : "learn";
    document.documentElement.dataset.mode = mode;
    document.querySelectorAll(".sw").forEach((a) => (a.classList.contains(mode) ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    document.querySelectorAll(".subnav a").forEach((a) => (a.dataset.tab === tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    modeSwitch.follow(mode);
    underline.follow($(".subnav a[aria-current]"));
    if (want === "play" && sub) { if (window.DSPlayground) window.DSPlayground.load(sub, true); else need("play").then(() => { if (location.hash === "#play/" + sub) window.DSPlayground.load(sub, true); }); }
    else if (want === "fix" && sub) { const i = Q.doctor.findIndex((d) => d.id === sub); if (i >= 0) renderDoctor(i, true); }
    else if (want && !TABS.includes(want) && want !== "play" && want !== "fix") scrollToEl(document.getElementById(want));
    // An error in the link is looked up as if it were pasted, then dropped from the address
    // bar and the history so it is not kept or shared by accident.
    if (tab === FIX_TAB && link.error !== null) {
      history.replaceState(null, "", "#" + FIX_TAB);
      $("#doctor-q").value = link.error;
      filterDoctor();
    }
  }
  // A new tab starts at the top, unless the caller scrolls somewhere itself.
  let keepScroll = false;
  window.addEventListener("hashchange", () => {
    const before = current;
    route();
    if (current !== before && !keepScroll && !/^#(play|fix)\//.test(location.hash)) window.scrollTo(0, 0);
    keepScroll = false;
  });
  const go = (hash, keep) => { keepScroll = !!keep; if (location.hash === "#" + hash) { route(); keepScroll = false; } else location.hash = hash; };

  // --- header: translucent bar, the Learn | Fix switch and the tab underline ---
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
    value.go = (to, { velocity = value.speed, damping = 1, rest, response: time = response } = {}) => {
      halt();
      value.to = to;
      halt = spring({ from: value.at, to, velocity, damping, response: time, frame, rest });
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

  // --- playground split: the divider between the terminal and the side panel ---
  // On wide screens the divider follows a drag 1:1, resists past the limits, settles on a snap
  // width when thrown at one, and otherwise stays exactly where it is let go. The terminal's
  // share of the row is remembered with the rest of the progress.
  function splitter() {
    const body = $(".pg-body");
    const bar = $(".pg-split");
    // Shares are percent of the row. The terminal keeps 420px; the panel keeps 240px beside the 16px divider.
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

  // --- hero: findings moving left -----------------------------------------------
  function signature() {
    const stages = [["Commit", "minutes to fix"], ["Build", "an hour"], ["Deploy", "a day"], ["Production", "an incident"]];
    const finds = [["crit", "AWS key in app/storage.py", 0], ["high", "CVE in a base image package", 1], ["med", "Unpinned action in ci.yml", 0], ["high", "Public S3 bucket in Terraform", 1], ["crit", "SQL injection in search()", 0]];
    const lanes = stages.map(([s, c]) => h("div.lane", null, h("h3", null, s), h("span.cost", null, c)));
    const cost = h("b.bad", null, "five findings reach production");
    const draw = (left) => {
      lanes.forEach((l) => l.replaceChildren(...[...l.childNodes].slice(0, 2)));
      finds.forEach(([sev, text, at], i) => {
        const f = h("div.finding." + sev, null, text);
        f.style.animationDelay = `${i * 70}ms`;
        lanes[left ? at : 3].append(f);
      });
      cost.textContent = left ? "all five caught before merge" : "five findings reach production";
      cost.className = left ? "ok" : "bad";
    };
    const toggle = h("button.toggle", { type: "button", "aria-pressed": "false" }, "Shift left: scan in the pipeline");
    toggle.addEventListener("click", () => { const on = toggle.getAttribute("aria-pressed") !== "true"; toggle.setAttribute("aria-pressed", String(on)); draw(on); });
    $("#stage").append(h("div.stage-bar", null, h("div", null, h("strong", null, "Where each problem is caught"), "The later a finding, the more it costs."), toggle),
      h("div.lanes", null, ...lanes), h("div.meter", null, h("span.dim", null, "Five findings"), cost));
    draw(false);
  }

  function renderHome() {
    const tools = ["gitleaks", "Semgrep", "OSV-Scanner", "Trivy", "Grype", "Syft", "cosign", "Checkov", "kube-linter", "conftest", "zizmor", "Scorecard", "ZAP", "pip-compile", "git filter-repo", "kubectl", "aws", "gh"];
    $("#stats").append(...[[SCENARIOS.length, "findings and incidents to fix"], [Q.levels.length, "levels, basics to incident response"], [tools.length, "tools simulated in the browser"]]
      .map(([n, l]) => h("div", null, h("b", null, String(n)), h("span", null, l))));
    const tile = (href, k, title, text, wide) => h("a.tile" + (wide ? ".wide" : ""), { href }, h("div", null, h("div.k", null, k), h("h3", null, title)), text ? h("p", null, text) : null);
    $("#bento").append(
      tile("#playground", "Playground", "A pipeline under attack.", `${SCENARIOS.length} scenarios: leaked keys, vulnerable dependencies, root containers, open buckets, unsigned images, live incidents.`, true),
      tile("#xray", "Pipeline X-ray", "Pipelines, audited.", "Paste a workflow, Dockerfile, Terraform or manifest; see every line and every gap.", true),
      tile("#quiz", "Quiz", "Threats and controls.", `${window.TRACK_QUIZ_COUNT} questions with the reasoning.`),
      tile("#arch", "Secure SDLC", "Where each control sits.", "Plan to operate, shift left and shift right."),
      tile("#doctor", "Stuck on an error?", "Learn why it happens, then practise the fix.", `${Q.doctor.length} errors and findings, each with a scenario to break and fix.`));
    $("#pg-sub").textContent = `${SCENARIOS.length} real findings and incidents, the commands you would use at work. No install, no account.`;
    $("#standards").append(...Q.standards.map(([name, url, text]) => h("a", { href: url, rel: "noopener" }, h("strong", null, name), h("span", null, text))));
  }

  // --- path ----------------------------------------------------------------------
  const quizScores = () => store.get("quiz", {});
  function renderPath() {
    const done = new Set(store.get("done", []));
    const box = $("#levels");
    box.replaceChildren();
    let stage = "";
    let list;
    for (const lv of Q.levels) {
      if (lv.stage !== stage) {
        stage = lv.stage;
        list = h("ol.levels");
        box.append(h("h3.stage-title", { id: "stage-" + stage.toLowerCase().replace(/\W+/g, "-") }, stage), list);
      }
      const isDone = done.has(lv.id);
      const score = quizScores()[lv.id];
      list.append(h("li", null, h("details.level" + (isDone ? ".done" : ""), { id: "level-" + lv.id },
        h("summary", null,
          h("input", { type: "checkbox", checked: isDone, "aria-label": `Mark level ${lv.id} complete`, onclick: (e) => e.stopPropagation(),
            onchange: (e) => { if (e.target.checked) done.add(lv.id); else done.delete(lv.id); store.set("done", [...done]); if (e.target.checked) window.DQEngage.active(); renderPath(); } }),
          h("span.num", null, lv.id),
          h("span.what", null, h("strong", null, lv.title), h("span.topic", null, lv.topic)),
          h("a.copy", { href: "#quiz", onclick: () => { $("#quiz-level").value = lv.id; renderQuiz(); } }, score != null ? `Quiz ${score}%` : "Quiz")),
        h("div.level-body", null,
          h("div", null, h("h4", null, "What you learn"), h("ul", null, lv.learn.map((t) => h("li", null, ...rich(t)))),
            lv.workflows.length ? [h("h4", null, "In this repository"), ...lv.workflows.map((w) => h("p.wf.small", null, h("a", { href: `${Q.repo.replace("/tree/", "/blob/")}/.github/workflows/${w}` }, w), " ", h("span.muted", null, Q.workflows[w])))] : null),
          h("div", null, h("h4", null, "Hands-on lab"), h("p.small", null, lv.lab), lv.cmds.length ? window.DQEngage.order(lv, h("pre", null, h("code", null, lv.cmds.join("\n")))) : null,
            h("h4", null, "Practise in the playground"), h("div.level-links", null, lv.scenarios.map((id) => h("a.chip", { href: "#play/" + id }, titleOf[id]))))))));
    }
    const stages = [...new Set(Q.levels.map((l) => l.stage))];
    $("#stages").replaceChildren(...stages.map((st, i) => {
      const lvls = Q.levels.filter((l) => l.stage === st);
      const n = lvls.filter((l) => done.has(l.id)).length;
      const ring = h("span.ring", { "aria-hidden": "true" });
      ring.style.setProperty("--p", Math.round(n / lvls.length * 100));
      return h("a.stage-card" + (n === lvls.length ? ".complete" : ""), { role: "listitem", href: "#stage-" + st.toLowerCase().replace(/\W+/g, "-") },
        ring, h("span.stage-num", null, `Stage ${i + 1}`), h("strong", null, st), h("span.muted", null, `${n} of ${lvls.length} levels`));
    }));
    $("#bar-fill").style.width = (done.size / Q.levels.length * 100) + "%";
    $("#bar").setAttribute("aria-valuenow", String(done.size));
    $("#bar-text").textContent = `${done.size} of ${Q.levels.length} levels complete`;
  }

  // --- quiz ------------------------------------------------------------------------
  const shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function renderQuiz() {
    if (!window.TRACK_QUIZ) { need("quiz").then(renderQuiz); return; }
    const mode = $("#quiz-level").value;
    const exam = mode === "exam";
    const items = exam ? shuffle(Q.levels.flatMap((l) => window.TRACK_QUIZ[l.id].map((x) => ({ ...x, level: l.id })))).slice(0, 15) : window.TRACK_QUIZ[mode].map((x) => ({ ...x, level: mode }));
    const out = $("#quiz-list");
    let answered = 0;
    let correct = 0;
    const fill = h("span.fill");
    const score = h("div.score", { "aria-live": "polite" });
    const update = () => {
      score.replaceChildren(h("span", null, h("strong", null, String(correct)), ` correct of ${answered} answered · ${items.length} questions`),
        h("span.meter", { role: "progressbar", "aria-label": "Answered", "aria-valuemin": "0", "aria-valuemax": String(items.length), "aria-valuenow": String(answered) }, fill));
      fill.style.width = (answered / items.length * 100) + "%";
      if (answered === items.length) {
        const pct = Math.round(correct / items.length * 100);
        if (!exam) { const all = quizScores(); all[mode] = Math.max(all[mode] || 0, pct); store.set("quiz", all); window.DQEngage.active(); renderPath(); }
        score.append(h("p.result", null, h("strong", null, `${pct}%. `), pct === 100 ? "Perfect score." : "Read the explanations you missed, practise the scenarios, and try again.", " ", h("button.linkish", { type: "button", onclick: renderQuiz }, "Try again")));
      }
    };
    out.replaceChildren(score, ...items.map((item, qi) => {
      const fb = h("p.feedback", { "aria-live": "polite" });
      const opts = h("div.options", { role: "group", "aria-label": `Question ${qi + 1}` });
      shuffle(item.options.map((text, index) => ({ text, index }))).forEach((opt) => opts.append(h("button.opt", { type: "button", "data-right": opt.index === item.answer ? "1" : null,
        onclick: (e) => {
          const right = opt.index === item.answer;
          opts.querySelectorAll("button").forEach((b) => { b.disabled = true; if (b.dataset.right) b.classList.add("right"); });
          if (!right) e.currentTarget.classList.add("wrong");
          fb.replaceChildren(h("strong", null, right ? "Correct. " : "Not quite. "), ...rich(item.why));
          fb.className = "feedback " + (right ? "ok" : "bad");
          answered++;
          if (right) correct++;
          update();
        } }, ...rich(opt.text))));
      const lv = Q.levels.find((l) => l.id === item.level);
      return h("div.card.question", null, exam ? h("p.tag", null, `Level ${lv.id} · ${lv.title}`) : null, h("h3", null, `${qi + 1}. `, ...rich(item.q)), opts, fb);
    }));
    update();
  }

  // --- X-ray ---------------------------------------------------------------------------
  const narrow = () => matchMedia("(max-width: 860px)").matches;
  function placeNote(li) {
    const note = $("#xray-note");
    const old = $("#xray-lines .note-slot");
    if (li && narrow()) { const slot = old || h("li.note-slot"); li.after(slot); slot.append(note); }
    else if (note.parentElement !== $("#xray-view")) { $("#xray-view").append(note); if (old) old.remove(); }
  }
  function explainPasted() {
    const text = $("#xray-input").value;
    const err = $("#xray-error");
    const fail = (msg) => { err.textContent = msg; err.hidden = false; $("#xray-result").hidden = true; $("#xray-view").hidden = true; };
    if (!text.trim()) return fail("Paste a file first, or load an example.");
    if (!window.DSExplain) { need("xray").then(explainPasted); return; }
    const res = window.DSExplain.explain(text);
    if (res.error) return fail(res.error);
    err.hidden = true;
    const issues = res.lines.filter((r) => r.warns.length).length;
    $("#xray-summary").textContent = `${res.label}: ${res.lines.filter((r) => r.note).length} lines explained · ${res.findings.length} security issue${res.findings.length === 1 ? "" : "s"} on ${issues} line${issues === 1 ? "" : "s"} · ${res.review.length} missing essential${res.review.length === 1 ? "" : "s"}`;
    const cats = {};
    for (const f of res.findings) cats[f.cat] = (cats[f.cat] || 0) + 1;
    $("#xray-cats").replaceChildren(...Object.entries(cats).map(([c, n]) => h("span.cat", null, `${c}: ${n}`)));
    $("#xray-review").replaceChildren(...(res.review.length ? [h("p.tag", null, "Missing essentials"), h("ul.xray-review", null, res.review.map((r) => h("li", null, r)))] : []));
    $("#xray-result").hidden = false;
    $("#xray-view").hidden = false;
    const lines = $("#xray-lines");
    placeNote(null);
    lines.replaceChildren(...res.lines.map((r, i) => {
      if (!r.note) return h("li", null, h("span.line.blank", null, r.line || " "));
      return h("li", null, h("button.line" + (r.warns.length ? ".warn" : r.level === "unknown" ? ".unknown" : ""), { type: "button",
        onclick: (e) => {
          lines.querySelectorAll(".line").forEach((b) => b.classList.remove("on"));
          e.currentTarget.classList.add("on");
          placeNote(e.currentTarget.parentElement);
          $("#xray-note").replaceChildren(h("pre", null, h("code", null, r.line.trim())), h("p", null, ...rich(r.note)), ...r.warns.map((w) => h("p.xray-warn", null, w)), h("p.muted.small", null, `Line ${i + 1} of ${res.lines.length}`));
        } }, r.line));
    }));
    $("#xray-note").replaceChildren(h("p.muted", null, "Select a line. Amber lines have a security issue."));
    const first = $("#xray-lines .line.warn");
    if (first && !narrow()) first.click();
  }

  // --- troubleshoot -----------------------------------------------------------------------
  function buildDoctorList() {
    $("#doctor-list").replaceChildren(...Q.doctorGroups.map(([name, ids]) => h("div.doctor-group", null,
      h("div.doctor-group-name", null, name, h("span.doctor-group-count", null, String(ids.length))),
      h("div.doctor-group-items", null, ids.map((id) => h("button.chip", { type: "button", "data-id": id, "aria-pressed": "false", onclick: () => go("fix/" + id) }, Q.doctor.find((d) => d.id === id).title))))));
  }
  // The search names an answer only when the text carries one of the entry's strong
  // signals (fix-match.js): a code, a rule id or its distinctive error line. Otherwise
  // it says so, and offers entries that share distinctive words as "related, may not apply".
  const titleOfFix = (id) => Q.doctor.find((d) => d.id === id).title;
  const fixChip = (id) => h("a.chip", { href: "#fix/" + id }, titleOfFix(id));
  let searchOpened = null;
  function filterDoctor() {
    const r = window.DSFixMatch.search($("#doctor-q").value, Q.doctor, Q.doctorSignals);
    // The list is for browsing: all of it when the box is empty, the entries for a tool name, or nothing.
    const keep = r.mode === "empty" ? null : new Set(r.mode === "browse" ? r.ids : []);
    let shown = 0;
    for (const g of document.querySelectorAll(".doctor-group")) {
      let n = 0;
      for (const b of g.querySelectorAll("button")) { b.hidden = keep != null && !keep.has(b.dataset.id); if (!b.hidden) n++; }
      g.hidden = !n;
      g.querySelector(".doctor-group-count").textContent = String(n);
      shown += n;
    }
    $("#doctor-list").hidden = shown === 0;
    const res = $("#doctor-result");
    if (r.mode === "answer") {
      res.replaceChildren(h("p.match-k", null, "Best match for this error"));
      if (r.also.length) res.append(h("div.related", null, h("span.muted.small", null, "Also close:"), r.also.map(fixChip)));
      if (searchOpened !== r.best) renderDoctor(Q.doctor.findIndex((d) => d.id === r.best), true);
      searchOpened = r.best;
      return;
    }
    if (r.mode === "none") {
      res.replaceChildren(h("div.no-answer", null,
        h("h3", null, "No exact answer for this error yet"),
        h("p", null, "Search with the key line of the error, the one with the message or code, without timestamps, names or paths."),
        r.related.length ? h("div.related", null, h("span.muted.small", null, "Related, may not apply:"), r.related.map(fixChip)) : null));
    } else res.replaceChildren();
    // Clear an answer the search opened; keep one opened from a link.
    if (searchOpened || r.mode !== "empty") { $("#doctor-out").replaceChildren(); document.querySelectorAll("#doctor-list button").forEach((b) => b.setAttribute("aria-pressed", "false")); }
    searchOpened = null;
  }
  function renderDoctor(i, fromRoute) {
    const d = Q.doctor[i];
    document.querySelectorAll("#doctor-list button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.id === d.id)));
    const lv = Q.levels.find((l) => l.id === d.level);
    const copy = h("button.copy", { type: "button", onclick: (e) => copyText(linkTo("fix/" + d.id), e.currentTarget, "Copy link") }, "Copy link");
    $("#doctor-out").replaceChildren(h("article.card.fix", { id: "fix-" + d.id },
      h("div.fix-head", null, h("div", null, h("p.tag", null, `${d.group} · ${d.tool}`), h("h3", null, d.title)), copy),
      h("h4", null, "The error"), h("pre", null, h("code", null, d.error)),
      h("h4", null, "What it means"), h("p", null, ...rich(d.meaning)),
      h("h4", null, d.causes.length > 1 ? "Causes, most likely first" : "Cause"),
      h("ol.causes", null, d.causes.map((c) => h("li.cause", null,
        h("p.cause-why", null, ...rich(c.why)),
        h("p.cause-k", null, "Check"), h("pre", null, h("code", null, c.check.join("\n"))),
        h("p.cause-k", null, "Fix"), h("p", null, ...rich(c.fix))))),
      h("h4", null, "Prevent it"), h("p", null, d.prevent),
      // Fixing is the way in; the point is to learn it, so every answer ends in practice.
      h("div.learn-it", null,
        h("h4", null, "Now learn it"),
        h("p", null, "Break this yourself on a simulated repository and fix it. Doing it once is what makes you recognise it next time."),
        h("div.fix-actions", null, h("span.muted.small", null, "Practise:"), d.scenarios.map((id) => h("a.chip", { href: "#play/" + id }, titleOf[id]))),
        h("p.note", null, "Then the level that teaches it: ", h("a", { href: "#level-" + lv.id, onclick: (e) => { e.preventDefault(); go("path", true); setTimeout(() => { const el = document.getElementById("level-" + lv.id); el.open = true; scrollToEl(el); }); } }, `Level ${lv.id} · ${lv.title}`)))));
    if (!fromRoute || location.hash === "#fix/" + d.id) scrollToEl($("#doctor-out"));
  }

  // --- cheat sheet --------------------------------------------------------------------------
  function renderCheats() {
    const q = $("#cheat-q").value.trim().toLowerCase();
    const groups = new Map();
    for (const [cmd, what, group, where] of Q.cheats) {
      if (q && !`${cmd} ${what} ${group}`.toLowerCase().includes(q)) continue;
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push([cmd, what, where]);
    }
    const out = $("#cheat-out");
    if (!groups.size) { out.replaceChildren(h("p.muted", null, "No match. Try a tool name such as trivy, cosign or gitleaks.")); return; }
    out.replaceChildren(...[...groups].flatMap(([group, rows]) => [h("h3.group", null, group), h("ul.cheats", null, rows.map(([cmd, what, where]) => h("li", null,
      h("div", null, h("code", null, cmd), h("span.muted", null, what)),
      h("div.cheat-actions", null,
        where ? h("button.copy", { type: "button", title: where === "any" ? "Run it in the playground" : `Run it in the scenario "${titleOf[where]}"`, onclick: () => { go("path", true); withPg((p) => p.prefill(cmd, where)); } }, "Try")
          : h("a.copy.lab", { href: Q.repo, title: "Needs your own machine, cluster or account" }, "Lab"),
        h("button.copy", { type: "button", onclick: (e) => copyText(cmd, e.currentTarget, "Copy") }, "Copy")))))]));
  }

  // --- guides ---------------------------------------------------------------------------------
  function renderGuides() {
    const state = store.get("guides", {});
    document.querySelectorAll(".guide-slot").forEach((slot) => {
      const key = slot.dataset.guide;
      const g = Q.guides[key];
      if (!g) { slot.remove(); return; }
      const box = h("details.guide", { open: state[key] ?? key === "cheats" }, h("summary", null, "How to use this"),
        h("div.guide-body", null, h("p", null, ...rich(g.what)), h("div.guide-cols", null,
          h("div", null, h("h3", null, "How to use it"), h("ol", null, g.steps.map((t) => h("li", null, ...rich(t))))),
          h("div", null, h("h3", null, "What it is for"), h("ul", null, g.uses.map((t) => h("li", null, ...rich(t)))), h("h3", null, "Tips"), h("ul", null, g.tips.map((t) => h("li", null, ...rich(t))))))));
      let shown = box.open;
      box.addEventListener("toggle", () => { if (box.open === shown) return; shown = box.open; store.set("guides", { ...store.get("guides", {}), [key]: shown }); });
      slot.replaceChildren(box);
    });
  }

  // --- command palette (Ctrl+K, Cmd+K or /) ------------------------------------------------------
  const palette = $("#palette");
  const pInput = $("#palette-input");
  const pList = $("#palette-list");
  let pItems = [];
  let pActive = 0;
  const ACTIONS = [
    ...["path", "quiz", "xray", "doctor", "cheats", "arch"].map((t, i) => ({ label: ["Path and playground", "Quiz", "Pipeline X-ray", "Fix: troubleshoot an error", "Cheat sheet", "Secure SDLC"][i], kind: "Section", run: () => go(t) })),
    ...SCENARIOS.map((s) => ({ label: `Playground: ${s.title}`, hint: s.group, kind: "Scenario", run: () => go("play/" + s.id) })),
    ...Q.doctor.map((d) => ({ label: `Troubleshoot: ${d.title}`, hint: d.tool + " " + d.error, kind: "Problem", run: () => go("fix/" + d.id) })),
    ...Q.levels.map((lv) => ({ label: `Level ${lv.id} · ${lv.title}`, hint: lv.topic, kind: "Level", run: () => { go("path", true); const el = document.getElementById("level-" + lv.id); el.open = true; scrollToEl(el); } }))
  ];
  function renderPalette() {
    const ws = pInput.value.toLowerCase().split(/\s+/).filter(Boolean);
    pItems = ACTIONS.filter((a) => ws.every((w) => `${a.label} ${a.hint || ""} ${a.kind}`.toLowerCase().includes(w))).slice(0, 9);
    pActive = Math.min(pActive, Math.max(0, pItems.length - 1));
    pList.replaceChildren(...pItems.map((a, i) => h("li", { role: "option", id: "pal-" + i, "aria-selected": String(i === pActive), onclick: () => choose(i),
      onmousemove: () => { if (pActive !== i) { pActive = i; renderPalette(); } } }, h("span", null, a.label), h("span.pal-kind", null, a.kind))));
    if (!pItems.length) pList.append(h("li.muted", null, "Nothing matches."));
    pInput.setAttribute("aria-activedescendant", pItems.length ? "pal-" + pActive : "");
  }
  // The palette grows out of the search button and shrinks back into it. One spring, in
  // percent because springs settle to within half a unit, drives --p from 0 to 1; the CSS
  // turns it into scale, opacity, blur and the dimmed page. On phones it is a sheet instead:
  // --p moves it up from the bottom edge, and it can be dragged or flicked back down.
  const paletteButton = $("#palette-open");
  const phone = matchMedia("(max-width: 720px)");
  const reveal = springy(() => palette.style.setProperty("--p", (reveal.at / 100).toFixed(3)), 0.3);
  const sheet = () => palette.classList.contains("sheet");
  const timing = () => (sheet() ? { response: 0.35 } : {});
  function openPalette() {
    if (!palette.open) {
      warm();
      pInput.value = "";
      pActive = 0;
      renderPalette();
      reveal.jump(0);
      palette.classList.toggle("sheet", phone.matches);
      palette.showModal();
      pInput.focus();
      // From the button when it is on screen; opened by keyboard without it, from the top centre.
      const from = paletteButton.getBoundingClientRect();
      const shown = from.width > 0 && from.bottom > 0;
      if (!sheet()) {
        palette.style.setProperty("--ox", `${shown ? from.left + from.width / 2 - palette.offsetLeft : palette.offsetWidth / 2}px`);
        palette.style.setProperty("--oy", `${shown ? from.top + from.height / 2 - palette.offsetTop : 0}px`);
      }
    }
    reveal.go(100, timing());
  }
  const closePalette = (velocity) => reveal.go(0, { ...timing(), velocity, rest: () => palette.close() });
  // The sheet in pixels below its open position; a drag works in pixels, the spring in percent.
  const sheetY = () => (1 - reveal.at / 100) * palette.offsetHeight;
  const toPercent = (pixels) => (-pixels / palette.offsetHeight) * 100;
  drag($(".palette-grip"), "clientY", {
    start: () => { reveal.set(reveal.at); return sheetY(); },
    move: (want) => {
      const y = want < 0 ? -resist(-want, palette.offsetHeight) : want;
      reveal.set(100 + toPercent(y));
      return y;
    },
    release: (velocity) => {
      if (coast(sheetY(), velocity) > palette.offsetHeight / 2) closePalette(toPercent(Math.max(velocity, 0)));
      else reveal.go(100, { ...timing(), velocity: toPercent(velocity), damping: Math.abs(velocity) > 300 ? 0.8 : 1 });
    },
  });
  function choose(i) { const a = pItems[i]; if (!a) return; palette.close(); a.run(); }
  pInput.addEventListener("input", () => { pActive = 0; renderPalette(); });
  pInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); const n = pItems.length; if (n) pActive = (pActive + (e.key === "ArrowDown" ? 1 : n - 1)) % n; renderPalette(); }
    else if (e.key === "Enter") { e.preventDefault(); choose(pActive); }
  });
  // Only a click outside the panel closes it: a press that starts in the input and ends
  // elsewhere in the panel also reaches the dialog itself.
  palette.addEventListener("click", (e) => {
    const r = palette.getBoundingClientRect();
    if (e.target === palette && (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right)) closePalette();
  });
  palette.addEventListener("cancel", (e) => { e.preventDefault(); closePalette(); });
  palette.addEventListener("close", () => reveal.jump(0));
  paletteButton.addEventListener("click", openPalette);
  if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) $("#palette-key").textContent = "⌘K";
  document.addEventListener("keydown", (e) => {
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);
    if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey)) { e.preventDefault(); openPalette(); }
    else if (e.key === "/" && !typing) { e.preventDefault(); openPalette(); }
  });

  // --- init -----------------------------------------------------------------------------------------
  // The question counts arrive with the question bank.
  const quizLabel = (lv) => `${lv.id} · ${lv.title}` + (window.TRACK_QUIZ ? ` (${window.TRACK_QUIZ[lv.id].length} questions)` : "");
  $("#quiz-level").append(h("option", { value: "exam" }, "Exam: 15 random questions from every level"),
    ...Q.levels.map((lv) => h("option", { value: lv.id }, quizLabel(lv))));
  ready.quiz = () => { for (const lv of Q.levels) $(`#quiz-level option[value="${lv.id}"]`).textContent = quizLabel(lv); renderQuiz(); };
  $("#quiz-level").value = "00";
  $("#quiz-level").addEventListener("change", renderQuiz);
  // The example names come with the scenario index; their text arrives with the X-ray.
  $("#xray-examples").append(...window.TRACK_XRAY_EXAMPLES.map((name, i) => h("button", { type: "button", "aria-selected": "false",
    onclick: (e) => {
      const btn = e.currentTarget;
      document.querySelectorAll("#xray-examples button").forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
      need("xray").then(() => { $("#xray-input").value = window.DSExplain.EXAMPLES[i].text; explainPasted(); });
    } }, `Example: ${name}`)));
  $("#xray-go").addEventListener("click", explainPasted);
  $("#xray-clear").addEventListener("click", () => { $("#xray-input").value = ""; $("#xray-result").hidden = true; $("#xray-view").hidden = true; $("#xray-error").hidden = true; $("#xray-input").focus(); });
  $("#xray-input").addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) explainPasted(); });
  $("#doctor-q").addEventListener("input", filterDoctor);
  // A one-line box drops a paste's line breaks and runs the lines together; keep them as spaces.
  const pasteOneLine = (e) => {
    const t = e.clipboardData && e.clipboardData.getData("text");
    if (!t || !/[\r\n]/.test(t)) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setRangeText(t.split(/[\r\n]+/).map((l) => l.trim()).filter(Boolean).join(" "), el.selectionStart, el.selectionEnd, "end");
    el.dispatchEvent(new Event("input", { bubbles: true }));
  };
  $("#doctor-q").addEventListener("paste", pasteOneLine);
  $("#door-q").addEventListener("paste", pasteOneLine);
  // The home page's "Something broken?" box hands the pasted finding to Troubleshoot.
  const doorGo = () => { $("#doctor-q").value = $("#door-q").value; filterDoctor(); go("doctor"); setTimeout(() => $("#doctor-q").focus()); };
  $("#door-go").addEventListener("click", doorGo);
  $("#door-q").addEventListener("keydown", (e) => { if (e.key === "Enter") doorGo(); });
  $("#cheat-q").addEventListener("input", renderCheats);
  $("#forget").addEventListener("click", forgetEverything);
  $("#cta-path").addEventListener("click", (e) => { e.preventDefault(); scrollToEl($("#levels-title")); });

  window.DSUI = { h, rich, store, go, copyText, linkTo, titleOf, need };
  renderGuides();
  splitter();
  buildDoctorList();
  renderCheats();
  // The first screen in one pass, once engage.js has run too, then the heavy
  // features in the background.
  window.addEventListener("DOMContentLoaded", () => {
    signature();
    renderHome();
    renderPath();
    window.DQEngage.render();
    route();
    (window.requestIdleCallback || ((fn) => setTimeout(fn, 200)))(() => warm());
  });
})();
