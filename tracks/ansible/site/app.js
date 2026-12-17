// DevOps Nimbus Ansible site. No dependencies, no network requests.
"use strict";

(function () {
  const Q = window.TRACK;
  // The playground and the question bank load after the first screen; data.js has their index.
  const SCN = Q.scenarios;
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
  const rich = (text) => String(text).split(/(`[^`]+`)/).map((part) => (part.startsWith("`") ? h("code", null, part.slice(1, -1)) : part));

  const PREFIX = "dq-ansible:";
  const store = {
    get(key, fallback) { try { return JSON.parse(localStorage.getItem(PREFIX + key)) ?? fallback; } catch { return fallback; } },
    set(key, value) { try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); } catch { /* storage blocked */ } }
  };
  function forgetEverything() {
    if (!confirm("Clear your progress, quiz scores and saved names from this browser?")) return;
    try { for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) localStorage.removeItem(k); } catch { /* storage blocked */ }
    location.reload();
  }

  // Copy a permanent link to part of the site.
  function copyLink(hash, label = "Copy link") {
    return h("button.copy", {
      type: "button", "aria-label": label,
      onclick: async (e) => {
        const b = e.currentTarget;
        const url = location.href.split("#")[0] + "#" + hash;
        try { await navigator.clipboard.writeText(url); b.textContent = "Copied"; } catch { b.textContent = url; }
        setTimeout(() => { b.textContent = label; }, 1500);
      }
    }, label);
  }
  const practise = (id) => { location.hash = "play/" + id; };

  // --- features that load after the first screen -----------------------------------

  // The first screen needs only data.js, search.js, engage.js, fluid.js and this file. The rest
  // loads in the background once it is drawn, or at once when someone asks for it;
  // whatever calls into one of these modules waits for need() first.
  const LAZY = {
    quiz: ["quiz-bank.js"], xray: ["lang.js", "xray.js"], arch: ["architecture.js"],
    play: ["lang.js", "sim.js", "scenarios.js", "playground.js"]
  };
  const loading = {};
  function load(srcs) {
    return Promise.all(srcs.map((src) => loading[src] || (loading[src] = new Promise((resolve, reject) => {
      const el = document.createElement("script");
      el.src = src;
      el.async = false; // run in the order asked for
      el.addEventListener("load", resolve);
      el.addEventListener("error", () => { delete loading[src]; el.remove(); reject(new Error("could not load " + src)); });
      document.body.append(el);
    }))));
  }
  const need = (...names) => load(names.flatMap((n) => LAZY[n]));
  const needAll = () => need("quiz", "xray", "arch", "play");
  const scenarioTitle = Object.fromEntries(SCN.map((s) => [s.id, s.title]));
  const repoFile = (p) => `${Q.repo.replace("/tree/", "/blob/")}/${p.split("/").map(encodeURIComponent).join("/")}`;

  document.querySelectorAll("[data-repo]").forEach((a) => { a.href = Q.repo + a.dataset.repo; });

  // --- tabs and deep links -------------------------------------------------------

  const tabs = ["path", "quiz", "xray", "doctor", "cheats", "arch"];
  const FIX_TAB = $(".sw.fix").hash.slice(1);
  let current = null;
  function show() {
    const { route, error } = window.AQSearch.fromLink(location.hash);
    const [want, sub] = route.split("/");
    const tab = want === "play" ? "path" : want === "fix" ? "doctor" : tabs.includes(want) ? want : "path";
    if (tab === "quiz" && !$("#quiz-list").firstChild) renderQuiz();
    if (tab === "cheats" && !$("#cheat-out").firstChild) renderCheats();
    if (tab === "xray") need("xray").catch(() => {});
    if (tab === "arch") need("arch").catch(() => {});
    if (want === "pg-title") need("play").catch(() => {});
    if (tab !== current) {
      const page = $("#tab-" + tab);
      page.classList.remove("tab-in");
      if (current) void page.offsetWidth; // restart the fade (the first one needs no restart)
      page.classList.add("tab-in");
    }
    current = tab;
    if (tab !== "path" && flowTimer) stopFlow();
    for (const t of tabs) $("#tab-" + t).hidden = t !== tab;
    const fixTabs = [...document.querySelectorAll(".mode.fix a[data-tab]")].map((a) => a.dataset.tab);
    const mode = fixTabs.includes(tab) ? "fix" : "learn";
    document.documentElement.dataset.mode = mode;
    document.querySelectorAll(".sw").forEach((a) => (a.classList.contains(mode) ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current")));
    document.querySelectorAll(".subnav a").forEach((a) => (a.dataset.tab === tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    modeSwitch.follow(mode);
    underline.follow($(".subnav a[aria-current]"));
    if (want === "fix" && sub) { const i = Q.doctor.findIndex((d) => d.id === sub); if (i >= 0) renderDoctor(i); }
    if (want === "play" && sub) need("play").then(() => window.AQPlayground.load(sub), () => {});
    // An error in the link is looked up as if it were pasted, then dropped from the address
    // bar and the history so it is not kept or shared by accident.
    if (tab === FIX_TAB && error !== null) {
      history.replaceState(null, "", "#" + FIX_TAB);
      $("#doctor-q").value = error;
      renderHits(true);
    }
  }
  window.addEventListener("hashchange", () => {
    const before = current;
    show();
    if (current !== before && !/^#(play|fix)\//.test(location.hash)) window.scrollTo(0, 0);
  });

  // --- header: translucent bar, the Learn | Fix switch and the tab underline -------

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

  // --- hero: the play across eight hosts ----------------------------------------------

  function signature() {
    const wait = (ms) => new Promise((r) => setTimeout(r, still() ? 0 : ms));
    const names = ["web-01", "web-02", "web-03", "web-04", "db-01", "db-02", "cache-01", "lb-01"];
    const cards = names.map((n) => h("div.host", null, h("b", null, n), h("span", null, "waiting")));
    const recap = h("div.recap", null, h("span.dim", null, "Run the play to configure eight servers."));
    let runs = 0;
    const button = h("button.toggle", { type: "button" }, "Run the play");
    button.addEventListener("click", async () => {
      button.disabled = true;
      runs++;
      for (const [i, c] of cards.entries()) {
        c.className = "host run";
        c.lastChild.textContent = "running…";
        await wait(180);
        const changed = runs === 1 && i !== 5;
        c.className = "host " + (changed ? "changed" : "ok");
        c.lastChild.textContent = changed ? "ok=12 changed=3" : "ok=12 changed=0";
      }
      recap.replaceChildren(runs === 1
        ? h("span", null, h("span.s-warn", null, "changed=21"), "  Run it again: a well-written play changes nothing the second time.")
        : h("span", null, h("span.s-ok", null, "changed=0"), "  Idempotent: the servers already match the play."));
      button.disabled = false;
      button.textContent = "Run the play again";
    });
    $("#stage").append(h("div.stage-bar", null, h("div", null, h("strong", null, "site.yml"), "ansible-playbook -i inventory site.yml"), button),
      h("div.hosts", null, cards), recap);
  }

  function heroData() {
    const questions = Q.quizQuestions;
    $("#stats").replaceChildren(...[[SCN.length, "incidents to fix in the playground"], [Q.levels.length, "levels, first ping to production"], [Q.doctor.length, "errors explained, with the fix"]]
      .map(([n, l]) => h("div", null, h("b", null, String(n)), h("span", null, l))));
    const tiles = [
      ["Playground", "Run plays against a fleet.", "Unreachable hosts, failed handlers, plays that are not idempotent, secrets in logs.", "wide", "#pg-title"],
      ["Playbook X-ray", "Every task, explained.", "Modules, conditions, loops, and the risky ones flagged.", "wide", "#xray"],
      ["Quiz", "Roles, vars, precedence.", `${questions} questions with the reasoning.`, "", "#quiz"],
      ["How a play runs", "Control node to managed hosts.", "What runs where, and how it fails.", "", "#arch"],
      ["Stuck on an error?", "Learn why it happens, then practise the fix.", "Paste what Ansible printed.", "", "#doctor"]
    ];
    $("#bento").replaceChildren(...tiles.map(([k, title, text, size, href]) => h("a.tile" + (size ? "." + size : ""), { href }, h("div", null, h("div.k", null, k), h("h3", null, title)), h("p", null, text))));
  }

  // --- path ------------------------------------------------------------------------

  function renderPath() {
    const done = new Set(store.get("done", []));
    const scores = store.get("quiz", {});
    const box = $("#levels");
    box.replaceChildren();
    let stage = "";
    let list;
    for (const lv of Q.levels) {
      if (lv.stage !== stage) {
        stage = lv.stage;
        list = h("ol.levels");
        box.append(h("h3.stage-title", { id: "stage-" + stage.toLowerCase() }, stage), list);
      }
      const isDone = done.has(lv.id);
      const check = h("input", {
        type: "checkbox", checked: isDone, "aria-label": `Mark level ${lv.id} complete`,
        onclick: (e) => e.stopPropagation(),
        onchange: (e) => { if (e.target.checked) done.add(lv.id); else done.delete(lv.id); store.set("done", [...done]); if (e.target.checked) window.AQEngage.active(); renderPath(); }
      });
      list.append(h("li", { id: "lv-" + lv.id }, h("details.level" + (isDone ? ".done" : ""), { id: "level-" + lv.id },
        h("summary", null, check, h("span.num", null, lv.id), h("span.what", null, h("strong", null, lv.title), h("span.topic", null, lv.topic)), h("span.chev", { "aria-hidden": "true" }, "›")),
        h("div.level-body", null,
          h("div", null, h("h4", null, "What you learn"), h("ul", null, lv.learn.map((t) => h("li", null, ...rich(t))))),
          h("div", null, h("h4", null, "Lab on your machine"), h("p", null, lv.lab.text), window.AQEngage.order(lv, h("pre", null, h("code", null, lv.lab.cmds.join("\n")))),
            h("h4", null, "In this repository"), h("ul", null, lv.refs.map((p) => h("li", null, h("a", { href: repoFile(p) }, p))))),
          h("div.level-links", null, h("span.muted.small", null, "Practise:"),
            lv.scenarios.map((id) => h("button.chip", { type: "button", onclick: () => practise(id) }, scenarioTitle[id])),
            h("button.chip", { type: "button", onclick: () => { location.hash = "quiz"; $("#quiz-level").value = lv.id; renderQuiz(); } }, lv.id in scores ? `Quiz ${scores[lv.id]}%` : "Quiz"))))));
    }
    const stages = [...new Set(Q.levels.map((l) => l.stage))];
    $("#stages").replaceChildren(...stages.map((st, i) => {
      const lvls = Q.levels.filter((l) => l.stage === st);
      const n = lvls.filter((l) => done.has(l.id)).length;
      const ring = h("span.ring", { "aria-hidden": "true" });
      ring.style.setProperty("--p", Math.round(n / lvls.length * 100));
      return h("a.stage-card" + (n === lvls.length ? ".complete" : ""), {
        role: "listitem", href: "#stage-" + st.toLowerCase(), onclick: (e) => { e.preventDefault(); scrollToEl(document.getElementById("stage-" + st.toLowerCase())); }
      }, ring, h("span.stage-num", null, `Stage ${i + 1}`), h("strong", null, st), h("span.muted", null, `${n} of ${lvls.length} levels`));
    }));
    $("#bar-fill").style.width = (done.size / Q.levels.length * 100) + "%";
    $("#bar").setAttribute("aria-valuenow", String(done.size));
    $("#bar-text").textContent = `${done.size} of ${Q.levels.length} levels complete`;
  }

  // --- run flow ---------------------------------------------------------------------

  let flowTimer = null;
  function selectFlow(i) {
    document.querySelectorAll("#flow .step").forEach((el, j) => {
      el.classList.toggle("on", j === i);
      el.classList.toggle("past", j < i);
      el.querySelector("button").setAttribute("aria-pressed", String(j === i));
    });
    const step = Q.flow[i];
    $("#flow-detail").replaceChildren(h("p.tag", null, `Step ${i + 1} of ${Q.flow.length} · ${step.role}`), h("h3", null, step.name), h("p", null, ...rich(step.text)), h("pre", null, h("code", null, step.try)));
  }
  function stopFlow() { clearInterval(flowTimer); flowTimer = null; $("#flow-play").textContent = "Play the flow"; }
  function playFlow() {
    if (flowTimer) return stopFlow();
    let i = 0;
    selectFlow(i);
    $("#flow-play").textContent = "Pause";
    flowTimer = setInterval(() => { if (++i >= Q.flow.length) return stopFlow(); selectFlow(i); }, 2600);
  }
  function renderFlow() {
    $("#flow").replaceChildren(...Q.flow.map((step, i) => h("li.step", null, h("button", { type: "button", "aria-pressed": "false", onclick: () => { stopFlow(); selectFlow(i); } },
      h("span.dot", { "aria-hidden": "true" }, String(i + 1)), h("span.step-name", null, step.name), h("span.step-role", null, step.role)))));
    $("#flow-play").addEventListener("click", playFlow);
    selectFlow(0);
  }

  // --- quiz -----------------------------------------------------------------------

  const EXAM_SIZE = 20;
  const shuffle = (list) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const questionsFor = (id) => (window.TRACK_QUIZ_BANK[id] || []).map((item) => ({ ...item, level: id }));
  // The question bank loads after the first screen; the levels list is there from the start.
  const quizLabel = (lv) => `${lv.id} · ${lv.topic}` + (window.TRACK_QUIZ_BANK ? ` (${questionsFor(lv.id).length} questions)` : "");
  const quizBank = () => need("quiz").then(() => {
    for (const o of $("#quiz-level").options) { const lv = Q.levels.find((l) => l.id === o.value); if (lv) o.textContent = quizLabel(lv); }
  });
  function renderQuiz() {
    if (!window.TRACK_QUIZ_BANK) { quizBank().then(renderQuiz, () => {}); return; }
    const mode = $("#quiz-level").value;
    const exam = mode === "exam";
    const items = exam ? shuffle(Q.levels.flatMap((l) => questionsFor(l.id))).slice(0, EXAM_SIZE) : questionsFor(mode);
    const out = $("#quiz-list");
    out.replaceChildren();
    let answered = 0;
    let correct = 0;
    const score = h("div.score", { "aria-live": "polite" });
    const fill = h("span.fill");
    const update = () => {
      score.replaceChildren(h("span", null, h("strong", null, String(correct)), ` correct of ${answered} answered · ${items.length} questions`),
        h("span.meter", { role: "progressbar", "aria-label": "Answered", "aria-valuemin": "0", "aria-valuemax": String(items.length), "aria-valuenow": String(answered) }, fill));
      fill.style.width = (answered / items.length * 100) + "%";
      if (answered < items.length) return;
      const pct = Math.round(correct / items.length * 100);
      if (!exam) { const all = store.get("quiz", {}); all[mode] = Math.max(all[mode] || 0, pct); store.set("quiz", all); window.AQEngage.active(); renderPath(); }
      score.append(h("p.result", null, h("strong", null, `${pct}%. `), pct === 100 ? "Perfect score." : pct >= 75 ? "Strong. Review the explanations you missed." : "Read the explanations, practise the level's scenarios, and try again.",
        " ", h("button.linkish", { type: "button", onclick: renderQuiz }, exam ? "New exam" : "Try again")));
    };
    items.forEach((item, qi) => {
      const fb = h("p.feedback", { "aria-live": "polite" });
      const opts = h("div.options", { role: "group", "aria-label": `Question ${qi + 1}` });
      shuffle(item.options.map((text, index) => ({ text, index }))).forEach((opt) => {
        opts.append(h("button.opt", {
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
        }, ...rich(opt.text)));
      });
      const from = exam ? Q.levels.find((l) => l.id === item.level) : null;
      out.append(h("div.card.question", null, from ? h("p.tag", null, `Level ${from.id} · ${from.topic}`) : null, h("h3", null, `${qi + 1}. `, ...rich(item.q)), opts, fb));
    });
    out.prepend(score);
    update();
  }

  // --- Playbook X-ray ------------------------------------------------------------------

  const narrow = () => matchMedia("(max-width: 860px)").matches;
  function placeNote(li) {
    const note = $("#xray-note");
    if (li && narrow()) {
      const slot = $("#xray-lines .note-slot") || h("li.note-slot");
      li.after(slot);
      slot.append(note);
    } else if (note.parentElement !== $("#xray-view")) {
      $("#xray-view").append(note);
      const slot = $("#xray-lines .note-slot");
      if (slot) slot.remove();
    }
  }
  let pasted = null;
  function showXray() {
    $("#xray-edit").hidden = !!pasted;
    $("#xray-result").hidden = !pasted;
    $("#xray-view").hidden = !pasted;
    const lines = $("#xray-lines");
    placeNote(null);
    lines.replaceChildren();
    if (!pasted) return;
    pasted.lines.forEach(({ line, note, level, warns }, i) => {
      if (!note) { lines.append(h("li", null, h("span.line.blank", null, line || " "))); return; }
      const flag = warns.length ? ".warn" : level === "unknown" ? ".unknown" : "";
      lines.append(h("li", null, h("button.line" + flag, {
        type: "button",
        onclick: (e) => {
          lines.querySelectorAll(".line").forEach((b) => b.classList.remove("on"));
          e.currentTarget.classList.add("on");
          placeNote(e.currentTarget.parentElement);
          $("#xray-note").replaceChildren(h("pre", null, h("code", null, line.trim())), h("p", null, ...rich(note)), ...warns.map((w) => h("p.xray-warn", null, ...rich(w))), h("p.muted", null, `Line ${i + 1} of ${pasted.lines.length}`));
        }
      }, line)));
    });
    const rows = pasted.lines;
    const warned = rows.filter((r) => r.warns.length).length;
    const unknown = rows.filter((r) => r.level === "unknown").length;
    $("#xray-summary").textContent = [`${rows.filter((r) => r.note).length} lines explained`, warned && `${warned} worth a second look`, unknown && `${unknown} not in the dictionary`].filter(Boolean).join(" · ");
    $("#xray-review").replaceChildren(...(pasted.review.length ? [h("details.xray-missing", { open: true }, h("summary", null, `${pasted.review.length} thing${pasted.review.length === 1 ? "" : "s"} to check in the whole file`), h("ul.xray-review", null, pasted.review.map((n) => h("li", null, ...rich(n)))))] : []));
    $("#xray-note").replaceChildren(h("p.muted", null, "Select any line to see what it does."));
    const first = $("#xray-lines .line.warn") || $("#xray-lines button.line");
    if (first && !narrow()) first.click();
  }
  function explainPasted() {
    const text = $("#xray-input").value;
    const error = $("#xray-error");
    const fail = (msg) => { error.textContent = msg; error.hidden = false; };
    if (!text.trim()) return fail("Paste a playbook first, or choose Load an example.");
    if (!window.AQXray) return void need("xray").then(explainPasted, () => fail("The X-ray could not load. Reload the page and try again."));
    const res = window.AQXray.explain(text);
    if (res.error) return fail(res.error);
    error.hidden = true;
    pasted = res;
    showXray();
    scrollToEl($("#xray-paste"));
  }
  const editPasted = () => { pasted = null; showXray(); $("#xray-input").focus(); };
  const clearPasted = () => { $("#xray-input").value = ""; $("#xray-error").hidden = true; editPasted(); };

  // --- troubleshooting reference -----------------------------------------------------------

  // Only a strong match is shown or opened as the answer; see search.js.
  const search = (q) => window.AQSearch.analyse(Q.doctor, q);

  function renderDoctorList() {
    const index = new Map(Q.doctor.map((d, i) => [d.id, i]));
    $("#doctor-list").replaceChildren(...Q.doctorGroups.map(([name, ids]) => h("div.doctor-group", null,
      h("div.doctor-group-name", null, name, h("span.count", null, String(ids.length))),
      h("div.doctor-group-items", null, ids.map((id) => h("button.chip", { type: "button", "data-id": id, "aria-pressed": "false", onclick: () => { location.hash = "fix/" + id; } }, Q.doctor[index.get(id)].title))))));
  }
  // open: show the answer itself when the match is strong (the home page's box does).
  function renderHits(open) {
    const q = $("#doctor-q").value;
    const { strong, related } = search(q);
    const hit = (i) => h("li", null, h("button", { type: "button", onclick: () => { location.hash = "fix/" + Q.doctor[i].id; } }, h("strong", null, Q.doctor[i].title), h("span", null, Q.doctor[i].symptom)));
    // An answer left open from an earlier search must not look like the answer to this one.
    const shown = $("#doctor-out .answer");
    if (q.trim() && shown && !strong.some((i) => shown.id === "fix-" + Q.doctor[i].id)) $("#doctor-out").replaceChildren();
    $("#doctor-hits").replaceChildren(...(!q.trim() ? [] : strong.length
      ? [h("p.muted.small", null, "Best match"), h("ul.hit-list", null, hit(strong[0])),
        ...(strong.length > 1 ? [h("p.muted.small", null, "Also matches this error"), h("ul.hit-list", null, strong.slice(1, 3).map(hit))] : [])]
      : [h("div.no-answer", null,
        h("h3", null, "No exact answer for this error yet"),
        h("p.muted", null, "Search with the key line of the error, such as the msg text of a fatal: line."),
        related.length ? h("div.related", null, h("span.muted.small", null, "Related, may not apply:"),
          related.map((i) => h("button.chip", { type: "button", onclick: () => { location.hash = "fix/" + Q.doctor[i].id; } }, Q.doctor[i].title))) : null)]));
    if (open && strong.length) location.hash = "fix/" + Q.doctor[strong[0]].id;
  }
  function renderDoctor(i) {
    const d = Q.doctor[i];
    document.querySelectorAll("#doctor-list button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.id === d.id)));
    const lv = Q.levels.find((l) => l.id === d.level);
    $("#doctor-out").replaceChildren(h("article.card.answer", { id: "fix-" + d.id },
      h("div.answer-head", null, h("h3", null, d.title), copyLink("fix/" + d.id)),
      h("h4", null, "Error"), h("pre", null, h("code", null, d.error)),
      h("h4", null, "What it means"), h("p.meaning", null, ...rich(d.meaning)),
      // Each cause carries its own check and fix, so the reader never has to match up lists.
      h("h4", null, d.causes.length > 1 ? "Causes, most likely first" : "Cause"),
      h("ol.causes", null, d.causes.map((c) => h("li.cause", null,
        h("p.cause-why", null, ...rich(c.why)),
        h("div.cause-part", null, h("span.cause-label", null, "Check"), h("pre", null, h("code", null, c.check.join("\n")))),
        h("div.cause-part", null, h("span.cause-label", null, "Fix"), h("p", null, ...rich(c.fix)))))),
      h("h4", null, "Prevent it"), h("ul", null, d.prevent.map((c) => h("li", null, ...rich(c)))),
      // Fixing is the way in; the point is to learn it, so every answer ends in practice.
      h("div.learn-it", null,
        h("h4", null, "Now learn it"),
        h("p", null, "Break this yourself in a safe playground and fix it. Doing it once is what makes you recognise it next time."),
        h("div.practise", null, h("span.muted.small", null, "Practise:"), d.scenarios.map((id) => h("button.chip", { type: "button", onclick: () => practise(id) }, scenarioTitle[id]))),
        lv ? h("p.note", null, "Then the level that teaches it: ", h("a", { href: "#level-" + lv.id, onclick: (e) => { e.preventDefault(); location.hash = "path"; setTimeout(() => { const el = document.getElementById("level-" + lv.id); el.open = true; scrollToEl(el); }); } }, `Level ${lv.id} · ${lv.title}`)) : null)));
    requestAnimationFrame(() => scrollToEl($("#doctor-out")));
  }

  // --- cheat sheet -----------------------------------------------------------------

  const copyButton = (text) => h("button.copy", {
    type: "button", "aria-label": "Copy command",
    onclick: async (e) => { const b = e.currentTarget; try { await navigator.clipboard.writeText(text); b.textContent = "Copied"; } catch { b.textContent = "Select it"; } setTimeout(() => { b.textContent = "Copy"; }, 1200); }
  }, "Copy");
  const FILL = [["host", "Host", "web-01"], ["group", "Group", "web"], ["playbook", "Playbook", "site.yml"], ["var", "Variable", "app_version"], ["tag", "Tag", "deploy"], ["role", "Role", "nginx"], ["file", "File", "group_vars/all/vault.yml"], ["ip", "Address", "10.0.1.11"]];
  const fills = store.get("fill", {});
  function renderFill() {
    $("#cheat-fill").replaceChildren(...FILL.map(([key, label, example]) => h("label.fill", null, label, h("input", {
      type: "text", value: fills[key] || "", placeholder: example, spellcheck: "false", autocapitalize: "off",
      oninput: (e) => { const v = e.target.value.trim().replace(/[^\w.:/@*-]/g, ""); if (v) fills[key] = v; else delete fills[key]; store.set("fill", fills); renderCheats(); }
    }))));
  }
  function renderCheats() {
    const q = $("#cheat-q").value.trim().toLowerCase();
    const out = $("#cheat-out");
    out.replaceChildren();
    const groups = new Map();
    for (const [cmd, what, group, where] of Q.cheats) {
      if (q && !(cmd + " " + what + " " + group).toLowerCase().includes(q)) continue;
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push([cmd, what, where]);
    }
    if (!groups.size) { out.append(h("p.muted", null, "No match. Try a word such as vault, limit, facts or galaxy.")); return; }
    for (const [group, rows] of groups) {
      out.append(h("h3.group", null, group), h("ul.cheats", null, rows.map(([cmd, what, where]) => {
        const parts = cmd.split(/(<[a-z-]+>)/).filter(Boolean).map((p) => { const m = /^<([a-z-]+)>$/.exec(p); return !m ? { text: p } : fills[m[1]] ? { text: fills[m[1]], filled: true } : { text: p, hole: true }; });
        const full = parts.map((p) => p.text).join("");
        return h("li", null, h("div", null, h("code", null, parts.map((p) => (p.filled ? h("span.filled", null, p.text) : p.hole ? h("span.hole", null, p.text) : p.text))), h("span.muted", null, what)),
          h("div.cheat-actions", null, where ? h("button.copy", { type: "button", title: where === "any" ? "Run it in the playground" : `Run it in the scenario "${scenarioTitle[where]}"`, onclick: () => { history.replaceState(null, "", "#path"); show(); need("play").then(() => window.AQPlayground.prefill(cmd, where), () => {}); } }, "Try")
            : h("a.copy.lab", { href: Q.repo + "#quick-start", title: "Needs a real machine: run it in the course lab" }, "Lab"), copyButton(full)));
      })));
    }
  }

  // --- page guides -------------------------------------------------------------------

  const GUIDES_CLOSED = ["playground", "path", "doctor", "xray"];
  function renderGuides() {
    const state = store.get("guides", {});
    document.querySelectorAll(".guide-slot").forEach((slot) => {
      const key = slot.dataset.guide;
      const g = Q.guides[key];
      const box = h("details.guide", { open: state[key] ?? !GUIDES_CLOSED.includes(key) }, h("summary", null, "How to use this"),
        h("div.guide-body", null, h("p", null, ...rich(g.what)), h("div.guide-cols", null,
          h("div", null, h("h3", null, "How to use it"), h("ol", null, g.steps.map((t) => h("li", null, ...rich(t))))),
          h("div", null, h("h3", null, "What it is for"), h("ul", null, g.uses.map((t) => h("li", null, ...rich(t)))), h("h3", null, "Tips"), h("ul", null, g.tips.map((t) => h("li", null, ...rich(t))))))));
      let shown = box.open;
      box.addEventListener("toggle", () => { if (box.open === shown) return; shown = box.open; store.set("guides", { ...store.get("guides", {}), [key]: shown }); });
      slot.replaceChildren(box);
    });
  }

  // --- command palette (Ctrl+K, Cmd+K or /) ------------------------------------------------

  const palette = $("#palette");
  const paletteInput = $("#palette-input");
  const paletteList = $("#palette-list");
  let items = [];
  let active = 0;
  const go = (hash, then) => () => { location.hash = hash; show(); if (then) then(); };
  const ACTIONS = [
    { label: "Playground: fix a broken fleet", kind: "Section", run: go("path", () => scrollToEl($(".playground"))) },
    { label: "What happens when you run ansible-playbook", kind: "Section", run: go("path", () => scrollToEl($(".flow-block"))) },
    { label: "Your path", kind: "Section", run: go("path", () => scrollToEl($("#path-title"))) },
    { label: "Exam: random questions from every level", kind: "Quiz", run: go("quiz", () => { $("#quiz-level").value = "exam"; renderQuiz(); }) },
    { label: "Playbook X-ray", kind: "Section", run: go("xray") },
    { label: "Fix: troubleshoot an error", kind: "Section", run: go("doctor", () => $("#doctor-q").focus()) },
    { label: "Cheat sheet", kind: "Section", run: go("cheats", () => $("#cheat-q").focus()) },
    { label: "How a play runs", kind: "Section", run: go("arch") },
    ...Q.levels.map((lv) => ({ label: `${lv.id} · ${lv.title}`, hint: lv.topic, kind: "Level", run: go("path", () => { const el = document.getElementById("level-" + lv.id); el.open = true; scrollToEl(el); }) })),
    ...Q.levels.map((lv) => ({ label: `Quiz: ${lv.id} · ${lv.topic}`, kind: "Quiz", run: go("quiz", () => { $("#quiz-level").value = lv.id; renderQuiz(); }) })),
    ...SCN.map((s) => ({ label: `Playground: ${s.title}`, hint: s.group + " " + s.error, kind: "Practice", run: () => { location.hash = "play/" + s.id; } })),
    ...Q.doctor.map((d) => ({ label: `Troubleshoot: ${d.title}`, hint: d.error, kind: "Reference", run: () => { location.hash = "fix/" + d.id; } }))
  ];
  function renderPalette() {
    const ws = paletteInput.value.toLowerCase().split(/\s+/).filter(Boolean);
    items = ACTIONS.filter((a) => { const t = `${a.label} ${a.hint || ""} ${a.kind}`.toLowerCase(); return ws.every((w) => t.includes(w)); }).slice(0, 8);
    active = Math.min(active, Math.max(0, items.length - 1));
    paletteList.replaceChildren(...items.map((a, i) => h("li", { role: "option", id: "pal-" + i, "aria-selected": String(i === active), onclick: () => choose(i), onmousemove: () => { if (active !== i) { active = i; renderPalette(); } } },
      h("span.pal-label", null, a.label), h("span.pal-kind", null, a.kind))));
    if (!items.length) paletteList.append(h("li.muted", null, "Nothing matches. Try a word such as vault, handler or sudo."));
    paletteInput.setAttribute("aria-activedescendant", items.length ? "pal-" + active : "");
  }
  // The palette grows out of the search button and shrinks back into it. One spring, in
  // percent because springs settle to within half a unit, drives --p from 0 to 1; the CSS
  // turns it into scale, opacity, blur and the dimmed page.
  const paletteButton = $("#palette-open");
  const reveal = springy(() => palette.style.setProperty("--p", (reveal.at / 100).toFixed(3)), 0.3);
  // On phones it is a sheet instead: it rises from the bottom edge and leaves the same way, and
  // can be dragged down or flicked away by its grip. The dimming follows its position.
  const phone = matchMedia("(max-width: 720px)");
  let sheet = false;
  const offscreen = () => palette.offsetHeight + 24;
  const rise = springy(() => {
    palette.style.setProperty("--y", `${rise.at}px`);
    palette.style.setProperty("--p", Math.max(0, 1 - rise.at / offscreen()).toFixed(3));
  }, 0.35);
  function openPalette() {
    if (!palette.open) {
      needAll().catch(() => {});
      paletteInput.value = "";
      active = 0;
      renderPalette();
      sheet = phone.matches;
      palette.classList.toggle("sheet", sheet);
      reveal.jump(0);
      palette.showModal();
      paletteInput.focus();
      if (sheet) rise.jump(offscreen());
      else {
        // From the button when it is on screen; opened by keyboard without it, from the top centre.
        const from = paletteButton.getBoundingClientRect();
        const shown = from.width > 0 && from.bottom > 0;
        palette.style.setProperty("--ox", `${shown ? from.left + from.width / 2 - palette.offsetLeft : palette.offsetWidth / 2}px`);
        palette.style.setProperty("--oy", `${shown ? from.top + from.height / 2 - palette.offsetTop : 0}px`);
      }
    }
    if (sheet) rise.go(0); else reveal.go(100);
  }
  const closePalette = (velocity = 0) => {
    if (sheet) rise.go(offscreen(), { velocity: Math.max(velocity, 0), rest: () => palette.close() });
    else reveal.go(0, { rest: () => palette.close() });
  };
  drag(palette.querySelector(".palette-grip"), "clientY", {
    start: () => { rise.set(rise.at); return rise.at; },
    move: (want) => { rise.set(want < 0 ? -resist(-want, palette.offsetHeight) : want); return rise.at; },
    release: (velocity) => {
      if (coast(rise.at, velocity) > palette.offsetHeight / 2) closePalette(velocity);
      else rise.go(0, { velocity, damping: Math.abs(velocity) > 300 ? 0.8 : 1 });
    },
  });
  function choose(i) { const a = items[i]; if (!a) return; palette.close(); a.run(); }
  paletteInput.addEventListener("input", () => { active = 0; renderPalette(); });
  paletteInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (items.length) active = (active + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length;
      renderPalette();
      const el = document.getElementById("pal-" + active);
      if (el) el.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") { e.preventDefault(); choose(active); }
  });
  // Only a click outside the panel closes it: a press that starts in the input and ends
  // elsewhere in the panel also reaches the dialog itself.
  palette.addEventListener("click", (e) => {
    const r = palette.getBoundingClientRect();
    if (e.target === palette && (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right)) closePalette();
  });
  palette.addEventListener("cancel", (e) => { e.preventDefault(); closePalette(); });
  palette.addEventListener("close", () => reveal.jump(0));
  $("#palette-open").addEventListener("click", openPalette);
  if (/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) $("#palette-key").textContent = "⌘K";
  document.addEventListener("keydown", (e) => {
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement.tagName);
    if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey)) { e.preventDefault(); openPalette(); }
    else if (e.key === "/" && !typing) { e.preventDefault(); openPalette(); }
  });

  // --- playground: the divider between the terminal and the side panel --------------

  // The divider between the terminal and the panel on wide screens: drag it, flick it to one of
  // three widths, use the arrow keys, Home and End, or double-click or press Enter to reset.
  // The terminal's share of the width is remembered; it springs in pixels, which settle finely.
  function playgroundSplit() {
    const body = $(".pg-body");
    const split = $(".pg-split");
    const DEFAULT = 72, SNAPS = [DEFAULT, 82, 58];
    const width = () => body.getBoundingClientRect().width;
    // The terminal stays readable (420px) and the panel keeps 240px beside the 16px divider.
    const range = () => [420 * 100 / width(), 100 - (16 + 240) * 100 / width()];
    const within = (share) => { const [lo, hi] = range(); return Math.min(hi, Math.max(lo, share)); };
    let share = store.get("split", DEFAULT);
    const px = springy(() => body.style.setProperty("--term", `${(px.at / width() * 100).toFixed(3)}%`), 0.35);
    const settle = (to, options) => {
      share = within(to);
      store.set("split", share);
      split.setAttribute("aria-valuenow", String(Math.round(share)));
      px.go(share * width() / 100, options);
    };
    const fit = () => {
      if (!width()) return;
      const [lo, hi] = range();
      split.setAttribute("aria-valuemin", String(Math.round(lo)));
      split.setAttribute("aria-valuemax", String(Math.round(hi)));
      split.setAttribute("aria-valuenow", String(Math.round(within(share))));
      px.jump(within(share) * width() / 100);
    };

    drag(split, "clientX", {
      start: () => { px.set(px.at); split.classList.add("held"); return px.at; },
      move: (want) => {
        const [lo, hi] = range().map((p) => p * width() / 100);
        px.set(want < lo ? lo - resist(lo - want, 200) : want > hi ? hi + resist(want - hi, 200) : want);
        return px.at;
      },
      release: (velocity) => {
        split.classList.remove("held");
        // A flick goes to the width it is heading for; a slow release stays where it is,
        // unless it is within 24px of one of the widths.
        const heading = coast(px.at, velocity);
        const snap = SNAPS.map((p) => within(p) * width() / 100).reduce((a, b) => (Math.abs(b - heading) < Math.abs(a - heading) ? b : a));
        const flick = Math.abs(velocity) > 300;
        const to = flick || Math.abs(snap - heading) <= 24 ? snap : px.at;
        settle(to / width() * 100, { velocity, damping: flick ? 0.8 : 1 });
      },
    });
    split.addEventListener("dblclick", () => settle(DEFAULT));
    split.addEventListener("keydown", (e) => {
      const step = e.shiftKey ? 10 : 2;
      const to = { ArrowLeft: share - step, ArrowRight: share + step, Home: range()[0], End: range()[1], Enter: DEFAULT }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      settle(to);
    });
    fit();
    onWidth(body, fit);
  }
  playgroundSplit();

  // --- init -------------------------------------------------------------------------

  $("#quiz-level").append(h("option", { value: "exam" }, `Exam: ${EXAM_SIZE} random questions from every level`));
  for (const lv of Q.levels) $("#quiz-level").append(h("option", { value: lv.id }, quizLabel(lv)));
  $("#quiz-level").value = "00";
  $("#quiz-level").addEventListener("change", renderQuiz);
  $("#quiz-again").addEventListener("click", () => { renderQuiz(); $("#quiz-list").scrollIntoView({ block: "start" }); });
  $("#xray-pick").append(
    h("button", { type: "button", role: "tab", "aria-selected": "true", onclick: (e) => { selectSeg(e); editPasted(); } }, "Paste your playbook"),
    h("button", { type: "button", role: "tab", "aria-selected": "false", onclick: (e) => { selectSeg(e); $("#xray-input").value = Q.xrayExample; explainPasted(); } }, "Example with problems"));
  function selectSeg(e) { document.querySelectorAll("#xray-pick button").forEach((b) => b.setAttribute("aria-selected", String(b === e.currentTarget))); }
  $("#xray-go").addEventListener("click", explainPasted);
  $("#xray-edit-btn").addEventListener("click", editPasted);
  for (const id of ["#xray-clear", "#xray-clear-2"]) $(id).addEventListener("click", clearPasted);
  $("#xray-input").addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) explainPasted(); });
  $("#xray-example").addEventListener("click", () => { $("#xray-input").value = Q.xrayExample; explainPasted(); });
  $("#doctor-q").addEventListener("input", () => renderHits(false));
  // The home page's "Something broken?" box hands the pasted error to Troubleshoot,
  // which opens the answer only when the match is strong.
  const doorGo = go("doctor", () => { $("#doctor-q").value = $("#door-q").value; $("#doctor-q").focus(); renderHits(true); });
  $("#door-go").addEventListener("click", doorGo);
  $("#door-q").addEventListener("keydown", (e) => { if (e.key === "Enter") doorGo(); });
  // A one-line box drops line breaks and joins the words around them; keep them apart.
  $("#door-q").addEventListener("paste", (e) => {
    const text = e.clipboardData ? e.clipboardData.getData("text") : "";
    if (!/[\r\n]/.test(text)) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setRangeText(text.replace(/\s*[\r\n]+\s*/g, " ").trim(), el.selectionStart, el.selectionEnd, "end");
  });
  $("#cheat-q").addEventListener("input", renderCheats);
  $("#forget").addEventListener("click", forgetEverything);
  $("#cheat-fill-box").open = matchMedia("(min-width: 721px)").matches || Object.keys(fills).length > 0;

  // Shared with engage.js, playground.js and architecture.js.
  window.AQUI = { h, rich, practise, copyLink, store };

  // The first screen, in one pass, so the hero, stats, scoreboard and path appear together.
  signature();
  heroData();
  renderGuides();
  window.AQEngage.render();
  renderFlow();
  renderPath();
  renderDoctorList();
  renderFill();
  show();

  // Everything else loads while the reader looks at the first screen.
  (window.requestIdleCallback || ((fn) => setTimeout(fn, 200)))(() => {
    if (!$("#cheat-out").firstChild) renderCheats();
    needAll().catch(() => {});
    quizBank().then(() => { if (!$("#quiz-list").firstChild) renderQuiz(); }, () => {});
  });
})();
