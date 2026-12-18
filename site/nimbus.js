"use strict";
// Nimbus, the DevOps Nimbus character shared by every page: the loop of the logo with an eye in
// each loop. A page makes one with Nimbus.create() and decides where it goes: { coloured: true }
// gives it a body in the page's theme colour (see nimbus.css). This file gives it life. It is alert while someone is using the page: its eyes
// follow the pointer (unless created with { watch: false }), glance the way the page scrolls, read
// along while something is typed and blink at a click. After a quiet while it grows drowsy,
// then naps, and wakes gently; at night it is a little sleepier, in the morning brighter.
// Poke it and it giggles; keep poking and it gets dizzy. A coloured Nimbus carries a chameleon's
// cues: a colour shift along the loop, fine scales, a small crest and a coiled tail. Like a chameleon, its eyes sometimes
// wander off on their own, a blink closes each eye like a ring, a new colour flows along the loop
// (recolour) and it can catch a bug with a flick of its tongue (catchBug). Moods: right (the
// pupils become ticks, or stars on a streak), wrong (a thoughtful "not quite" look) and steady. Every value moves on
// its own spring from where it is, so a new move interrupts the last one cleanly; with reduced
// motion moves jump to their end.
(() => {
  const NS = "http://www.w3.org/2000/svg";
  const LOOP = "M24.60 40.81L31.33 27.40A12.5 12.5 0 1 1 33.58 41.76L23.07 31.05A8.5 8.5 0 1 0 24.60 40.81Z";
  // The time of day, read once: sleepier eyes late at night, brighter ones in the morning.
  const hour = new Date().getHours(), night = hour >= 22 || hour < 6, morning = hour >= 6 && hour < 11;
  const DROWSY_AFTER = night ? 30000 : 45000, NAP_AFTER = night ? 60000 : 90000;
  const AWAKE = { lids: night ? 0.1 : 0, pupils: morning ? 1.12 : 1 };
  // The eye inside each loop: centre, radius of the opening, pupil size and how far it may look.
  const EYES = [{ cx: 17, cy: 37, r: 6.1, p: 2.5, reach: 2.4 }, { cx: 42.5, cy: 33, r: 10.1, p: 3.7, reach: 4.4 }];
  const { spring, still } = window.Fluid;
  const svg = (tag, attrs = {}) => {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  };
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  // A five-pointed star around the origin, for the pupils on a streak.
  const star = (outer, inner) => "M" + Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? inner : outer;
    return `${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}`;
  }).join("L") + "Z";
  const shown = (el) => el.isConnected && el.getClientRects().length > 0;
  // A chameleon cue on the loop: the tail. It drops out of the big loop's
  // lower right on a short stem, then coils tightly: an evenly spaced spiral whose turns sit
  // against each other, thinning to the tip. It is a filled outline, so it can taper; a groove
  // on each turn's inner edge keeps the turns apart, and the stem's outer edge catches the light.
  const TAIL = (() => {
    const start = [52.6, 40.6], c = [57.2, 49.4], r0 = 5.2, turns = 2.3, tip = 0.7, base = 4.4, N = 240, STEM = 24;
    const entry = [c[0], c[1] - r0], bend = [start[0] + 0.9, entry[1] + 0.2];
    const stem = Array.from({ length: STEM + 1 }, (_, i) => {
      const t = i / STEM, u = 1 - t;
      return [u * u * start[0] + 2 * u * t * bend[0] + t * t * entry[0], u * u * start[1] + 2 * u * t * bend[1] + t * t * entry[1]];
    });
    const span = turns * 2 * Math.PI, gap = (r0 - tip) / turns;
    const coil = Array.from({ length: N }, (_, i) => {
      const t = (i + 1) / N, a = -Math.PI / 2 + span * t, r = r0 - (r0 - tip) * t;
      return [c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r];
    });
    const mid = [...stem, ...coil], last = mid.length - 1;
    // From the loop's thickness at the root to the coil's own width, then thinner towards the tip.
    const width = (i) => (i <= STEM ? base + (gap * 0.96 - base) * (i / STEM) : gap * 0.96 * (1 - 0.6 * ((i - STEM) / (last - STEM))));
    const left = [], right = [];
    mid.forEach(([x, y], i) => {
      const [px, py] = mid[Math.max(0, i - 1)], [nx, ny] = mid[Math.min(last, i + 1)];
      const len = Math.hypot(nx - px, ny - py), dx = (nx - px) / len, dy = (ny - py) / len, w = width(i) / 2;
      left.push([x - dy * w, y + dx * w]);
      right.push([x + dy * w, y - dx * w]);
    });
    const line = (pts) => pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join("L");
    const [ex, ey] = right[last];
    return {
      centre: c,
      body: `M${line(left)}A.3 .3 0 0 1 ${ex.toFixed(2)} ${ey.toFixed(2)}L${line(right.slice().reverse())}Z`,
      groove: `M${line(left.slice(STEM + Math.round(N * 0.45)))}`,
      light: `M${line(right.slice(4, STEM + Math.round(N * 0.35)))}`,
    };
  })();
  const typing = (el) => el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && /^(text|search|email|url)$/.test(el.type));

  // A page of this site that is about to be opened is fetched ahead: when the pointer rests on its
  // link, a finger touches it, or it takes the keyboard focus. The click then finds it ready.
  const fetched = new Set([location.pathname]);
  const ahead = (event) => {
    const link = event.target.closest?.("a[href]");
    if (!link || link.origin !== location.origin || link.target === "_blank" || link.hasAttribute("download") || fetched.has(link.pathname)) return;
    fetched.add(link.pathname);
    const hint = document.createElement("link");
    hint.rel = "prefetch";
    hint.href = link.origin + link.pathname;
    document.head.append(hint);
  };
  if (!navigator.connection?.saveData) for (const sign of ["pointerover", "touchstart", "focusin"]) addEventListener(sign, ahead, { passive: true, capture: true });

  // One set of listeners and timers serves every Nimbus on the page.
  const all = new Set(), watchers = new Set();
  let drowsy = 0, nap = 0, lastY = scrollY;
  const active = () => {
    clearTimeout(drowsy);
    clearTimeout(nap);
    for (const n of all) n.wake();
    drowsy = setTimeout(() => { for (const n of all) n.drowse(); }, DROWSY_AFTER);
    nap = setTimeout(() => { for (const n of all) n.nap(); }, NAP_AFTER);
  };
  addEventListener("pointermove", (e) => {
    active();
    for (const n of watchers) n.lookAt(e.clientX, e.clientY);
  }, { passive: true });
  addEventListener("pointerdown", () => { active(); for (const n of all) n.blink(); }, { passive: true });
  // Copying a command earns a quick tick from every Nimbus in view.
  const approveAll = () => { for (const n of all) n.approve(); };
  addEventListener("copy", approveAll);
  addEventListener("keydown", active, { passive: true });
  addEventListener("touchstart", active, { passive: true });
  addEventListener("scroll", () => {
    active();
    // A trackpad or a finger wavers by a pixel or two each way; only a real move turns the eyes.
    const moved = scrollY - lastY;
    if (Math.abs(moved) < 8) return;
    lastY = scrollY;
    for (const n of all) n.glance(Math.sign(moved));
  }, { passive: true });
  // Reading along: watchers look at the end of what is being typed, and every Nimbus nods.
  addEventListener("input", (e) => {
    if (!typing(e.target)) return;
    const r = e.target.getBoundingClientRect();
    for (const n of watchers) n.lookAt(r.left + Math.min(r.width - 16, 16 + e.target.value.length * 8), r.top + r.height / 2);
    for (const n of all) n.nod(0.4);
  });
  active();
  const tick = () => {
    if (!still()) for (const n of all) Math.random() < 0.8 ? n.blink() : n.wander();
    setTimeout(tick, 3000 + Math.random() * 3000);
  };
  setTimeout(tick, 1500);

  let made = 0;
  function create({ watch = true, coloured = false } = {}) {
    const id = `nimbus-${++made}`;
    const root = svg("svg", { class: coloured ? "nimbus coloured" : "nimbus", viewBox: "4 14 56 36", "aria-hidden": "true" });
    const defs = svg("defs");
    // The body's colour: a gradient between --nimbus-body-a and --nimbus-body-b (see nimbus.css),
    // tinted by the mood. The whites of the eyes shade softly towards their rims.
    const paint = svg("linearGradient", { id: `${id}-paint`, x1: 0.05, y1: 0, x2: 0.95, y2: 0 }); // left to right, like a colour change on the move
    paint.append(svg("stop", { class: "nimbus-paint-a", offset: 0 }), svg("stop", { class: "nimbus-paint-b", offset: 1 }));
    const white = svg("radialGradient", { id: `${id}-white`, cx: 0.45, cy: 0.62, r: 0.62 });
    white.append(svg("stop", { class: "nimbus-white-a", offset: 0.55 }), svg("stop", { class: "nimbus-white-b", offset: 1 }));
    // A thin sheen along the top of the tube, kept inside it by a mask.
    const sheen = svg("mask", { id: `${id}-sheen` });
    sheen.append(svg("path", { d: LOOP, fill: "none", stroke: "#fff", "stroke-width": 5, "stroke-linejoin": "round" }));
    // Fine scales on the loop's right half.
    const scales = svg("pattern", { id: `${id}-scales`, width: 1.9, height: 1.65, patternUnits: "userSpaceOnUse" });
    scales.append(svg("circle", { class: "nimbus-scale", cx: 0.95, cy: 0.82, r: 0.42 }));
    // The tail's shade: darker towards the middle of the curl, so it looks round.
    const tailShade = svg("radialGradient", { id: `${id}-curl`, cx: TAIL.centre[0], cy: TAIL.centre[1], r: 8, gradientUnits: "userSpaceOnUse" });
    tailShade.append(svg("stop", { class: "nimbus-curl-a", offset: 0.15 }), svg("stop", { class: "nimbus-curl-b", offset: 0.75 }));
    const right = svg("clipPath", { id: `${id}-right` });
    right.append(svg("rect", { x: 34, y: 10, width: 40, height: 45 }));
    defs.append(paint, white, sheen, scales, tailShade, right);
    root.style.setProperty("--nimbus-paint", `url(#${id}-paint)`);

    const body = svg("g", { class: "nimbus-body" });
    // Each eye: the white, then (clipped to the opening) the iris, pupil, a catch-light that stays
    // put while the pupil moves under it, the tick a right answer draws, and the upper lid with its crease.
    const eyes = EYES.map((e, i) => {
      const clip = svg("clipPath", { id: `${id}-eye${i}` });
      clip.append(svg("circle", { cx: e.cx, cy: e.cy, r: e.r }));
      defs.append(clip);
      const inside = svg("g", { "clip-path": `url(#${id}-eye${i})` });
      const s = e.p / 3.7;
      const parts = {
        iris: svg("circle", { class: "nimbus-iris" }),
        pupil: svg("circle", { class: "nimbus-pupil" }),
        glint: svg("circle", { class: "nimbus-glint", cx: e.cx - e.r * 0.28, cy: e.cy - e.r * 0.34, r: e.r * 0.2 }),
        tick: svg("path", { class: "nimbus-tick", d: `M${-3.2 * s} ${0.2 * s}L${-0.9 * s} ${2.6 * s}L${3.6 * s} ${-2.6 * s}`, "stroke-width": 1.9 * s, pathLength: 1 }),
        star: svg("path", { class: "nimbus-star", d: star(4.4 * s, 1.9 * s) }),
        lid: svg("path", { class: "nimbus-lid" }),
        // A blink: the skin round the eye closes in like a ring, as a chameleon's eye cone does.
        ring: svg("circle", { class: "nimbus-ring", cx: e.cx, cy: e.cy, r: e.r, "stroke-width": 0 }),
        crease: svg("path", { class: "nimbus-crease" }),
      };
      inside.append(...Object.values(parts));
      body.append(svg("circle", { class: "nimbus-white", cx: e.cx, cy: e.cy, r: e.r, fill: `url(#${id}-white)` }), inside);
      return { ...e, ...parts };
    });
    const flow = svg("path", { class: "nimbus-flow", d: LOOP, pathLength: 100 });
    // The halo fills the loops and rims the stroke in the background colour, so lines behind
    // Nimbus pass behind it instead of showing through.
    body.prepend(svg("path", { class: "nimbus-halo", d: LOOP }));
    // A small crest between the eyes: both loops' outlines sweep up into one point, so it grows
    // out of the loop instead of sitting on it.
    body.append(svg("path", { class: "nimbus-crest", d: "M19.6 26.3Q24.6 27.2 25.7 21.2Q27.3 26.2 31.6 24.4L28.6 33.5L24.5 31.5Z" }),
      svg("path", { class: "nimbus-crest-light", d: "M22.6 26.6Q24.8 26 25.5 23.4" }));
    body.append(svg("path", { class: "nimbus-tail", d: TAIL.body }), svg("path", { class: "nimbus-tail-shade", d: TAIL.body, fill: `url(#${id}-curl)` }),
      svg("path", { class: "nimbus-tail-groove", d: TAIL.groove }), svg("path", { class: "nimbus-tail-light", d: TAIL.light, transform: "translate(.1 -.2)" }), svg("path", { class: "nimbus-loop", d: LOOP }),
      svg("path", { class: "nimbus-scales", d: LOOP, stroke: `url(#${id}-scales)`, "clip-path": `url(#${id}-right)` }),
      svg("path", { class: "nimbus-sheen", d: LOOP, mask: `url(#${id}-sheen)`, transform: "translate(-0.7 -1)" }), flow);
    const zz = svg("g", { class: "nimbus-zz" });
    // The z's of a nap are drawn, not typed: a phone's minimum text size cannot blow them up.
    for (const [x, y, size] of [[51, 21, 3], [55, 17.4, 2.2]]) zz.append(svg("path", { d: `M${x} ${y}h${size}l${-size} ${size}h${size}` }));
    // The bug it catches, and its tongue, drawn only while it catches one.
    const tongue = svg("path", { class: "nimbus-tongue" });
    const bug = svg("g", { class: "nimbus-bug" });
    bug.append(svg("ellipse", { class: "nimbus-bug-wing", cx: -2.4, cy: -1.9, rx: 2.4, ry: 1.3 }), svg("ellipse", { class: "nimbus-bug-wing", cx: 2.4, cy: -1.9, rx: 2.4, ry: 1.3 }),
      svg("ellipse", { class: "nimbus-bug-body", rx: 2.7, ry: 2 }));
    root.append(defs, body, zz, tongue, bug);

    // Springs settle within 0.5, so each value is kept in steps fine enough for that. squash
    // stretches it tall (positive) or flattens it (negative), keeping its volume. lid0 and lid1
    // close each eye from 0 (open) to 1 (shut); tilt slants the big eye's lid; tick draws the ticks.
    // wanderX0, wanderY0 and wanderX1, wanderY1 turn each eye on its own, away from where both look.
    const unit = { hop: 10, turn: 10, squash: 100, lookX: 100, lookY: 100, lap: 1, lid0: 100, lid1: 100, tilt: 10, tick: 100, dilate: 100, flip: 100,
      wanderX0: 100, wanderY0: 100, wanderX1: 100, wanderY1: 100, scroll: 100 };
    const now = { hop: 0, turn: 0, squash: 0, lookX: 0, lookY: 0, lap: 0, lid0: AWAKE.lids * 100, lid1: AWAKE.lids * 100, tilt: 0, tick: 0, dilate: AWAKE.pupils * 100, flip: 0,
      wanderX0: 0, wanderY0: 0, wanderX1: 0, wanderY1: 0, scroll: 0 };
    const stops = {}, speeds = {};
    let lean = 0, glanceX = 0, glanceY = 0; // set while something carries it along
    let blinkAt = -1, running = false, dizzyUntil = 0;
    const value = (key) => now[key] / unit[key];
    // Many springs move at once; the drawing happens once per frame, whatever number asked for it.
    let drawing = false;
    const draw = () => {
      if (drawing) return;
      drawing = true;
      requestAnimationFrame(() => { drawing = false; render(); });
    };
    const render = () => {
      const s = value("squash"), hop = value("hop");
      const coin = Math.cos(value("flip") * Math.PI * 2); // a coin flip turns it edge-on and back
      body.style.transform = `translateY(${hop}px) rotate(${value("turn") + lean}deg) scale(${(1 - s / 2) * coin}, ${1 + s})`;
      const lookX = clamp(value("lookX") + glanceX, -1, 1), lookY = clamp(value("lookY") + glanceY + value("scroll"), -1, 1);
      const blinkT = blinkAt < 0 ? 9 : (performance.now() - blinkAt) / 130;
      const tick = clamp(value("tick"), 0, 1.2), show = Math.max(0, 1 - tick * 1.4);
      eyes.forEach((e, i) => {
        // While the pipeline runs the pupils roll round their loops, in opposite directions.
        const ex = clamp(lookX + value(`wanderX${i}`), -1, 1), ey = clamp(lookY + value(`wanderY${i}`), -1, 1);
        let x = e.cx + ex * e.reach, y = e.cy + ey * e.reach;
        const dizzy = dizzyUntil > performance.now();
        if (running || dizzy) {
          const a = (dizzy ? performance.now() / 90 : (now.lap / 100) * Math.PI * 4) * (i ? 1 : -1) + i;
          x = e.cx + Math.cos(a) * e.reach;
          y = e.cy + Math.sin(a) * e.reach;
        }
        e.iris.setAttribute("cx", x.toFixed(2)); e.iris.setAttribute("cy", y.toFixed(2)); e.iris.setAttribute("r", (e.p * 1.58 * show).toFixed(2));
        e.pupil.setAttribute("cx", x.toFixed(2)); e.pupil.setAttribute("cy", y.toFixed(2)); e.pupil.setAttribute("r", (e.p * 0.98 * value("dilate") * show).toFixed(2));
        e.glint.style.opacity = show > 0.3 ? "" : "0";
        e.tick.setAttribute("transform", `translate(${e.cx} ${e.cy + e.r * 0.05}) scale(${(0.6 + 0.4 * tick).toFixed(3)})`);
        e.tick.style.strokeDashoffset = String(1 - clamp(tick, 0, 1));
        e.tick.style.opacity = tick > 0.02 ? "1" : "0";
        e.star.setAttribute("transform", `translate(${e.cx} ${e.cy}) rotate(${(tick * 144).toFixed(1)}) scale(${clamp(tick, 0, 1.2).toFixed(3)})`);
        // A blink closes the small eye first and the big one a beat later.
        const b = blinkT - i * 0.4, blinking = b >= 0 && b < 1 ? Math.sin(b * Math.PI) : 0;
        const opening = e.r * (1 - blinking); // the ring's inner edge, from the rim to the middle
        e.ring.setAttribute("r", ((e.r + opening) / 2).toFixed(2));
        e.ring.setAttribute("stroke-width", (e.r - opening + 0.01).toFixed(2));
        const lid = value(i ? "lid1" : "lid0");
        const top = e.cy - e.r, edge = top + lid * e.r * 2.05, w = e.r + 2, sag = e.r * 0.35 * (1 - clamp(lid, 0, 1));
        const turn = i ? `rotate(${value("tilt")} ${e.cx} ${e.cy})` : "";
        e.lid.setAttribute("d", `M${e.cx - w} ${top - 3}H${e.cx + w}V${edge}Q${e.cx} ${edge + sag} ${e.cx - w} ${edge}Z`);
        e.crease.setAttribute("d", `M${e.cx + w} ${edge}Q${e.cx} ${edge + sag} ${e.cx - w} ${edge}`);
        e.crease.style.opacity = lid < 0.03 ? "0" : "";
        e.lid.setAttribute("transform", turn); e.crease.setAttribute("transform", turn);
      });
      flow.style.strokeDashoffset = String(-now.lap);
      bubble?.place();
    };
    // A new target starts from the current speed, so retargeting mid-flight never jolts.
    const to = (key, target, { velocity = (speeds[key] ?? 0) / unit[key], damping = 1, response = 0.4, rest } = {}) => {
      stops[key]?.();
      stops[key] = spring({ from: now[key], to: target * unit[key], velocity: velocity * unit[key], damping, response, rest,
        frame: (x, speed) => { now[key] = x; speeds[key] = speed; draw(); } });
    };
    const lids = (small, big, opts) => { to("lid0", small, opts); to("lid1", big, opts); };

    // A speech bubble is plain text in a page-level element that follows Nimbus, with a pointer
    // at it. It takes the side asked for when that fits on screen, otherwise the first of right,
    // left, below and above that does. It is announced politely and fades by itself.
    let bubble = null;
    const speak = (text, ms, prefer, within, only) => {
      bubble?.el.remove();
      const el = document.createElement("div");
      el.className = "nimbus-bubble";
      el.setAttribute("role", "status");
      el.textContent = text;
      document.body.append(el);
      const place = () => {
        if (!shown(root)) { el.hidden = true; return; }
        el.hidden = false;
        const r = root.getBoundingClientRect(), gap = 12, edge = 8, margin = 16;
        // Told to stay on one side only (so it cannot cover what is beside Nimbus), it narrows to
        // the room there, and is not shown at all when there is too little.
        const room = only?.length === 1 && only[0] === "left" ? r.left - gap - edge : Infinity;
        el.style.maxWidth = room < 120 || room === Infinity ? "" : `${room}px`;
        const w = el.offsetWidth, h = el.offsetHeight;
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const frame = within?.getBoundingClientRect();
        const lo = Math.max(margin, frame ? frame.left : 0), hi = Math.min(innerWidth - margin, frame ? frame.right : innerWidth);
        const spots = {
          right: [r.right + gap, cy - h / 2],
          left: [r.left - gap - w, cy - h / 2],
          // Above or below it is centred on Nimbus, and kept inside the page's side margin, or
          // inside the edges of the panel it belongs to when one is given.
          above: [clamp(cx - w / 2, lo, Math.max(lo, hi - w)), r.top - gap - h],
          below: [clamp(cx - w / 2, lo, Math.max(lo, hi - w)), r.bottom + gap],
        };
        const fits = ([x, y]) => x >= edge && x + w <= innerWidth - edge && y >= edge && y + h <= innerHeight - edge;
        const side = (only || [prefer, "right", "left", "below", "above"]).find((s) => s && fits(spots[s])) || (only ? "" : "below");
        if (!side) { el.hidden = true; return; }
        const [x, y] = spots[side];
        el.dataset.side = side;
        el.style.left = `${x}px`;
        el.style.top = `${y}px`;
        // Above or below, the pointer sits over Nimbus's middle wherever the bubble was moved to.
        el.style.setProperty("--tail", `${clamp(cx - x - 6, 12, w - 24)}px`);
      };
      const mine = { el, place };
      bubble = mine;
      place();
      addEventListener("scroll", place, { passive: true });
      setTimeout(() => {
        el.classList.add("leaving");
        setTimeout(() => { el.remove(); removeEventListener("scroll", place); if (bubble === mine) bubble = null; }, still() ? 0 : 250);
      }, ms);
    };

    let calm = 0, rest = "alert", glanceBack = 0, hunt = null, repaint = null, waiting = null;
    const resting = () => {
      if (rest === "alert") lids(AWAKE.lids, AWAKE.lids, { response: 0.6 });
      else if (rest === "drowsy") lids(0.55, 0.6, { response: 1.2 });
      else lids(1.02, 1.02, { response: 1.2 });
      to("dilate", rest === "alert" ? AWAKE.pupils : 0.9);
    };
    const nimbus = {
      el: root,
      // A mood fades after a moment unless it is lasting.
      feel(mood, { lasting = false, star = false } = {}) {
        root.dataset.mood = mood;
        root.classList.toggle("starry", star);
        clearTimeout(calm);
        if (mood === "right") {
          lids(0.05, 0.05);
          to("tick", 1, { damping: 0.7, response: 0.45 });
          to("tilt", 0);
          to("turn", 0, { velocity: -110, damping: 0.25, response: 0.4 }); // two nods
        } else if (mood === "wrong") {
          // "Hmm, not quite": the big eye narrows, the small one stays open, the head tilts.
          to("tick", 0);
          lids(0.04, 0.42);
          to("tilt", -9);
          to("dilate", 0.95);
        }
        if (!lasting) calm = setTimeout(() => nimbus.relax(), 2600);
      },
      relax() {
        clearTimeout(calm);
        delete root.dataset.mood;
        root.classList.remove("starry");
        to("tick", 0);
        to("tilt", 0);
        resting();
        for (const key of ["turn", "hop", "squash"]) to(key, 0, { response: 0.6 });
      },
      // One short line next to Nimbus for a few seconds; side ("above", "left"...) is a preference.
      say(text, { ms = 4500, side = null, within = null, only = null } = {}) { if (shown(root)) speak(text, ms, side, within, only); },
      // Lean towards an element and look at it, like a tutor pointing at the page.
      pointAt(el) {
        if (!shown(root) || !el) return;
        const r = el.getBoundingClientRect(), box = root.getBoundingClientRect();
        const side = Math.sign(r.left + r.width / 2 - (box.left + box.width / 2)) || 1;
        nimbus.lookAt(r.left + r.width / 2, r.top + r.height / 2);
        to("turn", 8 * side, { damping: 0.6, response: 0.45 });
        to("squash", 0.06, { response: 0.4 });
      },
      // A jump: stretched on the way up, squashed on landing.
      jump() {
        to("hop", 0, { velocity: -90, damping: 0.4, response: 0.45 });
        to("squash", 0, { velocity: 1.6, damping: 0.35, response: 0.45 });
      },
      hop() { to("hop", 0, { velocity: -45, damping: 0.45, response: 0.4 }); },
      // After a wrong answer: a slow thoughtful tilt, eyes up as if thinking it over.
      shake() {
        to("turn", 7, { velocity: 120, damping: 0.4, response: 0.5 });
        to("lookX", -0.6, { response: 0.4 });
        to("lookY", -0.7, { response: 0.4 });
      },
      nod(size = 1) { if (rest !== "nap") to("hop", 0, { velocity: -35 * size, damping: 0.3, response: 0.35 }); },
      // A slow wobble with a little sink: "no idea".
      shrug() {
        to("turn", 0, { velocity: 140, damping: 0.35, response: 0.6 });
        to("squash", 0, { velocity: -0.6, damping: 0.5, response: 0.5 });
      },
      spin() {
        now.turn %= 3600;
        to("turn", 360, { damping: 0.7, response: 0.8, rest: () => { now.turn = 0; draw(); } });
      },
      // One lap of the pipeline: a light runs round the loop and the pupils roll with it.
      lap() {
        if (still()) return;
        root.classList.add("running");
        running = true;
        now.lap = 0;
        to("lap", 100, { response: 0.9, rest: () => { running = false; root.classList.remove("running"); draw(); } });
      },
      // While something carries Nimbus along, it tilts into the direction of travel and looks ahead.
      travel(speedX, speedY = 0) {
        lean = clamp(speedX / 60, -12, 12);
        glanceX = clamp(speedX / 600, -1, 1);
        glanceY = clamp(speedY / 600, -1, 1);
        draw();
      },
      // Hovering over a choice: it looks at it and leans in a little, thinking it over with you.
      consider(el) {
        if (!shown(root) || root.dataset.mood) return;
        const r = el.getBoundingClientRect(), box = root.getBoundingClientRect();
        nimbus.lookAt(r.left + r.width / 2, r.top + r.height / 2);
        to("turn", 4 * (Math.sign(r.left + r.width / 2 - (box.left + box.width / 2)) || 1), { damping: 0.7, response: 0.5 });
      },
      unlean() { if (!root.dataset.mood) to("turn", 0, { response: 0.6 }); },
      // A quick tick in both eyes, without changing colour: "got it".
      approve() {
        if (!shown(root) || root.dataset.mood) return;
        root.classList.remove("starry");
        to("tick", 1, { damping: 0.7, response: 0.35 });
        nimbus.nod(0.6);
        clearTimeout(calm);
        calm = setTimeout(() => to("tick", 0), 900);
      },
      // A coin flip: it turns edge-on, all the way round, and lands with a squash.
      flip() {
        now.flip = 0;
        to("flip", 1, { damping: 0.85, response: 0.7, rest: () => { now.flip = 0; draw(); } });
        to("hop", 0, { velocity: -110, damping: 0.4, response: 0.55 });
      },
      // Poked: a squash, two quick blinks and a hop. Poked again and again: dizzy.
      giggle() {
        to("squash", 0, { velocity: -2.2, damping: 0.3, response: 0.35 });
        nimbus.hop();
        nimbus.blink();
        setTimeout(() => nimbus.blink(), 260);
      },
      dizzy() {
        if (still()) return;
        dizzyUntil = performance.now() + 1800;
        to("turn", 0, { velocity: 260, damping: 0.15, response: 0.6 });
        const run = () => { draw(); if (dizzyUntil > performance.now()) requestAnimationFrame(run); else draw(); };
        requestAnimationFrame(run);
      },
      // Now and then, while nothing else is going on, each eye looks somewhere of its own, then
      // both come back.
      wander() {
        if (!shown(root) || rest !== "alert" || root.dataset.mood || running) return;
        const away = () => (Math.random() * 2 - 1) * 0.6;
        for (const i of [0, 1]) { to(`wanderX${i}`, away(), { response: 0.8 }); to(`wanderY${i}`, away() * 0.6, { response: 0.8 }); }
        setTimeout(() => { for (const key of ["wanderX0", "wanderY0", "wanderX1", "wanderY1"]) to(key, 0, { response: 0.9 }); }, 2200);
      },
      // A new colour flows along the loop from one end to the other. change() makes the change
      // (a class or a CSS variable); the colours before and after are read from the gradient.
      recolour(change, ms = 900) {
        // One change of colour at a time. Asked for another while one is under way, that one is
        // hurried to its end (its edge runs on, it does not jump) and the new one follows it.
        if (repaint) {
          waiting?.change(); // an earlier one that never got its turn still takes effect
          waiting = { change, ms };
          repaint();
          return;
        }
        const ends = [...paint.children].filter((stop) => stop.classList.length);
        const read = () => ends.map((stop) => getComputedStyle(stop).stopColor);
        ends.forEach((stop) => { stop.style.transition = "none"; });
        const before = read();
        change();
        const after = read();
        if (still() || !shown(root) || before.join() === after.join()) { ends.forEach((stop) => { stop.style.transition = ""; }); return; }
        // Two extra stops make a moving edge: the new colours before it, the old ones after.
        const edgeNew = svg("stop", { offset: 0 }), edgeOld = svg("stop", { offset: 0 });
        edgeNew.style.stopColor = after[1];
        edgeOld.style.stopColor = before[0];
        ends[0].style.stopColor = after[0];
        ends[1].style.stopColor = before[1];
        ends[0].after(edgeNew, edgeOld);
        let start = performance.now(), length = ms;
        const finish = () => {
          repaint = null;
          edgeNew.remove(); edgeOld.remove();
          ends.forEach((stop) => { stop.style.stopColor = ""; stop.style.transition = ""; });
          const next = waiting;
          waiting = null;
          if (next) nimbus.recolour(next.change, next.ms);
        };
        // Hurried: what is left of the way is covered in a fifth of a second, from where it is.
        repaint = () => {
          const now = performance.now(), k = Math.min(0.98, (now - start) / length);
          length = Math.min(length, 200 / (1 - k));
          start = now - k * length;
        };
        const run = (t) => {
          // A wide, soft edge that eases in and out: a blend moving along the loop, not a wipe.
          const k = Math.min(1, Math.max(0, (t - start) / length)), eased = k * k * (3 - 2 * k), edge = eased * 1.45 - 0.05;
          edgeNew.setAttribute("offset", String(clamp(edge - 0.4, 0, 1)));
          edgeOld.setAttribute("offset", String(clamp(edge, 0, 1)));
          if (k < 1) return requestAnimationFrame(run);
          finish();
        };
        requestAnimationFrame(run);
      },
      // A bug buzzes in; both eyes lock onto it, a flick of the tongue, and it is gone. The
      // promise settles once it is caught, so a cheer can follow.
      catchBug() {
        if (still() || !shown(root)) return Promise.resolve();
        if (hunt) return hunt; // one bug at a time
        const MOUTH = [31.5, 35], at = [57, 17];
        // Each eye turns to the bug on its own, so they converge on it.
        EYES.forEach((e, i) => {
          const dx = at[0] - e.cx, dy = at[1] - e.cy, d = Math.hypot(dx, dy);
          to(`wanderX${i}`, dx / d - value("lookX"), { response: 0.25 });
          to(`wanderY${i}`, dy / d - value("lookY"), { response: 0.25 });
        });
        root.classList.add("hunting");
        const start = performance.now();
        hunt = new Promise((done) => {
          const run = (t) => {
            const s = (t - start) / 1000, buzz = [Math.sin(s * 31) * 0.6, Math.cos(s * 23) * 0.5];
            const flick = s > 0.45 && s < 0.85 ? Math.sin(((s - 0.45) / 0.4) * Math.PI) : 0, caught = s > 0.65;
            const tip = [MOUTH[0] + (at[0] - MOUTH[0]) * flick, MOUTH[1] + (at[1] - MOUTH[1]) * flick];
            const b = caught ? tip : [at[0] + buzz[0], at[1] + buzz[1]];
            bug.setAttribute("transform", `translate(${b[0].toFixed(2)} ${b[1].toFixed(2)}) scale(${caught ? Math.max(0, flick) : Math.min(1, s * 6)})`);
            tongue.setAttribute("d", flick > 0.02 ? `M${MOUTH[0]} ${MOUTH[1]}Q${(MOUTH[0] + tip[0]) / 2} ${(MOUTH[1] + tip[1]) / 2 - 3 * flick} ${tip[0].toFixed(2)} ${tip[1].toFixed(2)}` : "");
            if (s < 0.9) return requestAnimationFrame(run);
            root.classList.remove("hunting");
            tongue.setAttribute("d", "");
            for (const key of ["wanderX0", "wanderY0", "wanderX1", "wanderY1"]) to(key, 0, { response: 0.4 });
            hunt = null;
            done();
          };
          requestAnimationFrame(run);
        });
        return hunt;
      },
      lookAt(x, y) {
        if (!shown(root)) return;
        const box = root.getBoundingClientRect();
        const dx = x - (box.left + box.width / 2), dy = y - (box.top + box.height / 2);
        const d = Math.hypot(dx, dy) + 160;
        to("lookX", dx / d, { response: 0.3 });
        to("lookY", dy / d, { response: 0.3 });
      },
      // The eyes lean the way the page scrolls, then ease back. This is added to where they are
      // looking (the pointer, a finger), never set in its place, so the two cannot fight.
      glance(dir) {
        if (!dir || !shown(root) || rest !== "alert") return;
        to("scroll", 0.4 * dir, { response: 0.5 });
        clearTimeout(glanceBack);
        glanceBack = setTimeout(() => to("scroll", 0, { response: 0.8 }), 300);
      },
      blink() {
        if (!shown(root) || rest !== "alert" || still()) return;
        blinkAt = performance.now();
        const run = () => { draw(); if (performance.now() - blinkAt < 200) requestAnimationFrame(run); else { blinkAt = -1; draw(); } };
        requestAnimationFrame(run);
      },
      // A few quiet seconds: heavy lids and a downward gaze. A little longer: asleep.
      drowse() {
        if (rest !== "alert" || root.dataset.mood) return;
        rest = "drowsy";
        root.classList.add("drowsy");
        resting();
        to("lookY", 0.35, { response: 0.9 });
      },
      nap() {
        if (rest === "nap" || root.dataset.mood) return;
        rest = "nap";
        root.classList.replace("drowsy", "asleep") || root.classList.add("asleep");
        resting();
        to("squash", -0.04, { response: 0.9 });
      },
      // Any activity: back to alert, eyes opening smoothly.
      wake() {
        if (rest === "alert") return;
        rest = "alert";
        root.classList.remove("drowsy", "asleep");
        to("squash", 0, { response: 0.6 });
        to("lookY", 0, { response: 0.6 });
        resting();
      },
    };
    // Pokes within two seconds of each other add up.
    let pokes = 0, pokedAt = 0;
    root.addEventListener("click", () => {
      const t = performance.now();
      pokes = t - pokedAt < 2000 ? pokes + 1 : 1;
      pokedAt = t;
      if (pokes >= 4) { pokes = 0; nimbus.dizzy(); } else nimbus.giggle();
    });
    draw();
    all.add(nimbus);
    // Drawn small, fine detail turns to noise: below a certain width the scales are left out and
    // the lines that remain are drawn cleaner (nimbus.css).
    new ResizeObserver(([entry]) => root.classList.toggle("small", entry.contentRect.width > 0 && entry.contentRect.width < 88)).observe(root);
    if (watch) watchers.add(nimbus);
    return nimbus;
  }

  window.Nimbus = Object.freeze({ create, approveAll });
})();
