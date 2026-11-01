"use strict";
// The hero journey: tap a stop, or drag the ring along the line and let go.
// The ring follows the pointer from where it was grabbed, resists past the ends,
// and on release a spring carries it to the stop its momentum points at. The
// spring starts from the ring's live position and speed, so it can be caught mid-flight.
(() => {
  const header = document.querySelector(".top");
  const scrolled = () => header.classList.toggle("scrolled", scrollY > 4);
  addEventListener("scroll", scrolled, { passive: true });
  scrolled();

  const journey = document.querySelector(".journey");
  const ring = journey.querySelector(".ring");
  const detail = journey.querySelector(".journey-detail");
  const stops = [...journey.querySelectorAll(".stop")];
  const tracks = stops.map((stop) => [...stop.classList].find((c) => c.startsWith("t-")));
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  let centres = [], current = -1, x = 0, speed = 0, frame = 0;

  const measure = () => {
    const box = journey.getBoundingClientRect();
    centres = stops.map((stop) => {
      const dot = stop.querySelector(".dot").getBoundingClientRect();
      return dot.left + dot.width / 2 - box.left;
    });
  };
  const nearest = (at) => centres.reduce((best, c, i) => (Math.abs(c - at) < Math.abs(centres[best] - at) ? i : best), 0);
  const draw = () => { ring.style.transform = `translateX(${x}px)`; };

  // Past either end the ring follows less and less: soft, not a wall.
  const resist = (over) => {
    const span = journey.clientWidth;
    return (over * span * 0.55) / (span + 0.55 * Math.abs(over));
  };

  // A spring in Apple's terms: damping 1 settles without overshoot, below 1 bounces.
  const settle = (to, velocity, damping) => {
    cancelAnimationFrame(frame);
    if (still.matches) { x = to; speed = 0; draw(); return; }
    const response = 0.4, stiffness = (2 * Math.PI / response) ** 2, friction = (4 * Math.PI * damping) / response;
    speed = velocity;
    let last = performance.now();
    const step = (now) => {
      const dt = Math.min(Math.max(now - last, 0) / 1000, 1 / 30);
      last = now;
      speed += (-stiffness * (x - to) - friction * speed) * dt;
      x += speed * dt;
      if (Math.abs(x - to) < 0.5 && Math.abs(speed) < 10) { x = to; speed = 0; }
      draw();
      if (x !== to) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  };

  const select = (i) => {
    if (i === current) return;
    stops[current]?.classList.remove("on");
    stops[current]?.querySelector("a").removeAttribute("aria-current");
    current = i;
    stops[i].classList.add("on");
    stops[i].querySelector("a").setAttribute("aria-current", "step");
    ring.className = `ring ${tracks[i]}`;
    const card = document.getElementById(`track-${tracks[i].slice(2)}`);
    detail.className = `journey-detail ${tracks[i]}`;
    detail.replaceChildren(...[".cmd", "h3", "p:not(.meta)", ".go"].map((part) => card.querySelector(part).cloneNode(true)));
    detail.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: "ease-out" });
  };

  stops.forEach((stop, i) => stop.querySelector("a").addEventListener("click", (event) => {
    event.preventDefault();
    select(i);
    settle(centres[i], speed, 1);
  }));

  journey.addEventListener("keydown", (event) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const i = Math.min(stops.length - 1, Math.max(0, current + step));
    stops[i].querySelector("a").focus();
    select(i);
    settle(centres[i], speed, 1);
  });

  ring.addEventListener("pointerdown", (down) => {
    down.preventDefault(); // no text selection or native drag stealing the gesture
    cancelAnimationFrame(frame); // catch it where it is, mid-flight or not
    ring.setPointerCapture(down.pointerId);
    ring.classList.add("held");
    const grab = down.clientX - x;
    const trail = [[down.timeStamp, x]];
    const gesture = new AbortController();

    const move = (event) => {
      const want = event.clientX - grab, first = centres[0], last = centres[centres.length - 1];
      x = want < first ? first - resist(first - want) : want > last ? last + resist(want - last) : want;
      trail.push([event.timeStamp, x]);
      if (trail.length > 5) trail.shift();
      draw();
      select(nearest(x));
    };
    const release = (up) => {
      gesture.abort();
      ring.classList.remove("held");
      // Speed over the last 100 ms only: a flick that paused before letting go is not a throw,
      // and a gesture the browser cancelled settles where it is.
      const recent = up.type === "pointerup" ? trail.filter(([t]) => up.timeStamp - t <= 100) : [];
      const [t0, x0] = recent[0] ?? [0, x], [t1, x1] = recent[recent.length - 1] ?? [0, x];
      const velocity = t1 > t0 ? ((x1 - x0) / (t1 - t0)) * 1000 : 0;
      // Where a flick would coast to, using scroll-like deceleration (0.998 per ms).
      const i = nearest(x + (velocity / 1000) * (0.998 / (1 - 0.998)));
      select(i);
      settle(centres[i], velocity, Math.abs(velocity) > 300 ? 0.8 : 1);
    };
    const { signal } = gesture;
    ring.addEventListener("pointermove", move, { signal });
    ring.addEventListener("pointerup", release, { signal });
    ring.addEventListener("pointercancel", release, { signal });
  });

  // Only a change of width moves the stops; the detail text changing height must not.
  let width = 0;
  new ResizeObserver(([entry]) => {
    if (entry.contentRect.width === width) return;
    width = entry.contentRect.width;
    measure();
    cancelAnimationFrame(frame);
    x = centres[current];
    draw();
  }).observe(journey);
  select(0);
})();
