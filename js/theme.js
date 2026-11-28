// Light or dark colours. Follows the device setting until the visitor picks one with the
// header button; the choice is remembered. Loaded in <head> so the page never flashes the wrong colours.
window.TB = window.TB || {};

TB.theme = (function () {
  const KEY = "tablebook.theme";
  const media = window.matchMedia("(prefers-color-scheme: dark)");

  function chosen() {
    try {
      return localStorage.getItem(KEY);
    } catch (e) {
      return null;
    }
  }

  function current() {
    const c = chosen();
    return c === "dark" || c === "light" ? c : media.matches ? "dark" : "light";
  }

  // The button offers the other theme: a moon in light mode, a sun in dark mode (see css/styles.css).
  function drawButton() {
    const btn = document.getElementById("theme-toggle");
    if (!btn) return;
    const dark = current() === "dark";
    btn.setAttribute("aria-pressed", String(dark));
    btn.dataset.i18nAria = dark ? "theme.toLight" : "theme.toDark";
    if (TB.i18n) {
      btn.setAttribute("aria-label", TB.i18n.t(btn.dataset.i18nAria));
      btn.title = btn.getAttribute("aria-label");
    }
  }

  function apply() {
    document.documentElement.dataset.theme = current();
    drawButton();
  }

  function toggle() {
    try {
      localStorage.setItem(KEY, current() === "dark" ? "light" : "dark");
    } catch (e) {
      // Not remembered, but this page still switches.
    }
    apply();
  }

  media.addEventListener("change", () => {
    if (!chosen()) apply();
  });

  apply();

  document.addEventListener("DOMContentLoaded", () => {
    const btn = document.getElementById("theme-toggle");
    if (btn) btn.addEventListener("click", toggle);
    if (TB.i18n) TB.i18n.onChange(drawButton);
    drawButton();
  });

  return { current, toggle };
})();
