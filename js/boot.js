// Runs first, in <head>, before the page is painted. Marks the page as
// scripted and picks the colour theme, so there is never a flash of the wrong
// one. Also runs the theme button.
(function () {
  const root = document.documentElement;
  root.classList.add("js");

  const KEY = "learn-theme";
  const COLORS = { light: "#f8f7fe", dark: "#0d0b1d" };

  let saved = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    // storage blocked: the default applies
  }
  if (saved !== "light" && saved !== "dark") saved = null;

  function apply(theme) {
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", COLORS[theme]);
  }
  // Until the visitor picks one with the button: the course page is dark, the
  // rest of the website light. A picked theme applies to both.
  apply(saved || (root.classList.contains("app") ? "dark" : "light"));

  function set(theme) {
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      // not saved, still applied for this visit
    }
    apply(theme);
  }

  // The button is named after the theme you would switch to.
  document.addEventListener("DOMContentLoaded", () => {
    const toggle = document.querySelector("[data-theme-toggle]");
    if (!toggle) return;
    const other = () => (root.dataset.theme === "dark" ? "light" : "dark");
    const label = () => toggle.setAttribute("aria-label", `Switch to ${other()} theme`);
    toggle.addEventListener("click", () => {
      set(other());
      label();
    });
    label();
  });
})();
