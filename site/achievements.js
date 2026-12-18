"use strict";
// Achievements: five rare badges, each in bronze, silver and gold, earned across all ten tracks.
// Nothing is sent anywhere. They are worked out from the progress each track already keeps in
// this browser (levels done, incidents solved, on-call shifts, the activity log), plus four small
// notes of our own under "nimbus:": which exams were passed with 100%, how many levels each track
// has, which unlocks have already been announced, and which track was studied last (so the home
// page can offer the way back). Clearing a track's progress clears its notes; an achievement only
// ever shows what the stored progress still proves. The progress picture is drawn in this browser
// and handed to the learner; it holds counts only, no name, and goes nowhere by itself.
(() => {
  const TOTAL_INCIDENTS = 556; // every incident in the ten simulators (the home page shows the same number)
  const TRACKS = 10;
  const TIERS = ["Bronze", "Silver", "Gold"];
  const ACHIEVEMENTS = [
    { id: "bug-catcher", name: "Bug Catcher", goals: [50, 200, TOTAL_INCIDENTS], of: (s) => s.incidents, say: (n) => `${n} incidents solved` },
    { id: "clean-run", name: "Clean Run", goals: [1, 5, TRACKS], of: (s) => s.exams, say: (n) => `100% in Exam mode on ${n} ${n === 1 ? "track" : "tracks"}` },
    { id: "pager-hero", name: "Pager Hero", goals: [25, 75, 150], of: (s) => s.shifts, say: (n) => `${n} on-call shifts finished` },
    { id: "uptime", name: "Uptime", goals: [30, 100, 365], of: (s) => s.streak, say: (n) => `${n} days in a row` },
    { id: "zero-to-on-call", name: "Zero to On-call", goals: [1, 5, TRACKS], of: (s) => s.tracks, say: (n) => `${n} ${n === 1 ? "track" : "tracks"} finished` },
  ];

  const read = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode */ } };
  const list = (value) => (Array.isArray(value) ? value : []);
  // Our own notes are kept only while they hold something; an empty one is removed, not stored.
  const keep = (key, value) => { if (Object.keys(value).length) write(key, value); else try { Storage.prototype.removeItem.call(localStorage, key); } catch { /* storage blocked */ } };
  // This page's track: its place in the address, e.g. "kubernetes" (empty on the home page).
  const here = location.pathname.split("/").filter((part) => part && !part.endsWith(".html")).pop() || "";
  // A track's own storage keys end in one of these, after its prefix ("kq:", "dq-docker:"...).
  const PROGRESS = /^(.+:)(done|pg-solved|solved|shifts|log|quiz)$/;

  // The longest run of consecutive days in a set of "YYYY-MM-DD" dates.
  const longestRun = (dates) => {
    const days = [...dates].map((d) => Math.round(Date.parse(d + "T00:00:00Z") / 86400000)).filter(Number.isFinite).sort((a, b) => a - b);
    let best = 0, run = 0;
    days.forEach((day, i) => { run = i && day === days[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run); });
    return best;
  };
  function stats() {
    const prefixes = new Set();
    try { for (const key of Object.keys(localStorage)) { const m = PROGRESS.exec(key); if (m && !m[1].startsWith("nimbus:")) prefixes.add(m[1]); } } catch { /* storage blocked */ }
    const levels = read("nimbus:levels", {}), days = new Set();
    const s = { incidents: 0, shifts: 0, tracks: 0, levels: 0, exams: list(read("nimbus:exams", [])).length, streak: 0 };
    for (const p of prefixes) {
      s.incidents += new Set([...list(read(p + "pg-solved", [])), ...list(read(p + "solved", []))]).size;
      s.shifts += Number(read(p + "shifts", {})?.count) || 0;
      const done = new Set(list(read(p + "done", []))).size;
      s.levels += done;
      if (levels[p] > 0 && done >= levels[p]) s.tracks++;
      for (const day of Object.keys(read(p + "log", {}) || {})) days.add(day);
    }
    s.streak = longestRun(days);
    return s;
  }
  const tierOf = (a, s) => a.goals.filter((goal) => a.of(s) >= goal).length; // 0 (not earned) to 3 (gold)

  // --- what the page shows -------------------------------------------------------------
  const el = (tag, cls, text) => { const node = document.createElement(tag); if (cls) node.className = cls; if (text) node.textContent = text; return node; };
  const picture = (a, tier, size) => {
    const img = el("img");
    img.src = `achievements/${a.id}-${tier}.svg`;
    img.alt = "";
    img.width = size;
    img.height = Math.round(size * 134 / 128);
    return img;
  };
  // One card at the bottom of the page: an unlock, or the details of a badge that was pressed.
  const card = el("div", "ach-card");
  card.setAttribute("role", "status");
  card.hidden = true;
  let hide = 0;
  const waiting = [];
  const show = (a, tier, s, unlocked) => {
    const next = a.goals[tier];
    const text = el("div");
    text.append(el("strong", null, unlocked ? "Achievement unlocked" : `${a.name} · ${TIERS[tier - 1]}`), el("span", null, unlocked ? `${a.name} · ${TIERS[tier - 1]}` : a.say(a.of(s))),
      el("small", null, unlocked ? a.say(a.goals[tier - 1]) : next ? `${TIERS[tier]} at ${next}` : "The highest tier"));
    card.replaceChildren(picture(a, tier, 64), text);
    card.hidden = false;
    card.classList.remove("leaving");
    clearTimeout(hide);
    hide = setTimeout(() => {
      card.classList.add("leaving");
      setTimeout(() => { card.hidden = true; if (waiting.length) show(...waiting.shift()); }, 300);
    }, unlocked ? 6500 : 4500);
  };

  // The shelf: only what has been earned, and how many there are to find.
  const shelf = el("div", "ach-shelf");
  const draw = (s) => {
    const earned = ACHIEVEMENTS.map((a) => [a, tierOf(a, s)]).filter(([, tier]) => tier);
    const buttons = earned.map(([a, tier]) => {
      const button = el("button", "ach-badge");
      button.type = "button";
      button.setAttribute("aria-label", `${a.name}, ${TIERS[tier - 1]}: ${a.say(a.of(s))}`);
      button.append(picture(a, tier, 44));
      button.addEventListener("click", () => show(a, tier, s, false));
      return button;
    });
    const share = el("button", "ach-share", "Share progress");
    share.type = "button";
    share.hidden = !(s.levels || s.incidents);
    share.addEventListener("click", () => hand(s, earned).catch(() => {}));
    shelf.replaceChildren(...buttons, el("span", "ach-count", earned.length ? `${earned.length} of ${ACHIEVEMENTS.length} achievements` : `${ACHIEVEMENTS.length} achievements to discover`), share);
  };

  // --- a picture of the progress, to keep or post ----------------------------------------
  // Drawn here, on a canvas: Nimbus, the counts and the badges earned. No name, nothing sent.
  const W = 1200, H = 630;
  const image = (src) => new Promise((done, fail) => { const img = new Image(); img.onload = () => done(img); img.onerror = fail; img.src = src; });
  const paint = async (s, earned) => {
    const canvas = el("canvas");
    canvas.width = W;
    canvas.height = H;
    const c = canvas.getContext("2d");
    const night = c.createLinearGradient(0, 0, W, H);
    night.addColorStop(0, "#0c0c10");
    night.addColorStop(1, "#1b1b2b");
    c.fillStyle = night;
    c.fillRect(0, 0, W, H);
    const badges = (await Promise.all(earned.map(([a, tier]) => image(`achievements/${a.id}-${tier}.svg`).catch(() => null)))).filter(Boolean);
    const down = badges.length ? 0 : 64; // with no badges yet, the rest sits in the middle
    // Nimbus, from the same outlines the page draws it with.
    const model = document.querySelector("svg.nimbus.coloured") || window.Nimbus?.create({ watch: false, coloured: true }).el;
    const outline = (cls) => new Path2D(model?.querySelector(cls)?.getAttribute("d") || "");
    const skin = c.createLinearGradient(8, 0, 58, 0);
    skin.addColorStop(0, "#2997ff");
    skin.addColorStop(1, "#bd5bd8");
    c.save();
    c.translate(86, 150 + down);
    c.scale(5.6, 5.6);
    c.translate(-4, -14);
    c.fillStyle = skin;
    c.strokeStyle = skin;
    c.fill(outline(".nimbus-tail"));
    c.fill(outline(".nimbus-crest"));
    for (const [x, y, r, p] of [[17, 37, 6.1, 2.5], [42.5, 33, 10.1, 3.7]]) {
      for (const [fill, dx, dy, size] of [["#f3f5ff", 0, 0, r], ["#1a4fa8", 0.3, 0.2, p * 1.58 + 0.35], ["#2a7df0", 0.3, 0.2, p * 1.58], ["#07122a", 0.3, 0.2, p * 0.98], ["#fff", -r * 0.28, -r * 0.34, r * 0.2]]) {
        c.fillStyle = fill;
        c.beginPath();
        c.arc(x + dx, y + dy, size, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.lineWidth = 5;
    c.lineJoin = "round";
    c.stroke(outline(".nimbus-loop"));
    // The soft light along the top of the loop, which also shows where it crosses itself.
    c.translate(-0.7, -1);
    c.lineWidth = 1.1;
    c.strokeStyle = "rgba(255, 255, 255, .38)";
    c.stroke(outline(".nimbus-loop"));
    c.restore();
    // The words.
    const font = (weight, size) => `${weight} ${size}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;
    c.fillStyle = "#f5f5f7";
    c.font = font(700, 56);
    c.fillText("I\u2019m learning DevOps", 470, 214 + down);
    c.fillText("with Nimbus", 470, 282 + down);
    const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    const facts = [s.tracks && `${s.tracks} of ${TRACKS} tracks finished`, s.levels && count(s.levels, "level done", "levels done"), s.incidents && count(s.incidents, "incident fixed", "incidents fixed")].filter(Boolean);
    c.fillStyle = "#a1a1a6";
    c.font = font(500, 28);
    facts.slice(0, 3).forEach((fact, i) => c.fillText(fact, 470, 342 + down + i * 40));
    badges.forEach((badge, i) => c.drawImage(badge, 86 + i * 118, 440, 100, Math.round(100 * 134 / 128)));
    const home = new URL(here ? "../" : "./", location.href);
    c.fillStyle = "#6e6e73";
    c.font = font(500, 24);
    c.textAlign = "right";
    c.fillText(`Free at ${home.host}${home.pathname.replace(/\/$/, "")}`, W - 60, H - 48);
    return new Promise((done) => canvas.toBlob(done, "image/png"));
  };
  // Hand it over: the phone's own share sheet where there is one, a download otherwise.
  const hand = async (s, earned) => {
    const blob = await paint(s, earned);
    if (!blob) return;
    const file = new File([blob], "nimbus-progress.png", { type: "image/png" });
    if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) return navigator.share({ files: [file] });
    const link = el("a");
    link.href = URL.createObjectURL(blob);
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  // Announce a tier once: the first time the progress proves it.
  const check = () => {
    const s = stats(), seen = read("nimbus:seen", {});
    let changed = false;
    for (const a of ACHIEVEMENTS) {
      const tier = tierOf(a, s);
      if (tier > (seen[a.id] || 0)) { seen[a.id] = tier; changed = true; waiting.push([a, tier, s, true]); }
      // Progress that was cleared takes its note with it: nothing is remembered that is no longer earned.
      else if (tier < (seen[a.id] || 0)) { if (tier) seen[a.id] = tier; else delete seen[a.id]; changed = true; }
    }
    if (changed) keep("nimbus:seen", seen);
    if (waiting.length && card.hidden) show(...waiting.shift());
    draw(s);
  };

  // --- keeping count -----------------------------------------------------------------------
  // The track's own code writes its progress; watching those writes tells us this track's prefix
  // (to note how many levels it has) and when to count again.
  let soon = 0;
  const recount = () => { clearTimeout(soon); soon = setTimeout(check, 400); };
  const { setItem, removeItem } = Storage.prototype;
  Storage.prototype.setItem = function (key, value) {
    setItem.call(this, key, value);
    const m = this === localStorage && PROGRESS.exec(String(key));
    if (!m) return;
    const total = window.TRACK?.levels?.length;
    if (total) { const levels = read("nimbus:levels", {}); if (levels[m[1]] !== total) { levels[m[1]] = total; setItem.call(localStorage, "nimbus:levels", JSON.stringify(levels)); } }
    if (read("nimbus:last", "") !== m[1]) setItem.call(localStorage, "nimbus:last", JSON.stringify(m[1]));
    recount();
  };
  // Clearing a track's progress also clears what we noted about it.
  Storage.prototype.removeItem = function (key) {
    removeItem.call(this, key);
    const m = this === localStorage && PROGRESS.exec(String(key));
    if (!m) return;
    const levels = read("nimbus:levels", {});
    if (m[1] in levels) { delete levels[m[1]]; keep("nimbus:levels", levels); }
    keep("nimbus:exams", list(read("nimbus:exams", [])).filter((track) => track !== here));
    if (read("nimbus:last", "") === m[1]) removeItem.call(localStorage, "nimbus:last");
    recount();
  };
  addEventListener("storage", recount); // progress made in another tab

  // Where the shelf goes: on the score card of a track, under the numbers on the home page.
  const settle = () => {
    const home = document.querySelector(".hero .stats");
    const score = document.querySelector("#engage .eng-score")?.closest(".eng-card");
    const place = score || home;
    if (!place) return;
    if (score && shelf.parentNode !== score) score.append(shelf);
    else if (!score && shelf.previousElementSibling !== home) home.after(shelf);
  };
  const engage = document.getElementById("engage");
  if (engage) new MutationObserver(settle).observe(engage, { childList: true, subtree: true });
  document.body.append(card);
  settle();
  check();

  window.Achievements = Object.freeze({
    // Called by the quiz when an Exam is finished with every answer right.
    examPassed() {
      if (!here) return;
      write("nimbus:exams", [...new Set([...list(read("nimbus:exams", [])), here])]);
      recount();
    },
  });
})();
