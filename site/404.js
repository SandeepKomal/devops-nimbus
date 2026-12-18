"use strict";
// Page not found: Nimbus looks around for the page, shrugs, then looks at the way home.
(() => {
  const nimbus = window.Nimbus.create({ watch: false, coloured: true });
  nimbus.el.classList.add("mark");
  document.querySelector("main .mark").replaceWith(nimbus.el);
  const home = document.querySelector(".go");
  const lookAt = (el) => { const r = el.getBoundingClientRect(); nimbus.lookAt(r.left + r.width / 2, r.top + r.height / 2); };
  const steps = [
    [500, () => nimbus.lookAt(0, innerHeight * 0.3)],
    [1500, () => nimbus.lookAt(innerWidth, innerHeight * 0.3)],
    [2500, () => { nimbus.lookAt(innerWidth / 2, innerHeight * 0.2); nimbus.shrug(); }],
    [3700, () => { lookAt(home); nimbus.pointAt(home); nimbus.say("This page went missing. Home is this way.", { ms: 6000 }); }],
  ];
  for (const [ms, step] of steps) setTimeout(step, ms);
})();
