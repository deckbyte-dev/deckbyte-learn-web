// Runs first, in <head>, before the page is painted. Marks the page as
// scripted, and on the course (app) pages picks the colour theme so there is
// never a flash of the wrong one.
(function () {
  const root = document.documentElement;
  root.classList.add("js");
  if (!root.classList.contains("app")) return;

  const KEY = "learn-theme";
  const COLORS = { light: "#fafbf9", dark: "#181818" };
  const system = matchMedia("(prefers-color-scheme: dark)");

  let saved = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    // storage blocked: follow the system
  }
  if (saved !== "light" && saved !== "dark") saved = null;

  function apply(theme) {
    root.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", COLORS[theme]);
  }
  const preferred = () => saved || (system.matches ? "dark" : "light");
  apply(preferred());

  // Follows the system until the visitor picks one with the button.
  system.addEventListener("change", () => {
    if (!saved) apply(preferred());
  });

  window.LearnTheme = {
    current: () => root.dataset.theme,
    set(theme) {
      saved = theme;
      try {
        localStorage.setItem(KEY, theme);
      } catch {
        // not saved, still applied for this visit
      }
      apply(theme);
    },
  };
})();
