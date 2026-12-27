// The top bar of the course page: theme button, then sign in or the account menu.
(function () {
  const bar = document.querySelector(".appbar");

  // Theme. The button shows the theme you would switch to.
  const toggle = bar.querySelector("[data-theme-toggle]");
  function label() {
    const next = LearnTheme.current() === "dark" ? "light" : "dark";
    toggle.setAttribute("aria-label", `Switch to ${next} theme`);
  }
  toggle.addEventListener("click", () => {
    LearnTheme.set(LearnTheme.current() === "dark" ? "light" : "dark");
    label();
  });
  label();

  // Account menu.
  const account = bar.querySelector("[data-account]");
  const avatar = account.querySelector("[data-avatar]");
  const menu = account.querySelector(".menu");

  function open(show) {
    menu.hidden = !show;
    avatar.setAttribute("aria-expanded", show);
  }
  avatar.addEventListener("click", () => open(menu.hidden));
  document.addEventListener("click", (e) => {
    if (!menu.hidden && !account.contains(e.target)) open(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !menu.hidden) {
      open(false);
      avatar.focus();
    }
  });
  account.querySelector("[data-logout]").addEventListener("click", logout);

  const signin = bar.querySelector("[data-signin]");
  signin.addEventListener("click", rememberCourse);

  getMe().then((user) => {
    if (!user) {
      signin.hidden = false;
      return;
    }
    const name = user.name || user.email;
    avatar.textContent = [...name.trim()][0]?.toUpperCase() || "?";
    account.querySelector("[data-name]").textContent = user.name || "";
    account.querySelector("[data-name]").hidden = !user.name;
    account.querySelector("[data-email]").textContent = user.email;
    account.hidden = false;
  });
})();
