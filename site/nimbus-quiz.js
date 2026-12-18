"use strict";
// The quiz's pipeline: one stage per question, turning green or amber as it is answered, like a
// CI run, with Nimbus (nimbus.js) riding it. On wide screens it runs down the margin and Nimbus
// glides beside the question being read; on narrow screens it runs across the sticky score bar and
// Nimbus rides to the current stage. It looks at the choice under the pointer, catches a bug for
// each right answer and cheers a streak of them with star eyes, and at the end the stages replay: a perfect score gets a coin flip
// and stars; otherwise Nimbus looks at the first amber stage and nods, so it reads as "next time".
// It only watches the quiz list (#quiz-list) and its buttons, so the quiz code does not need to
// know it is there: each question is a .question card with .opt buttons, the right one marked
// data-right, and a .feedback block that the quiz fills in once an option is chosen.
(() => {
  const list = document.getElementById("quiz-list");
  if (!list) return;
  const { spring, still } = window.Fluid;
  const nimbus = window.Nimbus.create({ coloured: true });
  const root = nimbus.el;
  const wide = matchMedia("(min-width: 1180px)");
  const CHEERS = ["Yes! Pipeline green.", "Nice, that's it.", "Correct. Well read."];
  // The first sentence of an explanation, without its "Not quite." label, short enough for a bubble.
  const firstLine = (text) => {
    const line = text.replace(/^\s*(not quite|wrong|incorrect|correct|right)[.!:]?\s*/i, "").split(/(?<=[.!?])\s/)[0];
    return line.length > 140 ? line.slice(0, 137).trimEnd() + "…" : line;
  };
  // Beside the questions (wide screens) Nimbus speaks into the page's margin only, so a bubble
  // can never lie over an answer; where the margin is too narrow it says nothing, and its face
  // and the quiz's own explanation carry the message. On the score bar it speaks as usual.
  const speak = (text, opts = {}) => nimbus.say(text, wide.matches ? { ...opts, only: ["left"] } : opts);
  const rail = document.createElement("div");
  rail.className = "quiz-rail";
  rail.setAttribute("aria-hidden", "true");
  const strip = document.createElement("div"); // holds the pipeline inside the score bar on narrow screens
  strip.className = "nimbus-strip";

  // Where Nimbus sits on the pipeline, in pixels, each moved by its own spring.
  const at = { x: 0, y: 0 }, speed = { x: 0, y: 0 }, stops = {};
  const draw = () => { root.style.transform = wide.matches ? `translateY(${at.y}px)` : `translateX(${at.x}px)`; };
  const glide = (key, target, damping, response) => {
    stops[key]?.();
    stops[key] = spring({ from: at[key], to: target, velocity: speed[key], damping, response, frame: (v, s) => {
      at[key] = v;
      speed[key] = s;
      nimbus.travel(key === "x" ? s : 0, key === "y" ? s : 0);
      draw();
    } });
  };

  // Wide: a stage level with each question's heading, and Nimbus follows the reader's eye line
  // within the question being read. Narrow: stages spread evenly across the score bar.
  let bar = null, cards = [], moodFor = null, streak = 0, catching = Promise.resolve();
  const answers = new Map(); // card -> answered right
  const stageY = (card) => card.offsetTop + 22;
  const reading = () => {
    const line = innerHeight * 0.45 - list.getBoundingClientRect().top;
    const i = cards.findIndex((c) => c.offsetTop + c.offsetHeight > line);
    return [cards[i < 0 ? cards.length - 1 : i], line];
  };
  const ride = () => {
    if (!cards.length || !list.isConnected || !list.getClientRects().length) return;
    const [card, line] = reading();
    // A reaction belongs to where it happened: reading on clears it.
    if (moodFor && card !== moodFor) { moodFor = null; nimbus.relax(); }
    if (wide.matches) {
      const bottom = card.offsetTop + card.offsetHeight - 30;
      glide("y", Math.min(Math.max(line, stageY(card)), bottom) - 18, 0.9, 0.35);
    } else {
      const stage = rail.children[cards.indexOf(card)];
      glide("x", stage.offsetLeft + stage.offsetWidth / 2 - root.getBoundingClientRect().width / 2, 0.8, 0.45);
    }
  };
  // Only move nodes that are not already in place: re-inserting one restarts its animations.
  const place = (parent, ...nodes) => nodes.forEach((n) => { if (n.parentNode !== parent) parent.append(n); });
  const layout = () => {
    if (!cards.length) return;
    if (wide.matches) {
      place(list, rail, root);
      const first = stageY(cards[0]), last = stageY(cards[cards.length - 1]);
      rail.style.top = `${first}px`;
      rail.style.height = `${last - first}px`;
      cards.forEach((card, i) => { rail.children[i].style.left = ""; rail.children[i].style.top = `${stageY(card) - first}px`; });
    } else if (bar) {
      place(strip, rail, root);
      place(bar, strip);
      rail.style.top = rail.style.height = "";
      cards.forEach((card, i) => { rail.children[i].style.top = ""; rail.children[i].style.left = `${(i / Math.max(1, cards.length - 1)) * 100}%`; });
    }
    ride();
  };
  const resized = new ResizeObserver(layout);
  wide.addEventListener("change", () => { strip.remove(); layout(); draw(); });
  let queued = false;
  addEventListener("scroll", () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; ride(); });
  }, { passive: true });

  // "Rule out one answer": a hint that uses only the answer data. It greys out a wrong option,
  // leaving at least two, and Nimbus points at it.
  const ruleOut = (card) => {
    const options = card.querySelectorAll(".opt");
    if (options.length <= 2) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "linkish rule-out";
    button.textContent = "Rule out one answer";
    button.addEventListener("click", () => {
      const left = [...card.querySelectorAll(".opt:not(:disabled):not([data-right])")];
      const pick = left[Math.floor(Math.random() * left.length)];
      pick.disabled = true;
      pick.classList.add("ruled");
      nimbus.pointAt(pick);
      speak("Not this one.", { ms: 1800 });
      if (left.length <= 2) button.remove();
    });
    options[options.length - 1].parentElement.after(button);
  };

  // A new set of questions: lay out a stage for each and start again.
  const follow = () => {
    cards = [...list.querySelectorAll(".question")];
    bar = list.querySelector(".score");
    answers.clear();
    rail.replaceChildren(...cards.map((card, i) => {
      if (!card.querySelector(".rule-out")) ruleOut(card);
      const stage = document.createElement("span");
      stage.style.setProperty("--i", String(i)); // its place in the release run's wave
      return stage;
    }));
    rail.classList.remove("released");
    moodFor = null;
    streak = 0;
    nimbus.relax();
    resized.disconnect();
    resized.observe(list);
    if (bar) scoreKept.observe(bar, { childList: true });
    layout();
  };
  // The quiz redraws its score bar on every answer; put the pipeline back when it does.
  const scoreKept = new MutationObserver(() => { if (bar && !wide.matches && strip.parentNode !== bar) bar.append(strip); });
  new MutationObserver(() => {
    const now = list.querySelectorAll(".question");
    if (now.length !== cards.length || now[0] !== cards[0]) follow();
  }).observe(list, { childList: true });
  if (list.querySelector(".question")) follow();

  // A right answer gets a cheer; a wrong one gets the first line of the explanation, with
  // Nimbus pointing at the rest of it.
  const react = (card, right) => {
    const feedback = card.querySelector(".feedback");
    rail.children[cards.indexOf(card)]?.classList.add(right ? "passed" : "failed");
    card.querySelector(".rule-out")?.remove();
    moodFor = reading()[0];
    streak = right ? streak + 1 : 0;
    if (right) {
      // A right answer catches the bug, then the cheer.
      const run = streak;
      catching = nimbus.catchBug().then(() => {
        nimbus.feel("right", { star: run >= 3 });
        nimbus.lap();
        if (run >= 5) nimbus.spin(); else nimbus.jump();
        speak(run >= 3 ? `${run} in a row!${run >= 5 ? " On fire." : ""}` : CHEERS[Math.floor(Math.random() * CHEERS.length)], { ms: 2500 });
      });
    } else {
      nimbus.feel("wrong");
      nimbus.shake();
      if (feedback?.textContent.trim()) speak(firstLine(feedback.textContent));
      setTimeout(() => nimbus.pointAt(feedback), 700);
    }
    if (answers.size === cards.length) {
      const perfect = [...answers.values()].every(Boolean);
      // An Exam shows each question's level; a perfect one counts towards an achievement.
      if (perfect && card.querySelector(".tag")) window.Achievements?.examPassed();
      finish(perfect);
    }
  };
  // Answers are read as they are clicked; the quiz's own handler fills in the feedback first.
  list.addEventListener("click", (e) => {
    const option = e.target.closest(".question .opt");
    const card = option?.closest(".question");
    if (!option || option.disabled || answers.has(card) || !cards.includes(card)) return;
    answers.set(card, option.hasAttribute("data-right"));
    setTimeout(() => react(card, answers.get(card)));
  }, true);

  // The release run: every stage pulses in order, then the ending.
  const finish = (perfect) => {
    rail.classList.add("released");
    catching.then(() => setTimeout(() => {
      moodFor = null;
      const amber = rail.querySelectorAll(".failed").length;
      if (perfect) {
        nimbus.feel("right", { lasting: true, star: true });
        nimbus.lap();
        nimbus.flip();
        speak("Perfect run. Every stage is green!");
      } else {
        nimbus.feel("steady");
        nimbus.pointAt(rail.querySelector(".failed"));
        nimbus.nod();
        speak(`${amber} amber ${amber === 1 ? "stage" : "stages"} to revisit. You've got this.`);
      }
    }, still() ? 0 : cards.length * 90 + 300));
  };

  // The choice under the pointer.
  list.addEventListener("pointerover", (e) => {
    const option = e.target.closest(".question .opt:not(:disabled)");
    if (option) nimbus.consider(option);
  });
  list.addEventListener("pointerout", (e) => { if (e.target.closest(".question .opt")) nimbus.unlean(); });
})();
