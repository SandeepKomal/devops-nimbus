// Checks the hub page: strict CSP, no inline code or styles, nothing loaded
// from other sites, and every track linked with its logo and problems page.
"use strict";
const fs = require("fs");
const path = require("path");
const site = path.join(__dirname, "..", "site");
const html = fs.readFileSync(path.join(site, "index.html"), "utf8");
const fail = (msg) => { console.error("FAIL: " + msg); process.exitCode = 1; };

const csp = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'";
if (!html.includes(`content="${csp}"`)) fail("CSP missing or changed");
if (/<script(?![^>]*\ssrc="[^":]+")|style=|\son[a-z]+=/i.test(html)) fail("inline script, style or handler");
for (const m of html.matchAll(/<(?:link|img|script)[^>]+(?:href|src)="([^"]+)"/g)) {
  if (/^https?:/.test(m[1]) && !m[0].includes('rel="canonical"')) fail("loads from another site: " + m[1]);
  else if (!/^https?:/.test(m[1]) && !fs.existsSync(path.join(site, m[1]))) fail("missing file: " + m[1]);
}

// Card id -> the track's folder under tracks/, which is also its path on the site.
const tracks = { linux: "linux", shell: "shell", python: "python", docker: "docker",
  kubernetes: "kubernetes", ansible: "ansible", terraform: "terraform", aws: "aws",
  actions: "github-actions", devsecops: "devsecops" };
for (const [id, folder] of Object.entries(tracks)) {
  const base = `https://sandeepkomal.github.io/devops-nimbus/${folder}/`;
  if (!fs.existsSync(path.join(__dirname, "..", "tracks", folder, "site", "index.html"))) fail(`no site for ${id} in tracks/${folder}`);
  if (!html.includes(`class="card t-${id}"`)) fail(`no card for ${id}`);
  if (!html.includes(`href="${base}"`)) fail(`no link to ${base}`);
  if (!html.includes(`href="${base}problems.html"`)) fail(`no problems link for ${id}`);
  if (!html.includes(`class="stop t-${id}"`)) fail(`no stop for ${id}`);
}

// The headline totals must equal the sum of the cards.
const sum = (re) => [...html.matchAll(re)].reduce((n, m) => n + Number(m[1]), 0);
const incidents = sum(/(\d+) incidents ·/g), errors = sum(/· (\d+) errors explained/g);
if (!html.includes(`<dt>${incidents}</dt>`) || !html.includes(`Fix ${incidents} real incidents`)) fail(`incident total should be ${incidents}`);
if (!html.includes(`<dt>${errors}</dt>`) || !html.includes(`${errors} common errors`)) fail(`error total should be ${errors}`);

if (!process.exitCode) console.log(`hub ok: ${Object.keys(tracks).length} tracks, ${incidents} incidents, ${errors} errors`);
