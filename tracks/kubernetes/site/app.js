// DevOps Nimbus Kubernetes companion site. No dependencies, no network requests.
"use strict";

(function () {
  const Q = window.TRACK;
  const { route, fromLink, find, clues } = window.KQRef;
  const { spring, resist, coast, drag, still } = window.Fluid;
  const $ = (sel) => document.querySelector(sel);
  // Scroll an element into view, without animation for those who prefer reduced motion.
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
  function rich(text) {
    return text.split(/(`[^`]+`)/).map((part) =>
      part.startsWith("`") ? h("code", null, part.slice(1, -1)) : part);
  }

  const store = {
    get(key, fallback) {
      try { return JSON.parse(localStorage.getItem("kq:" + key)) ?? fallback; } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem("kq:" + key, JSON.stringify(value)); } catch { /* private mode */ }
    }
  };

  // Everything the site keeps lives under "kq:" in this browser; one click removes it.
  function forgetEverything() {
    if (!confirm("Clear your progress, quiz scores and saved names from this browser?")) return;
    try { for (const k of Object.keys(localStorage)) if (k.startsWith("kq:")) localStorage.removeItem(k); } catch { /* storage blocked */ }
    location.reload();
  }

  // --- features that load after the first screen -----------------------------

  // The first screen needs only data.js, reference.js, engage.js and this file. The
  // rest loads in the background once it is drawn, or at once when someone asks for
  // it; whatever calls into one of these modules waits for need() first.
  const LAZY = { quiz: ["quiz-bank.js"], xray: ["xray-explain.js"], arch: ["architecture.js"], play: ["playground.js"] };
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
  const scenarioTitles = () => Object.fromEntries(Q.scenarios.map((x) => [x.id, x.title]));

  // Open a scenario in the playground, from anywhere on the site.
  function practise(id) { location.hash = "path"; show(); need("play").then(() => window.KQPlayground.load(id), () => {}); }

  const levelUrl = (lv) => `${Q.repo}/labs/${lv.slug}`;
  document.querySelectorAll("[data-repo]").forEach((a) => { a.href = Q.repo + a.dataset.repo; });
  $("#cta-start").href = Q.repo + "#installation";
  $("#cta-codespaces").href = "https://codespaces.new/SandeepKomal/kubernetes-k8s?quickstart=1";

  // --- tabs ----------------------------------------------------------------

  const tabs = ["path", "quiz", "xray", "doctor", "cheats", "arch"];
  const scenarioIds = () => Q.scenarios.map((s) => s.id);
  const FIX_TAB = $(".sw.fix").hash.slice(1);
  let current = null;
  function show() {
    const { tab } = route(location.hash, Q.doctor, []);
    if (tab === "quiz" && !$("#quiz-list").firstChild) renderQuiz();
    if (tab === "cheats" && !$("#cheat-out").firstChild) renderCheats();
    if (tab === "xray") need("xray").catch(() => {});
    if (tab === "arch") need("arch").catch(() => {});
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
    document.querySelectorAll(".subnav a").forEach((a) => {
      if (a.dataset.tab === tab) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    modeSwitch.follow(mode);
    underline.follow($(".subnav a[aria-current]"));
  }
  // Open the scenario or Troubleshoot entry a deep link names, if any. Code
  // that opens a scenario itself has already loaded it when hashchange fires.
  function openLinked(arriving) {
    const { tab, scenario, fix } = route(location.hash, Q.doctor, scenarioIds());
    if (scenario) need("play").then(() => { if (arriving || scenario !== window.KQPlayground.current()) window.KQPlayground.load(scenario); }, () => {});
    if (fix >= 0) renderDoctor(fix);
    // An error in the link is looked up as if it were pasted, then dropped from the address
    // bar and the history so it is not kept or shared by accident.
    const { error } = fromLink(location.hash);
    if (tab === FIX_TAB && error !== null) {
      history.replaceState(null, "", "#" + FIX_TAB);
      $("#doctor-q").value = error;
      lookUpError();
    }
  }
  // A full URL for a deep link, for the Copy link buttons.
  const linkTo = (hash) => location.href.split("#")[0] + "#" + hash;

  // A new page starts at the top. Code that switches tab itself (the
  // palette) calls show() first and scrolls where it wants.
  window.addEventListener("hashchange", () => {
    const before = current;
    show();
    if (current !== before) window.scrollTo(0, 0);
    openLinked();
  });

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
      }
    });
    measure();
    onWidth(box, measure);
    return {
      follow(next) {
        const first = x.to === null;
        mode = next;
        if (first) x.jump(at(mode));
        else if (x.to !== at(mode)) x.go(at(mode));
      }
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
      }
    };
  }

  const modeSwitch = segmented();
  const underline = tabUnderline();

  // --- path ----------------------------------------------------------------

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
        box.append(h("h3.stage", { id: "stage-" + stage.toLowerCase().replace(/\s+/g, "-") }, stage), list);
      }
      const isDone = done.has(lv.id);
      list.append(h("li.level" + (isDone ? ".done" : ""), { id: "lv-" + lv.id },
        h("input", {
          type: "checkbox", checked: isDone, "aria-label": `Mark level ${lv.id} complete`,
          onchange: (e) => {
            if (e.target.checked) done.add(lv.id); else done.delete(lv.id);
            store.set("done", [...done]);
            if (e.target.checked) window.KQEngage.active();
            renderPath();
          }
        }),
        h("span.num", null, lv.id),
        h("span.what", null,
          h("a", { href: levelUrl(lv) }, lv.title),
          h("span.topic", null, lv.topic)),
        h("span.actions", null,
          h("a.small", { href: "#quiz", onclick: () => { $("#quiz-level").value = lv.id; renderQuiz(); } },
            lv.id in quizScores() ? `Quiz ${quizScores()[lv.id]}%` : "Quiz"),
          h("code.cmd", null, `./nimbus start ${Number(lv.id)}`))
      ));
    }
    renderStages(done);
    const n = done.size;
    $("#bar-fill").style.width = (n / Q.levels.length * 100) + "%";
    $("#bar").setAttribute("aria-valuenow", String(n));
    $("#bar-text").textContent = `${n} of ${Q.levels.length} levels complete`;
  }

  function renderStages(done) {
    const stages = [];
    for (const lv of Q.levels) {
      let st = stages.find((x) => x.name === lv.stage);
      if (!st) stages.push(st = { name: lv.stage, levels: [] });
      st.levels.push(lv);
    }
    $("#stages").replaceChildren(...stages.map((st, i) => {
      const n = st.levels.filter((l) => done.has(l.id)).length;
      const pct = Math.round(n / st.levels.length * 100);
      const ring = h("span.ring", { "aria-hidden": "true" });
      ring.style.setProperty("--p", pct);
      return h("a.stage-card" + (n === st.levels.length ? ".complete" : ""), {
        role: "listitem", href: "#stage-" + st.name.toLowerCase().replace(/\s+/g, "-"),
        onclick: (e) => {
          e.preventDefault();
          scrollToEl(document.getElementById("stage-" + st.name.toLowerCase().replace(/\s+/g, "-")));
        }
      }, ring, h("span.stage-num", null, `Stage ${i + 1}`), h("strong", null, st.name),
        h("span.muted", null, `${n} of ${st.levels.length} levels`));
    }));
  }

  // --- request flow ----------------------------------------------------------

  let flowTimer = null;

  function selectFlow(i) {
    const steps = document.querySelectorAll("#flow .step");
    steps.forEach((el, j) => {
      el.classList.toggle("on", j === i);
      el.classList.toggle("past", j < i);
      el.querySelector("button").setAttribute("aria-pressed", String(j === i));
    });
    const step = Q.flow[i];
    $("#flow-detail").replaceChildren(
      h("p.tag", null, `Step ${i + 1} of ${Q.flow.length} · ${step.role}`),
      h("h3", null, step.name),
      h("p", null, ...rich(step.text)),
      h("pre", null, h("code", null, step.try)));
  }

  function stopFlow() {
    clearInterval(flowTimer);
    flowTimer = null;
    $("#flow-play").textContent = "Play the flow";
  }

  function playFlow() {
    if (flowTimer) { stopFlow(); return; }
    let i = 0;
    selectFlow(i);
    $("#flow-play").textContent = "Pause";
    flowTimer = setInterval(() => {
      i++;
      if (i >= Q.flow.length) { stopFlow(); return; }
      selectFlow(i);
    }, 2600);
  }

  function renderFlow() {
    $("#flow").replaceChildren(...Q.flow.map((step, i) => h("li.step", null,
      h("button", { type: "button", "aria-pressed": "false", onclick: () => { stopFlow(); selectFlow(i); } },
        h("span.dot", { "aria-hidden": "true" }, String(i + 1)),
        h("span.step-name", null, step.name),
        h("span.step-role", null, step.role)))));
    $("#flow-play").addEventListener("click", playFlow);
    selectFlow(0);
  }

  // --- quiz ----------------------------------------------------------------

  const EXAM_SIZE = 20;

  // Every question for a level: the starters in data.js plus the bank.
  function questionsFor(id) {
    const bank = (window.TRACK_QUIZ_BANK || {})[id] || [];
    return [...(Q.quiz[id] || []), ...bank].map((item) => ({ ...item, level: id }));
  }

  function shuffle(list) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function quizScores() { return store.get("quiz", {}); }

  // The question bank loads after the first screen; the levels list is there from the start.
  const quizLabel = (lv) => `${lv.id} · ${lv.topic}` + (window.TRACK_QUIZ_BANK ? ` (${questionsFor(lv.id).length} questions)` : "");
  const quizBank = () => need("quiz").then(() => {
    for (const o of $("#quiz-level").options) { const lv = Q.levels.find((l) => l.id === o.value); if (lv) o.textContent = quizLabel(lv); }
  });
  function renderQuiz() {
    if (!window.TRACK_QUIZ_BANK) { quizBank().then(renderQuiz, () => {}); return; }
    const mode = $("#quiz-level").value;
    const exam = mode === "exam";
    const lv = Q.levels.find((l) => l.id === mode);
    const items = exam
      ? shuffle(Q.levels.flatMap((l) => questionsFor(l.id))).slice(0, EXAM_SIZE)
      : questionsFor(mode);
    const out = $("#quiz-list");
    out.replaceChildren();
    let answered = 0;
    let correct = 0;

    const score = h("div.score", { "aria-live": "polite" });
    const bar = h("span.fill");
    const updateScore = () => {
      score.replaceChildren(
        h("span", null, h("strong", null, `${correct}`), ` correct of ${answered} answered · ${items.length} questions`),
        h("span.meter", { role: "progressbar", "aria-label": "Answered", "aria-valuemin": "0", "aria-valuemax": String(items.length), "aria-valuenow": String(answered) }, bar));
      bar.style.width = (answered / items.length * 100) + "%";
      if (answered === items.length) {
        const pct = Math.round(correct / items.length * 100);
        if (!exam) {
          const all = quizScores();
          all[mode] = Math.max(all[mode] || 0, pct);
          store.set("quiz", all);
          window.KQEngage.active();
          renderPath();
        }
        score.append(h("p.result", null,
          h("strong", null, `${pct}%. `),
          pct === 100 ? "Perfect score." : pct >= 75 ? "Strong. Review the explanations you missed." : "Read the explanations, then practise the level and try again.",
          " ", h("button.linkish", { type: "button", onclick: renderQuiz }, exam ? "New exam" : "Try again")));
      }
    };

    items.forEach((item, qi) => {
      const fb = h("p.feedback", { "aria-live": "polite" });
      const opts = h("div.options", { role: "group", "aria-label": `Question ${qi + 1}` });
      // Show the options in a new order each time, so position gives nothing away.
      shuffle(item.options.map((text, index) => ({ text, index }))).forEach((opt) => {
        opts.append(h("button.opt", {
          type: "button",
          "data-right": opt.index === item.answer ? "1" : null,
          onclick: (e) => {
            const right = opt.index === item.answer;
            opts.querySelectorAll("button").forEach((b) => {
              b.disabled = true;
              if (b.dataset.right) b.classList.add("right");
            });
            if (!right) e.currentTarget.classList.add("wrong");
            fb.replaceChildren(h("strong", null, right ? "Correct. " : "Not quite. "), ...rich(item.why));
            fb.className = "feedback " + (right ? "ok" : "bad");
            answered++;
            if (right) correct++;
            updateScore();
          }
        }, ...rich(opt.text)));
      });
      const from = exam ? Q.levels.find((l) => l.id === item.level) : null;
      out.append(h("div.card.question", null,
        from ? h("p.tag", null, `Level ${from.id} · ${from.topic}`) : null,
        h("h3", null, `${qi + 1}. `, ...rich(item.q)), opts, fb));
    });
    out.prepend(score);
    updateScore();
    if (lv) out.append(h("p.note", null, "Practise it: ", h("a", { href: levelUrl(lv) }, `Level ${lv.id} · ${lv.title}`)));
  }

  // --- YAML X-ray ----------------------------------------------------------

  // rows: [{line, note, level, warns}]. Blank lines stay visible but inert.
  // On narrow screens the note sits under the picked line; elsewhere beside the code.
  const narrow = () => window.matchMedia("(max-width: 860px)").matches;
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

  function renderXrayLines(rows) {
    const lines = $("#xray-lines");
    placeNote(null);
    lines.replaceChildren();
    rows.forEach(({ line, note, level, warns }, i) => {
      if (!note) { lines.append(h("li", null, h("span.line.blank", null, line || " "))); return; }
      const flag = warns && warns.length ? "warn" : level === "unknown" ? "unknown" : "";
      lines.append(h("li", null, h("button.line" + (flag ? "." + flag : ""), {
        type: "button",
        onclick: (e) => {
          lines.querySelectorAll(".line").forEach((b) => b.classList.remove("on"));
          e.currentTarget.classList.add("on");
          placeNote(e.currentTarget.parentElement);
          $("#xray-note").replaceChildren(h("pre", null, h("code", null, line.trim())), h("p", null, ...rich(note)),
            ...(warns || []).map((w) => h("p.xray-warn", null, w)),
            h("p.muted", null, `Line ${i + 1} of ${rows.length}`));
        }
      }, line)));
    });
    $("#xray-note").replaceChildren(h("p.muted", null, rows.length ? "Select any line to see what it does." : "Paste a manifest and choose Explain."));
  }

  function renderXray(index) {
    document.querySelectorAll("#xray-pick button").forEach((b) => b.setAttribute("aria-selected", String(Number(b.dataset.index) === index)));
    const paste = index === Q.xray.length;
    $("#xray-paste").hidden = !paste;
    if (paste) {
      showPasted();
      return;
    }
    $("#xray-view").hidden = false;
    renderXrayLines(Q.xray[index].lines.map(([line, note]) => ({ line, note })));
  }

  // Paste mode has two states: editing the YAML, and reading its explanation.
  let pasted = null;
  function showPasted() {
    $("#xray-edit").hidden = !!pasted;
    $("#xray-result").hidden = !pasted;
    $("#xray-view").hidden = !pasted;
    renderXrayLines(pasted ? pasted.lines : []);
    if (!pasted) return;
    const rows = pasted.lines;
    const warned = rows.filter((r) => r.warns && r.warns.length).length;
    const unknown = rows.filter((r) => r.level === "unknown").length;
    const summary = [`${rows.filter((r) => r.note).length} lines explained`];
    if (warned) summary.push(`${warned} worth a second look`);
    if (unknown) summary.push(`${unknown} not in the dictionary`);
    $("#xray-summary").textContent = summary.join(" · ");
    // Missing settings, folded so the code stays near the top.
    $("#xray-review").replaceChildren(...(pasted.review.length
      ? [h("details.xray-missing", null, h("summary", null, `${pasted.review.length} missing setting${pasted.review.length === 1 ? "" : "s"} worth a look`),
        h("ul.xray-review", null, pasted.review.map((n) => h("li", null, n))))] : []));
    const first = $("#xray-lines .line.warn") || $("#xray-lines button.line");
    if (first && !narrow()) first.click();
  }
  function explainPasted() {
    const text = $("#xray-input").value;
    const error = $("#xray-error");
    const fail = (msg) => { error.textContent = msg; error.hidden = false; };
    if (!text.trim()) return fail("Paste a manifest first, or choose Load an example.");
    if (!window.KQExplain) return void need("xray").then(explainPasted, () => fail("The X-ray could not load. Reload the page and try again."));
    const res = window.KQExplain.explain(text);
    if (res.error) return fail(res.error);
    error.hidden = true;
    pasted = res;
    showPasted();
    scrollToEl($("#xray-paste"));
  }
  function editPasted() {
    pasted = null;
    showPasted();
    $("#xray-input").focus();
  }
  function clearPasted() {
    $("#xray-input").value = "";
    $("#xray-error").hidden = true;
    editPasted();
  }

  // --- troubleshooting reference ---------------------------------------------

  // Without a search, every entry in its group. With one, only the entries
  // the search can stand behind; when there is none it says so, with at most
  // a few related entries that share rarer words, never as the answer.
  let shownFix = -1;
  let matches = [];
  const doctorGroup = (name, indexes) => h("div.doctor-group", null,
    h("div.doctor-group-name", null, name, h("span.doctor-group-count", null, String(indexes.length))),
    h("div.doctor-group-items", null, indexes.map((i) => h("button.chip", {
      type: "button", "data-index": i, "aria-pressed": String(i === shownFix), onclick: () => renderDoctor(i)
    }, Q.doctor[i].status))));
  function renderDoctorList() {
    const q = $("#doctor-q").value.trim();
    const { strong, related } = find(q, Q.doctor);
    matches = strong;
    const index = new Map(Q.doctor.map((d, i) => [d.status, i]));
    const groups = !q ? Q.doctorGroups.map(([name, statuses]) => doctorGroup(name, statuses.map((s) => index.get(s))))
      : strong.length ? [doctorGroup("Best matches", strong)]
        : related.length ? [doctorGroup("Related, may not apply", related)] : [];
    const none = Boolean(q) && !strong.length;
    $("#doctor-list").replaceChildren(...groups);
    $("#doctor-list").hidden = !groups.length;
    $("#doctor-none").hidden = !none;
    // An answer shown for an earlier search must not sit under a new one it does not answer.
    if (none && shownFix >= 0) {
      shownFix = -1;
      $("#doctor-out").replaceChildren();
      history.replaceState(null, "", "#doctor");
    }
  }

  // A pasted error opens its entry only when the search is sure of it; otherwise the list says why not.
  function lookUpError() {
    renderDoctorList();
    if (matches.length) renderDoctor(matches[0]); else $("#doctor-q").focus();
  }

  function renderDoctor(index) {
    const d = Q.doctor[index];
    shownFix = index;
    document.querySelectorAll("#doctor-list button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.index) === index)));
    const lv = Q.levels.find((l) => l.id === d.level);
    // Each entry has its own link, so it can be shared or bookmarked.
    history.replaceState(null, "", "#fix/" + d.id);
    const titles = scenarioTitles();
    const section = (title, ...body) => [h("h4", null, title), ...body];
    const pasted = $("#doctor-q").value, seen = clues(pasted);
    // Other known problems in the same paste, each with where it first appears.
    const also = matches.filter((i) => i !== index);
    const at = (i) => { const where = Q.doctor[i].match.map((m) => pasted.toLowerCase().indexOf(m.replace(/^[!~]/, "").split(/[&*]/)[0].trim().toLowerCase())).filter((n) => n >= 0); return where.length ? Math.min(...where) : Infinity; };
    $("#doctor-out").replaceChildren(h("article.card.problem", null,
      h("div.fix-head", null, h("h3", null, d.status),
        copyButton(linkTo("fix/" + d.id), { label: "Copy link", name: "Copy a link to this problem", failed: "Use the address bar" })),
      // What the pasted text itself shows, before the general entry.
      ...(seen.length || also.length ? section("What your paste shows",
        also.length ? h("p.also", null, `${also.length + 1} known problems, in the order they appear. They may be related, but one does not prove the other: `,
          ...[index, ...also].sort((a, b) => at(a) - at(b)).flatMap((i, n) => [n ? " \u00b7 " : "", i === index ? h("strong", null, Q.doctor[i].status) : h("a", { href: "#fix/" + Q.doctor[i].id, onclick: (e) => { e.preventDefault(); renderDoctor(i); } }, Q.doctor[i].status)])) : null,
        seen.length ? h("ul.clues", null, seen.map((clue) => h("li", null, ...rich(clue)))) : null) : []),
      ...section("Error or output", h("pre.fix-error", null, h("code", null, d.error))),
      ...section("What it means", h("p", null, ...rich(d.meaning))),
      // Each cause carries its own check and its own fix, so nothing has to be matched up.
      ...section("Possible causes, most likely first. The check under each one confirms or rules it out.", h("ol.causes", null, d.causes.map((c) => h("li.cause", null,
        h("p.cause-why", null, ...rich(c.why)),
        h("div.cause-label.cause-label-row", null, h("span", null, "Check"),
          copyButton(c.check.join("\n"), { name: "Copy the check commands" })),
        h("pre.cause-check", null, h("code", null, c.check.join("\n"))),
        h("div.cause-label", null, "Fix"),
        h("p.cause-fix", null, ...rich(c.fix)))))),
      ...section("Prevent it", h("ul", null, d.prevent.map((t) => h("li", null, ...rich(t))))),
      // Fixing is the way in; the point is to learn it, so every entry ends in practice.
      h("div.learn-it", null,
        ...section("Now learn it",
          ...(d.scenarios.length ? [
            h("p", null, "Break this yourself in a safe playground and fix it. Doing it once is what makes you recognise it next time."),
            h("div.doctor-practise", null, d.scenarios.filter((id) => titles[id]).map((id) => h("a.chip", { href: "#play/" + id }, titles[id])))
          ] : [
            h("p", null, "Paste the manifest into YAML X-ray: it explains each line and marks the fields it does not know."),
            h("div.doctor-practise", null, h("a.chip", { href: "#xray" }, "Open YAML X-ray"))
          ]),
          h("p.note", null, "Then the level that teaches it, on a real cluster: ", h("a", { href: levelUrl(lv) }, `Level ${lv.id} · ${lv.title}`))))));
    scrollToEl($("#doctor-out"));
  }

  // --- cheat sheet ---------------------------------------------------------

  // Copies text, or what a function returns when clicked, and says so for a moment.
  function copyButton(text, { label = "Copy", name = "Copy command", failed = "Select it" } = {}) {
    return h("button.copy", {
      type: "button", "aria-label": name,
      onclick: async (e) => {
        const b = e.currentTarget;
        try { await navigator.clipboard.writeText(typeof text === "function" ? text() : text); b.textContent = "Copied"; } catch { b.textContent = failed; }
        setTimeout(() => { b.textContent = label; }, 1200);
      }
    }, label);
  }

  // Placeholders the reader can fill in once for every command.
  const FILL = [
    { key: "namespace", label: "Namespace", tags: ["ns", "namespace"], example: "kitchen" },
    { key: "pod", label: "Pod", tags: ["pod"], example: "menu-7d9f-x2k7l" },
    { key: "deployment", label: "Deployment", tags: ["d"], example: "menu" },
    { key: "container", label: "Container", tags: ["container"], example: "web" },
    { key: "service", label: "Service", tags: ["svc", "service"], example: "menu-svc" },
    { key: "app", label: "App label", tags: ["app"], example: "menu" },
    { key: "node", label: "Node", tags: ["node"], example: "worker-1" },
    { key: "image", label: "Image", tags: ["image"], example: "nginx:1.27" }
  ];
  const fills = store.get("fill", {});

  // Split a command into text and placeholder parts, filling in what we know.
  function fillParts(cmd) {
    return cmd.split(/(<[a-z-]+>)/).filter(Boolean).map((part) => {
      const m = /^<([a-z-]+)>$/.exec(part);
      if (!m) return { text: part };
      const f = FILL.find((x) => x.tags.includes(m[1]));
      const value = f && fills[f.key];
      return value ? { text: value, filled: true } : { text: part, hole: true };
    });
  }

  function renderFill() {
    $("#cheat-fill").replaceChildren(...FILL.map((f) => h("label.fill", null, f.label,
      h("input", {
        type: "text", value: fills[f.key] || "", placeholder: f.example, spellcheck: "false", autocapitalize: "off",
        oninput: (e) => {
          const v = e.target.value.trim().replace(/[^\w.:/@-]/g, "");
          if (v) fills[f.key] = v; else delete fills[f.key];
          store.set("fill", fills);
          renderCheats();
        }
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
    if (!groups.size) { out.append(h("p.muted", null, "No match. Try a resource name like pod, node or secret.")); return; }
    const titles = scenarioTitles();
    for (const [group, rows] of groups) {
      out.append(h("h3.group", null, group), h("ul.cheats", null, rows.map(([cmd, what, where]) => {
        const parts = fillParts(cmd);
        const full = parts.map((p) => p.text).join("");
        const code = h("code", null, parts.map((p) => p.filled ? h("span.filled", null, p.text) : p.hole ? h("span.hole", null, p.text) : p.text));
        // Where tells which scenario a command needs ("any" for whichever is open);
        // without one it needs a real cluster, which the free local lab provides.
        const actions = h("div.cheat-actions", null,
          where ? h("button.copy", {
            type: "button", title: where === "any" ? "Run it in the playground" : `Run it in the playground scenario "${titles[where]}"`,
            onclick: () => { location.hash = "path"; show(); need("play").then(() => window.KQPlayground.prefill(full, where), () => {}); }
          }, "Try") : h("a.copy.lab", {
            href: Q.repo + "#installation", title: "Needs a real cluster: run it in the free local lab (./nimbus up)"
          }, "Lab"),
          copyButton(full));
        return h("li", null, h("div", null, code, h("span.muted", null, what)), actions);
      })));
    }
  }

  // --- page guides -------------------------------------------------------------

  // Each page explains itself: what it is, how to use it, what it is for.
  // Open on the inner pages, closed on the busy landing page and on the
  // reference, which people open to look something up; whatever the
  // reader chooses afterwards is remembered per page.
  const GUIDES_CLOSED_BY_DEFAULT = ["playground", "path", "doctor", "xray"];
  function renderGuides() {
    const state = store.get("guides", {});
    document.querySelectorAll(".guide-slot").forEach((slot) => {
      const key = slot.dataset.guide;
      const g = Q.guides[key];
      if (!g) return;
      const box = h("details.guide", { open: state[key] ?? !GUIDES_CLOSED_BY_DEFAULT.includes(key) },
        h("summary", null, "How to use this"),
        h("div.guide-body", null,
          h("p", null, ...rich(g.what)),
          h("div.guide-cols", null,
            h("div", null, h("h3", null, "How to use it"), h("ol", null, g.steps.map((t) => h("li", null, ...rich(t))))),
            h("div", null,
              h("h3", null, "What it is for"), h("ul", null, g.uses.map((t) => h("li", null, ...rich(t)))),
              h("h3", null, "Tips"), h("ul", null, g.tips.map((t) => h("li", null, ...rich(t))))))));
      // Browsers also fire "toggle" for a guide that starts open; save real changes only.
      let shown = box.open;
      box.addEventListener("toggle", () => {
        if (box.open === shown) return;
        shown = box.open;
        store.set("guides", { ...store.get("guides", {}), [key]: shown });
      });
      slot.replaceChildren(box);
    });
  }

  // --- playground split ----------------------------------------------------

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
      }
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

  // --- init ----------------------------------------------------------------

  $("#quiz-level").append(h("option", { value: "exam" }, `Exam: ${EXAM_SIZE} random questions from every level`));
  for (const lv of Q.levels) $("#quiz-level").append(h("option", { value: lv.id }, quizLabel(lv)));
  $("#quiz-level").value = "00";
  $("#quiz-level").addEventListener("change", renderQuiz);
  $("#quiz-again").addEventListener("click", () => { renderQuiz(); $("#quiz-list").scrollIntoView({ block: "start" }); });
  // Pasting your own manifest comes first; the annotated examples follow.
  $("#xray-pick").append(h("button", { type: "button", role: "tab", "data-index": Q.xray.length, onclick: () => { renderXray(Q.xray.length); if (!pasted) $("#xray-input").focus(); } }, "Paste your YAML"));
  Q.xray.forEach((m, i) => $("#xray-pick").append(h("button", { type: "button", role: "tab", "data-index": i, onclick: () => renderXray(i) }, m.name)));
  $("#xray-go").addEventListener("click", explainPasted);
  $("#xray-edit-btn").addEventListener("click", editPasted);
  for (const id of ["#xray-clear", "#xray-clear-2"]) $(id).addEventListener("click", clearPasted);
  $("#xray-input").addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) explainPasted(); });
  $("#xray-example").addEventListener("click", () => {
    $("#xray-input").value = Q.xrayExample;
    explainPasted();
  });
  $("#forget").addEventListener("click", forgetEverything);
  $("#doctor-list").before(h("div.doctor-none", { id: "doctor-none", hidden: true, role: "status" },
    h("h3", null, "No exact answer for this error yet"),
    h("p.muted", null, "Search with the key line of the error, the one that says what failed, without names, times or IDs. Or try a status (Pending) or an object (hpa, pvc).")));
  renderDoctorList();
  $("#doctor-q").addEventListener("input", renderDoctorList);
  $("#doctor-q").addEventListener("keydown", (e) => { if (e.key === "Enter" && matches.length) renderDoctor(matches[0]); });
  // The home page's "Something broken?" box hands the pasted error to Troubleshoot.
  const doorGo = () => {
    $("#doctor-q").value = $("#door-q").value;
    goTab("doctor", lookUpError);
  };
  $("#door-go").addEventListener("click", doorGo);
  $("#door-q").addEventListener("keydown", (e) => { if (e.key === "Enter") doorGo(); });
  $("#pg-goal").after(copyButton(() => linkTo("play/" + (window.KQPlayground ? window.KQPlayground.current() : Q.scenarios[0].id)),
    { label: "Copy link", name: "Copy a link to this scenario", failed: "Use the address bar" }));
  $("#cheat-q").addEventListener("input", renderCheats);
  playgroundSplit();
  renderFill();
  // Open on wide screens, or whenever names are already filled in.
  $("#cheat-fill-box").open = window.matchMedia("(min-width: 721px)").matches || Object.keys(fills).length > 0;

  // --- command palette (Ctrl+K, Cmd+K or /) --------------------------------

  const palette = $("#palette");
  const paletteInput = $("#palette-input");
  const paletteList = $("#palette-list");
  let paletteItems = [];
  let paletteActive = 0;

  function goTab(tab, then) {
    location.hash = tab;
    show();
    if (then) then();
  }
  const ACTIONS = [
    { label: "Playground: fix a broken Pod", kind: "Section", run: () => goTab("path", () => { $("#pg-input").focus(); $(".playground").scrollIntoView(); }) },
    { label: "What happens on kubectl apply", kind: "Section", run: () => goTab("path", () => $(".flow-block").scrollIntoView()) },
    { label: "Your path", kind: "Section", run: () => goTab("path", () => $("#path-title").scrollIntoView()) },
    { label: "Exam: random questions from every level", kind: "Quiz", run: () => goTab("quiz", () => { $("#quiz-level").value = "exam"; renderQuiz(); }) },
    { label: "YAML X-ray", kind: "Section", run: () => goTab("xray") },
    { label: "Fix: troubleshoot an error", kind: "Section", run: () => goTab("doctor") },
    { label: "Cheat sheet", kind: "Section", run: () => goTab("cheats", () => $("#cheat-q").focus()) },
    { label: "Kubernetes architecture: every component explained", kind: "Section", run: () => goTab("arch") },
    ...Q.levels.map((lv) => ({ label: `${lv.id} · ${lv.title}`, hint: lv.topic, kind: "Level", run: () => window.open(levelUrl(lv), "_blank", "noopener") })),
    ...Q.levels.map((lv) => ({ label: `Quiz: ${lv.id} · ${lv.topic}`, kind: "Quiz", run: () => goTab("quiz", () => { $("#quiz-level").value = lv.id; renderQuiz(); }) })),
    ...Q.doctor.map((d) => ({ label: `Troubleshoot: ${d.status}`, kind: "Reference", run: () => { location.hash = "fix/" + d.id; } }))
  ];

  function renderPalette() {
    const words = paletteInput.value.toLowerCase().split(/\s+/).filter(Boolean);
    const scenarios = Q.scenarios.map((sc) => ({
      label: `Playground: ${sc.title}`, kind: "Practice", run: () => goTab("path", () => need("play").then(() => window.KQPlayground.load(sc.id), () => {}))
    }));
    paletteItems = [...ACTIONS, ...scenarios].filter((a) => {
      const text = `${a.label} ${a.hint || ""} ${a.kind}`.toLowerCase();
      return words.every((w) => text.includes(w));
    }).slice(0, 8);
    paletteActive = Math.min(paletteActive, Math.max(0, paletteItems.length - 1));
    paletteList.replaceChildren(...paletteItems.map((a, i) => h("li", {
      role: "option", id: "pal-" + i, "aria-selected": String(i === paletteActive),
      onclick: () => choose(i), onmousemove: () => { if (paletteActive !== i) { paletteActive = i; renderPalette(); } }
    }, h("span.pal-label", null, a.label), h("span.pal-kind", null, a.kind))));
    if (!paletteItems.length) paletteList.append(h("li.pal-empty", null, "Nothing matches. Try a topic such as probes or rbac."));
    paletteInput.setAttribute("aria-activedescendant", paletteItems.length ? "pal-" + paletteActive : "");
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
      paletteActive = 0;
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
    }
  });
  function choose(i) {
    const action = paletteItems[i];
    if (!action) return;
    palette.close();
    action.run();
  }
  paletteInput.addEventListener("input", () => { paletteActive = 0; renderPalette(); });
  paletteInput.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const n = paletteItems.length;
      if (n) paletteActive = (paletteActive + (e.key === "ArrowDown" ? 1 : n - 1)) % n;
      renderPalette();
      $("#pal-" + paletteActive)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(paletteActive);
    }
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
    if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      openPalette();
    } else if (e.key === "/" && !typing) {
      e.preventDefault();
      openPalette();
    }
  });

  // Shared with engage.js and architecture.js.
  window.KQUI = { h, rich, practise };

  // The first screen, in one pass, so the flow, scoreboard and path appear together.
  renderGuides();
  window.KQEngage.render();
  renderFlow();
  renderPath();
  renderXray(Q.xray.length);
  show();
  openLinked(true); // a #play/<id> link waits for the playground, a #fix/<id> link opens now

  // Everything else loads while the reader looks at the first screen.
  (window.requestIdleCallback || ((fn) => setTimeout(fn, 200)))(() => {
    if (!$("#cheat-out").firstChild) renderCheats();
    needAll().catch(() => {});
    quizBank().then(() => { if (!$("#quiz-list").firstChild) renderQuiz(); }, () => {});
  });
})();
