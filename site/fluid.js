// Motion primitives for physical, interruptible motion: things move with a spring that starts
// from where they are and how fast they are going, follow the pointer 1:1 from where they were
// grabbed, resist past their limits, and can be caught at any moment. With reduced motion a
// spring jumps straight to where it was going.
"use strict";

(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const still = () => reduced.matches;

  // A spring set by damping and response. Damping 1 settles without overshoot; below 1 it bounces.
  // Response is how quickly it gets there, in seconds. Returns a function that stops it.
  const spring = ({ from, to, velocity = 0, damping = 1, response = 0.4, frame, rest }) => {
    if (still()) { frame(to, 0); rest?.(); return () => {}; }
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
  // the last 100 ms (0 if the gesture paused, or if the browser cancelled it).
  const drag = (handle, axis, { start, move, release }) => {
    handle.addEventListener("pointerdown", (down) => {
      if (down.button !== 0 || down.target.closest("button, a")) return; // let controls inside the handle be clicked
      down.preventDefault(); // no text selection or native drag stealing the gesture
      handle.setPointerCapture(down.pointerId);
      const from = start();
      const grab = down[axis] - from;
      const trail = [[down.timeStamp, from]];
      const gesture = new AbortController();
      const { signal } = gesture;
      handle.addEventListener("pointermove", (event) => {
        trail.push([event.timeStamp, move(event[axis] - grab)]);
        if (trail.length > 5) trail.shift();
      }, { signal });
      const end = (up) => {
        gesture.abort();
        const recent = up.type === "pointerup" ? trail.filter(([t]) => up.timeStamp - t <= 100) : [];
        const [t0, p0] = recent[0] ?? [0, 0], [t1, p1] = recent[recent.length - 1] ?? [0, 0];
        release(t1 > t0 ? ((p1 - p0) / (t1 - t0)) * 1000 : 0);
      };
      handle.addEventListener("pointerup", end, { signal });
      handle.addEventListener("pointercancel", end, { signal });
    });
  };

  // A ball of dots that turns while work is in progress. Returns a canvas `size` CSS pixels across,
  // drawn at the screen's own resolution in the colour of the text around it. It turns for as long
  // as it is on the page; with reduced motion it is drawn once and stays still.
  const orb = (size, label = "Working") => {
    const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
    const px = Math.max(2, window.devicePixelRatio || 1), half = (size * px) / 2;
    canvas.className = "orb";
    canvas.width = canvas.height = size * px;
    canvas.style.width = canvas.style.height = `${size}px`;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", label);
    // Dots spread evenly over a sphere (a Fibonacci lattice), more of them on a larger orb.
    const count = Math.round(size * 2.6), golden = Math.PI * (3 - Math.sqrt(5));
    const dots = Array.from({ length: count }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / count, ring = Math.sqrt(1 - y * y);
      return [Math.cos(i * golden) * ring, y, Math.sin(i * golden) * ring];
    });
    const tilt = 0.42, cosT = Math.cos(tilt), sinT = Math.sin(tilt);
    const draw = (time) => {
      if (!canvas.isConnected) return;
      const turn = time * 0.0011, cos = Math.cos(turn), sin = Math.sin(turn), swell = 1 + 0.05 * Math.sin(time * 0.0025);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = getComputedStyle(canvas).color;
      for (const [x, y, z] of dots) {
        const rx = x * cos + z * sin, rz = z * cos - x * sin;
        const ry = y * cosT - rz * sinT, depth = (y * sinT + rz * cosT + 1) / 2; // 0 at the back, 1 at the front
        ctx.globalAlpha = 0.18 + 0.82 * depth;
        ctx.beginPath();
        ctx.arc(half + rx * half * 0.84 * swell, half + ry * half * 0.84 * swell, half * (0.035 + 0.06 * depth), 0, Math.PI * 2);
        ctx.fill();
      }
      if (!still()) requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
    return canvas;
  };

  window.Fluid = Object.freeze({ spring, resist, coast, drag, still, orb });
})();
