"use strict";
// Motion on this page is physical and interruptible: things move with a spring that
// starts from where they are and how fast they are going, follow the pointer 1:1 from where
// they were grabbed, resist past their limits, and can be caught at any moment.
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  // The track cards rise in when they come into view, not at load, when they are still below the fold.
  // Without the observer, or with reduced motion, they are simply there.
  const tracks = document.querySelector(".tracks");
  if (tracks && "IntersectionObserver" in window && !still.matches) {
    tracks.classList.add("wait");
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      tracks.classList.replace("wait", "in");
      seen.disconnect();
    }, { threshold: 0.15 });
    seen.observe(tracks);
  }

  // A spring set by damping and response. Damping 1 settles without overshoot; below 1 it bounces.
  // Response is how quickly it gets there, in seconds. Returns a function that stops it.
  const spring = ({ from, to, velocity = 0, damping = 1, response = 0.4, frame, rest }) => {
    if (still.matches) { frame(to, 0); rest?.(); return () => {}; }
    const stiffness = (2 * Math.PI / response) ** 2, friction = (4 * Math.PI * damping) / response;
    let x = from, v = velocity, last = performance.now(), id = 0;
    const step = (now) => {
      const dt = Math.min(Math.max(now - last, 0) / 1000, 1 / 30);
      last = now;
      v += (-stiffness * (x - to) - friction * v) * dt;
      x += v * dt;
      if (Math.abs(x - to) < 0.5 && Math.abs(v) < 10) { x = to; v = 0; }
      frame(x, v);
      if (x === to) rest?.();
      else id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    return () => cancelAnimationFrame(id);
  };

  // Past a limit, follow less and less: soft, never a wall.
  const resist = (over, span) => (over * span * 0.55) / (span + 0.55 * Math.abs(over));

  // Where a throw coasts to, with scroll-like deceleration (0.998 per millisecond).
  const coast = (at, velocity) => at + (velocity / 1000) * (0.998 / (1 - 0.998));

  // Follows a pointer from the point it was grabbed. `start` returns the current position,
  // `move` takes the wanted one and returns where it went, and `release` gets the speed over
  // the last 100 ms (0 if the gesture paused, or if the browser cancelled it). A press that
  // stays within a few pixels is a tap, not a drag: `tap` is called and nothing moves. Without
  // that, the wobble of a click (a pixel in a millisecond) reads as a fast throw.
  const SLOP = 6;
  const drag = (handle, axis, { start, move, release, tap }) => {
    handle.addEventListener("pointerdown", (down) => {
      if (down.button !== 0 || down.target.closest("button, a")) return; // let controls inside the handle be clicked
      down.preventDefault(); // no text selection or native drag stealing the gesture
      handle.setPointerCapture(down.pointerId);
      let grab = null;
      const trail = [];
      const gesture = new AbortController();
      const { signal } = gesture;
      handle.addEventListener("pointermove", (event) => {
        if (grab === null) {
          if (Math.abs(event[axis] - down[axis]) < SLOP) return;
          const from = start();
          grab = down[axis] - from;
          trail.push([event.timeStamp, from]);
        }
        trail.push([event.timeStamp, move(event[axis] - grab)]);
        if (trail.length > 5) trail.shift();
      }, { signal });
      const end = (up) => {
        gesture.abort();
        if (grab === null) { if (up.type === "pointerup") tap?.(); return; }
        const recent = up.type === "pointerup" ? trail.filter(([t]) => up.timeStamp - t <= 100) : [];
        const [t0, p0] = recent[0] ?? [0, 0], [t1, p1] = recent[recent.length - 1] ?? [0, 0];
        release(t1 - t0 >= 8 ? ((p1 - p0) / (t1 - t0)) * 1000 : 0); // a span too short to time is not a throw
      };
      handle.addEventListener("pointerup", end, { signal });
      handle.addEventListener("pointercancel", end, { signal });
    });
  };

  const header = document.querySelector(".top");
  const scrolled = () => header.classList.toggle("scrolled", scrollY > 4);
  addEventListener("scroll", scrolled, { passive: true });
  scrolled();

  // The hero journey: tap a stop, use the arrow keys, or drag the ring along the line.
  const journey = () => {
    const box = document.querySelector(".journey");
    const ring = box.querySelector(".ring");
    // Nimbus the chameleon lives on the line, inside the ring. It starts on a perch at the line's
    // near end and hops to the track that is picked. On phones, where the stops wrap into a grid,
    // a second one sits in the detail panel instead. Both take the chosen track's colour.
    const rider = window.Nimbus.create({ coloured: true }), mini = window.Nimbus.create({ coloured: true });
    ring.append(rider.el);
    const detail = box.querySelector(".journey-detail");
    const stops = [...box.querySelectorAll(".stop")];
    const tracks = stops.map((s) => [...s.classList].find((c) => c.startsWith("t-")));
    const wide = matchMedia("(min-width: 761px)"); // the line, as in style.css
    let landed = false;
    let centres = [], perch = 0, current = -1, x = 0, y = 0, speed = 0, halt = () => {}, cycling = 0;
    const place = () => (current < 0 || !landed ? perch : centres[current]); // its perch until it has landed

    // It leans a little into a move: a third of what the speed alone would give.
    const draw = (at, velocity, up = 0) => { x = at; y = up; speed = velocity; ring.style.transform = `translate(${x}px, ${y}px)`; rider.travel(velocity / 3); };
    const nearest = (at) => centres.reduce((best, c, i) => (Math.abs(c - at) < Math.abs(centres[best] - at) ? i : best), 0);
    const glide = (i, velocity = speed, damping = 1) => {
      halt();
      halt = spring({ from: x, to: centres[i], velocity, damping, frame: draw });
    };
    // A chameleon is slow and deliberate. It walks to a track in one unbroken move, however far:
    // it eases away, keeps an even pace and eases in, with a slight tread underfoot, so its speed
    // never stops and starts on the way. Further takes a little longer, up to a limit.
    const walkTime = (target) => Math.min(1700, 700 + Math.abs(target - x) * 1.1);
    // The dot it is walking to makes way as it gets there (style.css). Said before the track is
    // marked as picked, so the wait is in place when the dot starts to go.
    const expect = (i) => box.style.setProperty("--arrives", `${Math.round(walkTime(centres[i]) * 0.9)}ms`);
    let walking = false;
    const walkTo = (target) => {
      // Until Nimbus has arrived on the line it is not moved: a track picked while it is still
      // falling is marked at once, and Nimbus walks there as soon as it has landed (see hello).
      if (!landed) return;
      // Asked to go somewhere else while still on its way, it carries the speed it has into the
      // new move and bends towards the new place: it never stops dead, and never lunges.
      const carried = walking ? speed / 1000 : 0; // pixels a millisecond
      halt();
      const from = x, distance = target - from, far = Math.abs(distance);
      if (still.matches || far < 2) return draw(target, 0);
      const ms = walkTime(target), treads = Math.max(1, Math.round(far / 80));
      let clock = 0, before = 0; // its own clock: a dropped frame pauses the walk for that moment, it does not skip ahead
      const push = Math.max(-1.2 * far / ms, Math.min(1.2 * far / ms, carried)) * ms; // the carried speed, kept modest
      walking = true;
      let id = 0;
      const step = (now) => {
        clock += before ? Math.min(now - before, 34) : 0;
        before = now;
        const t = Math.min(1, clock / ms), t3 = t * t * t;
        if (t === 1) { walking = false; draw(target, 0); rider.nod(0.2); return; }
        // One curve from where it is, at the speed it has, to rest at the new place: speed and
        // its rate of change are both continuous at each end.
        const eased = t3 * (10 - 15 * t + 6 * t * t), coast = t - t3 * (6 - 8 * t + 3 * t * t);
        const pace = (distance * 30 * t * t * (1 - t) * (1 - t) + push * (1 - 18 * t * t + 32 * t3 - 15 * t3 * t)) / ms * 1000; // how fast it is going now
        draw(from + distance * eased + push * coast, pace, -2.5 * Math.abs(Math.sin(eased * Math.PI * treads)) * Math.sin(t * Math.PI));
        id = requestAnimationFrame(step);
      };
      id = requestAnimationFrame(step);
      halt = () => { walking = false; cancelAnimationFrame(id); };
    };
    // The Nimbus in the Ask button, in the conversation (ask.js) and on the "Paste the error" sheet wears what the one here wears:
    // each track's colour in turn while it waits, then the colour of the track that is picked.
    const wear = (track) => document.querySelectorAll(".ask-open, .ask-top, .sheet-top").forEach((place) => { place.className = place.className.replace(/\s*\bt-\w+/g, "") + ` ${track}`; });
    const about = (i, copy) => [copy ? mini.el.cloneNode(true) : mini.el, ...[".cmd", "h3", "p:not(.meta)", ".go"].map((part) => document.getElementById(`track-${tracks[i].slice(2)}`).querySelector(part).cloneNode(true))];
    // The panel keeps the height of its tallest content at this width, so picking another track
    // never moves anything below it. Measured in a hidden copy, so the live panel is not touched.
    const fit = () => {
      const probe = detail.cloneNode(false);
      probe.removeAttribute("aria-live");
      probe.setAttribute("aria-hidden", "true");
      Object.assign(probe.style, { position: "absolute", visibility: "hidden", width: `${detail.offsetWidth}px`, minHeight: "" });
      detail.after(probe);
      const contents = [[...detail.childNodes].map((n) => n.cloneNode(true)), ...tracks.map((_, i) => about(i, true))];
      const tallest = Math.max(...contents.map((nodes) => { probe.replaceChildren(...nodes); return probe.getBoundingClientRect().height; }));
      probe.remove();
      detail.style.minHeight = `${Math.ceil(tallest)}px`;
    };
    const select = (i) => {
      if (i === current) return;
      clearInterval(cycling);
      stops[current]?.classList.remove("on");
      stops[current]?.querySelector("a").removeAttribute("aria-current");
      current = i;
      stops[i].classList.add("on");
      stops[i].querySelector("a").setAttribute("aria-current", "step");
      // Like a chameleon, the new track's colour flows along Nimbus's loop.
      rider.recolour(() => { ring.className = `ring ${tracks[i]}`; });
      mini.recolour(() => { detail.className = `journey-detail ${tracks[i]}`; });
      wear(tracks[i]);
      detail.replaceChildren(...about(i));
      detail.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
    };

    // Where the picked track lives: the "Open" link of its card.
    const open = (i) => { if (i >= 0) location.assign(document.getElementById(`track-${tracks[i].slice(2)}`).querySelector(".go").href); };
    // The first tap on a stop picks it; a tap on the picked stop, or on Nimbus standing there, opens it.
    stops.forEach((s, i) => s.querySelector("a").addEventListener("click", (event) => {
      event.preventDefault();
      if (i === current) return open(i);
      expect(i);
      select(i);
      walkTo(centres[i]);
      mini.nod(0.4);
    }));
    // On a phone its eyes follow a finger on the screen, and drift the way the phone is tilted
    // (measured from how it was first held). An iPhone shares the tilt only after its owner
    // allows it, and only asks in answer to a tap: the first tap on the tracks asks, once.
    let touching = false, level = null, last = [0, 0], smoothed = [0, 0];
    for (const type of ["touchstart", "touchmove"]) addEventListener(type, (e) => { touching = true; mini.lookAt(e.touches[0].clientX, e.touches[0].clientY); }, { passive: true });
    for (const type of ["touchend", "touchcancel"]) addEventListener(type, () => { touching = false; }, { passive: true });
    const ask = window.DeviceOrientationEvent?.requestPermission;
    if (typeof ask === "function" && !wide.matches && !still.matches) box.addEventListener("click", () => { ask.call(DeviceOrientationEvent).catch(() => {}); }, { once: true });
    addEventListener("deviceorientation", (e) => {
      if (e.gamma === null || e.beta === null || touching || wide.matches || still.matches) return;
      level ??= [e.gamma, e.beta];
      // A hand is never quite still, and the sensor is noisy: the reading is smoothed, and only a
      // clear change moves the eyes.
      const raw = [Math.max(-40, Math.min(40, e.gamma - level[0])), Math.max(-40, Math.min(40, e.beta - level[1]))];
      smoothed = [smoothed[0] + (raw[0] - smoothed[0]) * 0.12, smoothed[1] + (raw[1] - smoothed[1]) * 0.12];
      if (Math.hypot(smoothed[0] - last[0], smoothed[1] - last[1]) < 4) return;
      const tilt = last = smoothed.slice();
      const at = mini.el.getBoundingClientRect();
      mini.lookAt(at.left + at.width / 2 + tilt[0] * 12, at.top + at.height / 2 + tilt[1] * 12);
    });
    box.addEventListener("keydown", (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      const i = Math.min(stops.length - 1, Math.max(0, current + step));
      stops[i].querySelector("a").focus();
      expect(i);
      select(i);
      walkTo(centres[i]);
    });
    drag(ring, "clientX", {
      tap: () => { if (landed) open(current); },
      start: () => { halt(); y = 0; ring.classList.add("held"); return x; },
      move: (want) => {
        const first = centres[0], last = centres[centres.length - 1], span = box.clientWidth;
        draw(want < first ? first - resist(first - want, span) : want > last ? last + resist(want - last, span) : want, 0);
        select(nearest(x));
        return x;
      },
      release: (velocity) => {
        ring.classList.remove("held");
        const i = nearest(coast(x, velocity));
        select(i);
        glide(i, velocity, Math.abs(velocity) > 300 ? 0.8 : 1);
      },
    });

    // Only a change of width moves the stops; the detail text changing height must not.
    let width = 0;
    new ResizeObserver(([entry]) => {
      if (entry.contentRect.width === width) return;
      width = entry.contentRect.width;
      fit();
      const origin = box.getBoundingClientRect().left;
      centres = stops.map((s) => {
        const dot = s.querySelector(".dot").getBoundingClientRect();
        return dot.left + dot.width / 2 - origin;
      });
      // The middle of the first column of the line, which is .9 of a track's column wide (style.css).
      const gap = parseFloat(getComputedStyle(box.querySelector(".stage")).columnGap) || 0;
      perch = centres[0] - ((centres[1] - centres[0] - gap) * 0.95 + gap);
      // The panel's width can change by a few pixels while Nimbus is walking (a scrollbar coming
      // or going as the text below changes). It then heads for the new spot; it is not snapped there.
      if (walking) return walkTo(place());
      halt();
      draw(place(), 0);
    }).observe(box);
    // Nothing is picked at first: Nimbus waits (on its perch, or in the panel on a phone) and,
    // like a chameleon, takes each track's colour in turn. Picking a track ends that: from then
    // on it wears only that track's colour.
    detail.replaceChildren(mini.el, ...[["h3", "Pick a track"], ["p", "Ten tracks, in the order that builds on itself. Nimbus will walk to the one you choose."]].map(([tag, text]) => Object.assign(document.createElement(tag), { textContent: text })));
    let shown = -1;
    const nextColour = () => {
      shown = (shown + 1) % tracks.length;
      rider.recolour(() => { ring.className = `ring ${tracks[shown]}`; }, 1600);
      mini.recolour(() => { detail.className = `journey-detail ${tracks[shown]}`; }, 1600);
      wear(tracks[shown]);
    };
    // The colours start turning once Nimbus is in place, and only while nothing is picked.
    const wait = () => { if (current < 0 && !still.matches) cycling = setInterval(nextColour, 2800); };

    // The first hello. The loop in the header stays where it is; a chameleon forms on it, holds a moment,
    // lets go, tips upside down and falls head first to its perch on the line, righting itself
    // just before it lands softly on its feet. Then it says hi (short, and above it, so it never
    // covers the track names). Once per visit.
    // Someone who has studied here before is met on the track they studied last (a note each
    // track's site keeps in this browser), with how far along it they are.
    const PREFIX = { linux: "lq:", shell: "dq-shell:", python: "dq-python:", docker: "dq-docker:", kubernetes: "kq:", ansible: "dq-ansible:", terraform: "dq-terraform:", aws: "dq-aws:", actions: "dq-actions:", devsecops: "dq-devsecops:" };
    const stored = (key, fallback) => { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } };
    const back = (() => {
      const prefix = stored("nimbus:last", ""), i = tracks.findIndex((t) => PREFIX[t.slice(2)] === prefix);
      if (i < 0) return null;
      const done = stored(prefix + "done", []), total = stored("nimbus:levels", {})?.[prefix];
      const name = stops[i].querySelector("a").textContent.trim();
      // One short line, so the bubble never grows tall enough to cover the track names on a phone.
      return { i, text: Array.isArray(done) && done.length && total ? `Back to ${name}? ${Math.min(done.length, total)} of ${total} done.` : `Welcome back. Pick up ${name}?` };
    })();
    const hello = () => {
      landed = true;
      document.documentElement.classList.remove("arriving");
      if (current >= 0) expect(current);
      box.classList.add("landed"); // from now the dot under Nimbus makes way for it (style.css)
      if (current >= 0) return walkTo(centres[current]); // a track was picked while Nimbus was on its way: it goes there now
      if (back) { expect(back.i); select(back.i); walkTo(centres[back.i]); }
      const text = back ? back.text : "Hi, I'm Nimbus. Pick a track!";
      setTimeout(() => { rider.say(text, { side: "above", within: box, ms: back ? 6000 : 4500 }); mini.say(text, { side: "above", within: box, ms: back ? 6000 : 4500 }); }, back ? 500 : 0);
      wait();
    };
    // Nimbus arrives once the page has settled: styles applied, fonts in, everything loaded. Any
    // sooner and its start and landing places are still shifting, and the move competes with the
    // page loading. Until then it keeps out of sight, so it is never seen sitting there first.
    const home = wide.matches ? rider.el : mini.el;
    if (!still.matches) home.style.visibility = "hidden";
    // Until Nimbus lets go of the header's loop, the loop carries no light (style.css).
    document.documentElement.classList.add("arriving"); // the page starts with it set (index.html), so the light is never seen first
    const arrival = () => {
      const logo = document.querySelector(".top .loop-mark");
      const to = home.getBoundingClientRect(), from = logo.getBoundingClientRect();
      // If its place is out of sight, or motion is reduced, it is just there.
      if (still.matches || to.bottom > innerHeight || to.top < from.bottom) { home.style.visibility = ""; setTimeout(hello, 600); return; }
      // On a phone the way down crosses the headline and the buttons, so Nimbus does not travel:
      // it appears in its panel.
      if (!wide.matches) {
        // On a phone there is no room to travel: a short drop into its place, with a soft landing.
        const origin = "50% 90%";
        home.style.visibility = "";
        mini.el.animate([
          { opacity: 0, transform: "translateY(-30px)", transformOrigin: origin, easing: "cubic-bezier(.5, 0, .9, .6)" },
          { opacity: 1, transform: "translateY(0)", transformOrigin: origin, offset: 0.6 },
          { opacity: 1, transform: "scale(1.09, .91)", transformOrigin: origin, offset: 0.76 },
          { opacity: 1, transform: "scale(1)", transformOrigin: origin },
        ], { duration: 950, delay: 150, fill: "backwards" });
        setTimeout(hello, 1200);
        return;
      }
      const flyer = window.Nimbus.create({ watch: false, coloured: true });
      flyer.el.classList.add("flyer");
      // It is drawn once, at its full size, and from then on only moved, turned and sized as a
      // whole. The browser does that without redrawing it, so the fall stays smooth even while
      // the page is still busy; and being drawn large and shown smaller, it stays sharp.
      flyer.el.style.width = `${to.width}px`;
      document.body.append(flyer.el);
      const clamp = (t) => Math.min(1, Math.max(0, t));
      const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);
      // Milliseconds: it forms, holds, falls, settles.
      const FORM = 640, CROUCH = 260, FALL = 1750, SETTLE = 520;
      // Where it starts and lands, measured once and again only if the page moves under it.
      let end = home.getBoundingClientRect(), top = logo.getBoundingClientRect();
      const measure = () => { end = home.getBoundingClientRect(); top = logo.getBoundingClientRect(); };
      addEventListener("scroll", measure, { passive: true });
      addEventListener("resize", measure, { passive: true });
      // Its own clock: a frame the browser drops makes the move pause for that moment, never
      // skip ahead, so a busy page cannot make it jump.
      let t = -150, last = 0, wasTiny = null, waitingLight = true;
      const arrive = (now) => {
        t += last ? Math.min(now - last, 34) : 0;
        last = now;
        const unit = top.width / 54, start = { left: top.left - unit, top: top.top - 3 * unit, width: 56 * unit }; // its loop lies on the logo's
        const fall = clamp((t - FORM - CROUCH) / FALL), settle = clamp((t - FORM - CROUCH - FALL) / SETTLE);
        // Every part of the move starts from rest and changes speed gradually: nothing jumps.
        // It lets go and gathers speed as a falling thing does; it goes over at once, falls head
        // first, and rights itself late, like a cat.
        const down = fall * fall;
        const turn = 180 * smooth(clamp(fall / 0.32)) + 180 * smooth(clamp((fall - 0.66) / 0.28));
        // It forms at the loop's own size and drops as it is; it only grows into its full size on
        // the way down, evenly, with no swelling in the air.
        // It comes into being a touch small and settles to the loop's exact size as it becomes solid.
        const formed = clamp(t / FORM), arriving = 0.92 + 0.08 * (1 - (1 - formed) ** 3);
        const across = smooth(fall), size = (start.width + (end.width - start.width) * smooth(fall)) / end.width * arriving;
        const leave = [start.left + start.width / 2, start.top + start.width * (18 / 56)], land = [end.left + end.width / 2, end.top + end.height / 2];
        const cx = leave[0] + (land[0] - leave[0]) * across, cy = leave[1] + (land[1] - leave[1]) * down;
        // It holds still on the loop, exactly over it, then lets go; it stretches a little in the air
        // and lands in a soft squash that rocks out.
        const squash = fall === 1 ? 0.13 * Math.exp(-3.2 * settle) * Math.cos(settle * Math.PI * 2.5) * (1 - settle)
          : -0.04 * Math.sin(fall * Math.PI);
        // While it holds still on the loop it sits on whole screen pixels, so its edges are crisp.
        const snap = (v) => (fall ? v : Math.round(v * devicePixelRatio) / devicePixelRatio);
        flyer.el.style.transform = `translate(${snap(cx - end.width / 2)}px, ${snap(cy - end.height / 2 + Math.max(0, squash) * end.height * size * 0.5)}px) rotate(${turn.toFixed(2)}deg) scale(${(size * (1 + squash)).toFixed(4)}, ${(size * (1 - squash)).toFixed(4)})`;
        // As it lets go, the light on the header's loop sets off (style.css).
        if (fall > 0 && waitingLight) { waitingLight = false; document.documentElement.classList.remove("arriving"); }
        const tiny = size * end.width < 46;
        if (tiny !== wasTiny) flyer.el.classList.toggle("tiny", wasTiny = tiny); // drawn with fewer, bolder marks while very small (nimbus.css)
        flyer.el.style.opacity = String(smooth(clamp(t / (FORM * 0.7)))); // it is fully there, and clear, before it moves
        if (settle < 1) return requestAnimationFrame(arrive);
        flyer.el.remove();
        removeEventListener("scroll", measure);
        removeEventListener("resize", measure);
        home.style.visibility = "";
        rider.blink();
        hello();
      };
      // It looks down at where it is going.
      flyer.lookAt(to.left + to.width / 2, to.top + 300);
      requestAnimationFrame(arrive);
    };
    const loaded = document.readyState === "complete" ? Promise.resolve() : new Promise((done) => addEventListener("load", done, { once: true }));
    const patience = new Promise((done) => setTimeout(done, 4000)); // a slow image must not keep it away for long
    Promise.race([Promise.all([loaded, document.fonts?.ready]), patience]).then(() => requestAnimationFrame(() => requestAnimationFrame(arrival)));
  };

  // What gives a pasted error away, per track: [pattern, weight, what to call it].
  // A track is suggested at a weight of 3 or more, so one generic word never decides.
  const signals = {
    linux: ["doctor", [[/\b(systemctl|journalctl|systemd)\b|\.service\b/i, 3, "systemd"], [/\bselinux\b|avc: +denied/i, 3, "SELinux"],
      [/\b(apt-get|apt|dnf|yum|dpkg|rpm)\b/, 2, "packages"], [/No space left on device|Read-only file system|inodes?\b/i, 2, "disk"], [/\b(sshd|nginx|crond?|fstab|mount)\b/, 1, "a system service"]]],
    shell: ["doctor", [[/\b(ba)?sh: |line \d+: /, 3, "a shell message"], [/command not found|unbound variable|unexpected token|bad substitution|ambiguous redirect/, 3, "a shell error"],
      [/\bset -[euox]+\b|pipefail|\$\{?\w+\}?/, 1, "shell syntax"]]],
    python: ["fix", [[/Traceback \(most recent call last\)/, 4, "a Python traceback"], [/\b(ModuleNotFound|Import|Key|Type|Value|Attribute|Name|Indentation|Unicode\w*)Error\b/, 3, "a Python exception"],
      [/\b(pymysql|psycopg2?|sqlalchemy|boto3|botocore|django|flask|pip install|venv)\b/i, 3, "a Python library"], [/\.py\b/, 1, "a .py file"]]],
    docker: ["doctor", [[/\bdocker(-compose)?\b|\bDockerfile\b/i, 3, "Docker"], [/Error response from daemon|failed to solve|buildkit/i, 3, "the Docker daemon"],
      [/\b(container|image|registry|layer)s?\b/i, 1, "containers"]]],
    kubernetes: ["doctor", [[/\b(kubectl|helm|kubelet)\b/i, 3, "kubectl"], [/CrashLoopBackOff|ImagePullBackOff|ErrImagePull|OOMKilled|FailedScheduling|CreateContainerConfigError/, 3, "a Pod status"],
      [/\b(pods?|deployments?|namespaces?|ingress|pvc|nodes?)\b/i, 1, "Kubernetes objects"]]],
    ansible: ["doctor", [[/\bansible(-playbook)?\b/i, 3, "Ansible"], [/UNREACHABLE!|FAILED! =>|fatal: \[/, 3, "an Ansible task"], [/\b(playbook|inventory|become|vault)\b/i, 1, "a playbook"]]],
    terraform: ["doctor", [[/\b(terraform|tofu)\b/i, 3, "Terraform"], [/^\s*│ Error:|Error acquiring the state lock|\.tf line \d+/m, 3, "a Terraform error"],
      [/\b(tfstate|backend|provider|module)s?\b/i, 1, "state or providers"]]],
    aws: ["doctor", [[/\baws (s3|ec2|iam|sts|rds|lambda|eks|ecr)\b|\bbotocore\b|arn:aws:/i, 3, "AWS"], [/AccessDenied|UnauthorizedOperation|ExpiredToken|InvalidClientTokenId|NoCredentialsError|Throttling/, 3, "an AWS error"],
      [/\b(s3|ec2|iam|rds|lambda|vpc|cloudformation)\b/i, 1, "an AWS service"]]],
    actions: ["doctor", [[/##\[error\]|Process completed with exit code|github-actions\[bot\]|GITHUB_TOKEN/, 3, "a workflow run"], [/\bruns-on\b|\buses: |actions\/\w+/i, 2, "a workflow file"],
      [/\b(runner|workflow|job|step)s?\b/i, 1, "a pipeline"]]],
    devsecops: ["doctor", [[/\b(trivy|gitleaks|checkov|semgrep|codeql|zizmor|cosign|grype|syft|kubescape)\b/i, 3, "a scanner"], [/\bCVE-\d{4}-\d+|CKV2?_[A-Z]+_\d+|GHSA-[\w-]+/, 3, "a finding id"],
      [/\b(vulnerabilit(y|ies)|leaked|secret|sbom)\b/i, 1, "security"]]],
  };
  const suggest = (text) => Object.entries(signals)
    .map(([track, [tab, rules]]) => {
      const hits = rules.filter(([pattern]) => pattern.test(text));
      return { track, tab, score: hits.reduce((sum, [, weight]) => sum + weight, 0), why: hits.map(([, , label]) => label) };
    })
    .filter(({ score }) => score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  // "Fix an error now": a sheet that rises from the bottom edge and leaves the same way.
  // Drag it down or flick it to dismiss; it resists being pulled up past its open position.
  const sheet = () => {
    const dialog = document.querySelector(".sheet");
    const panel = dialog.querySelector(".sheet-panel");
    const input = dialog.querySelector("textarea");
    const results = dialog.querySelector(".sheet-results");
    let y = 0, halt = () => {};
    // Nimbus sits by the title and reads along (nimbus.js follows any text field); it brightens
    // when a track recognises the error and looks puzzled when none does.
    const helper = window.Nimbus.create({ coloured: true });
    dialog.querySelector(".sheet-top h2").prepend(helper.el);
    let verdict = "";
    const react = (now) => {
      if (now === verdict) return;
      verdict = now;
      if (now === "found") { helper.relax(); helper.nod(0.6); } // it nods and keeps its colours
      else if (now === "none") { helper.feel("wrong", { lasting: true }); helper.shrug(); }
      else helper.relax();
    };

    const offscreen = () => panel.offsetHeight + 24;
    const draw = (at) => {
      y = at;
      panel.style.transform = `translateY(${y}px)`;
      dialog.style.setProperty("--shade", Math.max(0, 1 - y / offscreen()).toFixed(3));
    };
    const settle = (to, velocity = 0, damping = 1) => {
      halt();
      halt = spring({ from: y, to, velocity, damping, response: 0.35, frame: draw, rest: to ? () => dialog.close() : undefined });
    };
    const dismiss = (velocity = 0) => settle(offscreen(), Math.max(velocity, 0));

    const result = ({ track, tab, why }) => {
      const card = document.getElementById(`track-${track}`);
      const link = document.createElement("a");
      link.className = `sheet-result t-${track}`;
      // The error travels in the fragment, which browsers never send to a server; the track site
      // fills its Fix search from it and then removes it from the address bar.
      link.href = `${card.querySelector(".go").href}#${tab}?q=${encodeURIComponent(input.value.trim().slice(0, 4000))}`;
      const name = document.createElement("strong");
      name.textContent = card.querySelector("h3").textContent;
      const reason = document.createElement("span");
      reason.textContent = `Mentions ${why.join(", ")}`;
      link.append(card.querySelector(".cmd").cloneNode(true), name, reason);
      const item = document.createElement("li");
      item.append(link);
      return item;
    };
    const show = () => {
      const text = input.value.trim();
      const found = text ? suggest(text) : [];
      results.replaceChildren(...found.map(result));
      if (text && !found.length) {
        const none = document.createElement("li");
        none.className = "sheet-none";
        none.textContent = "No track recognises this yet. Paste the line that names the tool or the error code, or browse every error under Find a fix.";
        results.append(none);
      }
      dialog.classList.toggle("has-results", found.length > 0);
      react(found.length ? "found" : text ? "none" : "");
    };

    document.querySelectorAll("[data-sheet]").forEach((trigger) => trigger.addEventListener("click", (event) => {
      event.preventDefault();
      if (!dialog.open) { dialog.showModal(); draw(offscreen()); }
      settle(0);
      input.focus();
    }));
    input.addEventListener("input", show);
    dialog.querySelector(".sheet-close").addEventListener("click", () => dismiss());
    dialog.addEventListener("cancel", (event) => { event.preventDefault(); dismiss(); });
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dismiss(); });
    drag(dialog.querySelector(".sheet-top"), "clientY", {
      start: () => { halt(); return y; },
      move: (want) => { draw(want < 0 ? -resist(-want, panel.offsetHeight) : want); return y; },
      release: (velocity) => {
        if (coast(y, velocity) > panel.offsetHeight / 2) dismiss(velocity);
        else settle(0, velocity, Math.abs(velocity) > 300 ? 0.8 : 1);
      },
    });
  };

  journey();
  sheet();
})();
