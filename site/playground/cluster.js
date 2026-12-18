// The playground's cluster: kind, kubectl and Helm over one simulated Kubernetes cluster, with the
// nginx Ingress controller and NodePorts reachable from this machine. Objects, Pods and the database's volumes live in world.state, plain data the page saves.
// A Pod's state is worked out from what the cluster holds now, the way the kubelet would: images from
// the registry container, Secrets, ConfigMaps, the app's own start-up, probes and Service selectors.
"use strict";

(function (root) {
  const { FS } = root.ShellSim;
  const { parseYaml, digest, b64 } = root.NimbusFormats;
  const KINDS = {
    Namespace: { api: "v1", res: "namespace", plural: "namespaces", short: ["ns", "namespace", "namespaces"], cluster: true },
    Deployment: { api: "apps/v1", res: "deployment.apps", plural: "deployments", short: ["deploy", "deployment", "deployments"] },
    StatefulSet: { api: "apps/v1", res: "statefulset.apps", plural: "statefulsets", short: ["sts", "statefulset", "statefulsets"] },
    Service: { api: "v1", res: "service", plural: "services", short: ["svc", "service", "services"] },
    ConfigMap: { api: "v1", res: "configmap", plural: "configmaps", short: ["cm", "configmap", "configmaps"] },
    Secret: { api: "v1", res: "secret", plural: "secrets", short: ["secret", "secrets"] },
    Pod: { api: "v1", res: "pod", plural: "pods", short: ["po", "pod", "pods"] },
    Ingress: { api: "networking.k8s.io/v1", res: "ingress.networking.k8s.io", plural: "ingresses", short: ["ing", "ingress", "ingresses"] },
  };
  const kindOf = (word) => Object.keys(KINDS).find((k) => KINDS[k].short.includes(String(word).toLowerCase()));
  const key = (kind, ns, name) => `${kind}/${KINDS[kind]?.cluster ? "" : ns}/${name}`;
  // Pod-name suffixes in Kubernetes' own alphabet (no vowels, no look-alike digits).
  const rand = (seed, n) => [...digest(seed).slice(7, 7 + n)].map((ch) => "bcdfghjklmnpqrstvwxz2456789"[parseInt(ch, 16)]).join("");
  const table = (rows) => {
    const widths = rows[0].map((_, k) => Math.max(...rows.map((r) => String(r[k]).length)));
    return rows.map((r) => r.map((v, k) => (k === r.length - 1 ? String(v) : String(v).padEnd(widths[k] + 3))).join("").trimEnd()).join("\n") + "\n";
  };
  // A small YAML writer for -o yaml.
  const toYaml = (v, ind = "") => {
    if (Array.isArray(v)) return v.length ? v.map((x) => `${ind}- ${toYaml(x, ind + "  ").trimStart()}`).join("\n") : `${ind}[]`;
    if (v && typeof v === "object") return Object.keys(v).length ? Object.entries(v).map(([k, x]) => (x && typeof x === "object" && Object.keys(x).length ? `${ind}${k}:\n${toYaml(x, ind + "  ")}` : `${ind}${k}: ${toYaml(x, "").trim()}`)).join("\n") : `${ind}{}`;
    return `${ind}${typeof v === "string" && (/^[\d.]+$/.test(v) || v === "" || /[:#]/.test(v)) ? JSON.stringify(v) : v}`;
  };

  function install(world, bins) {
    const { state } = world;
    // The kind cluster, once the learner has created it: kind create cluster --name nimbus.
    const ctx = () => `kind-${state.cluster?.name}`, node = () => `${state.cluster?.name}-control-plane`;
    const empty = () => ({ objects: {}, pods: {}, pvcs: {}, nodeImages: {}, seq: 1 });
    // No cluster yet reads as an empty one; only kind create cluster makes it.
    const cl = () => state.cluster || empty();
    const newCluster = (name) => ({ ...empty(), name, objects: Object.fromEntries(["default", "kube-system"].map((n) => [key("Namespace", "", n), { kind: "Namespace", metadata: { name: n } }])) });
    const get = (kind, ns, name) => cl().objects[key(kind, ns, name)];
    const list = (kind, ns) => Object.values(cl().objects).filter((o) => o.kind === kind && (KINDS[kind].cluster || ns == null || o.metadata.namespace === ns));
    const matches = (sel, labels) => !!sel && Object.keys(sel).length > 0 && Object.entries(sel).every(([k, v]) => labels?.[k] === v);
    const ipOf = (seed) => `10.244.0.${5 + (parseInt(digest(seed).slice(7, 11), 16) % 240)}`;

    // --- the kubelet's view of one Pod ---------------------------------------------------------------
    // Image pull, as containerd on the kind node does it. { image } or { error }.
    function pull(ref, policy) {
      const full = /^[\w.-]+(:\d+)?\//.test(ref) && /[.:]/.test(ref.split("/")[0]) ? ref : `docker.io/library/${ref.includes(":") ? ref : `${ref}:latest`}`;
      const local = cl().nodeImages[ref];
      if (local && policy !== "Always" && state.images[local]) return { image: state.images[local] };
      const m = /^(localhost|127\.0\.0\.1):5001\/(.+):([\w.-]+)$/.exec(ref);
      if (m) {
        // Inside the node, localhost:5001 is the node itself, until its containerd is told otherwise (hosts.toml).
        if (!cl().mirror) return { error: `failed to pull and unpack image "${ref}": failed to resolve reference "${ref}": failed to do request: Head "https://localhost:5001/v2/${m[2]}/manifests/${m[3]}": dial tcp [::1]:5001: connect: connection refused` };
        // Then it reaches the container named "registry" on the kind network.
        const reg = state.containers.find((b) => b.name === "registry" && b.running && b.kind === "registry" && b.networks.includes("kind"));
        if (!reg) return { error: `failed to pull and unpack image "${ref}": failed to resolve reference "${ref}": failed to do request: Head "http://registry:5000/v2/${m[2]}/manifests/${m[3]}": dial tcp: lookup registry on 172.18.0.1:53: no such host` };
        const d = reg.store[m[2]]?.[m[3]];
        if (!d || !state.images[reg.blobs[d]]) return { error: `failed to pull and unpack image "${ref}": failed to resolve reference "${ref}": ${ref}: not found` };
        return { image: state.images[reg.blobs[d]] };
      }
      if (/^registry\.k8s\.io\/ingress-nginx\/controller:v1\.\d+\.\d+/.test(ref)) return { image: { kind: "ingress", base: "ingress", env: {}, files: {}, user: "101", cmd: [], workdir: "/" } };
      const hub = world.hubImage(ref);
      if (hub) return { image: hub };
      return { error: `failed to pull and unpack image "${full}": failed to resolve reference "${full}": pull access denied, repository does not exist or may require authorization: server message: insufficient_scope: authorization failed` };
    }

    // Environment from env and envFrom, as the kubelet builds it. { env } or { error }.
    function envFor(c, ns) {
      const env = {};
      for (const from of c.envFrom || []) {
        const ref = from.configMapRef || from.secretRef, kind = from.configMapRef ? "ConfigMap" : "Secret";
        const obj = ref && get(kind, ns, ref.name);
        if (!obj) return { error: `${kind.toLowerCase()} "${ref?.name}" not found` };
        Object.assign(env, obj.data || {});
      }
      for (const e of c.env || []) {
        if (e.valueFrom) {
          const ref = e.valueFrom.secretKeyRef || e.valueFrom.configMapKeyRef, kind = e.valueFrom.secretKeyRef ? "Secret" : "ConfigMap";
          const obj = ref && get(kind, ns, ref.name);
          if (!obj) return { error: `${kind.toLowerCase()} "${ref?.name}" not found` };
          if (!(ref.key in (obj.data || {}))) return { error: `couldn't find key ${ref.key} in ${kind} ${ns}/${ref.name}` };
          env[e.name] = obj.data[ref.key];
        } else env[e.name] = String(e.value ?? "").replace(/\$\((\w+)\)/g, (all, name) => (name in env ? env[name] : all));
      }
      return { env };
    }

    const portOf = (c, p) => (typeof p === "number" ? p : Number((c.ports || []).find((x) => x.name === p)?.containerPort) || null);

    // Everything `kubectl get pod` and `describe` show, worked out now. Started containers keep the
    // environment they started with; waiting ones look again, as the kubelet retries.
    function podState(pod) {
      const ns = pod.ns, spec = pod.spec, c = spec.containers[0];
      const events = [`Normal   Scheduled  pod/${pod.name}  Successfully assigned ${ns}/${pod.name} to ${node()}`];
      const wait = (status, reason, msg, extra = {}) => ({ status, ready: false, events: [...events, `Warning  ${reason}  pod/${pod.name}  ${msg}`], ...extra });
      for (const v of spec.volumes || []) if (v.configMap && !get("ConfigMap", ns, v.configMap.name)) return wait("ContainerCreating", "FailedMount", `MountVolume.SetUp failed for volume "${v.name}" : configmap "${v.configMap.name}" not found`);
      const img = pull(c.image, c.imagePullPolicy || (/:latest$|^[^:]+$/.test(c.image) ? "Always" : "IfNotPresent"));
      if (img.error) return wait(pod.looks > 1 ? "ImagePullBackOff" : "ErrImagePull", "Failed", `Failed to pull image "${c.image}": ${img.error}`, { waiting: true });
      events.push(`Normal   Pulled     pod/${pod.name}  Container image "${c.image}" already present on machine`);
      let env = pod.started?.env;
      if (!env) {
        const r = envFor(c, ns);
        if (r.error) return wait("CreateContainerConfigError", "Failed", `Error: ${r.error}`);
        env = r.env;
        const nonRoot = c.securityContext?.runAsNonRoot ?? spec.securityContext?.runAsNonRoot;
        const uid = world.uidOf(img.image.user);
        if (nonRoot && uid === 0) return wait("CreateContainerConfigError", "Failed", `Error: container has runAsNonRoot and image will run as root (pod: "${pod.name}_${ns}", container: ${c.name})`);
        if (nonRoot && uid == null) return wait("CreateContainerConfigError", "Failed", `Error: container has runAsNonRoot and image has non-numeric user (${img.image.user}), cannot verify user is non-root (pod: "${pod.name}_${ns}", container: ${c.name})`);
      }
      events.push(`Normal   Started    pod/${pod.name}  Started container ${c.name}`);
      if (img.image.kind === "ingress") return { status: "Running", ready: true, events, log: "NGINX Ingress controller\n  Release:       v1.12.0\nI1116 10:00:00.000000       7 controller.go:213] \"Backend successfully reloaded\"\n", ingress: true };
      if (img.image.kind === "postgres") {
        if (!env.POSTGRES_PASSWORD) return wait("CrashLoopBackOff", "BackOff", "Back-off restarting failed container", { log: "Error: Database is uninitialized and superuser password is not specified.\n", restarts: pod.looks + 1 });
        const store = storeFor(pod, /^\/var\/lib\/postgresql\/data/, { password: null, orders: [], next: 1 });
        // postgres sets the password and runs /docker-entrypoint-initdb.d only when it first creates its files.
        if (store.password == null) {
          store.password = env.POSTGRES_PASSWORD;
          const init = (c.volumeMounts || []).find((m) => /^\/docker-entrypoint-initdb\.d/.test(m.mountPath));
          const vol = init && (spec.volumes || []).find((v) => v.name === init.name);
          const cm = vol?.configMap && get("ConfigMap", ns, vol.configMap.name);
          store.menu = Object.values(cm?.data || {}).some((sql) => /CREATE TABLE[^;]*\bmenu\b/i.test(sql));
        }
        pod.started ||= { env };
        return { status: "Running", ready: true, events, log: "PostgreSQL init process complete; ready for start up.\nLOG:  database system is ready to accept connections\n", store, storePort: 5432 };
      }
      if (img.image.kind === "redis") {
        pod.started ||= { env };
        return { status: "Running", ready: true, events, log: "* Ready to accept connections tcp\n", store: storeFor(pod, /^\/data$/, { notes: [], next: 1 }), storePort: 6379 };
      }
      const command = c.command ? [...c.command, ...(c.args || [])] : c.args ? [...img.image.cmd.slice(0, 1), ...c.args] : img.image.cmd;
      const run = world.startApp(img.image, command, { ...img.image.env, ...env });
      if (run.exit != null) return wait("CrashLoopBackOff", "BackOff", "Back-off restarting failed container " + c.name, { log: run.log + "\n", restarts: pod.looks + 1 });
      pod.started ||= { env };
      const live = c.livenessProbe?.httpGet;
      if (live && portOf(c, live.port) !== run.port) {
        return wait("CrashLoopBackOff", "Unhealthy", `Liveness probe failed: Get "http://${ipOf(pod.name)}:${portOf(c, live.port)}${live.path}": dial tcp ${ipOf(pod.name)}:${portOf(c, live.port)}: connect: connection refused`, { log: run.log + "\n", restarts: pod.looks + 1, run });
      }
      const probe = c.readinessProbe?.httpGet;
      let ready = true;
      if (probe) {
        const port = portOf(c, probe.port);
        if (port !== run.port) { ready = false; events.push(`Warning  Unhealthy  pod/${pod.name}  Readiness probe failed: Get "http://${ipOf(pod.name)}:${port}${probe.path}": dial tcp ${ipOf(pod.name)}:${port}: connect: connection refused`); }
        else {
          const r = world.serve(run, { pod }, { method: "GET", path: probe.path || "/", body: "" });
          if (r.status < 200 || r.status >= 400) { ready = false; events.push(`Warning  Unhealthy  pod/${pod.name}  Readiness probe failed: HTTP probe failed with statuscode: ${r.status}`); }
        }
      }
      return { status: "Running", ready, events, log: `${run.log}\n${ready ? "" : `GET ${probe?.path} 503\n`}`, run, restarts: 0 };
    }

    // A data service's files: on a PersistentVolumeClaim they outlive the Pod; anywhere else they die with it.
    function storeFor(pod, dataPath, empty) {
      const mount = (pod.spec.containers[0].volumeMounts || []).find((m) => dataPath.test(m.mountPath));
      const claim = mount && (pod.claims || []).includes(mount.name);
      return (cl().pvcs[claim ? `pvc:${pod.ns}/${mount.name}-${pod.name}` : `pod:${pod.uid}`] ||= empty);
    }

    // --- controllers: Deployments and StatefulSets make Pods ------------------------------------------
    // Working out a Pod's readiness can ask the database Pod for its state, which lists Pods again:
    // only the outermost call reconciles.
    let reconciling = false;
    function reconcile() {
      if (reconciling) return;
      reconciling = true;
      try { reconcileNow(); } finally { reconciling = false; }
    }
    function reconcileNow() {
      const c = cl();
      const owners = new Set();
      for (const d of [...list("Deployment"), ...list("StatefulSet")]) {
        const ns = d.metadata.namespace, owner = `${d.kind}/${d.metadata.name}`;
        owners.add(`${ns}/${owner}`);
        const tpl = d.spec.template, replicas = d.spec.replicas ?? 1;
        const hash = rand(JSON.stringify(tpl) + (d.restartedAt || ""), 10);
        const mine = Object.values(c.pods).filter((p) => p.ns === ns && p.owner === owner);
        const make = (name) => {
          const uid = `${c.seq++}`;
          // A claim from volumeClaimTemplates is made with the first Pod and outlives it.
          for (const v of d.spec.volumeClaimTemplates || []) c.pvcs[`pvc:${ns}/${v.metadata.name}-${name}`] ||= { password: null, orders: [], next: 1 };
          c.pods[`${ns}/${name}`] = { name, ns, owner, hash, uid, labels: tpl.metadata?.labels || {}, spec: tpl.spec, claims: (d.spec.volumeClaimTemplates || []).map((v) => v.metadata.name), looks: 0 };
        };
        if (d.kind === "StatefulSet") {
          for (let k = 0; k < replicas; k++) {
            const name = `${d.metadata.name}-${k}`, p = c.pods[`${ns}/${name}`];
            if (p && p.hash !== hash) delete c.pods[`${ns}/${name}`];
            if (!c.pods[`${ns}/${name}`]) make(name);
          }
          for (const p of mine) if (Number(p.name.split("-").pop()) >= replicas) delete c.pods[`${ns}/${p.name}`];
          continue;
        }
        // A rolling update: new Pods replace the old ones only once they are Ready; until then one
        // extra new Pod tries, and the old ones keep serving.
        const fresh = mine.filter((p) => p.hash === hash);
        // Old Pods that are not Ready serve nobody, so they go at once.
        for (const p of mine.filter((x) => x.hash !== hash && !podState(x).ready)) delete c.pods[`${ns}/${p.name}`];
        const old = mine.filter((p) => p.hash !== hash && c.pods[`${ns}/${p.name}`]);
        const want = old.length ? 1 : replicas;
        while (fresh.length < want) { const name = `${d.metadata.name}-${hash}-${rand(hash + c.seq, 5)}`; make(name); fresh.push(c.pods[`${ns}/${name}`]); }
        if (old.length && fresh.every((p) => podState(p).ready)) {
          for (const p of old) delete c.pods[`${ns}/${p.name}`];
          while (fresh.length < replicas) { const name = `${d.metadata.name}-${hash}-${rand(hash + c.seq, 5)}`; make(name); fresh.push(c.pods[`${ns}/${name}`]); }
        }
        for (const p of fresh.slice(old.length ? want : replicas)) if (!old.length) delete c.pods[`${ns}/${p.name}`];
      }
      for (const [k, p] of Object.entries(c.pods)) if (!owners.has(`${p.ns}/${p.owner}`)) delete c.pods[k];
    }
    const pods = (ns) => { reconcile(); return Object.values(cl().pods).filter((p) => ns == null || p.ns === ns).sort((a, b) => a.ns.localeCompare(b.ns) || a.name.localeCompare(b.name)); };

    const endpoints = (svc) => {
      const ns = svc.metadata.namespace;
      return pods(ns).filter((p) => matches(svc.spec?.selector, p.labels)).map((p) => ({ p, s: podState(p) })).filter(({ s }) => s.ready);
    };
    const clusterIp = (svc) => { const d = digest(`${svc.metadata.namespace}/${svc.metadata.name}`); return `10.96.${parseInt(d.slice(7, 9), 16)}.${parseInt(d.slice(9, 11), 16) || 1}`; };
    // A LoadBalancer Service's external IP: none until cloud-provider-kind runs, then one on the kind network.
    const lbIp = (svc) => {
      if (svc.spec.type !== "LoadBalancer" || !state.jobs.cloudProvider) return null;
      const taken = list("Service").filter((x) => x.lbIp).map((x) => x.lbIp);
      if (!svc.lbIp) svc.lbIp = `172.18.0.${[...Array(250).keys()].map((k) => k + 3).find((n) => !taken.includes(`172.18.0.${n}`))}`;
      return svc.lbIp;
    };
    const targetOf = (svc, port) => { const p = (svc.spec.ports || []).find((x) => x.port === port) || (svc.spec.ports || [])[0]; return p ? Number(p.targetPort ?? p.port) : null; };

    // A Pod reaching a data service by its Service name: { store, ip }, { error: "dns" } or { error: "refused", ip }.
    world.tools.resolve = (pod, host, port) => {
      const [name, ns = pod.ns] = host.replace(/\.svc\.cluster\.local$/, "").replace(/\.svc$/, "").split(".");
      const svc = get("Service", ns, name);
      if (!svc) return { error: "dns" };
      const ip = clusterIp(svc);
      if (!(svc.spec.ports || []).some((x) => x.port === port)) return { error: "refused", ip };
      const hit = endpoints(svc).find(({ s }) => s.store && s.storePort === targetOf(svc, port));
      return hit ? { store: hit.s.store, ip } : { error: "refused", ip };
    };
    // A port-forward: to the first running Pod behind the Service, as kubectl picks it.
    world.tools.forward = (fwd) => {
      const target = fwd.pod ? cl().pods[`${fwd.ns}/${fwd.pod}`] : null;
      if (!target) return null;
      const s = podState(target);
      return s.run && s.run.port === fwd.remote ? { pod: target, run: s.run } : () => ({ status: 0 });
    };

    // --- kubectl -------------------------------------------------------------------------------------------
    function readManifests(c, paths) {
      const docs = [];
      for (const p of paths) {
        const abs = c.path(p), node = c.fs.get(abs);
        if (!node) throw new Error(`error: the path "${p}" does not exist`);
        const files = node.type === "dir" ? c.fs.list(abs).filter((f) => /\.(ya?ml|json)$/.test(f)).map((f) => `${abs}/${f}`) : [abs];
        for (const f of files) {
          let parsed;
          try { parsed = parseYaml(c.fs.get(f).text); } catch (e) { throw new Error(`error: error parsing ${f.replace(c.cwd + "/", "")}: error converting YAML to JSON: yaml: line ${e.line}: ${e.message}`); }
          for (const d of parsed) if (d) docs.push({ doc: d, file: f.replace(c.cwd + "/", "") });
        }
      }
      return docs;
    }

    function validate(doc, ns, old) {
      const name = doc.metadata?.name, k = doc.kind;
      if (k === "Deployment" || k === "StatefulSet") {
        const sel = doc.spec?.selector?.matchLabels, labels = doc.spec?.template?.metadata?.labels;
        const c = doc.spec?.template?.spec?.containers;
        if (!sel) return `The ${k} "${name}" is invalid: spec.selector: Required value`;
        if (!matches(sel, labels)) return `The ${k} "${name}" is invalid: spec.template.metadata.labels: Invalid value: ${JSON.stringify(labels || {})}: \`selector\` does not match template \`labels\``;
        if (!Array.isArray(c) || !c.length) return `The ${k} "${name}" is invalid: spec.template.spec.containers: Required value`;
        const noImage = c.findIndex((x) => !x.image);
        if (noImage >= 0) return `The ${k} "${name}" is invalid: spec.template.spec.containers[${noImage}].image: Required value`;
        if (old && JSON.stringify(old.spec.selector) !== JSON.stringify(doc.spec.selector)) return `The ${k} "${name}" is invalid: spec.selector: Invalid value: ${JSON.stringify(doc.spec.selector)}: field is immutable`;
        if (k === "StatefulSet" && old && JSON.stringify(old.spec.volumeClaimTemplates || null) !== JSON.stringify(doc.spec.volumeClaimTemplates || null)) return `The StatefulSet "${name}" is invalid: spec: Forbidden: updates to statefulset spec for fields other than 'replicas', 'ordinals', 'template', 'updateStrategy', 'persistentVolumeClaimRetentionPolicy' and 'minReadySeconds' are forbidden`;
      }
      if (k === "Service") {
        if (!(doc.spec?.ports || []).length) return `The Service "${name}" is invalid: spec.ports: Required value`;
        const np = doc.spec.ports.find((p) => p.nodePort != null);
        if (np && doc.spec.type !== "NodePort" && doc.spec.type !== "LoadBalancer") return `The Service "${name}" is invalid: spec.ports[0].nodePort: Forbidden: may not be used when \`type\` is 'ClusterIP'`;
        if (np && !(np.nodePort >= 30000 && np.nodePort <= 32767)) return `The Service "${name}" is invalid: spec.ports[0].nodePort: Invalid value: ${np.nodePort}: provided port is not in the valid range. The range of valid ports is 30000-32767`;
      }
      if (k === "Ingress") {
        const rules = doc.spec?.rules || [];
        if (!rules.length && !doc.spec?.defaultBackend) return `The Ingress "${name}" is invalid: spec: Invalid value: ...: either \`defaultBackend\` or \`rules\` must be specified`;
        for (const [r, rule] of rules.entries()) for (const [q, path] of (rule.http?.paths || []).entries()) {
          if (!path.pathType) return `The Ingress "${name}" is invalid: spec.rules[${r}].http.paths[${q}].pathType: Required value: pathType must be specified`;
          if (!path.backend?.service?.name) return `The Ingress "${name}" is invalid: spec.rules[${r}].http.paths[${q}].backend: Invalid value: "": resource or service backend is required`;
          if (!path.backend.service.port?.number && !path.backend.service.port?.name) return `The Ingress "${name}" is invalid: spec.rules[${r}].http.paths[${q}].backend.service.port: Invalid value: 0: port name or number is required`;
        }
      }
      return null;
    }

    // One object into the cluster, as the API server takes it: { line } or { error }.
    function applyDoc(doc, ns, release) {
      const k = doc.kind, name = doc.metadata.name;
      const old = get(k, ns, name);
      if (release && old && old.release !== release) return { error: `${k} "${name}" in namespace "${ns}" exists and cannot be imported into the current release: invalid ownership metadata; label validation error: missing key "app.kubernetes.io/managed-by": must be set to "Helm"` };
      const bad = validate(doc, ns, old);
      if (bad) return { error: bad, invalid: true, old };
      const obj = { ...JSON.parse(JSON.stringify(doc)), metadata: { ...doc.metadata, namespace: ns || undefined }, restartedAt: old?.restartedAt, ...(release ? { release } : {}) };
      if (k === "Secret" && doc.stringData) { obj.data = { ...(doc.data || {}), ...doc.stringData }; delete obj.stringData; }
      if (k === "Secret" && doc.data && !doc.stringData) obj.data = Object.fromEntries(Object.entries(doc.data).map(([a, v]) => { try { return [a, atob(String(v))]; } catch { return [a, String(v)]; } }));
      if (k === "Service" && obj.spec.type === "LoadBalancer" && old?.lbIp) obj.lbIp = old.lbIp;
      if (k === "Service" && (obj.spec.type === "NodePort" || obj.spec.type === "LoadBalancer")) for (const p of obj.spec.ports) p.nodePort ??= old?.spec.ports.find((x) => x.port === p.port)?.nodePort ?? 30000 + (parseInt(digest(`${ns}/${name}/${p.port}`).slice(7, 11), 16) % 2768);
      const same = old && JSON.stringify({ ...old, restartedAt: 0 }) === JSON.stringify({ ...obj, restartedAt: 0 });
      cl().objects[key(k, ns, name)] = obj;
      return { line: `${KINDS[k].res}/${name} ${!old ? "created" : same ? "unchanged" : "configured"}` };
    }

    function apply(c, docs, nsFlag) {
      let st = 0;
      for (const { doc, file } of docs) {
        const k = doc.kind;
        if (!KINDS[k] || k === "Pod") { c.err(`error: resource mapping not found for name: "${doc.metadata?.name}" namespace: "${doc.metadata?.namespace || ""}" from "${file}": no matches for kind "${k}" in version "${doc.apiVersion}"\nensure CRDs are installed first\n`); st = 1; continue; }
        if (!doc.metadata?.name) { c.err(`error: error validating "${file}": error validating data: metadata.name: Required value\n`); st = 1; continue; }
        const ns = KINDS[k].cluster ? "" : doc.metadata.namespace || nsFlag || "default";
        if (nsFlag && doc.metadata.namespace && nsFlag !== doc.metadata.namespace && !KINDS[k].cluster) { c.err(`error: the namespace from the provided object "${doc.metadata.namespace}" does not match the namespace "${nsFlag}". You must pass '--namespace=${doc.metadata.namespace}' to perform this operation.\n`); st = 1; continue; }
        if (!KINDS[k].cluster && !get("Namespace", "", ns)) { c.err(`Error from server (NotFound): error when creating "${file}": namespaces "${ns}" not found\n`); st = 1; continue; }
        const r = applyDoc(doc, ns, null);
        if (r.error) { c.err(`Error from server (Invalid): error when ${r.old ? "applying patch" : "creating"} "${file}": ${r.error}\n`); st = 1; continue; }
        c.out(r.line + "\n");
      }
      reconcile();
      return st;
    }

    const age = () => "2m";
    function jsonpath(v, expr) {
      const parts = expr.replace(/^\{|\}$/g, "").replace(/^\./, "").split(/\.(?![^[]*\])/).filter(Boolean);
      let cur = [v];
      for (const part of parts) {
        const m = /^([\w-]*)(?:\[(\*|\d+)\])?$/.exec(part);
        if (!m) return "";
        cur = cur.flatMap((x) => { const y = m[1] ? x?.[m[1]] : x; return m[2] == null ? [y] : m[2] === "*" ? (Array.isArray(y) ? y : []) : [y?.[Number(m[2])]]; }).filter((x) => x != null);
      }
      return cur.map((x) => (typeof x === "object" ? JSON.stringify(x) : String(x))).join(" ");
    }
    // The object as the API server would return it, for -o yaml / json / jsonpath.
    function view(kind, ns, name) {
      if (kind === "Pod") {
        const p = cl().pods[`${ns}/${name}`];
        if (!p) return null;
        const s = podState(p);
        return { apiVersion: "v1", kind: "Pod", metadata: { name, namespace: ns, labels: p.labels }, spec: p.spec, status: { phase: s.status === "Running" ? "Running" : "Pending", podIP: ipOf(name) } };
      }
      const o = get(kind, ns, name);
      if (!o) return null;
      const { restartedAt, release, lbIp: lb, ...rest } = o;
      return { apiVersion: KINDS[kind].api, ...rest, ...(kind === "Secret" ? { data: Object.fromEntries(Object.entries(o.data || {}).map(([k, v]) => [k, b64(v)])), type: "Opaque" } : {}), ...(kind === "Service" ? { spec: { ...o.spec, clusterIP: clusterIp(o) }, status: { loadBalancer: lbIp(o) ? { ingress: [{ ip: lbIp(o), ipMode: "Proxy" }] } : {} } } : {}) };
    }

    function getCmd(c, words, flags) {
      if (words[0]?.includes(",")) {
        let st = 0;
        for (const what of words[0].split(",")) { st = getCmd(c, [what], flags) || st; c.out("\n"); }
        return st;
      }
      const ns = flags.all ? null : flags.ns;
      const out = flags.o;
      let [what, name] = words;
      if (what?.includes("/")) [what, name] = what.split("/");
      if (what === "all") {
        let text = "";
        for (const k of ["Pod", "Service", "Deployment", "StatefulSet", "Ingress"]) { const t = render(k, null); if (t) text += t + "\n"; }
        if (!text) { c.err(`No resources found in ${ns} namespace.\n`); return 0; }
        c.out(text.replace(/\n$/, ""));
        return 0;
      }
      if (what === "nodes" || what === "node" || what === "no") {
        const wide = out === "wide";
        c.out(table([["NAME", "STATUS", "ROLES", "AGE", "VERSION", ...(wide ? ["INTERNAL-IP", "EXTERNAL-IP", "OS-IMAGE", "CONTAINER-RUNTIME"] : [])], [node(), "Ready", "control-plane", "1h", "v1.32.2", ...(wide ? [world.NODE_IP, "<none>", "Debian GNU/Linux 12 (bookworm)", "containerd://2.0.2"] : [])]]));
        return 0;
      }
      if (what === "endpoints" || what === "ep") {
        const svcs = list("Service", ns).filter((s) => !name || s.metadata.name === name);
        if (name && !svcs.length) { c.err(`Error from server (NotFound): endpoints "${name}" not found\n`); return 1; }
        if (!svcs.length) { c.err(`No resources found in ${ns} namespace.\n`); return 0; }
        c.out(table([["NAME", "ENDPOINTS", "AGE"], ...svcs.map((s) => [s.metadata.name, endpoints(s).map(({ p }) => `${ipOf(p.name)}:${targetOf(s, s.spec.ports[0].port)}`).join(",") || "<none>", age()])]));
        return 0;
      }
      if (what === "pvc" || what === "persistentvolumeclaims") {
        const rows = Object.keys(cl().pvcs).filter((k) => k.startsWith("pvc:") && (ns == null || k.startsWith(`pvc:${ns}/`))).map((k) => [k.split("/").pop(), "Bound", `pvc-${rand(k, 8)}`, "1Gi", "RWO", "standard", age()]);
        if (!rows.length) { c.err(`No resources found in ${ns} namespace.\n`); return 0; }
        c.out(table([["NAME", "STATUS", "VOLUME", "CAPACITY", "ACCESS MODES", "STORAGECLASS", "AGE"], ...rows]));
        return 0;
      }
      if (what === "events" || what === "ev") {
        const rows = pods(ns).flatMap((p) => podState(p).events.filter((e) => e.startsWith("Warning")).map((e) => { const [type, reason, obj, ...msg] = e.split(/\s{2,}/); return [age(), type, reason, obj, msg.join(" ")]; }));
        if (!rows.length) { c.err(`No resources found in ${ns} namespace.\n`); return 0; }
        c.out(table([["LAST SEEN", "TYPE", "REASON", "OBJECT", "MESSAGE"], ...rows]));
        return 0;
      }
      const kind = kindOf(what);
      if (!kind) { c.err(`error: the server doesn't have a resource type "${what || ""}"\n`); return 1; }
      if (out && name) {
        const v = view(kind, KINDS[kind].cluster ? "" : flags.ns, name);
        if (!v) { c.err(`Error from server (NotFound): ${KINDS[kind].plural}${kind === "Deployment" || kind === "StatefulSet" ? ".apps" : ""} "${name}" not found\n`); return 1; }
        if (out === "json") c.out(JSON.stringify(v, null, 4) + "\n");
        else if (out === "yaml") c.out(toYaml(v) + "\n");
        else if (out.startsWith("jsonpath=")) c.out(jsonpath(v, out.slice(9).replace(/^'|'$/g, "")));
        else if (out !== "wide") { c.err(`error: unable to match a printer suitable for the output format "${out}"\n`); return 1; }
        if (out !== "wide") return 0;
      }
      const text = render(kind, name, out === "wide", flags.l);
      if (text == null) { c.err(`Error from server (NotFound): ${KINDS[kind].plural}${kind === "Deployment" || kind === "StatefulSet" ? ".apps" : ""} "${name}" not found\n`); return 1; }
      if (!text) { c.err(ns == null ? "No resources found\n" : `No resources found in ${ns} namespace.\n`); return 0; }
      c.out(text);
      return 0;

      function render(k, only, wide, label) {
        const pick = (rows) => (only ? rows.filter((r) => r.name === only) : rows);
        const nsCol = ns == null && !KINDS[k].cluster;
        const head = (cols) => (nsCol ? ["NAMESPACE", ...cols] : cols);
        const row = (o, cols) => (nsCol ? [o.ns ?? o.metadata?.namespace, ...cols] : cols);
        let rows;
        if (k === "Pod") {
          rows = pick(pods(ns).filter((p) => !label || Object.entries(Object.fromEntries([label.split("=")])).every(([a, b]) => p.labels[a] === b)));
          if (only && !rows.length) return null;
          return rows.length ? table([head(["NAME", "READY", "STATUS", "RESTARTS", "AGE", ...(wide ? ["IP", "NODE"] : [])]), ...rows.map((p) => { p.looks++; const s = podState(p); return row(p, [p.name, `${s.ready ? 1 : 0}/1`, s.status, s.restarts ? `${s.restarts} (30s ago)` : 0, age(), ...(wide ? [s.status === "Running" ? ipOf(p.name) : "<none>", node()] : [])]); })]) : "";
        }
        rows = pick(list(k, ns).map((o) => ({ ...o, name: o.metadata.name })));
        if (only && !rows.length) return null;
        if (!rows.length) return "";
        if (k === "Deployment") return table([head(["NAME", "READY", "UP-TO-DATE", "AVAILABLE", "AGE"]), ...rows.map((d) => { const ps = pods(d.metadata.namespace).filter((p) => p.owner === `Deployment/${d.name}`); const hash = rand(JSON.stringify(d.spec.template) + (d.restartedAt || ""), 10); const ready = ps.filter((p) => podState(p).ready).length; return row(d, [d.name, `${ready}/${d.spec.replicas ?? 1}`, ps.filter((p) => p.hash === hash).length, ready, age()]); })]);
        if (k === "StatefulSet") return table([head(["NAME", "READY", "AGE"]), ...rows.map((d) => row(d, [d.name, `${pods(d.metadata.namespace).filter((p) => p.owner === `StatefulSet/${d.name}` && podState(p).ready).length}/${d.spec.replicas ?? 1}`, age()]))]);
        if (k === "Service") return table([head(["NAME", "TYPE", "CLUSTER-IP", "EXTERNAL-IP", "PORT(S)", "AGE"]), ...rows.map((s) => row(s, [s.name, s.spec.type || "ClusterIP", clusterIp(s), s.spec.type === "LoadBalancer" ? lbIp(s) || "<pending>" : "<none>", (s.spec.ports || []).map((p) => `${p.port}${p.nodePort ? `:${p.nodePort}` : ""}/TCP`).join(","), age()]))]);
        if (k === "Ingress") return table([head(["NAME", "CLASS", "HOSTS", "ADDRESS", "PORTS", "AGE"]), ...rows.map((g) => row(g, [g.name, g.spec.ingressClassName || "<none>", (g.spec.rules || []).map((r) => r.host || "*").join(","), controller() ? "localhost" : "", "80", age()]))]);
        if (k === "ConfigMap") return table([head(["NAME", "DATA", "AGE"]), ...rows.map((o) => row(o, [o.name, Object.keys(o.data || {}).length, age()]))]);
        if (k === "Secret") return table([head(["NAME", "TYPE", "DATA", "AGE"]), ...rows.map((o) => row(o, [o.name, "Opaque", Object.keys(o.data || {}).length, age()]))]);
        if (k === "Namespace") return table([["NAME", "STATUS", "AGE"], ...rows.map((o) => [o.name, "Active", age()])]);
        return "";
      }
    }

    function describe(c, words, ns) {
      let [what, name] = words;
      if (what?.includes("/")) [what, name] = what.split("/");
      const kind = kindOf(what);
      if (!kind) { c.err(`error: the server doesn't have a resource type "${what || ""}"\n`); return 1; }
      const targets = kind === "Pod" ? pods(ns).filter((p) => !name || p.name === name || p.name.startsWith(name)) : list(kind, ns).filter((o) => !name || o.metadata.name === name);
      if (!targets.length) { c.err(name ? `Error from server (NotFound): ${KINDS[kind].plural} "${name}" not found\n` : `No resources found in ${ns} namespace.\n`); return 1; }
      const out = [];
      for (const t of targets) {
        if (kind === "Pod") {
          const s = podState(t), ct = t.spec.containers[0];
          const probe = (p, label) => p?.httpGet ? [`    ${label}:  http-get http://:${p.httpGet.port}${p.httpGet.path || "/"} delay=${p.initialDelaySeconds || 0}s period=${p.periodSeconds || 10}s`] : p?.exec ? [`    ${label}:  exec [${p.exec.command.join(" ")}] period=${p.periodSeconds || 10}s`] : [];
          out.push(`Name:         ${t.name}`, `Namespace:    ${t.ns}`, `Node:         ${node()}/172.18.0.2`, `Labels:       ${Object.entries(t.labels).map(([a, b]) => `${a}=${b}`).join(",")}`, `Status:       ${s.status === "Running" ? "Running" : "Pending"}`, `IP:           ${s.status === "Running" ? ipOf(t.name) : ""}`, `Controlled By:  ${t.owner.startsWith("Deployment") ? `ReplicaSet/${t.name.split("-").slice(0, -1).join("-")}` : t.owner}`, "Containers:", `  ${ct.name}:`, `    Image:          ${ct.image}`, `    Port:           ${(ct.ports || []).map((p) => `${p.containerPort}/TCP`).join(", ") || "<none>"}`,
            s.status === "Running" ? "    State:          Running" : `    State:          Waiting\n      Reason:       ${s.status}`, `    Ready:          ${s.ready ? "True" : "False"}`, `    Restart Count:  ${s.restarts || 0}`, ...probe(ct.livenessProbe, "Liveness"), ...probe(ct.readinessProbe, "Readiness"),
            `    Environment:\n${(ct.env || []).map((e) => `      ${e.name}:  ${e.valueFrom?.secretKeyRef ? `<set to the key '${e.valueFrom.secretKeyRef.key}' in secret '${e.valueFrom.secretKeyRef.name}'>` : e.valueFrom?.configMapKeyRef ? `<set to the key '${e.valueFrom.configMapKeyRef.key}' of config map '${e.valueFrom.configMapKeyRef.name}'>` : e.value}`).join("\n") || "      <none>"}`,
            ...(ct.envFrom || []).map((f) => `    Environment Variables from:\n      ${(f.configMapRef || f.secretRef)?.name}  ${f.configMapRef ? "ConfigMap" : "Secret"}  Optional: false`),
            "Volumes:", ...(t.spec.volumes || []).map((v) => `  ${v.name}:  ${v.configMap ? `ConfigMap (${v.configMap.name})` : v.emptyDir ? "EmptyDir (a temporary directory that shares a pod's lifetime)" : v.persistentVolumeClaim ? `PersistentVolumeClaim (${v.persistentVolumeClaim.claimName})` : "?"}`), ...t.claims.map((n) => `  ${n}:  PersistentVolumeClaim (${n}-${t.name})`),
            "Events:", "  Type     Reason     From     Message", ...s.events.map((e) => { const [type, reason, , ...msg] = e.split(/\s{2,}/); return `  ${type.padEnd(8)} ${reason.padEnd(10)} kubelet  ${msg.join(" ")}`; }), "");
        } else if (kind === "Service") {
          const eps = endpoints(t);
          out.push(`Name:              ${t.metadata.name}`, `Namespace:         ${t.metadata.namespace}`, `Selector:          ${Object.entries(t.spec.selector || {}).map(([a, b]) => `${a}=${b}`).join(",")}`, `Type:              ${t.spec.type || "ClusterIP"}`, `IP:                ${clusterIp(t)}`, ...(lbIp(t) ? [`LoadBalancer Ingress:     ${lbIp(t)} (Proxy)`] : []), ...(t.spec.ports || []).map((p) => `Port:              <unset>  ${p.port}/TCP\nTargetPort:        ${p.targetPort ?? p.port}/TCP`), `Endpoints:         ${eps.map(({ p }) => `${ipOf(p.name)}:${targetOf(t, t.spec.ports[0].port)}`).join(",")}`, "Events:            <none>", "");
        } else {
          const { restartedAt, release, lbIp: ip, ...rest } = t;
          out.push(toYaml(kind === "Secret" ? { ...rest, data: Object.fromEntries(Object.keys(t.data || {}).map((k) => [k, `${String(t.data[k]).length} bytes`])) } : rest), "");
        }
      }
      c.out(out.join("\n"));
      return 0;
    }

    function rollout(c, words, ns) {
      const [verb, ref] = words;
      const [what, name] = (ref || "").split("/");
      const kind = kindOf(what);
      const obj = kind && get(kind, ns, name);
      if (!obj || (kind !== "Deployment" && kind !== "StatefulSet")) { c.err(`Error from server (NotFound): ${kind ? KINDS[kind].plural : what}${kind ? ".apps" : ""} "${name || ""}" not found\n`); return 1; }
      if (verb === "restart") { obj.restartedAt = `${cl().seq++}`; reconcile(); c.out(`${KINDS[kind].res}/${name} restarted\n`); return 0; }
      if (verb !== "status") { c.err("(playground) kubectl rollout here: status, restart\n"); return 1; }
      const ps = pods(ns).filter((p) => p.owner === `${kind}/${name}`);
      const want = obj.spec.replicas ?? 1;
      const hash = rand(JSON.stringify(obj.spec.template) + (obj.restartedAt || ""), 10);
      const ready = ps.filter((p) => (kind === "StatefulSet" || p.hash === hash) && podState(p).ready).length;
      if (ready >= want && ps.length === want) { c.out(kind === "Deployment" ? `deployment "${name}" successfully rolled out\n` : `partitioned roll out complete: ${want} new pods have been updated...\n`); return 0; }
      c.out(kind === "Deployment" ? `Waiting for deployment "${name}" rollout to finish: ${ready} of ${want} updated replicas are available...\n` : `Waiting for ${want} pods to be ready...\n`);
      c.err("error: timed out waiting for the condition\n(playground: the rollout cannot finish while its Pods are not Ready: kubectl get pods and kubectl describe pod show why)\n");
      return 1;
    }

    function kubectl(c) {
      const flags = { ns: "default" };
      const words = [];
      const a = c.args;
      for (let i = 0; i < a.length; i++) {
        const [f, inline] = a[i].startsWith("--") && a[i].includes("=") ? [a[i].slice(0, a[i].indexOf("=")), a[i].slice(a[i].indexOf("=") + 1)] : [a[i], null];
        const val = () => inline ?? a[++i];
        if (f === "-n" || f === "--namespace") flags.ns = val();
        else if (f === "-A" || f === "--all-namespaces") flags.all = true;
        else if (f === "-o" || f === "--output") flags.o = val();
        else if (/^-o\S/.test(f)) flags.o = f.slice(2);
        else if (f === "-f" || f === "--filename") (flags.f ||= []).push(val());
        else if (f === "-l" || f === "--selector") flags.l = val();
        else if (f === "--context") flags.context = val();
        else if (f === "-c" || f === "--container" || f === "--timeout" || f === "--tail") val();
        else if (f === "--previous" || f === "-p") flags.previous = true;
        else if (f === "--replicas") flags.replicas = Number(val());
        else if (f === "--from-file" || f === "--from-literal") (flags[f.slice(2)] ||= []).push(val());
        else if (f.startsWith("-") && f !== "-") flags[f.replace(/^-+/, "")] = true;
        else words.push(a[i]);
      }
      if (!state.cluster && !["version", "config"].includes(words[0])) {
        c.err('E1116 10:00:00.000000    4211 memcache.go:265] couldn\'t get current server API group list: Get "http://localhost:8080/api?timeout=32s": dial tcp 127.0.0.1:8080: connect: connection refused\nThe connection to the server localhost:8080 was refused - did you specify the right host or port?\n');
        return 1;
      }
      if (flags.context && flags.context !== ctx()) { c.err(`error: context "${flags.context}" does not exist\n`); return 1; }
      const [cmd, ...rest] = words;
      const ns = flags.ns;
      switch (cmd) {
        case "get": return getCmd(c, rest, flags);
        case "describe": return describe(c, rest, ns);
        case "apply": case "create": case "delete": {
          // kubectl create configmap / secret generic NAME --from-file=PATH | --from-literal=KEY=VALUE
          if (cmd === "create" && (rest[0] === "configmap" || rest[0] === "cm" || rest[0] === "secret")) {
            const kind = rest[0] === "secret" ? "Secret" : "ConfigMap", name = rest[0] === "secret" ? rest[2] : rest[1];
            if (rest[0] === "secret" && rest[1] !== "generic") { c.err("(playground) kubectl create secret here: generic NAME --from-literal=KEY=VALUE\n"); return 1; }
            if (!name) { c.err(`error: exactly one NAME is required, got 0\n`); return 1; }
            if (!get("Namespace", "", ns)) { c.err(`error: failed to create ${kind.toLowerCase()}: namespaces "${ns}" not found\n`); return 1; }
            if (get(kind, ns, name)) { c.err(`error: failed to create ${kind.toLowerCase()}: ${KINDS[kind].plural} "${name}" already exists\n`); return 1; }
            const data = {};
            for (const spec of flags["from-file"] || []) {
              const [k, path] = spec.includes("=") ? spec.split("=") : [FS.base(spec), spec];
              const text = c.fs.get(c.path(path))?.text;
              if (text == null) { c.err(`error: error reading ${path}: no such file or directory\n`); return 1; }
              data[k] = text;
            }
            for (const spec of flags["from-literal"] || []) { const k = spec.indexOf("="); if (k < 0) { c.err(`error: invalid literal source ${spec}, expected key=value\n`); return 1; } data[spec.slice(0, k)] = spec.slice(k + 1); }
            cl().objects[key(kind, ns, name)] = { kind, metadata: { name, namespace: ns }, data };
            reconcile();
            c.out(`${KINDS[kind].res}/${name} created\n`); return 0;
          }
          if (cmd === "create" && rest[0] === "namespace" && rest[1]) {
            if (get("Namespace", "", rest[1])) { c.err(`Error from server (AlreadyExists): namespaces "${rest[1]}" already exists\n`); return 1; }
            cl().objects[key("Namespace", "", rest[1])] = { kind: "Namespace", metadata: { name: rest[1] } };
            c.out(`namespace/${rest[1]} created\n`); return 0;
          }
          if (cmd === "delete" && !flags.f) {
            let [what, name] = rest;
            if (what?.includes("/")) [what, name] = what.split("/");
            const kind = kindOf(what);
            if (kind === "Pod") {
              const p = cl().pods[`${ns}/${name}`];
              if (!p) { c.err(`Error from server (NotFound): pods "${name}" not found\n`); return 1; }
              delete cl().pods[`${ns}/${name}`];
              state.forwards = state.forwards.filter((f) => f.pod !== name);
              reconcile();
              c.out(`pod "${name}" deleted\n`); return 0;
            }
            if (what === "pvc" && name) { const k = `pvc:${ns}/${name}`; if (!cl().pvcs[k]) { c.err(`Error from server (NotFound): persistentvolumeclaims "${name}" not found\n`); return 1; } delete cl().pvcs[k]; c.out(`persistentvolumeclaim "${name}" deleted\n`); return 0; }
            const obj = kind && get(kind, KINDS[kind].cluster ? "" : ns, name);
            if (!obj) { c.err(`Error from server (NotFound): ${kind ? KINDS[kind].plural : what} "${name || ""}" not found\n`); return 1; }
            delete cl().objects[key(kind, ns, name)];
            reconcile();
            c.out(`${KINDS[kind].res} "${name}" deleted\n`); return 0;
          }
          if (!flags.f) { c.err(`error: must specify one of -f and -k\n`); return 1; }
          let docs;
          try { docs = readManifests(c, flags.f); } catch (e) { c.err(e.message + "\n"); return 1; }
          if (cmd !== "delete") return apply(c, docs, flags.n === undefined ? null : ns);
          for (const { doc } of docs) {
            const k = doc.kind, n2 = doc.metadata?.namespace || ns;
            if (!get(k, n2, doc.metadata?.name)) { c.err(`Error from server (NotFound): error when deleting: ${KINDS[k]?.plural || k} "${doc.metadata?.name}" not found\n`); continue; }
            delete cl().objects[key(k, n2, doc.metadata.name)];
            c.out(`${KINDS[k].res} "${doc.metadata.name}" deleted\n`);
          }
          reconcile();
          return 0;
        }
        case "logs": {
          let ref = rest[0] || "";
          let pod;
          if (ref.includes("/")) { const [w, n] = ref.split("/"); const kind = kindOf(w); pod = pods(ns).find((p) => kind === "Pod" ? p.name === n : p.owner === `${kind}/${n}`); }
          else pod = cl().pods[`${ns}/${ref}`];
          if (!pod) { c.err(ref ? `error: error from server (NotFound): pods "${ref}" not found in namespace "${ns}"\n` : "error: expected 'logs [-f] [-p] (POD | TYPE/NAME) [-c CONTAINER]'.\n"); return 1; }
          const s = podState(pod);
          if (s.waiting || s.status === "ContainerCreating" || s.status === "CreateContainerConfigError") { c.err(`Error from server (BadRequest): container "${pod.spec.containers[0].name}" in pod "${pod.name}" is waiting to start: ${s.status === "ImagePullBackOff" || s.status === "ErrImagePull" ? "trying and failing to pull image" : s.status === "ContainerCreating" ? "ContainerCreating" : "CreateContainerConfigError"}\n`); return 1; }
          c.out(s.log || "");
          return 0;
        }
        case "rollout": return rollout(c, rest, ns);
        case "scale": {
          const [what, name] = (rest[0] || "").split("/");
          const kind = kindOf(what), obj = kind && get(kind, ns, name);
          if (!obj || flags.replicas == null || Number.isNaN(flags.replicas)) { c.err(obj ? "error: required flag(s) \"replicas\" not set\n" : `Error from server (NotFound): ${what} "${name || ""}" not found\n`); return 1; }
          obj.spec.replicas = flags.replicas; reconcile();
          c.out(`${KINDS[kind].res}/${name} scaled\n`); return 0;
        }
        case "patch": {
          let [what, name] = rest;
          if (what?.includes("/")) [what, name] = what.split("/");
          const kind = kindOf(what), obj = kind && get(kind, ns, name);
          if (!obj) { c.err(`Error from server (NotFound): ${what} "${name || ""}" not found\n`); return 1; }
          let patch;
          try { patch = JSON.parse(flags.p ? c.args[c.args.indexOf("-p") + 1] : c.args[c.args.findIndex((x) => x === "--patch") + 1]); } catch { c.err("error: unable to parse the patch: expected JSON, such as -p '{\"data\":{\"KEY\":\"value\"}}'\n"); return 1; }
          if (patch.data) obj.data = { ...obj.data, ...(kind === "Secret" ? Object.fromEntries(Object.entries(patch.data).map(([k, v]) => [k, atob(v)])) : patch.data) };
          if (patch.stringData) obj.data = { ...obj.data, ...patch.stringData };
          c.out(`${KINDS[kind].res}/${name} patched\n`); return 0;
        }
        case "port-forward": {
          const [ref, ports] = rest;
          const [lp, rp] = String(ports || "").split(":").map(Number);
          if (!ref || !lp) { c.err("error: TYPE/NAME and list of ports are required for port-forward\n"); return 1; }
          let [what, name] = ref.includes("/") ? ref.split("/") : ["pod", ref];
          const kind = kindOf(what);
          let pod, remote = rp || lp;
          if (kind === "Service") {
            const svc = get("Service", ns, name);
            if (!svc) { c.err(`Error from server (NotFound): services "${name}" not found\n`); return 1; }
            pod = pods(ns).find((p) => matches(svc.spec.selector, p.labels) && podState(p).status === "Running");
            if (!pod) { c.err(`error: unable to forward port because pod is not running. (playground: no running Pod matches the Service's selector ${Object.entries(svc.spec.selector || {}).map(([a, b]) => `${a}=${b}`).join(",")}; kubectl get endpoints -n ${ns} shows the same)\n`); return 1; }
            remote = targetOf(svc, remote);
          } else if (kind === "Deployment") pod = pods(ns).find((p) => p.owner === `Deployment/${name}` && podState(p).status === "Running");
          else pod = cl().pods[`${ns}/${name}`];
          if (!pod) { c.err(`Error from server (NotFound): pods "${name}" not found\n`); return 1; }
          if (podState(pod).status !== "Running") { c.err(`error: unable to forward port because pod is not running. Current status=Pending\n`); return 1; }
          if (world.answer(lp, { method: "GET", path: "/" }) !== "refused") { c.err(`Unable to listen on port ${lp}: Listeners failed to create with the following errors: [unable to create listener: Error listen tcp4 127.0.0.1:${lp}: bind: address already in use]\nerror: unable to listen on any of the requested ports: [{${lp} ${remote}}]\n`); return 1; }
          state.forwards.push({ port: lp, ns, pod: pod.name, remote });
          c.out(`Forwarding from 127.0.0.1:${lp} -> ${remote}\nForwarding from [::1]:${lp} -> ${remote}\n(playground: it keeps forwarding in the background; stop it with: pkill -f port-forward)\n`);
          return 0;
        }
        case "config": {
          const [sub, arg] = rest;
          if (!state.cluster) { if (sub === "get-contexts") c.out("CURRENT   NAME   CLUSTER   AUTHINFO   NAMESPACE\n"); else c.err("error: current-context is not set\n"); return sub === "get-contexts" ? 0 : 1; }
          if (sub === "current-context") { c.out(ctx() + "\n"); return 0; }
          if (sub === "get-contexts") { c.out(`CURRENT   NAME          CLUSTER       AUTHINFO      NAMESPACE\n*         ${ctx()}   ${ctx()}   ${ctx()}   \n`); return 0; }
          if (sub === "use-context") { if (arg !== ctx()) { c.err(`error: no context exists with the name: "${arg}"\n`); return 1; } c.out(`Switched to context "${ctx()}".\n`); return 0; }
          if (sub === "set-context") { c.out(`Context "${ctx()}" modified.\n`); return 0; }
          c.err("(playground) kubectl config here: current-context, get-contexts, use-context\n"); return 1;
        }
        case "cluster-info": c.out("Kubernetes control plane is running at https://127.0.0.1:39211\nCoreDNS is running at https://127.0.0.1:39211/api/v1/namespaces/kube-system/services/kube-dns:dns/proxy\n"); return 0;
        case "version": c.out("Client Version: v1.32.2\nKustomize Version: v5.5.0\nServer Version: v1.32.2\n"); return 0;
        case "run": {
          // kubectl run NAME --rm -i --image=curlimages/curl -- curl ... : a throwaway Pod for testing from inside.
          const sep = c.args.indexOf("--");
          const name = rest[0];
          const image = (c.args.find((a) => a.startsWith("--image=")) || "").slice(8) || c.args[c.args.indexOf("--image") + 1];
          if (!name || !image) { c.err('error: required flag(s) "image" not set\n'); return 1; }
          if (!get("Namespace", "", ns)) { c.err(`Error from server (NotFound): namespaces "${ns}" not found\n`); return 1; }
          const argv = sep >= 0 ? c.args.slice(sep + 1) : [];
          const tool = argv[0];
          if (!/^(curlimages\/curl|busybox|alpine)(:[\w.-]+)?$/.test(image) || !tool) { c.err("(playground) kubectl run here makes a test Pod: kubectl run test --rm -i --image=curlimages/curl -n NAMESPACE -- curl -s http://SERVICE/api/health\n"); return 1; }
          if (!(tool === "curl" && /curl/.test(image)) && !(tool === "wget" && !/curl/.test(image))) { c.err(`(playground) ${image} has ${/curl/.test(image) ? "curl" : "wget"}: -- ${/curl/.test(image) ? "curl -s URL" : "wget -qO- URL"}\n`); return 1; }
          const url = argv.slice(1).find((a) => !a.startsWith("-"));
          const quiet = argv.some((a) => /^-[a-zA-Z]*[sq]/.test(a));
          const r = url ? inside(url, ns, { method: "GET", body: "" }) : { code: 2, error: "no URL specified" };
          if (r.code) c.err(tool === "curl" ? (quiet && !argv.some((a) => /S/.test(a)) ? "" : `curl: (${r.code}) ${r.error}\n`) : `wget: ${r.code === 6 ? "bad address" : "can't connect to remote host"} '${url}'\n`);
          else c.out(r.body.endsWith("\n") ? r.body : r.body + "\n");
          if (flags.rm) c.out(`pod "${name}" deleted from ${ns} namespace\n`);
          return r.code ? (tool === "curl" ? r.code : 1) : 0;
        }
        case "exec": case "edit": c.err(`(playground) kubectl ${cmd} is not in this terminal: change the files and kubectl apply -f, or look with get, describe and logs\n`); return 1;
        default: c.err(`error: unknown command "${cmd || ""}" for "kubectl"\n(playground) kubectl here: get, describe, apply, create, delete, logs, rollout, scale, patch, port-forward, run, config, cluster-info, version\n`); return 1;
      }
    }

    function kind(c) {
      const [cmd, what, ...rest] = c.args;
      const at = rest.indexOf("--name");
      const name = at >= 0 && rest[at + 1] ? rest[at + 1] : "kind";
      if (cmd === "get" && what === "clusters") { if (state.cluster) c.out(state.cluster.name + "\n"); else c.err("No kind clusters found.\n"); return 0; }
      if (cmd === "get" && what === "nodes") { if (state.cluster) c.out(`${node()}\n`); else c.err(`No kind nodes found for cluster "${name}".\n`); return 0; }
      if (cmd === "create" && what === "cluster") {
        if (state.cluster) { c.err(`ERROR: failed to create cluster: node(s) already exist for a cluster with the name "${state.cluster.name}"\n(playground: this terminal holds one cluster; kind delete cluster --name ${state.cluster.name} removes it)\n`); return 1; }
        if (!/^[a-z0-9][a-z0-9.-]*$/.test(name)) { c.err(`ERROR: failed to create cluster: '${name}' is not a valid cluster name, cluster names must match ^[a-z0-9.-]+$\n`); return 1; }
        // --config: the node's extra port mappings (for an Ingress controller) and its labels.
        const cfgAt = rest.indexOf("--config");
        let ports = [];
        if (cfgAt >= 0) {
          const file = rest[cfgAt + 1];
          const text = file && c.fs.get(c.path(file))?.text;
          if (text == null) { c.err(`ERROR: failed to create cluster: error reading file: open ${file}: no such file or directory\n`); return 1; }
          let cfg;
          try { cfg = parseYaml(text)[0] || {}; } catch (e) { c.err(`ERROR: failed to create cluster: unable to decode config: yaml: line ${e.line}: ${e.message}\n`); return 1; }
          if (cfg.kind !== "Cluster" || !/^kind\.x-k8s\.io\//.test(cfg.apiVersion || "")) { c.err(`ERROR: failed to create cluster: unknown apiVersion: ${cfg.apiVersion}\n`); return 1; }
          ports = (cfg.nodes?.[0]?.extraPortMappings || []).map((m) => ({ host: Number(m.hostPort), inside: Number(m.containerPort), ...(m.listenAddress ? { bind: m.listenAddress } : {}) }));
        }
        const taken = ports.find((p) => world.answer(p.host, { method: "GET", path: "/" }) !== "refused");
        if (taken) { c.err(`ERROR: failed to create cluster: command "docker run --name ${name}-control-plane ..." failed with error: exit status 125\nCommand Output: docker: Error response from daemon: driver failed programming external connectivity on endpoint ${name}-control-plane: Bind for 0.0.0.0:${taken.host} failed: port is already allocated.\n`); return 1; }
        state.cluster = newCluster(name);
        if (!state.networks.includes("kind")) state.networks.push("kind");
        state.containers.push({ id: digest(`node${name}`).slice(7), name: node(), kind: "kindnode", image: "kindest/node:v1.32.2", ports: [...ports, { host: 39211, inside: 6443, bind: "127.0.0.1" }], networks: ["kind"], env: {}, cmd: [], running: true, log: "", restart: "unless-stopped" });
        c.err(`Creating cluster "${name}" ...\n ✓ Ensuring node image (kindest/node:v1.32.2) 🖼\n ✓ Preparing nodes 📦\n ✓ Writing configuration 📜\n ✓ Starting control-plane 🕹️\n ✓ Installing CNI 🔌\n ✓ Installing StorageClass 💾\nSet kubectl context to "kind-${name}"\nYou can now use your cluster with:\n\nkubectl cluster-info --context kind-${name}\n`);
        return 0;
      }
      if (cmd === "delete" && what === "cluster") {
        c.err(`Deleting cluster "${name}" ...\n`);
        if (!state.cluster || state.cluster.name !== name) return 0;
        c.err(`Deleted nodes: ["${node()}"]\n`);
        state.containers = state.containers.filter((b) => b.kind !== "kindnode");
        state.cluster = null; state.forwards = []; state.helm = null;
        return 0;
      }
      if (cmd === "load" && what === "docker-image") {
        if (!state.cluster) { c.err(`ERROR: no nodes found for cluster "${name}"\n`); return 1; }
        const ref = rest.find((a, k) => !a.startsWith("-") && rest[k - 1] !== "--name");
        const img = ref && world.image(ref);
        if (!img) { c.err(`ERROR: image: "${ref || ""}" not present locally\n`); return 1; }
        cl().nodeImages[ref] = img.id;
        c.err(`Image: "${ref}" with ID "${img.id}" not yet present on node "${node()}", loading...\n`);
        return 0;
      }
      c.err("(playground) kind here: create cluster, delete cluster, get clusters, get nodes, load docker-image\n");
      return 1;
    }

    // --- traffic from this machine into the cluster ------------------------------------------------------
    // The nginx Ingress controller, when one is running: { hostPort } or null.
    function controller() {
      const rel = Object.values(state.helm?.releases || {}).find((r) => r.chart === "ingress-nginx" && r.status === "deployed");
      if (!rel) return null;
      const pod = pods(rel.ns).find((p) => p.owner === "Deployment/ingress-nginx-controller" && podState(p).ready);
      const on = rel.values.controller?.hostPort?.enabled;
      return pod ? { hostPort: on === true || on === "true" } : null;
    }
    // A Service's first Ready Pod that listens where the Service sends traffic: { run, pod }, { none } or { wrongPort }.
    function backend(svc, port) {
      const target = targetOf(svc, port);
      const eps = endpoints(svc);
      if (!eps.length) return { none: true };
      const hit = eps.find(({ s }) => s.run && s.run.port === target);
      return hit ? { run: hit.s.run, pod: hit.p } : { wrongPort: true };
    }
    const nginxPage = (status, text) => ({ status, body: `<html>\n<head><title>${status} ${text}</title></head>\n<body>\n<center><h1>${status} ${text}</h1></center>\n<hr><center>nginx</center>\n</body>\n</html>\n` });
    // How the nginx Ingress controller routes a request: by Host, then the longest matching path.
    function route(req, tls) {
      const host = String(req.host || "").split(":")[0];
      const path = new URL(req.path, "http://x").pathname;
      let best = null;
      for (const ing of list("Ingress")) {
        if (ing.spec.ingressClassName !== "nginx" && ing.metadata.annotations?.["kubernetes.io/ingress.class"] !== "nginx") continue;
        for (const rule of ing.spec.rules || []) {
          if (rule.host && rule.host !== host) continue;
          for (const pth of rule.http?.paths || []) {
            const p = pth.path || "/";
            const ok = pth.pathType === "Exact" ? path === p : p === "/" || path === p || path.startsWith(p.replace(/\/$/, "") + "/");
            if (ok && (!best || p.length > best.p.length)) best = { p, ing, b: pth.backend.service };
          }
        }
      }
      if (!best) return { ...nginxPage(404, "Not Found"), tls };
      const svc = get("Service", best.ing.metadata.namespace, best.b.name);
      const port = best.b.port.number ?? svc?.spec.ports.find((x) => x.name === best.b.port.name)?.port;
      const target = svc && backend(svc, port);
      if (!target || target.none) return { ...nginxPage(503, "Service Temporarily Unavailable"), tls };
      if (target.wrongPort) return { ...nginxPage(502, "Bad Gateway"), tls };
      return { ...world.serve(target.run, { pod: target.pod }, req), via: "ingress", tls };
    }
    // A connection to the kind node on a port: the Ingress controller's host ports, or a NodePort.
    // A request from inside the cluster, as a Pod in namespace ns makes it: Services by name, full DNS name or ClusterIP.
    function inside(url, ns, req) {
      const m = /^(?:http:\/\/)?([^/:]+)(?::(\d+))?(\/.*)?$/.exec(url);
      if (!m) return { code: 3, error: "URL rejected: Malformed input to a URL function" };
      const [, host, p, path = "/"] = m;
      const port = Number(p || 80);
      let svc = list("Service").find((x) => clusterIp(x) === host);
      if (!svc) {
        const parts = host.replace(/\.svc\.cluster\.local$/, "").replace(/\.svc$/, "").split(".");
        if (parts.length <= 2) svc = get("Service", parts[1] || ns, parts[0]);
        if (!svc) return { code: 6, error: `Could not resolve host: ${host}` };
      }
      if (!(svc.spec.ports || []).some((x) => x.port === port)) return { code: 28, error: `Failed to connect to ${host} port ${port} after 10002 ms: Timeout was reached` };
      const target = backend(svc, port);
      if (target.none || target.wrongPort) return { code: 7, error: `Failed to connect to ${host} port ${port} after 1 ms: Couldn't connect to server` };
      const r = world.serve(target.run, { pod: target.pod }, { ...req, path, host });
      if (r.status === 200) ((state.reached ||= {})[r.app] ||= {}).clusterip = true;
      return r;
    }
    // A request to a LoadBalancer's external IP, which cloud-provider-kind answers.
    world.tools.lb = (ip, port, req) => {
      if (!state.cluster || !state.jobs.cloudProvider) return null;
      const svc = list("Service").find((x) => lbIp(x) === ip);
      if (!svc) return null;
      if (!(svc.spec.ports || []).some((x) => x.port === port)) return "refused";
      if (svc.metadata.name === "ingress-nginx-controller") return route(req, port === 443);
      const target = backend(svc, port);
      if (target.run) return { ...world.serve(target.run, { pod: target.pod }, req), via: "loadbalancer" };
      return target.none ? "refused" : { status: 0 };
    };
    world.tools.isLb = (ip) => !!state.cluster && list("Service").some((x) => x.lbIp === ip);

    world.tools.node = (port, req) => {
      if (!state.cluster) return "refused";
      const ctl = controller();
      if (ctl?.hostPort && (port === 80 || port === 443)) return route(req, port === 443);
      for (const svc of list("Service")) {
        const p = (svc.spec.ports || []).find((x) => x.nodePort === port);
        if (!p) continue;
        const target = backend(svc, p.port);
        if (target.run) return { ...world.serve(target.run, { pod: target.pod }, req), via: "nodeport" };
        return target.none ? "refused" : { status: 0 };
      }
      return "refused";
    };

    // --- Helm ----------------------------------------------------------------------------------------------
    const helmState = () => (state.helm ||= { repos: {}, releases: {} });
    const INGRESS_REPO = "https://kubernetes.github.io/ingress-nginx";
    const INGRESS_VALUES = "controller:\n  hostPort:\n    enabled: false\n  service:\n    type: LoadBalancer\n  ingressClassResource:\n    name: nginx\n";
    // The ingress-nginx chart, as far as this cluster needs it: the controller and its Service.
    function ingressChart(values) {
      const v = values.controller || {};
      const labels = { "app.kubernetes.io/name": "ingress-nginx", "app.kubernetes.io/component": "controller" };
      const hostPort = v.hostPort?.enabled === true || v.hostPort?.enabled === "true";
      return [
        { apiVersion: "apps/v1", kind: "Deployment", metadata: { name: "ingress-nginx-controller", labels }, spec: { replicas: 1, selector: { matchLabels: labels }, template: { metadata: { labels }, spec: { containers: [{ name: "controller", image: "registry.k8s.io/ingress-nginx/controller:v1.12.0", ports: [{ name: "http", containerPort: 80, ...(hostPort ? { hostPort: 80 } : {}) }, { name: "https", containerPort: 443, ...(hostPort ? { hostPort: 443 } : {}) }] }] } } } },
        { apiVersion: "v1", kind: "Service", metadata: { name: "ingress-nginx-controller", labels }, spec: { type: v.service?.type || "LoadBalancer", selector: labels, ports: [{ name: "http", port: 80, targetPort: 80 }, { name: "https", port: 443, targetPort: 443 }] } },
      ];
    }

    function setValue(values, path, raw) {
      const keys = path.split(".");
      let cur = values;
      for (const k of keys.slice(0, -1)) cur = (cur[k] = cur[k] && typeof cur[k] === "object" ? cur[k] : {});
      cur[keys.at(-1)] = raw === "true" ? true : raw === "false" ? false : /^-?\d+$/.test(raw) ? Number(raw) : raw;
    }
    const merge = (a, b) => { const out = { ...a }; for (const [k, v] of Object.entries(b || {})) out[k] = v && typeof v === "object" && !Array.isArray(v) && out[k] && typeof out[k] === "object" ? merge(out[k], v) : v; return out; };

    // Go templates as charts use them for values: {{ .Values.x }}, .Release, .Chart, .Files.Get, and the
    // functions quote, squote, default, upper, lower, trim, indent, nindent and toYaml.
    function renderTemplate(text, ctx, file) {
      let at = 0;
      const fail = (msg) => { throw new Error(`parse error at (${file}:${text.slice(0, at).split("\n").length}): ${msg}`); };
      const lookup = (path) => path.split(".").filter(Boolean).reduce((v, k) => (v == null ? undefined : v[k]), ctx);
      const FN = {
        quote: (v) => JSON.stringify(v == null ? "" : String(v)), squote: (v) => `'${v ?? ""}'`, upper: (v) => String(v ?? "").toUpperCase(), lower: (v) => String(v ?? "").toLowerCase(), trim: (v) => String(v ?? "").trim(),
        default: (d, v) => (v == null || v === "" || v === false ? d : v), indent: (n, v) => String(v ?? "").split("\n").map((l) => " ".repeat(n) + l).join("\n"), nindent: (n, v) => "\n" + FN.indent(n, v),
        toYaml: (v) => (v == null ? "" : toYaml(v)), "Files.Get": (p) => ctx.Files[p] ?? "",
      };
      const arg = (t) => (/^"(.*)"$/.test(t) ? JSON.parse(t) : /^-?\d+$/.test(t) ? Number(t) : t.startsWith(".") ? lookup(t) : fail(`function "${t}" not defined`));
      return text.replace(/([ \t]*\n?[ \t]*)\{\{(-?)\s*([\s\S]*?)\s*(-?)\}\}([ \t]*\n?)/g, (all, before, ltrim, expr, rtrim, after, offset) => {
        at = offset + before.length;
        const keep = (out) => (ltrim ? "" : before) + out + (rtrim ? "" : after);
        if (/^\/\*[\s\S]*\*\/$/.test(expr)) return keep("");
        const word = expr.split(/\s+/)[0];
        if (["if", "else", "end", "range", "with", "define", "include", "template", "tpl", "required"].includes(word) || expr.includes(":=")) fail(`(playground) this terminal's Helm renders values and the functions quote, default, indent, nindent, toYaml, upper, lower and trim, not "${word}"`);
        let value;
        expr.split("|").map((x) => x.trim()).forEach((cmd, k) => {
          const parts = cmd.match(/"(?:[^"\\]|\\.)*"|\S+/g) || [];
          const name = parts[0] === ".Files.Get" ? "Files.Get" : parts[0];
          if (k === 0 && !FN[name]) { if (parts.length > 1) fail(`can't give argument to non-function ${name}`); value = arg(name); return; }
          if (!FN[name]) fail(`function "${name}" not defined`);
          const args = parts.slice(1).map(arg);
          value = FN[name](...(k === 0 ? args : [...args, value]));
        });
        return keep(value == null ? "" : typeof value === "object" ? toYaml(value) : String(value));
      });
    }

    // A chart from a directory or the ingress-nginx repository: { name, version, values, templates, files } or { error }.
    function loadChart(c, ref) {
      if (ref === "ingress-nginx/ingress-nginx") {
        if (helmState().repos["ingress-nginx"] !== INGRESS_REPO) return { error: "repo ingress-nginx not found" };
        return { name: "ingress-nginx", version: "4.12.0", appVersion: "1.12.0", values: parseYaml(INGRESS_VALUES)[0], builtin: ingressChart, notes: "The ingress-nginx controller has been installed.\nIt may take a few minutes for the load balancer IP to be available.\n" };
      }
      const dir = c.path(ref);
      const meta = c.fs.get(`${dir}/Chart.yaml`)?.text;
      if (meta == null) return { error: !/^[./~]/.test(ref) && ref.includes("/") ? `repo ${ref.split("/")[0]} not found` : `path "${ref}" not found` };
      let chart, values;
      try { chart = parseYaml(meta)[0] || {}; } catch (e) { return { error: `cannot load Chart.yaml: error converting YAML to JSON: yaml: line ${e.line}: ${e.message}` }; }
      try { values = parseYaml(c.fs.get(`${dir}/values.yaml`)?.text || "")[0] || {}; } catch (e) { return { error: `cannot load values.yaml: error converting YAML to JSON: yaml: line ${e.line}: ${e.message}` }; }
      if (!chart.name || !chart.version) return { error: `validation: chart.metadata.${chart.name ? "version" : "name"} is required` };
      const templates = {}, files = {};
      for (const p of c.fs.walk(dir)) {
        if (!c.fs.isFile(p)) continue;
        const rel = p.slice(dir.length + 1);
        (rel.startsWith("templates/") ? templates : files)[rel] = c.fs.get(p).text;
      }
      return { ...chart, values, templates, files };
    }

    // Renders a chart: { docs: [{doc, file}], notes } or { error }.
    function renderChart(chart, values, rel) {
      if (chart.builtin) return { docs: chart.builtin(values).map((doc) => ({ doc, file: "ingress-nginx/templates/controller.yaml" })), notes: chart.notes };
      const ctx = { Values: values, Release: { Name: rel.name, Namespace: rel.ns, Revision: rel.revision, Service: "Helm" }, Chart: { Name: chart.name, Version: chart.version, AppVersion: chart.appVersion }, Files: chart.files };
      const docs = [];
      let notes = "";
      for (const [file, text] of Object.entries(chart.templates).sort()) {
        const shown = `${chart.name}/${file}`;
        let out;
        try { out = renderTemplate(text, ctx, shown); } catch (e) { return { error: e.message }; }
        if (file.endsWith("NOTES.txt")) { notes = out; continue; }
        if (!/\.ya?ml$/.test(file)) continue;
        try { for (const doc of parseYaml(out)) if (doc) docs.push({ doc, file: shown }); }
        catch (e) { return { error: `YAML parse error on ${shown}: error converting YAML to JSON: yaml: line ${e.line}: ${e.message}` }; }
      }
      return { docs, notes };
    }

    function helm(c) {
      const args = [], flags = { set: [], values: [] };
      for (let i = 0; i < c.args.length; i++) {
        const a = c.args[i];
        const [f, inline] = a.startsWith("--") && a.includes("=") ? [a.slice(0, a.indexOf("=")), a.slice(a.indexOf("=") + 1)] : [a, null];
        const val = () => inline ?? c.args[++i] ?? "";
        if (f === "-n" || f === "--namespace") flags.ns = val();
        else if (f === "--set" || f === "--set-string") flags.set.push(...val().split(","));
        else if (f === "-f" || f === "--values") flags.values.push(val());
        else if (f === "--create-namespace") flags.create = true;
        else if (f === "--install" || f === "-i") flags.install = true;
        else if (f === "-A" || f === "--all-namespaces") flags.all = true;
        else if (f === "--version" || f === "--timeout") val();
        else if (f.startsWith("-")) flags[f.replace(/^-+/, "")] = true;
        else args.push(a);
      }
      const ns = flags.ns || "default";
      const [cmd, ...rest] = args;
      const H = helmState();
      const fail = (msg) => { c.err(`Error: ${msg}\n`); return 1; };
      if (cmd === "version") { c.out('version.BuildInfo{Version:"v3.16.3", GitCommit:"cfd07493f46efc9debd9cc1b02a0961186df7fdf", GitTreeState:"clean", GoVersion:"go1.22.7"}\n'); return 0; }
      if (cmd === "repo") {
        const [sub, name, url] = rest;
        if (sub === "add") {
          if (!name || !url) return fail('"helm repo add" requires 2 arguments');
          if (url.replace(/\/$/, "") !== INGRESS_REPO) return fail(`looks like "${url}" is not a valid chart repository or cannot be reached: (playground) this terminal reaches one chart repository, ${INGRESS_REPO}`);
          if (H.repos[name]) { c.out(`"${name}" already exists with the same configuration, skipping\n`); return 0; }
          H.repos[name] = INGRESS_REPO; c.out(`"${name}" has been added to your repositories\n`); return 0;
        }
        if (sub === "update") { if (!Object.keys(H.repos).length) return fail("no repositories found. You must add one before updating"); c.out(`Hang tight while we grab the latest from your chart repositories...\n${Object.keys(H.repos).map((r) => `...Successfully got an update from the "${r}" chart repository\n`).join("")}Update Complete. ⎈Happy Helming!⎈\n`); return 0; }
        if (sub === "list") { if (!Object.keys(H.repos).length) return fail("no repositories to show"); c.out(table([["NAME", "URL"], ...Object.entries(H.repos)])); return 0; }
        return fail(`unknown command "${sub || ""}" for "helm repo"`);
      }
      if (cmd === "search") {
        if (H.repos["ingress-nginx"] !== INGRESS_REPO) { c.out("No results found\n"); return 0; }
        c.out(table([["NAME", "CHART VERSION", "APP VERSION", "DESCRIPTION"], ["ingress-nginx/ingress-nginx", "4.12.0", "1.12.0", "Ingress controller for Kubernetes using NGINX a..."]])); return 0;
      }
      if (cmd === "show" && rest[0] === "values") { const ch = loadChart(c, rest[1] || ""); if (ch.error) return fail(ch.error); c.out(ch.builtin ? INGRESS_VALUES : ch.files["values.yaml"] || ""); return 0; }
      if (cmd === "lint") {
        const ch = loadChart(c, rest[0] || ".");
        if (ch.error) return fail(ch.error);
        const r = renderChart(ch, ch.values, { name: "release-name", ns, revision: 1 });
        c.out(`==> Linting ${rest[0] || "."}\n${r.error ? `[ERROR] templates/: ${r.error}\n\nError: 1 chart(s) linted, 1 chart(s) failed\n` : "[INFO] Chart.yaml: icon is recommended\n\n1 chart(s) linted, 0 chart(s) failed\n"}`);
        return r.error ? 1 : 0;
      }
      if (!state.cluster && cmd !== "template") return fail('Kubernetes cluster unreachable: Get "http://localhost:8080/version": dial tcp 127.0.0.1:8080: connect: connection refused');
      const relKey = (name) => `${ns}/${name}`;
      const valuesFor = (chart) => {
        let v = JSON.parse(JSON.stringify(chart.values));
        for (const f of flags.values) {
          const text = c.fs.get(c.path(f))?.text;
          if (text == null) throw new Error(`open ${f}: no such file or directory`);
          v = merge(v, parseYaml(text)[0] || {});
        }
        for (const kv of flags.set) { const k = kv.indexOf("="); if (k < 0) throw new Error(`failed parsing --set data: key "${kv}" has no value`); setValue(v, kv.slice(0, k), kv.slice(k + 1)); }
        return v;
      };
      // install, upgrade and rollback: render, apply, and record the revision.
      const deploy = (name, chartRef, existing, fixedValues, description) => {
        const what = existing ? "UPGRADE FAILED" : "INSTALLATION FAILED";
        const chart = loadChart(c, chartRef || "");
        if (chart.error) return fail(`${what}: ${chart.error}`);
        if (!get("Namespace", "", ns)) {
          if (!flags.create) return fail(`${what}: create: failed to create: namespaces "${ns}" not found`);
          cl().objects[key("Namespace", "", ns)] = { kind: "Namespace", metadata: { name: ns } };
        }
        let v;
        try { v = fixedValues || valuesFor(chart); } catch (e) { return fail(e.message); }
        const revision = existing ? existing.revision + 1 : 1;
        const out = renderChart(chart, v, { name, ns, revision });
        if (out.error) return fail(`${what}: ${out.error}`);
        const bad = out.docs.find(({ doc }) => !KINDS[doc.kind] || doc.kind === "Namespace" || !doc.metadata?.name);
        if (bad) return fail(`${what}: unable to build kubernetes objects from release manifest: resource mapping not found for name: "${bad.doc.metadata?.name}" namespace: "" from "": no matches for kind "${bad.doc.kind}" in version "${bad.doc.apiVersion}"`);
        const rid = relKey(name), keep = new Set();
        for (const { doc } of out.docs) {
          const r = applyDoc(doc, doc.metadata.namespace || ns, rid);
          if (r.error) { reconcile(); return fail(`${what}: ${r.invalid ? r.error : `rendered manifests contain a resource that already exists. Unable to continue with ${existing ? "update" : "install"}: ${r.error}`}`); }
          keep.add(key(doc.kind, doc.metadata.namespace || ns, doc.metadata.name));
        }
        for (const [k, o] of Object.entries(cl().objects)) if (o.release === rid && !keep.has(k)) delete cl().objects[k];
        const rel = (H.releases[rid] = {
          name, ns, chart: chart.name, chartRef, chartVersion: chart.version, appVersion: chart.appVersion, revision, status: "deployed", values: v,
          history: [...(existing?.history || []).map((h) => ({ ...h, status: "superseded" })), { revision, status: "deployed", chart: `${chart.name}-${chart.version}`, app: chart.appVersion, description: description || (existing ? "Upgrade complete" : "Install complete"), values: v, chartRef }],
        });
        reconcile();
        c.out(`${existing && !description ? `Release "${name}" has been upgraded. Happy Helming!\n` : ""}${description ? "Rollback was a success! Happy Helming!\n" : `NAME: ${name}\nLAST DEPLOYED: Mon Nov 16 10:00:00 2026\nNAMESPACE: ${ns}\nSTATUS: deployed\nREVISION: ${rel.revision}\nTEST SUITE: None\n${out.notes ? `NOTES:\n${out.notes.trim()}\n` : ""}`}`);
        return 0;
      };
      const [name, chartRef] = rest;
      const existing = name && H.releases[relKey(name)];
      switch (cmd) {
        case "install":
          if (!name || !chartRef) return fail('"helm install" requires at least 1 argument\n\nUsage:  helm install [NAME] [CHART] [flags]');
          if (existing) return fail("INSTALLATION FAILED: cannot re-use a name that is still in use");
          return deploy(name, chartRef, null);
        case "upgrade":
          if (!name || !chartRef) return fail('"helm upgrade" requires 2 arguments\n\nUsage:  helm upgrade [RELEASE] [CHART] [flags]');
          if (!existing && !flags.install) return fail(`UPGRADE FAILED: "${name}" has no deployed releases`);
          return deploy(name, chartRef, existing || null);
        case "rollback": {
          if (!existing) return fail("release: not found");
          const target = chartRef ? existing.history.find((h) => h.revision === Number(chartRef)) : existing.history.at(-2);
          if (!target) return fail(chartRef ? `release has no ${chartRef} version` : "release has no previous version");
          return deploy(name, target.chartRef, existing, target.values, `Rollback to ${target.revision}`);
        }
        case "uninstall": case "delete": {
          if (!existing) return fail(`uninstall: Release not loaded: ${name}: release: not found`);
          for (const [k, o] of Object.entries(cl().objects)) if (o.release === relKey(name)) delete cl().objects[k];
          delete H.releases[relKey(name)];
          reconcile();
          c.out(`release "${name}" uninstalled\n`);
          return 0;
        }
        case "list": case "ls": {
          const rows = Object.values(H.releases).filter((r) => flags.all || r.ns === ns);
          c.out(table([["NAME", "NAMESPACE", "REVISION", "UPDATED", "STATUS", "CHART", "APP VERSION"], ...rows.map((r) => [r.name, r.ns, r.revision, "2026-11-16 10:00:00 +0000 UTC", r.status, `${r.chart}-${r.chartVersion}`, r.appVersion])]));
          return 0;
        }
        case "status": case "history": {
          if (!existing) return fail("release: not found");
          if (cmd === "status") c.out(`NAME: ${existing.name}\nLAST DEPLOYED: Mon Nov 16 10:00:00 2026\nNAMESPACE: ${existing.ns}\nSTATUS: ${existing.status}\nREVISION: ${existing.revision}\nTEST SUITE: None\n`);
          else c.out(table([["REVISION", "UPDATED", "STATUS", "CHART", "APP VERSION", "DESCRIPTION"], ...existing.history.map((h) => [h.revision, "Mon Nov 16 10:00:00 2026", h.status, h.chart, h.app, h.description])]));
          return 0;
        }
        case "get": {
          const rel = H.releases[relKey(chartRef || "")];
          if (name !== "values" || !rel) return fail(rel ? '(playground) helm get here: values' : "release: not found");
          c.out(`USER-SUPPLIED VALUES:\n${toYaml(rel.values)}\n`);
          return 0;
        }
        case "template": {
          const chart = loadChart(c, chartRef || "");
          if (chart.error) return fail(chart.error);
          let v;
          try { v = valuesFor(chart); } catch (e) { return fail(e.message); }
          const out = renderChart(chart, v, { name, ns, revision: 1 });
          if (out.error) return fail(out.error);
          c.out(out.docs.map(({ doc, file }) => `---\n# Source: ${file}\n${toYaml(doc)}\n`).join(""));
          return 0;
        }
        default: return fail(`unknown command "${cmd || ""}" for "helm"\n(playground) helm here: repo add, repo update, repo list, search repo, show values, lint, template, install, upgrade, rollback, uninstall, list, status, history, get values`);
      }
    }

    world.cluster = { get, pods, podState, endpoints, list, controller };
    // cloud-provider-kind: gives LoadBalancer Services an IP on the kind network while it runs.
    function cloudProvider(c) {
      if (c.args.includes("--version") || c.args.includes("version")) { c.out("cloud-provider-kind v0.6.0\n"); return 0; }
      if (state.jobs.cloudProvider) { c.err("(playground) cloud-provider-kind is already running in the background\n"); return 1; }
      state.jobs.cloudProvider = true;
      const lbs = state.cluster ? list("Service").filter((x) => x.spec.type === "LoadBalancer") : [];
      c.err(`I1117 10:00:00.000000  4302 app.go:46] FLAG: --enable-lb-port-mapping="false"\nI1117 10:00:00.000000  4302 controller.go:174] probe HTTP address https://127.0.0.1:39211\nI1117 10:00:00.000000  4302 controller.go:84] Creating new cloud provider for cluster ${state.cluster?.name || "kind"}\n${lbs.map((x) => `I1117 10:00:01.000000  4302 server.go:105] creating load balancer for ${x.metadata.namespace}/${x.metadata.name}: ${lbIp(x)}\n`).join("")}(playground: it keeps running in the background and gives every LoadBalancer Service an IP; stop it with: pkill -f cloud-provider-kind)\n`);
      return 0;
    }

    Object.assign(bins, { kubectl, kind, helm, "cloud-provider-kind": cloudProvider });
  }

  root.NimbusCluster = { install };
})(typeof window !== "undefined" ? window : globalThis);
