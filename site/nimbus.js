"use strict";
// Nimbus: the site's helper, on the hub and on every track. It reads a pasted error, names the
// tracks that explain it and opens their fix; suggests the next track; and keeps a few badges for
// the tracks a visitor has opened. Everything stays in this browser: nothing is sent anywhere.
(() => {
  const script = document.currentScript;
  const root = new URL(".", script.src);
  const quiet = matchMedia("(prefers-reduced-motion: reduce)");
  const STORE = "nimbus:tracks";

  // The suggested order, the folder each track is published in, and its name.
  const tracks = [
    ["linux", "linux", "Linux"], ["shell", "shell", "Bash"], ["python", "python", "Python"],
    ["docker", "docker", "Docker"], ["kubernetes", "kubernetes", "Kubernetes"], ["ansible", "ansible", "Ansible"],
    ["terraform", "terraform", "Terraform"], ["aws", "aws", "AWS"], ["actions", "github-actions", "GitHub Actions"],
    ["devsecops", "devsecops", "DevSecOps"],
  ].map(([id, folder, name]) => ({ id, folder, name, url: new URL(`${folder}/`, root).href }));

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
  // The error travels in the fragment, which browsers never send to a server; the track site
  // fills its Fix search from it and then removes it from the address bar.
  const fixLink = (id, tab, text) => `${tracks.find((t) => t.id === id).url}#${tab}?q=${encodeURIComponent(text.trim().slice(0, 4000))}`;

  // Badges for the tracks a visitor has opened, kept in this browser only.
  const badges = [
    ["First step", "Opened your first track", (seen) => seen.size >= 1],
    ["Containers", "Docker and Kubernetes", (seen) => seen.has("docker") && seen.has("kubernetes")],
    ["Automation", "Ansible, Terraform and GitHub Actions", (seen) => ["ansible", "terraform", "actions"].every((id) => seen.has(id))],
    ["Halfway", "Five tracks opened", (seen) => seen.size >= 5],
    ["Secure by default", "DevSecOps", (seen) => seen.has("devsecops")],
    ["Full loop", "All ten tracks", (seen) => seen.size === tracks.length],
  ];
  const read = () => {
    try {
      const list = JSON.parse(localStorage.getItem(STORE) || "[]");
      return new Set(Array.isArray(list) ? list.filter((id) => tracks.some((t) => t.id === id)) : []);
    } catch { return new Set(); }
  };
  const write = (seen) => { try { localStorage.setItem(STORE, JSON.stringify([...seen])); } catch { /* private mode: badges last this visit */ } };
  const earned = (seen) => badges.filter(([, , test]) => test(seen));

  const here = tracks.find((t) => location.href.startsWith(t.url));
  let fresh = false;
  if (here) {
    const seen = read(), before = earned(seen).length;
    seen.add(here.id); write(seen);
    fresh = earned(seen).length > before;
  }

  const svg = (tag, attrs, ...kids) => {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    node.append(...kids);
    return node;
  };
  const h = (tag, attrs = {}, ...kids) => {
    const [name, ...classes] = tag.split(".");
    const node = document.createElement(name);
    if (classes.length) node.className = classes.join(" ");
    for (const [k, v] of Object.entries(attrs)) if (v != null) node.setAttribute(k, v);
    node.append(...kids);
    return node;
  };
  // The character: a small cloud whose eyes blink and, with a mouse, glance at the pointer.
  const face = () => svg("svg", { class: "nimbus-face", viewBox: "0 0 32 24", "aria-hidden": "true" },
    svg("path", { d: "M9 21h15a6 6 0 0 0 .7-11.96A8.5 8.5 0 0 0 8.4 10.1 5.5 5.5 0 0 0 9 21z" }),
    svg("g", { class: "nimbus-eyes" }, svg("ellipse", { cx: "13", cy: "15", rx: "1.5", ry: "2" }), svg("ellipse", { cx: "19.5", cy: "15", rx: "1.5", ry: "2" })));

  // A sphere of dots that turns while Nimbus reads, drawn at the screen's own pixel density.
  const orb = (size) => {
    const canvas = h("canvas.nimbus-orb", { "aria-hidden": "true" });
    const ratio = Math.min(devicePixelRatio || 1, 3), n = 90, golden = Math.PI * (3 - Math.sqrt(5));
    canvas.width = canvas.height = Math.round(size * ratio);
    canvas.style.width = canvas.style.height = `${size}px`;
    const ctx = canvas.getContext("2d");
    const points = Array.from({ length: n }, (_, i) => {
      const y = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - y * y);
      return [Math.cos(golden * i) * r, y, Math.sin(golden * i) * r];
    });
    let frame = 0;
    const draw = (t) => {
      const a = t / 1400, cos = Math.cos(a), sin = Math.sin(a), half = canvas.width / 2;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = getComputedStyle(canvas).color;
      for (const [x, y, z] of points) {
        const rx = x * cos + z * sin, rz = z * cos - x * sin, near = (rz + 1) / 2;
        ctx.globalAlpha = 0.25 + 0.75 * near;
        ctx.beginPath();
        ctx.arc(half + rx * half * 0.8, half + y * half * 0.8, ratio * (0.6 + near), 0, Math.PI * 2);
        ctx.fill();
      }
      if (!quiet.matches && canvas.isConnected) frame = requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
    canvas.stop = () => cancelAnimationFrame(frame);
    return canvas;
  };

  const open = h("button.nimbus-open", { type: "button", "aria-haspopup": "dialog", "aria-label": "Ask Nimbus" }, face());
  if (fresh) open.classList.add("has-news");
  const log = h("div.nimbus-log", { "aria-live": "polite" });
  const input = h("textarea", { rows: "2", placeholder: "Paste an error message", "aria-label": "Error message", maxlength: "4000" });
  const form = h("form.nimbus-form", {}, input, h("button", { type: "submit" }, "Ask"));
  const chips = h("div.nimbus-chips");
  const close = h("button.nimbus-close", { type: "button", "aria-label": "Close" }, "×");
  const dialog = h("dialog.nimbus", { "aria-label": "Ask Nimbus" },
    h("div.nimbus-head", {}, face(), h("strong", {}, "Nimbus"), close), log, chips, form);

  const say = (...kids) => {
    const msg = h("div.nimbus-msg", {}, ...kids);
    log.append(msg);
    msg.scrollIntoView({ block: "nearest" });
    return msg;
  };
  const mine = (text) => log.append(h("div.nimbus-msg.mine", {}, text));
  // A short pause with the orb, so an answer reads as an answer; none when motion is reduced.
  const think = (answer) => {
    const spinner = orb(36), wait = say(spinner);
    wait.classList.add("thinking");
    setTimeout(() => { spinner.stop(); wait.remove(); answer(); }, quiet.matches ? 0 : 450);
  };

  const ask = (text) => {
    mine(text.length > 160 ? `${text.slice(0, 160)}…` : text);
    think(() => {
      const found = suggest(text);
      if (!found.length) {
        say(h("p", {}, "No track recognises this yet. Paste the line that names the tool or the error code."));
        return;
      }
      say(h("p", {}, found.length > 1 ? "These tracks explain it:" : "This track explains it:"),
        h("ul.nimbus-links", {}, ...found.map(({ track, tab, why }) => {
          const t = tracks.find((x) => x.id === track);
          return h("li", {}, h("a", { class: `t-${track}`, href: fixLink(track, tab, text) }, `Open the fix in ${t.name}`),
            h("span", {}, ` · mentions ${why.join(", ")}`));
        })));
    });
  };
  const next = () => {
    const seen = read();
    const t = tracks.find((x) => !seen.has(x.id) && x !== here);
    mine("Where should I go next?");
    think(() => t
      ? say(h("p", {}, seen.size ? `You've opened ${seen.size} of ${tracks.length} tracks. Next in order: ` : "Start at the beginning: "),
        h("a.nimbus-cta", { class: `nimbus-cta t-${t.id}`, href: t.url }, `${t.name} ›`))
      : say(h("p", {}, "You've opened every track. Paste an error any time and I'll find its fix.")));
  };
  const showBadges = () => {
    mine("My badges");
    think(() => {
      const seen = read(), got = new Set(earned(seen));
      const forget = h("button.nimbus-forget", { type: "button" }, "Forget my progress");
      forget.addEventListener("click", () => {
        try { localStorage.removeItem(STORE); } catch { /* nothing stored */ }
        say(h("p", {}, "Done. Nothing about your visits is kept now."));
      });
      say(h("p", {}, `${got.size} of ${badges.length} badges · ${seen.size} of ${tracks.length} tracks opened. Kept in this browser only.`),
        h("ul.nimbus-badges", {}, ...badges.map((b) => h(got.has(b) ? "li.got" : "li", {}, h("strong", {}, b[0]), h("span", {}, b[1])))),
        forget);
    });
  };

  for (const [label, run] of [["Paste an error", () => input.focus()], ["What's next?", next], ["My badges", showBadges]]) {
    const chip = h("button", { type: "button" }, label);
    chip.addEventListener("click", run);
    chips.append(chip);
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return input.focus();
    input.value = "";
    ask(text);
  });
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); form.requestSubmit(); }
  });
  open.addEventListener("click", () => {
    open.classList.remove("has-news");
    if (!log.childElementCount) say(h("p", {}, here ? `Hi, I'm Nimbus. Stuck in ${here.name}? Paste the error and I'll find its fix.` : "Hi, I'm Nimbus. Paste an error and I'll find the track that fixes it."));
    dialog.showModal();
    input.focus();
  });
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });

  // The eyes glance toward the pointer, a pixel or two at most.
  const look = (event) => {
    const box = open.getBoundingClientRect();
    const dx = event.clientX - (box.left + box.width / 2), dy = event.clientY - (box.top + box.height / 2);
    const d = Math.hypot(dx, dy) || 1;
    open.querySelector(".nimbus-eyes").style.transform = `translate(${(dx / d * 1.2).toFixed(2)}px, ${(dy / d * 0.9).toFixed(2)}px)`;
  };

  const mount = () => {
    const theme = document.querySelector("header .theme");
    if (!theme) return;
    theme.before(open);
    document.body.append(dialog);
    if (matchMedia("(pointer: fine)").matches && !quiet.matches) addEventListener("pointermove", look, { passive: true });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();

  window.Nimbus = { suggest, fixLink };
})();
