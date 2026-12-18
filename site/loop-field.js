"use strict";
// The Nimbus loop: a field of dots that flows round the DevOps loop (the ∞ of the Nimbus mark),
// each stretch in its track's colour. As the page scrolls past, the loop falls apart into dust. Drawn
// on a canvas, for show only: the track picker below names and links every track. With reduced motion
// it is drawn once and holds still, and scrolling does not move it. It pauses while it is off screen.
(() => {
  // Each track's colour, in the order of the journey: Linux, Bash, Python, Docker, Kubernetes,
  // Ansible, Terraform, AWS, GitHub Actions, DevSecOps.
  const COLOURS = ["#F2B33D", "#7BD64A", "#9C9AFF", "#3CC8E0", "#2997FF", "#FF6B7F", "#B294FF", "#FF9F40", "#FF7AC6", "#3DDC97"];
  const TAU = Math.PI * 2;
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  // A point on the loop (a lemniscate), x in [-1, 1].
  const loop = (t) => { const s = Math.sin(t), c = Math.cos(t), d = 1 + s * s; return [c / d, (s * c) / d]; };

  function start(host) {
    const canvas = document.createElement("canvas");
    canvas.className = "loop-canvas";
    canvas.setAttribute("aria-hidden", "true");
    host.prepend(canvas);
    const ctx = canvas.getContext("2d");
    // W x H is the canvas, which may be larger than the host so the dust can fall beyond it;
    // hw x hh is the host, and (ox, oy) where the host sits on the canvas.
    let W = 0, H = 0, hw = 0, hh = 0, ox = 0, oy = 0, dpr = 1, dots = [], visible = true, last = performance.now(), spin = 0;

    const build = () => {
      const n = Math.round(Math.min(2600, Math.max(900, hw * 1.9)));
      dots = Array.from({ length: n }, () => ({
        t: Math.random() * TAU, a: Math.random() * TAU, r: Math.pow(Math.random(), 0.9), size: 0.45 + Math.random() * 0.9,
        speed: 0.7 + Math.random() * 0.6,
        // How it falls away when the page scrolls: when it lets go (dots on the outside first), which
        // way it is thrown, how fast it falls, and how it sways and twinkles on the way down.
        delay: Math.random() * 0.55, throwX: (Math.random() - 0.5) * 2, throwY: Math.random() - 0.7, fall: 0.6 + Math.random() * 0.9,
        sway: Math.random() * TAU, twinkle: Math.random() * TAU,
      }));
    };
    const resize = () => {
      const box = host.getBoundingClientRect(), area = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = area.width; H = area.height; hw = box.width; hh = box.height; ox = box.left - area.left; oy = box.top - area.top;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      build();
    };

    // How far the page has scrolled past the field: 0 while it is fully in view, 1 once it has gone.
    // The host's text reads it too (--scatter), to fade out as the loop falls apart.
    const scattered = () => {
      if (host.dataset.scatter === "off" || still.matches) return 0; // no scroll-driven motion either
      const p = Math.min(1, Math.max(0, -host.getBoundingClientRect().top / (hh * 1.1)));
      host.style.setProperty("--scatter", p.toFixed(3));
      return p;
    };

    const draw = (now) => {
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000); last = Math.max(last, now);
      if (!still.matches) spin += dt;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      const p = scattered();
      // Placement, from the host's data attributes. Below 1100px, where style.css centres the headline,
      // the loop sits under it, with its own data-*-small values.
      const small = hw < 1100, opt = (name, fallback) => Number((small && host.dataset[`${name}Small`]) || host.dataset[name]) || fallback;
      const cx = ox + hw * (small ? 0.5 : opt("x", 0.5)), cy = oy + hh * opt("y", 0.5);
      const A = Math.min(hw * opt("width", 0.4), hh * 1.05), tube = A * 0.075;
      const yaw = Math.sin(spin * 0.25) * 0.45, pitch = 0.35, cyaw = Math.cos(yaw), syaw = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const project = (t, a, r, d = 0) => {
        const [x, y] = loop(t), [x2, y2] = loop(t + 0.01);
        let tx = x2 - x, ty = y2 - y; const len = Math.hypot(tx, ty) || 1; tx /= len; ty /= len;
        const off = r * tube, nx = -ty, ny = tx;
        let X = x * A + nx * Math.cos(a) * off, Y = y * A + ny * Math.cos(a) * off, Z = Math.sin(a) * off;
        const X1 = X * cyaw + Z * syaw, Z1 = -X * syaw + Z * cyaw;      // turn round the upright axis
        const Y1 = Y * cp - Z1 * sp, Z2 = Y * sp + Z1 * cp;             // tilt towards the viewer
        const f = 900 / (900 + Z2 + d);
        return [cx + X1 * f, cy + Y1 * f, f, Z2];
      };
      for (const dot of dots) {
        if (!still.matches) dot.t = (dot.t + dt * 0.12 * dot.speed) % TAU;
        const [x, y, f, z] = project(dot.t, dot.a, dot.r);
        const k = Math.floor((dot.t / TAU) * COLOURS.length) % COLOURS.length;
        const depth = Math.max(0.25, Math.min(1, 0.75 - z / (tube * 4)));
        // Falling apart: each dot lets go at its own moment, is thrown out across the whole width,
        // then drifts down like dust, swaying, and twinkles out.
        const q = Math.min(1, Math.max(0, (p - dot.delay * (1 - dot.r * 0.5)) / (1 - dot.delay)));
        const fx = dot.throwX * Math.max(W, hw) * 0.5 * q + Math.sin(dot.sway + q * 5) * 18 * q;
        const fy = (dot.throwY * 0.35 + dot.fall * q * q) * hh * q;
        const fade = q < 0.65 ? 1 : 1 - (q - 0.65) / 0.35;
        const glint = q > 0 ? 0.6 + 0.4 * Math.sin(dot.twinkle + spin * 6) : 1;
        if (fade <= 0) continue;
        ctx.globalAlpha = depth * 0.95 * fade * glint;
        ctx.fillStyle = COLOURS[k];
        ctx.beginPath();
        ctx.arc(x + fx, y + fy, dot.size * f * (1 + q * 0.6), 0, TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (visible && !still.matches) requestAnimationFrame(draw);
    };

    resize();
    new ResizeObserver(() => { resize(); if (still.matches) draw(performance.now()); }).observe(host);
    new IntersectionObserver(([entry]) => {
      const was = visible; visible = entry.isIntersecting;
      if (visible && !was) { last = performance.now(); requestAnimationFrame(draw); }
    }).observe(host);
    requestAnimationFrame(draw);
  }

  for (const host of document.querySelectorAll("[data-loop-field]")) start(host);
})();
