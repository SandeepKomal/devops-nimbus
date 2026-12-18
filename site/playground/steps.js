// The playground's nine steps, the same for every app: what to do, never the commands. A step ticks
// itself off once what it asks for is really there. The checks only read the world; they never
// change it. What each step says, and the help for it, come from the app (apps.js).
"use strict";

(function (root) {
  const { APPS, dirOf } = root.NimbusPlayground;
  const REGISTRY = "localhost:5001";
  const TITLES = [
    ["Clone", "Clone the app"],
    ["Dockerfile", "Write a Dockerfile and build the image"],
    ["Registry", "Push it to a registry and pull it back"],
    ["docker run", "Run it with docker run"],
    ["Compose", "Run it with Docker Compose"],
    ["Kubernetes", "Deploy it to Kubernetes with YAML"],
    ["Helm", "Install with Helm"],
    ["Ingress", "Give it a URL with an Ingress"],
    ["Services", "Reach it every way"],
  ];
  const WAYS = { clusterip: "ClusterIP", "port-forward": "port-forward", nodeport: "NodePort", loadbalancer: "LoadBalancer", ingress: "Ingress" };

  // True when a URL answers as this app does.
  const answers = (w, app, url) => {
    const r = w.fetch(url, { record: false });
    return !r.code && r.status === 200 && r.app === app.id && r.body.includes(app.expect);
  };
  // Host ports of this app's running containers that pass the test.
  const ports = (w, test) => w.state.containers.filter((b) => b.running && b.kind === "app" && test(b)).flatMap((b) => b.ports.map((p) => p.host));
  // True when a Deployment's Pods are all Ready and a Service sends traffic to them.
  const deployed = (w, dep) => {
    const k = w.cluster, ns = dep.metadata.namespace;
    const pods = k.pods(ns).filter((p) => p.owner === `Deployment/${dep.metadata.name}`);
    if (!pods.length || !pods.every((p) => k.podState(p).ready)) return false;
    return k.list("Service", ns).some((svc) => k.endpoints(svc).some(({ p }) => pods.includes(p)));
  };

  // What "done" means for each step, for one app.
  const DONE = [
    (w, app) => w.state.git.repos[dirOf(app.id)]?.app === app.id,
    (w, app) => {
      const img = w.image(`${app.id}:1.0`);
      if (w.read(`${dirOf(app.id)}/Dockerfile`) == null || !img?.built || (w.uidOf(img.user) ?? 1) === 0) return false;
      return w.startApp(img, img.cmd, { ...img.env, DATABASE_URL: "postgresql://cafe:x@db:5432/cafe" }).app === app.id;
    },
    (w, app) => {
      const tags = w.answer(5001, { method: "GET", path: `/v2/${app.id}/tags/list`, body: "" });
      return tags?.status === 200 && /"1\.0"/.test(tags.body) && !!w.image(`${REGISTRY}/${app.id}:1.0`)?.digests.some((d) => d.startsWith(`${REGISTRY}/${app.id}@`));
    },
    (w, app) => ports(w, (b) => !b.project && b.image.startsWith(`${REGISTRY}/${app.id}`)).some((p) => answers(w, app, `http://localhost:${p}${app.probe}`)),
    (w, app) => w.read(`${dirOf(app.id)}/compose.yaml`) != null && ports(w, (b) => b.project === app.id).some((p) => answers(w, app, `http://localhost:${p}${app.probe}`)),
    (w, app) => !!w.state.cluster && w.cluster.list("Deployment").some((d) => !d.release && d.spec.template.spec.containers[0].image === `${REGISTRY}/${app.id}:1.0` && deployed(w, d)),
    (w, app) => !!w.cluster.controller() && Object.values(w.state.helm?.releases || {}).some((r) => r.chart === app.id && w.cluster.list("Deployment", r.ns).some((d) => d.release === `${r.ns}/${r.name}` && deployed(w, d))),
    (w, app) => w.cluster.list("Ingress").some((g) => (g.spec.rules || []).some((r) => r.host === `${app.id}.local`)) && answers(w, app, `http://${app.id}.local${app.probe}`),
    (w, app) => Object.keys(WAYS).every((v) => w.state.reached?.[app.id]?.[v]) && !!w.state.opened?.[app.id],
  ];

  // An app's steps: [{ stop, title, text, how, done(world) }].
  const stepsFor = (id) => {
    const app = APPS[id];
    return TITLES.map(([stop, title], i) => ({
      stop, title, text: app.asks[i],
      how: app.how[i].map((item) => (Array.isArray(item) ? { why: item[0], run: item[1] } : item)),
      done: (world) => DONE[i](world, app),
    }));
  };
  const STEPS = Object.fromEntries(Object.keys(APPS).map((id) => [id, stepsFor(id)]));

  // The steps of an app that are done, by number.
  const doneOf = (world, id) => ((world.state.progress ||= {})[id] ||= []);

  // Ticks every step of the app that is now done; returns the ones that just were.
  function update(world, id) {
    const done = doneOf(world, id);
    const fresh = [];
    STEPS[id].forEach((step, i) => {
      if (done.includes(i + 1)) return;
      let yes = false;
      try { yes = step.done(world); } catch { yes = false; }
      if (yes) { done.push(i + 1); fresh.push(i + 1); }
    });
    return fresh;
  }

  // How far the last step has got: "ClusterIP ✓ · port-forward · ...".
  const ways = (world, id) => Object.entries(WAYS).map(([v, name]) => `${name}${world.state.reached?.[id]?.[v] ? " ✓" : ""}`).join(" · ") + (world.state.opened?.[id] ? " · browser ✓" : " · browser");

  root.NimbusPlaygroundSteps = { STEPS, update, doneOf, ways };
})(typeof window !== "undefined" ? window : globalThis);
