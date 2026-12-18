"use strict";
// The small touches of Nimbus (nimbus.js) on a track's pages. A light in the track's colour
// travels round the header's loop without end (nimbus.css); it makes one green lap when progress
// is saved in this browser, and circles faster while part of the page is still loading. In the track's colour: one in the
// search box that reads along and worries when nothing
// matches; one on the score card that jumps when points go up; one on a small card that says what to do next when a level is ticked off; and a tick from every Nimbus in
// view when something is copied; a back arrow on the logo; and an incident picker above the terminal. It only looks for its places on the page, so each site's own
// code does not need to know it is there.
(() => {
  const { create, approveAll } = window.Nimbus;
  const { still } = window.Fluid;
  const NS = "http://www.w3.org/2000/svg";
  const LOOP = "M24.60 40.81L31.33 27.40A12.5 12.5 0 1 1 33.58 41.76L23.07 31.05A8.5 8.5 0 1 0 24.60 40.81Z";

  // The header's loop, drawn inline so a light can travel along it.
  const mark = document.querySelector(".top .brand-hub .mark, .top .brand .mark");
  if (mark) {
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("class", "mark loop-mark");
    svg.setAttribute("viewBox", "5 17 54 32");
    svg.setAttribute("aria-hidden", "true");
    const path = (cls) => {
      const el = document.createElementNS(NS, "path");
      el.setAttribute("class", cls);
      el.setAttribute("d", LOOP);
      el.setAttribute("pathLength", "100");
      return el;
    };
    const light = path("loop-mark-light");
    svg.append(path("loop-mark-ink"), light);
    mark.replaceWith(svg);

    const AROUND = [{ strokeDashoffset: 0 }, { strokeDashoffset: -100 }];
    let circling = null, lapping = null;
    const lap = (saved) => {
      if (still() || circling || lapping) return;
      light.classList.toggle("saved", saved);
      lapping = light.animate(AROUND, { duration: 1100, easing: "cubic-bezier(.45, 0, .25, 1)" });
      lapping.finished.catch(() => {}).then(() => { lapping = null; light.classList.remove("saved"); });
    };

    // Saved: a write to this site's storage that changes something, after the first moments of
    // the visit (when the page restores and stamps its own state). Several writes make one lap.
    const write = Storage.prototype.setItem;
    const quietUntil = performance.now() + 1500;
    let soon = 0;
    Storage.prototype.setItem = function (key, value) {
      const before = this.getItem(key);
      write.call(this, key, value);
      if (this === localStorage && before !== String(value) && performance.now() > quietUntil) {
        clearTimeout(soon);
        soon = setTimeout(() => lap(true), 200);
      }
    };

    // Loading: scripts the page adds later. A light circles while any is still on its way (after a
    // moment, so a quick load does not flash), then finishes its lap when the last one arrives.
    let pending = 0, wait = 0;
    const arrived = () => {
      if (--pending) return;
      clearTimeout(wait);
      if (!circling) return;
      circling.cancel();
      circling = null;
      lap(false);
    };
    new MutationObserver((changes) => {
      for (const change of changes) for (const node of change.addedNodes) {
        if (!(node instanceof HTMLScriptElement) || !node.src) continue;
        pending++;
        node.addEventListener("load", arrived, { once: true });
        node.addEventListener("error", arrived, { once: true });
        if (pending === 1) wait = setTimeout(() => {
          if (!pending || still()) return;
          lapping?.cancel();
          light.classList.remove("saved");
          circling = light.animate(AROUND, { duration: 900, iterations: Infinity });
        }, 150);
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
  }
  // The search box: it reads along (nimbus.js does that for every text field) and worries when
  // the list says nothing matches.
  const input = document.getElementById("palette-input"), results = document.getElementById("palette-list");
  if (input && results) {
    const seeker = create({ watch: false, coloured: true });
    input.before(seeker.el);
    new MutationObserver(() => {
      if (results.querySelector(".pal-empty")) seeker.feel("wrong", { lasting: true }); else seeker.relax();
    }).observe(results, { childList: true });
    input.addEventListener("input", () => {
      const box = input.getBoundingClientRect();
      seeker.lookAt(box.left + Math.min(box.width - 24, 70 + input.value.length * 9), box.top + box.height / 2);
    });
  }

  // The score card: it sits on the card and jumps when this visit's points go up.
  const engage = document.getElementById("engage");
  if (engage) {
    const fan = create({ coloured: true });
    let last = null;
    const settle = () => {
      const score = engage.querySelector(".eng-score");
      const card = score?.closest(".eng-card");
      if (!card) return;
      card.classList.add("eng-score-card");
      if (fan.el.parentNode !== card) card.prepend(fan.el);
      const points = parseInt(score.firstChild?.textContent, 10);
      if (Number.isFinite(points)) {
        if (last !== null && points > last) { fan.feel("right"); fan.jump(); fan.say(`+${points - last} points!`, { ms: 2500 }); }
        last = points;
      }
    };
    new MutationObserver(settle).observe(engage, { childList: true, subtree: true });
    settle();
  }

  // A level ticked off: a small card at the foot of the page, with Nimbus on it, says what to do
  // next. It stays out of the way of an achievement being announced in the same place.
  const next = document.createElement("div");
  next.className = "nimbus-next";
  next.setAttribute("role", "status");
  next.hidden = true;
  const guide = create({ watch: false, coloured: true }), words = document.createElement("span"), go = document.createElement("a");
  go.href = "#quiz";
  go.textContent = "Take the quiz";
  next.append(guide.el, words, go);
  document.body.append(next);
  let leave = 0;
  const dismiss = () => { clearTimeout(leave); next.hidden = true; };
  go.addEventListener("click", dismiss);
  const save = Storage.prototype.setItem;
  const count = (json) => { try { const list = JSON.parse(json); return Array.isArray(list) ? list.length : 0; } catch { return 0; } };
  Storage.prototype.setItem = function (key, value) {
    const before = this === localStorage && /:done$/.test(String(key)) ? count(this.getItem(key)) : -1;
    save.call(this, key, value);
    const done = count(value);
    if (before < 0 || done <= before || document.querySelector(".ach-card:not([hidden])")) return;
    const all = done >= window.TRACK?.levels?.length;
    words.textContent = all ? "Every level done. Keep sharp with an on-call shift." : "Level done. Next, prove it.";
    go.hidden = all;
    next.hidden = false;
    guide.hop();
    clearTimeout(leave);
    leave = setTimeout(dismiss, 6000);
  };

  // The Fix side of the Learn / Fix switch wears the track's colour: the one its text and links
  // use, or its bright one where that is black or missing. The label is white or near-black,
  // whichever reads better on it. Worked out again when the theme changes.
  const toggle = document.querySelector(".switch");
  if (toggle) {
    const probe = document.createElement("canvas").getContext("2d");
    const rgb = (colour) => { probe.clearRect(0, 0, 1, 1); probe.fillStyle = "#000"; probe.fillStyle = colour; probe.fillRect(0, 0, 1, 1); return [...probe.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const light = ([r, g, b]) => [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
    const dress = () => {
      const look = getComputedStyle(document.documentElement), named = (name) => look.getPropertyValue(name).trim();
      const deep = named("--accent"), bright = named("--accent-fill"), [r, g, b] = deep ? rgb(deep) : [0, 0, 0];
      const grey = !deep || Math.max(r, g, b) - Math.min(r, g, b) < 24; // black, white or grey is not a topic colour
      const chip = grey && bright ? bright : deep || bright;
      if (!chip) return;
      const l = light(rgb(chip));
      toggle.style.setProperty("--fix-chip", chip);
      toggle.style.setProperty("--fix-label", (1.05) / (l + 0.05) >= (l + 0.05) / 0.06 ? "#fff" : "#1d1d1f");
    };
    dress();
    matchMedia("(prefers-color-scheme: dark)").addEventListener("change", dress);
  }

  // The way back to the home page is the logo; an arrow before it says so.
  const hub = document.querySelector(".top .brand-hub");
  if (hub && !hub.querySelector(".brand-back")) {
    const back = document.createElement("span");
    back.className = "brand-back";
    back.setAttribute("aria-hidden", "true");
    back.textContent = "‹";
    hub.prepend(back);
    if (!hub.getAttribute("aria-label")) hub.setAttribute("aria-label", "Back to all DevOps Nimbus tracks");
  }

  // The incidents of the playground are listed well above the terminal. A picker right above the
  // terminal does the same job without the scroll: choose an incident, or step to the one before
  // or after. It only presses the page's own incident buttons, so the two can never disagree.
  const body = document.querySelector(".pg-body");
  if (body) {
    const row = document.createElement("div");
    row.className = "pg-pick";
    const label = document.createElement("label"), select = document.createElement("select");
    label.textContent = "Incident";
    select.id = "pg-pick";
    label.htmlFor = select.id;
    const step = (text, name) => { const button = document.createElement("button"); button.type = "button"; button.textContent = text; button.setAttribute("aria-label", name); return button; };
    const prev = step("‹", "Previous incident"), next = step("›", "Next incident");
    row.append(label, select, prev, next);
    let chips = [], names = "";
    const isCurrent = (chip) => chip.matches('[aria-pressed="true"], [aria-current]');
    const name = (chip) => chip.textContent.replace(/\s+/g, " ").trim();
    const sync = () => {
      chips = [...document.querySelectorAll(".pg-scn")];
      if (!chips.length) return;
      if (!row.isConnected) body.before(row);
      const now = chips.map(name).join("|");
      if (now !== names) { // the list itself changed (first drawn, or an incident was solved): draw it again
        names = now;
        const groups = new Map();
        chips.forEach((chip, i) => {
          const title = chip.closest(".pg-group")?.querySelector(".pg-group-name")?.firstChild?.textContent.trim() || "Incidents";
          if (!groups.has(title)) groups.set(title, Object.assign(document.createElement("optgroup"), { label: title }));
          groups.get(title).append(Object.assign(document.createElement("option"), { value: String(i), textContent: name(chip) }));
        });
        select.replaceChildren(...groups.values());
      }
      const at = chips.findIndex(isCurrent);
      if (at >= 0) select.value = String(at);
      prev.disabled = at <= 0;
      next.disabled = at < 0 || at >= chips.length - 1;
    };
    // Choosing from here keeps the view where it is. Some tracks move the page to an incident
    // when it is chosen (right for their own list, far above); for the moment after a choice
    // made here, that move is not carried out.
    let holding = 0;
    for (const [owner, method] of [[Element.prototype, "scrollIntoView"], [window, "scrollTo"], [window, "scroll"], [window, "scrollBy"]]) {
      const real = owner[method];
      owner[method] = function (...args) { if (performance.now() < holding && this !== row) return undefined; return real.apply(this, args); };
    }
    const go = (i) => {
      const chip = chips[i];
      if (!chip) return;
      const top = row.getBoundingClientRect().top;
      holding = performance.now() + 900;
      chip.click();
      // The picker itself stays put on the screen: whatever shifts it in the frames that follow (a
      // jump the browser makes to a link's target, text above it growing or shrinking) is undone.
      const settle = () => { const moved = row.getBoundingClientRect().top - top; if (Math.abs(moved) > 0.5) document.documentElement.scrollTop += moved; if (performance.now() < holding) requestAnimationFrame(settle); else sync(); };
      requestAnimationFrame(settle);
      sync();
    };
    select.addEventListener("change", () => go(Number(select.value)));
    prev.addEventListener("click", () => go(Number(select.value) - 1));
    next.addEventListener("click", () => go(Number(select.value) + 1));
    let soon = 0;
    new MutationObserver(() => { clearTimeout(soon); soon = setTimeout(sync, 60); }).observe(body.parentElement || document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-pressed", "aria-current"] });
    sync();
  }

  // Copying through the clipboard API fires no copy event, so a successful write is announced here.
  const clipboard = navigator.clipboard;
  if (clipboard?.writeText) {
    const write = clipboard.writeText.bind(clipboard);
    clipboard.writeText = (text) => write(text).then((done) => { approveAll(); return done; });
  }

  // Each stage heading on the Path opens with what the stage teaches, in a quieter tone beside
  // its name. Done again whenever the track redraws its levels.
  const levels = document.getElementById("levels"), notes = window.TRACK?.stageNotes;
  if (levels && notes) {
    const dress = () => {
      for (const heading of levels.querySelectorAll(":scope > h3")) {
        const note = notes[heading.textContent];
        if (!note) continue;
        const about = document.createElement("span");
        about.className = "stage-about";
        about.textContent = note;
        heading.append(". ", about);
      }
    };
    dress();
    new MutationObserver(dress).observe(levels, { childList: true });
  }

  // A Fix search with no answer of its own: say which other track has one, when Ask's data knows it.
  const fixTab = document.querySelector("#tab-doctor, #tab-fix");
  const searchBox = document.querySelector("#doctor-q, #fix-q");
  if (fixTab && searchBox) {
    let pending = 0;
    const offer = async () => {
      const none = [...fixTab.querySelectorAll("h3, .doctor-none-head")].find((head) => head.textContent.startsWith("No exact answer for this error yet") && !head.parentElement.querySelector(".elsewhere"));
      if (!none || !window.NimbusElsewhere) return;
      const asked = searchBox.value, ticket = ++pending;
      const found = await window.NimbusElsewhere(asked);
      if (ticket !== pending || !found.length || !none.isConnected || none.parentElement.querySelector(".elsewhere")) return;
      const box = document.createElement("div");
      box.className = "elsewhere";
      const say = document.createElement("p");
      say.textContent = found.length > 1 ? "Other tracks have these:" : `The ${found[0].track} track has this one:`;
      box.append(say, ...found.map(({ title, track, href }) => {
        const link = document.createElement("a");
        link.href = href;
        link.textContent = found.length > 1 ? `${title} \u00b7 ${track} \u203a` : `${title} \u203a`;
        return link;
      }));
      none.after(box);
    };
    let wait = 0;
    new MutationObserver(() => { clearTimeout(wait); wait = setTimeout(offer, 250); }).observe(fixTab, { childList: true, subtree: true });
  }
})();
