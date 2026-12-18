"use strict";
// Ask Nimbus: a small conversation, on the home page and on every track. Nimbus answers from
// what the ten tracks already hold: every explained error with its cause, check and fix, every
// cheat-sheet command, every level and what it teaches, every quiz question with its answer and
// reason, every part of the "how it works" diagrams, every practice incident and script, what
// each section of a track is for, and what each track's X-ray says about a field or keyword. On a track it looks in that track first, and reads the other nine
// only if it has to. There is no service behind it: what is typed is matched here, in this
// browser, kept only while the page is open, and sent nowhere. It says so when it does not know.
(() => {
  const el = (tag, cls, text) => { const node = document.createElement(tag); if (cls) node.className = cls; if (text) node.textContent = text; return node; };
  // The ten tracks: [key, name, address]. Every explained error has its own address on its
  // track: #fix/ and the error's id.
  const TRACKS = [["linux", "Linux", "https://sandeepkomal.github.io/devops-nimbus/linux/"], ["shell", "Bash and shell", "https://sandeepkomal.github.io/devops-nimbus/shell/"],
    ["python", "Python for DevOps", "https://sandeepkomal.github.io/devops-nimbus/python/"], ["docker", "Docker", "https://sandeepkomal.github.io/devops-nimbus/docker/"],
    ["kubernetes", "Kubernetes", "https://sandeepkomal.github.io/devops-nimbus/kubernetes/"], ["ansible", "Ansible", "https://sandeepkomal.github.io/devops-nimbus/ansible/"],
    ["terraform", "Terraform", "https://sandeepkomal.github.io/devops-nimbus/terraform/"], ["aws", "AWS", "https://sandeepkomal.github.io/devops-nimbus/aws/"],
    ["actions", "GitHub Actions", "https://sandeepkomal.github.io/devops-nimbus/github-actions/"], ["devsecops", "DevSecOps", "https://sandeepkomal.github.io/devops-nimbus/devsecops/"]];
  // The tracks are read from wherever this page is served: the same paths, on this page's own
  // address. (A browser will not load another site's files here, and should not have to.)
  for (const about of TRACKS) about[2] = new URL(new URL(about[2]).pathname, location.origin).href;
  // The track this page belongs to, if any (none on the home page).
  const here = TRACKS.find(([, , base]) => location.href.toLowerCase().startsWith(base.toLowerCase()))?.[0] || "";
  // Words that name a track, so a question about "kubectl" leans towards Kubernetes.
  const NAMES = { linux: /\b(linux|systemd|systemctl|journalctl|ssh|cron)\b/i, shell: /\b(bash|shell|script|sh)\b/i, python: /\b(python|pip|venv|traceback)\b/i,
    docker: /\b(docker|dockerfile|container|image|compose)\b/i, kubernetes: /\b(kubernetes|k8s|kubectl|pods?|deployment|helm|ingress|namespace)\b/i,
    ansible: /\b(ansible|playbook|inventory)\b/i, terraform: /\b(terraform|tofu|tfstate|hcl)\b/i, aws: /\b(aws|s3|ec2|iam|lambda|rds|vpc)\b/i,
    actions: /\b(github actions?|workflow|runner|actions?)\b/i, devsecops: /\b(trivy|gitleaks|checkov|semgrep|cve|sbom|secret scan\w*)\b/i };
  const SKIP = new Set("a an and are as at be by can did do does for from get has have how i in is it me my of on or show that the this to was what when where which why will with you your error errors command commands please see view display need want use using list find check print out its there about some any got getting am im not no problem issue fix solve help tell know mean means keep keeps who whom whose explain describe difference between learn teach teaches level do does doing work works traceback".split(" "));
  const words = (text) => [...new Set((text.toLowerCase().match(/[a-z0-9][a-z0-9_.-]+/g) || []).filter((w) => !SKIP.has(w)))];
  // The first sentences of a text. A sentence ends at a full stop followed by a space and a new
  // sentence, so the dots in `deploy.sh` or `sys.path` do not end one.
  const first = (text, n = 2) => (String(text).match(/.+?[.!?](?=\s+[A-Z`(\[]|\s*$)/gs) || [String(text)]).slice(0, n).join("").trim();

  const SECTION = { xray: "X-ray", doctor: "Troubleshoot", cheats: "Cheat sheet", arch: "How it works", path: "Path", quiz: "Quiz", playground: "Playground" };
  // --- what Nimbus knows -----------------------------------------------------------------
  // A track's signal table ({ codes, phrases, patterns }) as plain signs.
  const signals = (table) => table ? [...(table.codes || []), ...(table.phrases || []), ...(table.patterns || []).map((source) => new RegExp(source, "i"))] : [];
  // What one track's data holds, as entries to search: { kind, track, name, base, title, text, item }.
  const entries = (data, [track, name, base]) => [
    ...(data.doctor || data.problems || []).map((item) => {
      const title = item.title || item.status || "";
      // text: the error as it is seen. body: how it is explained, which a question in plain words is likelier to share.
      return { kind: "error", track, name, base, title, signs: [...(item.errors || []), ...(item.match || []), ...(item.keys || []), ...(item.codes || []), ...signals(data.doctorSignals?.[item.id])], text: [title, item.error, ...(item.errors || []), ...(item.match || []), item.symptom].join(" ").toLowerCase(),
        body: [item.meaning, ...(item.causes || []).map((cause) => cause.why)].join(" ").toLowerCase(), item };
    }),
    ...(data.cheats || []).map(([command, does, group]) => ({ kind: "command", track, name, base, title: command, text: `${command} ${does} ${group}`.toLowerCase(), body: "", item: { command, does, group } })),
    // Everything else a track explains, as notes: { heading, lines, list, code, link: [text, hash] }.
    ...(data.levels || []).map((level) => ({ level: Number(level.id), ...note(track, name, base, `${level.title}`, [].concat(level.learn || []).join(" "), undefined, level.topic),
      item: { heading: `Level ${level.id} of ${name}: ${level.title}`, lines: [level.topic], list: [].concat(level.learn || []).slice(0, 4), code: [].concat(level.lab || [])[0], link: [`Open the ${name} path`, "path"] } })),
    ...[...(data.architecture?.components || (Array.isArray(data.architecture) ? data.architecture : [])), ...(data.flow || [])].map((part) => note(track, name, base, part.name, [part.short, part.role, part.text, ...(part.does || [])].join(" "),
      { heading: `${part.name}, in ${name}`, lines: [part.text || part.role, part.text && part.role !== part.text && typeof part.role === "string" && part.role.length > 30 ? part.role : ""], list: (part.does || []).slice(0, 3), code: part.try, link: [`See how ${name} works`, "arch"] })),
    ...incidents(data.scenarios, [track, name, base]),
    ...(data.scripts || []).map((script) => note(track, name, base, script.path || script.file, [script.title, script.what, script.usage].join(" "),
      { heading: `${script.path || script.file}, a script in ${name}`, lines: [script.what], code: script.usage, link: [`See the ${name} scripts`, "scripts"] })),
    ...Object.entries(data.guides || {}).filter(([, guide]) => guide?.what).map(([section, guide]) => note(track, name, base, SECTION[section] || section[0].toUpperCase() + section.slice(1), guide.what,
      { heading: `${SECTION[section] || section[0].toUpperCase() + section.slice(1)}, a section of ${name}`, lines: [guide.what], list: (guide.steps || []).slice(0, 3), link: [`Open ${name}`, section === "playground" ? "path" : section] })),
    ...(data.sdlc?.controls || []).map((control) => note(track, name, base, control.name, [control.tools, control.what, control.fails].join(" "),
      { heading: `${control.name}, in ${name}`, lines: [control.what, control.tools && `Tools: ${control.tools}`, control.fails && `Where it goes wrong: ${control.fails}`] })),
    ...Object.values(data.quiz || {}).flat().map((question) => asked(track, name, base, question)),
  ].filter((entry) => entry.title.trim());
  // also: more words that count as the note's own name (a level's topic).
  const incidents = (list, [track, name, base]) => (Array.isArray(list) ? list : []).filter((incident) => incident?.title).map((incident) => note(track, name, base, incident.title, [incident.story, incident.error, incident.group].join(" "),
    { heading: `Practice incident in ${name}: ${incident.title}`, lines: [incident.story, "You fix it yourself in the playground, with hints if you want them."], link: ["Open this incident", `play/${incident.id}`] }));
  // What a track's X-ray says about one field, directive or keyword of the files it explains.
  const fields = (list, [track, name, base]) => (Array.isArray(list) ? list : []).map(([term, says]) => ({ field: true, ...note(track, name, base, term, says,
    { heading: `\`${term}\`, as the ${name} X-ray explains it`, lines: [says], link: [`Open the ${name} X-ray`, "xray"] }) }));
  const instructions = (list, [track, name, base]) => (Array.isArray(list) ? list : []).filter(([term]) => /^[A-Z]{3,}$/.test(term)).map(([term, says]) => ({ field: true, instruction: true, ...note(track, name, base, term, says,
    { heading: `\`${term}\`, a Dockerfile instruction`, lines: [says], link: ["Try it in the Docker X-ray", "xray"] }, "dockerfile instruction") }));
  // The glossary (glossary.js): what a tool or a term is, in a few sentences.
  const glossary = (list) => (Array.isArray(list) ? list : []).map(([term, also, says, track], i) => {
    const about = TRACKS.find(([key]) => key === track);
    return { term: true, tool: i < TRACKS.length ? track : "", names: [term, ...String(also).split(",")].map((name) => name.trim().toLowerCase()).filter(Boolean),
      ...note(track, about ? about[1] : "DevOps", about ? about[2] : "", term, says, { heading: term, lines: [says], link: about ? [`Learn it in the ${about[1]} track`, "path"] : null }, also) };
  });
  // Where each track keeps the list of its practice incidents, when it is not in its data.
  const INCIDENTS = { linux: "scenario-index.js", shell: "scenario-index.js", python: "scenario-index.js", actions: "scenario-index.js", devsecops: "scenario-index.js", terraform: "scenarios.js", aws: "scenarios.js" };
  const note = (track, name, base, title, more, item, also = "") => ({ kind: "note", track, name, base, title: String(title || ""), text: `${title || ""} ${also}`.toLowerCase(), body: String(more || "").toLowerCase(), item });
  // A quiz question: asked about, it gives the right answer and the reason.
  const asked = (track, name, base, { q, options = [], answer, why }) => ({ kind: "note", quiz: true, track, name, base, title: String(q), text: `${q} ${options[answer] ?? ""}`.toLowerCase(), body: String(why || "").toLowerCase(),
    item: { heading: q, lines: [options[answer] !== undefined && `Answer: ${options[answer]}`, why], link: [`Try the ${name} quiz`, "quiz"] } });
  const questions = (bank, about) => Object.values(bank || {}).flat().filter((question) => question?.q).map((question) => asked(...about, question));
  // This page's own track is already here. The others are read once, one file each; a track's
  // page keeps its own data in window.TRACK, so that is put back after each file is read.
  const own = here && window.TRACK ? entries(window.TRACK, TRACKS.find(([track]) => track === here)) : [];
  let known = null, main = null;
  // Reading another track's file. Each such file hands over its content by setting a name on the
  // page (window.TRACK and the like), which this page may be using for its own track. So while a
  // file of ours runs, those names are caught: what it sets comes to us, and the page's own copy
  // is left untouched (and a file reading back what it just set sees its own). That lets all the
  // files be fetched side by side.
  const NAMES_SET = ["TRACK", "TRACK_QUIZ", "TRACK_QUIZ_BANK", "TRACK_SCENARIOS", "TRACK_XRAY_TERMS", "TRACK_QUIZ_COUNT", "TRACK_QUIZ_SIZE", "TRACK_XRAY_EXAMPLES", "TRACK_XRAY_RULES", "TRACK_PRICES", "NIMBUS_GLOSSARY"];
  const ours = new Map(); // one of our script elements -> { name: value } it set
  let catching = false;
  const catchNames = () => {
    if (catching) return;
    catching = true;
    for (const name of NAMES_SET) {
      let own = window[name];
      Object.defineProperty(window, name, { configurable: true, enumerable: true, get: () => { const got = ours.get(document.currentScript); return got && name in got ? got[name] : own; }, set: (value) => { const got = ours.get(document.currentScript); if (got) got[name] = value; else own = value; } });
    }
  };
  const load = (src, names) => new Promise((done) => {
    catchNames();
    const script = el("script"), got = {};
    ours.set(script, got);
    const finish = () => { ours.delete(script); script.remove(); done(names.map((name) => got[name]).find((value) => value) || null); };
    script.src = src;
    script.onload = finish;
    script.onerror = finish;
    document.head.append(script);
  });
  const SELF = document.currentScript?.src || location.href;
  // First each track's main file (its errors, commands, levels and diagrams) and the glossary,
  // which answer most questions; then the rest (quiz questions, practice incidents, X-ray terms).
  const core = () => main ||= (async () => {
    const [words, ...tracks] = await Promise.all([load(new URL("glossary.js", SELF).href, ["NIMBUS_GLOSSARY"]),
      ...TRACKS.map(async (about) => (about[0] === here && own.length ? [] : entries((await load(about[2] + "data.js", ["TRACK"])) || {}, about)))]);
    return [...own, ...tracks.flat(), ...glossary(words)];
  })();
  const read = () => known ||= (async () => {
    const rest = await Promise.all(TRACKS.flatMap((about) => [
      (async () => questions((about[0] === here && (window.TRACK_QUIZ || window.TRACK_QUIZ_BANK)) || await load(about[2] + "quiz-bank.js", ["TRACK_QUIZ", "TRACK_QUIZ_BANK"]), about))(),
      (async () => (INCIDENTS[about[0]] ? incidents((about[0] === here && window.TRACK_SCENARIOS) || await load(about[2] + INCIDENTS[about[0]], ["TRACK_SCENARIOS"]), about) : []))(),
      (async () => {
        const terms = await load(about[2] + "xray-index.js", ["TRACK_XRAY_TERMS"]);
        // The DevSecOps X-ray explains every Dockerfile instruction; those belong to Docker as well.
        return [...fields(terms, about), ...(about[0] === "devsecops" ? instructions(terms, TRACKS.find(([key]) => key === "docker")) : [])];
      })(),
    ]));
    return [...(await core()), ...rest.flat()];
  })();

  // Plain words for a problem, and the words the errors themselves use for it.
  const MEANS = [
    [/\bout of memory\b|\boom\b|\bmemory (limit|exceeded|full)\b|\bran out of (ram|memory)\b|\bnot enough memory\b/i, ["oomkilled", "out of memory", "137", "cannot allocate memory"]],
    [/\bdisk (is |was )?(full|space)\b|\bno (disk )?space\b|\bout of (disk )?space\b|\bstorage (is )?full\b/i, ["no space left", "disk full", "disk is full", "diskpressure"]],
    [/\b(can'?t|cannot|could ?n'?t|unable to|failed to) connect\b|\bconnection (refused|failed|error)\b/i, ["connection refused", "cannot connect", "unreachable"]],
    [/\bpermissions?\b|\bnot allowed\b|\baccess denied\b|\bforbidden\b|\bunauthori[sz]ed\b|\bnot authori[sz]ed\b/i, ["permission denied", "forbidden", "accessdenied", "unauthorized"]],
    [/\bnot found\b|\bmissing\b|\b(does ?n'?t|does not) exist\b|\bno such\b/i, ["not found", "no such"]],
    [/\btime[ -]?out\b|\btimed out\b|\btiming out\b|\btakes? (too long|forever)\b/i, ["timeout", "timed out"]],
    [/\bcrash(es|ing|ed)?\b|\bkeeps? (restarting|dying|failing)\b|\brestart(s|ing)? (loop|again)\b/i, ["crashloopbackoff", "restarting", "exited"]],
    [/\bpull(ing)? (the |an? )?image\b|\bimage pull\b|\bimage (not found|missing)\b/i, ["imagepullbackoff", "errimagepull", "pull access denied", "manifest unknown"]],
    [/\bdns\b|\bresolv(e|ing)\b|\bhostname\b/i, ["could not resolve", "name resolution", "nxdomain", "dns"]],
    [/\b(wo'?n'?t|will not|does ?n'?t|not|never) start(ing|s)?\b|\bfails? to start\b/i, ["failed to start", "crashloopbackoff", "pending", "exited"]],
    [/\block(ed)?\b/i, ["lock"]],
    [/\bx-?ray\b/i, ["xray", "x-ray"]],
    [/\bvirtual ?env(ironment)?s?\b|\bvenv\b/i, ["virtual environment", "venv"]],
  ];
  // A track named outright ("in ansible"): where to look, not a word to look for.
  const TRACK_NAME = /\b(linux|bash|shell|python|docker|kubernetes|k8s|ansible|terraform|aws|github actions?|actions|devsecops)\b/gi;
  // How far apart two words are: the fewest single-letter changes that turn one into the other.
  const apart = (a, b) => {
    if (Math.abs(a.length - b.length) > 2) return 3;
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      row = next;
    }
    return row[b.length];
  };
  // Every word the tracks use, per set of entries, to tell a typing slip from a word nobody knows.
  const vocabularies = new WeakMap();
  const vocabulary = (docs) => {
    if (!vocabularies.has(docs)) vocabularies.set(docs, new Set(docs.flatMap((doc) => `${doc.text} ${doc.body}`.match(/[a-z][a-z0-9_-]{2,}/g) || [])));
    return vocabularies.get(docs);
  };
  const mend = (word, docs) => {
    if (word.length < 4 || /\d/.test(word)) return null;
    const reach = word.length >= 8 ? 2 : 1;
    let best = null, gap = reach + 1;
    for (const known of [...SKIP, ...vocabulary(docs)]) {
      if (known[0] !== word[0]) continue;
      const d = apart(word, known);
      if (d < gap) { gap = d; best = known; }
    }
    return best;
  };

  // The best matches for a question. What was asked becomes a list of ideas: each word (a typing
  // slip mended against the words the tracks use), and each plain-words phrase with the errors'
  // own words for it. Rarer ideas count for more; one found in an entry's title counts double,
  // one found only in its explanation counts half. Most of what was asked has to be there. Each
  // result says whether Nimbus is sure of it: clearly ahead of the next different answer.
  // loosely: for when nothing fits well, the nearest things are still worth offering.
  const find = (docs, question, loosely = false) => {
    const q = question.toLowerCase().trim();
    const has = (doc, idea) => idea.some((term) => doc.text.includes(term)) ? 1 : idea.some((term) => doc.body.includes(term)) ? 0.5 : 0;
    const ideas = [];
    let unknown = 0;
    // A phrase that was understood is not also counted word by word.
    const bare = q.replace(TRACK_NAME, " ");
    let rest = bare;
    for (const [pattern, terms] of MEANS) if (pattern.test(q)) { ideas.push(terms); rest = rest.replace(new RegExp(pattern.source, "gi"), " "); }
    const shouted = new Set((question.match(/\b[A-Z]{3,}\b/g) || []).map((word) => word.toLowerCase()));
    // A pasted log or file is not a question: a CMD in a syslog line or FROM in SQL names no instruction.
    const pasted = /\n/.test(question) || question.length > 120;
    for (const word of new Set([...words(rest), ...shouted])) {
      if (docs.some((doc) => doc.text.includes(word) || doc.body.includes(word))) { ideas.push([word]); continue; }
      const meant = mend(word, docs);
      if (!meant) unknown++;
      else if (!SKIP.has(meant)) ideas.push([meant]);
    }
    // "Level 3 of Kubernetes" is asked for by its number.
    const levelNo = /\blevel\s*0*(\d+)\b/.exec(q);
    if (!levelNo && (!ideas.length || unknown >= ideas.length)) return []; // mostly words the tracks never use: not theirs to answer
    // A phrase that was understood is the heart of the question: it counts double.
    const weights = ideas.map((idea) => Math.log(1 + docs.length / (1 + docs.filter((doc) => has(doc, idea)).length)) * (idea.length > 1 ? 2 : 1));
    const total = weights.reduce((sum, w) => sum + w, 0);
    const howTo = /^\s*(how|what'?s? (is )?the command|which command|command (to|for)|show me|list)\b/i.test(q);
    const explain = /^\s*(what|why|explain|describe|difference|when|which|who|where|does|is|are|can)\b|\bvs\.?\b|\bversus\b|\bmean(s|ing)?\b/i.test(q) && !howTo;
    const named = Object.keys(NAMES).filter((track) => NAMES[track].test(q));
    const where = named.length ? named : here ? [here] : [];
    const asked1 = ideas.length <= 2; // little more than the term itself was typed
    const scored = docs.map((doc) => {
      if (levelNo && doc.level === Number(levelNo[1]) && where.includes(doc.track)) return { doc, score: 1000, share: 1, inName: 1 };
      // A Dockerfile instruction written as it is in a Dockerfile (FROM, COPY) is asked for by name; in small letters it is an ordinary word.
      if (doc.instruction) { if (!pasted && shouted.has(doc.title.toLowerCase())) return { doc, score: 1002, share: 1, inName: 1 }; return { doc, score: 0 }; }
      if (doc.title.toLowerCase() === q) return { doc, score: doc.kind === "error" ? 1001 : 1000, share: 1, inName: 1 }; // asked for by name; the error before its practice incident
      let score = 0, matched = 0, inName = 0;
      ideas.forEach((idea, i) => {
        const how = has(doc, idea);
        if (!how) return;
        matched += weights[i] * (how === 1 ? 1 : 0.7);
        const inTitle = how === 1 && idea.some((term) => doc.title.toLowerCase().includes(term));
        if (inTitle) inName += weights[i];
        score += weights[i] * (how < 1 ? 0.5 : inTitle ? 2 : 1);
      });
      if (matched < (loosely ? 0.28 : 0.55) * total) return { doc, score: 0 };
      if (named.includes(doc.track)) score *= 2.5; else if (!named.length && doc.track === here) score *= 1.5;
      if (howTo === (doc.kind === "command")) score *= 1.4;
      // "What is...", "why...", "explain...": the explanations come first. Otherwise an error or a command does.
      if (doc.kind === "note") score *= explain ? (doc.quiz ? 1.1 : 1.4) : doc.quiz ? 0.6 : 0.8;
      else if (explain) score *= doc.kind === "command" ? 0.5 : 0.8;
      // Asked about by its own name ("explain the kubelet"): that is the answer.
      // A term of the glossary asked for by one of its names ("what is a pod", "ci/cd") is the answer.
      if (doc.term) { const named = doc.names.some((name) => new RegExp(`(^|[^a-z0-9])${name.replace(/[^a-z0-9 ]/g, ".")}s?([^a-z0-9]|$)`).test(q)); score *= named ? (explain || asked1 ? 6 : 2.5) : 0.7; }
      if (doc.field) score *= explain ? 0.9 : 0.6; // a field of a file is the answer mostly when it is asked about by name
      if (doc.kind === "note" && !doc.quiz && doc.title.length > (doc.field ? 4 : 2) && new RegExp(`(^|[^a-z0-9])${doc.title.toLowerCase().replace(/[^a-z0-9 ]/g, ".")}s?([^a-z0-9]|$)`).test(bare)) score *= 3;
      if (doc.kind === "command") score *= 1 + 4 / (16 + doc.title.length); // of two that fit, the plainer command first
      else if (doc.title.length > 8 && q.includes(doc.title.toLowerCase())) score *= 2; // the error's own name is in what was pasted
      return { doc, score, share: matched / total, inName: inName / total };
    }).filter(({ score }) => score >= (loosely ? 1.2 : 3)).sort((a, b) => b.score - a.score);
    // The same error on another track is no rival; the same section or part of another track is, unless a track was named.
    const top = scored[0]?.doc;
    const rival = top && !top.instruction && scored.find(({ doc }) => doc.title.toLowerCase() !== top.title.toLowerCase() || (top.kind === "note" && doc.track !== top.track && !where.includes(top.track)));
    // Sure: nearly all of what was asked is there, most of it in the error's own name, and no other error comes close.
    if (scored[0]) scored[0].sure = !loosely && scored[0].share >= 0.72 && scored[0].inName >= 0.6 && scored[0].score >= 4.5 && (!rival || scored[0].score >= rival.score * 1.5);
    return scored;
  };

  // --- the conversation ------------------------------------------------------------------
  const launcher = el("button", "ask-open");
  launcher.type = "button";
  launcher.setAttribute("aria-haspopup", "dialog");
  const face = window.Nimbus.create({ coloured: true });
  // The button lives in the header, where it covers nothing: beside Search on a track, beside
  // the GitHub link on the home page (where a phone has a line in the tracks' panel instead).
  const search = document.getElementById("palette-open"), github = document.querySelector(".top .pill-gh");
  launcher.append(face.el, el("span", null, "Ask"));
  launcher.classList.add("in-top");

  const panel = el("section", "ask");
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Ask Nimbus");
  panel.hidden = true;
  const nimbus = window.Nimbus.create({ coloured: true });
  const close = el("button", "ask-close", "×");
  close.type = "button";
  close.setAttribute("aria-label", "Close");
  const heading = el("div", "ask-title");
  heading.append(el("strong", null, "Ask Nimbus"), el("span", null, "Answers from the ten tracks. Nothing you type leaves this browser."));
  const top = el("header", "ask-top");
  top.append(nimbus.el, heading, close);
  const log = el("div", "ask-log");
  log.setAttribute("role", "log");
  log.setAttribute("aria-live", "polite");
  const form = el("form", "ask-form");
  const input = el("input");
  input.type = "text";
  input.autocomplete = "off";
  input.spellcheck = false;
  input.maxLength = 4000;
  input.placeholder = "Paste an error or ask a question";
  input.setAttribute("aria-label", "Your question");
  const send = el("button", null, "Ask");
  send.type = "submit";
  form.append(input, send);
  panel.append(top, log, form);
  document.body.append(panel);
  if (search) {
    // Search and Ask share one place in the header, so the header's own layout is untouched.
    const tools = el("span", "top-tools");
    search.replaceWith(tools);
    tools.append(launcher, search);
  } else if (github) github.before(launcher);
  else document.body.append(launcher);
  // On a phone a button floating in the corner would sit over the tracks, so there the way in
  // is a line inside the tracks' own panel, under Nimbus (style.css shows one or the other).
  const inline = el("button", "ask-inline", "Ask Nimbus a question \u203a");
  inline.type = "button";
  document.querySelector(".journey")?.append(inline);

  // Text with `code` in it, built as nodes (never as markup).
  const rich = (node, text) => {
    String(text).split("`").forEach((part, i) => { if (part) node.append(i % 2 ? el("code", null, part) : document.createTextNode(part)); });
    return node;
  };
  const say = (who, ...parts) => {
    const bubble = el("div", `ask-msg ${who}`);
    bubble.append(...parts.filter(Boolean));
    log.append(bubble);
    return bubble;
  };
  // The log is moved by itself (never the page) so that a message starts at its top edge.
  // A question and its answer are shown together: the conversation grows taller to hold them (up
  // to most of the window), and only when even that is not enough does the answer run on below.
  const show = (bubble) => {
    const needed = top.offsetHeight + form.offsetHeight + (log.scrollHeight - bubble.offsetTop) + 26;
    const limit = Math.min(matchMedia("(max-width: 760px)").matches ? innerHeight * 0.8 : 700, innerHeight - (search || github ? 84 : 40));
    if (needed > panel.offsetHeight) panel.style.height = `${Math.min(needed, limit)}px`;
    log.scrollTo({ top: bubble.offsetTop - 12, behavior: window.Fluid.still() ? "auto" : "smooth" });
  };
  const line = (text, cls) => rich(el("p", cls), text);
  // A command to run, without the notes written beside or above it.
  const command = (text) => String(text).split("\n").map((l) => l.replace(/\s+#\s.*$/, "")).filter((l) => l.trim() && !l.trim().startsWith("#")).join("\n");
  const code = (text) => el("pre", null, command(text));
  const list = (items) => { const ul = el("ul"); ul.append(...items.map((text) => rich(el("li"), text))); return ul; };
  // A link into this same page closes the conversation, so what it opens can be seen.
  const link = (text, href) => { const a = el("a", "ask-link", text); a.href = href; a.addEventListener("click", () => { if (a.pathname === location.pathname) shut(); }); return a; };
  const chips = (...labels) => {
    const row = el("div", "ask-chips");
    for (const item of labels) { const [label, act] = Array.isArray(item) ? item : [item, () => ask(item)]; const chip = el("button", null, label); chip.type = "button"; chip.addEventListener("click", act); row.append(chip); }
    return row;
  };

  const answerError = ({ name, base, title, item }) => {
    const cause = item.causes?.[0], check = (cause?.check || []).find((c) => command(c));
    return [
      line(`That looks like \`${title}\`, from the ${name} track.`),
      line(first(item.meaning)),
      cause && line(`Most often: ${first(cause.why, 1)}`),
      check && el("p", "ask-label", "Check"), check && code(check),
      cause?.fix && el("p", "ask-label", "Fix"), cause?.fix && line(first(Array.isArray(cause.fix) ? cause.fix.join(" ") : cause.fix)),
      link(`See every cause and fix in ${name} ›`, `${base}#fix/${encodeURIComponent(item.id)}`),
    ];
  };
  const answerNote = ({ base, item }) => [
    el("p", "ask-head", item.heading),
    ...(item.lines || []).filter(Boolean).map((text) => line(first(text, 3))),
    ...(item.list?.length ? [list(item.list)] : []),
    item.code && code(item.code),
    item.link && link(`${item.link[0]}\u00a0\u203a`, `${base}#${item.link[1]}`),
  ];
  const answer = (doc) => (doc.kind === "error" ? answerError(doc) : answerNote(doc));
  const answerCommands = (found) => [
    line(found.length > 1 ? "Here is how:" : "Here is the command:"),
    ...found.flatMap(({ name, item }) => [code(item.command), line(`${item.does} (${name} · ${item.group})`, "ask-note")]),
  ];
  const SMALL = [
    [/^\s*(hi|hello|hey|howdy|yo)\b/i, "Hi. Paste an error and I'll explain it, or ask how to do something in any of the ten tracks."],
    [/\b(who|what) are you\b|your name/i, "I'm Nimbus, the chameleon from the loop. I know the ten tracks here: every explained error and every command on the cheat sheets."],
    [/\b(thanks|thank you|cheers)\b/i, "Any time. Go fix something."],
    [/\b(learn first|where (do i|to|should i) (start|begin)|road ?map|become an? devops|get(ting)? started|new to devops|learning path|which order)\b/i, "Take the ten tracks in order, each builds on the one before: Linux, Bash, Python, Docker, Kubernetes, Ansible, Terraform, AWS, GitHub Actions, then DevSecOps. In each track, do a level, take its quiz, then fix its incidents in the playground. Type a track's name and I'll tell you what it covers."],
    [/\b(interview|interviews)\b/i, "For interviews, ask me to explain a term (\"what is a pod\", \"liveness vs readiness\", \"what is terraform state\", \"what is ci/cd\") and I'll give the short answer an interviewer expects. Each track's quiz is written as real situations, which is how good interview questions are asked; and the playground incidents give you true stories to tell."],
  ];

  // A question that is only a track's name ("docker", "tell me about docker errors"): which track.
  const overview = (question) => {
    const q = question.toLowerCase();
    const rest = words(q.replace(TRACK_NAME, " ")).filter((word) => !/^(tracks?|course|topics?|tutorial|basics|everything|info|information|guide|start|started|begin|beginner|intro|introduction|overview|common|all|more|something|things?)$/.test(word));
    if (rest.length) return null;
    const named = Object.keys(NAMES).filter((track) => new RegExp(`\\b(${track === "actions" ? "github actions?|actions" : track === "shell" ? "bash|shell" : track === "kubernetes" ? "kubernetes|k8s" : track})\\b`).test(q));
    return named.length === 1 ? TRACKS.find(([track]) => track === named[0]) : null;
  };
  // Where a sign first appears in a pasted log, or -1. Tracks write their signs as phrases, regular
  // expressions ("/.../" or with escapes), [pattern, weight] pairs, or lists that must all appear.
  // Phrases compare with any run of spaces as one, as aligned command output pads them.
  const REGEX_SOURCE = /\\[bdsw(.]|\(\?|\|/;
  const spot = (sign, text) => {
    if (sign instanceof RegExp) return text.search(new RegExp(sign.source, "i"));
    if (Array.isArray(sign)) {
      if (typeof sign[1] === "number") return spot(sign[0], text);
      const at = sign.map((part) => spot(part, text));
      return at.includes(-1) ? -1 : Math.min(...at);
    }
    if (typeof sign !== "string") return -1;
    const plain = sign.replace(/^!/, "");
    const literal = /^\/(.+)\/$/.exec(plain)?.[1] ?? (REGEX_SOURCE.test(plain) ? plain : null);
    if (literal) { try { return text.search(new RegExp(literal, "i")); } catch { return -1; } }
    // Linux writes "a && b" for both parts, and * for any text on the same line.
    if (plain.includes(" && ")) return spot(plain.split(" && "), text);
    if (plain.includes("*")) return spot(new RegExp(plain.split("*").map((bit) => bit.trim().replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("[^\\n]*?")), text);
    return plain.length >= 8 ? text.replace(/\s+/g, " ").indexOf(plain.toLowerCase().replace(/\s+/g, " ")) : -1;
  };
  // The known errors named in a pasted log, each once, at most four. Order: an entry found by its
  // own error signature or a long title before one found only by a short title ("Connection refused"); then the
  // earlier line, as the first error is usually the cause; this track's entry wins a tie. An entry
  // marked outer (it only reports that something else failed) comes last. This track's own
  // signature matches always make the list, so other tracks cannot crowd them out.
  const inLog = (docs, log) => {
    const text = log.toLowerCase(), seen = new Set();
    const at = (signs) => Math.min(Infinity, ...signs.map((sign) => spot(sign, text)).filter((i) => i >= 0));
    const order = (a, b) => Boolean(a.doc.item.outer) - Boolean(b.doc.item.outer) || b.signed - a.signed || a.at - b.at || b.mine - a.mine;
    const found = docs.filter((doc) => doc.kind === "error").map((doc) => {
      // A long title found word for word is as specific as a signature; a short one ("Connection refused") is not.
      const parts = doc.title.split(" / "), long = parts.filter((part) => part.length >= 24);
      const bySign = Math.min(at(doc.signs), at(long));
      return { doc, at: Math.min(bySign, at(parts)), signed: bySign < Infinity, mine: doc.track === here };
    }).filter(({ at }) => at < Infinity)
      .sort((a, b) => b.mine - a.mine)
      .filter(({ doc }) => !seen.has(doc.title.toLowerCase()) && seen.add(doc.title.toLowerCase()))
      .sort(order);
    const own = found.filter(({ mine, signed }) => mine && signed).slice(0, 3);
    return [...own, ...found.filter((hit) => !own.includes(hit)).slice(0, 4 - own.length)].sort(order).map(({ doc }) => doc);
  };
  let busy = false;
  async function ask(question) {
    question = question.trim();
    if (!question || busy) return;
    busy = true;
    input.value = "";
    const mine = say("me", el("p", null, question));
    show(mine);
    const small = SMALL.find(([pattern]) => pattern.test(question));
    const wait = say("nimbus thinking", window.Fluid.orb(40, "Thinking"));
    nimbus.lap();
    await new Promise((done) => setTimeout(done, window.Fluid.still() ? 0 : 250));
    // The tracks' main files and the glossary first; everything when that is not a sure answer.
    const about = small ? null : overview(question);
    if (about) {
      const docs = (await read()).filter((doc) => doc.track === about[0]);
      if (!docs.length) { wait.remove(); nimbus.feel("wrong"); say("nimbus", line("I could not load the tracks just now, so I have nothing to look in. Check the connection and reload the page.")); show(mine); busy = false; return; }
      const count = (test) => docs.filter(test).length, some = (n, one, many) => `${n} ${n === 1 ? one : many}`;
      const errors = docs.filter((doc) => doc.kind === "error" && doc.title.length <= 40).slice(0, 4);
      wait.remove();
      nimbus.nod(0.6);
      const what = (await core()).find((doc) => doc.tool === about[0]);
      say("nimbus", el("p", "ask-head", about[1]), what && line(what.item.lines[0]), el("p", "ask-label", `${about[1]} on DevOps Nimbus`),
        line(`${some(count((doc) => doc.level !== undefined), "level", "levels")} to learn it step by step, ${some(count((doc) => doc.kind === "error"), "error", "errors")} explained with the fix, ${some(count((doc) => doc.kind === "command"), "command", "commands")} on the cheat sheet, and a playground of incidents to fix yourself.`),
        errors.length && el("p", "ask-label", "Errors people ask about"),
        errors.length && chips(...errors.map((doc) => [doc.title, () => { if (busy) return; const asked = say("me", el("p", null, doc.title)); say("nimbus", ...answer(doc)); show(asked); }])),
        line(`Or ask me anything about ${about[1]}: an error, a command, or what something means.`, "ask-note"),
        link(`Open the ${about[1]} track\u00a0\u203a`, about[2]));
      show(mine);
      busy = false;
      return;
    }
    const pick = (doc) => [`${doc.title.length > 70 ? doc.title.slice(0, 67).trimEnd() + "\u2026" : doc.title} \u00b7 ${doc.name}`, () => { if (busy) return; const again = say("me", el("p", null, doc.title)); say("nimbus", ...(doc.kind === "command" ? answerCommands([doc]) : answer(doc))); show(again); }];
    // A pasted log holds several errors at once: it names the known ones in the order they appear.
    const logged = !small && question.length > 80 ? inLog(await read(), question) : [];
    if (logged.length) {
      wait.remove();
      if (logged.length === 1) { nimbus.nod(0.6); say("nimbus", ...answer(logged[0])); }
      else { nimbus.consider(input); say("nimbus", line("These known errors are in what you pasted. The first is usually the cause and the later ones its effects:"), chips(...logged.map(pick))); }
      show(mine);
      busy = false;
      return;
    }
    let found = [];
    if (!small) found = find(await core(), question);
    if (!small && !found[0]?.sure) { const widest = find(await read(), question); if (widest.length) found = widest; }
    wait.remove();
    const best = found[0]?.doc;
    if (small) say("nimbus", line(small[1]));
    else if (!best && !(await read()).length) {
      nimbus.feel("wrong");
      say("nimbus", line("I could not load the tracks just now, so I have nothing to look in. Check the connection and reload the page."));
    } else if (!best) {
      // No good match. The nearest things it does know are still offered; only a question with
      // nothing in common with the tracks gets a plain "not here", with where to look instead.
      const seen = new Set();
      const near = find(await read(), question, true).map(({ doc }) => doc).filter((doc) => !seen.has(`${doc.title}|${doc.track}`.toLowerCase()) && seen.add(`${doc.title}|${doc.track}`.toLowerCase())).slice(0, 4);
      if (near.length) {
        nimbus.consider(input);
        say("nimbus", line("I don't have an exact answer for that, but these are the closest things I know:"), chips(...near.map(pick)), line("If none fits, try the exact error line or name the tool.", "ask-note"));
      } else {
        nimbus.feel("wrong");
        nimbus.shrug();
        say("nimbus", line("That is outside what I know. I can explain errors, commands and ideas from these ten tracks. Pick one to see what it covers:"),
          chips(...TRACKS.map(([, name]) => [name, () => ask(name)])));
      }
    } else if (best.kind === "command") {
      nimbus.nod(0.6);
      say("nimbus", ...answerCommands(found.filter(({ doc, score }) => doc.kind === "command" && score >= found[0].score * 0.6).slice(0, 3).map(({ doc }) => doc)));
    } else if (found[0].sure) {
      nimbus.nod(0.6);
      say("nimbus", ...answer(best));
    } else {
      // Not sure which error is meant: it offers the closest ones and does not guess.
      const seen = new Set();
      const close = found.map(({ doc }) => doc).filter((doc) => doc.kind !== "command" && !seen.has(`${doc.title}|${doc.track}`.toLowerCase()) && seen.add(`${doc.title}|${doc.track}`.toLowerCase())).slice(0, 4);
      nimbus.consider(input);
      say("nimbus", line(close.length > 1 ? "A few things fit that. Which one do you mean?" : "I think you mean this one:"),
        chips(...close.map((doc) => [`${doc.title.length > 70 ? doc.title.slice(0, 67).trimEnd() + "\u2026" : doc.title} \u00b7 ${doc.name}`, () => { if (busy) return; const asked = say("me", el("p", null, doc.title)); nimbus.nod(0.6); say("nimbus", ...answer(doc)); show(asked); }])));
    }
    show(mine); // the question at the top, its answer under it
    busy = false;
  }

  // Things to try first: on a track, three of its own errors.
  const short = own.filter((doc) => doc.kind === "error" && doc.title.length <= 34).slice(0, 3).map((doc) => doc.title);
  const starters = short.length === 3 ? short : ["CrashLoopBackOff", "How do I see pod logs?", "terraform state lock"];
  const open = () => {
    panel.hidden = false;
    if (!log.childElementCount) say("nimbus", line("Hi, I'm Nimbus. Paste an error and I'll explain it, or ask how to do something."), chips(...starters));
    read(); // start reading while the first question is typed
    input.focus();
  };
  function shut() { panel.hidden = true; (inline.offsetParent ? inline : launcher).focus(); }
  launcher.addEventListener("click", open);
  // Reaching for the button is a sign the conversation is about to open: the tracks' main files
  // are fetched from that moment, so the first answer is ready sooner.
  for (const way of [launcher, inline]) for (const sign of ["pointerenter", "focus", "touchstart"]) way.addEventListener(sign, () => { core(); }, { once: true, passive: true });
  inline.addEventListener("click", open);
  close.addEventListener("click", shut);
  panel.addEventListener("keydown", (event) => { if (event.key === "Escape") shut(); });
  // A press anywhere outside the conversation closes it (the buttons that open it look after
  // themselves, and a press that began inside it, such as selecting text, does not count).
  document.addEventListener("pointerdown", (event) => {
    if (panel.hidden || panel.contains(event.target) || launcher.contains(event.target) || inline.contains(event.target)) return;
    panel.hidden = true; // focus stays where the press went
  });
  form.addEventListener("submit", (event) => { event.preventDefault(); ask(input.value); });

  // For a track's Fix search with no answer of its own: the errors other tracks know in the same
  // text, found by a signature or a long title only, so a broad title never sends anyone away.
  window.NimbusElsewhere = async (asked) => {
    const pasted = String(asked || "").slice(0, 4000);
    if (pasted.trim().length < 6) return [];
    const others = (await read()).filter((doc) => doc.track !== here);
    const text = pasted.toLowerCase();
    const found = inLog(others, pasted).filter((doc) => doc.signs.some((sign) => spot(sign, text) >= 0) || doc.title.split(" / ").some((part) => part.length >= 24 && spot(part, text) >= 0));
    const sure = found.length ? [] : find(others, pasted).filter(({ doc, sure: isSure }) => isSure && doc.kind === "error").map(({ doc }) => doc);
    return [...found, ...sure].slice(0, 3).map(({ title, name, base, item }) => ({ title, track: name, href: `${base}#fix/${encodeURIComponent(item.id)}` }));
  };
})();
