// The playground world: one bash shell over one file system, with git, Python, Docker (Compose and a
// registry) and curl simulated on top of it; cluster.js adds kind, kubectl and Helm. It runs the
// apps in apps.js: Nimbus Site (nginx), Nimbus Café (Python, PostgreSQL) and Nimbus Notes (Node.js, Redis). Everything the
// tools change lives in `state`, plain data that the page saves in this browser. Nothing here runs real
// software or reaches the network. No DOM access, so tests/check_playground.js drives it under Node.
"use strict";

(function (root) {
  const { System, FS, globToRe } = root.ShellSim;
  const { parseYaml, digest, lineDiff } = root.NimbusFormats;
  const HOME = "/home/dev";
  const APPS = root.NimbusPlaygroundApps;
  const remoteOf = (id) => `https://git.nimbus.local/${id}.git`;
  const dirOf = (id) => `${HOME}/${id}`;
  const SEED_AUTHOR = "DevOps Nimbus <nimbus@example.invalid>";
  const PLACES = ["Office, level 3", "Studio, level 1", "Lab, level 5", "Front desk"];
  const PACKAGES = { psycopg: "3.2.3", "psycopg-binary": "3.2.3", "typing-extensions": "4.12.2" };
  // Public images the simulated Docker Hub has. Anything else is "pull access denied".
  const HUB = {
    python: { kind: "python", tags: /^3(\.\d+)*(-slim|-alpine|-bookworm|-slim-bookworm)?$/ },
    postgres: { kind: "postgres", tags: /^1[4-7](\.\d+)?(-alpine)?$/ },
    registry: { kind: "registry", tags: /^2(\.\d+)*$/ },
    ubuntu: { kind: "os", tags: /^(2[0-4]\.04|latest)$/ },
    alpine: { kind: "os", tags: /^(3\.\d+|latest)$/ },
    debian: { kind: "os", tags: /^(bookworm|bullseye|12|11)(-slim)?$/ },
    node: { kind: "node", tags: /^(1[68]|2[0-4]|lts)(\.\d+)*(-alpine|-slim|-bookworm|-bookworm-slim)?$/ },
    nginx: { kind: "nginx", tags: /^(1\.\d+(\.\d+)?|stable|mainline|latest|alpine)(-alpine)?(-slim)?$/ },
    "nginxinc/nginx-unprivileged": { kind: "nginx", user: "101", unprivileged: true, tags: /^(1\.\d+(\.\d+)?|stable|mainline|latest|alpine)(-alpine)?(-slim)?$/ },
    redis: { kind: "redis", tags: /^([67](\.\d+)*|alpine|latest)(-alpine)?$/ },
  };
  const PORTS = { postgres: 5432, redis: 6379 };
  const WELCOME = "<!DOCTYPE html>\n<html>\n<head>\n<title>Welcome to nginx!</title>\n</head>\n<body>\n<h1>Welcome to nginx!</h1>\n<p>If you see this page, the nginx web server is successfully installed and\nworking. Further configuration is required.</p>\n</body>\n</html>\n";
  const nginxPage = (status, text) => ({ status, body: `<html>\n<head><title>${status} ${text}</title></head>\n<body>\n<center><h1>${status} ${text}</h1></center>\n<hr><center>nginx</center>\n</body>\n</html>\n` });

  // The menu as db/init.sql creates it, and name -> price in cents.
  const ROWS = [...String(APPS.cafe.files["db/init.sql"]).matchAll(/\('(\w+)',\s*'([^']*)',\s*'([^']*)',\s*'([^']*)',\s*(\d+)\.(\d\d)/g)]
    .map(([, name, category, label, description, whole, cents]) => ({ name, category, label, description, cents: Number(whole) * 100 + Number(cents) }));
  const MENU = Object.fromEntries(ROWS.map((r) => [r.name, r.cents]));

  // Python's json.dumps: ", " and ": " separators, floats keep their ".0".
  const pyjson = (v) => {
    if (Array.isArray(v)) return `[${v.map(pyjson).join(", ")}]`;
    if (v && typeof v === "object") return v.float != null ? (Number.isInteger(v.float) ? `${v.float}.0` : String(v.float)) : `{${Object.entries(v).map(([k, x]) => `${JSON.stringify(k)}: ${pyjson(x)}`).join(", ")}}`;
    return JSON.stringify(v);
  };
  const money = (cents) => ({ float: cents / 100 });
  // A utility context with some fields replaced; Ctx methods live on its prototype, so spreading loses them.
  const withCtx = (c, extra) => Object.assign(Object.create(c), extra);

  // The café's app.py as the playground runs it: recognised from its source, never executed.
  function readApp(src) {
    const t = String(src ?? "");
    const lineOf = (re) => t.split("\n").findIndex((l) => re.test(l)) + 1;
    return {
      ok: /^def price_order\(/m.test(t) && /^class Handler\(/m.test(t),
      dbDefault: /^DATABASE_URL\s*=\s*os\.(?:environ\.get|getenv)\(\s*["']DATABASE_URL["']\s*,\s*["'][^"']+["']\s*\)/m.test(t),
      dbLine: lineOf(/^DATABASE_URL\s*=/),
      importLine: lineOf(/^import psycopg/),
      port: Number(/^PORT\s*=\s*int\(\s*os\.(?:environ\.get|getenv)\(\s*["']PORT["']\s*,\s*["'](\d+)["']\s*\)\s*\)/m.exec(t)?.[1]) || 0,
    };
  }

  // Decimal("0.20") as basis points, or null where Python's Decimal() would raise.
  const rate = (s) => (/^\s*\d+(\.\d{1,4})?\s*$/.test(String(s)) ? Math.round(Number(s) * 10000) : null);

  // price_order: total in cents, tax included, rounded half to even like Decimal.quantize. Throws on bad input.
  function priceOrder(items, bp) {
    if (!items || typeof items !== "object" || Array.isArray(items) || !Object.keys(items).length) throw new Error("empty order");
    for (const [name, q] of Object.entries(items)) {
      if (!(name in MENU) || !Number.isInteger(q) || q < 1 || q > 50) throw new Error("unknown item or bad quantity");
    }
    const sub = Object.entries(items).reduce((s, [name, q]) => s + MENU[name] * q, 0);
    const x = sub * (10000 + bp), whole = Math.floor(x / 10000), rest = x - whole * 10000;
    return rest > 5000 || (rest === 5000 && whole % 2) ? whole + 1 : whole;
  }

  // --- Dockerfiles and images ---------------------------------------------------------------------
  const tagOf = (ref) => (/:[\w.-]+$/.test(ref.split("/").pop()) ? ref : `${ref}:latest`);
  // A public image by its reference: what a container of it is, or null when Docker Hub has none.
  const hubImage = (ref) => {
    const full = tagOf(ref), k = full.lastIndexOf(":");
    const known = HUB[full.slice(0, k)];
    if (!known || !known.tags.test(full.slice(k + 1))) return null;
    return { tag: full, kind: known.kind, base: known.kind, built: false, unprivileged: !!known.unprivileged, workdir: "/", env: {}, files: {}, user: known.user || "", cmd: [], packages: false, digests: [] };
  };
  const uidOf = (user) => (!user || user === "root" ? 0 : /^\d+$/.test(user) ? Number(user) : null);
  const short = (id) => id.slice(7, 19);

  function parseDockerfile(text) {
    const steps = [];
    const lines = String(text || "").replace(/\\\n/g, " ").split("\n");
    for (const [k, raw] of lines.entries()) {
      const line = raw.trim();
      if (!line || line.startsWith("#")) continue;
      const m = /^([A-Za-z]+)\s+(.*)$/.exec(line);
      const op = m?.[1].toUpperCase();
      if (!m || !["FROM", "WORKDIR", "COPY", "ADD", "ENV", "EXPOSE", "USER", "CMD", "RUN", "LABEL", "ARG", "ENTRYPOINT", "HEALTHCHECK"].includes(op)) {
        return { error: `dockerfile parse error on line ${k + 1}: unknown instruction: ${line.split(/\s+/)[0]}` };
      }
      steps.push({ op, arg: m[2].trim(), line: k + 1 });
    }
    if (steps[0]?.op !== "FROM") return { error: "failed to solve: no build stage in current context" };
    return { steps };
  }
  const execForm = (arg) => { try { const v = JSON.parse(arg); if (Array.isArray(v)) return v.map(String); } catch { /* shell form */ } return ["/bin/sh", "-c", arg]; };

  // What a container of this image does when it starts: one of the apps, or the error it stops with.
  function startApp(image, cmd, env) {
    let argv = cmd || [];
    if (argv[0] === "/bin/sh" && argv[1] === "-c") argv = argv[2].trim().split(/\s+/);
    const missing = { exit: 127, log: `exec: "${argv[0] || ""}": executable file not found in $PATH` };
    if (image.base === "nginx") return argv.length && !/(^|\/)nginx$/.test(argv[0]) ? missing : startSite(image);
    const runtime = { python: /^(python3?|\/usr\/local\/bin\/python3?)$/, node: /^(node|\/usr\/local\/bin\/node)$/ }[image.base];
    if (!runtime || !runtime.test(argv[0] || "")) return missing;
    const file = argv[1] ? (argv[1].startsWith("/") ? argv[1] : `${image.workdir}/${argv[1]}`.replace(/\/+/g, "/")) : null;
    if (!file) return { exit: 0, log: "" };
    const read = (p) => image.files[p];
    if (image.base === "node") return file in image.files ? bootNotes(image.files[file], file, env, image.packages, read) : { exit: 1, log: `node:internal/modules/cjs/loader:1228\n  throw err;\n  ^\n\nError: Cannot find module '${file}'` };
    if (!(file in image.files)) return { exit: 2, log: `python3: can't open file '${file}': [Errno 2] No such file or directory` };
    return boot(readApp(image.files[file]), file, env, image.packages, read);
  }

  // nginx: serves what was copied into its html folder. Only the unprivileged image can start without root.
  function startSite(image) {
    if (!image.unprivileged && uidOf(image.user) !== 0) return { exit: 1, log: 'nginx: [emerg] mkdir() "/var/cache/nginx/client_temp" failed (13: Permission denied)' };
    const html = "/usr/share/nginx/html";
    const own = Object.keys(image.files).some((f) => f.startsWith(`${html}/`));
    return { app: own ? "site" : "nginx", port: image.unprivileged ? 8080 : 80, page: (p) => image.files[`${html}${p.endsWith("/") ? `${p}index.html` : p}`] ?? (!own && p === "/" ? WELCOME : null), log: "/docker-entrypoint.sh: Configuration complete; ready for start up\nnginx: start worker processes" };
  }

  // Nimbus Notes' start-up, as server.js does it: recognised from its source, never executed.
  function bootNotes(src, file, env, packages, read) {
    if (!/createServer/.test(src) || !/\/api\/notes/.test(src)) return { exit: 1, log: `(playground) ${file} is not Nimbus Notes' server.js, so it cannot run here` };
    if (!packages) return { exit: 1, log: `node:internal/modules/cjs/loader:1228\n  throw err;\n  ^\n\nError: Cannot find module 'redis'\nRequire stack:\n- ${file}` };
    const port = Number(env.PORT || 3000);
    const dir = file.slice(0, file.lastIndexOf("/"));
    return { app: "notes", port, url: env.REDIS_URL || "redis://localhost:6379", page: (p) => (p === "/" ? read(`${dir}/public/index.html`) : null), log: `Nimbus Notes on :${port}` };
  }

  // The café's start-up, in the order app.py does it.
  function boot(app, file, env, packages, read) {
    if (!app.ok) return { exit: 1, log: `(playground) ${file} is not the café's app.py, so it cannot run here` };
    if (!packages) return { exit: 1, log: `Traceback (most recent call last):\n  File "${file}", line ${app.importLine}, in <module>\n    import psycopg\nModuleNotFoundError: No module named 'psycopg'` };
    const url = env.DATABASE_URL ?? (app.dbDefault ? "postgresql://cafe:cafe@localhost:5432/cafe" : null);
    if (url == null) return { exit: 1, log: `Traceback (most recent call last):\n  File "${file}", line ${app.dbLine}, in <module>\n    DATABASE_URL = os.environ["DATABASE_URL"]\n                   ~~~~~~~~~~^^^^^^^^^^^^^^^^\n  File "<frozen os>", line 714, in __getitem__\nKeyError: 'DATABASE_URL'` };
    const bp = rate(env.TAX_RATE ?? "0.20");
    if (bp == null) return { exit: 1, log: `Traceback (most recent call last):\n  File "${file}", line 16, in <module>\n    TAX_RATE = Decimal(os.environ.get("TAX_RATE", "0.20"))\n                       ^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^^\ndecimal.InvalidOperation: [<class 'decimal.ConversionSyntax'>]` };
    const port = Number(env.PORT || app.port || 8080);
    const dir = file.slice(0, file.lastIndexOf("/"));
    return { app: "cafe", port, url, bp, page: (p) => read(`${dir}/static${p === "/" ? "/index.html" : p}`), log: `Nimbus Café on :${port}` };
  }

  // --- the world ------------------------------------------------------------------------------------
  function freshState() {
    return {
      git: { config: {}, repos: {}, remotes: {} },
      venvs: {},
      images: {}, tags: {},
      containers: [], volumes: {}, networks: ["bridge", "host", "none"],
      jobs: {}, forwards: [],
      cluster: null,
      next: 0x3f2a9c,
    };
  }

  // saved = { nodes: {path: node}, state } from serialize(), or undefined for a fresh start.
  function createWorld(saved) {
    const state = saved?.state ? JSON.parse(JSON.stringify(saved.state)) : freshState();
    const tools = {};
    const world = { state, HOME };
    const image = (ref) => state.images[state.tags[tagOf(ref)]];

    // A request reaches whatever listens on a host port: a container's published port, the café started
    // with python3, or a kubectl port-forward.
    function listener(port) {
      for (const box of state.containers) if (box.running && box.ports.some((p) => p.host === port)) return { box, inside: box.ports.find((p) => p.host === port).inside };
      if (state.jobs.python?.port === port) return { host: hostRun() };
      const fwd = state.forwards.find((f) => f.port === port);
      if (fwd && tools.forward) return tools.forward(fwd);
      return null;
    }

    // The data service a client reaches at host:port from where it runs: { store, box, ip }, or
    // { error: "dns" } when the name leads nowhere and { error: "refused", ip } when nothing listens there.
    function reach(host, port, where, kind) {
      if (where.pod) return tools.resolve(where.pod, host, port);
      const local = host === "localhost" || host === "127.0.0.1";
      let box;
      if (where.box) {
        if (local) return { error: "refused", ip: "127.0.0.1" }; // inside a container, localhost is the container itself
        // Docker's embedded DNS answers container names on user-defined networks, not on the default bridge.
        box = state.containers.find((b) => b.running && b.networks.some((n) => n !== "bridge" && where.box.networks.includes(n)) && (b.name === host || b.alias === host));
        if (!box) return { error: "dns" };
      } else {
        if (!local) return { error: "dns" };
        box = state.containers.find((b) => b.running && b.ports.some((p) => p.host === port));
      }
      const ip = local ? "127.0.0.1" : "172.18.0.3";
      return box?.kind === kind && port === PORTS[kind] ? { store: state.volumes[box.volume], box, ip } : { error: "refused", ip };
    }

    // The café's connection to PostgreSQL, with psycopg's own words when it fails: { db } or { error }.
    function connectPg(url, where) {
      const m = /^postgres(?:ql)?:\/\/([^:@/]+)(?::([^@/]*))?@([^:/]+)(?::(\d+))?\/(\w+)/.exec(url || "");
      if (!m) return { error: `missing "=" after "${url}" in connection info string` };
      const [, user, password = "", host, port = "5432"] = m;
      const r = reach(host, Number(port), where, "postgres");
      if (r.error === "dns") return { error: `failed to resolve host '${host}': [Errno -2] Name or service not known` };
      if (r.error) return { error: `connection failed: connection to server at "${r.ip}", port ${port} failed: Connection refused\n\tIs the server running on that host and accepting TCP/IP connections?` };
      if (r.box?.starting) { r.box.starting = false; return { error: `connection failed: connection to server at "${r.ip}", port 5432 failed: FATAL:  the database system is starting up` }; }
      if (user !== "cafe" || password !== r.store.password) return { error: `connection failed: connection to server at "${r.ip}", port 5432 failed: FATAL:  password authentication failed for user "${user}"` };
      return { db: r.store };
    }

    // The café answering one HTTP request, as app.py does.
    function serveCafe(run, where, req) {
      const url = new URL(req.path, "http://localhost");
      const reply = (status, body) => ({ status, body: pyjson(body) });
      // Without db/init.sql there are no tables: psycopg raises UndefinedTable, which app.py does not catch,
      // so the request dies without an answer.
      const noTables = () => { if (where.box) where.box.log += 'psycopg.errors.UndefinedTable: relation "menu" does not exist\n'; return { status: -1 }; };
      const withDb = (fn, tables = true) => { const r = connectPg(run.url, where); return r.error ? reply(503, { status: "degraded", database: "unreachable", detail: r.error.split("\n")[0] }) : tables && !r.db.menu ? noTables() : fn(r.db); };
      if (req.method === "POST") {
        if (url.pathname !== "/api/orders") return reply(404, { error: "not found" });
        let order;
        try { order = JSON.parse(req.body || "{}"); } catch { return reply(400, { error: "unknown item, bad quantity or unknown place" }); }
        if (!order || !PLACES.includes(order.deliver_to)) return reply(400, { error: "unknown item, bad quantity or unknown place" });
        const r = connectPg(run.url, where);
        if (r.error) return reply(503, { error: "the database is unreachable" });
        if (!r.db.menu) return noTables();
        let total;
        try { total = priceOrder(order.items, run.bp); } catch { return reply(400, { error: "unknown item, bad quantity or unknown place" }); }
        const id = r.db.next++;
        r.db.orders.push({ id, items: order.items, deliver_to: order.deliver_to, total, at: "2026-11-16T10:00:00+00:00" });
        return reply(201, { id, total: money(total) });
      }
      if (!url.pathname.startsWith("/api/")) {
        const page = run.page(url.pathname);
        return page == null ? reply(404, { error: "not found" }) : { status: 200, body: page };
      }
      switch (url.pathname) {
        case "/api/health": return withDb(() => reply(200, { status: "ok", database: "ok" }), false);
        case "/api/menu": return withDb(() => reply(200, { places: PLACES, items: ROWS.map((r) => ({ name: r.name, category: r.category, label: r.label, description: r.description, price: money(r.cents), image: `/img/${r.name}.svg` })) }));
        case "/api/quote": {
          const items = {};
          for (const [name, q] of url.searchParams) { if (!/^\s*[-+]?\d+\s*$/.test(q)) return reply(400, { error: "unknown item or bad quantity" }); items[name] = Number(q); }
          return withDb(() => { try { return reply(200, { total: money(priceOrder(items, run.bp)) }); } catch { return reply(400, { error: "unknown item or bad quantity" }); } });
        }
        case "/api/orders": return withDb((db) => reply(200, db.orders.slice(-10).reverse().map((o) => ({ id: o.id, items: o.items, deliver_to: o.deliver_to, total: money(o.total), at: o.at }))));
        default: return reply(404, { error: "not found" });
      }
    }

    // Nimbus Notes answering one HTTP request, as server.js does (Node's JSON has no spaces).
    function serveNotes(run, where, req) {
      const url = new URL(req.path, "http://localhost");
      const reply = (status, body) => ({ status, body: JSON.stringify(body) });
      if (req.method === "GET" && url.pathname === "/") return { status: 200, body: run.page("/") };
      const m = /^redis:\/\/([^:/]+)(?::(\d+))?/.exec(run.url);
      const r = m ? reach(m[1], Number(m[2] || 6379), where, "redis") : { error: "dns" };
      if (r.error) return reply(503, { status: "degraded", redis: "unreachable" });
      if (req.method === "GET" && url.pathname === "/api/health") return reply(200, { status: "ok", redis: "ok" });
      if (req.method === "GET" && url.pathname === "/api/notes") return reply(200, r.store.notes.slice(0, 50));
      if (req.method === "POST" && url.pathname === "/api/notes") {
        let text;
        try { text = JSON.parse(req.body).text; } catch { text = null; }
        if (typeof text !== "string" || !text.trim() || text.length > 200) return reply(400, { error: "text must be 1 to 200 characters" });
        const note = { id: r.store.next++, text: text.trim() };
        r.store.notes.unshift(note);
        return reply(201, note);
      }
      return reply(404, { error: "not found" });
    }

    // nginx answering one HTTP request for a file.
    function serveSite(run, req) {
      if (req.method !== "GET") return nginxPage(405, "Not Allowed");
      const page = run.page(new URL(req.path, "http://localhost").pathname);
      return page == null ? nginxPage(404, "Not Found") : { status: 200, body: page };
    }

    // A running app answering one HTTP request, marked with which app it is.
    function serve(run, where, req) {
      const r = run.app === "cafe" ? serveCafe(run, where, req) : run.app === "notes" ? serveNotes(run, where, req) : serveSite(run, req);
      return { ...r, app: run.app };
    }

    function serveRegistry(box, req) {
      const url = new URL(req.path, "http://localhost");
      if (url.pathname === "/v2/" || url.pathname === "/v2") return { status: 200, body: "{}" };
      if (url.pathname === "/v2/_catalog") return { status: 200, body: JSON.stringify({ repositories: Object.keys(box.store).sort() }) + "\n" };
      const m = /^\/v2\/(.+)\/tags\/list$/.exec(url.pathname);
      if (m && box.store[m[1]]) return { status: 200, body: JSON.stringify({ name: m[1], tags: Object.keys(box.store[m[1]]).sort() }) + "\n" };
      return { status: 404, body: '{"errors":[{"code":"NAME_UNKNOWN","message":"repository name not known to registry"}]}\n' };
    }

    // What answers on a host port: { status, body, via } or "refused". Status 0 is a reset connection,
    // -1 a connection closed without an answer.
    function answer(port, req) {
      const l = listener(port);
      if (!l) return "refused";
      if (typeof l === "function") return l(req);
      if (l.pod) return l.run ? { ...serve(l.run, { pod: l.pod }, req), via: "port-forward" } : "refused";
      if (l.box?.kind === "kindnode") return tools.node ? tools.node(l.inside, req) : "refused";
      if (l.host) return l.host.exit == null ? serve(l.host, {}, req) : "refused";
      const { box, inside } = l;
      if (box.kind === "registry") return inside === 5000 ? serveRegistry(box, req) : { status: 0 };
      if (box.kind === "app" && inside === box.run.port) return { ...serve(box.run, { box }, req), via: box.project ? "compose" : "docker" };
      return { status: 0 }; // published to a port nothing listens on inside: the connection is reset
    }

    const NODE_IP = "172.18.0.2";
    // Where a host name leads from this machine: "local", the kind node, or nowhere. /etc/hosts first, as the resolver does.
    const resolveIp = (host) => (world.sys.fs.get("/etc/hosts")?.text || "").split("\n").map((l) => l.replace(/#.*/, "").trim().split(/\s+/)).find((w) => w.length > 1 && w.slice(1).includes(host))?.[0] || host;
    function resolveHost(host) {
      const entry = (world.sys.fs.get("/etc/hosts")?.text || "").split("\n").map((l) => l.replace(/#.*/, "").trim().split(/\s+/)).find((w) => w.length > 1 && w.slice(1).includes(host));
      const ip = entry ? entry[0] : host;
      if (/^(localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|::1)$/.test(ip)) return "local";
      if (ip === NODE_IP && state.cluster) return "node";
      if (tools.isLb?.(ip)) return "lb";
      // Pod and Service addresses exist only inside the cluster: from here, packets go nowhere.
      if (/^10\.(96|244)\.\d+\.\d+$/.test(ip)) return "void";
      return null;
    }

    // One HTTP request from this machine, as curl or a browser makes it: { status, body, via } or { code, error } as curl reports it.
    function fetch(url, opts = {}) {
      const m = /^(?:(https?):\/\/)?([^/:?#\s]+)(?::(\d+))?([^#\s]*)/.exec(url);
      if (!m) return { code: 3, error: "URL rejected: No host part in the URL" };
      const [, scheme = "http", host, p, path] = m;
      const port = Number(p || (scheme === "https" ? 443 : 80));
      const where = resolveHost(host);
      if (!where) return { code: 6, error: `Could not resolve host: ${host}` };
      const req = { method: opts.method || "GET", body: opts.body || "", path: path || "/", host: opts.host || host };
      if (where === "void") return { code: 28, error: `Failed to connect to ${host} port ${port} after 10002 ms: Timeout was reached` };
      const r = where === "node" ? tools.node(port, req) : where === "lb" ? tools.lb(resolveIp(host), port, req) : answer(port, req);
      if (!r || r === "refused") return { code: 7, error: `Failed to connect to ${host} port ${port} after 0 ms: Couldn't connect to server` };
      if (scheme === "https" && !r.tls) return { code: 35, error: "OpenSSL/3.0.13: error:0A00010B:SSL routines::wrong version number" };
      if (r.tls && scheme === "https" && !opts.insecure) return { code: 60, error: "SSL certificate problem: self-signed certificate\nMore details here: https://curl.se/docs/sslcerts.html" };
      if (r.status === 0) return { code: 56, error: "Recv failure: Connection reset by peer" };
      if (r.status === -1) return { code: 52, error: "Empty reply from server" };
      if (r.via && r.status < 400 && opts.record !== false) ((state.reached ||= {})[r.app] ||= {})[r.via] = true;
      return r;
    }

    // curl's own code reads net[url]: the answer fetch() already worked out for this request.
    let answered = null;
    const net = new Proxy({}, { get: () => (answered ? () => answered : undefined) });

    // --- containers ---
    function boxStart(box) {
      box.running = true; box.exit = 0; box.log = box.log || "";
      if (box.kind === "kindnode") return;
      const img = state.images[box.imageId];
      if (img.kind === "postgres") {
        if (!box.env.POSTGRES_PASSWORD) { box.running = false; box.exit = 1; box.log += "Error: Database is uninitialized and superuser password is not specified.\n       You must specify POSTGRES_PASSWORD to a non-empty value for the\n       superuser. For example, \"-e POSTGRES_PASSWORD=password\" on \"docker run\".\n"; return; }
        box.kind = "postgres";
        box.volume = box.volume || `anon-${box.id}`;
        // initdb runs only on an empty data directory: an existing volume keeps its password and tables.
        if (!state.volumes[box.volume]) {
          state.volumes[box.volume] = { password: box.env.POSTGRES_PASSWORD, orders: [], next: 1, menu: !!box.init };
          box.log += `${box.init ? "/usr/local/bin/docker-entrypoint.sh: running /docker-entrypoint-initdb.d/init.sql\n" : ""}PostgreSQL init process complete; ready for start up.\n`;
        } else box.log += "PostgreSQL Database directory appears to contain a database; Skipping initialization\n";
        box.log += "LOG:  database system is ready to accept connections\n";
        return;
      }
      if (img.kind === "registry") { box.kind = "registry"; box.store = box.store || {}; box.blobs = box.blobs || {}; box.log += 'level=info msg="listening on [::]:5000"\n'; return; }
      if (img.kind === "redis") {
        box.kind = "redis";
        box.volume = box.volume || `anon-${box.id}`;
        state.volumes[box.volume] ||= { notes: [], next: 1 };
        box.log += "* Ready to accept connections tcp\n";
        return;
      }
      if (!img.built && img.kind !== "nginx") { box.running = false; return; } // a bare base image has nothing to keep it running
      const run = startApp(img, box.cmd, { ...img.env, ...box.env });
      if (run.exit != null) { box.running = false; box.exit = run.exit; box.log += run.log ? run.log + "\n" : ""; return; }
      box.kind = "app"; box.run = run; box.log += run.log + "\n";
    }
    const portsOf = (box) => box.ports.map((p) => `${p.bind || "0.0.0.0"}:${p.host}->${p.inside}/tcp`).join(", ");
    const findBox = (ref) => state.containers.find((b) => b.name === ref || (ref.length >= 3 && b.id.startsWith(ref)));
    function stopBox(box) { box.running = false; box.run = null; }

    // Pull a public image from the simulated Docker Hub. Returns the image or null after the error.
    function pullHub(c, ref, quiet) {
      const hub = hubImage(ref);
      if (!hub) { c.err(`Error response from daemon: pull access denied for ${tagOf(ref).split(":")[0]}, repository does not exist or may require 'docker login': denied: requested access to the resource is denied\n`); return null; }
      if (!image(hub.tag)) {
        const id = digest(`hub:${hub.tag}`), k = hub.tag.lastIndexOf(":"), name = hub.tag.slice(0, k);
        state.images[id] = { ...hub, id };
        state.tags[hub.tag] = id;
        if (!quiet) c.out(`${hub.tag.slice(k + 1)}: Pulling from ${name.includes("/") ? name : `library/${name}`}\nDigest: ${digest(hub.tag)}\nStatus: Downloaded newer image for ${hub.tag}\n`);
      }
      return image(hub.tag);
    }

    // docker build: reads the Dockerfile from the context and records the image it would make.
    function build(c, tag, context, dockerfile, quiet) {
      const text = c.fs.get(dockerfile)?.text;
      const fail = (msg) => { c.err(`ERROR: failed to build: ${msg}\n`); return null; };
      if (text == null) return fail(`failed to solve: failed to read dockerfile: open ${FS.base(dockerfile)}: no such file or directory`);
      const parsed = parseDockerfile(text);
      if (parsed.error) return fail(parsed.error);
      const ignore = (c.fs.get(`${context}/.dockerignore`)?.text || "").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"))
        .map((p) => globToRe(p.replace(/^\/|\/$/g, "").replace(/^\*\*\//, "")));
      const ignored = (rel) => ignore.some((re) => rel.split("/").some((_, k, parts) => re.test(parts.slice(0, k + 1).join("/")) || re.test(parts.slice(k).join("/"))));
      const from = parsed.steps[0].arg.split(/\s+/)[0];
      const base = image(from) || pullHub(c, from, true);
      if (!base) return fail(`failed to solve: ${from}: failed to resolve source metadata for docker.io/library/${tagOf(from)}: pull access denied, repository does not exist or may require authorization`);
      const img = { kind: "app", base: base.base, built: true, unprivileged: !!base.unprivileged, workdir: "/", env: {}, files: {}, user: base.user || "", cmd: [], packages: false, digests: [], users: [] };
      const fsSteps = parsed.steps.filter((s) => ["FROM", "WORKDIR", "COPY", "ADD", "RUN"].includes(s.op));
      const log = [`[+] Building 3.1s (${fsSteps.length + 4}/${fsSteps.length + 4}) FINISHED`, " => [internal] load build definition from Dockerfile", ` => [internal] load metadata for docker.io/library/${tagOf(from)}`, " => [internal] load .dockerignore"];
      for (const step of parsed.steps) {
        const n = fsSteps.indexOf(step) + 1, label = ` => [${n}/${fsSteps.length}] ${step.op} ${step.arg}`;
        const words = step.arg.split(/\s+/).filter((w) => !w.startsWith("--"));
        if (step.op === "FROM") { log.push(` => [1/${fsSteps.length}] FROM docker.io/library/${tagOf(from)}`); continue; }
        if (step.op === "WORKDIR") img.workdir = FS.norm(img.workdir, step.arg);
        if (step.op === "ENV") {
          const pairs = step.arg.includes("=") ? step.arg.match(/[\w.]+=("[^"]*"|\S+)/g) || [] : [step.arg.replace(/\s+/, "=")];
          for (const pair of pairs) { const k = pair.indexOf("="); img.env[pair.slice(0, k)] = pair.slice(k + 1).replace(/^"|"$/g, ""); }
        }
        if (step.op === "USER") img.user = words[0].split(":")[0];
        if (step.op === "CMD") img.cmd = execForm(step.arg);
        if (step.op === "ENTRYPOINT") img.entry = execForm(step.arg);
        if (step.op === "COPY" || step.op === "ADD") {
          if (words.length < 2) return fail(`dockerfile parse error on line ${step.line}: COPY requires at least two arguments`);
          const dest = words.at(-1), srcs = words.slice(0, -1);
          const toDir = dest.endsWith("/") || dest === "." || srcs.length > 1;
          for (const src of srcs) {
            const rel = FS.norm("/", src).slice(1);
            const at = rel ? `${context}/${rel}` : context;
            const node = c.fs.get(at);
            if (!node || ignored(rel)) {
              log.push(`${label}`, "------", ` > [${n}/${fsSteps.length}] ${step.op} ${step.arg}:`, "------", `Dockerfile:${step.line}`);
              c.err(log.join("\n") + "\n");
              return fail(`failed to solve: failed to compute cache key: failed to calculate checksum of ref: "/${rel}": not found`);
            }
            const target = FS.norm(img.workdir, dest);
            if (node.type === "file") img.files[toDir || c.fs.isDir(target) ? `${target}/${FS.base(at)}`.replace(/\/+/g, "/") : target] = node.text;
            else for (const p of c.fs.walk(at)) {
              const r = p.slice(at.length + 1), whole = rel ? `${rel}/${r}` : r;
              if (c.fs.isFile(p) && !ignored(whole) && !whole.startsWith(".git/") && !whole.startsWith(".venv/")) img.files[`${target}/${r}`.replace(/\/+/g, "/")] = c.fs.get(p).text;
            }
          }
        }
        if (step.op === "RUN") {
          const pip = /\bpip3?\s+install\b([^&|;]*)/.exec(step.arg);
          if (pip) {
            if (base.base !== "python") { c.err(log.concat(label, `0.21 /bin/sh: 1: pip: not found`).join("\n") + "\n"); return fail(`process "/bin/sh -c ${step.arg}" did not complete successfully: exit code: 127`); }
            const req = /-r\s+(\S+)/.exec(pip[1]);
            if (req && !(FS.norm(img.workdir, req[1]) in img.files)) {
              c.err(log.concat(label, `0.84 ERROR: Could not open requirements file: [Errno 2] No such file or directory: '${req[1]}'`).join("\n") + "\n");
              return fail(`process "/bin/sh -c ${step.arg}" did not complete successfully: exit code: 1`);
            }
            if (req || /psycopg/.test(pip[1])) img.packages = true;
          }
          const npm = /\bnpm\s+(ci|install|i)\b/.exec(step.arg);
          if (npm) {
            const has = (f) => FS.norm(img.workdir, f) in img.files;
            const stop = (code, line) => { c.err(log.concat(label, line).join("\n") + "\n"); return fail(`process "/bin/sh -c ${step.arg}" did not complete successfully: exit code: ${code}`); };
            if (base.base !== "node") return stop(127, "0.19 /bin/sh: npm: not found");
            if (!has("package.json")) return stop(254, `0.61 npm error code ENOENT\n0.61 npm error path ${FS.norm(img.workdir, "package.json")}\n0.61 npm error enoent Could not read package.json: Error: ENOENT: no such file or directory`);
            if (npm[1] === "ci" && !has("package-lock.json")) return stop(1, "0.58 npm error The `npm ci` command can only install with an existing package-lock.json or\n0.58 npm error npm-shrinkwrap.json with lockfileVersion >= 1.");
            img.packages = true;
          }
          const user = /\b(?:useradd|adduser)\b.*?\b([a-z_][\w-]*)\s*$/.exec(step.arg);
          if (user) img.users.push(user[1]);
        }
        if (n) log.push(label);
      }
      if (img.entry) img.cmd = [...img.entry, ...(parsed.steps.some((s) => s.op === "CMD") ? img.cmd : [])];
      img.id = digest(JSON.stringify(img));
      state.images[img.id] = img;
      state.tags[tag] = img.id;
      log.push(" => exporting to image", ` => => writing image ${img.id}`, ` => => naming to docker.io/library/${tag}`);
      if (quiet) c.out(img.id + "\n"); else c.err(log.join("\n") + "\n");
      return img;
    }

    // docker run's flags, shared with Compose.
    function runBox(c, opts) {
      const img = opts.image;
      if (opts.name && state.containers.some((b) => b.name === opts.name)) { c.err(`docker: Error response from daemon: Conflict. The container name "/${opts.name}" is already in use by container "${findBox(opts.name).id}". You have to remove (or rename) that container to be able to reuse that name.\n`); return null; }
      for (const p of opts.ports) {
        const taken = listener(p.host);
        if (taken && !(typeof taken === "function")) { c.err(`docker: Error response from daemon: driver failed programming external connectivity on endpoint ${opts.name || "cafe"}: Bind for ${p.bind || "0.0.0.0"}:${p.host} failed: port is already allocated.\n`); return null; }
      }
      const id = digest(`box${state.next++}`).slice(7);
      const box = { id, name: opts.name || `cafe_${id.slice(0, 6)}`, alias: opts.alias, imageId: img.id, image: opts.ref, cmd: opts.cmd?.length ? opts.cmd : img.cmd, env: opts.env, ports: opts.ports, networks: opts.networks || ["bridge"], volume: opts.volume, project: opts.project, service: opts.service, restart: opts.restart || "no", log: "", running: false, ...mountsOf(c, opts.mounts || []) };
      state.containers.push(box);
      boxStart(box);
      return box;
    }

    // -v / volumes entries: a named volume for PostgreSQL's or Redis's data, and init.sql bound into /docker-entrypoint-initdb.d.
    function mountsOf(c, mounts) {
      const out = {};
      for (const spec of mounts) {
        const [src, dst = ""] = String(spec).split(":");
        if (/^(\/var\/lib\/postgresql\/data|\/data$)/.test(dst) && !/^[./~]/.test(src)) out.volume = c.volumePrefix ? `${c.volumePrefix}${src}` : src;
        if (/^\/docker-entrypoint-initdb\.d/.test(dst) && /^[./~]/.test(src)) {
          const abs = c.path(src.replace(/^~/, HOME));
          const files = c.fs.isDir(abs) ? c.fs.list(abs).map((f) => `${abs}/${f}`) : [abs];
          out.init = files.some((f) => /CREATE TABLE[^;]*\bmenu\b/i.test(c.fs.get(f)?.text || ""));
        }
      }
      if (out.volume && !(out.volume in state.volumes)) state.volumes[out.volume] = null;
      return out;
    }

    function parsePort(spec) {
      const parts = String(spec).split(":");
      const inside = Number(parts.pop().replace(/\/tcp$/, "")), host = Number(parts.pop() ?? inside), bind = parts.pop();
      return Number.isInteger(host) && Number.isInteger(inside) ? { host, inside, ...(bind ? { bind } : {}) } : null;
    }

    function docker(c) {
      const [sub, ...rest] = c.args;
      const sub2 = sub === "image" || sub === "container" ? rest.shift() : sub;
      switch (sub === "image" && sub2 === "ls" ? "images" : sub === "image" && sub2 === "rm" ? "rmi" : sub2) {
        case "build": {
          let tag = null, file = null, context = null, quiet = false;
          for (let i = 0; i < rest.length; i++) {
            if (rest[i] === "-t" || rest[i] === "--tag") tag = rest[++i];
            else if (rest[i] === "-f" || rest[i] === "--file") file = rest[++i];
            else if (rest[i] === "-q" || rest[i] === "--quiet") quiet = true;
            else if (!rest[i].startsWith("-")) context = rest[i];
          }
          if (!context) { c.err('ERROR: docker: \'docker buildx build\' requires 1 argument\n\nUsage:  docker buildx build [OPTIONS] PATH | URL | -\n'); return 1; }
          const ctx = c.path(context);
          return build(c, tagOf(tag || "cafe"), ctx, file ? c.path(file) : `${ctx}/Dockerfile`, quiet) ? 0 : 1;
        }
        case "images": {
          const rows = Object.entries(state.tags).sort();
          c.out("REPOSITORY              TAG         IMAGE ID       SIZE\n" + rows.map(([t, id]) => { const k = t.lastIndexOf(":"); const img = state.images[id]; return `${t.slice(0, k).padEnd(23)} ${t.slice(k + 1).padEnd(11)} ${short(id)}   ${{ postgres: "276MB", registry: "25.4MB", redis: "41.4MB", python: "171MB", node: "157MB", nginx: "48.3MB" }[img.kind === "app" ? img.base : img.kind] || "78MB"}`; }).join("\n") + (rows.length ? "\n" : ""));
          return 0;
        }
        case "inspect": {
          const refs = rest.filter((a) => !a.startsWith("-") && rest[rest.indexOf(a) - 1] !== "--format" && rest[rest.indexOf(a) - 1] !== "-f");
          const fmt = rest[rest.indexOf("--format") + 1] || rest[rest.indexOf("-f") + 1];
          const out = [];
          for (const ref of refs) {
            const img = image(ref);
            if (!img) { c.err(`Error: No such image: ${ref}\n`); return 1; }
            const data = { Id: img.id, RepoTags: Object.keys(state.tags).filter((t) => state.tags[t] === img.id), RepoDigests: img.digests, Config: { User: img.user, Env: Object.entries(img.env).map(([k, v]) => `${k}=${v}`), Cmd: img.cmd, WorkingDir: img.workdir } };
            const field = /^\{\{\s*(json\s+)?\.(\w+)(?:\.(\w+))?\s*\}\}$/.exec(fmt || "");
            if (fmt && !field) { c.err("(playground) --format here reads {{.Field}} or {{json .Field}} only\n"); return 1; }
            const v = field ? (field[3] ? data[field[2]]?.[field[3]] : data[field[2]]) : null;
            out.push(field ? (field[1] || typeof v === "object" ? JSON.stringify(v) : String(v ?? "")) : JSON.stringify([data], null, 4));
          }
          c.out(out.join("\n") + "\n");
          return 0;
        }
        case "tag": {
          const [from, to] = rest;
          const img = from && image(from);
          if (!to) { c.err('"docker tag" requires exactly 2 arguments.\n\nUsage:  docker tag SOURCE_IMAGE[:TAG] TARGET_IMAGE[:TAG]\n'); return 1; }
          if (!img) { c.err(`Error response from daemon: No such image: ${from}\n`); return 1; }
          state.tags[tagOf(to)] = img.id;
          return 0;
        }
        case "rmi": {
          for (const ref of rest.filter((a) => !a.startsWith("-"))) {
            const t = tagOf(ref);
            if (!state.tags[t]) { c.err(`Error response from daemon: No such image: ${t}\n`); return 1; }
            const id = state.tags[t];
            const user = state.containers.find((b) => b.imageId === id && b.image === t);
            if (user && Object.values(state.tags).filter((x) => x === id).length === 1) { c.err(`Error response from daemon: conflict: unable to remove repository reference "${t}" (must force) - container ${user.id.slice(0, 12)} is using its referenced image ${short(id)}\n`); return 1; }
            delete state.tags[t];
            c.out(`Untagged: ${t}\n`);
            if (!Object.values(state.tags).includes(id)) { delete state.images[id]; c.out(`Deleted: ${id}\n`); }
          }
          return 0;
        }
        case "push": {
          const ref = tagOf(rest.find((a) => !a.startsWith("-")) || "");
          const img = image(ref);
          if (!img) { c.err(`An image does not exist locally with the tag: ${ref.replace(/:latest$/, "")}\n`); return 1; }
          const m = /^(localhost|127\.0\.0\.1):(\d+)\/(.+):([\w.-]+)$/.exec(ref);
          if (!m) { c.out(`The push refers to repository [docker.io/library/${ref.split(":")[0]}]\n`); c.err("denied: requested access to the resource is denied\n"); return 1; }
          const l = listener(Number(m[2]));
          if (!l || !l.box || l.box.kind !== "registry") { c.err(`Get "http://${m[1]}:${m[2]}/v2/": dial tcp 127.0.0.1:${m[2]}: connect: connection refused\n`); return 1; }
          const reg = l.box, d = digest(`manifest:${img.id}`);
          (reg.store[m[3]] ||= {})[m[4]] = d;
          reg.blobs[d] = img.id;
          img.manifest = d;
          if (!rest.includes("-q") && !rest.includes("--quiet")) c.out(`The push refers to repository [${m[1]}:${m[2]}/${m[3]}]\n${short(digest(img.id + "a"))}: Pushed\n${short(digest(img.id + "b"))}: Pushed\n${short(digest(img.id + "c"))}: Pushed\n${m[4]}: digest: ${d} size: 1782\n`);
          else c.out(`${ref}\n`);
          return 0;
        }
        case "pull": {
          const ref = tagOf(rest.find((a) => !a.startsWith("-")) || "");
          const quiet = rest.includes("-q") || rest.includes("--quiet");
          const m = /^(localhost|127\.0\.0\.1):(\d+)\/(.+):([\w.-]+)$/.exec(ref);
          if (!m) {
            const had = image(ref);
            const img = pullHub(c, ref, quiet || had);
            if (img && had && !quiet) c.out(`Status: Image is up to date for ${ref}\n`);
            if (img && quiet) c.out(`docker.io/library/${ref}\n`);
            return img ? 0 : 1;
          }
          const l = listener(Number(m[2]));
          if (!l || !l.box || l.box.kind !== "registry") { c.err(`Error response from daemon: Get "http://${m[1]}:${m[2]}/v2/": dial tcp 127.0.0.1:${m[2]}: connect: connection refused\n`); return 1; }
          const d = l.box.store[m[3]]?.[m[4]];
          if (!d) { c.err(`Error response from daemon: manifest for ${ref} not found: manifest unknown: manifest unknown\n`); return 1; }
          const id = l.box.blobs[d];
          const had = state.tags[ref] === id && state.images[id];
          if (!state.images[id]) { c.err(`Error response from daemon: (playground) the registry still lists ${ref}, but its image was deleted from this machine before the push finished\n`); return 1; }
          state.tags[ref] = id;
          const img = state.images[id], name = `${m[1]}:${m[2]}/${m[3]}@${d}`;
          if (!img.digests.includes(name)) img.digests.push(name);
          if (quiet) c.out(`${ref}\n`);
          else c.out(had ? `${m[4]}: Pulling from ${m[3]}\nDigest: ${d}\nStatus: Image is up to date for ${ref}\n${ref}\n` : `${m[4]}: Pulling from ${m[3]}\n${short(digest(id + "c"))}: Pull complete\nDigest: ${d}\nStatus: Downloaded newer image for ${ref}\n${ref}\n`);
          return 0;
        }
        case "run": {
          let detach = false, remove = false, i = 0;
          const opts = { ports: [], env: {}, networks: null, name: null, restart: null };
          for (; i < rest.length && rest[i].startsWith("-"); i++) {
            const a = rest[i];
            const [flag, inline] = a.startsWith("--") && a.includes("=") ? [a.slice(0, a.indexOf("=")), a.slice(a.indexOf("=") + 1)] : [a, null];
            const val = () => inline ?? rest[++i];
            if (flag === "-d" || flag === "--detach") detach = true;
            else if (flag === "--rm") remove = true;
            else if (["-it", "-ti", "-i", "-t"].includes(flag)) continue;
            else if (flag === "-p" || flag === "--publish") { const p = parsePort(val()); if (!p) { c.err(`docker: invalid publish spec\n`); return 125; } opts.ports.push(p); }
            else if (flag === "--name") opts.name = val();
            else if (flag === "--entrypoint") opts.entry = val();
            else if (flag === "--restart") opts.restart = val();
            else if (flag === "--network" || flag === "--net") { const n = val(); if (!state.networks.includes(n)) { c.err(`docker: Error response from daemon: network ${n} not found.\n`); return 125; } opts.networks = [n]; }
            else if (flag === "-v" || flag === "--volume") (opts.mounts ||= []).push(val());
            else if (flag === "-e" || flag === "--env") { const kv = val(); const k = kv.indexOf("="); opts.env[k < 0 ? kv : kv.slice(0, k)] = k < 0 ? c.env[kv] ?? "" : kv.slice(k + 1); }
            else { c.err(`unknown flag: ${a}\nSee 'docker run --help'.\n`); return 125; }
          }
          if (!rest[i]) { c.err('docker: \'docker run\' requires at least 1 argument.\n\nUsage:  docker run [OPTIONS] IMAGE [COMMAND] [ARG...]\n'); return 125; }
          opts.ref = tagOf(rest[i]);
          opts.image = image(opts.ref);
          if (!opts.image) {
            if (/^(localhost|127\.0\.0\.1):\d+\//.test(opts.ref)) { c.err(`Unable to find image '${opts.ref}' locally\n`); const st = docker(withCtx(c, { args: ["pull", opts.ref], out: (s) => c.err(s) })); if (st) return 125; opts.image = image(opts.ref); }
            else { c.err(`Unable to find image '${opts.ref}' locally\n`); opts.image = pullHub({ out: (s) => c.err(s), err: (s) => c.err(s.replace(/^Error/, "docker: Error")) }, opts.ref); if (!opts.image) return 125; }
          }
          const args = rest.slice(i + 1);
          opts.cmd = opts.entry ? [opts.entry, ...args] : args.length ? args : null;
          if (opts.cmd?.[0] === "id") { const u = uidOf(opts.image.user); c.out(opts.cmd.includes("-u") ? `${u ?? 1000}\n` : `uid=${u ?? 1000} gid=${u ?? 1000}\n`); return 0; }
          const box = runBox(c, opts);
          if (!box) return 125;
          if (!box.running) {
            if (!detach && box.log) c.err(box.log);
            if (detach) c.out(`${box.id}\n`);
            if (remove) state.containers.splice(state.containers.indexOf(box), 1);
            return detach ? 0 : box.exit;
          }
          c.out(detach ? `${box.id}\n` : `${box.log}(playground: the container keeps running in the background; docker logs ${box.name} shows its output, docker stop ${box.name} stops it)\n`);
          return 0;
        }
        case "ps": {
          const all = rest.includes("-a") || rest.includes("--all");
          const rows = state.containers.filter((b) => all || b.running);
          c.out("CONTAINER ID   IMAGE                       STATUS                      PORTS                          NAMES\n" + rows.map((b) => `${b.id.slice(0, 12)}   ${b.image.padEnd(27)} ${(b.running ? "Up 2 minutes" : `Exited (${b.exit}) 1 minute ago`).padEnd(27)} ${portsOf(b).padEnd(30)} ${b.name}`).join("\n") + (rows.length ? "\n" : ""));
          return 0;
        }
        case "logs": {
          const ref = rest.filter((a) => !a.startsWith("-")).pop();
          const box = ref && findBox(ref);
          if (!box) { c.err(`Error response from daemon: No such container: ${ref || ""}\n`); return 1; }
          if (box.log) c.err(box.log);
          return 0;
        }
        case "stop": case "start": case "restart": case "rm": {
          const force = rest.includes("-f") || rest.includes("--force");
          for (const ref of rest.filter((a) => !a.startsWith("-"))) {
            const box = findBox(ref);
            if (!box) { c.err(`Error response from daemon: No such container: ${ref}\n`); return 1; }
            if (sub2 === "rm" && box.running && !force) { c.err(`Error response from daemon: cannot remove container "/${box.name}": container is running: stop the container before removing or force remove\n`); return 1; }
            if (sub2 !== "start") stopBox(box);
            if (sub2 === "start" || sub2 === "restart") boxStart(box);
            if (sub2 === "rm") state.containers.splice(state.containers.indexOf(box), 1);
            c.out(`${ref}\n`);
          }
          return 0;
        }
        case "network": {
          const [what, net1, ref] = rest;
          if (what === "create") {
            if (!net1) { c.err('"docker network create" requires exactly 1 argument.\n'); return 1; }
            if (state.networks.includes(net1)) { c.err(`Error response from daemon: network with name ${net1} already exists\n`); return 1; }
            state.networks.push(net1); c.out(digest(net1).slice(7) + "\n"); return 0;
          }
          if (what === "rm") {
            if (!state.networks.includes(net1) || ["bridge", "host", "none"].includes(net1)) { c.err(`Error response from daemon: network ${net1} not found\n`); return 1; }
            if (state.containers.some((b) => b.networks.includes(net1))) { c.err(`Error response from daemon: error while removing network: network ${net1} has active endpoints\n`); return 1; }
            state.networks = state.networks.filter((n) => n !== net1); c.out(net1 + "\n"); return 0;
          }
          if (what === "ls") { c.out("NETWORK ID     NAME             DRIVER    SCOPE\n" + state.networks.map((n) => `${digest(n).slice(7, 19)}   ${n.padEnd(16)} ${n === "host" ? "host" : n === "none" ? "null" : "bridge"}    local`).join("\n") + "\n"); return 0; }
          if (what === "connect") {
            const box = ref && findBox(ref);
            if (!state.networks.includes(net1)) { c.err(`Error response from daemon: network ${net1} not found\n`); return 1; }
            if (!box) { c.err(`Error response from daemon: No such container: ${ref || ""}\n`); return 1; }
            if (box.networks.includes(net1)) { c.err(`Error response from daemon: endpoint with name ${box.name} already exists in network ${net1}\n`); return 1; }
            box.networks.push(net1);
            return 0;
          }
          c.err("(playground) docker network here: ls, create, rm, connect NETWORK CONTAINER\n");
          return 1;
        }
        case "compose": return compose(c, rest);
        case "exec": {
          // Only what the kind node needs: its containerd told where localhost:5001 leads (kind's local-registry guide).
          const box = rest[0] && findBox(rest[0]);
          if (!box?.running) { c.err(`Error response from daemon: No such container: ${rest[0] || ""}\n`); return 1; }
          const line = rest.slice(1).join(" ");
          if (box.kind !== "kindnode" || !/^(mkdir -p |sh -c )/.test(line)) { c.err("(playground) docker exec here runs mkdir and sh -c on the kind node, to set up its registry\n"); return 126; }
          if (/certs\.d\/localhost:5001\/hosts\.toml/.test(line) && /registry:5000/.test(line)) state.cluster.mirror = true;
          return 0;
        }
        case "volume": {
          const [what, name] = rest;
          if (what === "ls") { c.out("DRIVER    VOLUME NAME\n" + Object.keys(state.volumes).filter((v) => !v.startsWith("anon-")).map((v) => `local     ${v}\n`).join("")); return 0; }
          if (what === "create" && name) { if (!(name in state.volumes)) state.volumes[name] = null; c.out(name + "\n"); return 0; }
          if (what === "rm" && name) {
            if (!(name in state.volumes)) { c.err(`Error response from daemon: get ${name}: no such volume\n`); return 1; }
            if (state.containers.some((b) => b.volume === name)) { c.err(`Error response from daemon: remove ${name}: volume is in use\n`); return 1; }
            delete state.volumes[name]; c.out(name + "\n"); return 0;
          }
          c.err("(playground) docker volume here: ls, create, rm\n"); return 1;
        }
        case "login": c.out("(playground) no login needed: the local registry on localhost:5001 is open, and nothing here reaches Docker Hub's accounts\n"); return 0;
        case "version": c.out("Client: Docker Engine - Community\n Version:           27.3.1\n\nServer: Docker Engine - Community\n Engine:\n  Version:          27.3.1\n"); return 0;
        default:
          c.err(`docker: '${sub || ""}' is not a docker command in this terminal. Try: build, images, run, ps, logs, stop, start, restart, rm, rmi, tag, push, pull, inspect, network, compose\n`);
          return 1;
      }
    }

    // --- Docker Compose v2 ---
    function compose(c, args) {
      const dir = c.cwd;
      const project = FS.base(dir).toLowerCase().replace(/[^a-z0-9_-]/g, "");
      const node = ["compose.yaml", "compose.yml", "docker-compose.yml"].map((f) => c.fs.get(`${dir}/${f}`)).find(Boolean);
      if (!node) { c.err("no configuration file provided: not found\n"); return 1; }
      let spec;
      try { spec = parseYaml(node.text)[0] || {}; } catch (e) { c.err(`yaml: line ${e.line}: ${e.message}\n`); return 15; }
      const services = spec.services;
      if (!services || typeof services !== "object") { c.err("(root) Additional property services is required\n"); return 15; }
      const mine = () => state.containers.filter((b) => b.project === project);
      const named = (svc) => `${project}-${svc}-1`;
      const [cmd, ...rest] = args;
      const env = (svc) => {
        const e = services[svc].environment || {};
        return Array.isArray(e) ? Object.fromEntries(e.map((kv) => [String(kv).split("=")[0], String(kv).split("=").slice(1).join("=")])) : Object.fromEntries(Object.entries(e).map(([k, v]) => [k, v == null ? "" : String(v)]));
      };
      const depends = (svc) => { const d = services[svc].depends_on || []; return Array.isArray(d) ? Object.fromEntries(d.map((x) => [x, "service_started"])) : Object.fromEntries(Object.entries(d).map(([k, v]) => [k, v?.condition || "service_started"])); };
      const order = [];
      const visit = (svc, path = []) => {
        if (order.includes(svc)) return;
        if (path.includes(svc)) throw new Error(`dependency cycle detected: ${[...path, svc].join(" -> ")}`);
        if (!services[svc]) throw new Error(`service "${path.at(-1)}" depends on undefined service "${svc}": invalid compose project`);
        for (const d of Object.keys(depends(svc))) visit(d, [...path, svc]);
        order.push(svc);
      };
      try { Object.keys(services).forEach((s) => visit(s)); } catch (e) { c.err(`${e.message}\n`); return 15; }
      const say = (lines) => c.err(lines.join("\n") + "\n");
      switch (cmd) {
        case "up": case "build": case "create": {
          const out = [];
          const net = `${project}_default`;
          if (cmd === "up" && !state.networks.includes(net)) { state.networks.push(net); out.push(` ✔ Network ${net}  Created`); }
          if (cmd === "up") for (const v of Object.keys(spec.volumes || {})) if (!state.volumes[`${project}_${v}`]) { state.volumes[`${project}_${v}`] = null; out.push(` ✔ Volume "${project}_${v}"  Created`); }
          for (const svc of order) {
            const s = services[svc];
            let img = null;
            const ref = tagOf(s.image || `${project}-${svc}`);
            if (s.build != null) {
              const ctx = c.path(typeof s.build === "string" ? s.build : s.build.context || ".");
              if (!rest.includes("--no-build") && (cmd === "build" || rest.includes("--build") || !image(ref))) {
                const errors = [];
                img = build(withCtx(c, { out: () => {}, err: (t) => errors.push(t) }), ref, ctx, `${ctx}/${s.build.dockerfile || "Dockerfile"}`, false);
                if (!img) { c.err(errors.join("")); return 1; }
                out.push(` ✔ ${svc}  Built`);
              }
              img = image(ref);
              if (!img) { c.err(`service "${svc}" has neither an image nor a build context specified: invalid compose project\n`); return 1; }
            }
            if (cmd !== "up") continue;
            img = img || image(ref) || pullHub({ out: () => {}, err: (t) => c.err(t) }, ref, true);
            if (!img) return 18;
            const volume = (s.volumes || []).map(String).find((v) => /^[\w-]+:\/var\/lib\/postgresql\/data/.test(v));
            if (volume && !(volume.split(":")[0] in (spec.volumes || {}))) { c.err(`service "${svc}" refers to undefined volume ${volume.split(":")[0]}: invalid compose project\n`); return 15; }
            const ports = (s.ports || []).map(parsePort);
            const wanted = { imageId: img.id, env: env(svc), ports };
            const old = state.containers.find((b) => b.name === named(svc));
            if (old && old.running && old.imageId === wanted.imageId && JSON.stringify(old.env) === JSON.stringify(wanted.env) && JSON.stringify(old.ports) === JSON.stringify(ports)) { out.push(` ✔ Container ${named(svc)}  Running`); continue; }
            if (old) { stopBox(old); state.containers.splice(state.containers.indexOf(old), 1); }
            for (const [dep, cond] of Object.entries(depends(svc))) {
              const d = state.containers.find((b) => b.name === named(dep));
              if (cond === "service_healthy" && !services[dep].healthcheck) { c.err(`dependency failed to start: container ${named(dep)} has no healthcheck configured\n`); return 1; }
              if (d && cond === "service_healthy") out.push(` ✔ Container ${named(dep)}  Healthy`);
              if (d && cond !== "service_healthy" && d.kind === "postgres") d.starting = true;
            }
            const box = runBox(withCtx(c, { err: (t) => c.err(t.replace(/^docker: /, "")), volumePrefix: `${project}_` }), { ...wanted, image: img, ref, name: named(svc), alias: svc, networks: [net], project, service: svc, cmd: s.command ? execForm(Array.isArray(s.command) ? JSON.stringify(s.command) : s.command) : null, mounts: s.volumes || [] });
            if (!box) { say(out); return 1; }
            out.push(` ✔ Container ${box.name}  ${old ? "Recreated" : "Started"}`);
          }
          if (cmd !== "up") { if (out.length) say(out); return 0; }
          say([`[+] Running ${out.length}/${out.length}`, ...out]);
          if (!rest.includes("-d") && !rest.includes("--detach")) c.err("(playground: the services keep running in the background; docker compose logs shows their output)\n");
          return 0;
        }
        case "ps": {
          c.out("NAME          IMAGE                SERVICE   STATUS                    PORTS\n" + mine().filter((b) => b.running || rest.includes("-a")).map((b) => `${b.name.padEnd(13)} ${b.image.padEnd(20)} ${b.service.padEnd(9)} ${(b.running ? (b.kind === "postgres" && services[b.service]?.healthcheck ? "Up 2 minutes (healthy)" : "Up 2 minutes") : `Exited (${b.exit})`).padEnd(25)} ${portsOf(b)}`).join("\n") + "\n");
          return 0;
        }
        case "logs": {
          const only = rest.filter((a) => !a.startsWith("-"));
          for (const b of mine().filter((x) => !only.length || only.includes(x.service))) for (const line of b.log.trimEnd().split("\n").filter(Boolean)) c.out(`${(b.service + "-1").padEnd(6)} | ${line}\n`);
          return 0;
        }
        case "down": case "stop": case "restart": case "start": {
          const lines = [];
          for (const b of [...mine()].reverse()) {
            if (cmd === "start" && b.running) continue;
            if (cmd !== "start") stopBox(b);
            if (cmd === "down") { state.containers.splice(state.containers.indexOf(b), 1); lines.push(` ✔ Container ${b.name}  Removed`); }
            else if (cmd === "stop") lines.push(` ✔ Container ${b.name}  Stopped`);
          }
          if (cmd === "restart" || cmd === "start") for (const b of mine()) { boxStart(b); lines.push(` ✔ Container ${b.name}  Started`); }
          if (cmd === "down") {
            state.networks = state.networks.filter((n) => n !== `${project}_default`);
            lines.push(` ✔ Network ${project}_default  Removed`);
            if (rest.includes("-v") || rest.includes("--volumes")) for (const v of Object.keys(spec.volumes || {})) { delete state.volumes[`${project}_${v}`]; lines.push(` ✔ Volume ${project}_${v}  Removed`); }
          }
          say(lines);
          return 0;
        }
        case "exec": {
          const words = rest.filter((a) => a !== "-T" && a !== "-it");
          const box = state.containers.find((b) => b.name === named(words[0]) && b.running);
          if (!box) { c.err(`service "${words[0] || ""}" is not running\n`); return 1; }
          if (box.kind === "postgres" && words[1] === "pg_dump") {
            const db = state.volumes[box.volume];
            c.out(`--\n-- PostgreSQL database dump\n--\n\nCOPY public.orders (id, items, deliver_to, total, created_at) FROM stdin;\n${db.orders.map((o) => `${o.id}\t${JSON.stringify(o.items)}\t${o.deliver_to}\t${(o.total / 100).toFixed(2)}\t2026-11-16 10:00:00+00`).join("\n")}${db.orders.length ? "\n" : ""}\\.\n\n-- PostgreSQL database dump complete\n`);
            return 0;
          }
          c.err("(playground) docker compose exec here runs pg_dump in the db service; to look at orders, curl localhost:8080/api/orders\n");
          return 1;
        }
        case "config": c.out(node.text); return 0;
        default:
          c.err(`(playground) docker compose here: up, down, ps, logs, restart, stop, start, build, exec, config\n`);
          return 1;
      }
    }

    // --- Python: interpreters, virtual environments, pip -------------------------------------------
    // Which interpreter ran: the venv it belongs to, or null for the system Python.
    function venvOf(c) {
      const name = c.argv[0];
      const p = name.includes("/") ? c.path(name) : (c.env.PATH || "").split(":").map((d) => FS.norm(c.cwd, `${d}/${name}`)).find((x) => c.fs.get(x));
      const root = p && p.endsWith(`/bin/${FS.base(p)}`) ? p.slice(0, -`/bin/${FS.base(p)}`.length) : null;
      return root && state.venvs[root] ? root : null;
    }
    const hasPackages = (venv) => (venv ? state.venvs[venv].packages.length > 0 : !!state.systemPackages);

    function makeVenv(c, path) {
      const p = c.path(path);
      if (c.fs.get(p) && !c.fs.isDir(p)) { c.err(`Error: [Errno 17] File exists: '${p}'\n`); return 1; }
      for (const d of [p, `${p}/bin`, `${p}/lib`]) if (!c.fs.get(d)) c.fs.mkdir(d);
      for (const [name, bin] of [["python", "python3"], ["python3", "python3"], ["pip", "pip"], ["pip3", "pip"]]) c.fs.nodes.set(`${p}/bin/${name}`, { type: "file", text: "", mode: 0o755, mtime: c.fs.now, bin });
      c.fs.write(`${p}/bin/activate`, `# Use it with: source ${path}/bin/activate\nexport VIRTUAL_ENV="${p}"\nexport PATH="$VIRTUAL_ENV/bin:$PATH"\n`);
      c.fs.write(`${p}/pyvenv.cfg`, "home = /usr/bin\ninclude-system-site-packages = false\nversion = 3.12.3\n");
      state.venvs[p] = { packages: [] };
      return 0;
    }

    function pip(c, args) {
      const venv = venvOf(c);
      const [cmd, ...rest] = args;
      const quiet = rest.some((a) => /^-q+$|^--quiet$/.test(a));
      if (cmd === "list" || cmd === "freeze") {
        const pkgs = venv ? state.venvs[venv].packages : state.systemPackages || [];
        c.out(cmd === "list" ? `Package           Version\n----------------- -------\n${["pip", ...pkgs].map((n) => `${n.padEnd(17)} ${PACKAGES[n] || "24.0"}`).join("\n")}\n` : pkgs.map((n) => `${n}==${PACKAGES[n]}\n`).join(""));
        return 0;
      }
      if (cmd !== "install") { c.err(`(playground) pip here: install, list, freeze\n`); return 1; }
      if (!venv && !rest.includes("--break-system-packages")) {
        c.err("error: externally-managed-environment\n\n× This environment is externally managed\n╰─> To install Python packages system-wide, try apt install\n    python3-xyz, where xyz is the package you are trying to\n    install.\n\n    If you wish to install a non-Debian-packaged Python package,\n    create a virtual environment using python3 -m venv path/to/venv.\n    Then use path/to/venv/bin/python and path/to/venv/bin/pip. Make\n    sure you have python3-full installed.\n\nnote: If you believe this is a mistake, please contact your Python installation or OS distribution provider. You can override this, at the risk of breaking your Python installation or OS, by passing --break-system-packages.\nhint: See PEP 668 for the detailed specification.\n");
        return 1;
      }
      const wants = [];
      for (let i = 0; i < rest.length; i++) {
        if (rest[i] === "-r" || rest[i] === "--requirement") {
          const file = rest[++i];
          const text = file && c.fs.get(c.path(file))?.text;
          if (text == null) { c.err(`ERROR: Could not open requirements file: [Errno 2] No such file or directory: '${file}'\n`); return 1; }
          wants.push(...text.split("\n").map((l) => l.replace(/#.*/, "").trim()).filter(Boolean).map((r) => ({ r, from: ` (from -r ${file} (line 1))` })));
        } else if (!rest[i].startsWith("-")) wants.push({ r: rest[i], from: "" });
      }
      if (!wants.length) { c.err("ERROR: You must give at least one requirement to install (see \"pip help install\")\n"); return 1; }
      const out = [];
      for (const { r, from } of wants) {
        const name = r.split(/[[=<>~!\s]/)[0].toLowerCase();
        if (name !== "psycopg" && name !== "psycopg-binary") { c.err(`ERROR: Could not find a version that satisfies the requirement ${r} (from versions: none)\nERROR: No matching distribution found for ${r}\n(playground: only the café's own packages are in this terminal's package index)\n`); return 1; }
        out.push(`Collecting ${r}${from}`);
      }
      const pkgs = ["psycopg", "psycopg-binary", "typing-extensions"];
      if (venv) state.venvs[venv].packages = pkgs; else state.systemPackages = pkgs;
      if (!quiet) c.out(`${out.join("\n")}\n  Downloading psycopg-3.2.3-py3-none-any.whl (197 kB)\nCollecting psycopg-binary==3.2.3\n  Downloading psycopg_binary-3.2.3-cp312-cp312-manylinux_2_17_x86_64.whl (4.4 MB)\nCollecting typing-extensions>=4.6\n  Downloading typing_extensions-4.12.2-py3-none-any.whl (37 kB)\nInstalling collected packages: typing-extensions, psycopg-binary, psycopg\nSuccessfully installed psycopg-3.2.3 psycopg-binary-3.2.3 typing-extensions-4.12.2\n`);
      return 0;
    }

    function python(c) {
      const venv = venvOf(c);
      const [a0, a1, ...more] = c.args;
      if (a0 === "--version" || a0 === "-V") { c.out("Python 3.12.3\n"); return 0; }
      if (a0 === "-m" && a1 === "venv") { const path = more.find((x) => !x.startsWith("-")); if (!path) { c.err("usage: venv [-h] [--system-site-packages] ENV_DIR [ENV_DIR ...]\nvenv: error: the following arguments are required: ENV_DIR\n"); return 2; } return makeVenv(c, path); }
      if (a0 === "-m" && a1 === "pip") return pip(c, more);
      if (!a0 || a0 === "-c" || a0 === "-m") { c.err("python3: (playground) this terminal runs the café itself: python3 -m venv, python3 -m pip, or python3 app.py\n"); return 2; }
      const file = c.path(a0);
      const src = c.fs.get(file)?.text;
      if (src == null) { c.err(`${c.argv[0]}: can't open file '${file}': [Errno 2] No such file or directory\n`); return 2; }
      const run = boot(readApp(src), file, c.env, hasPackages(venv), (p) => c.fs.get(p)?.text ?? null);
      if (run.exit != null) { c.err(run.log + "\n"); return run.exit; }
      if (listener(run.port)) { c.err(`${run.log}\nTraceback (most recent call last):\n  File "${file}", line 140, in <module>\nOSError: [Errno 98] Address already in use\n`); return 1; }
      state.jobs.python = { port: run.port, file, env: { DATABASE_URL: c.env.DATABASE_URL, TAX_RATE: c.env.TAX_RATE, PORT: c.env.PORT } };
      c.out(`${run.log}\n(playground: the café keeps running in the background; stop it with: pkill -f app.py)\n`);
      return 0;
    }

    // The café started with python3 app.py, as its file reads now.
    const hostRun = () => { const j = state.jobs.python; return boot(readApp(world.sys.fs.get(j.file)?.text), j.file, j.env, true, (p) => world.sys.fs.get(p)?.text ?? null); };

    // --- git --------------------------------------------------------------------------------------------
    const repoOf = (cwd) => Object.keys(state.git.repos).filter((r) => (cwd === r || cwd.startsWith(r + "/")) && world.sys.fs.get(`${r}/.git`)).sort((x, y) => y.length - x.length)[0];
    const commitId = (files, parent, msg) => digest(JSON.stringify([files, parent, msg])).slice(7, 47);
    // The playground's git server holds one repository per app, each starting with one commit.
    function remote(id) {
      if (!state.git.remotes[id]) {
        const files = { ...APPS[id].files };
        const head = commitId(files, null, "seed");
        state.git.remotes[id] = { head, commits: { [head]: { files, parent: null, msg: `${APPS[id].name}: the app as it is today`, author: SEED_AUTHOR } } };
      }
      return state.git.remotes[id];
    }
    function ignoredBy(repo, rel) {
      if (rel === ".git" || rel.startsWith(".git/")) return true;
      const patterns = (world.sys.fs.get(`${repo}/.gitignore`)?.text || "").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
      const parts = rel.split("/");
      return patterns.some((p) => {
        const dirOnly = p.endsWith("/"), anchored = p.includes("/") && !p.startsWith("**/") && !(dirOnly && p.indexOf("/") === p.length - 1);
        const re = globToRe(p.replace(/^\/|\/$/g, "").replace(/^\*\*\//, ""));
        if (anchored) return parts.some((_, k) => re.test(parts.slice(0, k + 1).join("/")) && (!dirOnly || k < parts.length - 1));
        return parts.some((seg, k) => re.test(seg) && (!dirOnly || k < parts.length - 1));
      });
    }
    // The working tree's files, relative to the repo, without ignored ones.
    function worktree(repo) {
      const out = {};
      for (const p of world.sys.fs.walk(repo)) {
        const n = world.sys.fs.get(p), rel = p.slice(repo.length + 1);
        if (n.type === "file" && !n.bin && !ignoredBy(repo, rel)) out[rel] = n.text;
      }
      return out;
    }
    const changes = (from, to) => [...new Set([...Object.keys(from), ...Object.keys(to)])].sort().filter((k) => from[k] !== to[k]).map((k) => [k, !(k in from) ? "new file" : !(k in to) ? "deleted" : "modified"]);

    function git(c) {
      const [cmd, ...rest] = c.args;
      const cfg = state.git.config;
      if (cmd === "config") {
        const args = rest.filter((a) => a !== "--global");
        if (args[0] === "--list" || args[0] === "-l") { c.out(Object.entries(cfg).map(([k, v]) => `${k}=${v}\n`).join("")); return 0; }
        if (args.length === 1) { if (cfg[args[0]] == null) return 1; c.out(cfg[args[0]] + "\n"); return 0; }
        if (args.length >= 2) { cfg[args[0]] = args.slice(1).join(" "); return 0; }
        c.err("usage: git config [<options>]\n"); return 129;
      }
      if (cmd === "clone") {
        const [url, dest] = rest.filter((a) => !a.startsWith("-"));
        if (!url) { c.err("fatal: You must specify a repository to clone.\n"); return 129; }
        const clean = url.replace(/\/$/, "");
        const id = /^(?:https?:\/\/)?git\.nimbus\.local\/(\w+?)(?:\.git)?$/.exec(clean)?.[1];
        if (!APPS[id]) {
          const host = /^(?:\w+:\/\/|git@)?([^/:]+)/.exec(clean)?.[1] || clean;
          if (host === "git.nimbus.local") c.err(`Cloning into '${FS.base(clean).replace(/\.git$/, "")}'...\nremote: Repository not found.\nfatal: repository '${clean}/' not found\n(playground: this git server has ${Object.keys(APPS).map(remoteOf).join(", ")})\n`);
          else c.err(/^(https?:\/\/|git@)/.test(clean) ? `Cloning into '${FS.base(clean).replace(/\.git$/, "")}'...\nfatal: unable to access '${clean}/': Could not resolve host: ${host}\n(playground: this terminal reaches only its own git server, git.nimbus.local)\n` : `fatal: repository '${clean}' does not exist\n`);
          return 128;
        }
        const from = remote(id);
        const target = c.path(dest || id);
        if (c.fs.get(target) && (!c.fs.isDir(target) || c.fs.list(target).length)) { c.err(`fatal: destination path '${dest || id}' already exists and is not an empty directory.\n`); return 128; }
        const head = from.commits[from.head];
        c.err(`Cloning into '${dest || id}'...\n`);
        mkdirs(c.fs, target);
        for (const [rel, text] of Object.entries(head.files)) { mkdirs(c.fs, FS.parent(`${target}/${rel}`)); c.fs.write(`${target}/${rel}`, text); }
        mkdirs(c.fs, `${target}/.git`);
        c.fs.write(`${target}/.git/config`, `[remote "origin"]\n\turl = ${remoteOf(id)}\n\tfetch = +refs/heads/*:refs/remotes/origin/*\n[branch "main"]\n\tremote = origin\n\tmerge = refs/heads/main\n`);
        state.git.repos[target] = { app: id, head: from.head, origin: from.head, commits: JSON.parse(JSON.stringify(from.commits)), index: { ...head.files }, url: remoteOf(id) };
        return 0;
      }
      if (cmd === "init") { c.err("(playground) this terminal works on the apps on its git server: git clone " + remoteOf("site") + "\n"); return 1; }
      const repoDir = repoOf(c.cwd);
      if (!repoDir) { c.err("fatal: not a git repository (or any of the parent directories): .git\n"); return 128; }
      const repo = state.git.repos[repoDir];
      const head = () => repo.commits[repo.head];
      const rel = (p) => { const abs = c.path(p); return abs === repoDir ? "" : abs.startsWith(repoDir + "/") ? abs.slice(repoDir.length + 1) : null; };
      const ahead = () => { let n = 0; for (let id = repo.head; id && id !== repo.origin; id = repo.commits[id].parent) n++; return n; };
      switch (cmd) {
        case "status": {
          const tree = worktree(repoDir);
          const staged = changes(head().files, repo.index);
          const unstaged = changes(repo.index, tree).filter(([, kind]) => kind !== "new file");
          const untracked = new Set(Object.keys(tree).filter((k) => !(k in repo.index)).map((k) => {
            const parts = k.split("/");
            for (let d = 1; d < parts.length; d++) { const dir = parts.slice(0, d).join("/") + "/"; if (!Object.keys(repo.index).some((t) => t.startsWith(dir))) return dir; }
            return k;
          }));
          const n = ahead();
          const lines = ["On branch main", n ? `Your branch is ahead of 'origin/main' by ${n} commit${n > 1 ? "s" : ""}.\n  (use "git push" to publish your local commits)` : "Your branch is up to date with 'origin/main'.", ""];
          if (staged.length) lines.push("Changes to be committed:", '  (use "git restore --staged <file>..." to unstage)', ...staged.map(([f, k]) => `\t${(k + ":").padEnd(12)}${f}`), "");
          if (unstaged.length) lines.push("Changes not staged for commit:", '  (use "git add <file>..." to update what will be committed)', '  (use "git restore <file>..." to discard changes in working directory)', ...unstaged.map(([f, k]) => `\t${(k + ":").padEnd(12)}${f}`), "");
          if (untracked.size) lines.push("Untracked files:", '  (use "git add <file>..." to include in what will be committed)', ...[...untracked].sort().map((f) => `\t${f}`), "");
          if (!staged.length && !unstaged.length && !untracked.size) lines.push("nothing to commit, working tree clean");
          else if (!staged.length) lines.push(unstaged.length ? 'no changes added to commit (use "git add" and/or "git commit -a")' : 'nothing added to commit but untracked files present (use "git add" to track)');
          c.out(lines.join("\n").replace(/\n+$/, "") + "\n");
          return 0;
        }
        case "add": {
          const paths = rest.filter((a) => !a.startsWith("-"));
          if (!paths.length && !rest.includes("-A") && !rest.includes("--all")) { c.err("Nothing specified, nothing added.\nhint: Maybe you wanted to say 'git add .'?\n"); return 0; }
          const tree = worktree(repoDir);
          const prefixes = paths.length ? paths.map(rel) : [""];
          for (const [p, abs] of prefixes.map((x, k) => [x, paths[k]])) {
            if (p == null) { c.err(`fatal: ${abs}: '${abs}' is outside repository at '${repoDir}'\n`); return 128; }
            const hit = (k) => !p || k === p || k.startsWith(p + "/");
            const matched = [...Object.keys(tree), ...Object.keys(repo.index)].filter(hit);
            if (p && !matched.length) {
              if (c.fs.get(c.path(abs)) && ignoredBy(repoDir, p)) { c.err(`The following paths are ignored by one of your .gitignore files:\n${p}\nhint: Use -f if you really want to add them.\n`); return 1; }
              c.err(`fatal: pathspec '${abs}' did not match any files\n`); return 128;
            }
            for (const k of matched) { if (k in tree) repo.index[k] = tree[k]; else delete repo.index[k]; }
          }
          return 0;
        }
        case "restore": case "checkout": {
          const staged = rest.includes("--staged");
          const paths = rest.filter((a) => !a.startsWith("-"));
          if (cmd === "checkout" && !rest.includes("--")) { c.err(paths[0] === "main" ? "Already on 'main'\nYour branch is up to date with 'origin/main'.\n" : "(playground) this repository has one branch, main\n"); return paths[0] === "main" ? 0 : 1; }
          for (const p of paths.map(rel)) {
            const from = staged ? head().files : repo.index;
            const keys = Object.keys(from).filter((k) => k === p || k.startsWith(p + "/") || p === "");
            if (!keys.length) { c.err(`error: pathspec '${p}' did not match any file(s) known to git\n`); return 1; }
            for (const k of keys) { if (staged) repo.index[k] = from[k]; else { mkdirs(c.fs, FS.parent(`${repoDir}/${k}`)); c.fs.write(`${repoDir}/${k}`, from[k]); } }
          }
          return 0;
        }
        case "diff": {
          const staged = rest.includes("--staged") || rest.includes("--cached");
          const only = rest.filter((a) => !a.startsWith("-")).map(rel);
          const [a, b] = staged ? [head().files, repo.index] : [repo.index, worktree(repoDir)];
          const out = [];
          for (const [f, kind] of changes(a, b)) {
            if (only.length && !only.some((p) => f === p || f.startsWith(p + "/"))) continue;
            if (!staged && kind === "new file") continue;
            out.push(`diff --git a/${f} b/${f}`, kind === "new file" ? "--- /dev/null" : `--- a/${f}`, kind === "deleted" ? "+++ /dev/null" : `+++ b/${f}`, ...lineDiff(a[f] ?? "", b[f] ?? ""));
          }
          if (out.length) c.out(out.join("\n") + "\n");
          return 0;
        }
        case "commit": {
          let msg = null, all = false;
          for (let i = 0; i < rest.length; i++) {
            if (/^-[a-z]+$/.test(rest[i]) && rest[i].includes("a")) all = true;
            if (/^-[a-z]*m$/.test(rest[i]) || rest[i] === "--message") msg = rest[++i];
            else if (rest[i].startsWith("--message=")) msg = rest[i].slice(10);
          }
          if (all) { const tree = worktree(repoDir); for (const k of Object.keys(repo.index)) { if (k in tree) repo.index[k] = tree[k]; else delete repo.index[k]; } }
          if (!cfg["user.name"] || !cfg["user.email"]) {
            c.err('Author identity unknown\n\n*** Please tell me who you are.\n\nRun\n\n  git config --global user.email "you@example.com"\n  git config --global user.name "Your Name"\n\nto set your account\'s default identity.\nOmit --global to set the identity only in this repository.\n\nfatal: unable to auto-detect email address (got \'dev@nimbus.(none)\')\n');
            return 128;
          }
          const diff = changes(head().files, repo.index);
          if (!diff.length) { c.out("On branch main\nnothing to commit, working tree clean\n"); return 1; }
          if (msg == null) { c.err("(playground) this terminal has no editor for commit messages: use git commit -m \"what changed and why\"\n"); return 1; }
          if (!msg.trim()) { c.err("Aborting commit due to empty commit message.\n"); return 1; }
          const id = commitId(repo.index, repo.head, msg);
          repo.commits[id] = { files: { ...repo.index }, parent: repo.head, msg, author: `${cfg["user.name"]} <${cfg["user.email"]}>` };
          repo.head = id;
          if (!rest.some((a) => /^-[a-z]*q/.test(a))) c.out(`[main ${id.slice(0, 7)}] ${msg.split("\n")[0]}\n ${diff.length} file${diff.length > 1 ? "s" : ""} changed\n`);
          return 0;
        }
        case "log": {
          const oneline = rest.includes("--oneline");
          const n = Number((rest.find((a) => /^-\d+$/.test(a)) || "").slice(1) || rest[rest.indexOf("-n") + 1]) || Infinity;
          const out = [];
          for (let id = repo.head, k = 0; id && k < n; id = repo.commits[id].parent, k++) {
            const cm = repo.commits[id];
            const refs = [id === repo.head ? "HEAD -> main" : "", id === repo.origin ? "origin/main" : ""].filter(Boolean).join(", ");
            out.push(oneline ? `${id.slice(0, 7)}${refs ? ` (${refs})` : ""} ${cm.msg.split("\n")[0]}` : `commit ${id}${refs ? ` (${refs})` : ""}\nAuthor: ${cm.author}\n\n    ${cm.msg}\n`);
          }
          c.out(out.join("\n") + "\n");
          return 0;
        }
        case "remote": c.out(rest.includes("-v") ? `origin\t${repo.url} (fetch)\norigin\t${repo.url} (push)\n` : "origin\n"); return 0;
        case "branch": c.out("* main\n"); return 0;
        case "pull": case "fetch": c.out(cmd === "pull" ? "Already up to date.\n" : ""); return 0;
        case "push": {
          const n = ahead();
          if (!n) { c.err("Everything up-to-date\n"); return 0; }
          Object.assign(remote(repo.app).commits, repo.commits);
          remote(repo.app).head = repo.head;
          c.err(`Enumerating objects: ${n * 4 + 3}, done.\nWriting objects: 100% (${n * 3}/${n * 3}), done.\nTo ${repo.url}\n   ${repo.origin.slice(0, 7)}..${repo.head.slice(0, 7)}  main -> main\n`);
          repo.origin = repo.head;
          return 0;
        }
        default:
          c.err(`git: '${cmd || ""}' is not a git command in this terminal. Try: clone, status, add, diff, restore, commit, log, push, config, remote\n`);
          return 1;
      }
    }

    // --- curl and processes -----------------------------------------------------------------------------
    function curl(c) {
      const opts = {};
      const pass = [];
      for (let i = 0; i < c.args.length; i++) {
        const a = c.args[i];
        if (a === "-X" || a === "--request") opts.method = c.args[++i];
        else if (/^(-d|--data|--data-raw|--json)$/.test(a)) { opts.body = c.args[++i] ?? ""; opts.method ||= "POST"; }
        else if (a === "-H" || a === "--header") { const h = /^host:\s*(\S+)/i.exec(c.args[++i] || ""); if (h) opts.host = h[1]; }
        else if (a === "--insecure" || /^-[a-zA-Z]*k[a-zA-Z]*$/.test(a)) { opts.insecure = true; if (a.length > 2 && a !== "--insecure") pass.push(a.replace("k", "")); }
        else pass.push(a);
      }
      const url = pass.find((a, i) => !a.startsWith("-") && !/^-(o|m|w|A|u)$|^--(output|max-time|write-out|user|retry|connect-timeout)$/.test(pass[i - 1] || ""));
      if (!url) return System.utils.curl(c);
      const silent = pass.some((a) => /^-[a-zA-Z]*s/.test(a) || a === "--silent"), shown = pass.some((a) => /^-[a-zA-Z]*S/.test(a) || a === "--show-error");
      const r = fetch(url, opts);
      if (r.code) { if (!silent || shown) c.err(`curl: (${r.code}) ${r.error}\n`); return r.code; }
      answered = r;
      try { return System.utils.curl(withCtx(c, { args: pass })); } finally { answered = null; }
    }

    // The café in a browser: the page shows it in its preview pane.
    function open(c) {
      const url = c.args.find((a) => !a.startsWith("-"));
      if (!url) { c.err(`${c.name}: missing URL\n`); return 1; }
      const r = fetch(url, { record: false });
      if (!r.code && r.status === 200 && r.via) (state.opened ||= {})[r.app] = true;
      if (world.onOpen) world.onOpen(url);
      else c.err(`${c.name}: (playground) the browser opens in the page\n`);
      return 0;
    }

    function pkill(c) {
      const pattern = c.args.filter((a) => !a.startsWith("-")).pop() || "";
      let hit = false;
      if (state.jobs.python && (/app\.py|python/.test(pattern))) { state.jobs.python = null; hit = true; }
      if (/kubectl|port-forward/.test(pattern) && state.forwards.length) { state.forwards = []; hit = true; }
      if (/cloud-provider/.test(pattern) && state.jobs.cloudProvider) { state.jobs.cloudProvider = false; hit = true; }
      return hit ? 0 : 1;
    }

    const bins = {
      git, docker, curl, pkill, open, "xdg-open": open,
      python3: python, pip: (c) => pip(c, c.args), pip3: (c) => pip(c, c.args),
    };
    const spec = { hostname: "nimbus", cwd: HOME, env: { USER: "dev" }, net, bins, files: { "/etc/hosts": "127.0.0.1\tlocalhost\n::1\tlocalhost ip6-localhost ip6-loopback\n" } };
    world.spec = spec;
    world.tools = tools;
    world.state = state;
    world.image = image;
    world.startApp = startApp;
    world.uidOf = uidOf;
    world.hubImage = hubImage;
    if (root.NimbusCluster) root.NimbusCluster.install(world, bins);
    const sys = new System(spec);
    world.sys = sys;
    if (saved?.nodes) for (const [p, n] of Object.entries(saved.nodes)) sys.fs.nodes.set(p, { ...n });
    world.run = (line) => sys.run(line);
    world.read = (path) => sys.fs.get(path)?.text ?? null;
    world.answer = answer;
    world.fetch = fetch;
    world.NODE_IP = NODE_IP;
    world.serve = serve;
    return world;
  }

  function mkdirs(fs, p) { const parts = p.split("/").filter(Boolean); for (let k = 1; k <= parts.length; k++) { const q = "/" + parts.slice(0, k).join("/"); if (!fs.get(q)) fs.mkdir(q); } }

  // Everything the learner made: files under the home directory and the tools' state.
  function serialize(world) {
    const nodes = {};
    for (const p of ["/etc/hosts", ...world.sys.fs.walk(HOME)]) nodes[p] = world.sys.fs.get(p);
    return { nodes, state: world.state };
  }

  root.NimbusPlayground = { HOME, APPS, dirOf, remoteOf, createWorld, serialize, mkdirs };
})(typeof window !== "undefined" ? window : globalThis);
