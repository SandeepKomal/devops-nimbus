"use strict";
// Nimbus on the practice terminal. It sits in the title bar, reads along as a command is typed,
// runs the pipeline once when one is entered, worries at an error, gives a quick tick for a line
// that went well, and catches the bug, then cheers, when the incident is fixed. It only listens to the playground (what
// is typed in it and the lines its output prints), so the playground's own code does not need to
// know it is there. The output is #pg-out, or a .pg-out right under a .pg-bar title bar.
(() => {
  const out = document.getElementById("pg-out") || document.querySelector(".pg-bar + .pg-out");
  const above = out?.previousElementSibling;
  const place = above?.classList.contains("pg-bar") ? above : out && document.querySelector(".playground .pg-bar, .pg-bar");
  if (!place) return;
  const playground = out.closest(".playground") || place.parentElement;
  const nimbus = window.Nimbus.create({ watch: false, coloured: true });
  const label = place.querySelector("em");
  if (label) label.before(nimbus.el); else place.append(nimbus.el);

  playground.addEventListener("input", (e) => {
    if (!(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) return;
    const r = e.target.getBoundingClientRect();
    nimbus.lookAt(r.left + Math.min(r.width - 24, 24 + e.target.value.length * 8), r.top + Math.min(r.height, 40) / 2);
  });

  // What a line says, by its class: each track's terminal names them a little differently.
  const ERROR = ["warn", "err", "error", "bad", "fail"], FIXED = ["solved", "pass"];
  const fixed = (line) => FIXED.some((c) => line.classList.contains(c)) || /\b(fixed|solved|resolved)\b/i.test(line.textContent);

  // React once to each batch of printed lines, to the strongest thing in it. A new scenario
  // replaces the whole output, which calms Nimbus down.
  let calm = 0;
  new MutationObserver((changes) => {
    if (changes.some((c) => c.removedNodes.length)) nimbus.relax();
    const lines = changes.flatMap((c) => [...c.addedNodes]).filter((n) => n.classList?.contains("pg-line"));
    if (!lines.length) return;
    const has = (classes) => lines.some((l) => classes.some((c) => l.classList.contains(c)));
    const r = out.getBoundingClientRect();
    nimbus.lookAt(r.left + r.width / 3, r.bottom);
    if (lines.some(fixed)) {
      nimbus.catchBug().then(() => {
        nimbus.feel("right", { lasting: true });
        nimbus.lap();
        nimbus.jump();
        nimbus.say("Bug caught. Pipeline green.", { ms: 3000 });
        clearTimeout(calm);
        calm = setTimeout(() => nimbus.relax(), 3500);
      });
    } else if (has(ERROR)) {
      nimbus.feel("wrong");
      nimbus.shake();
      nimbus.say("Read the error line: it says what failed.", { ms: 3200 });
    } else if (lines.some((l) => /^\$ hint\b/.test(l.textContent))) {
      nimbus.hop();
      nimbus.pointAt(lines[lines.length - 1]);
      nimbus.say("Here's a nudge, in the terminal.", { ms: 2600 });
    } else if (has(["ok"])) {
      nimbus.approve();
    } else if (has(["cmd"])) {
      nimbus.lap();
    }
  }).observe(out, { childList: true });
})();
