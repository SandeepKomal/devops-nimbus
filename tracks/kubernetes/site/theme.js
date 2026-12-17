"use strict";
// Light or dark, as the visitor last chose with the switch in the header. The choice is kept in this
// browser and shared by every DevOps Nimbus page; without one, the page follows the device. This file
// runs in <head>, before the page is drawn, so the page never flashes the other theme.
(() => {
  const KEY = "nimbus:theme", root = document.documentElement;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark") root.dataset.theme = saved;
  } catch {
    // Storage blocked: follow the device.
  }
  const device = matchMedia("(prefers-color-scheme: dark)");
  const dark = () => (root.dataset.theme || (device.matches ? "dark" : "light")) === "dark";
  document.addEventListener("DOMContentLoaded", () => {
    const button = document.querySelector(".theme");
    if (!button) return;
    const show = () => button.setAttribute("aria-checked", String(dark()));
    button.addEventListener("click", () => {
      root.dataset.theme = dark() ? "light" : "dark";
      try { localStorage.setItem(KEY, root.dataset.theme); } catch { /* storage blocked: the choice lasts for this page */ }
      show();
    });
    device.addEventListener("change", show);
    show();
  });
})();
