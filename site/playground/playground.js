// Playground page: a choice of apps to deploy, the steps and files of the chosen one beside an
// editor, one terminal and a small browser. The learner types every command; a step ticks itself
// off when what it asks for is really there. Everything is saved in this browser only, under one key.
"use strict";

(() => {
  const { HOME, APPS, dirOf, createWorld, serialize, mkdirs } = window.NimbusPlayground;
  const { STEPS, update, doneOf, ways } = window.NimbusPlaygroundSteps;
  const KEY = "nimbus:playground:apps";
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  const load = () => {
    try { for (const old of ["nimbus:playground", "nimbus:playground:cafe", "nimbus:playground:deploy"]) localStorage.removeItem(old); return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; }
  };
  let world;
  let app = null; // the app being deployed: its steps, help and files are the ones shown
  let current = null; // the file open in the editor, by its full path
  const home = (path) => path.replace(HOME, "~");
  let openStep = null; // the step shown in full: the next one to do, until the learner opens another
  let helpFor = 0; // the step whose help is open, if any
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify({ world: serialize(world) })); } catch { /* storage full or blocked: the session still works */ }
  };

  const button = (cls, text, act) => { const b = el("button", cls, text); b.type = "button"; b.addEventListener("click", act); return b; };
  function copy(text, from) {
    const done = () => { from.textContent = "Copied"; setTimeout(() => { from.textContent = "Copy"; }, 1400); };
    // The clipboard needs a secure page and permission; without them, the text is left selected to copy by hand.
    (navigator.clipboard?.writeText(text) ?? Promise.reject()).then(done, () => {
      const range = document.createRange();
      range.selectNodeContents(from.closest("li").querySelector("code, pre"));
      getSelection().removeAllRanges(); getSelection().addRange(range);
    });
  }
  const toTerminal = (line) => { $("pgx-in").value = line; $("pgx-in").focus(); };
  function putInEditor(file) {
    const path = `${dirOf(app)}/${file}`, has = world.read(path), text = APPS[app].solutions[file];
    if (has && has !== text && !window.confirm(`Replace what you wrote in ${file}?`)) return;
    if (!world.sys.fs.get(dirOf(app))) { print(`playground: clone the app first (step 1), so that ${home(dirOf(app))} exists for ${file}`, "err"); return; }
    edit(path);
    $("pgx-text").value = text;
    $("pgx-text").dispatchEvent(new Event("input"));
  }

  // One way through a step: each command with why, and the files to write, to copy or to take as they are.
  function help(step) {
    return step.how.map((item) => {
      const li = el("li");
      li.append(el("p", null, item.why));
      if (item.file) {
        const text = APPS[app].solutions[item.file];
        li.append(el("span", "path", item.file), el("pre", null, text));
        const acts = el("div", "pgx-acts");
        acts.append(button("pgx-key", "Copy", (e) => copy(text, e.currentTarget)), button("pgx-key", "Put in editor", () => putInEditor(item.file)));
        li.append(acts);
      } else {
        li.append(el("code", null, item.run));
        const acts = el("div", "pgx-acts");
        acts.append(button("pgx-key", "Copy", (e) => copy(item.run, e.currentTarget)), button("pgx-key", "To terminal", () => toTerminal(item.run)));
        li.append(acts);
      }
      return li;
    });
  }

  // Saving waits for a quiet moment, so a command's output is on screen before the work is written down.
  let saving = 0;
  const saveSoon = () => { clearTimeout(saving); saving = setTimeout(save, 250); };
  addEventListener("pagehide", save);

  // The apps to choose from, each with how far it has got. Choosing one shows its steps and files.
  function drawApps() {
    $("pgx-apps").replaceChildren(...Object.values(APPS).map((a) => {
      const done = doneOf(world, a.id).length;
      const pick = button(`pgx-app${a.id === app ? " on" : ""}`, null, () => choose(a.id));
      pick.append(el("strong", null, a.name), el("span", null, a.stack), el("small", null, done === 9 ? "Deployed ✓" : done ? `${done} of 9` : "Not started"));
      pick.setAttribute("aria-pressed", String(a.id === app));
      return pick;
    }));
    $("pgx-lede").textContent = APPS[app].blurb;
    $("pgx-files-title").textContent = `Files in ${home(dirOf(app))}`;
  }
  function choose(id) {
    if (id === app || busy) return;
    app = world.state.app = id;
    openStep = null; helpFor = 0;
    const dir = dirOf(app);
    openFile(world.read(`${dir}/README.md`) == null ? null : `${dir}/README.md`);
    // Moving to its folder is typed in the terminal like anything else, so it is plain what happened.
    if (world.sys.fs.get(dir)) exec(`cd ${home(dir)}`); else { drawApps(); drawSteps(); saveSoon(); }
  }

  // arrived: steps done by the last command, which mark their arrival.
  function drawSteps(arrived = []) {
    const steps = STEPS[app], done = doneOf(world, app);
    const next = steps.findIndex((_, i) => !done.includes(i + 1)) + 1;
    // On to the next step once one is done, unless its help is still being read.
    if (openStep === null || (arrived.length && helpFor !== openStep)) openStep = next;
    $("pgx-steps").replaceChildren(...steps.map((step, i) => {
      const n = i + 1, finished = done.includes(n), open = openStep === n;
      const item = el("li", `pgx-step${finished ? " done" : ""}${arrived.includes(n) ? " arrived" : ""}${n === next ? " current" : ""}`);
      const head = button("pgx-step-head", null, () => { openStep = open ? 0 : n; helpFor = 0; drawSteps(); });
      head.append(el("span", "mark", finished ? "✓" : String(n)), el("span", null, step.title));
      head.setAttribute("aria-expanded", String(open));
      item.append(head);
      if (n === next) item.setAttribute("aria-current", "step");
      if (!open) return item;
      const body = el("div", "pgx-step-body");
      body.append(el("p", null, step.text));
      if (n === steps.length && !finished) body.append(el("p", "pgx-ways", ways(world, app)));
      const helping = helpFor === n;
      const toggle = button("pgx-link pgx-help", helping ? "Hide the help" : finished ? "See how" : "Show me how", () => { helpFor = helping ? 0 : n; drawSteps(); });
      toggle.setAttribute("aria-expanded", String(helping));
      body.append(toggle);
      if (helping) { const list = el("ol", "pgx-how"); list.append(...help(step)); body.append(list); }
      item.append(body);
      return item;
    }));
    // The route at the top: the same steps, in one line. A stop opens its step below.
    $("pgx-rail").style.setProperty("--done", Math.max(0, (next || steps.length) - 1));
    $("pgx-rail").replaceChildren(...steps.map((step, i) => {
      const n = i + 1, finished = done.includes(n);
      const stop = button(`pgx-stop${finished ? " done" : ""}${arrived.includes(n) ? " arrived" : ""}${n === next ? " current" : ""}`, null, () => {
        openStep = n; helpFor = 0; drawSteps();
        $("pgx-steps").children[i].scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      });
      stop.append(el("span", "pgx-dot", finished ? "✓" : String(n)), el("span", null, step.stop));
      stop.setAttribute("aria-label", `Step ${n}: ${step.title}${finished ? ", done" : ""}`);
      if (n === next) stop.setAttribute("aria-current", "step");
      const li = el("li"); li.append(stop); return li;
    }));
    $("pgx-progress").textContent = done.length === steps.length ? "All done: deployed and reachable every way" : `${done.length} of ${steps.length} done`;
  }

  // The app's files, as the editor lists them: not git's, a virtual environment's or the café's page assets.
  const projectFiles = () => world.sys.fs.walk(dirOf(app))
    .filter((p) => world.sys.fs.isFile(p) && !world.sys.fs.get(p).bin && !/\/(\.git|\.venv|node_modules)\/|\/app\/static\//.test(p));

  function drawFiles() {
    const files = projectFiles();
    if (!files.length) { $("pgx-files").replaceChildren(el("li", "pgx-empty", "Nothing here yet: clone the app in the terminal.")); return; }
    $("pgx-files").replaceChildren(...files.map((path) => {
      const b = button(null, path.slice(dirOf(app).length + 1), () => openFile(path));
      if (path === current) b.setAttribute("aria-current", "true");
      const li = el("li"); li.append(b); return li;
    }));
  }

  function openFile(path) {
    current = path;
    const text = path && world.read(path);
    $("pgx-path").textContent = path ? home(path) : "No file open: nano FILE opens one";
    $("pgx-text").value = text ?? "";
    $("pgx-text").disabled = text == null;
    drawFiles();
  }

  let pending = 0;
  $("pgx-text").addEventListener("input", () => {
    if (!current) return;
    world.sys.fs.write(current, $("pgx-text").value);
    $("pgx-saved").textContent = "Saving…";
    clearTimeout(pending);
    pending = setTimeout(() => { save(); $("pgx-saved").textContent = "Saved"; }, 300);
  });
  $("pgx-text").addEventListener("keydown", (event) => {
    if (event.key !== "Tab" || event.shiftKey) return; // Shift+Tab still leaves the editor
    event.preventDefault();
    event.target.setRangeText("  ", event.target.selectionStart, event.target.selectionEnd, "end");
    event.target.dispatchEvent(new Event("input"));
  });

  // nano, vi or code FILE: opens (and makes, when new) a file of one of the apps in the editor.
  function edit(abs) {
    const id = Object.keys(APPS).find((a) => abs.startsWith(`${dirOf(a)}/`));
    if (!id) return false;
    if (!world.sys.fs.get(abs)) { mkdirs(world.sys.fs, abs.slice(0, abs.lastIndexOf("/"))); world.sys.fs.write(abs, ""); }
    if (id !== app) { app = world.state.app = id; openStep = null; helpFor = 0; drawApps(); drawSteps(); }
    openFile(abs);
    $("pgx-editor").scrollIntoView({ block: "nearest" });
    $("pgx-text").focus();
    return true;
  }

  // The browser: what a visitor to the URL would see, drawn from what the app answers. Text only:
  // nothing the app sends is ever run or inserted as HTML.
  const VIEWS = {
    cafe(base) {
      let data = null;
      try { data = JSON.parse(world.fetch(`${base}/api/menu`, { record: false }).body); } catch { /* no menu: the café cannot reach its database */ }
      if (!data) return [el("h3", null, "Nimbus Café"), el("p", null, "The menu did not load: the café cannot reach its database.")];
      const grid = el("ul", "pgx-menu");
      for (const item of data.items) {
        const li = el("li");
        const svg = world.fetch(base + item.image, { record: false });
        if (svg.status === 200) { const img = el("img"); img.alt = ""; img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.body)}`; li.append(img); }
        li.append(el("span", null, item.label || item.name), el("strong", null, Number(item.price).toFixed(2)));
        grid.append(li);
      }
      return [el("h3", null, "Nimbus Café"), grid];
    },
    notes(base) {
      let notes = null;
      try { notes = JSON.parse(world.fetch(`${base}/api/notes`, { record: false }).body); } catch { /* no notes: the API cannot reach Redis */ }
      if (!Array.isArray(notes)) return [el("h3", null, "Nimbus Notes"), el("p", null, "The notes did not load: the API cannot reach Redis.")];
      const list = el("ul", "pgx-notes");
      list.append(...notes.map((note) => el("li", null, note.text)));
      return [el("h3", null, "Nimbus Notes"), notes.length ? list : el("p", null, "No notes yet. Add one: curl -X POST with {\"text\": \"...\"} to /api/notes.")];
    },
  };
  // A page of plain HTML, as its headings, paragraphs and list items.
  function plainPage(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    const parts = [...doc.body.querySelectorAll("h1, h2, p, li")].map((node) => el({ H1: "h3", H2: "h4", P: "p", LI: "p" }[node.tagName], node.tagName === "LI" ? "pgx-item" : null, node.textContent.trim()));
    return parts.length ? parts : [el("pre", null, doc.body.textContent.trim())];
  }
  function browse(url) {
    const base = url.replace(/\/+$/, "");
    const page = world.fetch(`${base}/`, { record: false });
    $("pgx-browser").hidden = false;
    $("pgx-url").textContent = url;
    if (page.code) $("pgx-page").replaceChildren(el("h3", null, "This site can't be reached"), el("p", null, page.code === 6 ? `${base.replace(/^\w+:\/\//, "").split("/")[0]}'s server address could not be found.` : page.error));
    else $("pgx-page").replaceChildren(...(page.status === 200 && VIEWS[page.app] ? VIEWS[page.app](base) : plainPage(page.body)));
    $("pgx-browser").scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  // The terminal: one line in, its output under it.
  const out = $("pgx-out");
  const typed = [];
  let back = 0;
  const print = (text, cls) => { out.append(el("div", cls, text)); out.scrollTop = out.scrollHeight; };
  const promptText = () => {
    const sh = world.sys.term;
    const venv = sh.vars.get("VIRTUAL_ENV")?.value;
    return `${venv ? `(${venv.split("/").pop()}) ` : ""}dev@nimbus:${home(sh.cwd)}$`;
  };
  const prompt = () => {
    $("pgx-prompt").textContent = promptText();
    $("pgx-title").textContent = `dev@nimbus: ${home(world.sys.term.cwd)}`;
  };

  // Commands that take a while on a real machine take a moment here too, with the orb turning.
  const SLOW = /\b(docker\s+(build|pull|push|compose\s+up)|kind\s+create|helm\s+(install|upgrade)|pip3?\s+install|git\s+clone)\b/;
  let busy = false;
  function exec(line) {
    if (busy) return;
    print(`${promptText()} ${line}`, "cmd");
    if (!line.trim()) return;
    typed.push(line); back = typed.length;
    if (line.trim() === "clear") { out.replaceChildren(); return; }
    if (!SLOW.test(line) || window.Fluid.still()) { finish(line); return; }
    busy = true;
    $("pgx-busy").replaceChildren(window.Fluid.orb(26, "Running"));
    $("pgx-form").classList.add("busy");
    setTimeout(() => {
      busy = false;
      $("pgx-busy").replaceChildren();
      $("pgx-form").classList.remove("busy");
      finish(line);
      $("pgx-in").focus({ preventScroll: true });
    }, 700);
  }
  function finish(line) {
    let lines;
    try { lines = world.run(line); } catch { lines = [["playground: that command hit a limit of this simulation; check its quoting", "err"]]; }
    // Tools write progress to stderr too, so only a command that failed shows it as an error.
    const failed = world.sys.term.status !== 0;
    for (const [text, cls] of lines) print(text, failed && cls === "err" ? "err" : null);
    // A command can finish a step of any app, whichever one is on screen.
    let arrived = [];
    for (const id of Object.keys(APPS)) {
      const ticked = update(world, id);
      for (const n of ticked) print(`✓ ${APPS[id].name}, step ${n} done: ${STEPS[id][n - 1].title}.`, "done");
      if (id === app) arrived = ticked;
    }
    prompt();
    if (current && document.activeElement !== $("pgx-text")) {
      const text = world.read(current);
      if (text == null) openFile(null); else $("pgx-text").value = text;
    }
    drawFiles();
    drawApps();
    drawSteps(arrived);
    saveSoon();
  }
  $("pgx-form").addEventListener("submit", (event) => {
    event.preventDefault();
    if (busy) return;
    const line = $("pgx-in").value;
    $("pgx-in").value = "";
    exec(line);
  });
  $("pgx-in").addEventListener("keydown", (event) => {
    if (event.key === "l" && event.ctrlKey) { event.preventDefault(); out.replaceChildren(); return; }
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    back = Math.max(0, Math.min(typed.length, back + (event.key === "ArrowUp" ? -1 : 1)));
    $("pgx-in").value = typed[back] ?? "";
  });

  // Clear, and Expand: the terminal over the whole window, until Shrink or Escape.
  $("pgx-clear").addEventListener("click", () => { out.replaceChildren(); $("pgx-in").focus(); });
  function expand(on) {
    $("pgx-term").classList.toggle("big", on);
    document.documentElement.classList.toggle("pgx-locked", on);
    $("pgx-big").textContent = on ? "Shrink" : "Expand";
    $("pgx-big").setAttribute("aria-pressed", String(on));
    out.scrollTop = out.scrollHeight;
    $("pgx-in").focus();
  }
  $("pgx-big").addEventListener("click", () => expand(!$("pgx-term").classList.contains("big")));
  $("pgx-term").addEventListener("keydown", (event) => { if (event.key === "Escape" && $("pgx-term").classList.contains("big")) expand(false); });
  // A click in the output goes to the prompt, unless it was a drag to select text.
  out.addEventListener("click", () => { if (String(getSelection()) === "") $("pgx-in").focus(); });

  function start(saved) {
    world = createWorld(saved?.world);
    world.sys.onEdit = (abs) => { if (!edit(abs)) print("playground: the editor opens files inside an app's folder, such as ~/site/Dockerfile", "err"); };
    world.onOpen = browse;
    out.replaceChildren();
    openStep = null;
    helpFor = 0;
    $("pgx-browser").hidden = true;
    app = world.state.app = APPS[world.state.app] ? world.state.app : Object.keys(APPS)[0];
    const dir = dirOf(app), cloned = !!world.sys.fs.get(dir);
    openFile(cloned ? `${dir}/README.md` : null);
    if (cloned) world.run(`cd ${dir}`);
    prompt();
    drawApps();
    drawSteps();
    print(saved?.world
      ? "Welcome back: your files, images, containers and cluster are as you left them."
      : `Welcome. Pick an app above, then deploy it step by step, typing every command yourself. "Show me how" under a step reveals its commands when you are stuck.`);
  }

  $("pgx-reset").addEventListener("click", () => {
    if (!window.confirm("Start over? This deletes your files, images, containers, cluster and progress in this playground.")) return;
    try { localStorage.removeItem(KEY); } catch { /* storage blocked */ }
    start(null);
  });

  start(load());
})();
