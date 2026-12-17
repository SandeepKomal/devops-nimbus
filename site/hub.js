"use strict";
// Motion on this page follows Apple's fluid-interface rules: things move with a spring that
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

  // A spring in Apple's terms. Damping 1 settles without overshoot; below 1 it bounces.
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

  const header = document.querySelector(".top");
  const scrolled = () => header.classList.toggle("scrolled", scrollY > 4);
  addEventListener("scroll", scrolled, { passive: true });
  scrolled();

  // The hero journey: tap a stop, use the arrow keys, or drag the ring along the line.
  const journey = () => {
    const box = document.querySelector(".journey");
    const ring = box.querySelector(".ring");
    const detail = box.querySelector(".journey-detail");
    const stops = [...box.querySelectorAll(".stop")];
    const tracks = stops.map((s) => [...s.classList].find((c) => c.startsWith("t-")));
    let centres = [], current = -1, x = 0, speed = 0, halt = () => {};

    const draw = (at, velocity) => { x = at; speed = velocity; ring.style.transform = `translateX(${x}px)`; };
    const nearest = (at) => centres.reduce((best, c, i) => (Math.abs(c - at) < Math.abs(centres[best] - at) ? i : best), 0);
    const glide = (i, velocity = speed, damping = 1) => {
      halt();
      halt = spring({ from: x, to: centres[i], velocity, damping, frame: draw });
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

    stops.forEach((s, i) => s.querySelector("a").addEventListener("click", (event) => {
      event.preventDefault();
      select(i);
      glide(i);
    }));
    box.addEventListener("keydown", (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      const i = Math.min(stops.length - 1, Math.max(0, current + step));
      stops[i].querySelector("a").focus();
      select(i);
      glide(i);
    });
    drag(ring, "clientX", {
      start: () => { halt(); ring.classList.add("held"); return x; },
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
      const origin = box.getBoundingClientRect().left;
      centres = stops.map((s) => {
        const dot = s.querySelector(".dot").getBoundingClientRect();
        return dot.left + dot.width / 2 - origin;
      });
      halt();
      draw(centres[current], 0);
    }).observe(box);
    select(0);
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
